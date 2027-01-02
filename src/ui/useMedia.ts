import { useSyncExternalStore } from "react";

/** Matches the `wide` variant in styles/index.css: room for the settings beside the model. */
export const WIDE = "(min-width: 1024px), (orientation: landscape) and (max-height: 540px)";

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const m = matchMedia(query);
      m.addEventListener("change", changed);
      return () => m.removeEventListener("change", changed);
    },
    () => matchMedia(query).matches,
  );
}
