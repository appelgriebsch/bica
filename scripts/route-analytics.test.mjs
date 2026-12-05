/** #283: per-route RUM pull — arg parsing, grouping, report rendering, API call (mocked fetch). */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildPageViewQuery,
  fetchRouteRows,
  groupPath,
  normalizePath,
  parseArgs,
  renderJson,
  renderMarkdown,
  run,
  summarize,
  RUM_DATASET,
  GRAPHQL_ENDPOINT,
  MAX_ROWS,
} from "./route-analytics.mjs";

const ENV = {
  CLOUDFLARE_ACCOUNT_ID: "acct123",
  CLOUDFLARE_ANALYTICS_TOKEN: "tok",
  WEB_ANALYTICS_TOKEN: "sitetag-abc",
};

test("parseArgs: defaults come from env, flags override", () => {
  const d = parseArgs([], ENV);
  assert.equal(d.days, 7);
  assert.equal(d.limit, 200);
  assert.equal(d.json, false);
  assert.equal(d.accountTag, "acct123");
  assert.equal(d.token, "tok");
  assert.equal(d.siteTag, "sitetag-abc");
  const o = parseArgs(
    ["--days", "30", "--limit", "50", "--json", "--out", "r.md", "--site-tag", "x"],
    ENV,
  );
  assert.deepEqual(
    { days: o.days, limit: o.limit, json: o.json, out: o.out, siteTag: o.siteTag },
    { days: 30, limit: 50, json: true, out: "r.md", siteTag: "x" },
  );
  assert.throws(() => parseArgs(["--days", "0"], ENV), /--days/);
  assert.throws(() => parseArgs(["--nope"], ENV), /unknown argument/);
  assert.throws(() => parseArgs(["--out"], ENV), /missing value for --out/);
  assert.throws(() => parseArgs(["--days"], ENV), /missing value for --days/);
  assert.equal(parseArgs([], { CLOUDFLARE_API_TOKEN: "deploy-tok" }).token, "deploy-tok");
  assert.equal(parseArgs([], ENV).limit, Math.min(200, MAX_ROWS));
  assert.equal(parseArgs(["--limit", "999999"], ENV).limit, MAX_ROWS);
});

test("buildPageViewQuery: site tag filter, datetime window, path dimension, count order", () => {
  const q = buildPageViewQuery();
  assert.match(q, new RegExp(RUM_DATASET));
  assert.match(q, /filter: \{ siteTag: \$siteTag, datetime_geq: \$since, datetime_lt: \$until \}/);
  assert.match(q, /dimensions \{ path \}/);
  assert.match(q, /orderBy: \[count_DESC\]/);
  assert.match(q, /sum \{ visits \}/);
});

test("normalizePath strips query and fragment", () => {
  assert.equal(normalizePath("/scene/scene-cafe?x=1"), "/scene/scene-cafe");
  assert.equal(normalizePath("/speak/pastelaria#frag"), "/speak/pastelaria");
  assert.equal(normalizePath(""), "/");
  assert.equal(normalizePath(undefined), "/");
});

test("groupPath: ciple, scene kinds, speak, review, other", () => {
  assert.equal(groupPath("/ciple"), "ciple");
  assert.equal(groupPath("/ciple/listening"), "ciple");
  assert.equal(groupPath("/scene/scene-cafe"), "scene:travel");
  assert.equal(groupPath("/scene/service-pedir-nif"), "scene:service");
  assert.equal(groupPath("/scene/social-planos"), "scene:social");
  assert.equal(groupPath("/scene/mystery"), "scene:other");
  assert.equal(groupPath("/speak"), "speak");
  assert.equal(groupPath("/speak/pastelaria"), "speak");
  assert.equal(groupPath("/review"), "review");
  assert.equal(groupPath("/"), "other");
  assert.equal(groupPath("/lesson/a1-ola"), "other");
});

const ROWS = [
  { path: "/ciple", count: 40, visits: 30 },
  { path: "/ciple/listening", count: 10, visits: 8 },
  { path: "/scene/service-pedir-nif", count: 25, visits: 20 },
  { path: "/scene/scene-cafe", count: 15, visits: 12 },
  { path: "/speak/pastelaria", count: 7, visits: 5 },
  { path: "/review?tab=hoje", count: 3, visits: 2 },
];

test("summarize groups routes and computes totals", () => {
  const s = summarize(ROWS);
  assert.equal(s.totalViews, 100);
  assert.equal(s.totalVisits, 77);
  assert.equal(s.groups[0].group, "ciple");
  assert.equal(s.groups[0].views, 50);
  assert.equal(s.routes.find((r) => r.path === "/review").group, "review");
  assert.equal(s.routes.find((r) => r.path === "/review").views, 3);
});

test("renderMarkdown: group table, route table, verdict read lines", () => {
  const meta = {
    since: "2026-11-28T00:00:00.000Z",
    until: "2026-12-05T00:00:00.000Z",
    days: 7,
    siteTag: "sitetag-abc",
    limit: 200,
  };
  const md = renderMarkdown(summarize(ROWS), meta);
  assert.match(md, /top 200 path\(s\)/);
  assert.match(md, /\| ciple \| 50 \| 38 \| 50\.0% \|/);
  assert.match(md, /\| `\/scene\/service-pedir-nif` \| scene:service \| 25 \| 20 \| 25\.0% \|/);
  assert.match(md, /Resident signal \(ciple \+ scene:service\): 75\.0% of page views/);
  assert.match(md, /Traveller signal \(scene:travel\): 15\.0%/);
  assert.match(md, /Social signal \(scene:social \+ speak\): 7\.0%/);
  assert.match(md, /site tag `…ag-abc`/);
  const json = JSON.parse(renderJson(summarize(ROWS), meta));
  assert.equal(json.dataset, RUM_DATASET);
  assert.equal(json.totalViews, 100);
  assert.equal(json.groups.length, 5);
});

function graphqlResponse(rows) {
  return {
    ok: true,
    json: async () => ({
      data: {
        viewer: {
          accounts: [
            {
              [RUM_DATASET]: rows.map((r) => ({
                count: r.count,
                dimensions: { path: r.path },
                sum: { visits: r.visits },
              })),
            },
          ],
        },
      },
    }),
  };
}

test("fetchRouteRows: posts the query with bearer token and maps rows", async () => {
  let called;
  const fetchFn = async (url, init) => {
    called = { url, init };
    return graphqlResponse(ROWS);
  };
  const rows = await fetchRouteRows(
    { token: "tok", accountTag: "acct", siteTag: "tag", since: "s", until: "u", limit: 200 },
    fetchFn,
  );
  assert.equal(called.url, GRAPHQL_ENDPOINT);
  assert.equal(called.init.headers.authorization, "Bearer tok");
  assert.ok(called.init.signal instanceof AbortSignal, "fetch carries a timeout signal");
  const payload = JSON.parse(called.init.body);
  assert.equal(payload.variables.siteTag, "tag");
  assert.equal(payload.variables.limit, 200);
  assert.deepEqual(rows[0], { path: "/ciple", count: 40, visits: 30 });
});

test("fetchRouteRows: fails closed on missing config, HTTP error, GraphQL errors", async () => {
  await assert.rejects(
    () =>
      fetchRouteRows({
        token: "",
        accountTag: "a",
        siteTag: "s",
        since: "s",
        until: "u",
        limit: 1,
      }),
    /CLOUDFLARE_ANALYTICS_TOKEN/,
  );
  await assert.rejects(
    () =>
      fetchRouteRows({
        token: "t",
        accountTag: "",
        siteTag: "s",
        since: "s",
        until: "u",
        limit: 1,
      }),
    /CLOUDFLARE_ACCOUNT_ID/,
  );
  await assert.rejects(
    () =>
      fetchRouteRows({
        token: "t",
        accountTag: "a",
        siteTag: "",
        since: "s",
        until: "u",
        limit: 1,
      }),
    /site-tag/,
  );
  await assert.rejects(
    () =>
      fetchRouteRows(
        { token: "t", accountTag: "a", siteTag: "s", since: "s", until: "u", limit: 1 },
        async () => ({
          ok: false,
          status: 403,
          json: async () => ({ errors: [{ message: "no" }] }),
        }),
      ),
    /HTTP 403/,
  );
  await assert.rejects(
    () =>
      fetchRouteRows(
        { token: "t", accountTag: "a", siteTag: "s", since: "s", until: "u", limit: 1 },
        async () => ({ ok: true, json: async () => ({ errors: [{ message: "bad token" }] }) }),
      ),
    /GraphQL errors/,
  );
  await assert.rejects(
    () =>
      fetchRouteRows(
        { token: "t", accountTag: "a", siteTag: "s", since: "s", until: "u", limit: 1 },
        async () => ({
          ok: true,
          status: 200,
          json: async () => {
            throw new Error("not json");
          },
        }),
      ),
    /non-JSON response/,
  );
});

test("run: end-to-end with mocked fetch prints a markdown report; usage errors exit 2", async () => {
  let out = "";
  let err = "";
  const code = await run(["--days", "7"], {
    env: ENV,
    fetchFn: async () => graphqlResponse(ROWS),
    stdout: (s) => (out += s),
    stderr: (s) => (err += s),
  });
  assert.equal(code, 0);
  assert.match(out, /# Bica per-route page views/);
  assert.match(out, /\| \*\*total\*\* \| \*\*100\*\*/);
  assert.equal(err, "");

  out = "";
  const bad = await run([], { env: {}, stdout: (s) => (out += s), stderr: (s) => (err += s) });
  assert.equal(bad, 2);
  assert.match(err, /usage: node scripts\/route-analytics\.mjs/);

  err = "";
  const fail = await run([], {
    env: ENV,
    fetchFn: async () => ({ ok: false, status: 500, json: async () => ({}) }),
    stdout: () => {},
    stderr: (s) => (err += s),
  });
  assert.equal(fail, 1);
  assert.match(err, /HTTP 500/);
});
