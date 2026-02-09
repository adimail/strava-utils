import { createFileRoute } from "@tanstack/react-router";
import { TopographerScene } from "@/features/topographer/components/Scene";
import { TopographerControlPanel } from "@/components/topographer/TopographerControlPanel";

export const Route = createFileRoute("/(topographer)/topographer")({
  component: TopographerPage,
});

function TopographerPage() {
  return (
    <div className="w-full h-full relative bg-black">
      <TopographerControlPanel />
      <TopographerScene />
    </div>
  );
}
