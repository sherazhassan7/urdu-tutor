import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";

// Dev-only companion to /debug/tts. Unlike /api/speak (fixed voice, fixed
// SSML, text-only input — the production contract), this route accepts a
// complete SSML document so the debug page can A/B arbitrary prosody/break/
// emphasis combinations. Not linked from student-facing UI, and gated
// below the same way as the /debug/* pages — this accepts raw SSML, a much
// less constrained shape than production /api/speak, and must not be
// directly reachable even if someone guesses the URL. That gate also means
// the filesystem cache below never runs in real Vercel production, so its
// process.cwd()-based path (read-only there, same bug /api/speak had) is
// not fixed here — it's simply unreachable. Not worth a second cache
// backend for a dev-only tool.
const CACHE_DIR = path.join(process.cwd(), ".audio-cache-debug");
const OUTPUT_FORMAT = "audio-16khz-64kbitrate-mono-mp3";

const RequestSchema = z.object({
  ssml: z.string().min(1).max(5000),
});

function mp3Response(data: Uint8Array<ArrayBuffer>): NextResponse {
  return new NextResponse(new Blob([data], { type: "audio/mpeg" }), {
    headers: { "content-type": "audio/mpeg" },
  });
}

export async function POST(request: Request) {
  // notFound() (used by the /debug/* pages) is a rendering-pipeline
  // mechanism and doesn't apply cleanly inside a Route Handler — same
  // VERCEL_ENV check, plain 404 response instead.
  const isVercelProduction = process.env.VERCEL_ENV === "production";
  const override = process.env.ENABLE_DEBUG_ROUTES === "1";
  if (isVercelProduction && !override) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Expected { ssml }" }, { status: 400 });
  }
  const { ssml } = parsed.data;

  const hash = createHash("sha256").update(ssml, "utf8").digest("hex");
  const cachePath = path.join(CACHE_DIR, `${hash}.mp3`);

  if (existsSync(cachePath)) {
    console.log("DEBUG_TTS_CACHE hit");
    return mp3Response(new Uint8Array(readFileSync(cachePath)));
  }

  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) {
    return NextResponse.json(
      { error: "TTS not configured" },
      { status: 503 },
    );
  }

  const azureResponse = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": OUTPUT_FORMAT,
        "User-Agent": "urdu-tutor-debug",
      },
      body: ssml,
    },
  );

  if (!azureResponse.ok) {
    const detail = (await azureResponse.text()).slice(0, 300);
    console.error("DEBUG_TTS_AZURE_ERROR", azureResponse.status, detail);
    return NextResponse.json(
      { error: "TTS failed", status: azureResponse.status, detail },
      { status: 502 },
    );
  }

  const audio = new Uint8Array(await azureResponse.arrayBuffer());
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(cachePath, audio);
  console.log("DEBUG_TTS_CACHE miss");
  return mp3Response(audio);
}
