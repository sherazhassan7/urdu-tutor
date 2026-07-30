"use client";

import { Fragment, useState } from "react";

// SPEC.md section 6: 5-question pre/post quiz for one chapter, built into
// the flow. Chapter is Grade 6 sub-domain 1 — Factors, Multiples, HCF and
// LCM (data/curriculum-g6-maths.json) — the first topic of the maths year,
// and the tutor's least-covered, so the quiz can't leak the tutor's own
// phrasing (it has none for this topic yet).
//
// The quiz is a MEASUREMENT INSTRUMENT, so its wording is:
//  - identical for variants A and B (it is not part of what is measured);
//  - in the textbook's own register, NOT the tutor's — formal, and using
//    "Urdu term (English bracketed)" because these students' book is
//    English-medium and the bracketed English is what they actually read;
//  - free of any tutor analogy/metaphor. Every question is answerable by a
//    student who has never used this app.
//  - free of کسر (formal textbook word students don't say) — moot here
//    anyway, this chapter isn't fractions, but stated so it stays true.
export const QUIZ_CHAPTER = "math.factors_multiples_hcf_lcm";

const SUBTITLE = "5 سوال — عاد اور ذو اضعاف";

type Question =
  | {
      type: "mcq";
      prompt: string;
      options: string[];
      correctIndex: number;
    }
  | {
      type: "numeric";
      prompt: string;
      correctAnswer: number;
    };

const QUESTIONS: Question[] = [
  // Q1 — factor recognition. Distractors all divide 48 or 72, so pattern-
  // matching "even number near 36" fails; only actual division works.
  {
    type: "mcq",
    prompt: "درج ذیل میں سے کون سا عدد 36 کا عاد (factor) ہے؟",
    options: ["8", "9", "16", "24"],
    correctIndex: 1, // 36 ÷ 9 = 4
  },
  // Q2 — multiple recognition. All three distractors contain the digit 7,
  // targeting the "a multiple of 7 has a 7 in it" misconception.
  {
    type: "mcq",
    prompt: "درج ذیل میں سے کون سا عدد 7 کا ذو اضعاف (multiple) ہے؟",
    options: ["17", "27", "35", "71"],
    correctIndex: 2, // 7 × 5 = 35
  },
  // Q3 — differentiate between (as MCQ, so it auto-scores).
  {
    type: "mcq",
    prompt:
      "عاد (factor) اور ذو اضعاف (multiple) میں فرق کے بارے میں کون سا جملہ درست ہے؟",
    options: [
      "کسی عدد کا عاد اسے پورا پورا تقسیم کرتا ہے، اور ذو اضعاف اس عدد کو گنتی کے اعداد سے ضرب دینے سے بنتا ہے۔",
      "کسی عدد کا عاد ہمیشہ اس عدد سے بڑا ہوتا ہے، اور ذو اضعاف ہمیشہ اس سے چھوٹا ہوتا ہے۔",
      "عاد اور ذو اضعاف ایک ہی چیز کے دو نام ہیں۔",
      "کسی عدد کے ذو اضعاف گنتی میں محدود ہوتے ہیں، اور عاد لامحدود ہوتے ہیں۔",
    ],
    correctIndex: 0,
  },
  // Q4 — LCM word problem (the book's chapter-opening shape: two vehicles at
  // different intervals, when do they coincide). "کم سے کم" (least) is
  // load-bearing — without it, 72 and 216 would also be defensible.
  {
    type: "mcq",
    prompt:
      "ایک اڈے سے ہر 12 منٹ بعد ایک بس روانہ ہوتی ہے، اور ہر 18 منٹ بعد ایک ویگن۔ دونوں صبح 8 بجے اکٹھی روانہ ہوئیں۔ کم سے کم کتنے منٹ بعد دونوں دوبارہ اکٹھی روانہ ہوں گی؟",
    options: ["30 منٹ", "36 منٹ", "72 منٹ", "216 منٹ"],
    correctIndex: 1, // LCM(12,18) = 36
  },
  // Q5 — short answer, numeric entry. HCF is unique, so exactly one
  // defensible answer. Common wrong answers: 6 (stopped early), 144 (LCM
  // instead), 4 (an easy common factor).
  {
    type: "numeric",
    prompt: "36 اور 48 کا عادِ اعظم (HCF) معلوم کریں۔",
    correctAnswer: 12,
  },
];

// Accept both ASCII and Urdu/Arabic digits in the short answer — a student
// on an Urdu keyboard may type ١٢ or ۱۲ for 12. Maps Arabic-Indic
// (U+0660–0669) and Extended Arabic-Indic (U+06F0–06F9) to ASCII.
function normalizeDigits(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim();
}

// Renders a prompt so a bracketed English term — "عاد (factor)" — is bidi-
// isolated and doesn't reorder or mirror its parentheses inside the RTL
// sentence. Same isolation principle as chat maths expressions and diagram
// labels. Only "(latin words)" runs are wrapped; the Urdu is untouched.
function PromptText({ text }: { text: string }) {
  const parts = text.split(/(\([A-Za-z][A-Za-z ]*\))/g);
  return (
    <>
      {parts.map((part, i) =>
        /^\([A-Za-z][A-Za-z ]*\)$/.test(part) ? (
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

function isAnswered(q: Question, a: Answer): boolean {
  if (q.type === "mcq") return typeof a === "number";
  return typeof a === "string" && normalizeDigits(a).length > 0;
}

function isCorrect(q: Question, a: Answer): boolean {
  if (q.type === "mcq") return a === q.correctIndex;
  return typeof a === "string" && Number(normalizeDigits(a)) === q.correctAnswer;
}

export default function Quiz({
  phase,
  sessionId,
  registerVariant,
  onComplete,
  onDismiss,
}: {
  phase: "pre" | "post";
  sessionId: string;
  registerVariant: "A" | "B";
  onComplete: (score: number) => void;
  onDismiss: () => void;
}) {
  const [answers, setAnswers] = useState<Answer[]>(
    Array(QUESTIONS.length).fill(null),
  );
  const [submitting, setSubmitting] = useState(false);

  const allAnswered = QUESTIONS.every((q, i) => isAnswered(q, answers[i]));

  async function handleSubmit() {
    if (!allAnswered || submitting) return;
    setSubmitting(true);
    const score = QUESTIONS.filter((q, i) => isCorrect(q, answers[i])).length;

    // Log what the student picked/typed: MCQ as the option index, the
    // short answer as its digit-normalized string.
    const loggedAnswers = QUESTIONS.map((q, i) =>
      q.type === "numeric" ? normalizeDigits(String(answers[i] ?? "")) : answers[i],
    );

    try {
      await fetch("/api/log-quiz-attempt", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          dismissed: false,
          sessionId,
          chapter: QUIZ_CHAPTER,
          phase,
          score,
          answers: loggedAnswers,
          registerVariant,
        }),
      });
    } catch {
      // best-effort — a dropped result must not block the student
    }
    onComplete(score);
  }

  // Opt-out. Logged as a dismissal row (dismissed=true, null score/answers)
  // so the study can measure the opt-out rate and check whether it differs
  // by register_variant — differential attrition would otherwise be
  // invisible. Fire-and-forget so closing is instant; the fetch survives
  // this component unmounting. Both phases are logged; the pre-quiz opt-out
  // (phase="pre") is the one that matters for baseline attrition, and
  // analysis can filter on phase.
  function handleDismiss() {
    fetch("/api/log-quiz-attempt", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        dismissed: true,
        sessionId,
        chapter: QUIZ_CHAPTER,
        phase,
        registerVariant,
      }),
    }).catch(() => {});
    onDismiss();
  }

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-white dark:bg-neutral-950">
      <header className="relative shrink-0 border-b border-neutral-200 p-4 text-center dark:border-neutral-800">
        <h1 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          {phase === "pre" ? "شروع کرنے سے پہلے — چھوٹا کوئز" : "چیپٹر کوئز"}
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          {SUBTITLE}
        </p>
        {/* Dismiss without answering — a student who doesn't want the quiz
            can close it and use the tutor. */}
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute inset-y-0 left-3 flex items-center px-2 text-sm text-neutral-500 dark:text-neutral-400"
        >
          {phase === "pre" ? "ابھی نہیں" : "بند کریں"}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col gap-6">
          {QUESTIONS.map((q, qi) => (
            <div key={qi} dir="rtl">
              <p className="mb-2 font-semibold text-neutral-900 dark:text-neutral-100">
                {qi + 1}۔ <PromptText text={q.prompt} />
              </p>

              {q.type === "mcq" ? (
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
                      <PromptText text={opt} />
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={typeof answers[qi] === "string" ? (answers[qi] as string) : ""}
                  onChange={(e) =>
                    setAnswers((prev) => {
                      const next = [...prev];
                      next[qi] = e.target.value;
                      return next;
                    })
                  }
                  placeholder="جواب یہاں لکھیں"
                  className="h-11 w-full rounded-xl border border-neutral-300 px-4 text-start text-base text-neutral-900 outline-none focus:border-blue-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                />
              )}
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
