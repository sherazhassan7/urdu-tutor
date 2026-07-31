// Shared SSML construction for the Urdu tutor voice, so /api/speak (the
// student path), /debug/tts (the rate sweep), and the sample generator all
// emit byte-identical prosody. Server-only — no DOM.

export const VOICE = "ur-PK-UzmaNeural";

// Production speaking rate. Dropped from +8% to +0%: +8% was set when
// responses were 2-3 short lines. The definition-plus-worked-example rewrite
// made replies six-ish staged paragraphs, and +8% over that length is
// tiring to listen to. Azure's default (+0%) is calmer and clearer.
export const STUDENT_RATE = "+0%";

// Bump whenever the SSML SCHEME below changes (rate, break placement). The
// audio cache keys on the SPEECH TEXT alone; without a scheme tag folded into
// that key, a text already cached at the old prosody would be served forever
// after a settings change. See app/api/speak/route.ts.
export const TTS_SSML_VERSION = "rate0-break400-150";

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Insert SSML pauses at the boundaries the staged register creates. Runs on
// ALREADY-ESCAPED text, so the <break/> tags it inserts are not themselves
// escaped. Azure ignores the \n\n paragraph breaks the model emits between
// stages, and gives a bare comma only a very short pause — so the listener
// gets no room between steps. This restores it:
//   - \n\n (gap between staged steps)      -> 400ms
//   - ، or , (mid-sentence comma pause)    -> 150ms, kept after the comma
// The Latin comma is handled too so the monolingual-English speech (variant
// B) gets the same pacing as the Urdu ، does.
export function insertStageBreaks(escaped: string): string {
  return escaped
    .replace(/\n\n+/g, '<break time="400ms"/>')
    .replace(/([،,])/g, '$1<break time="150ms"/>');
}

// The complete student-facing SSML document for a given rate.
export function buildStudentSsml(text: string, rate: string = STUDENT_RATE): string {
  const inner = insertStageBreaks(escapeXml(text));
  return (
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='ur-PK'>` +
    `<voice name='${VOICE}'>` +
    `<prosody rate='${rate}'>${inner}</prosody>` +
    `</voice></speak>`
  );
}
