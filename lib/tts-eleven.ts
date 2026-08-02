// ElevenLabs TTS config + text prep for the student voice. Server-only.
//
// Model/voice chosen and verified in app/api/speak-eleven/route.ts (the
// benchmark route): eleven_multilingual_v2 is ElevenLabs' own recommendation
// for e-learning/multilingual, and "George" is their canonical example voice.
export const ELEVEN_MODEL_ID = "eleven_multilingual_v2";
export const ELEVEN_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"; // "George"
export const ELEVEN_OUTPUT_FORMAT = "mp3_44100_64";

// Overridable so the quota-fallback path in /api/speak can be exercised
// against a local mock that returns ElevenLabs' real error shape, instead of
// waiting for (or trying to force) an actual quota exhaustion.
export const ELEVEN_API_BASE = process.env.ELEVENLABS_API_BASE ?? "https://api.elevenlabs.io";

// Cache-key version for the ElevenLabs path. Encodes voice + model + pacing
// scheme; bump on any change so cached audio (incl. old Azure audio) is never
// served for a different voice/scheme.
export const ELEVEN_VERSION = "eleven-multilingual_v2-George-break0.4-v1";

// Pacing. Measured against the live API (mp3_44100_64, ~8000 B/s):
//   - a double newline adds ~0.08s   -> paragraph breaks are IGNORED
//   - an ellipsis "…" adds ~0.21s    -> a small, uncontrolled pause
//   - <break time="1.5s"/> adds ~1.46s -> honoured accurately, and it is what
//     ElevenLabs' docs recommend for controlled pauses.
// So the Azure stage-break equivalent here is a 0.4s break tag at every \n\n
// stage boundary. Commas are deliberately left to ElevenLabs' own prosody:
// its smoother comma handling is why we switched, and ElevenLabs warns that
// OVERUSING break tags degrades voice stability — so we don't tag every comma
// the way the Azure path does.
export function buildElevenText(text: string): string {
  return text
    .replace(/\n\n+/g, ' <break time="0.4s" /> ')
    .replace(/\n/g, " ")
    .trim();
}
