// Model-config sharing using ephemeral X25519 + HKDF-SHA256 + AES-GCM-256.
// All crypto is WebCrypto (no third-party libs).
//
// Threat model (per requirements): no MITM, no peer authentication needed,
// only confidentiality of the settings payload against passive disclosure
// of chat history. Forward-secret as long as ephemeral private keys are
// dropped after a single use — which this module does (caller must hold
// the returned `privateKey` only in memory, and call dispose semantics by
// clearing references after `decryptReply`).
//
// Wire format (all base64url):
//   request = 0x01 | B_pub (32 bytes)                     // 33 bytes raw
//   reply   = 0x01 | A_pub (32) | hkdfSalt (16) | iv (12) | ct||tag (N+16)
//
// Caveats: in JavaScript we cannot truly zero a CryptoKey object; the best
// we can do is drop references promptly so it becomes GC-eligible.

const VERSION = 0x01;
const HKDF_INFO = new TextEncoder().encode('aoai-img-playground/share/v1');
const HKDF_SALT_LEN = 16;
const AES_IV_LEN = 12;
const X25519_PUB_LEN = 32;

// ---------- base64url ----------

function b64uEncode(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64uDecode(s: string): Uint8Array {
  const cleaned = s.trim().replace(/\s+/g, '');
  const padLen = (4 - (cleaned.length % 4)) % 4;
  const padded = cleaned.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}

// ---------- key helpers ----------

export function isShareSupported(): boolean {
  return (
    typeof crypto !== 'undefined' &&
    !!crypto.subtle &&
    typeof crypto.getRandomValues === 'function'
  );
}

async function exportPubRaw(key: CryptoKey): Promise<Uint8Array> {
  const raw = await crypto.subtle.exportKey('raw', key);
  return new Uint8Array(raw);
}

async function importPubRaw(rawPub: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    rawPub as BufferSource,
    { name: 'X25519' },
    false,
    [],
  );
}

async function generateEphemeralKeyPair(): Promise<CryptoKeyPair> {
  // Public is always extractable for X25519 per spec; private extractable=false
  // makes it impossible to ever read out the secret bytes.
  return (await crypto.subtle.generateKey(
    { name: 'X25519' },
    false,
    ['deriveBits'],
  )) as CryptoKeyPair;
}

async function deriveAesKey(
  ourPriv: CryptoKey,
  theirPub: CryptoKey,
  salt: Uint8Array,
): Promise<CryptoKey> {
  // 32-byte raw shared secret from X25519 ECDH.
  const shared = await crypto.subtle.deriveBits(
    { name: 'X25519', public: theirPub },
    ourPriv,
    256,
  );
  // HKDF-SHA256 → AES-GCM-256 key.
  const hkdfBase = await crypto.subtle.importKey(
    'raw',
    shared,
    'HKDF',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: HKDF_INFO as BufferSource },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

// ---------- public API ----------

/** Bob: open a share request. Caller must keep `privateKey` only in memory. */
export interface PendingRequest {
  /** Base64url string Bob shares with Alice. */
  requestString: string;
  /** Ephemeral X25519 private key. Drop the reference after a single use. */
  privateKey: CryptoKey;
}

export async function createRequest(): Promise<PendingRequest> {
  const kp = await generateEphemeralKeyPair();
  const pubRaw = await exportPubRaw(kp.publicKey);
  const bundle = concat(new Uint8Array([VERSION]), pubRaw);
  return { requestString: b64uEncode(bundle), privateKey: kp.privateKey };
}

/**
 * Alice: encrypt `settings` for the given request string.
 * Generates a fresh ephemeral keypair internally; it is not returned and
 * becomes GC-eligible the moment this function returns.
 */
export async function respondToRequest(
  requestString: string,
  settings: unknown,
): Promise<string> {
  const bundle = b64uDecode(requestString);
  if (bundle.length !== 1 + X25519_PUB_LEN || bundle[0] !== VERSION) {
    throw new Error('Invalid request format or unsupported version.');
  }
  const bobPubRaw = bundle.slice(1);
  const bobPub = await importPubRaw(bobPubRaw);

  const kp = await generateEphemeralKeyPair();
  const salt = crypto.getRandomValues(new Uint8Array(HKDF_SALT_LEN));
  const iv = crypto.getRandomValues(new Uint8Array(AES_IV_LEN));
  const aesKey = await deriveAesKey(kp.privateKey, bobPub, salt);

  const plaintext = new TextEncoder().encode(JSON.stringify(settings));
  const ctBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    plaintext,
  );
  const ciphertext = new Uint8Array(ctBuf);

  const aPubRaw = await exportPubRaw(kp.publicKey);
  const out = concat(
    new Uint8Array([VERSION]),
    aPubRaw,
    salt,
    iv,
    ciphertext,
  );
  return b64uEncode(out);
}

/** Bob: decrypt Alice's reply using the previously-stashed ephemeral private key. */
export async function decryptReply<T = unknown>(
  replyString: string,
  privateKey: CryptoKey,
): Promise<T> {
  const bundle = b64uDecode(replyString);
  const minLen = 1 + X25519_PUB_LEN + HKDF_SALT_LEN + AES_IV_LEN + 16;
  if (bundle.length < minLen || bundle[0] !== VERSION) {
    throw new Error('Invalid reply format or unsupported version.');
  }
  let off = 1;
  const aPubRaw = bundle.slice(off, off + X25519_PUB_LEN);
  off += X25519_PUB_LEN;
  const salt = bundle.slice(off, off + HKDF_SALT_LEN);
  off += HKDF_SALT_LEN;
  const iv = bundle.slice(off, off + AES_IV_LEN);
  off += AES_IV_LEN;
  const ciphertext = bundle.slice(off);

  const aPub = await importPubRaw(aPubRaw);
  const aesKey = await deriveAesKey(privateKey, aPub, salt);

  const ptBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext,
  );
  return JSON.parse(new TextDecoder().decode(ptBuf)) as T;
}
