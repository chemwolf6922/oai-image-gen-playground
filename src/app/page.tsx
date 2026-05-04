'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GenerationForm, type GenerationFormValues } from '@/components/GenerationForm';
import { ModelSetupDialog } from '@/components/ModelSetupDialog';
import { ResultView } from '@/components/ResultView';
import { SessionList } from '@/components/SessionList';
import { generate } from '@/lib/aoai';
import {
  deleteSession as deleteSessionRecord,
  listSessions,
  loadConfig,
  putSession,
  saveConfig,
} from '@/lib/storage';
import type { ModelConfig, ReferenceImage, SessionRecord } from '@/lib/types';
import { shortenTitle, uuid } from '@/lib/util';

const DEFAULT_FORM: GenerationFormValues = {
  prompt: '',
  size: 'square',
  quality: 'medium',
  referenceImages: [],
};

export default function HomePage() {
  // Hydration-safety: render nothing browser-specific on the server.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [config, setConfig] = useState<ModelConfig | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  // The form is the inputs for the *next* generation. When viewing an existing
  // session, the form starts as a copy of that session's inputs; submitting
  // creates a new session.
  const [form, setForm] = useState<GenerationFormValues>(DEFAULT_FORM);
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Load config + sessions on mount.
  useEffect(() => {
    if (!hydrated) return;
    const cfg = loadConfig();
    setConfig(cfg);
    if (!cfg) setSetupOpen(true);
    listSessions().then((all) => {
      // Any session left in 'generating' from a previous tab/reload is orphaned.
      // Mark it as error so the UI doesn't show a stuck spinner.
      const recovered = all.map((s) =>
        s.status === 'generating'
          ? { ...s, status: 'error' as const, error: 'Interrupted (page was reloaded).' }
          : s,
      );
      for (const s of recovered) {
        if (s !== all.find((o) => o.id === s.id)) void putSession(s);
      }
      setSessions(recovered);
    });
  }, [hydrated]);

  const activeSession = useMemo(
    () => (activeId ? sessions.find((s) => s.id === activeId) ?? null : null),
    [sessions, activeId],
  );

  // When the active session changes, sync the form to its inputs.
  useEffect(() => {
    if (!activeSession) return;
    setForm({
      prompt: activeSession.prompt,
      size: activeSession.size,
      quality: activeSession.quality,
      referenceImages: activeSession.referenceImages.map((r) => ({ ...r })),
    });
  }, [activeSession]);

  const upsertSession = useCallback(async (s: SessionRecord) => {
    await putSession(s);
    setSessions((prev) => {
      const idx = prev.findIndex((p) => p.id === s.id);
      if (idx === -1) return [s, ...prev];
      const next = prev.slice();
      next[idx] = s;
      return next;
    });
  }, []);

  const handleNewSession = () => {
    if (busy) return;
    setActiveId(null);
    setForm(DEFAULT_FORM);
  };

  const handleDeleteSession = async (id: string) => {
    await deleteSessionRecord(id);
    setSessions((prev) => prev.filter((p) => p.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setForm(DEFAULT_FORM);
    }
  };

  const handleSaveConfig = (cfg: ModelConfig) => {
    saveConfig(cfg);
    setConfig(cfg);
    setSetupOpen(false);
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleUseResultAsReference = () => {
    if (!activeSession?.finalPngBase64) return;
    const ref: ReferenceImage = {
      id: uuid(),
      name: `from-session-${activeSession.id.slice(0, 8)}.png`,
      mimeType: 'image/png',
      dataBase64: activeSession.finalPngBase64,
    };
    setForm((f) => ({ ...f, referenceImages: [...f.referenceImages, ref] }));
  };

  const handleSubmit = async () => {
    if (!config) {
      setSetupOpen(true);
      return;
    }
    if (busy) return;
    if (!form.prompt.trim()) return;

    // A submission ALWAYS creates a new session record. Old sessions are
    // immutable from the user's perspective.
    const now = Date.now();
    const newSession: SessionRecord = {
      id: uuid(),
      createdAt: now,
      updatedAt: now,
      title: shortenTitle(form.prompt),
      prompt: form.prompt,
      size: form.size,
      quality: form.quality,
      referenceImages: form.referenceImages.map((r) => ({ ...r })),
      forkedFrom: activeSession?.id,
      status: 'generating',
    };

    await upsertSession(newSession);
    setActiveId(newSession.id);
    setBusy(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const finalB64 = await generate(config, {
        prompt: newSession.prompt,
        size: newSession.size,
        quality: newSession.quality,
        referenceImages: newSession.referenceImages,
        signal: ctrl.signal,
      });
      await upsertSession({
        ...newSession,
        updatedAt: Date.now(),
        status: 'done',
        finalPngBase64: finalB64,
      });
    } catch (err) {
      const aborted =
        ctrl.signal.aborted || (err as Error)?.name === 'AbortError';
      await upsertSession({
        ...newSession,
        updatedAt: Date.now(),
        status: aborted ? 'cancelled' : 'error',
        error: aborted ? undefined : (err as Error).message,
      });
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  // SSR / first-paint placeholder (avoids hydration mismatch on dynamic data).
  if (!hydrated) {
    return (
      <main className="flex min-h-screen items-center justify-center text-white/40">
        Loading…
      </main>
    );
  }

  const viewingExisting = !!activeSession;

  return (
    <main className="flex h-screen overflow-hidden">
      <SessionList
        sessions={sessions}
        activeId={activeId}
        onSelect={(id) => {
          if (busy) return;
          setActiveId(id);
        }}
        onNew={handleNewSession}
        onDelete={handleDeleteSession}
        onOpenSettings={() => setSetupOpen(true)}
      />

      <section className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
          <header className="flex items-center justify-between">
            <h1 className="text-lg font-semibold">AOAI Image Playground</h1>
          </header>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-white/10 bg-[#13161b] p-4">
              <GenerationForm
                values={form}
                onChange={setForm}
                onSubmit={handleSubmit}
                onCancel={handleCancel}
                busy={busy}
                forkLabel={viewingExisting}
              />
            </div>

            <div className="rounded-lg border border-white/10 bg-[#13161b] p-4">
              {activeSession ? (
                <ResultView
                  session={activeSession}
                  onUseAsReference={
                    activeSession.finalPngBase64
                      ? handleUseResultAsReference
                      : undefined
                  }
                />
              ) : (
                <div className="py-16 text-center text-sm text-white/40">
                  No session selected. Fill in a prompt and hit{' '}
                  <span className="text-white/70">Generate</span>.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <ModelSetupDialog
        open={setupOpen}
        initial={config}
        onClose={config ? () => setSetupOpen(false) : undefined}
        onSave={handleSaveConfig}
      />
    </main>
  );
}
