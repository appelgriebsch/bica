# 0055. Production Worker migration to `bica`

- **Status**: Accepted (2026-12-29; proposed in #392)
- **Date**: 2026-12-29
- **Deciders**: repository owner
- **Supersedes**: none; amends the Worker-name and rollback portions of ADR 0003
- **Related issues**: #392, #393, #394, #395, #398

## Context

The top-level Wrangler name is currently `bica`, while `[env.production]` implicitly deploys `bica-production`. The top level is deliberately inert so an accidental deploy cannot publish a production-shaped configuration. The account has no Worker named `bica`, verified on 2026-12-29.

Changing the Wrangler name targets a new Worker. It does not move the custom domain, secrets, cron triggers, version history, logs, or Durable Object namespace. Cloudflare can reassign a custom domain with `override_existing_origin: true`. Cron changes can take up to 15 minutes to propagate.

`ChatBudget` stores only global and per-IP Conversas counters. Both reset at 00:00 UTC. Production Push subscriptions live in D1, not in the Durable Object. The production hostname must remain `bica.appelgriebsch.org` so browser-local progress, Push subscriptions, Turnstile, and analytics keep their origin.

## Decision

Migrate production to a new Worker named `bica` before creating the staging Preview. Use top-level name `bica-inert` and explicit environment names `bica-staging` and `bica`.

Cut over just after 00:00 UTC with the same artifact, production D1, rate-limit namespace, secrets, VAPID keys, chat-session secret, and custom domain. Create a fresh `ChatBudget` namespace. Keep `bica-production` disabled as a rollback target for seven days, and refuse pre-rename artifacts unless their configuration is deliberately migrated.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Blue-green migration to `bica` (chosen) | Short Worker and Preview names; unchanged learner origin; explicit rollback soak | New version history; secrets, domain, cron, and monitoring need deliberate migration |
| Simple name edit | Small config diff | A name edit targets a new Worker; it does not move production state or settings |
| Make the top level the production Worker | Fewer named environments | An accidental top-level deploy can overwrite production |
| Transfer `ChatBudget` | Preserves current counters | Multi-deploy cross-Worker migration and environment-specific complexity for counters that reset daily |
| Retire `bica-production` immediately | Fewer retained resources | Removes the simple domain-and-cron rollback path |

## Consequences

- The production hostname and learner origin do not change. Browser-local progress, Push subscriptions, Turnstile hostnames, and analytics continue to work.
- The top-level config remains inert. Explicit environment names preserve `bica-staging` and target production at `bica`.
- The new Worker starts with fresh version history, logs, and metrics. Existing version IDs remain on `bica-production`. Monitoring, alerts, access rules, and token scopes must be reviewed for the new Worker.
- Production D1, rate-limit namespace `1302`, secret values, VAPID keys, and the chat-session secret are reused. Secret values never appear in logs or tickets.
- `ChatBudget` starts fresh just after its normal UTC reset. No cross-Worker Durable Object transfer is performed. The old namespace remains with the disabled Worker.
- The old cron is disabled before the new cron is enabled. The domain move and every production config change require explicit approval. The next hourly run must have exactly one sender.
- `bica-production` remains disabled for seven days. Its deletion requires separate approval.
- `scripts/resolve-redeploy.sh` records a rename barrier. During the soak, rollback moves the domain and cron back to `bica-production`. After the soak, older artifacts need a reviewed config migration or a roll-forward release.
- Revisit after the soak, or if Cloudflare introduces a native Worker rename that preserves settings and history.

## References

- [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- [Durable Object class migrations](https://developers.cloudflare.com/durable-objects/reference/durable-object-class-migrations-legacy/)
