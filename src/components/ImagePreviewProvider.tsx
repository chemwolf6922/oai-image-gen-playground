'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { ImageLightbox } from './ImageLightbox';

interface PreviewContextValue {
  open: (src: string, alt?: string) => void;
}

const PreviewContext = createContext<PreviewContextValue | null>(null);

export function ImagePreviewProvider({ children }: { children: React.ReactNode }) {
  const [src, setSrc] = useState<string | null>(null);
  const [alt, setAlt] = useState<string | undefined>(undefined);

  const open = useCallback((s: string, a?: string) => {
    setSrc(s);
    setAlt(a);
  }, []);

  const close = useCallback(() => {
    setSrc(null);
    setAlt(undefined);
  }, []);

  return (
    <PreviewContext.Provider value={{ open }}>
      {children}
      <ImageLightbox src={src} alt={alt} onClose={close} />
    </PreviewContext.Provider>
  );
}

export function useImagePreview(): PreviewContextValue {
  const ctx = useContext(PreviewContext);
  if (!ctx) {
    throw new Error('useImagePreview must be used inside <ImagePreviewProvider>');
  }
  return ctx;
}
