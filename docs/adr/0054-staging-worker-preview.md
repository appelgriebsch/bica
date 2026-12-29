# 0054. Dedicated staging Worker Preview

- **Status**: Accepted (2026-12-29; proposed in #392)
- **Date**: 2026-12-29
- **Deciders**: repository owner
- **Supersedes**: none; amends the staging-hosting decision in ADR 0001 and the deployment flow in ADR 0003
- **Related issues**: #392, #393, #396, #397, #398

## Context

ADR 0001 established `bica-staging` as a persistent Worker. ADR 0003 established a stage-neutral artifact that deploys to staging, passes smoke checks, and then promotes to production after approval. Staging currently has its own D1 database, rate-limit namespace, secrets, Durable Object namespace, public hostname, and hourly Push cron.

Cloudflare Worker Previews run under an existing Worker with separate URLs, variables, secrets, bindings, and observability. Each Preview receives an automatic Durable Object namespace. D1 and rate limiting remain shared unless the Preview binds separate resources. Preview URLs are public by default; `workers.dev` Preview URLs include `X-Robots-Tag: noindex`. Cron triggers and production routes target production, not Previews.

Bica wants fewer persistent Workers without weakening the anonymous Conversas cost controls or the production approval boundary. The user accepted a new staging origin, no automatic or remotely invoked staging cron, reused staging resources, and a hard least-privilege token gate.

## Decision

Replace `bica-staging` with one dedicated public Worker Preview named `staging` under the `bica` production Worker. Keep `BICA_STAGE=staging`, reuse the existing staging D1 database, rate-limit namespace, and secrets, and deploy with `wrangler preview --env production --name staging --json` only after the token gate passes.

Run old and new staging for one release. Then disable the old staging URL and cron. Staging has no automatic cron and no remotely invoked cron-test route; unit and local scheduled tests remain the verification path.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Dedicated Worker Preview (chosen) | One persistent Worker; Preview-specific settings and observability; automatic Durable Object isolation | No Preview cron; new staging origin; explicit bindings and a new token boundary |
| Keep the persistent staging Worker | Supports cron and persistent routes; familiar rollback | Keeps two Workers and duplicates most production configuration |
| Version URLs | Simple inspection of one uploaded version | Uses production resources and does not isolate branch data |
| Per-PR Previews | Branch-level review URLs and isolation | More resources, cleanup, migration, and shared-D1 complexity; not requested for this EPIC |
| Cloudflare Access protection | Restricts Preview readers | Changes the current public staging exposure and adds a sign-in boundary |

## Consequences

- The expected staging hostname is `staging-bica.appelgriebsch.workers.dev`. Staging browser-local state starts fresh on that origin. Production remains on `bica.appelgriebsch.org`.
- Preview vars and bindings are explicit. They point to `bica-push-staging`, staging rate-limit namespace `1301`, the existing staging secrets, `CHAT_BUDGET`, and `CF_VERSION_METADATA`. No production routes or cron triggers are copied.
- The Preview receives its own Durable Object namespace. Deleting the Preview deletes that state, so rollback redeploys an earlier artifact to the same Preview instead.
- The automation token must prove least privilege on a disposable canary Worker. If Cloudflare cannot express the required boundary, the consolidation stops and the current Workers remain.
- Staging Push delivery stops after cutover. Production cron is unchanged. No public or secret-protected HTTP cron-test route is added.
- Old and new staging share D1 and rate limiting during parallel operation. Migrations must be backward-compatible, smoke tests run sequentially, and no Preview Push subscriptions are created before old cron is disabled.
- Old staging `push_subscriptions` rows are deleted only after separate explicit approval. The old Turnstile hostname and `[env.staging]` are retired after cutover.
- Preview deployment history is capped at 100 deployments. D1 state is not rolled back with code.
- Revisit if Cloudflare adds Preview cron support, offers a suitable token boundary, or if per-PR Previews become a requirement.

## References

- [Worker Previews](https://developers.cloudflare.com/workers/previews/)
- [Preview configuration](https://developers.cloudflare.com/workers/previews/configuration/)
- [Resources and isolation](https://developers.cloudflare.com/workers/previews/resources/)
- [Preview URLs](https://developers.cloudflare.com/workers/previews/custom-domains/)
