# ADR 0005: Cross-device progress transfer via QR frames, no server

## Status

Accepted. 2026-11-06. Supersedes the file-transfer plan in #34 and the server-sync plan previously in #36. Preserves #33's no-accounts, no-database decision.

## Context

Progress is device-local in bica.progress.v1. snapshot and mergeRemote remain available. Users need an explicit way to move progress between devices. QR transfer is preferred to file export/import. The current PWA has no camera scanner, bounded transfer schema or explicit worker-update action.

A heavy progress fixture measured about 2.6 KB with gzip. The selected wire codec is deflate-raw, so final frame counts need measurement. Multiple small QR frames avoid one dense code. Camera policy currently denies camera access. Native QR decoding is not available on every target browser.

## Decision

- Transfer progress through QR frames only. No server, database, relay, signalling or transfer network request is added.
- Send one way. Repeat in reverse for both devices. Do not imply an acknowledgement or background convergence.
- Encrypt every session. Generate an unbiased random eight-character code from A-Z2-9 excluding O/I/L, with 0/1 excluded. Show XXXX-XXXX. Keep the code outside the QR.
- Derive AES-GCM-256 with PBKDF2-SHA256, 600,000 iterations and salt16. Use iv12. Compress JSON with deflate-raw, encrypt once, then base45-encode once and chunk. Blob = salt16 | iv12 | ciphertext-and-tag. AAD is UTF-8 BQ1|n with canonical decimal n.
- Use BQ1:<SID4>:<i>/<n>: headers and a hand-written RFC 9285 base45 codec. Aim for 450-500 characters per frame. Cap n at 16 and complete frames at 600 characters. Use uqr SVG output.
- Use BarcodeDetector when QR decoding is supported. Otherwise lazy-load precached jsQR in a same-origin Vite module worker. Permit camera=(self), not arbitrary origins. Stop tracks on background and leave.
- Authenticate before streaming inflate. Cap inflated output at 256 KB. Validate a strict bounded progress schema before preview and merge. Refuse unhydrated or failed-hydration stores.
- Preserve mergeRemote field winners and ties. Nothing is deleted or wholesale replaced. Review the actual result, recompute before commit, skip semantic no-ops and report success only after durable local save.
- Expire transient sessions after five minutes. Discard after five failed unlocks. These are UX limits, not captured-ciphertext revocation or offline attack prevention.
- Add explicit Update app support: complete atomic cache installation, waiting worker, user-authorized SKIP_WAITING and one reload after controllerchange. App update can require internet; transfer does not.
- Add the floorUpdatedAt persistence regression from #34. Update README and dated ADR supersession references without erasing history.

## Alternatives rejected

- WebRTC pairing: requires signalling and more lifecycle/failure handling. It is not the lean offline path.
- Server relay with D1: reintroduces the server storage removed by #33.
- JSON file export/import (#34): superseded by the QR-transfer preference. No file fallback is added.
- zxing-wasm: adds about 1 MB plus WebAssembly/CSP complexity. jsQR is the selected fallback.
- Unencrypted transfer: rejected. A transfer code and encryption are mandatory.

## Consequences

- Transfer is deliberate, offline and local. No server learns progress or the transfer code.
- Both devices need the app and cached client assets. Receive also needs a supported camera/decoder. Some users may need help aligning cameras.
- Multiple frames need collection limits, pause/step controls and real-device testing. Oversized payloads fail visibly, never truncate.
- Eight random reduced-alphabet characters provide about 40 bits of entropy. PBKDF2 raises attack cost but does not make captured ciphertext immune to offline guessing. Never claim expiry or five tries revokes a capture. A person who sees both code and QR can decrypt it.
- Existing merge semantics can change individual records/settings and can reduce streak when the later study day has a shorter streak. The UI must not promise that every value only increases.
- Camera policy changes and explicit PWA update code are necessary client work. The existing /_shell fallback omits CSP/Permissions-Policy; broad remediation is outside this decision.
- The schema must distinguish observed timestamps from scheduled SRS due dates. Current scheduling reaches 30 days ahead. Observed dates are bounded at today + 1. cards.due is bounded at today + 31.

## Addendum 2026-11-22 (#196, #168): frame cap raised 16 → 24

The decision above capped `n` at 16. Measured after #168 (lesson `a2-saude` added 7 vocab cards): the absolute max progress profile — all 34 lessons completed plus all 254 catalogue vocab cards saved — deflates to ~5.2 KB and needs **17 frames**, so a genuinely maxed-out user hit the visible "too-large" failure and could no longer QR-transfer progress at all.

The cap is raised to **24** (`MAX_PARTS` in `src/lib/transfer.ts`). That gives ~7 frames of headroom (roughly 50 more vocab cards, i.e. several lessons) before content growth reaches it again; the round-trip test in `scripts/transfer.test.mjs` asserts the absolute-max fixture stays within `MAX_PARTS`, so exceeding the cap fails the build loudly and the cap is re-decided here, deliberately.

Unchanged: per-frame density (450–500 payload chars, frames completed at 600 — the cap only bounds the frame *count*, i.e. scan-session length, still well inside the 5-minute session), the BQ1 framing, the crypto, the schema bounds, and "oversized payloads fail visibly, never truncate".

## Addendum 2026-12-01 (#229, ADR 0033): frame cap raised 24 → 32

Issue #229 widened the max-profile fixture in `scripts/transfer.test.mjs` to every id that can appear in `completed` — all 49 Lessons, 26 Gramática drills, 9 Rádio bulletins, 14 Uma página pieces and 5 Verbos desks (103 rows), plus all catalogue vocab cards. Measured on 2026-12-01: that absolute max profile is 44,624 JSON bytes, deflates to ~8.4 KB, base45-encodes to ~12,630 chars and needs **27 frames** at 480 payload chars — past the cap of 24, so a genuinely maxed-out user would again hit the visible "too-large" failure.

The cap is raised to **32** (`MAX_PARTS` in `src/lib/transfer.ts`). That gives 5 frames of headroom (roughly 2,400 base45 chars, about 1.6 KB deflated — on the order of twenty more completed rows or a few dozen more vocab cards) before content growth reaches it again; the round-trip test asserts the absolute-max fixture stays within `MAX_PARTS`, so exceeding the cap fails the build loudly and the cap is re-decided here, deliberately.

Unchanged: per-frame density (450–500 payload chars, frames completed at 600), the BQ1 framing, the crypto, the schema bounds, and "oversized payloads fail visibly, never truncate".

## Addendum 2026-12-08 (#293): frame density raised 480 → 520 payload chars; heaviest profile capped at 28 frames

The decision above still says "Cap n at 16"; the addenda of 2026-11-22 (24) and 2026-12-01 already superseded it. **The cap is 32** (`MAX_PARTS` in `src/lib/transfer.ts`), unchanged here.

Measured on 2026-12-06 (CI run 47664057555, `scripts/transfer.test.mjs`): the absolute max profile — all 103 completable rows plus every catalogue vocab card — is 49,972 JSON bytes, deflates to ~9.4 KB, base45-encodes to **14,165 chars** and needs **30 frames at 480 payload chars** (`PAYLOAD_CHARS`), two frames from the cap of 32.

Per-frame density is raised to **520 payload characters** (`PAYLOAD_CHARS`, #293). A complete frame is then at most 520 + 15 header = **535 characters**, which still encodes to **QR version 12 / ECC L (65 modules)** with the sender's uqr options (`boostEcc: false`); 536 characters would jump to version 13 (69 modules, smaller modules). The density test in `scripts/transfer.test.mjs` asserts no frame of the light or heavy fixture exceeds 65 modules, so a denser frame fails the build. The heaviest profile now needs **28 frames** (14,165 / 520, ceiling) — the product limit of **28 frames** for the heaviest profile is asserted in the same test. `MAX_FRAME_CHARS` stays 600; the receiver sets no per-payload limit, so older app versions still read the denser frames.

Also in #293: the camera asks for ideal 1280x720 up to 1920x1080 and decoding downscales to a 960 px side (`src/lib/qr-scan.ts`); the holding-distance copy ("about 10–20 cm") lives in one constant and becomes final only after a two-phone test. Unchanged: ECC L, `FRAME_MS` 333, the BQ1 framing, the crypto, the schema bounds, the 5-minute session and the 5-attempt limit, and "oversized payloads fail visibly, never truncate".

## Addendum 2026-12-20 (#367): frame cap raised 32 → 40

EPIC #367 (C1+B2 content expansion) added 5 C1 lessons, 5 B2 lessons, 3 grammar drills, 3 rádio bulletins, 5 reading pieces, 3 Conversas scenarios, and 2 units. Measured on 2026-12-20: the absolute max profile — all 161 completable rows plus all 548 catalogue vocab cards — is ~66,700 JSON bytes, deflates to ~12.1 KB, base45-encodes to ~18,200 chars and needs **~36 frames** at 520 payload chars — past the cap of 32, so a genuinely maxed-out user would hit the visible "too-large" failure.

The cap is raised to **40** (`MAX_PARTS` in `src/lib/transfer.ts`). That gives ~4 frames of headroom before content growth reaches it again; the round-trip test asserts the absolute-max fixture stays within `MAX_PARTS`, so exceeding the cap fails the build loudly and the cap is re-decided here, deliberately.

Unchanged: per-frame density (520 payload chars, frames completed at 535 — QR version 12 / ECC L), the BQ1 framing, the crypto, the schema bounds, and "oversized payloads fail visibly, never truncate".

## Addendum 2026-12-21 (#364, ADR 0051): C2 content measured against cap of 40

Issue #364 added C2 as the sixth CEFR level: 3 lessons, 3 grammar drills, 1 rádio bulletin, 1 reading piece, 1 verb desk — 9 new completable rows plus ~30 new vocab and grammar SRS cards. Measured against the cap of 40 raised by #367 (addendum 2026-12-20): the combined absolute max profile (C1+B2+C2 content) fits within **40 frames** at 520 payload chars. No further cap raise needed.

Unchanged: per-frame density (520 payload chars, frames completed at 535 — QR version 12 / ECC L), the BQ1 framing, the crypto, the schema bounds, and "oversized payloads fail visibly, never truncate".
