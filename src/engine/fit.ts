import { ParseError, type RawPoint } from "./parse";

const FIT_EPOCH = 631065600;
const SEMI = 180 / 2 ** 31;
const SPORTS: Record<number, string> = {
  1: "running", 2: "cycling", 5: "swimming", 11: "walking", 12: "cross-country skiing",
  13: "alpine skiing", 14: "snowboarding", 15: "rowing", 16: "mountaineering", 17: "hiking",
  37: "stand-up paddling", 41: "kayaking",
};

interface Def {
  little: boolean;
  global: number;
  size: number;
  fields: { num: number; size: number; at: number }[];
}

/** Minimal Garmin FIT decoder: just the record, event and session messages. */
export function parseFit(bytes: Uint8Array): { segments: RawPoint[][]; sport: string | null } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const defs = new Map<number, Def>();
  const segments: RawPoint[][] = [[]];
  let sport: string | null = null;
  let lastTime = 0;
  let pos = bytes[0];
  const end = Math.min(bytes.length, pos + view.getUint32(4, true));

  const read = (d: Def, at: number, num: number): number => {
    const f = d.fields.find((x) => x.num === num);
    if (!f) return NaN;
    const o = at + f.at;
    if (f.size === 1) {
      const v = bytes[o];
      return v === 0xff ? NaN : v;
    }
    if (f.size === 2) {
      const v = view.getUint16(o, d.little);
      return v === 0xffff ? NaN : v;
    }
    const v = view.getUint32(o, d.little);
    return v === 0xffffffff ? NaN : v;
  };
  const position = (d: Def, at: number, num: number): number => {
    const f = d.fields.find((x) => x.num === num);
    if (!f || f.size !== 4) return NaN;
    const v = view.getInt32(at + f.at, d.little);
    return v === 0x7fffffff ? NaN : v * SEMI;
  };

  try {
    while (pos < end) {
      const h = bytes[pos++];
      const compressed = (h & 0x80) !== 0;
      const local = compressed ? (h >> 5) & 3 : h & 15;
      if (!compressed && h & 0x40) {
        const little = bytes[pos + 1] === 0;
        const global = view.getUint16(pos + 2, little);
        const count = bytes[pos + 4];
        pos += 5;
        const def: Def = { little, global, size: 0, fields: [] };
        for (let i = 0; i < count; i++, pos += 3) {
          def.fields.push({ num: bytes[pos], size: bytes[pos + 1], at: def.size });
          def.size += bytes[pos + 1];
        }
        if (h & 0x20) {
          const dev = bytes[pos++];
          for (let i = 0; i < dev; i++, pos += 3) def.size += bytes[pos + 1];
        }
        defs.set(local, def);
        continue;
      }
      const d = defs.get(local);
      if (!d) throw new Error("undefined message");
      const at = pos;
      pos += d.size;
      let time = read(d, at, 253);
      if (compressed) {
        const off = h & 31;
        time = (lastTime & ~31) + off + (off < (lastTime & 31) ? 32 : 0);
      }
      if (time) lastTime = time;
      if (d.global === 20) {
        const lat = position(d, at, 0);
        const lon = position(d, at, 1);
        if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
        const enhanced = read(d, at, 78);
        const alt = Number.isNaN(enhanced) ? read(d, at, 2) : enhanced;
        segments[segments.length - 1].push({
          lat, lon, ele: alt / 5 - 500, time: time + FIT_EPOCH, hr: read(d, at, 3),
        });
      } else if (d.global === 21) {
        // Timer stop: resume in a new segment.
        const type = read(d, at, 1);
        if (read(d, at, 0) === 0 && (type === 1 || type === 4) && segments[segments.length - 1].length)
          segments.push([]);
      } else if (d.global === 18 || d.global === 12) {
        const s = read(d, at, d.global === 18 ? 5 : 0);
        sport ??= SPORTS[s] ?? null;
      }
    }
  } catch {
    // Watches that died mid-activity leave a truncated tail; keep what we have.
    if (!segments.some((s) => s.length > 1)) throw new ParseError("This FIT file is damaged.");
  }
  return { segments: joinShortPauses(segments), sport };
}

/** Auto-pause splits a ride at every traffic light; rejoin when nothing moved. */
function joinShortPauses(segments: RawPoint[][]): RawPoint[][] {
  const out: RawPoint[][] = [];
  for (const s of segments) {
    const prev = out[out.length - 1];
    const a = prev?.[prev.length - 1];
    const b = s[0];
    if (a && b && Math.hypot(a.lat - b.lat, a.lon - b.lon) < 0.001) for (const p of s) prev.push(p);
    else out.push(s.slice());
  }
  return out;
}
