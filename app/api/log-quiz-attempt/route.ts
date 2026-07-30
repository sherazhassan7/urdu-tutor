import { NextResponse } from "next/server";
import { z } from "zod";
import { logQuizAttempt } from "@/lib/supabase";

// SPEC.md section 6: "build a 5-question pre/post quiz per chapter into the
// flow." Always 200s, same best-effort posture as /api/log-audio-played —
// a dropped quiz-result beacon must never surface as a UI error.
// Discriminated on `dismissed` so a completion is structurally required to
// carry score + answers, and a dismissal (opt-out) is structurally required
// to carry neither — the two shapes can't be confused.
const CompletionSchema = z.object({
  dismissed: z.literal(false),
  sessionId: z.string().min(1),
  chapter: z.string().min(1),
  phase: z.enum(["pre", "post"]),
  score: z.number().int().min(0).max(5),
  // Mixed: MCQ answers are the selected option index (number); the
  // short-answer question stores the student's typed answer, digit-
  // normalized to ASCII (string) — more informative for analysis than a
  // bare index, and the jsonb column holds either.
  answers: z.array(z.union([z.number().int(), z.string()])),
  registerVariant: z.enum(["A", "B"]),
});
const DismissalSchema = z.object({
  dismissed: z.literal(true),
  sessionId: z.string().min(1),
  chapter: z.string().min(1),
  phase: z.enum(["pre", "post"]),
  registerVariant: z.enum(["A", "B"]),
});
const RequestSchema = z.discriminatedUnion("dismissed", [
  CompletionSchema,
  DismissalSchema,
]);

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

  const d = parsed.data;
  // Explicit null for score/answers on dismissals — never pass undefined
  // into the insert (it would omit the column instead of storing null).
  await logQuizAttempt(
    d.dismissed
      ? {
          sessionId: d.sessionId,
          chapter: d.chapter,
          phase: d.phase,
          dismissed: true,
          score: null,
          answers: null,
          registerVariant: d.registerVariant,
        }
      : {
          sessionId: d.sessionId,
          chapter: d.chapter,
          phase: d.phase,
          dismissed: false,
          score: d.score,
          answers: d.answers,
          registerVariant: d.registerVariant,
        },
  );
  return NextResponse.json({ ok: true });
}
