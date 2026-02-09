import { useUploadTrack } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/features/topographer/store/useTopographerStore";
import { useRef } from "react";

export function UploadSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const { mutateAsync, isPending } = useUploadTrack();
  const setTrackMetadata = useTopographerStore((s) => s.setTrackMetadata);

  const handleUpload = async (file: File) => {
    try {
      const data = await mutateAsync(file);
      setTrackMetadata(data);
    } catch (e) {
      console.error("Upload failed", e);
    }
  };

  return (
    <div className="space-y-3">
      <h3 className="text-xs font-bold uppercase text-white/40">Upload GPX</h3>

      <input
        type="file"
        accept=".gpx"
        ref={fileRef}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUpload(file);
        }}
      />

      <button
        onClick={() => fileRef.current?.click()}
        disabled={isPending}
        className="w-full py-3 rounded-xl bg-brand text-black font-bold hover:opacity-90 transition"
      >
        {isPending ? "Uploading..." : "Select GPX"}
      </button>
    </div>
  );
}
