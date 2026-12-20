import { createFileRoute } from "@tanstack/react-router";
import { CipleSetPage } from "@/components/ciple-set-page";
import { cipleSetC1 } from "@/data/ciple";

/** #336 (ADR 0051): the DEPLE C1 practice set — same runner as CIPLE A2 / DEPLE B1,
 * unlocked after Nível C1 concluído. */
export const Route = createFileRoute("/ciple/c1")({
  component: () => <CipleSetPage set={cipleSetC1} />,
});
