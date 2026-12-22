import { createFileRoute } from "@tanstack/react-router";
import { NascenteApp } from "@/game/ui";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <NascenteApp />;
}
