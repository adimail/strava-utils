import { createFileRoute, Link } from "@tanstack/react-router";
import { TopographerScene } from "@/topographer/canvas/Scene";
import { useTopographerStore } from "@/store/useTopographerStore";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api";
import { TrackMetadata } from "@/services/geometry";
import { useEffect } from "react";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";

export const Route = createFileRoute("/(topographer)/topographer/$id")({
  component: TopographerIdPage,
});

function TopographerIdPage() {
  const { id } = Route.useParams();
  const { setTrackMetadata, trackId, loadingPhase } = useTopographerStore();

  const { data, isLoading, error } = useQuery({
    queryKey: ["geometry", "track", id],
    queryFn: () => apiFetch<TrackMetadata>(`/tracks/${id}`),
    retry: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (data && data.trackId !== trackId) {
      setTrackMetadata(data);
    }
  }, [data, trackId, setTrackMetadata]);

  if (isLoading && loadingPhase === "IDLE") {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-background text-text-secondary">
        <Loader2 className="w-8 h-8 animate-spin mb-4 text-brand" />
        <p className="font-mono text-[10px] uppercase tracking-[0.2em]">
          Syncing Geospatial Context...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-background p-6">
        <div className="w-full max-w-md bg-surface border border-border rounded-2xl p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-error/10 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="text-error w-8 h-8" />
          </div>
          <div>
            <h2 className="text-white text-xl font-bold mb-2">
              Track Not Found
            </h2>
            <p className="text-text-secondary text-sm">
              This exploration ID does not exist or has expired.
            </p>
          </div>
          <Link to="/topographer">
            <Button variant="secondary" className="w-full">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <TopographerScene />
      <div className="absolute top-4 left-4 pointer-events-none opacity-40">
        <div className="text-[10px] text-brand uppercase font-bold tracking-[0.2em]">
          User Perspective
        </div>
        <div className="text-[10px] text-white/50">(1) Scene Collection</div>
      </div>
    </>
  );
}
