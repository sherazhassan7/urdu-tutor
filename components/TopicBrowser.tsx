"use client";

import Diagram from "./Diagram";
import { TOPIC_GROUPS } from "@/lib/topics";

// Full-screen topic browser: what the tutor covers, grouped by subject.
// Strong topics (diagram and/or curated coverage) lead as 2-column cards —
// the ones with diagrams show a live thumbnail of the actual SVG; the rest
// of the syllabus follows as smaller chips under «کچھ اور topics», so five
// well-covered topics are never presented as equals of thirty. Tapping
// anything closes the browser and sends the question.
export default function TopicBrowser({
  onPick,
  onClose,
}: {
  onPick: (ask: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="flex h-dvh justify-center bg-neutral-100 dark:bg-neutral-900">
      <div className="flex h-full w-full max-w-md flex-col bg-white dark:bg-neutral-950 md:max-w-xl md:border-x md:border-neutral-200 lg:max-w-2xl dark:md:border-neutral-800">
        <header className="relative shrink-0 border-b border-neutral-200 px-4 py-3 text-center dark:border-neutral-800">
          <h1 className="text-lg font-semibold text-neutral-900 dark:text-neutral-50">
            سب topics
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="واپس"
            className="absolute inset-y-0 right-2 my-auto flex h-11 w-11 items-center justify-center rounded-full text-neutral-600 dark:text-neutral-300"
          >
            {/* RTL back arrow: points right */}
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

        <div className="flex-1 overflow-y-auto overscroll-contain p-4">
          {TOPIC_GROUPS.map((group) => (
            <section key={group.subject} className="mb-6 last:mb-2">
              <h2
                dir="rtl"
                className="mb-3 text-base font-bold text-neutral-900 dark:text-neutral-50"
              >
                {group.subject}
              </h2>

              <div className="mb-3 grid grid-cols-2 gap-2">
                {group.strong.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => onPick(t.ask)}
                    className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 p-2 active:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/40"
                  >
                    {t.diagramId ? (
                      <span
                        className="dg-thumb block h-12 w-12 overflow-hidden rounded-lg bg-white ring-1 ring-neutral-200 dark:ring-neutral-700"
                        aria-hidden="true"
                      >
                        <Diagram diagramId={t.diagramId} highlight={[]} />
                      </span>
                    ) : (
                      <span
                        className="flex h-12 w-12 items-center justify-center rounded-lg bg-white text-2xl ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-700"
                        aria-hidden="true"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-6 w-6 text-blue-600 dark:text-blue-400"
                        >
                          <path d="M12 3a6.5 6.5 0 0 1 6.5 6.5c0 1.9-.9 3.2-1.9 4.4-.8 1-1.6 1.9-1.6 3.1h-6c0-1.2-.8-2.1-1.6-3.1-1-1.2-1.9-2.5-1.9-4.4A6.5 6.5 0 0 1 12 3Z" />
                          <path d="M9 21h6" />
                        </svg>
                      </span>
                    )}
                    <span className="text-center text-sm font-medium leading-tight text-blue-900 dark:text-blue-200">
                      {t.label}
                    </span>
                  </button>
                ))}
              </div>

              <p
                dir="rtl"
                className="mb-2 text-sm text-neutral-500 dark:text-neutral-400"
              >
                کچھ اور topics:
              </p>
              <div className="flex flex-wrap gap-2">
                {group.more.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => onPick(t.ask)}
                    className="min-h-11 rounded-full border border-neutral-300 px-4 py-2 text-sm text-neutral-700 active:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:active:bg-neutral-800"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
