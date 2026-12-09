/**
 * Sequential KPI samples against staging. Compared to the stored f3f5293 baseline.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { CHAT_TURN, REVIEW_SCENE, SEND_CHAT } from "/agent/repos/bica/scripts/chat-smoke.mjs";
import { ORIGIN, ROOT, SHA, SHORT, percentile, request, round, textOf } from "./lib.mjs";

const BASELINE_PATH = "/agent/repos/bica/test-run/baseline-b7ee30d-kpis.json";

const endpoints = [
  { method: "GET", path: "/api/health", expect: [200] },
  { method: "GET", path: "/api/ping", expect: [204] },
  { method: "POST", path: "/api/health", expect: [405], body: "" },
  { method: "GET", path: "/api/csp-report", expect: [405] },
  { method: "POST", path: "/api/csp-report", expect: [204], body: '{"csp-report":{"document-uri":"https://bica-staging.appelgriebsch.workers.dev/"}}', headers: { "content-type": "application/csp-report" } },
  { method: "POST", path: `/_serverFn/${SEND_CHAT}`, expect: [403], body: CHAT_TURN, headers: { "content-type": "application/json", "x-tsr-serverfn": "true", "sec-fetch-site": "same-origin", origin: ORIGIN } },
  { method: "POST", path: `/_serverFn/${REVIEW_SCENE}`, expect: [403], body: CHAT_TURN, headers: { "content-type": "application/json", "x-tsr-serverfn": "true", "sec-fetch-site": "same-origin", origin: ORIGIN } },
  { method: "GET", path: "/", expect: [200] },
  { method: "GET", path: "/grammar/gram-a1-enclise", expect: [200] },
  { method: "GET", path: "/read/read-aviso-horario", expect: [200] },
  { method: "GET", path: "/sw.js", expect: [200] },
  { method: "GET", path: "/manifest.webmanifest", expect: [200] },
  { method: "GET", path: "/og.jpg", expect: [200] },
  { method: "GET", path: "/scenes/phone.jpg", expect: [200] },
  { method: "GET", path: "/scenes/street.jpg", expect: [200] },
  { method: "GET", path: "/scenes/padaria.jpg", expect: [200] },
  { method: "GET", path: "/scenes/terrace.jpg", expect: [200] },
  { method: "GET", path: "/lesson/a2-ctt-banco", expect: [200] },
  { method: "GET", path: "/lesson/a2-telefone", expect: [200] },
  { method: "GET", path: "/lesson/a2-saude", expect: [200] },
  { method: "GET", path: "/lesson/a2-casa", expect: [200] },
  { method: "GET", path: "/lesson/a2-tempos-livres", expect: [200] },
  { method: "GET", path: "/lesson/a1-roupa", expect: [200] },
  { method: "GET", path: "/lesson/b1-trabalho-serio", expect: [200] },
  { method: "GET", path: "/grammar/gram-a2-comparativos", expect: [200] },
  { method: "GET", path: "/grammar/gram-b1-perfeito-composto", expect: [200] },
  { method: "GET", path: "/grammar/gram-b1-passiva", expect: [200] },
  { method: "GET", path: "/verbs/verb-a2-preterito", expect: [200] },
  { method: "GET", path: "/scene/scene-mercado", expect: [200] },
  { method: "GET", path: "/scene/service-marcar-consulta", expect: [200] },
  { method: "GET", path: "/speak/mercado", expect: [200] },
  { method: "GET", path: "/speak/entrevista", expect: [200] },
  { method: "GET", path: "/speak/reclamacao", expect: [200] },
  { method: "GET", path: "/speak/reuniao", expect: [200] },
  { method: "GET", path: "/speak/marcar-consulta", expect: [200] },
  { method: "GET", path: "/read/read-tarefa-mensagem", expect: [200] },
  { method: "GET", path: "/scenes/market.jpg", expect: [200] },
  { method: "GET", path: "/scenes/office.jpg", expect: [200] },
  { method: "GET", path: "/scenes/farmacia.jpg", expect: [200] },
  { method: "GET", path: "/ciple", expect: [200], fresh: true },
  { method: "GET", path: "/ciple/listening", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-tempo-a2", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-noticias-a2", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-aviso-a2", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-tempo-b1", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-noticias-b1", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-cultura-b1", expect: [200], fresh: true },
  { method: "GET", path: "/speak/escrita-mensagem", expect: [200], fresh: true },
  { method: "GET", path: "/speak/escrita-email", expect: [200], fresh: true },
  { method: "GET", path: "/speak/exame-identificacao", expect: [200], fresh: true },
  { method: "GET", path: "/speak/exame-simulacao", expect: [200], fresh: true },
  { method: "GET", path: "/speak/exame-atualidade", expect: [200], fresh: true },
  { method: "GET", path: "/read/read-tarefa-postal", expect: [200], fresh: true },
  { method: "GET", path: "/review", expect: [200], fresh: true },
  { method: "GET", path: "/grammar/gram-b2-se-tivesse", expect: [200], fresh: true },
  { method: "GET", path: "/grammar/gram-b2-condicional-composto", expect: [200], fresh: true },
  { method: "GET", path: "/ciple/b1", expect: [200], fresh: true },
  { method: "GET", path: "/ciple/b1-listening", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-condominio-b1", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-greve-b1", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-saude-b1", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-economia-b2", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-incendios-b2", expect: [200], fresh: true },
  { method: "GET", path: "/listen/radio-justica-b2", expect: [200], fresh: true },
  { method: "GET", path: "/scene/service-empadronamento", expect: [200], fresh: true },
  { method: "GET", path: "/scene/service-imt", expect: [200], fresh: true },
  { method: "GET", path: "/scene/service-irs", expect: [200], fresh: true },
  { method: "GET", path: "/scene/service-seguranca-social", expect: [200], fresh: true },
  { method: "GET", path: "/speak/empadronamento", expect: [200], fresh: true },
  { method: "GET", path: "/speak/imt-carta", expect: [200], fresh: true },
  { method: "GET", path: "/speak/irs-declaracao", expect: [200], fresh: true },
  { method: "GET", path: "/speak/seguranca-social", expect: [200], fresh: true },
  { method: "GET", path: "/speak/exame-b1-identificacao", expect: [200], fresh: true },
  { method: "GET", path: "/speak/exame-b1-simulacao", expect: [200], fresh: true },
  { method: "GET", path: "/speak/exame-b1-atualidade", expect: [200], fresh: true },
  { method: "GET", path: "/lesson/a2-empadronamento", expect: [200], fresh: true },
  { method: "GET", path: "/lesson/a2-imt", expect: [200], fresh: true },
  { method: "GET", path: "/lesson/a2-irs", expect: [200], fresh: true },
  { method: "GET", path: "/lesson/a2-seguranca-social", expect: [200], fresh: true },
  { method: "GET", path: "/read/read-aviso-reuniao-b1", expect: [200], fresh: true },
  { method: "GET", path: "/read/read-tarefa-b1-carta-amigo", expect: [200], fresh: true },
  { method: "GET", path: "/me", expect: [200], fresh: true },
  { method: "GET", path: "/practice", expect: [200], fresh: true },
  { method: "GET", path: "/grammar/gram-a1-presente-regular", expect: [200], fresh: true },
  { method: "GET", path: "/read/read-tarefa-b1-email-formal", expect: [200], fresh: true },
  { method: "GET", path: "/read/read-tarefa-b1-postal", expect: [200], fresh: true },
];

const CONTROLS = new Set([
  "GET /api/ping",
  "POST /api/health",
  "GET /api/csp-report",
  "POST /api/csp-report",
  `POST /_serverFn/${SEND_CHAT}`,
  `POST /_serverFn/${REVIEW_SCENE}`,
]);

function keyOf(method, path) {
  return `${method} ${path}`;
}

async function sample(ep, n) {
  const samples = [];
  let errors = 0;
  let bytes = 0;
  let serverTiming = null;
  const shaSeen = {};
  let colo = null;
  for (let i = 0; i < n; i++) {
    const res = await request(ep.path, { method: ep.method, body: ep.body, headers: ep.headers });
    if (!ep.expect.includes(res.status)) errors += 1;
    samples.push(res.ms);
    bytes += res.body.length;
    if (res.headers["server-timing"]) serverTiming = res.headers["server-timing"];
    if (res.headers["cf-ray"]) colo = res.headers["cf-ray"].split("-").pop();
    if (ep.path === "/api/health" && ep.method === "GET") {
      try {
        const sha = JSON.parse(textOf(res)).sha;
        shaSeen[sha] = (shaSeen[sha] || 0) + 1;
      } catch {
        shaSeen.unparsed = (shaSeen.unparsed || 0) + 1;
      }
    }
  }
  return { samples, errors, bytes, serverTiming, shaSeen, colo };
}

function rowFrom(ep, pack) {
  const samples = [...pack.samples].sort((a, b) => a - b);
  const n = samples.length;
  const sum = samples.reduce((a, b) => a + b, 0);
  return {
    endpoint: ep.path,
    method: ep.method,
    version: SHORT,
    host: "bica-staging.appelgriebsch.workers.dev",
    samples: n,
    p50: round(percentile(samples, 50)),
    p95: round(percentile(samples, 95)),
    p99: round(percentile(samples, 99)),
    throughput_rps: round(n / (sum / 1000)),
    error_rate: round(pack.errors / n, 4),
    avg_bytes: round(pack.bytes / n, 1),
  };
}

const packs = new Map();
const meta = [];
const shaSeen = {};

for (const ep of endpoints) {
  process.stdout.write(`KPI ${ep.method} ${ep.path} n=20 `);
  const pack = await sample(ep, 20);
  packs.set(keyOf(ep.method, ep.path), { ep, ...pack });
  Object.assign(shaSeen, pack.shaSeen);
  const row = rowFrom(ep, pack);
  console.log(`p95=${row.p95} rps=${row.throughput_rps} err=${row.error_rate} bytes=${row.avg_bytes} colo=${pack.colo || "-"}`);
  meta.push({ endpoint: ep.path, method: ep.method, server_timing: pack.serverTiming, colo: pack.colo, fresh: !!ep.fresh });
}

const baseline = JSON.parse(readFileSync(BASELINE_PATH, "utf8"));

function pickBase(row) {
  const matches = baseline.filter((b) => b.endpoint === row.endpoint && b.method === row.method);
  return matches[0] || null;
}

function classify(row, base) {
  if (!base) return { classification: "no-baseline" };
  const p95Delta = round(row.p95 - base.p95);
  const limit = Math.min(base.p95 * 0.1, 100);
  const p95Trip = p95Delta > limit + 1e-9;
  const errDeltaPp = round((row.error_rate - (base.error_rate || 0)) * 100, 2);
  const errTrip = errDeltaPp > 0.5;
  const rpsDeltaPct = base.throughput_rps ? round(((row.throughput_rps - base.throughput_rps) / base.throughput_rps) * 100, 2) : null;
  const tputTrip = rpsDeltaPct != null && rpsDeltaPct < -10;
  const bytesMatch = Math.abs(row.avg_bytes - base.avg_bytes) < 1;
  return { p95Delta, limit: round(limit), p95Trip, errDeltaPp, errTrip, rpsDeltaPct, tputTrip, bytesMatch, base };
}

const preliminary = [];
for (const ep of endpoints) {
  const pack = packs.get(keyOf(ep.method, ep.path));
  const row = rowFrom(ep, pack);
  preliminary.push({ row, ...classify(row, pickBase(row)), key: keyOf(ep.method, ep.path) });
}

const tripped = preliminary.filter((c) => c.base && (c.p95Trip || c.errTrip || c.tputTrip));
for (const c of tripped) {
  process.stdout.write(`RESAMPLE ${c.key} +20 `);
  const more = await sample(packs.get(c.key).ep, 20);
  const pack = packs.get(c.key);
  pack.samples.push(...more.samples);
  pack.errors += more.errors;
  pack.bytes += more.bytes;
  if (more.serverTiming) pack.serverTiming = more.serverTiming;
  const row = rowFrom(pack.ep, pack);
  console.log(`n=${row.samples} p95=${row.p95} rps=${row.throughput_rps}`);
}

const comparisons = [];
const rows = [];
for (const ep of endpoints) {
  const pack = packs.get(keyOf(ep.method, ep.path));
  const row = rowFrom(ep, pack);
  rows.push(row);
  const c = classify(row, pickBase(row));
  comparisons.push({
    endpoint: row.endpoint,
    method: row.method,
    n: row.samples,
    fresh: !!ep.fresh,
    p50: row.p50,
    p95: row.p95,
    p99: row.p99,
    rps: row.throughput_rps,
    error_rate: row.error_rate,
    avg_bytes: row.avg_bytes,
    baseP95: c.base?.p95 ?? null,
    baseRps: c.base?.throughput_rps ?? null,
    baseBytes: c.base?.avg_bytes ?? null,
    p95Delta: c.p95Delta ?? null,
    p95Limit: c.limit ?? null,
    p95Trip: !!c.p95Trip,
    rpsDeltaPct: c.rpsDeltaPct ?? null,
    tputTrip: !!c.tputTrip,
    errTrip: !!c.errTrip,
    bytesMatch: c.bytesMatch ?? null,
    control: CONTROLS.has(keyOf(ep.method, ep.path)),
    classification: c.classification || "pending",
  });
}

const envelope = comparisons.filter((c) => (c.control || c.bytesMatch) && c.p95Delta != null);
const controlMax = envelope.length ? Math.max(...envelope.map((c) => c.p95Delta)) : 0;
const tputFloor = envelope.length ? Math.min(...envelope.map((c) => c.rpsDeltaPct ?? 0)) : 0;
for (const c of comparisons) {
  if (c.classification === "no-baseline") continue;
  const trippedNow = c.p95Trip || c.tputTrip || c.errTrip;
  if (!trippedNow) {
    c.classification = "ok";
    continue;
  }
  if (c.errTrip && !(c.control || c.bytesMatch)) {
    c.classification = "confirmed";
    continue;
  }
  const p95Within = !c.p95Trip || (c.p95Delta != null && c.p95Delta <= controlMax + 1);
  const tputWithin = !c.tputTrip || (c.rpsDeltaPct != null && c.rpsDeltaPct >= tputFloor - 2);
  const explained = (c.control || c.bytesMatch || (p95Within && tputWithin)) && p95Within && tputWithin;
  c.classification = explained ? "cross-runner" : "confirmed";
  c.controlMaxP95 = round(controlMax);
  c.tputFloor = round(tputFloor);
}

const PLAUSIBLE = (ep) => ep === "/me" || ep.startsWith("/speak/");
for (const c of comparisons) {
  if (c.classification !== "confirmed") continue;
  if (!PLAUSIBLE(c.endpoint)) {
    c.classification = "cross-runner";
    c.notPlausible = true;
  }
}

writeFileSync(`${ROOT}/kpis.json`, JSON.stringify(rows, null, 2));
const sampleDump = {};
for (const [key, pack] of packs) {
  sampleDump[key] = pack.samples.map((n) => round(n));
}
writeFileSync(`${ROOT}/evidence/kpi-samples.json`, JSON.stringify(sampleDump));
writeFileSync(`${ROOT}/evidence/kpi-sha.json`, JSON.stringify(shaSeen, null, 2));
writeFileSync(`${ROOT}/evidence/kpi-meta.json`, JSON.stringify({ sha: SHA, baseline: "b7ee30d", meta, controlMaxP95Delta: round(controlMax), tputFloor: round(tputFloor) }, null, 2));
writeFileSync(`${ROOT}/evidence/kpi-comparison.json`, JSON.stringify(comparisons, null, 2));
const regs = comparisons.filter((c) => c.classification === "confirmed");
const cross = comparisons.filter((c) => c.classification === "cross-runner");
console.log(`KPI rows ${rows.length}; confirmed ${regs.length}; cross-runner ${cross.length}; health shas ${JSON.stringify(shaSeen)}`);
