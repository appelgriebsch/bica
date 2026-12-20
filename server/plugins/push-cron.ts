import { definePlugin } from "nitro";
import type { PushEnv } from "../../src/lib/push-api";
import { formatPushCronLog, runPushCron } from "../../src/lib/push-cron";

export default definePlugin((nitroApp) => {
  nitroApp.hooks.hook("cloudflare:scheduled", async ({ env }) => {
    const result = await runPushCron(env as PushEnv);
    const line = formatPushCronLog(result);
    if (result.failed > 0) console.error(line);
    else console.info(line);
  });
});
