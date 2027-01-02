import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { create } from "zustand";
import { importFiles } from "./import";

interface Importer {
  busy: boolean;
  /** Goes up whenever routes were added, so the library knows to look again. */
  added: number;
  /** Resolves to the route to open, if there was exactly one. */
  add: (files: File[]) => Promise<string | null>;
}

export const useImporter = create<Importer>((set, get) => ({
  busy: false,
  added: 0,
  add: async (files) => {
    if (!files.length || get().busy) return null;
    set({ busy: true });
    const ids = await importFiles(files);
    set((s) => ({ busy: false, added: s.added + ids.length }));
    if (ids.length > 1) toast.success(`${ids.length} routes added`);
    return ids.length === 1 ? ids[0] : null;
  },
}));

/** Accepts files dropped anywhere in the app, the editor included. */
export function DropTarget() {
  const navigate = useNavigate();
  const [over, setOver] = useState(false);
  useEffect(() => {
    let depth = 0;
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const enter = (e: DragEvent) => { if (files(e)) { depth++; setOver(true); } };
    const leave = (e: DragEvent) => { if (files(e) && --depth <= 0) { depth = 0; setOver(false); } };
    const hover = (e: DragEvent) => files(e) && e.preventDefault();
    const drop = async (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      const dropped = [...e.dataTransfer!.files];
      const id = await useImporter.getState().add(dropped);
      if (id) void navigate({ to: "/topographer/$id", params: { id } });
      else if (dropped.length > 1) void navigate({ to: "/" });
    };
    addEventListener("dragenter", enter);
    addEventListener("dragleave", leave);
    addEventListener("dragover", hover);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragenter", enter);
      removeEventListener("dragleave", leave);
      removeEventListener("dragover", hover);
      removeEventListener("drop", drop);
    };
  }, [navigate]);
  return over ? (
    <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-black/80 p-5 backdrop-blur-sm">
      <div className="grid size-full place-items-center rounded-2xl border border-brand"><p className="text-[clamp(1.75rem,4vw,3rem)] tracking-tight">Drop to import</p></div>
    </div>
  ) : null;
}
