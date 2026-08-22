// Digit normalization for numeric quiz answers — accepts ASCII, Arabic-Indic
// (U+0660–0669) and Extended Arabic-Indic (U+06F0–06F9) digits.
//
// VERBATIM COPY of normalizeDigits in app/Quiz.tsx (the pre/post study
// instrument). Quiz.tsx is frozen mid-pilot — its questions, scoring and
// logging must not change, so the shared helper is duplicated here rather
// than refactored out of it. If Quiz.tsx's copy ever changes (it should
// not, mid-pilot), keep this one identical.
export function normalizeDigits(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim();
}
