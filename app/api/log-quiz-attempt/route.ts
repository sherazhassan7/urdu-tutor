import { NextResponse } from "next/server";
import { z } from "zod";
import { logQuizAttempt } from "@/lib/supabase";

// SPEC.md section 6: "build a 5-question pre/post quiz per chapter into the
// flow." Always 200s, same best-effort posture as /api/log-audio-played —
// a dropped quiz-result beacon must never surface as a UI error.
const RequestSchema = z.object({
  sessionId: z.string().min(1),
  chapter: z.string().min(1),
  phase: z.enum(["pre", "post"]),
  score: z.number().int().min(0).max(5),
  answers: z.array(z.number().int()),
  registerVariant: z.enum(["A", "B"]),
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

  await logQuizAttempt(parsed.data);
  return NextResponse.json({ ok: true });
}
