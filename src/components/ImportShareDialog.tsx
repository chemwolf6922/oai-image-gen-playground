'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog } from './Dialog';
import { createRequest, decryptReply, isShareSupported } from '@/lib/share';
import type { ModelConfig } from '@/lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: (cfg: ModelConfig) => void;
}

/**
 * Bob's side. Generates an ephemeral X25519 keypair on open, shows the public
 * key for the user to send to Alice, then accepts Alice's reply and decrypts.
 *
 * The ephemeral private key never leaves this component's ref.
 */
export function ImportShareDialog({ open, onClose, onImported }: Props) {
  const privKeyRef = useRef<CryptoKey | null>(null);
  const [requestString, setRequestString] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // Generate a fresh keypair every time the dialog opens. Drop the ref on close.
  useEffect(() => {
    let cancelled = false;
    if (!open) {
      privKeyRef.current = null;
      setRequestString('');
      setReply('');
      setError(null);
      setBusy(false);
      setCopied(false);
      return;
    }
    if (!isShareSupported()) {
      setError('This browser does not support the required WebCrypto primitives.');
      return;
    }
    (async () => {
      try {
        const r = await createRequest();
        if (cancelled) return;
        privKeyRef.current = r.privateKey;
        setRequestString(r.requestString);
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(requestString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* best-effort */
    }
  };

  const handleImport = async () => {
    if (!privKeyRef.current) {
      setError('No active request key. Close and reopen the dialog.');
      return;
    }
    if (!reply.trim()) {
      setError("Paste Alice's reply first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const cfg = await decryptReply<ModelConfig>(reply.trim(), privKeyRef.current);
      if (!cfg?.endpointUrl || !cfg?.apiKey) {
        throw new Error('Decrypted payload is not a valid model config.');
      }
      // Drop the ephemeral key as soon as it has served its purpose.
      privKeyRef.current = null;
      onImported(cfg);
    } catch (err) {
      setError(`Failed to import: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Import settings"
      width="max-w-xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--fg-muted)] hover:bg-[var(--hover)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={busy || !reply.trim() || !requestString}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-500"
          >
            {busy ? 'Decrypting…' : 'Import'}
          </button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <ol className="list-decimal space-y-3 pl-5 text-[var(--fg-muted)]">
          <li>
            Send this request string to the person sharing their model:
            <div className="mt-2 flex gap-2">
              <textarea
                readOnly
                value={requestString}
                rows={3}
                className="flex-1 resize-none rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 font-mono text-xs text-[var(--fg)] outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                disabled={!requestString}
                className="self-start rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--fg-muted)] hover:bg-[var(--hover)]"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </li>
          <li>
            Paste their reply here:
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              rows={4}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="mt-2 w-full resize-none rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 font-mono text-xs text-[var(--fg)] outline-none focus:border-blue-500"
            />
          </li>
        </ol>

        {error && (
          <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-200">
            {error}
          </div>
        )}
      </div>
    </Dialog>
  );
}
