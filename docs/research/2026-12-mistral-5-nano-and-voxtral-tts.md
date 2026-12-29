# Research: Mistral 5 Nano switch + Voxtral Mini TTS 3.1 cloud TTS option

Date: 2026-12-29
Status: **DECIDED** — see ADR 0053, EPIC #385, sub-tickets #386–#390
Sources: docs.mistral.ai (primary), repo source files

## 1. Chat model switch: `mistral-small-latest` → `mistral-5-nano`

### Current state
- `src/lib/chat-core.ts:25`: `export const CHAT_MODEL = "mistral-small-latest";`
- Overridable via `MISTRAL_MODEL` plain var (ADR 0006)
- Used by `chatTurn` (Conversas replies) and `reviewTurn` (end-of-scene corrections)
- Tests asserting the model: `scripts/chat.test.mjs:819,825,1111`

### Mistral 5 Nano facts (docs.mistral.ai/models/mistral-5-nano)
- Status: **Public Preview** (released 2026-12-17)
- Architecture: 95B total / 6.7B active MoE, open-weight
- Context: 1M tokens, max output 256K
- Pricing: $0.105/M input, $0.0125/M cached input, $0.30/M output
- Features: Chat Completions, Function Calling, Structured Outputs, Prefix, Batching

### Mistral Small 4 (`mistral-small-latest`) facts (docs.mistral.ai/inference/pricing)
- Status: GA
- Pricing: $0.15/M input, $0.60/M output (no cached input tier listed)

### Comparison
| | mistral-small-latest | mistral-5-nano |
|---|---|---|
| Input | $0.15/M | $0.105/M (~30% cheaper) |
| Cached input | — | $0.0125/M |
| Output | $0.60/M | $0.30/M (50% cheaper) |
| Status | GA | Public Preview |
| Context | 256K | 1M |

At the existing daily caps (~2000 turns × ~2.5k tokens), worst-case cost drops from ~$1/day to ~$0.55/day on the global endpoint.

### Risk
- `mistral-5-nano` is in **Public Preview** — no GA stability guarantee. ADR 0006 says "Revisit if: Mistral retires `mistral-small-latest`". The reverse (preview model as default) is a new risk pattern for this repo.

## 2. Cloud TTS option: `voxtral-mini-tts-3-1`

### Current state
- `src/lib/tts.ts`: on-device Web Speech API only, strictly pt-PT (never pt-BR)
- `src/components/speak-button.tsx`: play/snail pair used across Lessons, Rádio, Phrasebook, Scenes, Conversas
- `src/components/pt-voice-notice.tsx`: shown when no pt-PT voice exists
- No cloud TTS exists today. No server route for audio.

### Voxtral Mini TTS 3.1 facts (docs.mistral.ai/models/voxtral-mini-tts-3-1)
- Status: **Public Preview** (released 2026-12-21)
- Pricing: **$13/M characters** (input-only pricing)
- API: `POST https://api.mistral.ai/v1/audio/speech`
- Request: `{ model, input, voice_id, language?, response_format?, stream? }`
- Response: `{ audio_data: <base64> }`
- Formats: mp3 (default), wav, pcm, flac, opus
- Streaming available via `stream: true`

### Portuguese support (docs.mistral.ai/studio/audio/specs-and-limits/languages)
- Language code: `pt` (base code only — `pt-PT` is **rejected** by the `language` field)
- Preset voices: **1** — "Gabriela" (`voice_480`, Female, labeled just "Portuguese")
- `voice_locale` (for regional accents like pt-PT vs pt-BR) is **not supported for preset voices** — only for professionally cloned voices
- The docs do not specify whether the preset Portuguese voice speaks European or Brazilian Portuguese

### pt-PT vs pt-BR — RESOLVED
The app's invariant is "strictly European Portuguese, never pt-BR" (src/lib/tts.ts:5, ADR 0020). The Voxtral preset voice "Gabriela" is labeled only "Portuguese" with code `pt`. There is no way to force pt-PT via `language` (regional codes rejected) or `voice_locale` (preset voices unsupported).

**Verified 2026-12-29**: User confirmed Gabriela speaks acceptable European Portuguese. Good to proceed.

### Cost estimate
- $13/M chars. A typical vocab word (~10 chars) = $0.00013. A lesson sentence (~80 chars) = ~$0.001.
- At 100 speak-button taps/day across all users: negligible. At 10k taps/day: ~$10-13/day.
- Needs rate limiting similar to the chat budget (ChatBudget DO pattern exists).

### Architecture implications
- API key must stay server-side → new server route needed (e.g. `POST /api/tts`)
- Client fetches audio from own origin, plays via `Audio` element or Web Audio API
- User preference stored in progress-store (pattern: `theme` in `src/lib/theme.ts` + `src/components/theme-picker.tsx`)
- Offline → automatic fallback to local Web Speech API
- `src/lib/online-features.ts` registry should list cloud TTS as an online feature
- Rate limiting: reuse `chat-limit.ts` / `chat-budget.mjs` pattern or add a separate budget

## 3. Cloud STT option: `voxtral-mini-transcribe-3-1` — DROPPED

Decision (2026-12-29): Dropped. The on-device-only privacy stance (ADR 0020) is a core differentiator. Voxtral STT would send audio to Mistral's servers, reversing this commitment. Not pursued.

### Original research (retained for reference)

### Current state
- `src/lib/speech-input.ts`: Web Speech API `SpeechRecognition` with `processLocally = true` (on-device only)
- `src/components/mic-button.tsx`: mic in the Conversas composer (`/speak/$id`)
- ADR 0020 + addendum 2026-12-08: "on-device recognition only — no audio is ever sent to a vendor service"
- You page (`src/routes/me.tsx`): "Spoken answers are recognised on this device only — no audio is ever uploaded."
- AGENTS.md project rules reinforce the on-device-only stance

### Voxtral Mini Transcribe 3.1 facts (docs.mistral.ai/models/voxtral-mini-transcribe-3-1)
- Status: **Public Preview** (released 2026-12-21)
- Pricing: **$0.0035/min** audio (batch/file), **$0.008/min** (realtime streaming)
- Two modes:
  - **File transcription**: `POST https://api.mistral.ai/v1/audio/transcriptions` (multipart). Simple POST, higher latency. Model: `voxtral-mini-transcribe-3-1`.
  - **Realtime streaming**: `wss://api.mistral.ai/v1/audio/transcriptions/realtime?model=voxtral-mini-transcribe-realtime-3-1`. WebSocket, sub-500ms latency, streaming deltas. Model: `voxtral-mini-transcribe-realtime-3-1`.
- Language: `pt` supported (ISO 639-1 base code). Same pt-PT-vs-pt-BR concern as TTS.
- 54 languages (batch) / 46 languages (realtime)

### CRITICAL conflict: privacy stance reversal
The app's documented, user-facing privacy commitment is **on-device only, no audio ever uploaded**. Introducing Voxtral STT means:
- Audio leaves the device and is processed on Mistral's servers
- ADR 0020 and its addenda must be superseded
- The You page copy must change
- AGENTS.md project rules must be updated
- This is a hard-to-reverse, user-trust-significant decision

### Architecture implications (if approved)
- **File mode** (simpler): record via MediaRecorder → POST audio blob to own server route → server forwards to Mistral → return transcript. Fits Cloudflare Workers well (simple fetch proxy).
- **Realtime mode** (complex): WebSocket proxy through Cloudflare Workers (supported but adds infra complexity), or client-direct WebSocket to Mistral (exposes API key — unacceptable).
- Rate limiting needed (reuse chat-budget pattern)
- Opt-in preference in progress-store (same pattern as TTS)
- Offline → fall back to on-device SpeechRecognition (if available) or hide mic
