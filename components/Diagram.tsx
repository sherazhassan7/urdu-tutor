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
  onTitle,
}: {
  diagramId: string;
  highlight: string[];
  // Reports the mounted diagram's English title (aria-label) — the pinned
  // panel's collapsed strip uses it as the label.
  onTitle?: (title: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  // Which diagramId's markup is actually in the host div. STATE, not a ref:
  // the highlight effect must re-run after a swap even when no other state
  // changed (a cached swap changes no loading flags).
  const [mountedId, setMountedId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const onTitleRef = useRef(onTitle);
  onTitleRef.current = onTitle;

  // Imperative innerHTML, keyed ONLY on diagramId — never a declarative
  // dangerouslySetInnerHTML prop (React re-applies those on unrelated
  // re-renders, discarding and recreating every SVG node; measured via
  // MutationObserver).
  //
  // Flicker fix (diagnosed live with a MutationObserver): the previous
  // version set a "loading" state up-front on every id change, which hid the
  // mounted SVG and showed a placeholder for one paint frame before the
  // (usually cached) markup swapped in — a visible blink plus a layout jump
  // on every diagram change. Now the OLD diagram stays visible until the new
  // markup is ready, and the swap is a single mutation. There is no hidden
  // state and no placeholder while something is on screen.
  useEffect(() => {
    let cancelled = false;
    loadSvg(diagramId)
      .then((markup) => {
        if (cancelled || !hostRef.current) return;
        hostRef.current.innerHTML = markup;
        setMountedId(diagramId);
        setFailed(false);
        const svg = hostRef.current.querySelector("svg");
        const title =
          svg?.getAttribute("data-title-en") ??
          svg?.getAttribute("aria-label") ??
          "";
        if (title) onTitleRef.current?.(title);
      })
      .catch(() => {
        // Keep whatever is already mounted (degrade silently — the text
        // carries the explanation); only report failure if there is nothing.
        if (!cancelled && !hostRef.current?.firstChild) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [diagramId]);

  // Re-apply highlight whenever the mounted markup or the highlight set
  // changes. Pure attribute mutation on existing nodes — clearing every
  // element first makes this idempotent across turns.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || mountedId !== diagramId) return;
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

    // A teacher taps the part before tracing it: one ring (dg-ping) per
    // highlighted part, dropped at its centre in root coordinates, expands
    // and fades ahead of the outline draw (timing in globals.css). Three at
    // most, 160ms apart. Skipped under reduced motion and for anything
    // unrendered (getBBox throws) — the highlight itself never depends on
    // it.
    host.querySelectorAll(".dg-ping").forEach((n) => n.remove());
    const svg = host.querySelector("svg");
    if (
      !svg ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    let i = 0;
    for (const id of highlight.slice(0, 3)) {
      const el = host.querySelector<SVGGraphicsElement>(
        `[id="${CSS.escape(id)}"]`,
      );
      if (!el) continue;
      try {
        const box = el.getBBox();
        const rootCtm = svg.getScreenCTM();
        const elCtm = el.getScreenCTM();
        if (!rootCtm || !elCtm || box.width + box.height === 0) continue;
        const toRoot = rootCtm.inverse().multiply(elCtm);
        const c = new DOMPoint(
          box.x + box.width / 2,
          box.y + box.height / 2,
        ).matrixTransform(toRoot);
        const k = Math.hypot(toRoot.a, toRoot.b);
        // Finger-sized: a tap marks a part's centre, it does not outline
        // the part (the outline draw that follows does that). Capped at
        // 18% of the drawing's short side so a large group still gets a
        // tap, not a halo around the whole picture.
        const vb = svg.viewBox.baseVal;
        const cap = 0.18 * Math.min(vb.width || 320, vb.height || 320);
        const half = (Math.max(box.width, box.height) / 2) * k;
        const r = Math.min(half + 6, cap);
        // A finger lands ON the part. For a part bigger than the finger —
        // a wall, a membrane, a whole organ — the centre of its box is
        // usually empty space (the middle of the cell, not its wall), so
        // the tap moves to the top-centre of the part's outline instead.
        const at =
          half > cap
            ? new DOMPoint(box.x + box.width / 2, box.y).matrixTransform(
                toRoot,
              )
            : c;
        const ring = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "circle",
        );
        ring.setAttribute("class", "dg-ping");
        ring.setAttribute("cx", String(at.x));
        ring.setAttribute("cy", String(at.y));
        ring.setAttribute("r", String(r));
        ring.style.animationDelay = `calc(var(--ping-delay, 0ms) + ${i * 160}ms)`;
        svg.appendChild(ring);
        i++;
      } catch {
        // unrendered — no ring
      }
    }
  }, [mountedId, diagramId, highlight]);

  if (failed) {
    // The diagram is a support, never the whole answer — a missing SVG
    // degrades silently.
    return null;
  }

  return (
    <div className="diagram-card relative p-2">
      {/* Empty in JSX on purpose — content is injected imperatively,
          outside React's tree, so highlight-only re-renders never touch
          the SVG nodes. */}
      <div ref={hostRef} />
    </div>
  );
}
