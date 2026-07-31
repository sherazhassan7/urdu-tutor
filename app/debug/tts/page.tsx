import { readFileSync } from "node:fs";
import path from "node:path";
import { requireDebugRoutes } from "@/lib/debugGate";
import { VOICE, escapeXml, buildStudentSsml } from "@/lib/tts-ssml";
import TtsVariantPlayer, { type TtsVariant } from "./TtsVariantPlayer";

// A CURRENT full-length staged response — Example 1 (plant vs animal cell),
// six stages, extracted live from the served prompt. The old debug text
// (Example 4 from register-examples.md) predates the definition-plus-worked-
// example rewrite and is no longer representative of what the voice reads.
function extractStagedSpeech(): string {
  const source = readFileSync(
    path.join(process.cwd(), "prompts/system.md"),
    "utf8",
  );
  const match = source.match(/### Example 1 —[\s\S]*?```json\n([\s\S]*?)\n```/);
  if (!match) {
    throw new Error("Example 1 not found in prompts/system.md");
  }
  const example = JSON.parse(match[1]) as { speech: string };
  return example.speech;
}

// Old production for A/B reference only: +8% and NO breaks, exactly what the
// voice sounded like before this change.
function oldProductionSsml(text: string): string {
  return (
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='ur-PK'>` +
    `<voice name='${VOICE}'>` +
    `<prosody rate='+8.00%'>${escapeXml(text)}</prosody>` +
    `</voice></speak>`
  );
}

function buildVariants(baseSpeech: string): TtsVariant[] {
  // The rate sweep the review asked for: -10 / -5 / +0 / +5, every one
  // carrying the same production break scheme (400ms between stages, 150ms
  // at commas) so what you hear is the real thing at each rate.
  const rates = ["-10%", "-5%", "+0%", "+5%"];
  const sweep: TtsVariant[] = rates.map((rate) => ({
    id: `rate${rate}`,
    label:
      rate === "+0%"
        ? "rate +0% (new production default)"
        : `rate ${rate}`,
    description:
      `Current staged response at prosody rate ${rate}, with the production ` +
      `break scheme (400ms between stages, 150ms at ،/,). ` +
      (rate === "+0%" ? "This is what /api/speak now sends." : ""),
    ssml: buildStudentSsml(baseSpeech, rate),
  }));

  return [
    ...sweep,
    {
      id: "old-prod",
      label: "old production (+8%, no breaks) — reference",
      description:
        "What the voice sounded like before this change: +8% rate and no " +
        "explicit breaks, on the same current text. A/B against +0% to hear " +
        "why long staged replies were tiring.",
      ssml: oldProductionSsml(baseSpeech),
    },
  ];
}

export default function TtsDebugPage() {
  requireDebugRoutes();
  const baseSpeech = extractStagedSpeech();
  const variants = buildVariants(baseSpeech);

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="mb-2 text-xl font-bold text-neutral-900 dark:text-neutral-100">
        /debug/tts — rate sweep
      </h1>
      <p className="mb-1 text-sm text-neutral-600 dark:text-neutral-400">
        Voice: <code>{VOICE}</code>. Source text: Example 1&apos;s{" "}
        <code>speech</code> field (plant vs animal cell — a current
        full-length staged response), extracted live from{" "}
        <code>prompts/system.md</code>. Every variant uses the production
        break scheme; only the rate changes.
      </p>
      <p dir="rtl" className="mb-6 whitespace-pre-line text-sm text-neutral-500 dark:text-neutral-500">
        {baseSpeech}
      </p>
      <TtsVariantPlayer variants={variants} />
    </div>
  );
}
