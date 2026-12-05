import { createFileRoute } from "@tanstack/react-router";
import { CipleListeningPage } from "@/components/ciple-listening-page";
import { cipleListeningSet } from "@/data/ciple-listening";

export const Route = createFileRoute("/ciple/listening")({
  component: () => <CipleListeningPage set={cipleListeningSet} />,
});
