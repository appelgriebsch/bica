import { definePlugin } from "nitro";
import type { PushEnv } from "../../src/lib/push-api";
import { runPushCron } from "../../src/lib/push-cron";

export default definePlugin((nitroApp) => {
  nitroApp.hooks.hook("cloudflare:scheduled", async ({ env }) => {
    await runPushCron(env as PushEnv);
  });
});
