import { useTracksList, useDeleteTrack } from "@/hooks/useGeometryBackend";

export function TrackListSection() {
  const { data } = useTracksList();
  const { mutate } = useDeleteTrack();

  const tracks = data?.tracks ?? [];

  return (
    <div className="space-y-3">
      <h3 className="text-xs font-bold uppercase text-white/40">
        Saved Tracks
      </h3>

      <div className="space-y-2 max-h-40 overflow-y-auto">
        {tracks.map((t) => (
          <div
            key={t.trackId}
            className="flex justify-between text-xs bg-white/5 p-2 rounded"
          >
            <span>{t.name}</span>
            <button onClick={() => mutate(t.trackId)} className="text-red-400">
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
