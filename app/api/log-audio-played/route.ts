import { NextResponse } from "next/server";
import { z } from "zod";
import { markAudioPlayed } from "@/lib/supabase";

// Fired once, client-side, the first time a student actually presses play
// on a tutor bubble — /api/explain can't know this at response time, since
// playing audio is a later, separate user action. Always 200s: whether the
// row exists, whether Supabase is configured, none of that should surface
// as a UI error over something this minor.
const RequestSchema = z.object({
  interactionId: z.string().min(1),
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

  await markAudioPlayed(parsed.data.interactionId);
  return NextResponse.json({ ok: true });
}
