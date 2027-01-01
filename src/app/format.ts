import type { Stats } from "@/engine/types";

export type Units = "metric" | "imperial";

export const km = (m: number, u: Units) => {
  const v = u === "metric" ? m / 1000 : m / 1609.344;
  return `${v.toFixed(v < 100 ? 1 : 0)} ${u === "metric" ? "km" : "mi"}`;
};
export const metres = (m: number, u: Units) =>
  `${Math.round(u === "metric" ? m : m / 0.3048).toLocaleString("en-US")} ${u === "metric" ? "m" : "ft"}`;

export function duration(s: number): string {
  const t = Math.round(s), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m ${String(t % 60).padStart(2, "0")}s`;
}

export function speed(mps: number, u: Units, sport?: string | null): string {
  if (/run|walk|hik|trail/i.test(sport ?? "") && mps > 0.2) {
    const s = Math.round((u === "metric" ? 1000 : 1609.344) / mps);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} /${u === "metric" ? "km" : "mi"}`;
  }
  return `${(mps * (u === "metric" ? 3.6 : 2.236936)).toFixed(1)} ${u === "metric" ? "km/h" : "mph"}`;
}

export const date = (unix: number) =>
  new Date(unix * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export const summary = (s: Stats, u: Units) => `${km(s.distance, u)}  ·  ${metres(s.gain, u)} up`;

export const bytes = (n: number) =>
  n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1)} MB`;

export const slug = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60) || "route";
