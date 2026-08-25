"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Diagram from "./Diagram";
import manifest from "@/lib/diagram-manifest.json";

// A diagram belongs to ONE message: it renders inside the tutor bubble it
// came from, under the text it illustrates, and scrolls with it like any
// other content. Height is capped so a tall diagram can't dominate the
// bubble; tapping opens a full-screen viewer for a proper look. The box is
// sized from the manifest's viewBox up front, so the check question below
// is already in its final place before the SVG has even loaded.
const ASPECT: Record<string, number> = Object.fromEntries(
  (manifest as { id: string; viewBox?: string }[]).map((d) => {
    const [, , w, h] = (d.viewBox || "0 0 360 300").split(/\s+/).map(Number);
    return [d.id, w && h ? w / h : 1.2];
  }),
);
const INLINE_CAP_PX = 240;

export default function InlineDiagram({
  diagramId,
  highlight,
}: {
  diagramId: string;
  highlight: string[];
}) {
  const [open, setOpen] = useState(false);
  const ratio = ASPECT[diagramId] ?? 1.2;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        dir="ltr"
        onClick={() => setOpen(true)}
        aria-label="خاکہ"
        className="dg-inline mt-3 block overflow-hidden rounded-xl ring-1 ring-[var(--ui-line)] active:opacity-90"
        style={{
          width: `${Math.round(INLINE_CAP_PX * ratio)}px`,
          maxWidth: "100%",
          aspectRatio: `${ratio}`,
        }}
      >
        <Diagram diagramId={diagramId} highlight={highlight} />
      </button>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="خاکہ"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ui-page-dim)]/95 p-4"
          >
            <div
              dir="ltr"
              onClick={(e) => e.stopPropagation()}
              className="dg-full w-full max-w-lg"
            >
              <Diagram diagramId={diagramId} highlight={highlight} />
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 h-11 rounded-full bg-[var(--ui-page)] px-4 text-sm font-medium text-[var(--ui-ink)] ring-1 ring-[var(--ui-line)]"
            >
              بند کریں
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
