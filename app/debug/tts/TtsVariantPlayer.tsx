"use client";

import { useRef, useState } from "react";

export type TtsVariant = {
  id: string;
  label: string;
  description: string;
  ssml: string;
};

export default function TtsVariantPlayer({
  variants,
}: {
  variants: TtsVariant[];
}) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const audioUrls = useRef<Map<string, string>>(new Map());
  const currentAudio = useRef<HTMLAudioElement | null>(null);

  async function handlePlay(variant: TtsVariant) {
    if (loadingId) return;
    setErrorId(null);
    currentAudio.current?.pause();

    let url = audioUrls.current.get(variant.id);
    if (!url) {
      setLoadingId(variant.id);
      try {
        const res = await fetch("/api/debug/tts-variant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ssml: variant.ssml }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        url = URL.createObjectURL(await res.blob());
        audioUrls.current.set(variant.id, url);
      } catch {
        setErrorId(variant.id);
        return;
      } finally {
        setLoadingId(null);
      }
    }

    const audio = new Audio(url);
    currentAudio.current = audio;
    void audio.play();
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {variants.map((variant) => (
        <div
          key={variant.id}
          className="rounded-lg border border-neutral-300 p-4 dark:border-neutral-700"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold text-neutral-900 dark:text-neutral-100">
              {variant.label}
            </h2>
            <button
              type="button"
              onClick={() => handlePlay(variant)}
              disabled={loadingId !== null}
              className="flex h-9 min-w-20 items-center justify-center gap-1 rounded-full bg-blue-600 px-3 text-sm text-white disabled:opacity-60"
            >
              {loadingId === variant.id ? (
                <span className="animate-pulse">…</span>
              ) : (
                "▶ Play"
              )}
            </button>
          </div>
          <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-400">
            {variant.description}
          </p>
          {errorId === variant.id && (
            <p className="mb-2 text-sm text-red-600 dark:text-red-400">
              Fetch failed — check server logs.
            </p>
          )}
          <pre
            dir="ltr"
            className="overflow-x-auto rounded bg-neutral-100 p-2 text-xs text-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
          >
            {variant.ssml}
          </pre>
        </div>
      ))}
    </div>
  );
}
