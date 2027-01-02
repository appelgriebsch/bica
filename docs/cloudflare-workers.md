# Cloudflare Workers (staging Preview and production)

Bica’s staging host is a **Cloudflare Worker Preview**, not Cloudflare Pages.

[hiato](https://github.com/appelgriebsch/hiato) is a static Vite PWA on Pages. Pages has no named non-production environment, so hiato calls that surface `preview` while the binding value is still `HIATO_STAGE=staging`. Bica is a TanStack Start server (Nitro). Pages cannot run it. The staging surface is a dedicated Preview named `staging` under the production Worker — do not rename the `BICA_STAGE` value away from `staging`.

|                      |                                                              |
| -------------------- | ------------------------------------------------------------ |
| Top-level name       | `bica-inert` (inert; no routes, D1, cron, or stage)          |
| Production Worker    | `bica` (explicit `name` in `[env.production]`)               |
| Staging              | Dedicated Preview named `staging` under `bica` (ADR 0054)    |
| Staging URL          | `https://staging-bica.<account-subdomain>.workers.dev`       |
| Stage binding        | `BICA_STAGE=staging` (Preview), `BICA_STAGE=production`      |

Account id comes from `wrangler login` or `CLOUDFLARE_ACCOUNT_ID`. It is not committed. The workers.dev name embeds this account's subdomain. Moving to a different Cloudflare account means changing `PUBLIC_HOSTNAME` and `TURNSTILE_HOSTNAMES` together (same host in `[env.*.vars]`).

Since #398 the old persistent `bica-staging` Worker is retired. Staging exists only as the dedicated Preview named `staging` under `bica`, at `https://staging-bica.appelgriebsch.workers.dev`. It has no cron triggers and no custom routes. See [Dedicated staging Preview](#dedicated-staging-preview-396-adr-0054).

## Health

`GET /api/health`

- `BICA_STAGE=staging` → `200` `{ "ok": true, "stage": "staging", "sha": "<full sha>" }` and `cache-control: no-store`
- `BICA_STAGE=production` → `200` `{ "ok": true, "stage": "production", "sha": "<full sha>" }` (#8)
- missing, blank, or any other value → `503` `{ "ok": false }` (no sha)

The handler touches no secrets.

## Secrets and what works without them

Set Worker secrets with `wrangler secret put <NAME> --env production` (never in `wrangler.toml`). The staging Preview receives its secrets through the git-ignored secrets file at deploy time (see [Dedicated staging Preview](#dedicated-staging-preview-396-adr-0054)). The server reads them from `process.env`: `nodejs_compat` with this compatibility date populates it from vars and secrets. There is no sign-in ([ADR 0002 addendum](adr/0002-d1-database.md)): progress stays in the browser. ADR 0047 allows one anonymous D1 table for push subscriptions only.

| Name                                            | Where                                | Needed for                                                                                                               |
| ----------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `MISTRAL_API_KEY`                               | Worker secret                        | Conversas and the opt-in Online voice on the Mistral global endpoint by default (ADR 0006 and ADR 0053; `MISTRAL_API_BASE` can pin the EU endpoint). Without it chat and `/api/tts` fail closed. Verify the key has audio API scope before enabling cloud TTS. |
| `MISTRAL_MODEL`                                 | Optional plain var                   | Conversas chat model. Default `mistral-5-nano` (ADR 0006 addendum and ADR 0053). |
| `MISTRAL_API_BASE`                              | Optional plain var                   | Conversas and TTS endpoint base. Default `https://api.mistral.ai/v1` (global). Set `https://api.eu.mistral.ai/v1` for EU-only processing (same key, +10%). Must be an HTTPS `mistral.ai`/`*.mistral.ai` host — any other value fails closed and the key is never sent there. |
| `TTS_DAILY_GLOBAL`                              | Optional plain var                   | Online voice global daily cap. Default 10000 requests; the documented maximum cost is $65/day. |
| `TTS_DAILY_PER_IP`                              | Optional plain var                   | Online voice per-IP daily cap. Default 200 requests; the documented maximum cost is $1.30/day/IP. |
| `TURNSTILE_SECRET_KEY`                          | Worker secret                        | Conversas (#35): `siteverify` for the Turnstile token. Without it chat fails closed ("unavailable"). |
| `CHAT_SESSION_SECRET`                           | Worker secret                        | Conversas (#35): HMAC key of the `bica_chat` session cookie. Must be at least 32 bytes; generate it with `openssl rand -base64 32`. Missing or shorter → chat is unavailable (fails closed). |
| `VAPID_PUBLIC_KEY`                              | Worker secret | Web Push (#311): public VAPID key returned by `GET /api/push/config`. Generate a pair with `bunx web-push generate-vapid-keys --json`; never commit it. |
| `VAPID_PRIVATE_KEY`                             | Worker secret | Web Push (#311): private VAPID key used only by the cron sender. Missing either key makes push unavailable. |
| `VAPID_SUBJECT`                                 | Optional plain var | Web Push (#311): VAPID subject. Default `https://bica.appelgriebsch.org`; the dedicated Preview sets `https://staging-bica.appelgriebsch.workers.dev`. |
| `TURNSTILE_SITE_KEY`                            | Committed, public (`src/lib/turnstile-keys.mjs`) | Conversas (#35): the staging widget key `0x4AAAAAAFWlhnYXXvgEtMvS`, baked into the client by `build:cf`. Dev and other builds use Cloudflare's test site key. Nothing to set. |
| `TURNSTILE_HOSTNAMES`                           | Plain var, `[env.production.vars]` and `[env.production.previews.vars]` (committed) | Conversas (#35): comma-separated hostnames siteverify may report. Staging Preview: `staging-bica.appelgriebsch.workers.dev`. Production: `bica.appelgriebsch.org`. Never localhost. Empty → every token fails. |
| `PUBLIC_HOSTNAME`                               | Plain var, `[env.production.vars]` and `[env.production.previews.vars]` | og:image host only (#51; the PWA manifest is the static `public/manifest.webmanifest`, pinned id `/`). Staging Preview: `staging-bica.appelgriebsch.workers.dev`. Production: `bica.appelgriebsch.org`. Unset at the top level, so local preview falls back to the request host. |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub environment secrets (`staging` and `production`, #50), never repository secrets | Required. `wrangler deploy` in the Deploy workflow. Token scopes: below. |

`BICA_STAGE` and `PUBLIC_HOSTNAME` are plain vars in `[env.*.vars]`, read at runtime (Worker binding, then `process.env`). The build does not take a public host, so one `build:cf` artifact serves both stages. `BICA_BUILD_SHA`, when set, is stamped into that artifact (`__BICA_BUILD_SHA_FULL__`); otherwise the build uses git HEAD, then `GITHUB_SHA`, then `dev`. `VITE_STUN_URLS`, if set, is still build-time. There is no grok.me publish path (#17).

## Conversas protection (#35)

Chat has no identity, so `sendChat` is protected anonymously. Order per turn: key/secret present → server-session gate → per-IP burst → daily caps → atomic session commit → Mistral (global endpoint by default, ADR 0006). Nothing before the upstream call is skipped, and a refused turn never reaches Mistral.

- **Turnstile and server sessions.** A fresh token from the explicitly rendered widget (action `chat`, reset after every request) creates a server-side session. `sendChat` follows Cloudflare's canonical siteverify: an empty or >2048-char token never reaches siteverify; it POSTs form-encoded `secret`, `response` and `remoteip` (CF-Connecting-IP) with a 10 s timeout; a fetch error or non-OK response fails; it requires `success === true`, `action === "chat"` and a `hostname` in `TURNSTILE_HOSTNAMES`. A replayed token (`timeout-or-duplicate`) is refused. A pass sets `bica_chat`, an HttpOnly, Secure, SameSite=Strict cookie signed with `CHAT_SESSION_SECRET`, valid 30 min and bound to the client's IP hash. `CHAT_SESSION` binds the same `ChatBudget` class for authoritative count and Scene state. The server compares the cookie count with that state and atomically increments it only after the burst and daily limits pass. A stale count, a Scene change, parallel use of one cookie, or an unknown legacy cookie requires a fresh token. Expired session state is cleaned at most once per minute. No token and no current server session → **403** `challenge_required`.
- **Per-IP burst.** The Rate Limiting binding `CHAT_RATE` (6 turns per 60 s), keyed by `CF-Connecting-IP` only (IPv6 truncated to /64; `X-Forwarded-For` and `x-real-ip` are never read, missing → `unknown`) → **429** `retry-after: 60`. Without the binding (local / tests) the same limit runs per isolate in memory.
- **Daily caps.** The Durable Object `ChatBudget` (binding `CHAT_BUDGET`, one global instance, SQLite-backed, migration tag `v1-chat-budget`) holds a global counter (`CHAT_DAILY_GLOBAL`, default 2000, the hard cost ceiling) and per-IP counters (`CHAT_DAILY_PER_IP`, default 60). Both reset at 00:00 UTC → **429** with `retry-after` to midnight. The DO serializes every take, so the global cap holds under concurrent requests. Without the binding the same logic runs per isolate in memory. Override the defaults with plain vars in `[env.<name>.vars]` (positive integers).
- The CSP allows exactly one third-party origin for this, `https://challenges.cloudflare.com`, in `script-src`, `frame-src` and `connect-src`.
- Keeps #13's 20 s chat timeout (`CHAT_TIMEOUT_MS`) and input caps (16 messages, 2000 chars each, 8000 total). The call is a single shot to `https://api.mistral.ai/v1/chat/completions` (model `mistral-5-nano`, `max_tokens` 280, `temperature` 0.7, no retry loop); `!res.ok` maps to "busy" and an empty reply to "try a shorter line" — both fail closed.

Local dev and tests use Cloudflare's [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) (site key `1x00000000000000000000AA`; put `TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA`, any `CHAT_SESSION_SECRET` and your own `TURNSTILE_HOSTNAMES` in your shell or the git-ignored `.dev.vars`; never commit real ones). Live chat does not work locally with those test keys: siteverify returns no `action` (and `hostname: "example.com"`), so the strict check answers 403. That is by design — there is no dev bypass. Unit tests mock siteverify.

### Ops checklist per environment

Staging (the dedicated Preview): the widget exists and its site key is committed. The Preview receives the staging secret values through the git-ignored secrets file that the Deploy workflow writes from the `staging` GitHub environment secrets (`TURNSTILE_SECRET_KEY`, `CHAT_SESSION_SECRET`, `MISTRAL_API_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`). Deploys run only through the Deploy workflow; see [Dedicated staging Preview](#dedicated-staging-preview-396-adr-0054) for the environment layout. The widget's domain list must include `staging-bica.appelgriebsch.workers.dev`.

Deploy order (#94, ADR 0006): put `MISTRAL_API_KEY` **before** deploying — with new code and a missing key the no-token probe answers 200 "unavailable" instead of 403, so the chat-gate smoke itself proves the secret landed.

Nothing to do for the Durable Object: the first deploy applies migration `v1-chat-budget`. The Preview gets its own Durable Object namespace automatically.

Production: see [Production (#8)](#production-8) below.

Without any secrets, the staging Preview serves `/api/health`, every app page, the precached offline shell, and on-device text-to-speech (Web Speech runs in the browser). Online voice is unavailable without `MISTRAL_API_KEY` and falls back to the local voice. Lessons, review, streak and the level floor are stored in `localStorage` only. Web Push is unavailable without its VAPID keys and D1 binding, and staging has no cron sender after cutover (#398).

## Cloud text-to-speech (#385, ADR 0053)

Online voice is opt-in on You and defaults to the on-device Web Speech voice. `POST /api/tts` accepts `{ "text": "..." }`, trims it, and allows 1–500 characters. The JSON body is capped at 16 KiB, including chunked bodies. It returns `audio/mpeg` after calling `POST https://api.mistral.ai/v1/audio/speech` with model `voxtral-mini-tts-3-1`, voice `voice_480` (Gabriela), and `response_format: "mp3"`. The upstream deadline is 15 seconds. Missing `MISTRAL_API_KEY` returns 503, invalid input returns 400, and upstream or response-decoding failures return 502. The browser falls back silently to the local voice when offline or when the cloud request fails. Speech recognition remains on-device; no audio is uploaded for STT.

The route uses `CF-Connecting-IP` only, with IPv6 normalized to /64. Its `TTS_RATE` binding limits each IP to 30 requests per 60 seconds across isolates with a `tts:burst:` key prefix, separate from `CHAT_RATE`. Local tests without the binding use the same limit in isolate memory. Daily counters reuse the existing `ChatBudget` Durable Object with the `tts:` prefix; chat uses `chat:`, so the counters and UTC rollover are isolated. `TTS_DAILY_GLOBAL` defaults to 10000 and `TTS_DAILY_PER_IP` to 200. Refusals return 429 with `retry-after` and never reach Mistral. No new Durable Object class or migration is needed; production and Preview have dedicated TTS rate-limit namespaces.

At $13 per million characters and at most 500 characters per request, the accepted cost ceiling is $0.0065/request, **$1.30/day/IP** at 200 requests, and **$65/day** globally at 10,000 requests. The endpoint accepts arbitrary anonymous text; the caps are the mitigation. Both Mistral models are Public Preview. `MISTRAL_MODEL` overrides the chat model, while cloud TTS remains default-off. Verify that `MISTRAL_API_KEY` has audio API scope in the Mistral console before deployment.

## Push database (#311, ADR 0047)

Progress remains device-only. The only server table is `push_subscriptions`, created by `migrations/0005-push-subscriptions.sql`, amended by `migrations/0006-push-time-zone.sql`, and indexed for unused-row expiry by `migrations/0007-push-expiry.sql`. It contains an endpoint hash, the push endpoint and encryption keys, the UTC reminder time, the subscriber's IANA time zone and delivery state. It contains no identity, account, progress or study content.

The root deploy config has no top-level push D1 binding or cron. Local Worker development uses `wrangler.local.toml`, which adds only the local D1 binding and cron. Production and the staging Preview use the markers `${BICA_STAGING_PUSH_D1_ID}` and `${BICA_PRODUCTION_PUSH_D1_ID}`. `scripts/push-d1-provision.mjs` finds the existing `bica-push-staging` or `bica-push-production` database (it never creates one) and writes the real id to the git-ignored deploy config. The Deploy workflow checks the release SHA before provisioning, applies migrations, and deploys that generated config. Real database ids are never committed.

`GET /api/push/config` returns the public VAPID key. `POST /api/push/subscribe` stores or updates a subscription, and `DELETE /api/push/subscribe` removes it by endpoint hash. The reminder UI wires enable, disable and time changes to those routes. `POST /api/push/studied` accepts the endpoint hash and local `studyDate`, then marks that local day. A failed report stays pending on the device and retries on later study activity, app open and visibility changes without blocking local progress. The hourly `cloudflare:scheduled` Nitro hook compares each candidate with its own local day and sends through `web-push`; `public/sw.js` shows the delivered notification. Local `setTimeout` scheduling remains only as the fallback when Web Push is unavailable.

The client keeps the preferred local `HH:MM` and the last synced `Date.getTimezoneOffset()` value. It converts the reminder with the offset at that date and stores the IANA time zone with the subscription. Every app open and visibility change reensures the browser and server subscription, so a 410 cleanup or endpoint rotation does not leave the UI enabled without a server row. A service-worker `pushsubscriptionchange` event also asks open clients to reensure it.

The API requires JSON, an allowed browser push-service HTTPS endpoint without credentials or a custom port, a 65-byte uncompressed P-256 key, a 16-byte auth secret, a valid UTC `HH:MM`, an IANA time zone, and a 64-character lowercase endpoint hash. Allowed hosts are FCM, Mozilla Push, Apple Web Push and Windows Notification Services. The D1 write enforces a 10,000-row account-wide quota while still allowing existing rows to update. Subscribe uses the `CHAT_RATE` binding with a `push:subscribe:` key prefix and the same per-isolate memory fallback as chat. New rows also count against a 20-per-IP daily creation cap in `ChatBudget`; existing-row updates do not consume that cap. Study reports use the `PUSH_RATE` binding at 30 per minute per IP before any database work. Cron deletes unused rows with no delivery or study marker after 30 days before selecting due rows. API failures return generic responses without internal details.

Cron revalidates every stored endpoint, reads at most 100 candidates, sends with concurrency 5 and a 10 s timeout per delivery, deletes a subscription after a 410 response or an invalid endpoint, and continues after other failures. Each run emits one structured `push_cron_complete` log with sent, deleted, failed, skipped, remaining-batch and bounded error-category fields. Failures use `console.error`; successes use `console.info`. Logs never contain endpoints, encryption keys or VAPID secrets.

The root `[observability]` config makes sampling explicit: Logs are enabled with `head_sampling_rate = 1.0`; traces are disabled with `head_sampling_rate = 0.0`. `redact_query_string = true` removes query strings from request URLs in logs and traces.

**Daily reminder alert: pending, owner Andreas (repository owner).** Create the Cloudflare log alert on `bica` for three consecutive hourly runs with `failed > 0`. It is not recorded as configured until dashboard evidence exists.

## Dedicated staging Preview (#396, #397, #398, ADR 0054)

Staging is the dedicated Preview named `staging` under the `bica` production Worker. Since #398 the old persistent `bica-staging` Worker is retired; the Preview is the only staging surface. `[env.production.previews.vars]` sets `BICA_STAGE=staging`, CSP enforcement, the Preview VAPID subject, and `staging-bica.appelgriebsch.workers.dev` as both the public and Turnstile hostname.

The Preview binds only the existing staging resources: D1 database `bica-push-staging`, rate-limit namespaces `1301` (chat), `1304` (TTS) and `1306` (push studies), `CHAT_BUDGET`, `CHAT_SESSION`, and `CF_VERSION_METADATA`. Its Durable Object namespace is isolated from production. The top-level assets and `v1-chat-budget` migration remain in place. The Preview has no production routes and no cron triggers — staging Push delivery does not run. There is no automatic or remotely invoked staging cron route; unit and local scheduled tests are the verification path.

### Provision and deploy

Get explicit approval before the staging deployment and paid Conversas verification. Add `staging-bica.appelgriebsch.workers.dev` to the existing Turnstile widget's hostname list before testing chat.

Set these values as secrets on the `staging` GitHub environment, without printing or committing them:

- `TURNSTILE_SECRET_KEY`
- `CHAT_SESSION_SECRET`
- `MISTRAL_API_KEY`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`

There is no local staging deploy command. The Deploy workflow refuses the Preview upload when any required secret is empty. Preview provisioning requires the existing `bica-push-staging` database and refuses to create a replacement. Production provisioning also refuses to create a replacement `bica-push-production` database. The workflow writes temporary configs with the existing database IDs; it never creates a replacement database.

The workflow applies the additive migrations once through the top-level `PREVIEW_DB` binding in the separate migration config, then runs `wrangler preview --env production --worker-name bica --name staging --json` with a temporary secrets file. Wrangler writes JSON Lines to `WRANGLER_OUTPUT_FILE_PATH`. Smoke checks read `preview_urls[0]` from the entry whose `type` is `preview`; they do not scrape logs. Production is not a deployment target of the Preview command.

`wrangler preview` (open beta) uploads asset files through the module API, which rejects `_headers` without a content type (code 10021). The Deploy workflow strips `.output/public/_headers` before the upload. Static assets on the Preview therefore lack the `_headers` security headers; the Worker middleware still applies them to every dynamic response. Production keeps full `_headers` support through regular `wrangler deploy`.

### Verify the Preview

1. Check `/api/health` for `stage=staging`, the deployed SHA, and the version identity returned by the Preview JSON.
2. Load `/` and its JavaScript and CSS assets. Check the security headers, enforced CSP, and `X-Robots-Tag: noindex` on the Preview URL.
3. Run `node scripts/chat-smoke.mjs probe https://staging-bica.appelgriebsch.workers.dev` and require the anonymous `403 challenge_required` response.
4. Complete one real Conversas turn after the Turnstile hostname and secrets are in place.

To delete the Preview (for example before recreating it):

```sh
wrangler preview delete --env production --worker-name bica --name staging --config wrangler.preview.ci.toml
```

## API token scopes

Create the token from the **Edit Cloudflare Workers** template, scoped to the one account, then make sure it has:

- Account › **Workers Scripts › Edit** (deploy, secrets, the workers.dev subdomain toggle).
- Account › **Account Settings › Read** (wrangler's account lookup). This is probably unnecessary because `CLOUDFLARE_ACCOUNT_ID` is set, so wrangler doesn't need to look the account up. Untested: try dropping it once a real run has succeeded.
- Account › **D1 › Edit** (push database provisioning and migrations, #311).

The workflow passes the token and account id only to steps that call wrangler, never at job level.

Remove what the template adds that bica doesn't use (KV, R2, Pages, and the zone permissions). The staging Preview has no routes, so it needs no zone access. Production's token is separate; see [Prod API token](#prod-api-token).

The repo pins Node 22 (≥ 22.23.4, `.nvmrc`, `engines` `>=22.23.4 <23`). Check a box with `bun run node:check`. The wrangler CLI runs on that Node.

## Deploy

Only GitHub Actions publishes: `.github/workflows/deploy.yml` (workflow name `Deploy`). Local staging deploy scripts are removed so publishing stays behind the CI and environment-approval gates.

`.github/workflows/ci.yml` (job **`CI`**, the required check) runs on every pull request to `main` and every push to `main`, on the Node version in `.nvmrc` (22.23.4, `node scripts/node-check.mjs --exact`) with Bun from `package.json`. It runs `bun install --frozen-lockfile`, `bun audit --prod --audit-level=high`, a blocking full `bun audit --audit-level=high`, typecheck, lint, `bun run test`, `bun run deps:check`, `bun run licenses:check`, `bun run build`, `bun run build:cf`, the built-output tests on the Worker bundle (`BICA_BUILT=1 DEPLOY_TARGET=cloudflare bun run test`), then `bunx wrangler deploy --dry-run --env production --config wrangler.toml` (bundling, bindings and assets; no token). It has no secrets and `contents: read`. Concurrency is one group per PR number, or per commit SHA on main, with cancel-in-progress only for pull_request, so a newer push cancels an older run of the same PR and every main push gets its own CI run (which starts Deploy via `workflow_run`). Staging is a Preview (#397): CI validates it through the config tests in `scripts/staging-preview.test.mjs` and `scripts/cloudflare-config.test.mjs`; `wrangler preview` has no dry-run and CI does not claim one.

`deploy.yml` runs when `CI` completes on `main` (`workflow_run`), and only if that run concluded `success`, was a `push` (not a pull request), and came from `main` of this repository (not a fork). A manual `workflow_dispatch` is accepted only from `main`. `workflow_run` always uses this file from the default branch, so a pull request cannot change the deploy or see its secrets. A failed deploy does not turn the required `CI` check red. There is no `push` or `pull_request` trigger. `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are GitHub **environment** secrets on `staging` and `production` (#50), never repository secrets, and are passed only to steps that call wrangler.

Jobs:

1. **build** (no environment, no secrets, 15 minute timeout). Release mode checks out the CI-tested sha (`workflow_run` head sha, or the dispatched sha). A manual run with no `artifact_run_id` requires the newest `CI` check run of that sha to be `success`. It runs `bun install --frozen-lockfile` and `bun run build:cf` with `BICA_BUILD_SHA`. The build is stage-neutral: the public host is a Worker var at runtime, not a build input. It packs `.output`, `wrangler.toml` and `migrations/` as artifact `bica-worker-<sha>`, kept 30 days, and logs the tarball sha256. Redeploy mode (dispatch input `artifact_run_id`) does not build. It downloads that earlier run's artifact. The run must be Deploy, on `main`, of this repository; exactly one non-expired artifact must be named `bica-worker-<40 hex>`; and that sha must already be on `main`'s history (`compare` status `identical` or `ahead`).
2. **staging** (environment `staging`, concurrency group `deploy-staging`, `cancel-in-progress: false`, 20 minute timeout). Checks out this workflow's own revision, because `scripts/smoke-health.sh`, `scripts/chat-smoke.mjs` and `bun.lock` have to exist even when the artifact's commit is older. Before any Cloudflare call it refuses a release deploy unless the sha is still the tip of `origin/main`, checks again after installing wrangler from the lockfile (`bun install --frozen-lockfile --ignore-scripts` in this checkout; wrangler then runs on the unpacked artifact via `node node_modules/wrangler/bin/wrangler.js`), provisions the push D1 through the Preview path (`push-d1-provision.mjs --preview`) and applies its migration through the `PREVIEW_DB` binding when the artifact contains the push config. It refuses to continue when any required `staging` environment secret is empty (`TURNSTILE_SECRET_KEY`, `CHAT_SESSION_SECRET`, `MISTRAL_API_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`), writes a temporary secrets file, strips `.output/public/_headers` (the Preview module API rejects it), then uploads with `wrangler preview --env production --worker-name bica --name staging --json`. The Preview URL comes from the JSON Lines output (`jq -r 'select(.type == "preview") | .preview_urls[0]'`), not log scraping. A rollback redeploy skips the tip check and older artifacts keep their original config. It downloads the same artifact, checks the sha256 against the build job's digest and the `.sha256` file, smokes `/api/health` (`stage`, `sha`, and a bound `CF_VERSION_METADATA` value that is not `dev`) and the security headers (HEAD and GET on `/` and `/me`, including the CSP's Turnstile `frame-src` and `X-Robots-Tag: noindex`). On a release deploy it then POSTs the no-token chat turn from `scripts/chat-smoke.mjs` to `/_serverFn/<id>` with `Origin` set to the Preview URL and expects HTTP 403 and `challenge_required` (a 404 means the server-function id is unknown). A redeploy skips that check: the rolled-back artifact may predate the id or the 404 mapping. Manual check against the Preview: `node scripts/chat-smoke.mjs probe https://staging-bica.<account>.workers.dev`. The step summary says whether to approve.
3. **production** (environment `production`, concurrency group `deploy-production`, `cancel-in-progress: false`, 20 minute timeout) runs only after staging succeeds and a required reviewer approves. It repeats the tip check after approval and again before any release provisioning or deploy. It downloads the same artifact, checks the same digest and SHA, requires the existing production push D1 and applies its migration when present, records the live production version with the generated config, then deploys `--env production`. Provisioning fails if `bica-push-production` is missing, and the live-version step fails if no version id can be read. It then smokes `/api/health` and `/`. The step summary says what was published, or how to roll back.

Every job logs `artifact sha256: <digest>`. A running deploy is never cancelled. GitHub keeps one running and one pending job per concurrency group, though, so a third queued deploy replaces the pending one. For release runs that's harmless (the dropped run would fail the tip check anyway), but a pending rollback redeploy can be dropped silently: check that it ran, and dispatch it again if not.

### Branch ruleset on `main` (repo admin, not in the repo)

Settings → Rules → Rulesets → New branch ruleset: target the default branch, enforcement Active. Require a pull request (0 approvals), and require the status check **`CI`** (GitHub Actions) with "require branches to be up to date". Block force pushes, restrict deletions, and leave the bypass list empty (adding "Repository admin" is the optional escape hatch).

`bun run build` / `build:cf` is Nitro preset `cloudflare-module` (module syntax, `nodejs_compat`) plus precache and the Worker entry. Dev stays on `0.0.0.0:8080` with Nitro off. There is no Vercel build (#17).

There is no `deploy` script. Top-level `wrangler deploy` (no `--env`) is not wired. The top-level Wrangler config names the inert Worker `bica-inert` (#394, ADR 0055), sets `workers_dev = false`, has no routes, push D1 or cron, and does not set `BICA_STAGE` or `PUBLIC_HOSTNAME`, so an accidental publish targets neither active Worker and health fails closed.

Nitro may write `.output/server/wrangler.json` and warn that `main` / `assets` in that generated file are overridden. Deploy with `--config wrangler.toml` so the root file is the config that ships. Do not let a generated file replace the root config. Local dev of the built worker is `wrangler dev -c wrangler.local.toml` from the repo root; that local-only file adds the local D1 binding and cron.

`build:cf` runs `scripts/precache.mjs` on `.output/public` (so `sw.js` gets the build's `VERSION`, the full `PRECACHE` list and `/_shell`), then writes `.output/server/staging-entry.mjs`, which re-exports only the default Worker handler from `.output/server/index.mjs` plus the `ChatBudget` Durable Object class (#35, from a copy of `src/lib/chat-budget.mjs` as `chat-budget-do.mjs`). The Nitro bundle also has named exports; Workers would treat those as handlers and refuse to start. Wrangler `main` points at that generated entry. All of these paths come from the `cloudflare-module` entry in `scripts/build-output.mjs`.

`public/_headers` serves `/_shell` as `text/html` and both `/_shell` and `/sw.js` with `cache-control: no-cache`; Nitro appends the immutable `/assets/*` rule. `wrangler.toml` sets `html_handling = "none"` and `not_found_handling = "none"`, so files are served at their exact paths and unknown paths reach the Worker.

`DEPLOY_TARGET=cloudflare node scripts/offline-smoke.mjs` runs the offline smoke on the Cloudflare output (served by Node, not workerd).

## Security headers (#28)

- Every Worker response gets HSTS (no `preload` yet), `X-Frame-Options: DENY`, `Referrer-Policy`, `nosniff`, `Permissions-Policy` and `COOP: same-origin` (no sign-in popup since #33; `server/middleware/00-security-headers.ts`). Static assets get the same set from `public/_headers` (`/*`).
- HTML gets a per-request nonce CSP, set by the router (`src/lib/csp-nonce.ts`, policy in `src/lib/security-headers.mjs`). Production and the staging Preview both set `CSP_ENFORCE=1` in their `[env.*.vars]`, so both send `Content-Security-Policy`. Reports still go to `/api/csp-report` (logged, not stored).
- `/_shell` is a static file, so it has the static headers but no CSP (a nonce can't be baked into it).

## Production (#8)

[ADR 0003](adr/0003-production-workers.md), [ADR 0055](adr/0055-production-worker-bica.md). `[env.production]` in `wrangler.toml`: explicit `name = "bica"` (#394; was implicit `bica-production`), `workers_dev = true` (required for Preview URL assignment, #396), custom domain `bica.appelgriebsch.org`, `BICA_STAGE=production`, `PUBLIC_HOSTNAME=bica.appelgriebsch.org`, `TURNSTILE_HOSTNAMES=bica.appelgriebsch.org`, plus

```toml
[[env.production.ratelimits]]
name = "CHAT_RATE"
namespace_id = "1302"
simple = { limit = 6, period = 60 }

[[env.production.ratelimits]]
name = "TTS_RATE"
namespace_id = "1303"
simple = { limit = 30, period = 60 }

[[env.production.ratelimits]]
name = "PUSH_RATE"
namespace_id = "1305"
simple = { limit = 30, period = 60 }

[[env.production.durable_objects.bindings]]
name = "CHAT_BUDGET"
class_name = "ChatBudget"

[[env.production.durable_objects.bindings]]
name = "CHAT_SESSION"
class_name = "ChatBudget"

[[env.production.d1_databases]]
binding = "DB"
database_name = "bica-push-production"
database_id = "${BICA_PRODUCTION_PUSH_D1_ID}"
migrations_dir = "migrations"

[env.production.triggers]
crons = ["0 * * * *"]
```

The top-level `[[migrations]]` (`v1-chat-budget`) apply on the first prod deploy. The push D1 id is injected into the git-ignored deploy config. No sign-in secrets or progress database (#33/#311).

### Deploy

Production is the `production` job of `.github/workflows/deploy.yml` (see [Deploy](#deploy) above). Approval is the `production` environment.

**The workflow's `main` check is not the protection.** A dispatch from another branch runs that branch's copy of the workflow, which can drop the check. What actually guards prod is the `production` environment, and it must have **both**:

1. Deployment branches and tags: **`main` only** (so no other ref can use the environment or its secrets), and
2. **Required reviewers: Andreas**, ideally with "Prevent self-review" enabled.

Without both, anyone with write access could deploy prod from a branch.

### Settings Andreas sets (never in the repo, never logged)

| Name | Where | Notes |
| --- | --- | --- |
| `MISTRAL_API_KEY`                                           | Worker secret                                                            | Mistral console API key (the global endpoint serves it, ADR 0006): `bunx wrangler secret put MISTRAL_API_KEY --env production`                     |
| `TURNSTILE_SECRET_KEY`                                      | Worker secret                                                            | The (shared staging) widget's secret. `bunx wrangler secret put TURNSTILE_SECRET_KEY --env production`                                     |
| `CHAT_SESSION_SECRET`                                       | Worker secret                                                            | ≥ 32 bytes, its own value (not staging's): `openssl rand -base64 32`, then `bunx wrangler secret put CHAT_SESSION_SECRET --env production` |
| Turnstile widget hostnames | Cloudflare dashboard | Add `bica.appelgriebsch.org` to the widget whose site key is committed |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`         | Worker secrets | The production VAPID pair, set with `wrangler secret put <NAME> --env production` before the first push deploy |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub environment secrets (`production`, #50), never repository secrets | Prod-only token, below |
| Deployment branches `main` only + required reviewer Andreas | GitHub `production` environment | Both required (see Deploy) |
| `CHAT_DAILY_GLOBAL`, `CHAT_DAILY_PER_IP`, `TTS_DAILY_GLOBAL`, `TTS_DAILY_PER_IP`, `CSP_ENFORCE` | Optional plain vars | Chat defaults 2000 / 60; TTS defaults 10000 / 200. Both envs set `CSP_ENFORCE=1`; unset it to fall back to Report-Only. |

`wrangler secret put` against a script that doesn't exist yet creates it, so the secrets can be set before the first deploy.

### Prod API token

Per Cloudflare's docs, the minimum is:

- Account › **Workers Scripts › Edit**. Wrangler attaches a custom domain through the account-level Worker domains API, whose only accepted permission is Workers Scripts Write ([Attach Worker Domain](https://developers.cloudflare.com/api/resources/workers/subresources/domains/methods/update/)). Cloudflare then creates the DNS record and issues the certificate itself ([Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)), so the token needs **no DNS Edit and no SSL and Certificates** permission.
- Zone › **Zone › Read**, on `appelgriebsch.org` only. Not listed for the domain API; a cheap read-only safety net for wrangler's zone lookups. Drop it if a real run succeeds without it.
- Account › **D1 › Edit**, for the production push database and its migrations (#311).
- **No** Workers Routes Edit (there are no `/*` routes, only a custom domain), and no Account Settings Read (the account id is set). Permission names: [API token permissions](https://developers.cloudflare.com/fundamentals/api/reference/permissions/).

Harden it: give it an expiry (TTL, e.g. 90 days, and rotate). Client IP filtering doesn't fit GitHub-hosted runners (their IPs change); use it only with a self-hosted runner. The zone must be on this Cloudflare account.

### Cutover

Done in #8 / #40: DNS for `bica.appelgriebsch.org` now points at the Workers custom domain. Progress stayed on the device under the same origin, so localStorage was kept. **If the prod hostname ever changes, users must export on the old origin and import on the new one (#34).** (2026-11-06: #34 was superseded; users send with QR transfer from the old origin on one device and receive on the new origin on another, #36 / ADR 0005.)

### Rollback

A Worker version captures the bundled code, static assets, bindings and compatibility settings ([Versions & deployments](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/)). Storage state (KV, R2, Durable Objects, D1) is not part of a version. A rollback immediately creates a new deployment of the chosen version; connected resources are not changed ([Rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)). A data-shape change can break older code. Only the 100 most recent versions can be targeted. Rollbacks are not allowed across a Durable Object class lifecycle change (`[[migrations]]`) or to a version bound to a deleted R2, KV or queue resource. `wrangler secret put` creates a new version. Progress on devices is unchanged.

(a) On a machine with a production token, list versions and re-activate one:

```
bunx wrangler deployments list --env production
bunx wrangler rollback --env production [version-id] --message "..."
```

`wrangler rollback` re-activates an earlier **version**: that version's code, assets, vars and other bindings and compatibility settings, not only code. Data in Durable Objects is not rolled back. Secrets are versioned too (each `secret put` creates a version), so after a rollback check `bunx wrangler versions view <id> --env production` and re-put a secret if it was rotated since. Blocked to any version from before a DO migration (`v1-chat-budget` or any later tag).

(b) Redeploy a known-good artifact (kept 30 days). Actions → Deploy → Run workflow, branch `main`, `artifact_run_id` = the run id of the last good Deploy run. `artifact_run_id` must be a Deploy run that built the artifact (a release run), not an earlier redeploy run; artifacts expire after 30 days. That redeploys those bytes to staging, then waits for production approval. Reject the approval to stop at staging.

The redeploy is a new `wrangler deploy` of that run's `.output` **and that commit's `wrangler.toml`**, so its `[env.*.vars]`, routes/`workers_dev`, `compatibility_date`, ratelimit and DO bindings and `[[migrations]]` come back too. Only Worker secrets stay as they are now. When the rename barrier requires `config_migration_sha`, the verified migration commit's `wrangler.toml` replaces the artifact's old file before provisioning and deployment. Before redeploying, compare `git diff <sha> main -- wrangler.toml`. Never redeploy across a DO migration (an older config missing a newer migration tag can fail or misbehave); fix forward instead.

**Rename barrier (#394, #395, ADR 0055).** `scripts/resolve-redeploy.sh` records `PRODUCTION_RENAME_SHA`, the commit that introduced the explicit Worker names (`bica-inert` top level, `bica`). It compares `PRODUCTION_RENAME_SHA...<artifact-sha>`. An artifact whose compare status is `behind` or `diverged` predates the rename or has diverged and is refused; `identical` and `ahead` are allowed. Supply `config_migration_sha` as a 40-hex commit on `main` whose `wrangler.toml` contains both explicit names and the complete dedicated Preview topology: staging D1, rate limiting, Durable Objects, and version metadata. The script verifies the commit's ancestry and config, and both deploy jobs repeat the config checks after verifying the original artifact digest. A format-only or unknown SHA does not bypass the barrier. The rename SHA was recorded at the production cutover (#395, 2026-12-29): `d501b8d44009228fdb4247495816e0d36859f238`, the PR #399 merge. The barrier is active; the zero SHA would keep it inert.

(c) Staging drill: deploy A, deploy B, redeploy A via (b) and reject production, check staging `/api/health` sha is A, then redeploy B.

| step          | run id                       |
| ------------- | ---------------------------- |
| deploy A      | TBD (filled after the drill) |
| deploy B      | TBD (filled after the drill) |
| rollback to A | TBD (filled after the drill) |
| re-deploy B   | TBD (filled after the drill) |

There is no Vercel fallback (#17): a DNS flip back to another platform is not a supported path.

### Staging Preview rollback (#397, #398)

The staging Preview has its own rollback path, separate from production. The Preview is the only staging surface since the old `bica-staging` Worker was retired (#398).

Roll back by redeploying an earlier artifact to the same Preview — the Deploy workflow's `artifact_run_id` path uploads the earlier `.output` and `wrangler.toml` to the Preview named `staging`. Preview deployment history is capped at 100 deployments; D1 state is not rolled back with code. If the Preview itself is corrupted, delete it and let the next Deploy run recreate it:

```sh
wrangler preview delete --env production --worker-name bica --name staging --config wrangler.preview.ci.toml
```

## Deferred

Prod deploy-on-push and redirects onto or off `*.workers.dev` are out of scope. No production progress database; only the anonymous push table from ADR 0047. No `_redirects`.
