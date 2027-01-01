# Production cutover #395: `bica-production` → `bica`

Ref: #395, ADR 0055, EPIC #392. Blue-green migration of the production Worker
to `bica`. The hostname `bica.appelgriebsch.org` does not change, so browser
progress, Push subscriptions, Turnstile, and analytics keep their origin.

**Window:** just after 00:00 UTC. `ChatBudget` counters reset at 00:00 UTC, so
the fresh Durable Object namespace on `bica` starts clean and no cross-Worker
transfer is needed.

**Approval rule:** explicit approval immediately before every production
config change, domain reassignment, and cron change. Secret values are never
printed, logged, or written into this document — names only.

## Prerequisites

- [x] PR #399 (ADRs 0054/0055, #393 canary, #394 explicit names + redeploy
  barrier) merged to `main` (2026-12-29T21:21:36Z).
- [x] Rename SHA recorded below: the `main` commit that introduced the explicit
  Worker names (the PR #399 merge). It becomes `PRODUCTION_RENAME_SHA` in
  `scripts/resolve-redeploy.sh`.
  - Rename SHA: `d501b8d44009228fdb4247495816e0d36859f238`
- [x] Known-good artifact identified: the `bica-worker-<sha>` artifact of the
  first green Deploy build on `main` after the merge.
  - Artifact SHA: `d501b8d44009228fdb4247495816e0d36859f238` — Deploy run id: `52617010790`
- [x] Timing deviation approved by the repository owner: the cutover starts
  on 2026-12-29 evening UTC instead of just after 00:00 UTC. The fresh
  `ChatBudget` namespace starts at zero counters either way; the daily budget
  simply refreshes at cutover time instead of midnight.
- [x] Operator machine has the production token (Account Workers Scripts Edit,
  Zone Read on `appelgriebsch.org`, Account D1 Edit) and the production
  `wrangler` from the lockfile.
- [x] Expected failure noted: the first post-merge Deploy run's production job
  targets `bica` while `bica.appelgriebsch.org` is still attached to
  `bica-production`; the domain attach conflicts. The build artifact is
  unaffected. Do not retry that run. (Actual: the waiting production
  deployment of run 52617010790 was **rejected** unapproved, 2026-12-29.)

## Phase 1 — Prepare `bica` (no domain, no cron, no workers.dev)

- [x] Approval obtained (2026-12-29 ~21:51 UTC).
- [x] Download the known-good artifact, inject the production D1 id with
  `node scripts/push-d1-provision.mjs --env production`, and strip `routes`
  and `[env.production.triggers]` from a **local copy** of `wrangler.toml`
  (the committed config is unchanged). Deploy that copy:
  `wrangler deploy --env production --config <local-copy>`.
  - Result: `bica` exists with the known-good code, **no** custom domain,
    **no** cron, `workers_dev = false`. The top-level `[[migrations]]`
    (`v1-chat-budget`) creates the fresh `ChatBudget` namespace.
  - Done 2026-12-29: artifact digest verified
    (`b9de79f9fd683336ab375fc9ec8e87ecf333da10631d7bbf4549d12c0e660a66`),
    deployed version id `8e8bad0b-f8ba-46ef-a53a-2b43af410647`.
- [x] Bindings verified on `bica`: D1 `bica-push-production` (`DB`), rate-limit
  namespace `1302` (`CHAT_RATE`), `CF_VERSION_METADATA`, `ASSETS`,
  `CHAT_BUDGET` (fresh namespace). (Confirmed by the owner, 2026-12-29.)
- [x] Secrets set on `bica` with the same values as `bica-production` (names
  only, values never printed): `MISTRAL_API_KEY`, `TURNSTILE_SECRET_KEY`,
  `CHAT_SESSION_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`.
- [x] Secret **names** verified (`wrangler secret list --env production` or the
  dashboard); no values appear in logs, tickets, or this document. (Exactly
  the five names above reported, 2026-12-29.)

## Phase 2 — Disable the old cron

- [x] Approval obtained (owner executed the step, 2026-12-29 ~21:55 UTC).
- [x] Cron trigger removed from `bica-production` (dashboard, ~2026-12-29
  21:55 UTC). `bica` confirmed to have **no custom domain** (owner, 2026-12-29).
- [x] `bica` confirmed to have **no cron triggers** (owner dashboard check,
  2026-12-29 ~21:58 UTC).
- [x] Propagation observed: no further hourly `push_cron_complete` logs on
  `bica-production`. The owner confirmed on 2026-12-30 that all HTTP and cron
  traffic had moved to `bica`, as recorded in Phase 4 and the execution log.

## Phase 3 — Reassign the domain

- [x] Approval obtained (owner, 2026-12-29 ~22:00 UTC).
- [x] `bica.appelgriebsch.org` reassigned to `bica` with
  `override_existing_origin: true` (owner, ~2026-12-29 22:00 UTC).
- [x] Health checks on `https://bica.appelgriebsch.org` (unchanged hostname),
  run from the agent sandbox against the live hostname (2026-12-29 22:01–22:02
  UTC) — all passed:
  - [x] `bash scripts/smoke-health.sh https://bica.appelgriebsch.org production d501b8d44009228fdb4247495816e0d36859f238`
    passed on the first attempt:
    `{"ok":true,"stage":"production","sha":"d501b8d44009228fdb4247495816e0d36859f238","version":"ad28c580-53f7-4eb6-a841-18ee1f265400"}`.
    Pre-cutover baseline (2026-12-29 21:58 UTC) was sha `8c0f7ca…` on
    `bica-production`; the hostname now serves `bica`.
  - [x] `GET /` returns 200; assets load with correct MIME types
    (`text/javascript`, `text/css`); security headers present (CSP enforced
    with nonce, HSTS, `X-Content-Type-Options`, `X-Frame-Options: DENY`,
    `Referrer-Policy`, `Permissions-Policy`).
  - [x] `node scripts/chat-smoke.mjs probe https://bica.appelgriebsch.org`
    answered 403 `challenge_required`; `review-probe` same — proves
    `TURNSTILE_SECRET_KEY` and `CHAT_SESSION_SECRET` landed on `bica`.
  - [x] `GET /api/push/config` returned the production VAPID public key
    (`BJC2Zh_CvLsa6OpQ7EAapjB8BPSCXd3nxNH97KmjfpjcMBsaMGnUtDWgGmewWE-NasZW91qNftZHM1dS8T7cWLU`).
- [x] Rollback not needed: no check failed.

## Phase 4 — Enable the new cron

- [x] Approval obtained. Only now, after the old cron is confirmed disabled.
- [x] Cron `0 * * * *` enabled on `bica` (owner, ~2026-12-29 22:10 UTC, at the
  end of the old cron's propagation window).
- [x] The next hourly run observed: exactly one sender — one
  `push_cron_complete` log on `bica`, none on `bica-production`. Owner
  confirmed on 2026-12-30 that all traffic (HTTP and cron) is on `bica` and
  nothing remains on `bica-production`.

## Phase 5 — Monitoring and repository changes

- [ ] Monitoring and alert targets moved to `bica` (log alert: three
  consecutive hourly runs with `failed > 0`). Owner: Andreas (repository owner);
  no alert is recorded as configured until dashboard evidence exists.
- [x] `PRODUCTION_RENAME_SHA` recorded in `scripts/resolve-redeploy.sh`
  (replaces the zero placeholder; activates the T2 artifact barrier):
  `d501b8d44009228fdb4247495816e0d36859f238` (2026-12-29, PR #404).
- [x] Rename-barrier test in `scripts/cloudflare-config.test.mjs` updated for
  the recorded SHA (red-green: failed on the placeholder, passes now; the
  zero-SHA skip path is still covered by a variant).
- [x] `docs/cloudflare-workers.md` rename-barrier note updated.

## Phase 6 — Soak

- [x] Soak started at the cutover (2026-12-29 ~22:00 UTC); runs until
  ~2027-01-05 22:00 UTC. `bica-production` remains disabled with settings and
  history intact. Deletion needs separate explicit approval after the soak.
- [x] Post-merge deploy verified: PR #404 merged (2026-12-29 22:19 UTC,
  `853c05b`); Deploy run 52626605024 succeeded (22:22 UTC); live
  `/api/health` serves `sha 853c05b…` on `bica` (verified 2026-12-30).
- [ ] During the soak, rollback = move the domain and cron back to
  `bica-production`. After the soak, pre-rename artifacts need a reviewed
  config migration (`config_migration_sha` workflow input) or a roll-forward
  release.

Status reviewed 2027-01-01: the soak remains in progress until 2027-01-05
22:00 UTC. The Daily reminder alert remains pending with Andreas; no dashboard
change is claimed here.

## Rollback path

1. Reassign `bica.appelgriebsch.org` back to `bica-production`
   (`override_existing_origin: true`).
2. Re-enable the cron on `bica-production`; disable it on `bica`.
3. Verify `bash scripts/smoke-health.sh https://bica.appelgriebsch.org production <old-sha>`.
4. Keep `bica` intact for diagnosis; do not delete anything.

## Execution log

| Step | Time (UTC) | Result | Evidence |
| --- | --- | --- | --- |
| Prerequisites | 2026-12-29 21:21–21:24 | Done | PR #399 merge `d501b8d`; CI success; Deploy run 52617010790 build+staging success; artifact `bica-worker-d501b8d…` |
| Phase 1 | 2026-12-29 ~21:51–21:58 | Done | Production deployment of run 52617010790 rejected; digest `b9de79f9…0a66` verified; `bica` version `8e8bad0b-f8ba-46ef-a53a-2b43af410647`; five secret names + bindings confirmed |
| Phase 2 | 2026-12-29 ~21:55 | Done | Old cron trigger removed ~21:55 UTC; `bica` has no custom domain and no cron triggers; propagation confirmed — owner reports no remaining traffic on `bica-production` (2026-12-30) |
| Phase 3 | 2026-12-29 ~22:00–22:02 | Done | Domain reassigned to `bica` with override; health sha flipped `8c0f7ca…` → `d501b8d…` (version `ad28c580`); GET / 200 + security headers + correct asset MIME; chat + review gates 403; push config returns VAPID key |
| Phase 4 | 2026-12-29 ~22:10 | Done | Cron `0 * * * *` enabled on `bica` ~22:10 UTC; owner confirmed 2026-12-30: exactly one sender, all traffic on `bica`, none on `bica-production` |
| Phase 5 | 2026-12-29 ~22:15–22:22 | Done (repo) | Rename SHA recorded; barrier test updated; `cloudflare-workers.md` updated; merged as PR #404 (`853c05b`); post-merge Deploy run 52626605024 success, live sha `853c05b…`. Monitoring move pending (Andreas) |
| Phase 6 | from 2026-12-29 ~22:00 | Soaking (reviewed 2027-01-01) | Seven-day soak of `bica-production` until ~2027-01-05 22:00 UTC; deletion needs separate approval |
