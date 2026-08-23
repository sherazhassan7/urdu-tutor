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

// Bare Latin word runs (photosynthesis, cell wall…) inside Urdu prose get a
// .ltn span: same baseline technique as .math (inline + isolate) plus the
// optical-size correction with a 15px floor — Nastaliq renders small for its
// em size, so full-size Latin shouts; but these are exam vocabulary, so they
// never shrink below legible. Runs may include internal spaces ("cell wall").
const LATIN_RUN = /[A-Za-z][A-Za-z ]*[A-Za-z]|[A-Za-z]/g;

function pushWithLatin(nodes: ReactNode[], text: string, keyOf: () => number) {
  let last = 0;
  for (const m of text.matchAll(LATIN_RUN)) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    // Short compound terms ("cell wall", "animal cell") must not break
    // across lines mid-term; longer runs still wrap normally.
    const tight = m[0].trim().split(/\s+/).length <= 2;
    nodes.push(
      <span key={keyOf()} className={tight ? "ltn ltn-tight" : "ltn"}>
        {m[0]}
      </span>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
}

export function renderWithBidiIsolation(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let key = 0;
  const keyOf = () => key++;
  for (const match of text.matchAll(CANDIDATE)) {
    const trimmed = match[0].replace(/[ \t]+$/, "");
    if (!isExpression(trimmed)) continue;
    const start = match.index;
    if (start > last) pushWithLatin(nodes, text.slice(last, start), keyOf);
    nodes.push(
      <span key={keyOf()} dir="ltr" className="math">
        {trimmed}
      </span>,
    );
    last = start + trimmed.length;
  }
  if (last < text.length) pushWithLatin(nodes, text.slice(last), keyOf);
  return nodes;
}

export default function BidiText({ text }: { text: string }) {
  return <>{renderWithBidiIsolation(text)}</>;
}
