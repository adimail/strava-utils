import { useTracksList, useDeleteTrack } from "@/hooks/useGeometryBackend";
import { Link } from "@tanstack/react-router";
import { Clock, Trash2, MapPin, ChevronRight } from "lucide-react";

export function TrackListSection() {
  const { data, isLoading } = useTracksList();
  const { mutate: deleteMutate } = useDeleteTrack();
  const tracks = data?.tracks ?? [];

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
            <div key={t.trackId} className="group relative">
              <Link
                to="/topographer/$id"
                params={{ id: t.trackId }}
                className="flex items-center justify-between bg-white/5 hover:bg-white/10 p-3 rounded-xl border border-white/5 transition-all cursor-pointer block"
                activeProps={{ className: "border-brand/40 bg-brand/5" }}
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
                <ChevronRight className="w-3 h-3 text-white/10 group-hover:text-white/40 transition-colors" />
              </Link>
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  deleteMutate(t.trackId);
                }}
                className="absolute right-8 top-1/2 -translate-y-1/2 p-1.5 opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400/60 hover:text-red-400 rounded-md transition-all z-10"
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
