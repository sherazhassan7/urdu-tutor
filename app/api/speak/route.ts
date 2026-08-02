import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCachedAudio, putCachedAudio } from "@/lib/audio-cache";
import { buildStudentSsml, TTS_SSML_VERSION } from "@/lib/tts-ssml";
import {
  buildElevenText,
  ELEVEN_MODEL_ID,
  ELEVEN_VOICE_ID,
  ELEVEN_OUTPUT_FORMAT,
  ELEVEN_VERSION,
} from "@/lib/tts-eleven";

// Live provider for the long tail. ElevenLabs sounds better but at ~$99/mo
// for the projected cohort (the audio cache barely hits on generated
// responses — see SPEC section 1) it isn't viable at scale, and its free tier
// covers ~3% of usage. Azure's 500k-char free tier covers all of it, so Azure
// is the default. ElevenLabs is reserved for PRE-RENDERED top-traffic
// explanations (data/pregen/audio, served below at zero ongoing cost) and can
// still be selected live with TTS_PROVIDER=elevenlabs.
const PROVIDER = (process.env.TTS_PROVIDER ?? "azure").toLowerCase();
const USE_AZURE = PROVIDER !== "elevenlabs";

// Pre-rendered audio for the highest-traffic first-turn explanations
// (ElevenLabs voice, generated once by scripts/pregen-firstturn.mts). Keyed by
// the RAW speech string so it's independent of the live provider's cache
// version. These are guaranteed hits at zero ongoing cost.
const PREGEN_DIR = path.join(process.cwd(), "data", "pregen", "audio");

// Azure's 16kHz mp3 tier; ElevenLabs has its own format (see tts-eleven.ts).
const AZURE_OUTPUT_FORMAT = "audio-16khz-64kbitrate-mono-mp3";

// Cache-key version: the cache stores the rendered MP3 keyed by the input, so
// a provider/voice/scheme change must produce a new key or a line cached under
// the old voice would be served forever. Namespaced by provider.
const CACHE_VERSION = USE_AZURE
  ? `azure:${TTS_SSML_VERSION}`
  : `eleven:${ELEVEN_VERSION}`;

let cacheHits = 0;
let cacheMisses = 0;

const RequestSchema = z.object({
  // ALWAYS the speech field, never display — display carries Latin-script
  // terms the voice mangles (SPEC section 2).
  text: z.string().min(1).max(2000),
});

function logCacheEvent(hit: boolean) {
  if (hit) cacheHits += 1;
  else cacheMisses += 1;
  const total = cacheHits + cacheMisses;
  console.log(
    "TTS_CACHE " +
      JSON.stringify({
        timestamp: new Date().toISOString(),
        provider: PROVIDER,
        hit,
        hits: cacheHits,
        misses: cacheMisses,
        hit_rate: Number((cacheHits / total).toFixed(3)),
      }),
  );
}

function mp3Response(data: Uint8Array<ArrayBuffer>): NextResponse {
  return new NextResponse(new Blob([data], { type: "audio/mpeg" }), {
    headers: { "content-type": "audio/mpeg" },
  });
}

type SynthResult =
  | { ok: true; audio: Uint8Array<ArrayBuffer> }
  | { ok: false; status: number; error: string };

async function synthAzure(text: string): Promise<SynthResult> {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) {
    console.error("TTS_CONFIG_ERROR AZURE_SPEECH_KEY / AZURE_SPEECH_REGION not set");
    return { ok: false, status: 503, error: "TTS not configured" };
  }
  const res = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": AZURE_OUTPUT_FORMAT,
        "User-Agent": "urdu-tutor",
      },
      body: buildStudentSsml(text),
    },
  );
  if (!res.ok) {
    console.error(
      "TTS_AZURE_ERROR " +
        JSON.stringify({ status: res.status, detail: (await res.text()).slice(0, 200) }),
    );
    return { ok: false, status: 502, error: "TTS failed" };
  }
  return { ok: true, audio: new Uint8Array(await res.arrayBuffer()) };
}

async function synthEleven(text: string): Promise<SynthResult> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    console.error("TTS_CONFIG_ERROR ELEVENLABS_API_KEY not set");
    return { ok: false, status: 503, error: "TTS not configured" };
  }
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE_ID}?output_format=${ELEVEN_OUTPUT_FORMAT}`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text: buildElevenText(text), model_id: ELEVEN_MODEL_ID }),
    },
  );
  if (!res.ok) {
    console.error(
      "TTS_ELEVEN_ERROR " +
        JSON.stringify({ status: res.status, detail: (await res.text()).slice(0, 200) }),
    );
    return { ok: false, status: 502, error: "TTS failed" };
  }
  return { ok: true, audio: new Uint8Array(await res.arrayBuffer()) };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Expected { text }" }, { status: 400 });
  }
  const { text } = parsed.data;

  // 1. Pre-rendered top-traffic explanation (ElevenLabs, committed static
  //    file). Highest priority, independent of the live provider.
  const pregenHash = createHash("sha256").update(text, "utf8").digest("hex");
  const pregenPath = path.join(PREGEN_DIR, `${pregenHash}.mp3`);
  if (existsSync(pregenPath)) {
    logCacheEvent(true);
    return mp3Response(new Uint8Array(readFileSync(pregenPath)));
  }

  // 2. Dynamic cache for the live provider (keyed with the provider/scheme
  //    version so a provider switch never serves the other's audio).
  const hash = createHash("sha256")
    .update(`${CACHE_VERSION} ${text}`, "utf8")
    .digest("hex");

  const cached = await getCachedAudio(hash);
  if (cached) {
    logCacheEvent(true);
    return mp3Response(cached);
  }

  const result = USE_AZURE ? await synthAzure(text) : await synthEleven(text);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await putCachedAudio(hash, result.audio);
  logCacheEvent(false);
  return mp3Response(result.audio);
}
