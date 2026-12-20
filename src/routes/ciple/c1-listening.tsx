import { createFileRoute } from "@tanstack/react-router";
import { CipleListeningPage } from "@/components/ciple-listening-page";
import { cipleListeningSetC1 } from "@/data/ciple-listening";

/** #336 (ADR 0051): the DEPLE C1 listening practice set — played twice with the
 * reading fallback, unlocked after Nível C1 concluído. */
export const Route = createFileRoute("/ciple/c1-listening")({
  component: () => <CipleListeningPage set={cipleListeningSetC1} />,
});
