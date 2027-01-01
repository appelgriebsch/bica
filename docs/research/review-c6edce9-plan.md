# Implementation plan: Code review findings (main @ c6edce9)

**Source**: `code-review-main-c6edce9.md` — 10 Critical + 36 Warning findings.
**Scope**: All 46 findings (user-confirmed).
**Size**: **XL** (see Step 4c assessment below).
**Shape**: ONE EPIC + tracer-bullet sub-tickets.

---

## Phase 3 decisions (confirmed with user)

| # | Decision | Choice |
|---|----------|--------|
| D1 | Scope | All 46 findings in one epic |
| D2 | Critical #2 — hydration failure | Block + recover: show recovery screen on ALL screens, refuse all writes until reload succeeds |
| D3 | Warning #16 — Conversas turn count | Server-side in ChatBudget Durable Object |
| D4 | Warning #22 — TTS 500-char limit | Chunk on client at sentence boundaries |
| D5 | Warning #41 — local deploy scripts | Remove both `deploy:staging` scripts |
| D6 | Warnings #12–14 — push cron races | Full fix: abort on timeout, claim-before-send, per-row isolation, forward-only `last_sent_date` |
| D7 | Warning #19 — undici CVEs | Bump override to 7.30.4 + upgrade wrangler |
| D8 | Warning #42 — branch ruleset | User will update the GitHub ruleset directly (manual step) |

## ADRs offered (Phase 6, on user request)

| ADR | Decision | Rationale |
|-----|----------|-----------|
| ADR 0057 | Conversas turn count in ChatBudget Durable Object | Hard to reverse, surprising without context, real trade-off (client cookie vs server-authoritative) |
| ADR 0058 | Hydration failure blocks all screens and writes | Hard to reverse, surprising, real trade-off (UX disruption vs data integrity) |

---

## Step 4c — T-shirt size assessment

| Criterion | Yes/No | Justification |
|-----------|--------|---------------|
| 1. Very complex | **Yes** | 46 findings across 30+ files, many interacting components (progress store, chat gate, push cron, CSP parser, deploy scripts) |
| 2. Spans multiple areas | **Yes** | CI/CD, security, content/linguistics, state management, push infra, UX/accessibility, performance — 7 distinct ownership areas |
| 3. Deep refactoring | **Yes** | Progress-store hydration pattern, chat-gate architecture (cookie → DO), push-cron concurrency model, CSP report parser rewrite |
| 4. Exceeds context window | **Yes** | 46 findings, 30+ files to read and modify, plus tests — no single agent run can hold it all |

**Verdict: XL** → ONE EPIC + tracer-bullet sub-tickets.

---

## EPIC: Address all 46 critical and warning findings from code review c6edce9

### Sub-ticket breakdown (tracer bullets, dependency-ordered)

Each ticket delivers a thin, end-to-end working slice. Tickets are ordered by risk reduction — deploy safety and data integrity first, then security, then content correctness, then UX polish.

---

### Ticket 1 — Deploy safety: fix redeploy barrier, D1 provisioning, and workflow (Walking skeleton)

**Findings**: Critical #1, Warnings #39, #40, #41, #42
**Files**: `scripts/resolve-redeploy.sh`, `scripts/cloudflare-config.test.mjs`, `scripts/push-d1-provision.mjs`, `.github/workflows/deploy.yml`, `package.json`, `docs/cloudflare-workers.md`

**Changes**:
- **Critical #1**: Invert compare polarity in `resolve-redeploy.sh:52-56` — compare `${PRODUCTION_RENAME_SHA}...${sha}` instead of `${sha}...${PRODUCTION_RENAME_SHA}`. Refuse `behind`/`diverged`, allow `identical`/`ahead`. Update test stubs at `scripts/cloudflare-config.test.mjs:1692-1728` and the Worker guide.
- **Warning #39**: Make `push-d1-provision.mjs` `provision()` fail closed for production — never create a replacement `bica-push-production` database. Match the Preview path's refuse-on-missing behavior.
- **Warning #40**: In `deploy.yml`: refuse empty Preview secrets (fail if any secret value is empty), assert Preview topology (not just Worker names), fail the `Record live version` step when the live id cannot be read (remove `|| true`). Align `docs/cloudflare-workers.md` with the actual workflow behavior (JSONL `preview_urls`, `--preview` refuses to create staging DB, `bun audit` is blocking).
- **Warning #41**: Remove `deploy:staging` and `deploy:staging:preview` from `package.json`.
- **Warning #42**: Document as a manual step for the repo admin (user confirmed they will handle this): require a pull request and up-to-date `CI` check on `main`.

**Acceptance criteria**:
- [ ] A current artifact (descendant of `PRODUCTION_RENAME_SHA`) passes the redeploy barrier
- [ ] A pre-rename artifact is refused without `BICA_CONFIG_MIGRATION`
- [ ] Production D1 provision fails if `bica-push-production` does not exist
- [ ] Empty Preview secrets cause the deploy to fail
- [ ] `deploy:staging` scripts are removed from `package.json`
- [ ] `docs/cloudflare-workers.md` matches the actual workflow behavior
- [ ] `bun run test` passes (including updated `cloudflare-config.test.mjs`)

**Depends on**: nothing (walking skeleton)

---

### Ticket 2 — Progress data integrity: hydration failure, SSR mismatch, schema validation

**Findings**: Critical #2, Warnings #21, #46
**Files**: `src/lib/progress-store.ts`, `src/lib/transfer-merge.ts`, `src/routes/index.tsx`, `src/routes/path.tsx`, `src/routes/practice.tsx`, `src/routes/review.tsx`, `src/routes/me.tsx`, `src/components/app-shell.tsx`

**Changes**:
- **Critical #2** (Decision D2 — Block + recover): Extend the `HYDRATION_FAILED` recovery screen (currently only on You/`me.tsx`) to ALL screens — Today, Path, Practice, Palavras. Refuse all progress writes (`setLastActive`, `completeLesson`, `gradeVocab`, `saveToPalabras`, `saveChatWord`, `touchStudy`) while `hydrationFailed` is set. Keep the raw localStorage blob intact until a reload succeeds.
- **Warning #21**: Fix SSR hydration mismatch — render the server snapshot until after mount, using the existing `useStoreReady` pattern from `transfer-merge.ts`. Apply to Today, Path, and Practice which currently flash zeros.
- **Warning #46**: Run the restored snapshot through the same zod schema used by Send progress transfer. On schema violation, set `hydrationFailed` and fall back without writing until the learner confirms.

**Acceptance criteria**:
- [ ] When `hydrationFailed` is set, all screens show the recovery copy (not just You)
- [ ] No progress write succeeds while `hydrationFailed` is set
- [ ] The raw localStorage blob is preserved until a successful reload
- [ ] Returning learner's first client render matches SSR HTML (no zero-flash)
- [ ] A parseable but schema-invalid blob triggers `hydrationFailed`, not a crash
- [ ] `bun run test` and `bun run typecheck` pass

**Depends on**: nothing (independent of Ticket 1)

---

### Ticket 3 — Request security: CSP reporting, body caps, content-type enforcement

**Findings**: Critical #3, Warnings #11, #15, #20
**Files**: `src/lib/csp-report.mjs`, `src/lib/security-headers.mjs`, `scripts/csp-report.test.mjs`, `server/middleware/server-fn-errors.ts`, `src/lib/tts-api.ts`, `src/lib/chat-core.ts`

**Changes**:
- **Critical #3**: Map Reporting API field names (`documentURL`, `blockedURL`, `effectiveDirective`, `sourceFile`, `statusCode`, `lineNumber`, `columnNumber`) onto the sanitized fields in `csp-report.mjs` `FIELD_ALIASES` and `STRING_LIMITS`. Log each `csp-violation` in a batched `application/reports+json` body (not just the first). Add a Chrome-shaped test fixture.
- **Warning #11**: Cap every POST `/_serverFn/*` body at 64 KiB before `next()`, regardless of content-type. Or reject non-JSON POSTs with 415.
- **Warning #15**: Require `content-type: application/json` on `/api/tts` (matching the push reader's behavior). Reject other types with 415.
- **Warning #20**: In `chat-core.ts`: log one structured failure line (no learner text) on Conversas failures instead of returning silent HTTP 200. Cap upstream Mistral response body size. Cancel unread error bodies. Catch and map limiter failures to the closed refusal that Online voice already uses.

**Acceptance criteria**:
- [ ] A Chrome-shaped CSP report (`documentURL`, `blockedURL`, etc.) is parsed and logged with all fields
- [ ] A batched `application/reports+json` body logs each `csp-violation` up to the rate cap
- [ ] A POST `/_serverFn/*` with `text/plain` and a 100 KiB body is rejected (413 or 415)
- [ ] A POST `/api/tts` with `text/plain` is rejected with 415
- [ ] Conversas upstream failures produce a structured log line and a non-200 response
- [ ] `bun run test` passes (including new Chrome-shaped CSP test)

**Depends on**: nothing

---

### Ticket 4 — Rate limiting and abuse prevention: Conversas turns, subscribe caps, TTS burst

**Findings**: Warnings #16, #17, #18
**Files**: `src/lib/chat-gate.ts`, `src/lib/chat-core.ts`, `src/lib/chat-budget.mjs`, `src/lib/push-api.ts`, `src/lib/push-store.ts`, `src/lib/chat-limit.ts`, `wrangler.toml`

**Changes**:
- **Warning #16** (Decision D3 — Server-side in DO): Move the Conversas remaining-turn counter from the client HMAC cookie into the ChatBudget Durable Object. The server tracks turns per session server-authoritatively. Require a Turnstile token unless the server has already accepted a turn in this session. This eliminates replay and parallel-request races. **(Requires ADR 0057)**.
- **Warning #17**: Add a per-IP daily subscribe cap on push subscription creation. Add expiry of unused rows (subscriptions that never received a send). Rate-limit study reports the same way subscribe is limited.
- **Warning #18**: Drive the Online voice 30-per-minute burst from a Cloudflare Rate Limiting binding instead of isolate memory. Add the binding to `wrangler.toml` for both production and preview. (Alternative accepted: document the per-isolate bound next to the limiter.)

**Acceptance criteria**:
- [ ] A replayed Conversas session cookie with a lower turn count is rejected by the server-side counter
- [ ] Parallel requests with the same cookie cannot all pass while n < 10
- [ ] Anonymous push subscribe is capped per IP per day
- [ ] Study reports are rate-limited
- [ ] TTS burst uses the Rate Limiting binding (or is documented as per-isolate)
- [ ] `bun run test` passes

**Depends on**: Ticket 3 (shares `chat-core.ts` and `chat-limit.ts`)

---

### Ticket 5 — Push notification reliability: cron races, timeout, error isolation

**Findings**: Warnings #12, #13, #14, #23
**Files**: `src/lib/push-api.ts`, `src/lib/push-store.ts`, `src/lib/push-cron.ts`, `server/plugins/push-cron.ts`, `src/routes/onboarding.tsx`, `src/lib/reminder.ts`, `wrangler.toml`

**Changes**:
- **Warning #12** (Decision D6): Update `last_sent_date` only when the new day is greater than or equal to the stored day. A delayed yesterday report cannot rewind the stored day.
- **Warning #13** (Decision D6): Abort the in-flight send on cron timeout (use `AbortController`). Claim the D1 row before sending (atomic check-and-set: `UPDATE ... SET last_sent_date = ? WHERE id = ? AND (last_sent_date IS NULL OR last_sent_date < ?)`). This prevents overlapping runs from double-sending.
- **Warning #14** (Decision D6): Add a catch at the plugin level. Isolate per-row errors with try/catch so one bad row does not abort the hour. Either raise `limits.subrequests` in `wrangler.toml` or stop cleanly on a cursor when approaching the ceiling.
- **Warning #23**: On Onboarding Done (step 3), request notification permission and enable the Daily reminder when install and permission allow. If permission is denied, say the time is saved and the nudge stays off until You.

**Acceptance criteria**:
- [ ] A delayed yesterday study report does not rewind `last_sent_date`
- [ ] A cron timeout aborts the in-flight send (no late delivery)
- [ ] Two overlapping cron runs cannot send to the same subscription
- [ ] One bad subscription row does not abort the entire hourly run
- [ ] Onboarding Done enables the Daily reminder (with permission)
- [ ] `bun run test` passes

**Depends on**: nothing

---

### Ticket 6 — Dependency vulnerabilities: undici and wrangler

**Findings**: Warning #19
**Files**: `package.json`, `bun.lock`, `THIRD-PARTY.md`

**Changes**:
- **Warning #19** (Decision D7): Raise the `undici` override in `package.json` from 7.30.1 to 7.30.4. Run `bun install` to refresh `bun.lock`. Upgrade `wrangler` to a release whose bundled undici is at least 7.30.4. Update `THIRD-PARTY.md` to reflect the new versions and close the 13 CVE entries.

**Acceptance criteria**:
- [ ] `package.json` override shows `undici: 7.30.4`
- [ ] `bun.lock` reflects the new undici version
- [ ] Wrangler version bundles undici >= 7.30.4
- [ ] `THIRD-PARTY.md` is updated with the new clearance
- [ ] `bun install --frozen-lockfile` succeeds
- [ ] `bun run build` succeeds

**Depends on**: nothing

---

### Ticket 7 — Critical content errors: Portuguese language correctness (7 findings)

**Findings**: Criticals #4, #5, #6, #7, #8, #9, #10
**Files**: `src/data/a1.ts`, `src/data/social-scenes.ts`, `src/data/scenarios.ts`, `src/data/b1.ts`, `src/data/ciple-listening.ts`, `src/data/verbs.ts`, `src/data/grammar.ts`, `src/data/c2.ts`

**Changes** (all verified against source):
- **Critical #4** (`a1.ts:1117`): `acordo-me` / `Acordo-me cedo.` → `acordo` / `Acordo cedo.` (European Portuguese `acordar` is not reflexive). Keep reflexives for `levanto-me`, `visto-me`, `deito-me`.
- **Critical #5** (`social-scenes.ts:213`, `scenarios.ts:105`): `Alô` → `Está?` or `Estou` for phone openers. Keep `Alô` only inside a Portugal note.
- **Critical #6** (`b1.ts:754`): Lemma `a reclameção / a reclamação` → `a reclamação` only. `reclameção` is not a Portuguese word.
- **Critical #7** (`ciple-listening.ts:290`): `Sim, vêamos…` → `Sim, vejamos…` (present subjunctive of `ver`).
- **Critical #8** (`verbs.ts:140`): Remove `podia me ajudar` from accept list. Accept `podia ajudar-me` and optionally `podia-me ajudar`.
- **Critical #9** (`grammar.ts:1062,1075`): Teach `vós` / `-des` before Quiz q7 (`partirdes`), or replace q7 with a person the drill already shows. Also fix B1 and C2 personal-infinitive drills that omit `vós`.
- **Critical #10** (`c2.ts:199,212`, `grammar.ts:1090-1107`): Teach `far-se-á` / `far-se-ia` (not `fá-se-á` / `fá-se-ia`) consistently across Lesson, dialogue, drill, and Quiz. The C1 `fazer` pattern is `fá-lo-ão`.

**Acceptance criteria**:
- [ ] All 7 critical content errors are corrected in source
- [ ] No Quiz accepts a form the Lesson marks wrong
- [ ] No Quiz tests a form the Lesson never taught
- [ ] `bun run test` passes (content validation tests)

**Depends on**: nothing

---

### Ticket 8 — Warning content errors: register, accept lists, hints, readings

**Findings**: Warnings #24, #25, #26, #27, #28, #29, #30, #35
**Files**: `src/data/a2.ts`, `src/data/service-scenes.ts`, `src/data/social-scenes.ts`, `src/data/scenarios.ts`, `src/data/ciple-listening.ts`, `src/data/grammar.ts`, `src/data/b1.ts`, `src/data/reading.ts`, `src/data/c1.ts`, `src/data/c2.ts`, `src/components/weekly-recap.tsx`

**Changes**:
- **Warning #24**: `o guichê` → `o guiché` (Portugal preference). Add a Portugal note if `guichê` stays visible. Files: `a2.ts:1105,1133,1145`, `service-scenes.ts:68`.
- **Warning #25**: Align scene register with declared register: `Entra` on você Scene, `Já te sentes` on saudade, `Mostra-me` on writing-review Scenes, `preenche` at IMT counter, CIPLE pharmacy `Toma` → `Tome`.
- **Warning #26**: Drop quiz accept-list entries that credit the form the drill just corrected: `vou comprar-o`, `para mim ir`, `dar lhe a ia`, `lembro-me de você` (informal prompt), `salvo se haja`.
- **Warning #27**: B1 reflexive paradigm `dás-se` → `dás-te`. se-tivesse drill `potesse` → `pudesse`.
- **Warning #28**: Clitic example `Dou-lho o livro` → `Dou-lho` or `Dou-lhe o livro`. Remove `em que` from the subjunctive conjunction list.
- **Warning #29**: Respell pronunciation hints in European Portuguese (fix Brazilian `de`, dropped sounds). Fill 8 empty `hint` fields. Fix `a SNS 24` → `o SNS 24`, remove Spanish `vente` hint and English example.
- **Warning #30**: Fix reading model errors: `novedade` → `novidade`, `Conteia` → `Contém` (or similar), Spanish `acontecimientos`, `tu` task using `convide-o`. Fix `desde de manhã` → `desde manhã`, `amanha` → `amanhã`. Match lemma `em abstração` to example `Em abstrato`.
- **Warning #35**: `Palabras reviews` → `Palavras reviews` in `weekly-recap.tsx:49`.

**Acceptance criteria**:
- [ ] All warning-level content errors are corrected
- [ ] Scene registers match their declared register
- [ ] Quiz accept lists only credit taught forms
- [ ] All pronunciation hints are non-empty and use European Portuguese
- [ ] `bun run test` passes

**Depends on**: Ticket 7 (same files, content domain)

---

### Ticket 9 — UX and accessibility: focus, live regions, speech, touch targets, state persistence

**Findings**: Warnings #31, #32, #33, #34, #36, #37
**Files**: `src/routes/placement.tsx`, `src/components/offline-status.tsx`, `src/routes/speak/$id.tsx`, `src/components/level-complete.tsx`, `src/components/mic-button.tsx`, `src/components/use-speak-playback.ts`, `src/components/lesson-player.tsx`, `src/routes/review.tsx`, `src/routes/index.tsx`, `src/routes/onboarding.tsx`, `src/routes/me_.send.tsx`, `src/routes/me_.receive.tsx`, `src/routes/read/$id.tsx`, `src/components/ui/button.tsx`

**Changes**:
- **Warning #31**: Freeze the Placement check band's reading/listening mode until that band finishes. Keep scores until the learner accepts or leaves (persist across remount).
- **Warning #32**: Split the polite live region so the Offline banner does not hide Speak/Conversas status. Announce Conversas send errors. Trap focus in the Nível concluído overlay. Stop speech recognition on unmount and before send. Announce a blocked microphone (`NotAllowedError`).
- **Warning #33**: Stop Speak/Palavras audio playback in the hook cleanup when Lesson, Quiz, or review unmounts. Match the existing Rádio/CIPLE pattern.
- **Warning #34**: Set `lastActive` when a Palavras session starts. Clear it when the session ends (not just on `completeLesson`).
- **Warning #36**: Persist in-progress state across refresh for: Onboarding step, Placement scores, Lesson step, Send progress pairing, Receive progress parts, Uma página writing draft. Lift the Conversas composer above the phone keyboard (visual viewport). Add a timeout to Turnstile `token()`.
- **Warning #37**: Use 44px touch targets on mobile controls (currently 36px). Offset the offline line by real bottom chrome (not always tab-bar height). Add safe-area padding to the Conversas Send row.

**Acceptance criteria**:
- [ ] Placement check scores survive a voice-status change remount
- [ ] Offline banner does not suppress Speak/Conversas announcements
- [ ] Nível concluído overlay traps focus
- [ ] Speech recognition stops on unmount and before send
- [ ] Audio stops when leaving a Lesson or Palavras
- [ ] Continue card clears when a Palavras session ends
- [ ] In-progress work survives page refresh
- [ ] Mobile touch targets are at least 44px
- [ ] `bun run test` and `bun run typecheck` pass

**Depends on**: Ticket 2 (shares progress-store and route files)

---

### Ticket 10 — Performance and content depth: bundle splitting, C2 expansion, lesson goals

**Findings**: Warnings #38, #44, #45
**Files**: `src/data/curriculum.ts`, `src/routes/index.tsx`, `src/routes/practice.tsx`, `src/data/c2.ts`, `src/components/lesson-player.tsx`

**Changes**:
- **Warning #38**: Split next-item metadata from Lesson/Rádio/Scene bodies in `curriculum.ts`. Today and Practice should import only metadata, not the full course catalogue. Measure built chunk sizes before and after.
- **Warning #44**: Expand C2 from 3 Lessons to parity with C1. Give C2 Lessons a step past C1. Fix `c2-literaria` reusing the English title of `c1-literaria`. Swap CIPLE A2 `read-postal` (A1 text) for an A2 text. Default C2 Rádio playback to Natural (not Slower). Add a C2 Conversas Scene for the speak Lesson.
- **Warning #45**: Show Lesson `goals` on the intro screen. Add one typed production item from a line already taught to speak Lessons that lack one. Match vocab copy to the Speak button behavior (cards are not tappable; only the Speak button plays).

**Acceptance criteria**:
- [ ] Today and Practice load only metadata, not full lesson bodies
- [ ] Built chunk sizes are measured and reduced
- [ ] C2 has parity with C1 in lesson count and depth
- [ ] Lesson goals are visible on the intro
- [ ] Speak Lessons have a typed production item
- [ ] `bun run test` and `bun run build` pass

**Depends on**: Ticket 7, 8 (content domain)

---

### Ticket 11 — Observability and documentation alignment

**Findings**: Warning #43
**Files**: `wrangler.toml`, `docs/cloudflare-workers.md`, `docs/production-cutover-395.md`, `docs/adr/0011-cookieless-web-analytics.md`

**Changes**:
- **Warning #43**: Set explicit sample rates in `wrangler.toml` `[observability]`. Set `redact_query_string = true`. Update the Daily reminder alert from prose to a recorded alert (or mark as pending with a clear owner). Update `docs/production-cutover-395.md` to reflect the current state. Update ADR 0011 to reflect the enforced CSP (not Report-Only).

**Acceptance criteria**:
- [ ] `wrangler.toml` states explicit observability sample rates
- [ ] `redact_query_string` is set
- [ ] Cutover docs reflect current state
- [ ] ADR 0011 reflects enforced CSP

**Depends on**: Ticket 1 (shares `wrangler.toml` and docs)

---

## Summary of ticket dependencies

```
Ticket 1 (Deploy safety)          ──┬──> Ticket 11 (Observability/docs)
                                    │
Ticket 2 (Progress integrity)     ──┼──> Ticket 9 (UX/accessibility)
                                    │
Ticket 3 (Request security)       ──┼──> Ticket 4 (Rate limiting)
                                    │
Ticket 5 (Push reliability)       ──┤
                                    │
Ticket 6 (Dependencies)           ──┤
                                    │
Ticket 7 (Critical content)       ──┼──> Ticket 8 (Warning content) ──> Ticket 10 (Performance/depth)
                                    │
Ticket 11 (Observability)         ──┘
```

Tickets 1–7 are fully independent and can be parallelized. Tickets 8–11 depend on earlier tickets in their domain.

---

## What was skipped or not checked

- **Domain-expert sub-agent dispatch**: The `domain-expert` wrapper skill requires an external `ask-the-expert` service that is not available in this session. Domain reference material (security, CI/CD, web-frontend, UI/UX) was fetched directly from the source repo and applied. The repo's own `AGENTS.md` experts (lexicography-linguistics, language-tutoring) were read and their guidance is reflected in the content tickets.
- **UI/UX expert review (Step 4b)**: The `ui-ux-expert` sub-agent is not dispatchable in this session. UI/UX domain reference material was fetched and applied directly.
- **Live Staging/Production traffic**: Not re-verified. The review author also did not check this.
- **Browser pass**: Not performed. The review author also did not do this.
- **NVD query for every package**: Only undici CVEs were verified. Other packages retain their existing `none found` cells.
- **Suggestions (non-warning items)**: The review's Suggestions section is out of scope per the user's request (Critical + Warnings only).

## Risks the user must know

1. **Ticket 4 (Conversas DO turn count)** changes the session architecture. The HMAC cookie approach is replaced by server-side state in ChatBudget DO. This is the most architecturally significant change in the epic. ADR 0057 documents the trade-off.
2. **Ticket 2 (hydration block)** means a learner with a corrupted localStorage blob will be locked out of all learning screens until they reload or clear storage. This is intentional (data integrity over convenience) but is a visible UX change. ADR 0058 documents this.
3. **Ticket 6 (wrangler upgrade)** may introduce breaking changes in the Deploy workflow. The wrangler version pin in `bun.lock` must be tested against the full deploy pipeline.
4. **Ticket 1 (redeploy polarity fix)** changes CI behavior. The existing test stubs expect the inverted statuses and must be updated simultaneously or CI will fail.
5. **Ruleset change (Warning #42)** requires GitHub admin access and is a manual step outside the codebase.

---

## Next steps

This plan is **XL** size. On your signal to continue:
- **Phase 5**: Create ONE EPIC GitHub Issue + 11 tracer-bullet sub-tickets in `appelgriebsch/bica`.
- **Phase 6**: Write ADR 0057 (Conversas DO turn count) and ADR 0058 (hydration block) in `docs/adr/`, commit on the epic branch, and open a draft PR.

After Phases 5/6 the process stops — implementation is handed to another persona working from the Issues.
