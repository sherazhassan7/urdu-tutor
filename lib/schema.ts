import { z } from "zod";

// Base response contract — SPEC.md section 2. Every /api/explain call.
export const TutorResponseSchema = z.object({
  display: z.string(),
  speech: z.string(),
  diagram_id: z.string(),
  highlight: z.array(z.string()),
  check_question: z.string(),
  concept_tag: z.string(),
  difficulty_step: z.number().int(),
  // Whether the student's current message correctly answered the *previous*
  // turn's check_question. Null when there was no previous check_question
  // to answer (first turn of a session) or the student asked something new
  // instead of answering it.
  prev_answer_correct: z.enum(["correct", "incorrect", "partial"]).nullable(),
});

export type TutorResponse = z.infer<typeof TutorResponseSchema>;

// The 15 verifier types implemented in lib/verify.ts — SPEC.md section 11.2.
// Each type takes different arguments (a, b, w, h, result, ...), which is
// verify.ts's concern, not this schema's — we only pin down `type` and let
// the rest of the object pass through so verify.ts sees exactly what the
// model sent.
const VerifierTypeSchema = z.enum([
  "arithmetic_eval",
  "compare_fractions",
  "add_fractions",
  "simplify_fraction",
  "percentage",
  "ratio_scale",
  "unit_convert",
  "rect_area",
  "rect_perimeter",
  "triangle_area",
  "circle_circumference",
  "linear_solve",
  "mean",
  "prime_factors",
  "list_factors",
  "is_factor",
  "hcf",
  "lcm",
  "integer_ops",
  "cube_volume",
  "cuboid_volume",
  "cuboid_surface_area",
  "median",
  "mode",
  "range",
  "simple_probability",
  "evaluate_expression",
  "set_union",
  "set_intersection",
  "set_membership",
]);

const MathStepSchema = z.object({
  expr: z.string(),
  note_ur: z.string(),
});

// A single machine-checkable claim. Only `type` is pinned; the rest passes
// through for the matching verifier in lib/verify.ts to re-validate.
const SingleVerifySchema = z
  .object({
    type: VerifierTypeSchema,
  })
  .passthrough();

const MathSchema = z.object({
  problem_normalized: z.string(),
  steps: z.array(MathStepSchema),
  answer: z.string(),
  // One claim, or several. A worked example that asserts more than one
  // numeric fact (e.g. both the perimeter AND the area of a rectangle)
  // carries an array; each claim is verified and ALL must pass. A single
  // claim may still be a bare object.
  verify: z.union([SingleVerifySchema, z.array(SingleVerifySchema).min(1)]),
});

// Maths response contract — SPEC.md section 11.4. Extends the base contract
// with `math` and `reveal_upto`, present only on computation turns.
export const MathResponseSchema = TutorResponseSchema.extend({
  math: MathSchema.optional(),
  reveal_upto: z.number().int().optional(),
});

export type MathResponse = z.infer<typeof MathResponseSchema>;

export type ParseResult =
  | { ok: true; data: TutorResponse | MathResponse }
  | { ok: false; error: string; raw: string };

// Models sometimes wrap JSON in a ```json ... ``` fence. Strip it if the
// whole string is one fenced block; otherwise leave the text as-is and let
// JSON.parse fail naturally.
function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```[a-zA-Z]*\r?\n([\s\S]*?)\r?\n?```$/);
  return fenced ? fenced[1] : trimmed;
}

function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
}

// Never throws — malformed model output is expected, not exceptional.
export function parseTutorResponse(raw: string): ParseResult {
  const stripped = stripCodeFences(raw);

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripped);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `Invalid JSON: ${message}`, raw };
  }

  const hasMath =
    typeof parsed === "object" &&
    parsed !== null &&
    "math" in parsed &&
    (parsed as { math?: unknown }).math != null;

  const schema = hasMath ? MathResponseSchema : TutorResponseSchema;
  const result = schema.safeParse(parsed);

  if (!result.success) {
    return { ok: false, error: formatZodError(result.error), raw };
  }

  return { ok: true, data: result.data };
}
