import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-only. SUPABASE_SERVICE_ROLE_KEY must never reach the client bundle
// — same pattern as ANTHROPIC_API_KEY / AZURE_SPEECH_KEY.
//
// Unlike instrumentation.ts's fail-loud check on ANTHROPIC_API_KEY, a
// missing Supabase config does NOT fail startup. Logging is telemetry, not
// the product — a student must still get tutored if Supabase is
// unconfigured, misconfigured, or down. Every call here is best-effort:
// catch, log to console, return null/void, never throw into the caller.
let _client: SupabaseClient | null = null;

// Exported so lib/audio-cache.ts shares the same connection/credential
// resolution instead of duplicating it — one "is Supabase configured?"
// check for the whole app.
export function client(): SupabaseClient | null {
  if (_client) return _client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  _client = createClient(url, key, { auth: { persistSession: false } });
  return _client;
}

export type LogInteractionInput = {
  sessionId: string;
  studentInput: string;
  conceptTag: string;
  difficultyStep: number;
  diagramShown: boolean;
  verificationPassed: boolean | null;
  mathPresent: boolean;
  // "correct" | "incorrect" | "partial" | null — whether the student's
  // *current* message correctly answered the *previous* turn's
  // check_question; null when there was nothing to answer. Logged raw;
  // turns_to_understanding is derived from this at analysis time, not
  // stored (see the migration file).
  prevAnswerCorrect: "correct" | "incorrect" | "partial" | null;
};

// Returns the new row's id (for the audio_played follow-up update) or null
// if Supabase isn't configured or the insert failed.
export async function logInteraction(
  input: LogInteractionInput,
): Promise<string | null> {
  const db = client();
  if (!db) return null;
  try {
    const { data, error } = await db
      .from("interactions")
      .insert({
        session_id: input.sessionId,
        student_input: input.studentInput,
        concept_tag: input.conceptTag,
        difficulty_step: input.difficultyStep,
        diagram_shown: input.diagramShown,
        audio_played: false,
        verification_passed: input.verificationPassed,
        math_present: input.mathPresent,
        prev_answer_correct: input.prevAnswerCorrect,
        // Single register now; column kept and always "A" so existing rows
        // stay valid and no migration is needed. See SPEC section 6.
        register_variant: "A",
      })
      .select("id")
      .single();
    if (error) {
      console.error("SUPABASE_LOG_ERROR", error.message);
      return null;
    }
    return (data as { id: string }).id;
  } catch (err) {
    console.error(
      "SUPABASE_LOG_ERROR",
      err instanceof Error ? err.message : String(err),
    );
    return null;
  }
}

export async function markAudioPlayed(interactionId: string): Promise<void> {
  const db = client();
  if (!db) return;
  try {
    const { error } = await db
      .from("interactions")
      .update({ audio_played: true })
      .eq("id", interactionId);
    if (error) console.error("SUPABASE_LOG_ERROR", error.message);
  } catch (err) {
    console.error(
      "SUPABASE_LOG_ERROR",
      err instanceof Error ? err.message : String(err),
    );
  }
}

export type LogQuizAttemptInput = {
  sessionId: string;
  chapter: string;
  phase: "pre" | "post";
  // true = opt-out (score/answers null); false = completion (both set).
  dismissed: boolean;
  score: number | null;
  answers: unknown | null;
};

export async function logQuizAttempt(
  input: LogQuizAttemptInput,
): Promise<void> {
  const db = client();
  if (!db) return;
  try {
    const { error } = await db.from("quiz_attempts").insert({
      session_id: input.sessionId,
      chapter: input.chapter,
      phase: input.phase,
      dismissed: input.dismissed,
      score: input.score,
      answers: input.answers,
      // Single register now; kept as "A" for schema compatibility (SPEC 6).
      register_variant: "A",
    });
    if (error) console.error("SUPABASE_LOG_ERROR", error.message);
  } catch (err) {
    console.error(
      "SUPABASE_LOG_ERROR",
      err instanceof Error ? err.message : String(err),
    );
  }
}

export type LogPracticeAttemptInput = {
  sessionId: string;
  quizId: string;
  score: number;
  answers: unknown;
};

// Practice (مشق) attempts go to their OWN table — never quiz_attempts, so
// the study's pre/post data cannot be contaminated by a practice row (see
// supabase/migrations/20260816000000_practice_attempts.sql). Best-effort,
// same posture as every other logger here.
export async function logPracticeAttempt(
  input: LogPracticeAttemptInput,
): Promise<void> {
  const db = client();
  if (!db) return;
  try {
    const { error } = await db.from("practice_attempts").insert({
      session_id: input.sessionId,
      quiz_id: input.quizId,
      score: input.score,
      answers: input.answers,
    });
    if (error) console.error("SUPABASE_LOG_ERROR", error.message);
  } catch (err) {
    console.error(
      "SUPABASE_LOG_ERROR",
      err instanceof Error ? err.message : String(err),
    );
  }
}
