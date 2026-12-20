import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { checkedOutputPath, checkedUrl } from "./browser-guard.mjs";

const mode = process.argv[2];
const base = checkedUrl(process.argv[3]).replace(/\/$/, "");
const outDir = resolve(process.argv[4]);
const capture = process.env.BICA_VISUAL_SCREENSHOTS !== "0";
assert.ok(mode === "before" || mode === "after");
checkedOutputPath(join(outDir, "report.json"), ["/workspace"]);
mkdirSync(outDir, { recursive: true });

const result = {
  quizScore: 1,
  quizTotal: 1,
  xp: 10,
  completedAt: "2026-01-15T12:00:00.000Z",
};
const completed = {};
for (const file of ["a1.ts", "a2.ts", "b1.ts", "b2.ts", "c1.ts"]) {
  const source = readFileSync(join(process.cwd(), "src/data", file), "utf8");
  for (const match of source.matchAll(/\bid:\s*"([^"]+)"/g)) completed[match[1]] = result;
}

const routes = [
  { name: "lesson", path: "/lesson/a1-ola", screenshot: true },
  { name: "listen", path: "/listen/radio-tempo" },
  { name: "read", path: "/read/read-aviso" },
  { name: "grammar", path: "/grammar/gram-a1-ser-estar" },
  { path: "/verbs/verb-a1-presente", name: "verbs" },
  { name: "scene", path: "/scene/scene-cafe", screenshot: true },
  { name: "speak", path: "/speak/pastelaria", screenshot: true },
  { name: "speak-exam", path: "/speak/exame-identificacao", screenshot: true },
  { name: "placement", path: "/placement", screenshot: true },
  { name: "transfer-send", path: "/me/send", screenshot: true },
  { name: "transfer-receive", path: "/me/receive" },
  { name: "ciple-locked", path: "/ciple", locked: true },
  { name: "ciple-running", path: "/ciple", screenshot: true },
  { name: "ciple-listening-locked", path: "/ciple/listening", locked: true },
  { name: "ciple-listening-running", path: "/ciple/listening", screenshot: true },
  { name: "deple-locked", path: "/ciple/b1", locked: true },
  { name: "deple-running", path: "/ciple/b1" },
  { name: "deple-listening-locked", path: "/ciple/b1-listening", locked: true },
  { name: "deple-listening-running", path: "/ciple/b1-listening" },
  { name: "onboarding", path: "/onboarding", screenshot: true },
];

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const failures = [];
const screenshots = [];
let checks = 0;

function check(condition, message) {
  checks += 1;
  if (!condition) failures.push(message);
}

try {
  for (const route of routes) {
    for (const width of [320, 360, 390, 1280]) {
      for (const theme of ["light", "dark"]) {
        const where = `${route.name} ${width}px ${theme}`;
        const context = await browser.newContext({
          viewport: { width, height: width === 1280 ? 900 : 844 },
          colorScheme: theme,
          reducedMotion: "reduce",
        });
        const state = {
          completed: route.locked ? {} : completed,
          xp: 10,
          streak: 0,
          lastStudyDate: null,
          floor: "A1",
          floorUpdatedAt: null,
          cards: {},
          savedWords: {},
          weeklyGoal: null,
          theme,
          onboarded: true,
          persona: "resident",
        };
        await context.addInitScript(
          ({ value }) => localStorage.setItem("bica.progress.v1", value),
          { value: JSON.stringify({ state, version: 0 }) },
        );
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(String(error?.message || error)));
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(message.text());
        });
        try {
          const response = await page.goto(`${base}${route.path}`, {
            waitUntil: "networkidle",
            timeout: 60_000,
          });
          await page.locator("h1").first().waitFor({ state: "visible", timeout: 15_000 });
          const body = (await page.locator("body").textContent())?.replace(/\s+/g, " ") ?? "";
          check(response?.status() === 200, `${where}: HTTP ${response?.status()}`);
          check(!/not found\./i.test(body), `${where}: route rendered a not-found branch`);
          check((await page.locator("h1").count()) === 1, `${where}: expected exactly one h1`);
          check(errors.length === 0, `${where}: console errors: ${errors.join(" | ")}`);
          const dimensions = await page.evaluate(() => ({
            viewport: window.innerWidth,
            html: document.documentElement.scrollWidth,
            body: document.body.scrollWidth,
          }));
          check(
            dimensions.html <= dimensions.viewport + 1 &&
              dimensions.body <= dimensions.viewport + 1,
            `${where}: horizontal overflow ${JSON.stringify(dimensions)}`,
          );

          if (mode === "after" && route.name !== "onboarding") {
            check((await page.locator("header").count()) === 1, `${where}: expected one header`);
            check((await page.locator("nav").count()) === 0, `${where}: bottom nav remains`);
            const header = page.locator("header").first();
            check(
              (await header.evaluate((element) => getComputedStyle(element).position)) === "sticky",
              `${where}: header is not sticky`,
            );
            const back = header.locator("a[aria-label]").first();
            check((await back.count()) === 1, `${where}: back anchor is missing`);
            const box = await back.boundingBox();
            check(
              Boolean(box && box.width >= 44 && box.height >= 44),
              `${where}: back target is below 44px`,
            );
            const truncation = await header.locator(".truncate").evaluateAll((elements) =>
              elements.map((element) => ({
                overflow: getComputedStyle(element).overflow,
                textOverflow: getComputedStyle(element).textOverflow,
              })),
            );
            for (const style of truncation) {
              check(
                style.textOverflow === "ellipsis" && style.overflow === "hidden",
                `${where}: invalid truncation ${JSON.stringify(style)}`,
              );
            }
            if (
              mode === "after" &&
              [
                "speak-exam",
                "ciple-running",
                "ciple-listening-running",
                "deple-running",
                "deple-listening-running",
              ].includes(route.name)
            ) {
              check(
                body.includes("Prática, não é o exame oficial"),
                `${where}: exam-practice label is missing`,
              );
              const clipped = await header
                .locator("p")
                .evaluateAll((elements) =>
                  elements
                    .filter((element) => element.scrollWidth > element.clientWidth + 1)
                    .map((element) => element.textContent),
                );
              check(clipped.length === 0, `${where}: clipped eyebrow: ${clipped.join(" | ")}`);
            }
            const scrollable = await page.evaluate(
              () => document.documentElement.scrollHeight > window.innerHeight + 200,
            );
            if (scrollable) {
              await page.evaluate(() => window.scrollTo(0, 300));
              await page.waitForTimeout(80);
              const top = await header.evaluate((element) => element.getBoundingClientRect().top);
              check(Math.abs(top) <= 1, `${where}: sticky header moved to ${top}`);
              await page.evaluate(() => window.scrollTo(0, 0));
            }
          }

          if (mode === "after" && route.name === "onboarding") {
            check((await page.locator("header").count()) === 0, `${where}: logo header remains`);
            check((await page.locator("nav").count()) === 0, `${where}: bottom nav remains`);
            if (width === 360) {
              const step = await page.getByText("Step 1 of 3", { exact: true }).boundingBox();
              const segments = await page
                .locator('main div[aria-hidden="true"]')
                .first()
                .boundingBox();
              check(
                Boolean(step && step.y >= 0 && step.y + step.height <= 844),
                `${where}: step copy is below the fold`,
              );
              check(
                Boolean(segments && segments.y >= 0 && segments.y + segments.height <= 844),
                `${where}: progress segments are below the fold`,
              );
            }
          }

          if (mode === "after" && route.name === "placement") {
            check(
              body.includes(
                "Fifteen quick questions in five short bands, about five minutes. Answer what you know — there is no timer.",
              ),
              `${where}: placement intro copy mismatch`,
            );
            check(body.includes("A1 · Band 1 of 5"), `${where}: band label mismatch`);
            check(body.includes("Question 1 of 3"), `${where}: quiz counter mismatch`);
          }

          if (
            capture &&
            route.screenshot &&
            ((width === 390 && (theme === "light" || theme === "dark")) ||
              (width === 1280 && theme === "light") ||
              (width === 320 &&
                theme === "light" &&
                ["speak-exam", "ciple-listening-running"].includes(route.name)))
          ) {
            const path = checkedOutputPath(join(outDir, `${route.name}-${width}-${theme}.png`), [
              "/workspace",
            ]);
            await page.screenshot({ path, fullPage: false });
            screenshots.push(path);
          }
        } catch (error) {
          failures.push(`${where}: ${String(error?.message || error)}`);
        } finally {
          await context.close();
        }
        if (failures.length >= 20) throw new Error(`Too many failures: ${failures.join("\n")}`);
      }
    }
  }

  if (mode === "after") {
    for (const flow of ["complete", "skip"]) {
      for (const theme of ["light", "dark"]) {
        const where = `onboarding-${flow}-390-${theme}`;
        const context = await browser.newContext({
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 1,
          colorScheme: theme,
          reducedMotion: "reduce",
          locale: "en-US",
        });
        await context.addInitScript((theme) => {
          localStorage.setItem(
            "bica.progress.v1",
            JSON.stringify({
              state: {
                completed: {},
                xp: 0,
                streak: 0,
                lastStudyDate: null,
                floor: "A1",
                floorUpdatedAt: null,
                cards: {},
                savedWords: {},
                weeklyGoal: null,
                theme,
                onboarded: false,
                persona: null,
              },
              version: 0,
            }),
          );
        }, theme);
        const page = await context.newPage();
        const consoleErrors = [];
        page.on("console", (message) => {
          if (message.type() === "error") consoleErrors.push(message.text());
        });
        page.on("pageerror", (error) => consoleErrors.push(String(error)));
        try {
          await page.goto(`${base}/onboarding`, { waitUntil: "networkidle" });
          if (flow === "complete") {
            await page.getByRole("button", { name: "Continue", exact: true }).click();
            await page.getByRole("main").getByText("Step 2 of 3", { exact: true }).waitFor();
            check(true, `${where}: Continue advances to step 2`);
            await page.getByRole("button", { name: /Resident/ }).click();
            await page.getByRole("button", { name: "Continue", exact: true }).click();
            await page.getByRole("main").getByText("Step 3 of 3", { exact: true }).waitFor();
            check(true, `${where}: persona selection advances to step 3`);
            await page.getByRole("button", { name: "Done", exact: true }).click();
          } else {
            await page.getByRole("button", { name: "Skip onboarding", exact: true }).click();
          }
          await page.waitForURL(`${base}/`, { waitUntil: "domcontentloaded" });
          const stored = await page.evaluate(() =>
            JSON.parse(localStorage.getItem("bica.progress.v1") || "null"),
          );
          check(stored?.state?.onboarded === true, `${where}: completion is not persisted`);
          if (flow === "complete") {
            check(
              stored?.state?.persona === "resident",
              `${where}: selected persona is not persisted`,
            );
          }
          check(
            consoleErrors.length === 0,
            `${where}: console errors: ${consoleErrors.join(" | ")}`,
          );
        } catch (error) {
          failures.push(`${where}: ${String(error?.message || error)}`);
        } finally {
          await context.close();
        }
      }
    }
  }
} finally {
  await browser.close();
}

const report = { mode, base, checks, failures, screenshots };
writeFileSync(join(outDir, "report.json"), JSON.stringify(report, null, 2));
console.log(
  JSON.stringify({ mode, checks, failures: failures.length, screenshots: screenshots.length }),
);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
