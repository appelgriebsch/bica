# ADR 0003: Production on Cloudflare Workers

## Status

Accepted (#8). Supersedes ADR 0001's "production is deferred".

## Context

Prod runs on Cloudflare Workers (#8, #40). Since #33 there are no accounts and no database: progress lives in the browser (export/import, #34). Conversas is protected anonymously (#35: Turnstile, `CHAT_RATE`, `ChatBudget`). Staging already runs the same build on a Worker.

## Decision

- `[env.production]` in `wrangler.toml`: script `bica-production`, `workers_dev = false`, the custom domain `bica.appelgriebsch.org`, `BICA_STAGE=production`, `TURNSTILE_HOSTNAMES=bica.appelgriebsch.org`, its own `CHAT_RATE` namespace and the `CHAT_BUDGET` Durable Object binding. No database binding, no auth secrets.
- `/api/health` returns 200 for exactly `staging` or `production` and includes the build `sha`; anything else (including a missing stage) is 503 `{ "ok": false }` with no sha.
- One `.github/workflows/deploy.yml`: build once (stage-neutral, `BICA_BUILD_SHA`), deploy staging, smoke, approval in the `production` environment, then promote the same artifact (digest checked), with tip-of-main checks. Mirrors hiato ADR 0038.
- Prod reuses the staging Turnstile widget (one public site key baked in by `build:cf`); the widget's hostname list gets the prod domain, and `TURNSTILE_HOSTNAMES` keeps each Worker to its own host.
- Separate `production` environment secrets: a prod-only API token (Workers Scripts Edit, plus Zone Read on the prod zone only). The environment must restrict deployment branches to `main` and require Andreas as reviewer; the workflow's own `main` check is not a boundary, because a dispatch from another branch runs that branch's workflow file.

## Consequences

- Rollback via `wrangler rollback --env production [version-id] --message "..."` re-activates an earlier version: that version's code, assets, vars and other bindings and compatibility settings, not only code. Durable Object data is not rolled back (storage state is not part of a version). Secrets are versioned (each `wrangler secret put` creates a version); after a rollback, check `bunx wrangler versions view <id> --env production` and re-put a secret if it was rotated since. Blocked to any version from before a DO migration (`v1-chat-budget` or any later tag), across a deleted R2/KV/queue binding, and beyond the 100 most recent versions. Redeploying with `artifact_run_id` is a new `wrangler deploy` of that run's `.output` and that commit's `wrangler.toml` (`[env.*.vars]`, routes/`workers_dev`, `compatibility_date`, ratelimit and DO bindings, `[[migrations]]`); only Worker secrets stay as they are now. Compare `git diff <sha> main -- wrangler.toml` first, and never redeploy across a DO migration (fix forward). Artifacts expire after 30 days. There is no Vercel fallback (#17). Lossless for progress.
- Changing the prod hostname moves users to a new origin: they must export and import (#34).

## Note 2026-11-06: #34 superseded by #36 (ADR 0005)

The text above is kept as written. #34's export/import was replaced by encrypted QR transfer between two devices (#36, [ADR 0005](0005-cross-device-qr-transfer.md)); no file export/import exists. After a prod hostname change, progress stays on the old origin; users can move it by sending from the old origin on one device and receiving on the new origin on another. One device can't transfer to itself.

## Note 2026-12-19: anonymous push subscriptions (#311, ADR 0047)

[ADR 0047](0047-push-notifications.md) adds one production D1 binding for anonymous push subscriptions and an hourly cron. The no-accounts decision and device-only progress decision are unchanged.
