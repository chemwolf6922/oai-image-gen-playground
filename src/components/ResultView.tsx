'use client';

import type { SessionRecord } from '@/lib/types';
import { pngDataUrl } from '@/lib/util';

interface Props {
  session: SessionRecord;
  /** Called when user wants to use the final image as a reference for a new generation. */
  onUseAsReference?: () => void;
}

function Spinner() {
  return (
    <div className="flex flex-col items-center gap-3 py-12">
      <div
        className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-blue-500"
        aria-label="Generating"
        role="status"
      />
      <div className="text-xs text-white/50">Generating…</div>
    </div>
  );
}

export function ResultView({ session, onUseAsReference }: Props) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white/80">Result</h3>
        <div className="flex gap-2">
          {session.finalPngBase64 && (
            <a
              href={pngDataUrl(session.finalPngBase64)}
              download={`gen-${session.id}.png`}
              className="rounded-md border border-white/10 px-2 py-1 text-xs text-white/80 hover:bg-white/5"
            >
              Download PNG
            </a>
          )}
          {session.finalPngBase64 && onUseAsReference && (
            <button
              type="button"
              onClick={onUseAsReference}
              className="rounded-md border border-white/10 px-2 py-1 text-xs text-white/80 hover:bg-white/5"
            >
              Use as reference
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center">
        {session.status === 'generating' ? (
          <Spinner />
        ) : session.finalPngBase64 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={pngDataUrl(session.finalPngBase64)}
            alt="Generated"
            className="max-h-[70vh] max-w-full rounded object-contain"
          />
        ) : (
          <div className="py-12 text-sm text-white/40">
            {session.status === 'error'
              ? 'Generation failed.'
              : session.status === 'cancelled'
                ? 'Cancelled.'
                : 'No image yet.'}
          </div>
        )}
      </div>

      {session.status === 'error' && session.error && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {session.error}
        </div>
      )}
    </div>
  );
}
