"use client";

import TruckBand from "./TruckBands";

import { Fragment, useState } from "react";
import { normalizeDigits } from "@/lib/digits";
import type { PracticeBank, PracticeQuestion } from "@/lib/practice";

// Practice quiz («مشق») — a PRODUCT feature, deliberately a separate
// component from app/Quiz.tsx: that file is the frozen pre/post study
// instrument and is not touched. Differences from the instrument, by
// design: 3 questions, marked مشق in the header, per-question feedback
// after submit (practice should teach; the instrument must not), and
// logging to practice_attempts (own table), never quiz_attempts.
//
// New Urdu strings here («3 سوال», «X میں سے X درست») are proposal strings
// pending native review, per the standing rule.

// Same bidi isolation as the main quiz's PromptText (copied, not imported —
// Quiz.tsx is frozen and exports nothing but its default and QUIZ_CHAPTER).
function PromptText({ text }: { text: string }) {
  const parts = text.split(/([A-Za-z][A-Za-z0-9 ]*[A-Za-z0-9]|[A-Za-z])/g);
  return (
    <>
      {parts.map((part, i) =>
        /^[A-Za-z][A-Za-z0-9 ]*$/.test(part) ? (
          <span key={i} dir="ltr" style={{ unicodeBidi: "isolate" }}>
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

type Answer = number | string | null;

function isAnswered(q: PracticeQuestion, a: Answer): boolean {
  if (q.type === "mcq") return typeof a === "number";
  return typeof a === "string" && normalizeDigits(a).length > 0;
}

function isCorrect(q: PracticeQuestion, a: Answer): boolean {
  if (q.type === "mcq") return a === q.correctIndex;
  return (
    typeof a === "string" && Number(normalizeDigits(a)) === q.correctAnswer
  );
}

export default function PracticeQuiz({
  bank,
  sessionId,
  onClose,
}: {
  bank: PracticeBank;
  sessionId: string;
  onClose: () => void;
}) {
  const [answers, setAnswers] = useState<Answer[]>(
    Array(bank.questions.length).fill(null),
  );
  // After submit the same list re-renders in feedback mode: the correct
  // answer outlined, a wrong pick marked, numeric answers revealed.
  const [submitted, setSubmitted] = useState(false);

  const allAnswered = bank.questions.every((q, i) => isAnswered(q, answers[i]));
  const score = bank.questions.filter((q, i) => isCorrect(q, answers[i])).length;

  function handleSubmit() {
    if (!allAnswered || submitted) return;
    setSubmitted(true);
    try {
      navigator.vibrate?.(10);
    } catch {}
    const loggedAnswers = bank.questions.map((q, i) =>
      q.type === "numeric"
        ? normalizeDigits(String(answers[i] ?? ""))
        : answers[i],
    );
    // Fire-and-forget: practice logging must never block the student.
    fetch("/api/log-practice-attempt", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sessionId,
        quizId: bank.id,
        score,
        answers: loggedAnswers,
      }),
    }).catch(() => {});
  }

  return (
    <div className="ui-ground-dim flex h-dvh justify-center bg-[var(--ui-page-dim)]">
      <div className="ui-ground flex h-full w-full max-w-md flex-col min-[28rem]:border-x min-[28rem]:border-[var(--ui-line)] min-[28rem]:shadow-sm md:max-w-xl lg:max-w-2xl">
        <header className="relative shrink-0 border-b border-[var(--ui-line)] p-4 text-center">
          {/* px keeps the centered title clear of the absolutely-positioned
              بند کریں button on a 360px screen. */}
          <h1 className="px-14 text-lg font-semibold text-[var(--ui-ink)]" dir="rtl">
            مشق —{" "}
            {/* nowrap: the label wraps as one unit, never leaving a dangling
                separator mid-title. */}
            <span dir="ltr" className="ltn whitespace-nowrap">
              {bank.label}
            </span>
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-ink-2)]" dir="rtl">
            3 سوال
          </p>
          <button
            type="button"
            onClick={onClose}
            className="absolute inset-y-0 left-3 flex items-center px-2 text-sm text-[var(--ui-ink-2)]"
          >
            بند کریں
          </button>
        </header>
        <TruckBand />

        {submitted && (
          <div
            dir="rtl"
            className="result-panel shrink-0 border-b border-[var(--ui-line)] bg-[var(--ui-paper)] px-4 pb-3 pt-4 text-center font-semibold text-[var(--ui-ink)]"
          >
            <span className="math">{bank.questions.length}</span> میں سے{" "}
            <span
              className={`math${score === bank.questions.length ? " score-full" : ""}`}
            >
              {score}
            </span>{" "}
            درست
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex flex-col gap-6">
            {bank.questions.map((q, qi) => (
              <div key={qi} dir="rtl">
                <p className="mb-2 font-semibold leading-loose text-[var(--ui-ink)]">
                  {qi + 1}۔ <PromptText text={q.prompt} />
                </p>

                {q.type === "mcq" ? (
                  <div className="flex flex-col gap-2">
                    {q.options.map((opt, oi) => {
                      const picked = answers[qi] === oi;
                      const showCorrect = submitted && oi === q.correctIndex;
                      const showWrong =
                        submitted && picked && oi !== q.correctIndex;
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={submitted}
                          onClick={() =>
                            setAnswers((prev) => {
                              const next = [...prev];
                              next[qi] = oi;
                              return next;
                            })
                          }
                          className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-4 py-2 text-start text-base leading-loose ${
                            showCorrect
                              ? "border-[var(--ui-accent)] bg-[var(--ui-accent-tint)] text-[var(--ui-accent-ink)]"
                              : showWrong
                                ? "border-[var(--ui-danger)] text-[var(--ui-danger)]"
                                : picked && !submitted
                                  ? "border-[var(--ui-accent)] bg-[var(--ui-accent-tint)] text-[var(--ui-accent-ink)]"
                                  : "border-[var(--ui-line)] bg-[var(--ui-page)] text-[var(--ui-ink)]"
                          }`}
                        >
                          <span>
                            <PromptText text={opt} />
                          </span>
                          {showCorrect && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            >
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                          )}
                          {showWrong && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            >
                              <path d="M18 6 6 18M6 6l12 12" />
                            </svg>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div>
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      maxLength={64}
                      disabled={submitted}
                      value={
                        typeof answers[qi] === "string"
                          ? (answers[qi] as string)
                          : ""
                      }
                      onChange={(e) =>
                        setAnswers((prev) => {
                          const next = [...prev];
                          next[qi] = e.target.value;
                          return next;
                        })
                      }
                      placeholder="جواب یہاں لکھیں"
                      className={`h-11 w-full rounded-xl border bg-[var(--ui-page)] px-4 text-start text-base outline-none focus:border-[var(--ui-accent)] ${
                        submitted
                          ? isCorrect(q, answers[qi])
                            ? "border-[var(--ui-accent)] text-[var(--ui-accent-ink)]"
                            : "border-[var(--ui-danger)] text-[var(--ui-danger)]"
                          : "border-[var(--ui-line)] text-[var(--ui-ink)]"
                      }`}
                    />
                    {submitted && !isCorrect(q, answers[qi]) && (
                      <p className="mt-1.5 text-sm text-[var(--ui-accent-ink)]">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="ml-1 inline h-3.5 w-3.5 align-middle"
                          aria-hidden="true"
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                        <span className="math">{q.correctAnswer}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="shrink-0 border-t border-[var(--ui-line)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {submitted ? (
            <button
              type="button"
              onClick={onClose}
              className="tap h-11 w-full rounded-full bg-[var(--ui-accent)] text-[var(--ui-accent-text)]"
            >
              بند کریں
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!allAnswered}
              className="tap h-11 w-full rounded-full bg-[var(--ui-accent)] text-[var(--ui-accent-text)] disabled:bg-[var(--ui-page-dim)] disabled:text-[var(--ui-ink-2)]"
            >
              جمع کروائیں
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
