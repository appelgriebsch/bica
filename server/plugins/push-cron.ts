import { definePlugin } from "nitro";
import type { PushEnv } from "../../src/lib/push-api";
import { formatPushCronLog, runPushCron } from "../../src/lib/push-cron";

export default definePlugin((nitroApp) => {
  nitroApp.hooks.hook("cloudflare:scheduled", async ({ env }) => {
    try {
      const result = await runPushCron(env as PushEnv);
      const line = formatPushCronLog(result);
      if (result.failed > 0) console.error(line);
      else console.info(line);
    } catch {
      console.error(
        formatPushCronLog({
          sent: 0,
          deleted: 0,
          failed: 1,
          skipped: 0,
          hasMore: false,
          errors: { run: 1 },
        }),
      );
    }
  });
});
