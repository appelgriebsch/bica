import { createFileRoute } from "@tanstack/react-router";
import { CipleSetPage } from "@/components/ciple-set-page";
import { cipleSet } from "@/data/ciple";

export const Route = createFileRoute("/ciple/")({
  component: () => <CipleSetPage set={cipleSet} />,
});
