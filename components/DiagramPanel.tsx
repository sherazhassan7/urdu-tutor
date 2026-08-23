"use client";

import { useEffect, useState } from "react";
import Diagram from "./Diagram";

// Auto-expand the FIRST time a diagram appears in a session (a collapsed
// strip is discoverable only if the student already knows diagrams exist);
// after that first reveal, new diagrams arrive collapsed unless tapped.
// sessionStorage scopes "session" to the tab, surviving reloads.
const AUTO_EXPAND_KEY = "diagram_auto_expanded";

// The pinned diagram, redesigned as a collapsible strip (it used to be an
// always-open panel that could take half the viewport and bury the tutor's
// text). Collapsed by default: a fixed-height strip with a thumbnail and the
// diagram's title; tap to expand. Expanded height is capped in CSS
// (.dg-panel-body svg) so it can never dominate the screen, and the panel
// lives in normal flex flow above the scroll area, so it never overlays the
// conversation. The full Diagram stays mounted while collapsed (hidden via
// max-height), so expanding is instant and never refetches or reflashes.
export default function DiagramPanel({
  diagramId,
  highlight,
  onExpandedChange,
}: {
  diagramId: string;
  highlight: string[];
  // Fires AFTER the 200ms max-height transition settles, so the parent can
  // re-anchor its scroll — the expanding panel shrinks the scroll area and
  // otherwise buries the newest message (the check question) below the fold.
  onExpandedChange?: (expanded: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState("");

  function setExpandedNotify(next: boolean) {
    setExpanded(next);
    if (onExpandedChange) setTimeout(() => onExpandedChange(next), 230);
  }

  useEffect(() => {
    try {
      if (!sessionStorage.getItem(AUTO_EXPAND_KEY)) {
        sessionStorage.setItem(AUTO_EXPAND_KEY, "1");
        setExpandedNotify(true);
      }
    } catch {
      // Storage unavailable — stay collapsed, the strip is still tappable.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="shrink-0 border-b border-[var(--ui-line)] bg-[var(--ui-paper)]">
      <button
        type="button"
        dir="rtl"
        onClick={() => setExpandedNotify(!expanded)}
        aria-expanded={expanded}
        className="flex h-12 w-full items-center gap-3 px-4 text-right"
      >
        {/* Thumbnail: its own tiny copy of the cached SVG, no highlights. */}
        <span
          className="dg-thumb block h-8 w-8 shrink-0 overflow-hidden rounded-md bg-white ring-1 ring-[var(--ui-line)]"
          aria-hidden="true"
        >
          <Diagram diagramId={diagramId} highlight={[]} />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--ui-ink)]">
          خاکہ:{" "}
          <span dir="ltr" className="inline-block align-middle text-[var(--ui-ink-2)]">
            {title}
          </span>
        </span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-4 w-4 shrink-0 text-[var(--ui-ink-2)] transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div
        className={`dg-panel-body overflow-hidden transition-[max-height] duration-200 ease-out ${
          expanded ? "max-h-[min(38dvh,320px)]" : "max-h-0"
        }`}
      >
        <Diagram diagramId={diagramId} highlight={highlight} onTitle={setTitle} />
      </div>
    </div>
  );
}
