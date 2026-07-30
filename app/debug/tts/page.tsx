import { readFileSync } from "node:fs";
import path from "node:path";
import { requireDebugRoutes } from "@/lib/debugGate";
import TtsVariantPlayer, { type TtsVariant } from "./TtsVariantPlayer";

const VOICE = "ur-PK-UzmaNeural";

function extractExample4Speech(): string {
  const source = readFileSync(
    path.join(process.cwd(), "prompts/register-examples.md"),
    "utf8",
  );
  const match = source.match(/## Example 4 —[\s\S]*?```json\n([\s\S]*?)\n```/);
  if (!match) {
    throw new Error("Example 4 not found in prompts/register-examples.md");
  }
  const example = JSON.parse(match[1]) as { speech: string };
  return example.speech;
}

function wrapSsml(innerXml: string): string {
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ur-PK">\n` +
    `  <voice name="${VOICE}">\n` +
    `    ${innerXml}\n` +
    `  </voice>\n` +
    `</speak>`
  );
}

function buildVariants(baseSpeech: string): TtsVariant[] {
  // SPEC 11.6-adjacent housekeeping: only the internal ، commas are being
  // targeted below — the sentence-final ۔ marks stay untouched in every
  // variant, since those are genuine sentence ends.
  const withBreaks = baseSpeech.replaceAll(
    "، ",
    '<break time="200ms"/> ',
  );
  const withEmphasis = baseSpeech
    .replace("پیریمیٹر", '<emphasis level="moderate">پیریمیٹر</emphasis>')
    .replace("ایریا", '<emphasis level="moderate">ایریا</emphasis>');

  return [
    {
      id: "1-rate-0",
      label: "1. rate +0%",
      description:
        "No rate adjustment — Azure's default speaking rate for this voice. Reference point for the rate sweep (1/2/3).",
      ssml: wrapSsml(`<prosody rate="+0%">${baseSpeech}</prosody>`),
    },
    {
      id: "2-rate-8",
      label: "2. rate +8% (current production)",
      description:
        "What app/api/speak/route.ts sends today. Middle of the rate sweep.",
      ssml: wrapSsml(`<prosody rate="+8.00%">${baseSpeech}</prosody>`),
    },
    {
      id: "3-rate-15",
      label: "3. rate +15%",
      description:
        "Faster still — top of the rate sweep. Compare against 1 and 2 for where it starts to sound rushed.",
      ssml: wrapSsml(`<prosody rate="+15.00%">${baseSpeech}</prosody>`),
    },
    {
      id: "4-pitch",
      label: "4. rate +8% + pitch +5% (slightly raised)",
      description:
        "Adds a modest pitch lift on top of the production rate. Compare against 2 — pitch is documented as voice-universal, same as rate, so this should audibly differ.",
      ssml: wrapSsml(
        `<prosody rate="+8.00%" pitch="+5%">${baseSpeech}</prosody>`,
      ),
    },
    {
      id: "5-breaks",
      label: "5. rate +8% + explicit <break> at commas",
      description:
        "Replaces every internal ، with an explicit <break time=\"200ms\"/> instead of relying on the comma character's implicit pause. Compare against 2 for consistency of the mid-sentence pause.",
      ssml: wrapSsml(`<prosody rate="+8.00%">${withBreaks}</prosody>`),
    },
    {
      id: "6-emphasis",
      label: "6. rate +8% + <emphasis> on technical terms",
      description:
        "Wraps پیریمیٹر and ایریا in <emphasis level=\"moderate\">. Per Azure's own docs, word-level emphasis is only implemented for en-US-GuyNeural, en-US-DavisNeural, and en-US-JaneNeural — ur-PK-UzmaNeural is not on that list, so this is expected to sound identical to variant 2. Listen to confirm.",
      ssml: wrapSsml(`<prosody rate="+8.00%">${withEmphasis}</prosody>`),
    },
  ];
}

export default function TtsDebugPage() {
  requireDebugRoutes();
  const baseSpeech = extractExample4Speech();
  const variants = buildVariants(baseSpeech);

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="mb-2 text-xl font-bold text-neutral-900 dark:text-neutral-100">
        /debug/tts — SSML comparison
      </h1>
      <p className="mb-1 text-sm text-neutral-600 dark:text-neutral-400">
        Voice: <code>{VOICE}</code>. Source text: Example 4&apos;s{" "}
        <code>speech</code> field, extracted live from{" "}
        <code>prompts/register-examples.md</code> (not retyped).
      </p>
      <p dir="rtl" className="mb-6 text-sm text-neutral-500 dark:text-neutral-500">
        {baseSpeech}
      </p>
      <TtsVariantPlayer variants={variants} />
    </div>
  );
}
