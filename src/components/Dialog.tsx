'use client';

import { useEffect, useRef } from 'react';

interface DialogProps {
  open: boolean;
  onClose?: () => void;
  /** When false, clicking the backdrop or pressing Esc cannot close. */
  dismissable?: boolean;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}

export function Dialog({
  open,
  onClose,
  dismissable = true,
  title,
  children,
  footer,
  width = 'max-w-lg',
}: DialogProps) {
  useEffect(() => {
    if (!open || !dismissable) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismissable, onClose]);

  // Track whether the press began on the backdrop. We only treat it as a
  // backdrop click if BOTH mousedown and mouseup happened on the backdrop —
  // otherwise selecting text inside the dialog and releasing outside would
  // accidentally dismiss it.
  const pressedOnBackdrop = useRef(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md"
      onMouseDown={(e) => {
        pressedOnBackdrop.current = e.target === e.currentTarget;
      }}
      onMouseUp={(e) => {
        const wasBackdropPress = pressedOnBackdrop.current;
        pressedOnBackdrop.current = false;
        if (!dismissable) return;
        if (wasBackdropPress && e.target === e.currentTarget) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${width} mx-4 rounded-xl border border-[var(--border)] bg-[var(--surface-3)] shadow-2xl`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
          <h2 className="text-base font-semibold text-[var(--fg)]">{title}</h2>
          {dismissable && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-[var(--fg-subtle)] hover:bg-[var(--hover-strong)] hover:text-[var(--fg)]"
              aria-label="Close"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M6 6 18 18 M6 18 18 6" />
              </svg>
            </button>
          )}
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-[var(--border)] bg-[var(--footer-bg)] px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
