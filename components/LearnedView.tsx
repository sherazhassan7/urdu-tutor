"use client";

import TruckBand from "./TruckBands";

import { readLearned, labelFor, subjectOf, type LearnedEntry } from "@/lib/learned";

// «اب تک کیا سیکھا» — the local progress view. Entirely localStorage, no
// accounts. Topics render as readable labels (never raw tags), grouped by
// subject, most-recent first, with a quiet ×count for repeat visits.
export default function LearnedView({ onClose }: { onClose: () => void }) {
  const entries = readLearned();
  const groups: { title: string; items: LearnedEntry[] }[] = [
    { title: "سائنس", items: entries.filter((e) => subjectOf(e.tag) === "science") },
    { title: "maths", items: entries.filter((e) => subjectOf(e.tag) === "maths") },
  ].map((g) => ({ ...g, items: [...g.items].sort((a, b) => b.last - a.last) }));
  const empty = entries.length === 0;

  return (
    <div className="ui-ground-dim flex h-dvh justify-center bg-[var(--ui-page-dim)]">
      <div className="ui-ground flex h-full w-full max-w-md flex-col min-[28rem]:border-x min-[28rem]:border-[var(--ui-line)] md:max-w-xl lg:max-w-2xl">
        <header className="relative shrink-0 border-b border-[var(--ui-line)] px-4 py-3 text-center">
          <h1 className="text-lg font-semibold text-[var(--ui-ink)]">
            اب تک کیا سیکھا
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="واپس"
            className="absolute inset-y-0 right-2 my-auto flex h-11 w-11 items-center justify-center rounded-full text-[var(--ui-ink-2)]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </header>
        <TruckBand />

        <div className="flex-1 overflow-y-auto overscroll-contain p-4">
          {empty ? (
            <p
              dir="rtl"
              className="mt-8 text-center leading-loose text-[var(--ui-ink-2)]"
            >
              ابھی یہاں کچھ نہیں — پہلا سوال پوچھو تو نظر آئے گا۔
            </p>
          ) : (
            groups.map(
              (g) =>
                g.items.length > 0 && (
                  <section key={g.title} className="mb-6">
                    <h2
                      dir="rtl"
                      className="mb-3 text-base font-bold text-[var(--ui-ink)]"
                    >
                      {g.title}
                    </h2>
                    <ul className="flex flex-col gap-2">
                      {g.items.map((e) => (
                        <li
                          key={e.tag}
                          dir="rtl"
                          className="flex min-h-11 items-center justify-between rounded-xl border border-[var(--ui-line)] bg-[var(--ui-paper)] px-4 py-2"
                        >
                          <span dir="ltr" className="text-sm font-medium text-[var(--ui-ink)]">
                            {labelFor(e.tag)}
                          </span>
                          {e.count > 1 && (
                            <span dir="ltr" className="text-xs text-[var(--ui-ink-2)]">
                              ×{e.count}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                ),
            )
          )}
        </div>
      </div>
    </div>
  );
}
