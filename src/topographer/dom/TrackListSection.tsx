import { useTracksList, useDeleteTrack } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/store/useTopographerStore";
import { Clock, Trash2, MapPin } from "lucide-react";
import { apiFetch } from "@/api";
import { TrackMetadata } from "@/services/geometry";
import { toast } from "react-hot-toast";

export function TrackListSection() {
  const { data, isLoading } = useTracksList();
  const { mutate: deleteMutate } = useDeleteTrack();
  const setTrackMetadata = useTopographerStore((s) => s.setTrackMetadata);

  const tracks = data?.tracks ?? [];

  const handleLoadTrack = async (id: string) => {
    const loadTask = (async () => {
      const trackData = await apiFetch<TrackMetadata>(`/tracks/${id}`);
      setTrackMetadata(trackData);

      if (trackData.status === "processing") {
        return new Promise((resolve, reject) => {
          const check = async () => {
            try {
              const updated = await apiFetch<TrackMetadata>(`/tracks/${id}`);
              if (updated.status === "ready") {
                setTrackMetadata(updated);
                resolve("Terrain data ready.");
              } else if (updated.status === "error") {
                reject("Processing failed.");
              } else {
                setTimeout(check, 2000);
              }
            } catch (e) {
              reject(e);
            }
          };
          check();
        });
      }
      return "Track loaded.";
    })();

    toast.promise(loadTask, {
      loading: "Opening exploration...",
      success: (m) => m as string,
      error: "Could not load track.",
    });
  };

  if (isLoading)
    return <div className="animate-pulse h-20 bg-white/5 rounded-xl" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 px-1">
        <Clock className="w-3 h-3 text-white/20" />
        <h3 className="text-[10px] font-bold uppercase text-white/30 tracking-widest">
          Recent Explorations
        </h3>
      </div>

      <div className="space-y-2 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
        {tracks.length === 0 ? (
          <p className="text-[10px] text-white/20 text-center py-4 italic">
            No saved tracks found
          </p>
        ) : (
          tracks.map((t) => (
            <div
              key={t.trackId}
              className="group flex items-center justify-between bg-white/5 hover:bg-white/10 p-3 rounded-xl border border-white/5 transition-all cursor-pointer"
              onClick={() => handleLoadTrack(t.trackId)}
            >
              <div className="flex items-center gap-3">
                <MapPin className="w-3.5 h-3.5 text-white/20 group-hover:text-brand transition-colors" />
                <div className="flex flex-col">
                  <span className="text-xs font-medium truncate max-w-[140px]">
                    {t.name}
                  </span>
                  <span className="text-[9px] text-white/20 font-mono">
                    {new Date(t.uploadedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteMutate(t.trackId);
                }}
                className="p-1.5 opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400/60 hover:text-red-400 rounded-md transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
