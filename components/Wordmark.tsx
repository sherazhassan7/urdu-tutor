"use client";

import AppMark from "./AppMark";

// The bilingual lockup (identity review, 2026-08-24): «رہنما» carries the
// header, a small tracked REHNUMA caption ties it to the URL and the
// launcher label. The Nastaliq is live text in the font the app already
// loads (weight 400 — the self-hosted subset has no bold, and synthetic
// bold ruins Nastaliq); the caption is the system sans, deliberately small.
export default function Wordmark({ size = "sm", mark = true }: { size?: "sm" | "lg"; mark?: boolean }) {
  const big = size === "lg";
  return (
    <span className="inline-flex items-center gap-2" dir="rtl">
      {mark && <AppMark size={big ? 64 : 30} />}
      <span className="flex flex-col items-center">
        <span
          className={`text-[var(--ui-ink)] ${big ? "text-4xl" : "text-[22px]"}`}
          style={{ lineHeight: 1.15 }}
        >
          رہنما
        </span>
        <span
          dir="ltr"
          className={`font-semibold uppercase text-[var(--ui-ink-2)] ${big ? "text-xs tracking-[0.28em]" : "text-[9px] tracking-[0.22em]"}`}
          style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif", unicodeBidi: "isolate", marginTop: big ? 2 : 0 }}
        >
          Rehnuma
        </span>
      </span>
    </span>
  );
}
