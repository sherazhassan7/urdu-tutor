import { NextResponse } from "next/server";
import { z } from "zod";
import { logPracticeAttempt } from "@/lib/supabase";
import { PRACTICE_BANKS } from "@/lib/practice";
import { normalizeDigits } from "@/lib/digits";

// Practice (مشق) attempt logging — PRODUCT analytics, structurally separate
// from the study's quiz_attempts (see the practice_attempts migration).
// Always 200s: a dropped practice beacon must never surface to the student.
const RequestSchema = z.object({
  sessionId: z.string().min(1).max(128),
  quizId: z.string().refine((id) => PRACTICE_BANKS.some((b) => b.id === id), {
    message: "unknown practice bank",
  }),
  // MCQ answers are the selected option index; numeric answers are the
  // digit-normalized string the student typed — same shapes as the main
  // quiz's answers column. Validated per-position against the named bank
  // below; the stored score is recomputed server-side rather than trusted,
  // so a malformed unauthenticated POST can't insert nonsense analytics.
  answers: z.array(z.union([z.number().int(), z.string().max(64)])),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
  const bank = PRACTICE_BANKS.find((b) => b.id === parsed.data.quizId)!;
  const { answers } = parsed.data;
  const shapeOk =
    answers.length === bank.questions.length &&
    bank.questions.every((q, i) =>
      q.type === "mcq"
        ? typeof answers[i] === "number" &&
          (answers[i] as number) >= 0 &&
          (answers[i] as number) < q.options.length
        : typeof answers[i] === "string",
    );
  if (!shapeOk) {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
  const score = bank.questions.filter((q, i) =>
    q.type === "mcq"
      ? answers[i] === q.correctIndex
      : Number(normalizeDigits(String(answers[i]))) === q.correctAnswer,
  ).length;
  await logPracticeAttempt({
    sessionId: parsed.data.sessionId,
    quizId: parsed.data.quizId,
    score,
    answers,
  });
  return NextResponse.json({ ok: true });
}
