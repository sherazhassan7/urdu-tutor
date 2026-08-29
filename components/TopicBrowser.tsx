"use client";

import TruckBand from "./TruckBands";

import { useState } from "react";
import Diagram from "./Diagram";
import { TOPIC_GROUPS, type Topic } from "@/lib/topics";
import { bankForTopic } from "@/lib/practice";

// Full-screen syllabus browser: every Grade 6 science chapter and maths
// sub-domain (lib/topics.ts), one accordion row each. Rows show honest
// capability markers — a picture glyph when real diagrams exist, a check
// badge when curated follow-ups exist ("strong") — and strong topics sort
// first in their subject, so well-covered topics are never presented as
// equals of the rest. Tapping a row reveals its curated starter questions;
// tapping a question closes the browser and sends it as a chat message.

function DiagramMarker() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-label="diagram"
      role="img"
    >
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.5-3.5L7 22" />
    </svg>
  );
}

function StrongMarker() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-label="strong coverage"
      role="img"
    >
      <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function SubjectIcon({ subject }: { subject: "science" | "maths" }) {
  return subject === "science" ? (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
      <path d="M9 3h6M10 3v6l-5 8.5A2 2 0 0 0 6.7 21h10.6a2 2 0 0 0 1.7-3.5L14 9V3" />
      <path d="M8 15h8" />
    </svg>
  ) : (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 9h8M8 13h3M13 13h3M8 17h3M13 17h3" />
    </svg>
  );
}

function TopicRow({
  topic,
  subject,
  expanded,
  onToggle,
  onPick,
  onPractice,
}: {
  topic: Topic;
  subject: "science" | "maths";
  expanded: boolean;
  onToggle: () => void;
  onPick: (ask: string) => void;
  onPractice: (bankId: string) => void;
}) {
  const practiceBank = bankForTopic(topic.id);
  return (
    <div className={`card overflow-hidden rounded-2xl ${subject === "science" ? "sci" : "math-t"}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-right"
      >
        {/* The row's first diagram, live — illustration in the list itself,
            so twelve chapters never read as twelve identical pills. */}
        {topic.diagramIds?.[0] && (
          <span
            className="dg-thumb block h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-black/10"
            aria-hidden="true"
          >
            <Diagram diagramId={topic.diagramIds[0]} highlight={[]} />
          </span>
        )}
        <span className="min-w-0 flex-1 text-sm font-semibold">
          {/* Topic names are English/Roman (register rule 2) inside an RTL
              row — isolate so they don't reorder. */}
          <span dir="ltr" className="ltn">
            {topic.label}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 opacity-70">
          {topic.strong && <StrongMarker />}
          {topic.diagramIds && topic.diagramIds.length > 0 && <DiagramMarker />}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      {expanded && (
        <div className="border-t border-black/10 p-2">
          {topic.diagramIds && topic.diagramIds.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2" dir="ltr">
              {topic.diagramIds.map((id) => (
                <span
                  key={id}
                  className="dg-thumb block h-14 w-14 overflow-hidden rounded-lg bg-white ring-1 ring-[var(--ui-line)]"
                  aria-hidden="true"
                >
                  <Diagram diagramId={id} highlight={[]} />
                </span>
              ))}
            </div>
          )}
          <div className="flex flex-col gap-1.5" dir="ltr">
            {topic.questions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onPick(q)}
                className="tap min-h-11 rounded-lg bg-[var(--ui-paper)] px-3 py-2 text-left text-sm leading-snug text-[var(--ui-ink)] active:ring-2 active:ring-[var(--ui-accent)]"
              >
                {q}
              </button>
            ))}
            {practiceBank && (
              <button
                type="button"
                dir="rtl"
                onClick={() => onPractice(practiceBank.id)}
                className="tap flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[var(--ui-paper)] px-3 py-2 text-sm font-medium text-[var(--ui-accent-ink)] active:ring-2 active:ring-[var(--ui-accent)]"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                </svg>
                مشق
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TopicBrowser({
  onPick,
  onClose,
  onPractice,
}: {
  onPick: (ask: string) => void;
  onClose: () => void;
  onPractice: (bankId: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="ui-ground-dim flex h-dvh justify-center bg-[var(--ui-page-dim)]">
      <div className="ui-ground flex h-full w-full max-w-md flex-col min-[28rem]:border-x min-[28rem]:border-[var(--ui-line)] min-[28rem]:shadow-sm md:max-w-xl lg:max-w-2xl">
        <header className="relative shrink-0 border-b border-[var(--ui-line)] px-4 py-3 text-center">
          <h1 className="text-lg font-semibold text-[var(--ui-ink)]">
            سب topics
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="واپس"
            className="absolute inset-y-0 right-2 my-auto flex h-11 w-11 items-center justify-center rounded-full text-[var(--ui-ink-2)]"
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
        <TruckBand />

        <div className="flex-1 overflow-y-auto overscroll-contain p-4">
          {TOPIC_GROUPS.map((group) => (
            <section key={group.subject} className="mb-6 last:mb-2">
              <h2
                dir="rtl"
                className={`mb-3 flex items-center gap-2 text-base font-bold ${
                  group.key === "science" ? "text-[var(--ui-sci-ink)]" : "text-[var(--ui-math-ink)]"
                }`}
              >
                <SubjectIcon subject={group.key} />
                {group.subject}
              </h2>
              <div className="flex flex-col gap-2" dir="rtl">
                {group.topics.map((t) => (
                  <TopicRow
                    key={t.id}
                    topic={t}
                    subject={group.key}
                    expanded={expandedId === t.id}
                    onToggle={() =>
                      setExpandedId((cur) => (cur === t.id ? null : t.id))
                    }
                    onPick={onPick}
                    onPractice={onPractice}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
