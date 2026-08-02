// Incremental extraction of the JSON `"display"` string value from a growing
// buffer of streamed model output. The model streams one JSON object; we want
// to forward the `display` field to the student as its characters arrive,
// without waiting for the whole object (and without a full JSON parser, which
// can't run on a truncated document).
//
// `scanDisplay` is called on every delta with the whole buffer so far. It
// returns the decoded display text seen up to now and whether its closing
// quote has arrived. It returns null until the `"display": "` opening exists.
// It stops before an incomplete trailing escape (a lone `\` or a partial
// `\uXXXX`) so a half-arrived escape is never mis-decoded — the next delta
// completes it. Re-scanning from the start each call is O(n) with n a few KB;
// fine at these sizes.
//
// display is field 1 of the response contract, so it streams first. This only
// runs on non-maths turns; maths turns are buffered and verified before
// anything is shown, so their numbers are never streamed.

export type DisplayScan = { text: string; closed: boolean };

const SIMPLE_ESCAPES: Record<string, string> = {
  n: "\n",
  t: "\t",
  r: "\r",
  '"': '"',
  "\\": "\\",
  "/": "/",
  b: "\b",
  f: "\f",
};

export function scanDisplay(buffer: string): DisplayScan | null {
  // Locate the display KEY and its opening quote. Tolerates a ```json fence,
  // leading whitespace, and any spacing around the colon.
  const opener = buffer.match(/"display"\s*:\s*"/);
  if (!opener) return null;

  let i = opener.index! + opener[0].length; // first char of the value
  let out = "";
  while (i < buffer.length) {
    const ch = buffer[i];
    if (ch === "\\") {
      if (i + 1 >= buffer.length) break; // lone trailing backslash — wait
      const esc = buffer[i + 1];
      if (esc === "u") {
        if (i + 6 > buffer.length) break; // partial \uXXXX — wait
        const hex = buffer.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
        } else {
          out += "�"; // malformed; don't hang the stream
        }
        i += 6;
        continue;
      }
      out += SIMPLE_ESCAPES[esc] ?? esc;
      i += 2;
      continue;
    }
    if (ch === '"') {
      return { text: out, closed: true }; // unescaped closing quote
    }
    out += ch;
    i += 1;
  }
  return { text: out, closed: false };
}
