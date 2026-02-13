import { useUploadTrack } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/store/useTopographerStore";
import { useRef } from "react";
import { Upload, FileType } from "lucide-react";
import { toast } from "react-hot-toast";
import { apiFetch } from "@/api";
import { TrackMetadata } from "@/services/geometry";

export function UploadSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const { mutateAsync, isPending } = useUploadTrack();
  const setTrackMetadata = useTopographerStore((s) => s.setTrackMetadata);

  const pollTrackStatus = async (trackId: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const check = async () => {
        try {
          const data = await apiFetch<TrackMetadata>(`/tracks/${trackId}`);
          if (data.status === "ready") {
            setTrackMetadata(data);
            resolve("Satellite elevation data acquired!");
          } else if (data.status === "error") {
            reject(new Error("Backend elevation processing failed."));
          } else {
            setTimeout(check, 2000); // Poll every 2 seconds
          }
        } catch (e) {
          reject(e);
        }
      };
      check();
    });
  };

  const handleUpload = async (file: File) => {
    const processPromise = (async () => {
      // 1. Initial Upload
      const data = await mutateAsync(file);
      setTrackMetadata(data);

      // 2. Return if already ready
      if (data.status === "ready") return "Track loaded successfully.";

      // 3. Poll if processing
      return await pollTrackStatus(data.trackId);
    })();

    toast.promise(processPromise, {
      loading: "Backend: Fetching satellite elevations...",
      success: (msg) => msg,
      error: (err) => `Error: ${err.message || "Failed to process track"}`,
    });
  };

  return (
    <div className="space-y-4">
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

      <div
        onClick={() => !isPending && fileRef.current?.click()}
        className={`relative group cursor-pointer border-2 border-dashed rounded-2xl p-8 transition-all duration-300 flex flex-col items-center gap-4 ${
          isPending
            ? "border-brand/20 bg-brand/5 cursor-wait"
            : "border-white/10 hover:border-brand/40 hover:bg-white/5"
        }`}
      >
        <div
          className={`p-4 rounded-full transition-transform duration-500 ${isPending ? "bg-brand/20 animate-pulse" : "bg-white/5 group-hover:scale-110"}`}
        >
          {isPending ? (
            <FileType className="w-8 h-8 text-brand" />
          ) : (
            <Upload className="w-8 h-8 text-white/20 group-hover:text-brand" />
          )}
        </div>
        <div className="text-center">
          <p className="text-sm font-bold">
            {isPending ? "Analyzing GPX..." : "Drop GPX here"}
          </p>
          <p className="text-[10px] text-white/30 uppercase tracking-widest mt-1">
            or click to browse
          </p>
        </div>
      </div>
    </div>
  );
}
