// Shared types for the app.

export type SizeKey = 'square' | 'landscape' | 'portrait';
export type QualityKey = 'low' | 'medium' | 'high';

export const SIZE_TO_API: Record<SizeKey, string> = {
  square: '1024x1024',
  landscape: '1536x1024',
  portrait: '1024x1536',
};

export interface ModelConfig {
  /**
   * Full Azure OpenAI generations endpoint URL,
   * e.g. https://<resource>.openai.azure.com/openai/deployments/<deployment>/images/generations?api-version=2025-04-01-preview
   * The /images/edits endpoint is derived by replacing the last path segment.
   */
  endpointUrl: string;
  apiKey: string;
}

export interface ReferenceImage {
  /** Stable id within the session. */
  id: string;
  /** Original filename (best-effort). */
  name: string;
  /** Always image/png in this app. */
  mimeType: string;
  /** Raw bytes as a base64 string (no data URL prefix). */
  dataBase64: string;
}

export type SessionStatus = 'idle' | 'generating' | 'done' | 'error' | 'cancelled';

export interface SessionRecord {
  id: string;
  createdAt: number;
  updatedAt: number;
  /** Short label for the sidebar (derived from prompt). */
  title: string;

  // Inputs
  prompt: string;
  size: SizeKey;
  quality: QualityKey;
  referenceImages: ReferenceImage[];

  // Lineage: id of the session this one was forked from, if any.
  forkedFrom?: string;

  // Output
  status: SessionStatus;
  /** Final PNG bytes as base64 (no data URL prefix). */
  finalPngBase64?: string;
  error?: string;
}
