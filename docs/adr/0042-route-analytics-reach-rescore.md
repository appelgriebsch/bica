# 0042. Re-scoring roadmap Reach from per-route RUM page views (#283)

- **Status**: Accepted (2026-12-05; proposed in #283)
- **Date**: 2026-12-05
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #283. Reads exactly the data ADR 0011 collects; changes no collection

## Context

Every RICE Reach in the round-3 roadmap is an estimate — ADR 0011 notes Bica had no usage data when the scores were written. Round 3's riskiest assumption is that Residents dominate traffic: D0 made Resident the core persona by decision, and the Next release (Service Scenes wave 2, Rádio volume) is gated on this read. ADR 0011 already counts cookieless page views per route on production via the Cloudflare Web Analytics beacon; what is missing is a repeatable way to pull those per-route numbers and turn them into measured Reach.

## Decision

- `scripts/route-analytics.mjs` (`bun run analytics:routes`) queries the Cloudflare GraphQL Analytics API dataset `rumPageloadEventsAdaptiveGroups` for the production site tag, grouped by `path`, ordered by page-view count, over a `--days` window (default 7 — the weekly review cadence). It prints a Markdown report (or `--json`, or `--out report.md`): per-route page views and visits, group totals for `/ciple/*`, `/scene/*` split into travel / service / social by scene-id prefix, `/speak`, `/review`, and other, plus a "Read" block with the Resident / Traveller / Social shares that feed the #283 verdict.
- Credentials are local env vars only, never committed and never in CI: `CLOUDFLARE_ANALYTICS_TOKEN` (a dedicated read-only API token, Account › **Analytics › Read** only; `CLOUDFLARE_API_TOKEN` is accepted as a fallback), `CLOUDFLARE_ACCOUNT_ID`, and `WEB_ANALYTICS_TOKEN` (the public site token — the RUM site tag — already shipped in the page per ADR 0011, so it is not a secret).
- The measured numbers are annotated into the round-3 roadmap (`roadmap-r3.md` in the Bica document library) as Reach, and the written verdict — do service/CIPLE routes dominate (Resident-first confirmed) or not (shift Next toward Social Scenes and Rádio) — is recorded there. The repo holds the tool and this ADR; the doc library holds the roadmap and the verdict.
- Cadence: run weekly (default 7-day window) and re-check at each Promote; archive `--out` reports with the roadmap review.

## Options Considered

| Option                                                 | Pros                                                                                              | Cons                                                                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Script against the GraphQL Analytics API (chosen)      | Repeatable, diffable Markdown/JSON output, groups routes by persona signal, no dashboard scraping | Needs a local read-only token; RUM retention is a rolling window, so unarchived weeks are lost                   |
| Reading the Cloudflare Web Analytics dashboard by hand | Zero code                                                                                         | Not repeatable, not diffable, numbers not pasted into the roadmap reliably                                       |
| New beacon events per route                            | Finer metrics                                                                                     | Violates ADR 0011's minimal-collection scope; custom events were deliberately excluded                           |
| Zone-level `httpRequests` per path                     | Server-side, no JS needed                                                                         | Counts every request (assets, API, bots), not learner page views; the RUM beacon is the ADR 0011 source of truth |

## Consequences

- ADR 0011 scope is unchanged: no cookies, no accounts, no identifying data, no new events. The script only reads data the production beacon already sends.
- The token is read-only (`Analytics: Read`), held locally, and documented here rather than in `wrangler.toml` or the deploy workflows — deploy tokens stay scoped as documented in `docs/cloudflare-workers.md`.
- `scripts/route-analytics.test.mjs` pins arg parsing, the GraphQL query shape (site-tag filter, datetime window, `path` dimension, `count_DESC`), route grouping, report rendering, and the fail-closed API error paths (missing config → usage exit 2; HTTP, malformed-response, or GraphQL errors → exit 1; the fetch carries a 30 s timeout).
- Reach numbers in the roadmap become measured from the first run; until then they remain estimates, and the report's window is printed on every output so a stale report is visible.
