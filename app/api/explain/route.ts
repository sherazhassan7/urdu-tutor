import { readFileSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { MODEL } from "@/lib/model";
import {
  parseTutorResponse,
  type MathResponse,
  type TutorResponse,
} from "@/lib/schema";
import { verifyResponse } from "@/lib/verify";
import { logInteraction } from "@/lib/supabase";

// Read once per server instance, not per request — this block plus the
// 1-hour prompt cache below is what keeps per-session cost inside the
// SPEC section 9 budget. Two variants: A (code-switched, system.md) and B
// (monolingual ENGLISH, system-en.md) — SPEC section 6's A/B toggle. English
// is the clean one-variable counterfactual (holds terminology fixed, varies
// only the explanation language) and matches the student's English-medium
// textbook. `prompts/system-ur.md` (monolingual Urdu) is retained as a
// documented third arm but is NOT wired to a variant. Each served prompt
// gets its own cache entry, since Anthropic prompt caching keys on exact bytes.
const SYSTEM_PROMPT_A = readFileSync(
  path.join(process.cwd(), "prompts", "system.md"),
  "utf8",
);
const SYSTEM_PROMPT_B = readFileSync(
  path.join(process.cwd(), "prompts", "system-en.md"),
  "utf8",
);

function systemPromptFor(variant: "A" | "B"): string {
  return variant === "B" ? SYSTEM_PROMPT_B : SYSTEM_PROMPT_A;
}

// SPEC 4 (diagram manifest). Built at module scope from what's actually in
// public/diagrams/ (via scripts/generate-diagram-manifest.mjs). Sent as a
// SEPARATE, uncached system block AFTER the cached prompt — so it's the
// dynamic authority on valid diagram_id / highlight values, and adding a
// diagram changes only this block, never the ~8k-token cached prefix. This
// is the fix for the model previously guessing diagram_ids. Language-
// neutral (ids + both titles), so it's identical for variants A and B.
type DiagramManifestEntry = {
  id: string;
  title_en: string;
  title_ur: string;
  highlights: string[];
};
const DIAGRAM_MANIFEST_BLOCK = (() => {
  const raw = readFileSync(
    path.join(process.cwd(), "lib", "diagram-manifest.json"),
    "utf8",
  );
  const entries = JSON.parse(raw) as DiagramManifestEntry[];
  const lines = entries.map((d) => {
    const title = d.title_en.replace(/&amp;/g, "&");
    return `- ${d.id} (${title}) — highlight ids: ${d.highlights.join(", ")}`;
  });
  return (
    "AVAILABLE DIAGRAMS. These are the ONLY valid `diagram_id` values. " +
    "Set `diagram_id` to one of these exact ids, or to \"\" if none fits the " +
    "concept. When you set a `diagram_id`, `highlight` may contain only the " +
    "element ids listed for that diagram (or be empty). Never invent an id " +
    "that is not in this list.\n\n" +
    lines.join("\n")
  );
})();

// Lazy so that `next build` (which imports route modules with no secrets
// present) doesn't construct a client; instrumentation.ts already fails
// server startup when the key is missing.
let _client: Anthropic | null = null;
function client(): Anthropic {
  return (_client ??= new Anthropic());
}

// SPEC 11.3: thinking on for maths problems. Digits (Latin or Urdu/Arabic
// script) or maths operators in the student's message are the classifier —
// no model call, no cost.
const MATHY_INPUT = /[0-9٠-٩۰-۹+×÷=√%]/;

const RequestSchema = z.object({
  message: z.string().min(1),
  sessionId: z.string().min(1),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      }),
    )
    .default([]),
  // concept_tag of the previous tutor turn — a wordy answer like "chothai
  // choti hoti hai" carries no digits, but mid-maths-thread it's still a
  // maths turn.
  prevConceptTag: z.string().optional(),
  // SPEC 6: A = code-switched, B = monolingual English. Assigned client-side,
  // persisted in localStorage. Default A so any caller that omits it (an
  // old client, a test script) gets today's existing behavior.
  registerVariant: z.enum(["A", "B"]).default("A"),
});

// SPEC 11.3: the plain route runs without thinking; the verification/schema
// retry runs with adaptive thinking (Sonnet 5 has no budget_tokens — adaptive
// is the "higher budget" tier here).
async function callClaude(
  messages: Anthropic.MessageParam[],
  withThinking: boolean,
  systemPrompt: string,
): Promise<string> {
  const response = await client().messages.create({
    model: MODEL,
    // Thinking tokens count toward max_tokens — give thinking calls headroom
    // so the JSON answer doesn't get truncated mid-object.
    max_tokens: withThinking ? 4000 : 2000,
    thinking: withThinking ? { type: "adaptive" } : { type: "disabled" },
    system: [
      {
        type: "text",
        text: systemPrompt,
        // 1-hour TTL, not the 5-minute default: a whole class works through
        // the same session window, and a 5-minute cache expires between
        // students. The 2x write premium pays for itself on the second read.
        // cache_control marks the breakpoint: everything up to here is cached.
        cache_control: { type: "ephemeral", ttl: "1h" },
      },
      {
        // Dynamic — AFTER the cache breakpoint, so editing the diagram
        // manifest never invalidates the cached prompt above. No
        // cache_control of its own.
        type: "text",
        text: DIAGRAM_MANIFEST_BLOCK,
      },
    ],
    messages,
  });
  return response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
}

// Research data, not a debug line — the failure rate by verifier type is
// evidence about where small models break on maths (SPEC 11.2).
function logVerificationFailure(entry: {
  sessionId: string;
  attempt: number;
  verifierType: string;
  detail: string | undefined;
  modelClaim: unknown;
  studentInput: string;
}) {
  console.error(
    "VERIFY_FAILURE " +
      JSON.stringify({
        timestamp: new Date().toISOString(),
        session_id: entry.sessionId,
        attempt: entry.attempt,
        verifier_type: entry.verifierType,
        detail: entry.detail ?? null,
        model_claim: entry.modelClaim,
        student_input: entry.studentInput,
      }),
  );
}

// Second verification failure: teach the method without asserting any
// number (SPEC 11.2). Static, register-conformant, no math object at all.
function fallbackResponse(conceptTag: string): TutorResponse {
  return {
    display:
      "اچھا سوال ہے۔ آؤ اسے مل کر ایک ایک step کر کے حل کرتے ہیں۔ پہلے تم بتاؤ — سوال میں کیا مانگا گیا ہے؟",
    speech:
      "اچھا سوال ہے۔ آؤ اسے مل کر ایک ایک سٹیپ کر کے حل کرتے ہیں۔ پہلے تم بتاؤ، سوال میں کیا مانگا گیا ہے؟",
    diagram_id: "",
    highlight: [],
    check_question: "سوال میں کیا مانگا گیا ہے؟",
    concept_tag: conceptTag,
    difficulty_step: 1,
    prev_answer_correct: null,
  };
}

// `verify` is now one claim or an array of them (multi-claim). For the
// failure log, join the types so a multi-claim failure records what was
// being checked (e.g. "rect_perimeter+rect_area").
function getVerifierType(math: MathResponse["math"]): string {
  const verify = math?.verify;
  if (Array.isArray(verify)) {
    return verify.map((c) => c?.type ?? "unknown").join("+") || "unknown";
  }
  return verify?.type ?? "unknown";
}

// One line per turn the regex classified as maths, whether or not the model
// emitted a math object — verifier coverage is a percentage of maths turns,
// and without the denominator the failure logs can't give it.
function logMathTurn(entry: {
  sessionId: string;
  studentInput: string;
  mathPresent: boolean;
}) {
  console.log(
    "MATH_TURN " +
      JSON.stringify({
        timestamp: new Date().toISOString(),
        session_id: entry.sessionId,
        student_input: entry.studentInput,
        math_present: entry.mathPresent,
      }),
  );
}

// Double schema failure: the student must never see an error status. Own the
// mistake in the tutor's voice and invite a rephrase.
function schemaFallbackResponse(): TutorResponse {
  return {
    display:
      "معاف کرنا، میری طرف سے کچھ گڑبڑ ہو گئی۔ تمہارا سوال بالکل ٹھیک تھا۔ ذرا دوبارہ لکھو، میں پھر کوشش کرتا ہوں۔",
    speech:
      "معاف کرنا، میری طرف سے کچھ گڑبڑ ہو گئی۔ تمہارا سوال بالکل ٹھیک تھا۔ ذرا دوبارہ لکھو، میں پھر کوشش کرتا ہوں۔",
    diagram_id: "",
    highlight: [],
    check_question: "اپنا سوال تھوڑا مختلف الفاظ میں دوبارہ پوچھو گے؟",
    concept_tag: "meta.error",
    difficulty_step: 0,
    prev_answer_correct: null,
  };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Expected { message, sessionId, history? }" },
      { status: 400 },
    );
  }
  const { message, sessionId, history, prevConceptTag, registerVariant } =
    parsed.data;
  const systemPrompt = systemPromptFor(registerVariant);

  const baseMessages: Anthropic.MessageParam[] = [
    ...history,
    { role: "user" as const, content: message },
  ];
  const isMathTurn =
    MATHY_INPUT.test(message) || (prevConceptTag?.startsWith("math.") ?? false);

  let raw = await callClaude(baseMessages, isMathTurn, systemPrompt);
  let result = parseTutorResponse(raw);

  // SPEC section 2: reject and retry once on schema failure.
  if (!result.ok) {
    raw = await callClaude(
      [
        ...baseMessages,
        { role: "assistant", content: raw },
        {
          role: "user",
          content:
            `Your previous response failed validation: ${result.error}. ` +
            "Respond again with ONLY a single JSON object matching the response contract — no prose, no code fences.",
        },
      ],
      true,
      systemPrompt,
    );
    result = parseTutorResponse(raw);
  }

  // Every exit path (schema fallback, verified maths, unverified science,
  // etc.) converges here so there's exactly one place that logs the turn —
  // duplicating the log call per branch is how columns drift out of sync.
  let data: TutorResponse | MathResponse;
  let verificationPassed: boolean | null = null;

  if (!result.ok) {
    console.error(
      "SCHEMA_FAILURE " +
        JSON.stringify({
          timestamp: new Date().toISOString(),
          session_id: sessionId,
          error: result.error,
          student_input: message,
        }),
    );
    if (isMathTurn) {
      logMathTurn({ sessionId, studentInput: message, mathPresent: false });
    }
    data = schemaFallbackResponse();
  } else {
    data = result.data;
    const math = (data as MathResponse).math;

    if (math) {
      const verdict = verifyResponse(math);
      if (verdict.ok) {
        verificationPassed = true;
      } else {
        logVerificationFailure({
          sessionId,
          attempt: 1,
          verifierType: getVerifierType(math),
          detail: verdict.detail,
          modelClaim: math,
          studentInput: message,
        });

        // Retry once, with adaptive thinking, telling the model exactly
        // which verifier failed and why — "you were wrong" alone doesn't
        // converge.
        const retryRaw = await callClaude(
          [
            ...baseMessages,
            { role: "assistant", content: raw },
            {
              role: "user",
              content:
                `Your maths working failed machine verification. Verifier "${getVerifierType(math)}" rejected it: ${verdict.detail ?? "no detail"}. ` +
                "Recompute carefully and respond again with ONLY the corrected JSON object, including a valid math.verify block.",
            },
          ],
          true,
          systemPrompt,
        );
        const retryResult = parseTutorResponse(retryRaw);
        const retryMath = retryResult.ok
          ? (retryResult.data as MathResponse).math
          : undefined;

        if (retryResult.ok && retryMath) {
          const retryVerdict = verifyResponse(retryMath);
          if (retryVerdict.ok) {
            data = retryResult.data;
            verificationPassed = true;
          } else {
            logVerificationFailure({
              sessionId,
              attempt: 2,
              verifierType: getVerifierType(retryMath),
              detail: retryVerdict.detail,
              modelClaim: retryMath,
              studentInput: message,
            });
            data = fallbackResponse(data.concept_tag);
            verificationPassed = false;
          }
        } else if (retryResult.ok) {
          // Retry came back as a valid conceptual response with no math
          // claim — nothing asserted, nothing to verify. Acceptable.
          data = retryResult.data;
        } else {
          data = fallbackResponse(data.concept_tag);
          verificationPassed = false;
        }
      }
    }

    if (isMathTurn) {
      logMathTurn({
        sessionId,
        studentInput: message,
        mathPresent: Boolean((data as MathResponse).math),
      });
    }
  }

  const mathPresent = Boolean((data as MathResponse).math);
  const interactionId = await logInteraction({
    sessionId,
    studentInput: message,
    conceptTag: data.concept_tag,
    difficultyStep: data.difficulty_step,
    diagramShown: Boolean(data.diagram_id),
    verificationPassed,
    mathPresent,
    prevAnswerCorrect: data.prev_answer_correct,
    registerVariant,
  });

  return NextResponse.json(
    data,
    interactionId
      ? { headers: { "X-Interaction-Id": interactionId } }
      : undefined,
  );
}
