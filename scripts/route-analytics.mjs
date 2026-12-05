/**
 * #283: per-route page views from Cloudflare Web Analytics (ADR 0011 data,
 * ADR 0042 method). Queries the cookieless RUM dataset over the GraphQL
 * Analytics API and prints a per-route report used to re-score roadmap
 * Reach. Read-only: no cookies, no accounts, no new collection — the beacon
 * already counts page views per path on production (ADR 0011).
 *
 * Env (never committed):
 *   CLOUDFLARE_ANALYTICS_TOKEN  API token, Account > Analytics > Read only
 *                               (falls back to CLOUDFLARE_API_TOKEN)
 *   CLOUDFLARE_ACCOUNT_ID       account tag for the GraphQL viewer query
 *   WEB_ANALYTICS_TOKEN         the public site token, i.e. the RUM site tag
 *
 * Usage:
 *   node scripts/route-analytics.mjs [--days 7] [--limit 200] [--json]
 *                                     [--site-tag TAG] [--out report.md]
 */
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const GRAPHQL_ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";
export const RUM_DATASET = "rumPageloadEventsAdaptiveGroups";
export const MAX_ROWS = 5000;

/** @typedef {{ path: string, count: number, visits: number }} RouteRow */
/** @typedef {{ days: number, limit: number, json: boolean, out?: string, siteTag?: string, accountTag?: string, token?: string }} CliOptions */

/**
 * @param {string[]} argv
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {CliOptions}
 */
export function parseArgs(argv, env = process.env) {
  const opts = {
    days: 7,
    limit: 200,
    json: false,
    out: undefined,
    siteTag: undefined,
    accountTag: env.CLOUDFLARE_ACCOUNT_ID,
    token: env.CLOUDFLARE_ANALYTICS_TOKEN ?? env.CLOUDFLARE_API_TOKEN,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`missing value for ${arg}`);
      return value;
    };
    if (arg === "--days") opts.days = Number(next());
    else if (arg === "--limit") opts.limit = Number(next());
    else if (arg === "--json") opts.json = true;
    else if (arg === "--out") opts.out = next();
    else if (arg === "--site-tag") opts.siteTag = next();
    else if (arg === "--account") opts.accountTag = next();
    else if (arg === "--help" || arg === "-h") throw new Error("help");
    else throw new Error(`unknown argument: ${arg}`);
  }
  opts.siteTag ??= env.WEB_ANALYTICS_TOKEN;
  if (!Number.isFinite(opts.days) || opts.days <= 0)
    throw new Error("--days must be a positive number");
  if (!Number.isFinite(opts.limit) || opts.limit <= 0)
    throw new Error("--limit must be a positive number");
  opts.limit = Math.min(Math.floor(opts.limit), MAX_ROWS);
  return opts;
}

/** GraphQL query: page views per path for one site tag inside a datetime window. */
export function buildPageViewQuery() {
  return `query ($accountTag: String!, $siteTag: String!, $since: DateTime!, $until: DateTime!, $limit: Int!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      ${RUM_DATASET}(
        filter: { siteTag: $siteTag, datetime_geq: $since, datetime_lt: $until }
        limit: $limit
        orderBy: [count_DESC]
      ) {
        count
        dimensions { path }
        sum { visits }
      }
    }
  }
}`;
}

/** Strip query string and fragment — page paths carry no personal data (ADR 0011). */
export function normalizePath(path) {
  return String(path ?? "").split(/[?#]/)[0] || "/";
}

/**
 * Route group for the roadmap read: CIPLE, travel/service/social Scenes,
 * Conversas (speak), Palavras review, everything else.
 *
 * @param {string} path
 * @returns {string}
 */
export function groupPath(path) {
  const p = normalizePath(path);
  if (p === "/ciple" || p.startsWith("/ciple/")) return "ciple";
  const scene = /^\/scene\/([^/]+)/.exec(p);
  if (scene) {
    const id = scene[1];
    if (id.startsWith("service-")) return "scene:service";
    if (id.startsWith("social-")) return "scene:social";
    if (id.startsWith("scene-")) return "scene:travel";
    return "scene:other";
  }
  if (p === "/speak" || p.startsWith("/speak/")) return "speak";
  if (p === "/review") return "review";
  return "other";
}

/**
 * @param {RouteRow[]} rows
 * @returns {{ totalViews: number, totalVisits: number, groups: { group: string, views: number, visits: number }[], routes: { path: string, group: string, views: number, visits: number }[] }}
 */
export function summarize(rows) {
  const routes = rows
    .map((r) => ({
      path: normalizePath(r.path),
      group: groupPath(r.path),
      views: Number(r.count) || 0,
      visits: Number(r.visits) || 0,
    }))
    .filter((r) => r.views > 0)
    .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path));
  const byGroup = new Map();
  for (const r of routes) {
    const g = byGroup.get(r.group) ?? { group: r.group, views: 0, visits: 0 };
    g.views += r.views;
    g.visits += r.visits;
    byGroup.set(r.group, g);
  }
  const groups = [...byGroup.values()].sort((a, b) => b.views - a.views);
  return {
    totalViews: routes.reduce((n, r) => n + r.views, 0),
    totalVisits: routes.reduce((n, r) => n + r.visits, 0),
    groups,
    routes,
  };
}

const pct = (part, whole) => (whole > 0 ? `${((100 * part) / whole).toFixed(1)}%` : "0.0%");
const fmt = (n) => Number(n).toLocaleString("en-US");

/**
 * @param {ReturnType<typeof summarize>} summary
 * @param {{ since: string, until: string, days: number, siteTag: string, limit: number }} meta
 * @returns {string}
 */
export function renderMarkdown(summary, meta) {
  const lines = [
    "# Bica per-route page views (production, cookieless RUM)",
    "",
    `Window: ${meta.since} → ${meta.until} (${meta.days} day(s)) · dataset \`${RUM_DATASET}\` · top ${meta.limit} path(s) · site tag \`…${meta.siteTag.slice(-6)}\``,
    "",
    "## Groups",
    "",
    "| group | page views | visits | share of views |",
    "| --- | ---: | ---: | ---: |",
    ...summary.groups.map(
      (g) =>
        `| ${g.group} | ${fmt(g.views)} | ${fmt(g.visits)} | ${pct(g.views, summary.totalViews)} |`,
    ),
    `| **total** | **${fmt(summary.totalViews)}** | **${fmt(summary.totalVisits)}** | 100.0% |`,
    "",
    "## Routes",
    "",
    "| path | group | page views | visits | share of views |",
    "| --- | --- | ---: | ---: | ---: |",
    ...summary.routes.map(
      (r) =>
        `| \`${r.path}\` | ${r.group} | ${fmt(r.views)} | ${fmt(r.visits)} | ${pct(r.views, summary.totalViews)} |`,
    ),
    "",
    "## Read for the #283 verdict",
    "",
    `- Resident signal (ciple + scene:service): ${pct(
      (summary.groups.find((g) => g.group === "ciple")?.views ?? 0) +
        (summary.groups.find((g) => g.group === "scene:service")?.views ?? 0),
      summary.totalViews,
    )} of page views`,
    `- Traveller signal (scene:travel): ${pct(summary.groups.find((g) => g.group === "scene:travel")?.views ?? 0, summary.totalViews)}`,
    `- Social signal (scene:social + speak): ${pct(
      (summary.groups.find((g) => g.group === "scene:social")?.views ?? 0) +
        (summary.groups.find((g) => g.group === "speak")?.views ?? 0),
      summary.totalViews,
    )}`,
    "",
  ];
  return lines.join("\n");
}

/**
 * @param {ReturnType<typeof summarize>} summary
 * @param {{ since: string, until: string, days: number, siteTag: string, limit: number }} meta
 * @returns {string}
 */
export function renderJson(summary, meta) {
  return JSON.stringify({ dataset: RUM_DATASET, ...meta, ...summary }, null, 2) + "\n";
}

/**
 * Pull per-path page views from the GraphQL Analytics API. Injectable fetch
 * for tests; throws on HTTP or GraphQL errors.
 *
 * @param {CliOptions & { since: string, until: string }} opts
 * @param {(typeof fetch)} [fetchFn]
 * @returns {Promise<RouteRow[]>}
 */
export async function fetchRouteRows(opts, fetchFn = fetch) {
  if (!opts.token) throw new Error("set CLOUDFLARE_ANALYTICS_TOKEN (Account > Analytics > Read)");
  if (!opts.accountTag) throw new Error("set CLOUDFLARE_ACCOUNT_ID");
  if (!opts.siteTag)
    throw new Error("set WEB_ANALYTICS_TOKEN or pass --site-tag (the public site token)");
  const res = await fetchFn(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${opts.token}`,
    },
    body: JSON.stringify({
      query: buildPageViewQuery(),
      variables: {
        accountTag: opts.accountTag,
        siteTag: opts.siteTag,
        since: opts.since,
        until: opts.until,
        limit: opts.limit,
      },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  let body;
  try {
    body = await res.json();
  } catch {
    throw new Error(`GraphQL HTTP ${res.status}: non-JSON response`);
  }
  if (!res.ok) throw new Error(`GraphQL HTTP ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  if (body.errors?.length)
    throw new Error(`GraphQL errors: ${JSON.stringify(body.errors).slice(0, 300)}`);
  const groups = body.data?.viewer?.accounts?.[0]?.[RUM_DATASET] ?? [];
  return groups.map((g) => ({
    path: g.dimensions?.path ?? "/",
    count: g.count ?? 0,
    visits: g.sum?.visits ?? 0,
  }));
}

/**
 * @param {string[]} argv
 * @param {{ env?: NodeJS.ProcessEnv, fetchFn?: typeof fetch, stdout?: (s: string) => void, stderr?: (s: string) => void }} [deps]
 * @returns {Promise<number>}
 */
export async function run(argv, deps = {}) {
  const env = deps.env ?? process.env;
  const stdout = deps.stdout ?? ((s) => process.stdout.write(s));
  const stderr = deps.stderr ?? ((s) => console.error(s));
  const usage =
    "usage: node scripts/route-analytics.mjs [--days 7] [--limit 200] [--json] [--site-tag TAG] [--out report.md]";
  let opts;
  try {
    opts = parseArgs(argv, env);
  } catch (err) {
    if (err.message === "help") {
      stdout(usage + "\n");
      return 0;
    }
    stderr(`route-analytics: ${err.message}`);
    stderr(usage);
    return 2;
  }
  if (!opts.token || !opts.accountTag || !opts.siteTag) {
    stderr(
      "route-analytics: set CLOUDFLARE_ANALYTICS_TOKEN, CLOUDFLARE_ACCOUNT_ID and WEB_ANALYTICS_TOKEN (or --site-tag)",
    );
    stderr(usage);
    return 2;
  }
  const until = new Date();
  const since = new Date(until.getTime() - opts.days * 86_400_000);
  const meta = {
    since: since.toISOString(),
    until: until.toISOString(),
    days: opts.days,
    siteTag: opts.siteTag ?? "",
    limit: opts.limit,
  };
  try {
    const rows = await fetchRouteRows(
      { ...opts, since: meta.since, until: meta.until },
      deps.fetchFn,
    );
    const summary = summarize(rows);
    const report = opts.json ? renderJson(summary, meta) : renderMarkdown(summary, meta);
    if (opts.out) {
      writeFileSync(opts.out, report);
      stdout(`wrote ${opts.out}\n`);
    } else {
      stdout(report);
    }
    return 0;
  } catch (err) {
    stderr(`route-analytics: ${err.message}`);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exit(await run(process.argv.slice(2)));
}
