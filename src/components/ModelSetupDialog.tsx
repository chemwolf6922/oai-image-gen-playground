'use client';

import { useEffect, useState } from 'react';
import { Dialog } from './Dialog';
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
      title={initial ? 'Update model configuration' : 'Configure your model'}
      width="max-w-xl"
      footer={
        <>
          {initial && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-white/10 px-3 py-1.5 text-sm text-white/80 hover:bg-white/5"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium hover:bg-blue-500"
          >
            Save
          </button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <p className="text-white/60">
          Credentials are stored only in this browser. Any site under the same origin
          can read them — only configure on origins you trust.
        </p>

        <label className="block">
          <div className="mb-1 text-white/80">Endpoint URL</div>
          <input
            type="url"
            value={endpointUrl}
            onChange={(e) => setEndpointUrl(e.target.value)}
            placeholder="https://<resource>.openai.azure.com/openai/deployments/<deployment>/images/generations?api-version=..."
            className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 font-mono text-xs outline-none focus:border-blue-500"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />
        </label>

        <label className="block">
          <div className="mb-1 flex items-center justify-between text-white/80">
            <span>API key</span>
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="text-xs text-white/50 hover:text-white"
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <input
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Azure OpenAI api-key"
            className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 font-mono text-xs outline-none focus:border-blue-500"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />
        </label>

        {error && (
          <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        )}
      </div>
    </Dialog>
  );
}
