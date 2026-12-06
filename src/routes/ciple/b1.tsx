import { createFileRoute } from "@tanstack/react-router";
import { CipleSetPage } from "@/components/ciple-set-page";
import { cipleSetB1 } from "@/data/ciple";

/** #279 (ADR 0046): the DIPLE B1 practice set — same runner as CIPLE A2,
 * unlocked after Nível B1 concluído. */
export const Route = createFileRoute("/ciple/b1")({
  component: () => <CipleSetPage set={cipleSetB1} />,
});
