import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");

test("TTS picker: offers local and online voices with accessible touch targets", () => {
  const path = join(root, "src/components/tts-engine-picker.tsx");
  assert.ok(existsSync(path), "TtsEnginePicker exists");
  const source = read("src/components/tts-engine-picker.tsx");
  assert.match(source, /On-device voice \(works offline\)/);
  assert.match(source, /Online voice \(higher quality\)/);
  assert.match(source, /useProgress/);
  assert.match(source, /setTtsEngine/);
  assert.match(source, /aria-pressed/);
  assert.match(source, /min-h-11/);
  assert.match(source, /min-\[390px\]:flex-row/);
  assert.match(source, /min-w-0/);
  assert.match(source, /min-\[390px\]:flex-1/);
  assert.match(source, /focus-visible:outline-accent/);
});

test("TTS picker: explains the missing local fallback only when cloud is selected while offline", () => {
  const source = read("src/components/tts-engine-picker.tsx");
  assert.match(
    source,
    /Online voice needs internet\. No on-device voice on this device as fallback\./,
  );
  assert.match(source, /usePtVoiceStatus/);
  assert.match(source, /useOnline/);
  assert.match(source, /status === "none" && !online/);
});

test("You page: places the voice picker after the theme picker", () => {
  const source = read("src/routes/me.tsx");
  assert.match(source, /TtsEnginePicker/);
  assert.ok(source.indexOf("<ThemePicker") < source.indexOf("<TtsEnginePicker"));
});

test("online registry: describes cloud TTS and its local fallback", () => {
  const source = read("src/lib/online-features.ts");
  assert.match(source, /cloudTts/);
  assert.match(source, /Online voice/);
  assert.match(
    source,
    /Online voice needs internet\. Falls back to on-device voice when offline\./,
  );
});

test("speech controls: expose a distinct cloud fetch loading state", () => {
  const hook = read("src/components/use-speak-playback.ts");
  const button = read("src/components/speak-button.tsx");
  assert.match(hook, /cloudLoading/);
  assert.match(hook, /getCloudTtsLoading/);
  assert.match(hook, /useProgress/);
  assert.match(hook, /useOnline/);
  assert.match(button, /cloudLoading/);
  assert.match(button, /LoaderCircle/);
});

test("speech controls: cloud selection remains usable without a local pt-PT voice", () => {
  const hook = read("src/components/use-speak-playback.ts");
  assert.match(hook, /cloudAvailable/);
  assert.match(hook, /status === "none" && !cloudAvailable/);
});

test("speech controls: total playback failure is visible and cancellation is quiet", () => {
  const hook = read("src/components/use-speak-playback.ts");
  assert.match(hook, /result === "failed"/);
  assert.match(hook, /PLAYBACK_ERROR_NOTE/);
  assert.match(hook, /toast\(PLAYBACK_ERROR_NOTE/);
  assert.match(hook, /announce\(PLAYBACK_ERROR_NOTE\)/);
});

test("direct verb and Palavras playback also report total failure", () => {
  for (const path of ["src/components/verb-table.tsx", "src/routes/review.tsx"]) {
    const source = read(path);
    assert.match(source, /result === "failed"/, path);
    assert.match(source, /PLAYBACK_ERROR_NOTE/, path);
    assert.match(source, /toast\(PLAYBACK_ERROR_NOTE/, path);
    assert.match(source, /announce\(PLAYBACK_ERROR_NOTE\)/, path);
  }
});
