# TTS samples

Two sets of the same five example slots, kept side by side for A/B listening.

| Set | Rate | Breaks | Text |
|-----|------|--------|------|
| `./` (`example01-photosynthesis.mp3` … `example09-haemoglobin.mp3`) | **+8%** | none | pre-rewrite examples (Jul 2026) |
| `new-rate0-breaks/` | **+0%** | 400ms between stages, 150ms at `،`/`,` | current `speech` fields from `prompts/system.md` |

The rate drop and the staged breaks are why the new set is calmer over a
six-paragraph reply — see `lib/tts-ssml.ts`. Note the *content* also changed
for four of the five slots (the register rewrite repointed Examples 1, 4, 7, 9);
Example 5 (gravity) is unchanged text, so it is the cleanest pure
settings A/B.

Regenerate the new set (needs Azure creds in `.env.local`):

```
set -a; . ./.env.local; set +a
node --experimental-strip-types scripts/gen-tts-samples.mts
```
