// Tiny helpers used across components.

export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  // Fallback (older Safari):
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function pngDataUrl(base64: string): string {
  return `data:image/png;base64,${base64}`;
}

export async function fileToPngBase64(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  // Chunked to avoid call-stack issues on large files.
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + chunk)),
    );
  }
  return btoa(binary);
}

export function shortenTitle(prompt: string, max = 60): string {
  const trimmed = prompt.trim().replace(/\s+/g, ' ');
  if (trimmed.length <= max) return trimmed || 'Untitled session';
  return trimmed.slice(0, max - 1) + '…';
}

export function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleString();
}
