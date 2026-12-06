import { createFileRoute } from "@tanstack/react-router";
import { CipleListeningPage } from "@/components/ciple-listening-page";
import { cipleListeningSetB1 } from "@/data/ciple-listening";

/** #279 (ADR 0046): the DIPLE B1 listening practice set — played twice with the
 * reading fallback, unlocked after Nível B1 concluído. */
export const Route = createFileRoute("/ciple/b1-listening")({
  component: () => <CipleListeningPage set={cipleListeningSetB1} />,
});
