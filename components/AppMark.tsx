"use client";

import { useId } from "react";

// Rehnuma's mark: the guide star (the star you steer by) on a marigold
// speech blob — it points AND it speaks. Same star as the app icon
// (public/icons/icon.svg), so home screen and header agree. Gradient id is
// unique per instance so several marks can share a page.
export default function AppMark({ size = 28 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <defs>
        <radialGradient id={`mk-${id}`} cx="35%" cy="28%" r="85%">
          <stop offset="0" stopColor="var(--ui-accent-hi)" />
          <stop offset="1" stopColor="var(--ui-accent)" />
        </radialGradient>
      </defs>
      <path d="M32 4a28 28 0 1 1-13.4 52.6L8 60l3.4-10.6A28 28 0 0 1 32 4Z" fill={`url(#mk-${id})`} />
      <path d="M32 15 L36.6 27.4 L49 32 L36.6 36.6 L32 49 L27.4 36.6 L15 32 L27.4 27.4 Z" fill="var(--ui-accent-text)" />
    </svg>
  );
}
