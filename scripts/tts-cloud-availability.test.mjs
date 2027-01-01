import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".tts-cloud-availability-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
let sequence = 0;

function stub(name, source) {
  const path = join(tmp, `${name}.mjs`);
  writeFileSync(path, source);
  return pathToFileURL(path).href;
}

async function load(file, replacements) {
  const source = readFileSync(join(root, file), "utf8");
  let output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  for (const [specifier, replacement] of Object.entries(replacements)) {
    output = output.replaceAll(`"${specifier}"`, `"${replacement}"`);
  }
  const path = join(tmp, `component-${sequence++}.mjs`);
  writeFileSync(path, output);
  return import(pathToFileURL(path).href);
}

const components = stub(
  "components",
  `import React from "react";
   const el = React.createElement;
   export const DetailHeader = () => null;
   export const DetailScreen = ({ children }) => el("main", null, children);
   export const DoneCard = ({ children }) => el("div", null, children);
   export const Pt = ({ children }) => el("span", null, children);
   export const QuizBlock = () => null;
   export const Button = ({ children, asChild, variant, size, ...props }) => el("button", props, children);
   export const Link = ({ children, to, params, ...props }) => el("a", props, children);`,
);
const notice = stub(
  "notice",
  `export const NO_VOICE_NOTE = "No European Portuguese voice on this device. Text only.";
   export const PLAYBACK_ERROR_NOTE = "Couldn't play the audio. Try again.";
   export const PtVoiceNotice = () => null;`,
);
const progress = stub(
  "progress",
  `const state = {
     get ttsEngine() { return globalThis.__ttsTestEngine; },
     completed: {},
     setLastActive: () => {},
     setTtsEngine: () => {},
   };
   export const useProgress = (selector) => selector(state);`,
);
const online = stub(
  "online",
  `export const useOnline = () => globalThis.__ttsTestOnline; export const announce = () => {};`,
);
const tts = stub(
  "tts",
  `export const LISTEN_NATURAL_RATE = 0.96;
   export const LISTEN_SLOW_RATE = 0.6;
   export const usePtVoiceStatus = () => globalThis.__ttsTestVoiceStatus;
   export const speakPt = async () => {};
   export const stopSpeaking = () => {};`,
);
const utils = stub(
  "utils",
  `export const cn = (...values) => values.filter(Boolean).join(" ");
   export const answersMatch = () => true;
   export const splitSentences = (text) => [text];`,
);
const recordProgress = stub("record-progress", `export const persistCompletion = () => {};`);
const router = stub(
  "router",
  `import React from "react";
   let captured;
   export const createFileRoute = () => (options) => {
     captured = options.component;
     return { useParams: () => ({ id: "radio-1" }) };
   };
   export const getCaptured = () => captured;
   export const Link = ({ children, to, params, ...props }) => React.createElement("a", props, children);`,
);
const radioCurriculum = stub(
  "radio-curriculum",
  `export const bulletin = {
     id: "radio-1",
     level: "A2",
     station: "Antena 1",
     titlePt: "Notícias",
     title: "News",
     minutes: 2,
     kicker: "Rádio",
     script: "Bom dia. Tudo bem?",
     image: "/scene.jpg",
     translation: "Good morning. How are you?",
     quiz: [],
   };
   export const getBulletin = (id) => id === bulletin.id ? bulletin : null;
   export const radioBulletins = [bulletin];`,
);
const cipleCurriculum = stub("ciple-curriculum", `export const isLevelComplete = () => true;`);

const common = {
  "@/components/detail-header": components,
  "@/components/lesson-player": components,
  "@/components/pt": components,
  "@/components/pt-voice-notice": notice,
  "@/components/quiz-block": components,
  "@/components/ui/button": components,
  "@/lib/progress-store": progress,
  "@/lib/online": online,
  "@/lib/tts": tts,
  "@/lib/utils": utils,
};

const listeningSet = {
  id: "listening-1",
  level: "A2",
  title: "Listening practice",
  practiceLabel: "Practice",
  backRoute: "/ciple",
  items: [
    {
      kind: "announcement",
      titlePt: "Anúncio",
      title: "Announcement",
      text: "This is a listening announcement for the regression test.",
      translation: "Listening announcement translation",
      question: {
        prompt: "Question",
        options: ["One", "Two", "Three"],
        answer: 0,
        explain: "Explanation",
      },
    },
  ],
};

beforeEach(() => {
  globalThis.__ttsTestEngine = "cloud";
  globalThis.__ttsTestOnline = true;
  globalThis.__ttsTestVoiceStatus = "none";
});

test("Rádio keeps playback and Ditado available with Online voice and no local voice", async () => {
  const routerModule = await import(router);
  await load("src/routes/listen/$id.tsx", {
    ...common,
    "@tanstack/react-router": router,
    "@/data/curriculum": radioCurriculum,
    "@/lib/record-progress": recordProgress,
  });
  const Page = routerModule.getCaptured();
  const html = renderToStaticMarkup(React.createElement(Page));
  assert.ok(
    html.includes('aria-label="Play bulletin"'),
    "Rádio hides Play bulletin when local voice status is none despite Online voice while online",
  );
  assert.ok(html.includes("Ditado"), "Rádio hides Ditado despite Online voice while online");
  assert.ok(!html.includes("No European Portuguese voice"), "Rádio shows the text-only notice");
});

test("CIPLE listening keeps Play twice available with Online voice while online and no local voice", async () => {
  const { CipleListeningPage } = await load("src/components/ciple-listening-page.tsx", {
    ...common,
    "@tanstack/react-router": components,
    "@/data/curriculum": cipleCurriculum,
  });
  const set = listeningSet;
  const html = renderToStaticMarkup(React.createElement(CipleListeningPage, { set }));
  assert.ok(
    html.includes("Play twice"),
    "CIPLE listening hides Play twice when local voice status is none despite Online voice while online",
  );
  assert.ok(!html.includes("Reading set instead"), "CIPLE listening shows the reading fallback");
});

test("Listening pages keep text-only fallbacks when no voice is available", async () => {
  const routerModule = await import(router);
  await load("src/routes/listen/$id.tsx", {
    ...common,
    "@tanstack/react-router": router,
    "@/data/curriculum": radioCurriculum,
    "@/lib/record-progress": recordProgress,
  });
  const { CipleListeningPage } = await load("src/components/ciple-listening-page.tsx", {
    ...common,
    "@tanstack/react-router": components,
    "@/data/curriculum": cipleCurriculum,
  });
  const Page = routerModule.getCaptured();
  for (const [engine, online] of [
    ["cloud", false],
    ["local", true],
  ]) {
    globalThis.__ttsTestEngine = engine;
    globalThis.__ttsTestOnline = online;
    const radioHtml = renderToStaticMarkup(React.createElement(Page));
    assert.ok(!radioHtml.includes('aria-label="Play bulletin"'));
    assert.ok(radioHtml.includes("No European Portuguese voice"));
    assert.ok(!radioHtml.includes("type what you hear"));
    const cipleHtml = renderToStaticMarkup(
      React.createElement(CipleListeningPage, { set: listeningSet }),
    );
    assert.ok(!cipleHtml.includes("Play twice"));
    assert.ok(cipleHtml.includes("Reading set instead"));
  }
});

test("You picker does not show an offline warning with Online voice while online", async () => {
  const { TtsEnginePicker } = await load("src/components/tts-engine-picker.tsx", common);
  const html = renderToStaticMarkup(React.createElement(TtsEnginePicker));
  assert.ok(
    !html.includes("Online voice needs internet"),
    "You picker shows an offline warning while Online voice is available",
  );
});

test("You picker keeps the missing-fallback warning with Online voice while offline", async () => {
  globalThis.__ttsTestOnline = false;
  const { TtsEnginePicker } = await load("src/components/tts-engine-picker.tsx", common);
  const html = renderToStaticMarkup(React.createElement(TtsEnginePicker));
  assert.ok(html.includes("Online voice needs internet"));
  assert.ok(html.includes("No on-device voice on this device as fallback"));
});
