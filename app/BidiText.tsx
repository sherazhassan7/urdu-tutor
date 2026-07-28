import type { ReactNode } from "react";

// SPEC.md 11.6 — bidi isolation for inline maths expressions.
//
// In an RTL paragraph, the browser's bidi algorithm reorders the tokens of
// an LTR maths expression: "3/4 + 2/3" displays as "2/3 + 3/4", "-5"
// displays as "5-", "5 - 3 = ?" displays as "? = 3 - 5", and mirrored
// characters flip ("(3 + 4)" → "(4 + 3)", ">" → "<"). Verified against a
// UAX#9 implementation, not assumed. The fix is the spec's: wrap each
// expression in <span dir="ltr" class="math"> — dir="ltr" isolates it from
// the surrounding paragraph's bidi resolution (unicode-bidi: isolate, also
// set explicitly in globals.css per the spec).
//
// Detection, not parsing: a candidate run starts at a digit (optionally
// preceded by -, ( or √) or at a single Latin letter directly followed by
// an operator (algebra: "x = 5"), and continues through digits, letters,
// operators, brackets and spaces. A candidate only gets wrapped if it
// contains BOTH a digit AND an operator — lone numbers ("5 سوال", "قدم 2")
// render fine natively (they resolve as Arabic numbers after Urdu text)
// and wrapping them would be noise.
//
// Known gaps, deliberate: expressions written in Urdu digits (۳/۴ — already
// render correctly natively), multi-letter variable names, and unicode
// vulgar fractions (½ — SPEC 11.5, not yet emitted). A digit-word-digit
// span like "2 sunlight 4" would be swallowed into one isolate if it also
// contained an operator — harmless visually (the content is uniformly LTR)
// but listed for honesty.
const CANDIDATE =
  /[-(√]?(?:\d|[A-Za-z](?=[ \t]*[=+\-×÷/<>]))[\dA-Za-z \t+×÷/=<>().?%^√-]*/g;

function isExpression(candidate: string): boolean {
  return /\d/.test(candidate) && /[+\-×÷/=<>%^√]/.test(candidate);
}

// Exported for the /debug/bidi page and for tests.
export function detectExpressions(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(CANDIDATE)) {
    const trimmed = match[0].replace(/[ \t]+$/, "");
    if (isExpression(trimmed)) found.push(trimmed);
  }
  return found;
}

export function renderWithBidiIsolation(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(CANDIDATE)) {
    const trimmed = match[0].replace(/[ \t]+$/, "");
    if (!isExpression(trimmed)) continue;
    const start = match.index;
    if (start > last) nodes.push(text.slice(last, start));
    nodes.push(
      <span key={key++} dir="ltr" className="math">
        {trimmed}
      </span>,
    );
    last = start + trimmed.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export default function BidiText({ text }: { text: string }) {
  return <>{renderWithBidiIsolation(text)}</>;
}
