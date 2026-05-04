'use client';

import { useRef, useState } from 'react';
import { useImagePreview } from './ImagePreviewProvider';
import type { QualityKey, ReferenceImage, SizeKey } from '@/lib/types';
import { fileToPngBase64, pngDataUrl, uuid } from '@/lib/util';

export interface GenerationFormValues {
  prompt: string;
  size: SizeKey;
  quality: QualityKey;
  referenceImages: ReferenceImage[];
}

interface Props {
  values: GenerationFormValues;
  onChange: (v: GenerationFormValues) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  busy: boolean;
  /**
   * If true, submitting will fork a new session from the currently viewed one.
   * (Just a label change; the parent decides what to do.)
   */
  forkLabel?: boolean;
}

const SIZES: { value: SizeKey; label: string }[] = [
  { value: 'square', label: 'Square (1024×1024)' },
  { value: 'landscape', label: 'Landscape (1536×1024)' },
  { value: 'portrait', label: 'Portrait (1024×1536)' },
];

const QUALITIES: { value: QualityKey; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export function GenerationForm({
  values,
  onChange,
  onSubmit,
  onCancel,
  busy,
  forkLabel,
}: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const preview = useImagePreview();

  const update = <K extends keyof GenerationFormValues>(
    key: K,
    val: GenerationFormValues[K],
  ) => onChange({ ...values, [key]: val });

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImportError(null);
    const next: ReferenceImage[] = [...values.referenceImages];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) {
        setImportError(`Skipped non-image file: ${file.name}`);
        continue;
      }
      try {
        // We only declare PNG output, but we can pass through whatever the
        // user picks. The edits endpoint accepts common image types.
        const b64 = await fileToPngBase64(file);
        next.push({
          id: uuid(),
          name: file.name,
          mimeType: file.type || 'image/png',
          dataBase64: b64,
        });
      } catch (err) {
        setImportError(`Failed to read ${file.name}: ${(err as Error).message}`);
      }
    }
    update('referenceImages', next);
    if (fileInput.current) fileInput.current.value = '';
  };

  const removeRef = (id: string) =>
    update(
      'referenceImages',
      values.referenceImages.filter((r) => r.id !== id),
    );

  return (
    <div className="space-y-4">
      <label className="block">
        <div className="mb-1 text-sm text-[var(--fg-muted)]">Prompt</div>
        <textarea
          value={values.prompt}
          onChange={(e) => update('prompt', e.target.value)}
          rows={4}
          placeholder="Describe the image you want…"
          className="w-full resize-y rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-blue-500"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <div className="mb-1 text-sm text-[var(--fg-muted)]">Size</div>
          <select
            value={values.size}
            onChange={(e) => update('size', e.target.value as SizeKey)}
            className="w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-blue-500"
          >
            {SIZES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <div className="mb-1 text-sm text-[var(--fg-muted)]">Quality</div>
          <select
            value={values.quality}
            onChange={(e) => update('quality', e.target.value as QualityKey)}
            className="w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-blue-500"
          >
            {QUALITIES.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between text-sm text-[var(--fg-muted)]">
          <span>Reference images (optional)</span>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--fg-muted)] hover:bg-[var(--hover)]"
          >
            + Add image
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => void handleFiles(e.target.files)}
          />
        </div>
        {values.referenceImages.length === 0 ? (
          <div className="rounded-md border border-dashed border-[var(--border)] p-3 text-xs text-[var(--fg-subtle)]">
            None added.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {values.referenceImages.map((img) => (
              <div
                key={img.id}
                className="relative h-20 w-20 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--input-bg)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pngDataUrl(img.dataBase64)}
                  alt={img.name}
                  onClick={() => preview.open(pngDataUrl(img.dataBase64), img.name)}
                  className="h-full w-full cursor-zoom-in object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeRef(img.id)}
                  className="absolute right-0 top-0 rounded-bl bg-black/60 px-1 text-xs text-white hover:bg-red-600"
                  aria-label={`Remove ${img.name}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {importError && (
          <div className="mt-2 text-xs text-red-600 dark:text-red-300">{importError}</div>
        )}
      </div>

      <div className="flex items-center gap-2 pt-2">
        <button
          type="button"
          onClick={onSubmit}
          disabled={busy || !values.prompt.trim()}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
        >
          {busy
            ? 'Generating…'
            : forkLabel
              ? 'Generate (new session)'
              : 'Generate'}
        </button>
        {busy && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--fg-muted)] hover:bg-[var(--hover)]"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
