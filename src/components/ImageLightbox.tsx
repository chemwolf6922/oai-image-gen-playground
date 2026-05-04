'use client';

import { useEffect, useRef, useState } from 'react';

interface Props {
  /** PNG data URL (or any image src). */
  src: string | null;
  alt?: string;
  onClose: () => void;
}

/**
 * Fullscreen image viewer with mouse-wheel zoom and click-and-drag pan.
 * Double-click toggles between fit-to-screen and 100% (or 200% on very small images).
 */
export function ImageLightbox({ src, alt, onClose }: Props) {
  const [scale, setScale] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const dragRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Reset transform whenever a new image opens.
  useEffect(() => {
    if (src) {
      setScale(1);
      setTx(0);
      setTy(0);
      setNatural(null);
    }
  }, [src]);

  // Esc to close.
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.0015);
    setScale((s) => Math.min(20, Math.max(0.1, s * factor)));
  };

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    dragRef.current = { x: e.clientX, y: e.clientY, tx, ty };
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    setTx(dragRef.current.tx + (e.clientX - dragRef.current.x));
    setTy(dragRef.current.ty + (e.clientY - dragRef.current.y));
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const fitToScreen = () => {
    setScale(1);
    setTx(0);
    setTy(0);
  };

  const onDoubleClick = () => {
    if (!natural || !containerRef.current) return;
    const cw = containerRef.current.clientWidth;
    const ch = containerRef.current.clientHeight;
    // The base "scale = 1" already fits the image inside the viewport via CSS
    // (object-contain). Double-click switches to 1:1 device pixels relative
    // to that fit. Compute the multiplier needed to show natural size.
    const baseW = Math.min(cw, (ch * natural.w) / natural.h);
    const target = natural.w / baseW;
    if (Math.abs(scale - 1) < 0.01) {
      setScale(target > 1.05 ? target : 2);
    } else {
      fitToScreen();
    }
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={onWheel}
      onMouseMove={onMouseMove}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      role="dialog"
      aria-modal="true"
      aria-label={alt || 'Image viewer'}
    >
      <div
        className="absolute right-3 top-3 z-10 flex gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setScale((s) => Math.max(0.1, s / 1.25))}
          className="rounded-md border border-white/20 bg-black/40 px-2 py-1 text-xs text-white hover:bg-black/60"
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          onClick={fitToScreen}
          className="rounded-md border border-white/20 bg-black/40 px-2 py-1 text-xs text-white hover:bg-black/60"
        >
          {Math.round(scale * 100)}%
        </button>
        <button
          type="button"
          onClick={() => setScale((s) => Math.min(20, s * 1.25))}
          className="rounded-md border border-white/20 bg-black/40 px-2 py-1 text-xs text-white hover:bg-black/60"
          aria-label="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-white/20 bg-black/40 px-2 py-1 text-xs text-white hover:bg-black/60"
          aria-label="Close"
        >
          ✕
        </button>
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt || ''}
        draggable={false}
        onLoad={(e) => {
          const img = e.currentTarget;
          setNatural({ w: img.naturalWidth, h: img.naturalHeight });
        }}
        onMouseDown={onMouseDown}
        onDoubleClick={onDoubleClick}
        style={{
          transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
          cursor: dragRef.current ? 'grabbing' : 'grab',
        }}
        className="max-h-[95vh] max-w-[95vw] select-none object-contain will-change-transform"
      />
    </div>
  );
}
