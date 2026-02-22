import { useUploadTrack } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/store/useTopographerStore";
import { useRef } from "react";
import { Upload, FileType } from "lucide-react";
import { toast } from "react-hot-toast";
import { useNavigate } from "@tanstack/react-router";

export function UploadSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { mutateAsync, isPending } = useUploadTrack();
  const { setTrackMetadata, setLoadingPhase } = useTopographerStore();

  const handleUpload = async (file: File) => {
    const processPromise = (async () => {
      setLoadingPhase("PROCESSING");
      const data = await mutateAsync(file);
      setTrackMetadata(data);
      navigate({ to: "/topographer/$id", params: { id: data.trackId } });
      return "Track uploaded. Building terrain...";
    })();

    toast.promise(processPromise, {
      loading: "Geometry Engine: Uploading GPX...",
      success: (msg) => msg,
      error: (err) => `Error: ${err.message || "Upload failed"}`,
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
