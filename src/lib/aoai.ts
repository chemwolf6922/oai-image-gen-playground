// Azure OpenAI image generation client.
//
// Two endpoints:
//   POST <endpointUrl>                                                       (generations)
//   POST <endpointUrl with /images/generations replaced by /images/edits>    (edits, multipart)

import type { ModelConfig, QualityKey, ReferenceImage, SizeKey } from './types';
import { SIZE_TO_API } from './types';

export interface GenerateParams {
  prompt: string;
  size: SizeKey;
  quality: QualityKey;
  referenceImages: ReferenceImage[];
  signal?: AbortSignal;
}

function deriveEditsUrl(generationsUrl: string): string {
  return generationsUrl.replace('/images/generations', '/images/edits');
}

function base64ToBlob(b64: string, mime = 'image/png'): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/**
 * Run a generation or edit and resolve with the final PNG (base64, no data URL prefix).
 */
export async function generate(
  config: ModelConfig,
  params: GenerateParams,
): Promise<string> {
  const hasRefs = params.referenceImages.length > 0;
  const url = hasRefs ? deriveEditsUrl(config.endpointUrl) : config.endpointUrl;
  const sizeStr = SIZE_TO_API[params.size];

  let body: BodyInit;
  const headers: Record<string, string> = { 'api-key': config.apiKey };

  if (hasRefs) {
    const fd = new FormData();
    fd.append('prompt', params.prompt);
    fd.append('size', sizeStr);
    fd.append('quality', params.quality);
    fd.append('n', '1');
    fd.append('output_format', 'png');
    for (const ref of params.referenceImages) {
      const blob = base64ToBlob(ref.dataBase64, ref.mimeType || 'image/png');
      fd.append('image[]', blob, ref.name || 'reference.png');
    }
    body = fd;
  } else {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify({
      prompt: params.prompt,
      size: sizeStr,
      quality: params.quality,
      n: 1,
      output_format: 'png',
    });
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body,
    signal: params.signal,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (res.status === 404 && hasRefs) {
      throw new Error(
        'The /images/edits endpoint returned 404. Your api-version likely does not support image edits — try a newer one such as 2025-04-01-preview in Model settings.',
      );
    }
    throw new Error(`HTTP ${res.status} ${res.statusText}: ${text.slice(0, 500)}`);
  }

  const json = (await res.json().catch(() => null)) as
    | { data?: Array<{ b64_json?: string }> }
    | null;
  const b64 = json?.data?.[0]?.b64_json;
  if (!b64) throw new Error('Response missing data[0].b64_json');
  return b64;
}
