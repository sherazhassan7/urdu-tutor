"use client";

import { useState } from "react";

// SPEC.md section 6: 5-question pre/post quiz for one chapter, built into
// the flow rather than retrofitted later. Chapter chosen here is fraction
// comparison (math.fractions.compare) — this repo's most developed concept
// (register examples 3/13/14/15, the compare_fractions verifier, the
// fraction_bars diagram), not a SPEC-specified choice.
//
// Question text is deliberately plain, register-neutral Urdu — the same
// wording for variant A and B students. The quiz measures learning
// outcome; if its own wording code-switched for A and stayed monolingual
// for B, the quiz would confound the comparison it's supposed to measure.
export const QUIZ_CHAPTER = "math.fractions.compare";

type Question = {
  prompt: string;
  options: string[];
  correctIndex: number;
};

const QUESTIONS: Question[] = [
  {
    prompt: "3/4 اور 2/3 میں سے کون سا بڑا ہے؟",
    options: ["3/4", "2/3", "دونوں برابر ہیں", "پتا نہیں"],
    correctIndex: 0,
  },
  {
    prompt: "1/2 اور 1/3 میں سے کون سا بڑا ہے؟",
    options: ["1/2", "1/3", "دونوں برابر ہیں", "پتا نہیں"],
    correctIndex: 0,
  },
  {
    prompt: "اگر ایک کسر میں سے کم ٹکڑا غائب ہو، تو وہ کسر —",
    options: ["بڑی ہوتی ہے", "چھوٹی ہوتی ہے", "ہمیشہ آدھی ہوتی ہے", "کچھ فرق نہیں پڑتا"],
    correctIndex: 0,
  },
  {
    prompt: "5/6 اور 4/5 میں سے کون سا بڑا ہے؟",
    options: ["5/6", "4/5", "دونوں برابر ہیں", "پتا نہیں"],
    correctIndex: 0,
  },
  {
    prompt: "7/8 اور 6/7 میں سے کون سا بڑا ہے؟",
    options: ["7/8", "6/7", "دونوں برابر ہیں", "پتا نہیں"],
    correctIndex: 0,
  },
];

export default function Quiz({
  phase,
  sessionId,
  registerVariant,
  onComplete,
}: {
  phase: "pre" | "post";
  sessionId: string;
  registerVariant: "A" | "B";
  onComplete: (score: number) => void;
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(
    Array(QUESTIONS.length).fill(null),
  );
  const [submitting, setSubmitting] = useState(false);

  const allAnswered = answers.every((a) => a !== null);

  async function handleSubmit() {
    if (!allAnswered || submitting) return;
    setSubmitting(true);
    const finalAnswers = answers as number[];
    const score = finalAnswers.filter(
      (a, i) => a === QUESTIONS[i].correctIndex,
    ).length;

    try {
      await fetch("/api/log-quiz-attempt", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sessionId,
          chapter: QUIZ_CHAPTER,
          phase,
          score,
          answers: finalAnswers,
          registerVariant,
        }),
      });
    } catch {
      // best-effort — a dropped result must not block the student
    }
    onComplete(score);
  }

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-white dark:bg-neutral-950">
      <header className="shrink-0 border-b border-neutral-200 p-4 text-center dark:border-neutral-800">
        <h1 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          {phase === "pre" ? "شروع کرنے سے پہلے — چھوٹا کوئز" : "چیپٹر کوئز"}
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          5 سوال، کسر کا موازنہ
        </p>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col gap-6">
          {QUESTIONS.map((q, qi) => (
            <div key={qi} dir="rtl">
              <p className="mb-2 font-semibold text-neutral-900 dark:text-neutral-100">
                {qi + 1}۔ {q.prompt}
              </p>
              <div className="flex flex-col gap-2">
                {q.options.map((opt, oi) => (
                  <button
                    key={oi}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => {
                        const next = [...prev];
                        next[qi] = oi;
                        return next;
                      })
                    }
                    className={`min-h-11 rounded-xl border px-4 py-2 text-start text-base ${
                      answers[qi] === oi
                        ? "border-blue-600 bg-blue-50 text-blue-900 dark:bg-blue-950 dark:text-blue-100"
                        : "border-neutral-300 bg-white text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="shrink-0 border-t border-neutral-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-neutral-800">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!allAnswered || submitting}
          className="h-11 w-full rounded-full bg-blue-600 text-white disabled:opacity-60"
        >
          {submitting ? "…" : "جمع کروائیں"}
        </button>
      </div>
    </div>
  );
}
