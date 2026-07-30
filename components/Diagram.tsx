"use client";

import { useEffect, useRef, useState } from "react";

// Loads an SVG by diagram_id from public/diagrams/ and applies the response
// contract's `highlight` array by adding the .dg-active class to elements
// whose id matches. The SVG is inlined into the page DOM (not an <img>) for
// three reasons the spec requires: the browser shapes the Nastaliq glosses
// itself, the shared CSS custom-property palette and @font-face cascade in,
// and highlight classes can be toggled on individual elements — none of
// which work with an isolated <img> document.
//
// Fetched markup is cached per id in a module map: on 3G a diagram must
// download once, then re-render across turns (and highlight changes) with
// no refetch.
const svgCache = new Map<string, Promise<string>>();

function loadSvg(id: string): Promise<string> {
  let p = svgCache.get(id);
  if (!p) {
    p = fetch(`/diagrams/${id}.svg`).then((r) => {
      if (!r.ok) throw new Error(`diagram ${id}: HTTP ${r.status}`);
      return r.text();
    });
    svgCache.set(id, p);
  }
  return p;
}

export default function Diagram({
  diagramId,
  highlight,
}: {
  diagramId: string;
  highlight: string[];
}) {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">(
    "loading",
  );
  const hostRef = useRef<HTMLDivElement>(null);
  // Which diagramId's markup is currently sitting in the host div, imperatively
  // set — compared below so a re-render with the same id never touches it.
  const mountedIdRef = useRef<string | null>(null);

  // Injects markup ONLY here, imperatively, never via a JSX
  // dangerouslySetInnerHTML prop. That distinction is load-bearing: a
  // declarative dangerouslySetInnerHTML prop gets re-applied by React on
  // some re-renders even when the html string is unchanged (verified — a
  // highlight-only prop change was enough to trigger a full childList
  // replacement of the SVG, discarding and recreating every node, measured
  // via MutationObserver). Setting innerHTML by hand, inside an effect keyed
  // only on `diagramId`, means this line of code runs exactly once per
  // diagram change and never as a side effect of `highlight` changing.
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    loadSvg(diagramId)
      .then((markup) => {
        if (cancelled || !hostRef.current) return;
        hostRef.current.innerHTML = markup;
        mountedIdRef.current = diagramId;
        setStatus("loaded");
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [diagramId]);

  // Re-apply highlight whenever the mounted markup or the highlight set
  // changes. Pure attribute mutation on existing nodes — clearing every
  // element first makes this idempotent across turns, and it never touches
  // the host div's children, so it can't cause the replacement above.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || status !== "loaded" || mountedIdRef.current !== diagramId) {
      return;
    }
    const wanted = new Set(highlight);
    host.querySelectorAll(".dg-active").forEach((el) => {
      if (!el.id || !wanted.has(el.id)) el.classList.remove("dg-active");
    });
    for (const id of highlight) {
      // getElementById is document-wide; scope to this host so two diagrams
      // on screen never cross-highlight.
      const el = host.querySelector(`[id="${CSS.escape(id)}"]`);
      if (el) el.classList.add("dg-active");
    }
  }, [status, diagramId, highlight]);

  if (status === "failed") {
    // The diagram is a support, never the whole answer — the text already
    // carries the explanation, so a missing SVG degrades silently.
    return null;
  }

  return (
    <div className="diagram-card relative p-2">
      {status === "loading" && (
        <div className="flex h-32 items-center justify-center text-sm text-neutral-400">
          …
        </div>
      )}
      {/* Always rendered once past the first load so hostRef is stable and
          available for the imperative innerHTML set above; hidden (not
          unmounted) while a NEW diagramId is loading, so the previous
          diagram doesn't flash empty mid-swap. Empty in JSX on purpose —
          its content is injected imperatively, outside React's tree. */}
      <div
        ref={hostRef}
        className={status === "loading" ? "hidden" : undefined}
      />
    </div>
  );
}
