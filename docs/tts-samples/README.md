# TTS samples

Three sets of the same five example slots, for A/B/C listening.

| Set | Provider | Voice | Pacing | Notes |
|-----|----------|-------|--------|-------|
| `./` (`example01-photosynthesis.mp3` …) | Azure | ur-PK-UzmaNeural | rate +8%, no breaks | pre-rewrite text (Jul 2026) |
| `new-rate0-breaks/` | Azure | ur-PK-UzmaNeural | rate +0%, SSML breaks (400ms stage / 150ms comma) | current text |
| `eleven-production/` | **ElevenLabs** (current production) | George (eleven_multilingual_v2) | `<break time="0.4s"/>` at each stage | current text |

**Provider.** Production `/api/speak` now uses **ElevenLabs** (smoother prosody;
the tradeoff is more Urdu mispronunciation than Azure, accepted). Azure is kept
as a fallback — set `TTS_PROVIDER=azure` to switch back with no code change.

**Pacing on ElevenLabs.** Measured against the live API: paragraph newlines are
ignored (~0.08s), ellipses give ~0.2s, but `<break time="x.xs"/>` tags are
honoured accurately (a 1.5s tag adds ~1.46s) — which is what ElevenLabs' docs
recommend. So stage gaps use a 0.4s break tag; commas are left to ElevenLabs'
own (smoother) prosody rather than tagged, to avoid the stability loss
ElevenLabs warns about from break-tag overuse. See `lib/tts-eleven.ts`.

Regenerate (needs creds in `.env.local`):

```
set -a; . ./.env.local; set +a
node --experimental-strip-types scripts/gen-tts-samples.mts eleven   # -> eleven-production/
node --experimental-strip-types scripts/gen-tts-samples.mts azure    # -> new-rate0-breaks/
```
