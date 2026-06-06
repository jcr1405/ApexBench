import { createFileRoute } from "@tanstack/react-router";
import { ApexShell } from "@/components/apex/Shell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ApexBench — Gamer & Developer Performance Suite" },
      {
        name: "description",
        content:
          "Premium dark-mode benchmarking suite: CPS, reaction time, aim tracking, spacebar endurance, and N-Key rollover diagnostics.",
      },
      { property: "og:title", content: "ApexBench — Performance Suite" },
      {
        property: "og:description",
        content: "Five high-precision benchmarking modules for gamers and developers.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  return <ApexShell />;
}
