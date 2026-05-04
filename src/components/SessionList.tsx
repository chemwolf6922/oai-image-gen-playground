'use client';

import type { SessionRecord } from '@/lib/types';
import { formatTimestamp } from '@/lib/util';

interface Props {
  sessions: SessionRecord[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onOpenSettings: () => void;
}

export function SessionList({
  sessions,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onOpenSettings,
}: Props) {
  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-white/10 bg-[#0f1216]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-3">
        <span className="text-sm font-semibold">Sessions</span>
        <button
          type="button"
          onClick={onNew}
          className="rounded-md bg-blue-600 px-2 py-1 text-xs font-medium hover:bg-blue-500"
        >
          + New
        </button>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto">
        {sessions.length === 0 ? (
          <div className="px-3 py-4 text-xs text-white/40">
            No sessions yet. Click <span className="text-white/70">+ New</span> to start.
          </div>
        ) : (
          <ul>
            {sessions.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onSelect(s.id)}
                  className={`group flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-white/5 ${
                    activeId === s.id ? 'bg-white/10' : ''
                  }`}
                >
                  <div className="flex-1 overflow-hidden">
                    <div className="truncate text-white/90">{s.title}</div>
                    <div className="truncate text-xs text-white/40">
                      {formatTimestamp(s.createdAt)} · {s.size} · {s.quality}
                      {s.referenceImages.length > 0
                        ? ` · ${s.referenceImages.length} ref`
                        : ''}
                      {s.status === 'generating' ? ' · generating…' : ''}
                      {s.status === 'error' ? ' · error' : ''}
                    </div>
                  </div>
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm('Delete this session?')) onDelete(s.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.stopPropagation();
                        if (confirm('Delete this session?')) onDelete(s.id);
                      }
                    }}
                    className="invisible rounded p-1 text-white/40 hover:bg-white/10 hover:text-red-300 group-hover:visible"
                    aria-label="Delete session"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M3 6h18 M8 6V4h8v2 M6 6l1 14h10l1-14" />
                    </svg>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="border-t border-white/10 px-3 py-2">
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full rounded-md border border-white/10 px-2 py-1.5 text-xs text-white/70 hover:bg-white/5"
        >
          Model settings
        </button>
      </div>
    </aside>
  );
}
