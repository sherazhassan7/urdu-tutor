import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeDigits } from "./digits.ts";
import type { PracticeBank } from "./practice.ts";

// Bank integrity: shape, answer-key arithmetic, the forbidden-number rule,
// and digit normalization on every numeric answer (see data/quizzes/README.md).
// Banks are read from disk rather than via lib/practice.ts — the node test
// runner doesn't resolve Next's "@/" alias — so new bank files are covered
// automatically.
const quizzesDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "data",
  "quizzes",
);
const PRACTICE_BANKS: PracticeBank[] = readdirSync(quizzesDir)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(quizzesDir, f), "utf8")));

test("every bank has exactly 3 well-formed questions", () => {
  assert.equal(PRACTICE_BANKS.length, 4);
  for (const b of PRACTICE_BANKS) {
    assert.equal(b.questions.length, 3, b.id);
    for (const q of b.questions) {
      if (q.type === "mcq") {
        assert.equal(q.options.length, 4, `${b.id}: 4 options`);
        assert.ok(
          q.correctIndex >= 0 && q.correctIndex < q.options.length,
          `${b.id}: correctIndex in range`,
        );
      } else {
        assert.ok(Number.isInteger(q.correctAnswer), `${b.id}: integer answer`);
      }
    }
  }
});

test("maths answer keys are arithmetically correct", () => {
  const bank = (id: string) => PRACTICE_BANKS.find((b) => b.id === id)!;

  const factors = bank("factors_hcf_lcm");
  // Q1: which is NOT a factor of 45 — options 3,5,9,8; only 8 fails.
  const q1 = factors.questions[0];
  assert.ok(q1.type === "mcq");
  q1.options.forEach((opt, i) => {
    const divides = 45 % Number(opt) === 0;
    assert.equal(divides, i !== q1.correctIndex, `45 % ${opt}`);
  });
  // Q2: HCF(22, 33) = 11.
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const q2 = factors.questions[1];
  assert.ok(q2.type === "numeric");
  assert.equal(q2.correctAnswer, gcd(22, 33));
  // Q3: LCM(6, 8) = 24 — the marked option is the least common multiple.
  const q3 = factors.questions[2];
  assert.ok(q3.type === "mcq");
  assert.equal((6 * 8) / gcd(6, 8), 24);
  assert.equal(q3.options[q3.correctIndex], "24 دن");

  const area = bank("area_perimeter");
  const a1 = area.questions[0];
  assert.ok(a1.type === "numeric");
  assert.equal(a1.correctAnswer, 6 * 5); // area 6×5
  const a2 = area.questions[1];
  assert.ok(a2.type === "numeric");
  assert.equal(a2.correctAnswer, 2 * (10 + 3)); // perimeter 10×3
});

test("no question reuses forbidden numbers (worked examples + main quiz)", () => {
  // 20, 15 (worked examples), 36, 48, 12, 18, 7, 35 (main quiz). Checked as
  // standalone numeric tokens in prompts, options and answers. Exception:
  // "48 دن" in the LCM word problem is the reviewer-specified multiplication
  // DISTRACTOR (6×8) — a wrong answer, deliberately present.
  const FORBIDDEN = new Set([20, 15, 36, 12, 18, 7, 35]);
  for (const b of PRACTICE_BANKS) {
    for (const q of b.questions) {
      const texts = [q.prompt, ...(q.type === "mcq" ? q.options : [String(q.correctAnswer)])];
      for (const t of texts) {
        for (const m of normalizeDigits(t).matchAll(/\d+/g)) {
          assert.ok(
            !FORBIDDEN.has(Number(m[0])),
            `${b.id}: forbidden number ${m[0]} in "${t}"`,
          );
        }
      }
    }
  }
});

test("numeric answers survive digit normalization from Urdu-digit input", () => {
  const toUrduDigits = (n: number) =>
    String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  const toArabicDigits = (n: number) =>
    String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
  for (const b of PRACTICE_BANKS) {
    for (const q of b.questions) {
      if (q.type !== "numeric") continue;
      for (const form of [
        String(q.correctAnswer),
        toUrduDigits(q.correctAnswer),
        toArabicDigits(q.correctAnswer),
        ` ${toUrduDigits(q.correctAnswer)} `,
      ]) {
        assert.equal(
          Number(normalizeDigits(form)),
          q.correctAnswer,
          `${b.id}: ${JSON.stringify(form)}`,
        );
      }
    }
  }
});
