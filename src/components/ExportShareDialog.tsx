'use client';

import { useEffect, useState } from 'react';
import { Dialog } from './Dialog';
import { isShareSupported, respondToRequest } from '@/lib/share';
import type { ModelConfig } from '@/lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  /** The model config that will be encrypted to the requester. */
  config: ModelConfig;
}

/**
 * Alice's side. Accepts Bob's request string, encrypts the current model
 * config, and shows the reply for the user to send back.
 *
 * The ephemeral keypair lives only inside `respondToRequest`; this component
 * never holds a private key.
 */
export function ExportShareDialog({ open, onClose, config }: Props) {
  const [request, setRequest] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setRequest('');
      setReply('');
      setError(null);
      setBusy(false);
      setCopied(false);
    }
  }, [open]);

  // Auto-generate the reply as soon as the pasted request is the expected
  // size (33 raw bytes => 44 base64url chars). Anything other length is
  // treated as "still typing" and silently ignored.
  useEffect(() => {
    if (!open) return;
    const trimmed = request.trim();
    setReply('');
    setError(null);
    if (!trimmed) return;
    if (!isShareSupported()) {
      setError('This browser does not support the required WebCrypto primitives.');
      return;
    }
    if (trimmed.length !== 44 || !/^[A-Za-z0-9_-]+$/.test(trimmed)) {
      // Wait for a complete, well-formed input before doing anything.
      return;
    }
    let cancelled = false;
    setBusy(true);
    (async () => {
      try {
        const r = await respondToRequest(trimmed, config);
        if (!cancelled) setReply(r);
      } catch (err) {
        if (!cancelled) setError(`Failed to generate reply: ${(err as Error).message}`);
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, request, config]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reply);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* best-effort */
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Export settings"
      width="max-w-xl"
    >
      <div className="space-y-4 text-sm">
        <ol className="list-decimal space-y-3 pl-5 text-[var(--fg-muted)]">
          <li>
            Paste the request string from the person who wants your model:
            <textarea
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              rows={3}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="mt-2 w-full resize-none rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 font-mono text-xs text-[var(--fg)] outline-none focus:border-blue-500"
            />
          </li>
          <li>
            Send this reply back to them:
            <div className="mt-2 flex gap-2">
              <textarea
                readOnly
                value={reply}
                placeholder={busy ? 'Encrypting…' : '(reply appears once a valid request is pasted)'}
                rows={4}
                className="flex-1 resize-none rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 font-mono text-xs text-[var(--fg)] outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                disabled={!reply}
                className="self-start rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--fg-muted)] hover:bg-[var(--hover)]"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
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
