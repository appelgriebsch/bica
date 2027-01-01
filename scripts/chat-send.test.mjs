import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "rolldown";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(root, ".chat-send-test-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const bundle = await build({
  input: "entry",
  cwd: root,
  write: false,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  plugins: [
    {
      name: "entry",
      resolveId: (id) => (id === "entry" ? "\0entry" : null),
      load: (id) =>
        id === "\0entry"
          ? `export { sendChatLine } from "@/lib/chat-send";
             export { chatInput, reviewInput } from "@/lib/chat-core";`
          : null,
    },
  ],
  output: { format: "esm" },
});
const file = join(tmp, "entry.mjs");
writeFileSync(file, bundle.output[0].code);
const { sendChatLine, chatInput, reviewInput } = await import(pathToFileURL(file).href);

const opener = { role: "assistant", content: "Olá!\n(Hello!)" };

test("successful send appends user and assistant turns and clears the draft", async () => {
  const turns = [opener];
  const result = await sendChatLine({
    text: "Bom dia",
    turns,
    token: async () => "tok-1",
    send: async ({ turnstileToken }) => {
      assert.equal(turnstileToken, "tok-1");
      return { ok: true, text: "Bom dia! Tudo bem?" };
    },
  });
  assert.equal(result.error, null);
  assert.equal(result.draft, "");
  assert.equal(result.turns.length, 3);
  assert.deepEqual(result.turns[1], { role: "user", content: "Bom dia" });
  assert.deepEqual(result.turns[2], { role: "assistant", content: "Bom dia! Tudo bem?" });
});

test("failed send restores the original turns and draft", async () => {
  const turns = [opener];
  const result = await sendChatLine({
    text: "Bom dia",
    turns,
    token: async () => "tok-1",
    send: async () => ({ ok: false, error: "rate_limited", retryAfter: 60, scope: "burst" }),
  });
  assert.notEqual(result.error, null);
  assert.equal(result.draft, "Bom dia");
  assert.deepEqual(result.turns, turns);
});

test("thrown error restores the original turns and draft", async () => {
  const turns = [opener];
  const result = await sendChatLine({
    text: "Bom dia",
    turns,
    token: async () => "tok-1",
    send: async () => {
      throw new Error("network down");
    },
  });
  assert.equal(result.error, "Could not send. Try again.");
  assert.equal(result.draft, "Bom dia");
  assert.deepEqual(result.turns, turns);
});

test("later turns retry with a fresh token on challenge_required", async () => {
  const turns = [
    opener,
    { role: "user", content: "before" },
    { role: "assistant", content: "reply" },
  ];
  let calls = 0;
  const sentTokens = [];
  const result = await sendChatLine({
    text: "next line",
    turns,
    token: async () => `tok-${++calls}`,
    send: async ({ turnstileToken }) => {
      sentTokens.push(turnstileToken);
      if (!turnstileToken) return { ok: false, error: "challenge_required" };
      return { ok: true, text: "reply" };
    },
  });
  assert.equal(result.error, null);
  assert.equal(calls, 1);
  assert.deepEqual(sentTokens, [undefined, "tok-1"]);
  assert.equal(result.turns.length, 5);
});

test("first user turn always sends a token", async () => {
  const turns = [opener];
  let sentToken;
  const result = await sendChatLine({
    text: "first line",
    turns,
    token: async () => "tok-first",
    send: async ({ turnstileToken }) => {
      sentToken = turnstileToken;
      return { ok: true, text: "reply" };
    },
  });
  assert.equal(sentToken, "tok-first");
  assert.equal(result.error, null);
});

test("later turns send without a token unless challenged", async () => {
  const turns = [
    opener,
    { role: "user", content: "before" },
    { role: "assistant", content: "reply" },
  ];
  let sentToken = "unset";
  const result = await sendChatLine({
    text: "next line",
    turns,
    token: async () => "tok-later",
    send: async ({ turnstileToken }) => {
      sentToken = turnstileToken;
      return { ok: true, text: "reply" };
    },
  });
  assert.equal(sentToken, undefined);
  assert.equal(result.error, null);
});

test("the final accepted send leaves a transcript that Corrections accepts", async () => {
  const turns = Array.from({ length: 15 }, (_, index) => ({
    role: index % 2 === 0 ? "assistant" : "user",
    content: "x".repeat(500),
  }));
  const result = await sendChatLine({
    text: "x".repeat(500),
    turns,
    token: async () => "tok-boundary",
    send: async ({ messages }) => {
      assert.equal(chatInput.safeParse({ scenarioId: "pastelaria", messages }).success, true);
      return { ok: true, text: "y".repeat(2000) };
    },
  });
  assert.equal(result.error, null);
  assert.equal(result.turns.length, 17);
  assert.equal(
    reviewInput.safeParse({ scenarioId: "pastelaria", messages: result.turns }).success,
    true,
  );
});
