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
  ELEVEN_API_BASE,
} from "@/lib/tts-eleven";

// Live provider for the long tail. ElevenLabs sounds better (smoother
// prosody) and that's judged to matter more than its cost ceiling right now —
// revisit if volume actually arrives (see SPEC section 1 for the cost math).
// Defaulting to "elevenlabs" IN CODE, not via an env var some environment
// might forget to set, is deliberate: a missing env var should not silently
// downgrade the voice. TTS_PROVIDER=azure switches back with no code change.
// If ElevenLabs is out of quota, requests fall back to Azure per-request
// automatically (see the quota guard below) rather than erroring — a voice
// change is fine, audio silently stopping mid-session is not.
const PROVIDER = (process.env.TTS_PROVIDER ?? "elevenlabs").toLowerCase();
const REQUEST_AZURE = PROVIDER === "azure";

// Pre-rendered audio for the highest-traffic first-turn explanations
// (ElevenLabs voice, generated once by scripts/pregen-firstturn.mts). Keyed by
// the RAW speech string so it's independent of the live provider's cache
// version. These are guaranteed hits at zero ongoing cost.
const PREGEN_DIR = path.join(process.cwd(), "data", "pregen", "audio");

// Azure's 16kHz mp3 tier; ElevenLabs has its own format (see tts-eleven.ts).
const AZURE_OUTPUT_FORMAT = "audio-16khz-64kbitrate-mono-mp3";

// Cache-key version per provider: the cache stores the rendered MP3 keyed by
// the input, so a provider/voice/scheme change must produce a new key or a
// line cached under the old voice would be served forever. Namespaced by
// provider so Azure and ElevenLabs audio for the same text never collide —
// each gets its own key, checked/written independently below, which also
// means a quota-fallback response is cached under Azure's key and a later
// request (once quota resets) will still try ElevenLabs fresh rather than
// getting stuck on the fallback audio.
function cacheKeyFor(provider: "azure" | "elevenlabs", text: string): string {
  const version = provider === "azure" ? `azure:${TTS_SSML_VERSION}` : `eleven:${ELEVEN_VERSION}`;
  return createHash("sha256").update(`${version} ${text}`, "utf8").digest("hex");
}

let cacheHits = 0;
let cacheMisses = 0;

const RequestSchema = z.object({
  // ALWAYS the speech field, never display — display carries Latin-script
  // terms the voice mangles (SPEC section 2).
  text: z.string().min(1).max(2000),
});

function logCacheEvent(hit: boolean, provider: string) {
  if (hit) cacheHits += 1;
  else cacheMisses += 1;
  const total = cacheHits + cacheMisses;
  console.log(
    "TTS_CACHE " +
      JSON.stringify({
        timestamp: new Date().toISOString(),
        provider,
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
  | { ok: false; status: number; error: string; quotaExceeded?: boolean };

// ElevenLabs' quota error shape (verified live):
// 401 { "detail": { "type": "invalid_request", "code": "quota_exceeded", ... } }
function isElevenQuotaExceeded(status: number, bodyText: string): boolean {
  if (status !== 401 && status !== 429) return false;
  if (bodyText.includes("quota_exceeded")) return true;
  try {
    const parsed = JSON.parse(bodyText);
    return parsed?.detail?.code === "quota_exceeded";
  } catch {
    return false;
  }
}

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
    `${ELEVEN_API_BASE}/v1/text-to-speech/${ELEVEN_VOICE_ID}?output_format=${ELEVEN_OUTPUT_FORMAT}`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text: buildElevenText(text), model_id: ELEVEN_MODEL_ID }),
    },
  );
  if (!res.ok) {
    const bodyText = await res.text();
    const quotaExceeded = isElevenQuotaExceeded(res.status, bodyText);
    console.error(
      "TTS_ELEVEN_ERROR " +
        JSON.stringify({ status: res.status, quotaExceeded, detail: bodyText.slice(0, 200) }),
    );
    return { ok: false, status: 502, error: "TTS failed", quotaExceeded };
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
    logCacheEvent(true, "pregen");
    return mp3Response(new Uint8Array(readFileSync(pregenPath)));
  }

  // 2. Dynamic cache for the requested provider.
  const requestedProvider: "azure" | "elevenlabs" = REQUEST_AZURE ? "azure" : "elevenlabs";
  const requestedKey = cacheKeyFor(requestedProvider, text);
  const cached = await getCachedAudio(requestedKey);
  if (cached) {
    logCacheEvent(true, requestedProvider);
    return mp3Response(cached);
  }

  const primary = REQUEST_AZURE ? await synthAzure(text) : await synthEleven(text);
  if (primary.ok) {
    await putCachedAudio(requestedKey, primary.audio);
    logCacheEvent(false, requestedProvider);
    return mp3Response(primary.audio);
  }

  // 3. Quota guard: ElevenLabs out of quota falls back to Azure for THIS
  //    request rather than erroring — a voice change is fine, audio silently
  //    stopping mid-session is not. Any other ElevenLabs failure (network,
  //    auth, etc.) still errors as before; only quota_exceeded falls back.
  if (!REQUEST_AZURE && primary.quotaExceeded) {
    console.error(
      "TTS_QUOTA_FALLBACK " +
        JSON.stringify({ timestamp: new Date().toISOString(), from: "elevenlabs", to: "azure" }),
    );
    const azureKey = cacheKeyFor("azure", text);
    const cachedAzure = await getCachedAudio(azureKey);
    if (cachedAzure) {
      logCacheEvent(true, "azure-fallback");
      return mp3Response(cachedAzure);
    }
    const fallback = await synthAzure(text);
    if (fallback.ok) {
      await putCachedAudio(azureKey, fallback.audio);
      logCacheEvent(false, "azure-fallback");
      return mp3Response(fallback.audio);
    }
    return NextResponse.json({ error: fallback.error }, { status: fallback.status });
  }

  return NextResponse.json({ error: primary.error }, { status: primary.status });
}
