import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Units } from "./format";

interface Prefs {
  units: Units;
  setUnits: (u: Units) => void;
}

const imperial = typeof navigator !== "undefined" && /^en-(US|LR)$/.test(navigator.language);

export const usePrefs = create<Prefs>()(
  persist((set) => ({ units: imperial ? "imperial" : "metric", setUnits: (units) => set({ units }) }), {
    name: "topographer-prefs",
  }),
);
