'use client';

import { useEffect, useState } from 'react';
import { Dialog } from './Dialog';
import { ExportShareDialog } from './ExportShareDialog';
import { ImportShareDialog } from './ImportShareDialog';
import { isShareSupported } from '@/lib/share';
import type { ModelConfig } from '@/lib/types';

interface Props {
  open: boolean;
  /** Existing config (when editing) or null when first-time setup. */
  initial: ModelConfig | null;
  onClose?: () => void;
  onSave: (cfg: ModelConfig) => void;
}

export function ModelSetupDialog({ open, initial, onClose, onSave }: Props) {
  const [endpointUrl, setEndpointUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const shareSupported = isShareSupported();

  useEffect(() => {
    if (open) {
      setEndpointUrl(initial?.endpointUrl ?? '');
      setApiKey(initial?.apiKey ?? '');
      setError(null);
      setShowKey(false);
    }
  }, [open, initial]);

  const handleSave = () => {
    const url = endpointUrl.trim();
    const key = apiKey.trim();
    if (!url || !key) {
      setError('Both fields are required.');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      setError('Endpoint URL is not a valid URL.');
      return;
    }
    if (parsed.protocol !== 'https:') {
      setError('Endpoint URL must use HTTPS.');
      return;
    }
    if (!parsed.pathname.includes('/images/generations')) {
      setError(
        'Endpoint URL should point to /openai/deployments/<deployment>/images/generations.',
      );
      return;
    }
    if (!parsed.searchParams.get('api-version')) {
      setError('Endpoint URL must include an api-version query parameter.');
      return;
    }
    onSave({ endpointUrl: url, apiKey: key });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissable={!!initial}
      title={initial ? 'Update settings' : 'Configure settings'}
      width="max-w-xl"
      footer={
        <>
          {initial && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--fg-muted)] hover:bg-[var(--hover)]"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-500"
          >
            Save
          </button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <p className="text-[var(--fg-subtle)]">
          Credentials are stored only in this browser. Any site under the same origin
          can read them — only configure on origins you trust.
        </p>

        {shareSupported && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="rounded-md border border-[var(--border)] bg-[var(--hover)] px-3 py-1.5 text-xs text-[var(--fg-muted)] hover:bg-[var(--hover-strong)]"
            >
              Import settings
            </button>
            {initial && (
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="rounded-md border border-[var(--border)] bg-[var(--hover)] px-3 py-1.5 text-xs text-[var(--fg-muted)] hover:bg-[var(--hover-strong)]"
              >
                Export settings
              </button>
            )}
          </div>
        )}

        <label className="block">
          <div className="mb-1 text-[var(--fg-muted)]">Endpoint URL</div>
          <input
            type="url"
            value={endpointUrl}
            onChange={(e) => setEndpointUrl(e.target.value)}
            placeholder="https://<resource>.openai.azure.com/openai/deployments/<deployment>/images/generations?api-version=..."
            className="w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 font-mono text-xs text-[var(--fg)] outline-none focus:border-blue-500"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />
        </label>

        <label className="block">
          <div className="mb-1 flex items-center justify-between text-[var(--fg-muted)]">
            <span>API key</span>
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="text-xs text-[var(--fg-subtle)] hover:text-[var(--fg)]"
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <input
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Azure OpenAI api-key"
            className="w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 font-mono text-xs text-[var(--fg)] outline-none focus:border-blue-500"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />
        </label>

        {error && (
          <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-200">
            {error}
          </div>
        )}
      </div>

      <ImportShareDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(cfg) => {
          setImportOpen(false);
          onSave(cfg);
        }}
      />
      {initial && (
        <ExportShareDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          config={initial}
        />
      )}
    </Dialog>
  );
}
