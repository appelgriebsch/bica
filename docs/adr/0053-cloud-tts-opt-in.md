# 0053. Opt-in cloud TTS via Voxtral Mini TTS 3.1 + chat model switch to Mistral 5 Nano

- **Status**: Accepted. Superseded in part by ADR 0056 (the `preservesPitch = false` decision and its Options Considered row only).
- **Date**: 2026-12-29
- **Deciders**: Andreas Gerlach with the user
- **Supersedes**: none
- **Related issues**: #385 (EPIC), #386–#390 (sub-tickets)

## Context

Two changes were investigated together:

**A. Chat model switch.** The Conversas chat uses `mistral-small-latest` (ADR 0006).
Mistral 5 Nano (`mistral-5-nano`, released 2026-12-17, Public Preview) offers ~30%
cheaper input and ~50% cheaper output tokens at the same quality tier for the
roleplay workload. Worst-case cost at existing daily caps drops from ~$1/day to
~$0.55/day.

**B. Cloud TTS option.** The app's text-to-speech is on-device only (Web Speech
API, `src/lib/tts.ts`, strictly pt-PT). Users on devices without a pt-PT voice
see «No European Portuguese voice on this device. Text only.» Mistral's
`voxtral-mini-tts-3-1` (released 2026-12-21, Public Preview) provides cloud TTS
with a Portuguese preset voice «Gabriela» (`voice_480`). The user verified
Gabriela speaks acceptable European Portuguese. Cloud TTS would let these users
hear pronunciations for the first time.

**C. Cloud STT — considered and dropped.** `voxtral-mini-transcribe-3-1` for
speech recognition was evaluated. It would send audio to Mistral's servers,
reversing the on-device-only privacy stance documented in ADR 0020 (addendum
2026-12-08: «no audio is ever sent to a vendor service») and stated on the You
page. Dropped.

## Decision

### 1. Switch `CHAT_MODEL` to `mistral-5-nano`

Change the default in `src/lib/chat-core.ts:25`. The `MISTRAL_MODEL` env var
override (ADR 0006) remains as the rollback path. Accepted risk: the model is
in Public Preview with no GA stability guarantee.

### 2. Opt-in cloud TTS engine

- **Default off.** Users enable «Online voice» on the You page. Stored as
  `ttsEngine: "local" | "cloud"` in progress-store (pattern: `theme`).
- **Server route** `POST /api/tts`: validates input (zod, trim, 1–500 chars)
  and caps the JSON body at 16 KiB, reads `MISTRAL_API_KEY` (fail closed if
  absent), calls Mistral
  `/v1/audio/speech` with `voice_id: "voice_480"`, `response_format: "mp3"`,
  15s timeout. Returns audio binary. Upstream failure → 502.
- **Rate limiting**: reuses the existing `ChatBudget` Durable Object with a
  counter prefix parameter (`"tts:"` vs `"chat:"`). No new DO class, no new
  migration, no new Cloudflare rate limit namespace. Limits: 30/min burst
  (in-memory), 200/day per IP, 10,000/day global. Env vars:
  `TTS_DAILY_GLOBAL`, `TTS_DAILY_PER_IP`.
- **Client engine** `src/lib/tts-cloud.ts`: fetches `/api/tts`, plays via
  `Audio` element. LRU cache (max 50 entries, keyed by text only,
  `URL.revokeObjectURL()` on evict). `AbortSignal` support for stop.
  `playbackRate` for the slow button with `preservesPitch = false` (matches
  local TTS pitch-shift behavior per ADR 0013; superseded by ADR 0056:
  `preservesPitch = true`, the local pitch-shift premise was false).
- **Routing** in `speakPt()`: cloud + online → try cloud first; cloud failure
  or offline → silent fallback to local Web Speech API. Cloud text is grouped at
  sentence boundaries up to 500 UTF-16 code units per request. A longer sentence
  wraps at whitespace, then at the hard cap. Chunks play sequentially with one
  `AbortSignal`; a cloud failure falls back locally only for the unplayed remainder.
  The local engine still speaks the full text as one utterance.
- **All Speak buttons** use the same engine — single choke point at `speakPt()`.

### 3. Cost ceiling (accepted risk)

| Scope | Limit | Max cost |
|---|---|---|
| Per request | 500 chars | $0.0065 |
| Per IP per day | 200 requests | $1.30 |
| Global per day | 10,000 requests | $65.00 |

### 4. Accepted risks

- **Anonymous endpoint accepts arbitrary text** (not just lesson content).
  Mitigated by rate limiting. Validating against known lesson content rejected
  as complex and fragile for an anonymous app.
- **Both models in Public Preview.** Mitigated by `MISTRAL_MODEL` env override
  (chat) and opt-in default-off (TTS).
- **`MISTRAL_API_KEY` audio scope.** The existing key is used for chat
  completions. Audio API access must be verified in the Mistral console before
  deployment.

## Options Considered

| Option | Pros | Cons |
|---|---|---|
| Opt-in cloud TTS, reuse ChatBudget DO (chosen) | No new infra, default-off zero cost, silent fallback | Adds server route and client engine |
| New `TtsBudget` DO | Clean separation | New DO migration, new rate limit namespace, more infra — rejected per domain-expert review |
| Always-on cloud TTS | Best quality for everyone | Cost and privacy exposure by default — rejected |
| Voxtral STT for speech recognition | Better recognition quality | Reverses on-device-only privacy stance (ADR 0020) — rejected |
| `preservesPitch = true` for slow button | More natural sound | Inconsistent with local TTS pitch shift (ADR 0013) — rejected; superseded by ADR 0056 (the premise was false: ADR 0013 documents tempo mapping only, on-device TTS keeps natural pitch) — now accepted |
| Persistent TTS cache (IndexedDB/Cache API) | Survives reload | Storage management, invalidation, PWA precache interaction — rejected; in-memory LRU sufficient |

## Consequences

- New server route `POST /api/tts` and client module `src/lib/tts-cloud.ts`.
- `ChatBudget` DO gains a `prefix` parameter — backward-compatible (default
  `"chat:"`).
- New env vars `TTS_DAILY_GLOBAL`, `TTS_DAILY_PER_IP` (plain vars, not secrets).
- New preference `ttsEngine` in progress-store with merge logic.
- New UI component `TtsEnginePicker` on the You page.
- `MISTRAL_API_KEY` must have audio API scope verified before deploy.
- Revisit if: Mistral GA-stabilizes or retires either preview model, Gabriela
  voice quality is disputed by users, or TTS cost exceeds the documented ceiling.

## Implementation

Sub-tickets #386–#390 implement the walking skeleton, isolated `chat:` and
`tts:` budget counters, the client engine and preference, the You-page picker,
and the test/documentation suite. The route is `src/routes/api/tts.ts`; the
client router remains the single `speakPt()` choke point. The local engine is
still the default, and cloud STT remains rejected.

Before deployment, verify that `MISTRAL_API_KEY` has the Mistral audio API
scope. This is an operational prerequisite, not a claim verified by the code
or the test suite.

## Domain-expert review

Seven domains consulted (2026-12-29): bun, web-frontend, ui-ux-design, security,
ci-cd, lexicography-linguistics (no findings — infrastructure change),
language-tutoring (slow-button consistency). Key refinement adopted: reuse
`ChatBudget` DO with counter prefix instead of new `TtsBudget` DO. All other
refinements (LRU cache with revokeObjectURL, AbortSignal, preservesPitch=false,
trim before validation, cost ceiling documentation, fallback hint) incorporated
into sub-tickets #386–#390.
