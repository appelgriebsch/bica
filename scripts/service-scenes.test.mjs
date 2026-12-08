/** #173 (ADR 0032, plan #202): Service Scenes data contract — the third scripted-scene
 * kind on Practice. Every `serviceScenes` entry has a unique id, level >= A2, a
 * `lessonId` that resolves to a lesson with vocab (feeds Palavras), a 1:1 Conversas
 * `scenarioId` partner at the same level that carries the register, an existing image
 * under public/, 6-10 scripted lines, and a setting ending with the register sentence.
 * `getScriptedScene` resolves the kind as "service".
 * #227 (depends on C2/#225, no ADR, owner decision): the second service scene
 * `service-pedir-nif` (pedir o NIF nas Finanças) pairs with lesson `a2-papeis`
 * and the 1:1 A2/home/register você Conversas partner `pedir-nif`, pinned below.
 * Run with `bun run test`. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".service-scenes-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const compiled = new Map();
/** Transpile a src file and its `@/` and relative imports into tmp (inside the repo, so packages resolve). */
function compile(file) {
  if (compiled.has(file)) return compiled.get(file);
  const dest = join(tmp, file.replace(/\W/g, "_") + ".mjs");
  compiled.set(file, dest);
  const out = ts
    .transpileModule(readFileSync(join(root, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(/from "(@\/|\.\.?\/)([^"]+)"/g, (_, lead, p) => {
      const base = lead === "@/" ? `src/${p}` : join(dirname(file), lead + p);
      const dep = [".ts", ".tsx"].map((e) => base + e).find((f) => existsSync(join(root, f)));
      return `from "${pathToFileURL(compile(dep)).href}"`;
    });
  writeFileSync(dest, out);
  return dest;
}
const load = (file) => import(pathToFileURL(compile(file)).href);

const { speakScenarios, cefrRank, serviceScenes, getServiceScene, getScriptedScene, getLesson } =
  await load("src/data/curriculum.ts");

const registerSentence = (r) => (r === "tu" ? "Falam de tu." : "Falam de você.");

test("service scenes (#173, ADR 0032): contract — ids, level, lesson with vocab, partner link, image, lines, register words", () => {
  assert.ok(serviceScenes.length >= 1, "no service scenes");
  const ids = serviceScenes.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate service scene ids");
  const linked = new Set();
  for (const s of serviceScenes) {
    assert.ok(cefrRank[s.level] >= cefrRank.A2, `service scene below A2: ${s.id} (${s.level})`);
    assert.equal(getServiceScene(s.id), s, `getServiceScene(${s.id})`);
    const lesson = getLesson(s.lessonId);
    assert.ok(lesson, `lessonId does not resolve: ${s.lessonId} (${s.id})`);
    assert.ok(
      lesson.sections.some((sec) => sec.type === "vocab" && sec.items.length > 0),
      `lesson ${s.lessonId} has no vocab section (${s.id})`,
    );
    const scenario = speakScenarios.find((sc) => sc.id === s.scenarioId);
    assert.ok(scenario, `scenarioId does not resolve: ${s.scenarioId} (${s.id})`);
    assert.ok(scenario.register, `partner ${s.scenarioId} has no register`);
    assert.equal(s.level, scenario.level, `${s.id} level should match its partner scenario`);
    assert.ok(!linked.has(s.scenarioId), `scenario ${s.scenarioId} linked by two service scenes`);
    linked.add(s.scenarioId);
    assert.ok(existsSync(join(root, "public", s.image)), `image not in public/: ${s.image}`);
    assert.ok(s.lines.length >= 6 && s.lines.length <= 10, `${s.id}: ${s.lines.length} lines`);
    for (const line of s.lines) {
      assert.ok(line.speaker && line.pt && line.en, `${s.id}: incomplete line`);
    }
    assert.ok(s.setting.endsWith(registerSentence(scenario.register)), `${s.id} setting register sentence`);
  }
});

test("the first service scene (#173): service-marcar-consulta pairs with a2-saude and the marcar-consulta partner", () => {
  const scene = getServiceScene("service-marcar-consulta");
  assert.ok(scene, "service-marcar-consulta missing");
  assert.equal(scene.level, "A2");
  assert.equal(scene.lessonId, "a2-saude", "lesson link feeds a2-saude vocab to Palavras (L4/#168)");
  assert.equal(scene.scenarioId, "marcar-consulta");
  assert.equal(scene.image, "/scenes/centro-saude.jpg");
  assert.ok(existsSync(join(root, "public", scene.image)), "image must exist under public/");
  assert.ok(
    scene.lines.some((l) => l.speaker === "You") && scene.lines.some((l) => l.speaker !== "You"),
    "You/counter speakers",
  );
  const scenario = speakScenarios.find((x) => x.id === "marcar-consulta");
  assert.ok(
    scenario && scenario.level === "A2" && scenario.topic === "health" && scenario.register === "você",
    "the marcar-consulta Conversas partner must be A2/health/register você",
  );
  assert.ok(scenario.goals.length >= 3, "partner needs >=3 goals");
  assert.ok(scenario.openerPt && scenario.openerEn, "partner opener feeds the prompt");
});

test("the second service scene (#227): service-pedir-nif pairs with a2-papeis and the pedir-nif partner", () => {
  const scene = getServiceScene("service-pedir-nif");
  assert.ok(scene, "service-pedir-nif missing");
  assert.equal(scene.level, "A2");
  assert.equal(scene.lessonId, "a2-papeis", "lesson link feeds a2-papeis vocab to Palavras (#225)");
  assert.equal(scene.scenarioId, "pedir-nif");
  assert.equal(scene.image, "/scenes/ticket.jpg");
  assert.ok(existsSync(join(root, "public", scene.image)), "image must exist under public/");
  assert.ok(
    scene.lines.some((l) => l.speaker === "You") && scene.lines.some((l) => l.speaker === "Clerk"),
    "You/clerk speakers",
  );
  const all = [scene.title, scene.titlePt, scene.setting, scene.partner, ...scene.lines.flatMap((l) => [l.speaker, l.pt, l.en])].join(" ");
  for (const re of [/nif/i, /finanças/i, /segurança social/i, /cartão de cidadão/i, /consigo|o seu/i]) {
    assert.ok(re.test(all), `coverage: ${re} missing from service-pedir-nif`);
  }
  const scenario = speakScenarios.find((x) => x.id === "pedir-nif");
  assert.ok(
    scenario && scenario.level === "A2" && scenario.topic === "home" && scenario.register === "você",
    "the pedir-nif Conversas partner must be A2/home/register você",
  );
  assert.ok(scenario.goals.length >= 3, "partner needs >=3 goals");
  assert.ok(scenario.openerPt && scenario.openerEn, "partner opener feeds the prompt");
});

test("getScriptedScene resolves the service kind (#173, ADR 0032)", () => {
  const service = serviceScenes[0];
  assert.deepEqual(getScriptedScene(service.id), { scene: service, kind: "service" });
});
/** #281 (ADR 0044): wave 2 — atestado de residência (the empadronamento scene), IMT, IRS, Segurança Social, each paired
 * with its own A2 lesson (vocab feeds Palavras) and a 1:1 você-register Conversas partner. */
const WAVE2 = [
  {
    scene: "service-empadronamento",
    lesson: "a2-empadronamento",
    scenario: "empadronamento",
    topic: "home",
    image: "/scenes/doorway.jpg",
    coverage: [/atestado de resid[eê]ncia/i, /junta de freguesia/i, /comprovativo de morada/i, /morada/i],
  },
  {
    scene: "service-imt",
    lesson: "a2-imt",
    scenario: "imt-carta",
    topic: "travel",
    image: "/scenes/street.jpg",
    coverage: [/carta de conduç/i, /IMT/i, /trocar/i, /prazo/i, /seguro/i],
  },
  {
    scene: "service-irs",
    lesson: "a2-irs",
    scenario: "irs-declaracao",
    topic: "work",
    image: "/scenes/ticket.jpg",
    coverage: [/IRS/i, /declaração/i, /entregar/i, /prazo/i, /reembolso/i],
  },
  {
    scene: "service-seguranca-social",
    lesson: "a2-seguranca-social",
    scenario: "seguranca-social",
    topic: "home",
    image: "/scenes/office.jpg",
    coverage: [/segurança social/i, /atendimento/i, /subsídio/i, /beneficiário/i],
  },
];

test("wave 2 (#281, ADR 0044): four service scenes, each with lesson, partner, image, coverage", () => {
  for (const w of WAVE2) {
    const scene = getServiceScene(w.scene);
    assert.ok(scene, `${w.scene} missing`);
    assert.equal(scene.level, "A2", w.scene);
    assert.equal(scene.lessonId, w.lesson, w.scene);
    assert.equal(scene.scenarioId, w.scenario, w.scene);
    assert.equal(scene.image, w.image, w.scene);
    assert.ok(existsSync(join(root, "public", scene.image)), `${w.scene}: image missing`);
    assert.ok(scene.lines.length >= 6 && scene.lines.length <= 10, `${w.scene}: lines`);
    assert.ok(
      scene.lines.some((l) => l.speaker === "You") && scene.lines.some((l) => l.speaker !== "You"),
      `${w.scene}: needs You and a partner speaker`,
    );
    assert.ok(scene.setting.endsWith("Falam de você."), `${w.scene}: register sentence`);
    const lesson = getLesson(w.lesson);
    assert.ok(lesson, `${w.lesson} does not resolve`);
    assert.equal(lesson.level, "A2");
    assert.ok(
      lesson.sections.some((sec) => sec.type === "vocab" && sec.items.length >= 5),
      `${w.lesson}: vocab section feeds Palavras`,
    );
    assert.ok(lesson.quiz.length >= 5, `${w.lesson}: quiz`);
    const scenario = speakScenarios.find((sc) => sc.id === w.scenario);
    assert.ok(scenario, `${w.scenario} does not resolve`);
    assert.equal(scenario.level, "A2", `${w.scenario} level`);
    assert.equal(scenario.topic, w.topic, `${w.scenario} topic`);
    assert.equal(scenario.register, "você", `${w.scenario} register`);
    assert.ok(scenario.goals.length >= 3 && scenario.openerPt && scenario.openerEn, w.scenario);
    const all = [
      scene.title,
      scene.titlePt,
      scene.setting,
      scene.partner,
      ...scene.lines.flatMap((l) => [l.speaker, l.pt, l.en]),
    ].join(" ");
    for (const re of w.coverage) assert.ok(re.test(all), `${w.scene}: coverage ${re} missing`);
  }
});
