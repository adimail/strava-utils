import { strToU8, zipSync } from "fflate";
import { bake, type BakeParams } from "../mesh";
import { toLinear } from "../themes";
import type { LayerGeometry } from "../types";

/** One printable body. `color` is sRGB hex; `colors` overrides it per vertex. */
export interface Part {
  name: string;
  color: string;
  layer: LayerGeometry;
  bake: BakeParams;
  /** sRGB, three floats per vertex. */
  colors?: Float32Array;
}

interface Solid {
  name: string;
  color: string;
  /** Model space: mm, Y up. */
  pos: Float32Array;
  index: Uint32Array;
  colors?: Float32Array;
}

/** Bake heights, then drop vertices no triangle uses. */
export function solidify(parts: Part[]): Solid[] {
  return parts
    .filter((p) => p.layer.index.length)
    .map((p) => ({ name: p.name, color: p.color, pos: bake(p.layer, p.bake), index: p.layer.index, colors: p.colors }));
}

const concat = (chunks: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(chunks.reduce((a, c) => a + c.length, 0));
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
};

/** Binary STL, millimetres, Z up. */
export function toStl(solids: Solid[]): Uint8Array {
  const count = solids.reduce((a, s) => a + s.index.length / 3, 0);
  const out = new Uint8Array(84 + count * 50), view = new DataView(out.buffer);
  out.set(strToU8("Topographer - units: mm"), 0);
  let o = 84, written = 0;
  for (const { pos, index } of solids)
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
      // (x, y, z) -> (x, -z, y)
      const ax = pos[a], ay = -pos[a + 2], az = pos[a + 1];
      const bx = pos[b], by = -pos[b + 2], bz = pos[b + 1];
      const cx = pos[c], cy = -pos[c + 2], cz = pos[c + 1];
      const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
      const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const l = Math.hypot(nx, ny, nz);
      if (!l) continue;
      for (const v of [nx / l, ny / l, nz / l, ax, ay, az, bx, by, bz, cx, cy, cz]) {
        view.setFloat32(o, v, true);
        o += 4;
      }
      o += 2;
      written++;
    }
  view.setUint32(80, written, true);
  return out.slice(0, 84 + written * 50);
}

const f = (v: number) => String(Math.round(v * 1e4) / 1e4);
const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 3MF: real units, named parts and one colour per part for multi-material. */
export function to3mf(solids: Solid[], title: string): Uint8Array {
  const body: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">`,
    `<metadata name="Title">${xml(title)}</metadata><metadata name="Application">Topographer</metadata><resources><basematerials id="1">`,
    ...solids.map((s) => `<base name="${xml(s.name)}" displaycolor="${s.color.toUpperCase()}FF"/>`),
    "</basematerials>",
  ];
  solids.forEach((s, k) => {
    body.push(`<object id="${k + 2}" name="${xml(s.name)}" type="model" pid="1" pindex="${k}"><mesh><vertices>`);
    let buf = "";
    for (let i = 0; i < s.pos.length; i += 3) {
      buf += `<vertex x="${f(s.pos[i])}" y="${f(-s.pos[i + 2])}" z="${f(s.pos[i + 1])}"/>`;
      if (buf.length > 1e6) { body.push(buf); buf = ""; }
    }
    body.push(buf, "</vertices><triangles>");
    buf = "";
    for (let i = 0; i < s.index.length; i += 3) {
      buf += `<triangle v1="${s.index[i]}" v2="${s.index[i + 1]}" v3="${s.index[i + 2]}"/>`;
      if (buf.length > 1e6) { body.push(buf); buf = ""; }
    }
    body.push(buf, "</triangles></mesh></object>");
  });
  const root = solids.length + 2;
  body.push(
    `<object id="${root}" name="${xml(title)}" type="model"><components>`,
    ...solids.map((_, k) => `<component objectid="${k + 2}"/>`),
    `</components></object></resources><build><item objectid="${root}"/></build></model>`,
  );
  return zipSync({
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`),
    "3D/3dmodel.model": concat(body.map((s) => strToU8(s))),
  }, { level: 4 });
}

/** OBJ + MTL in a zip. */
export function toObj(solids: Solid[], base: string): Uint8Array {
  const body: string[] = [`# Topographer, units: mm, Y up\nmtllib ${base}.mtl\n`];
  let first = 1;
  for (const s of solids) {
    body.push(`o ${s.name}\nusemtl ${s.name}\n`);
    let buf = "";
    for (let i = 0; i < s.pos.length; i += 3) {
      buf += `v ${f(s.pos[i])} ${f(s.pos[i + 1])} ${f(s.pos[i + 2])}`;
      if (s.colors) buf += ` ${f(s.colors[i])} ${f(s.colors[i + 1])} ${f(s.colors[i + 2])}`;
      buf += "\n";
      if (buf.length > 1e6) { body.push(buf); buf = ""; }
    }
    for (let i = 0; i < s.index.length; i += 3) {
      buf += `f ${s.index[i] + first} ${s.index[i + 1] + first} ${s.index[i + 2] + first}\n`;
      if (buf.length > 1e6) { body.push(buf); buf = ""; }
    }
    body.push(buf);
    first += s.pos.length / 3;
  }
  const mtl = solids.map((s) => `newmtl ${s.name}\nKd ${rgb(s.color).map((c) => f(c / 255)).join(" ")}\nNs 10\n`).join("\n");
  return zipSync({ [`${base}.obj`]: concat(body.map((s) => strToU8(s))), [`${base}.mtl`]: strToU8(mtl) }, { level: 4 });
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Binary PLY with vertex colours, Z up. */
export function toPly(solids: Solid[]): Uint8Array {
  const nv = solids.reduce((a, s) => a + s.pos.length / 3, 0);
  const nf = solids.reduce((a, s) => a + s.index.length / 3, 0);
  const head = strToU8(`ply\nformat binary_little_endian 1.0\ncomment Topographer, units: mm\nelement vertex ${nv}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face ${nf}\nproperty list uchar uint vertex_indices\nend_header\n`);
  const out = new Uint8Array(head.length + nv * 15 + nf * 13), view = new DataView(out.buffer);
  out.set(head);
  let o = head.length;
  for (const s of solids) {
    const flat = rgb(s.color);
    for (let i = 0; i < s.pos.length; i += 3, o += 15) {
      view.setFloat32(o, s.pos[i], true);
      view.setFloat32(o + 4, -s.pos[i + 2], true);
      view.setFloat32(o + 8, s.pos[i + 1], true);
      for (let k = 0; k < 3; k++) out[o + 12 + k] = s.colors ? Math.round(s.colors[i + k] * 255) : flat[k];
    }
  }
  let first = 0;
  for (const s of solids) {
    for (let i = 0; i < s.index.length; i += 3, o += 13) {
      out[o] = 3;
      for (let k = 0; k < 3; k++) view.setUint32(o + 1 + k * 4, s.index[i + k] + first, true);
    }
    first += s.pos.length / 3;
  }
  return out;
}

/** glTF binary. Real-world size (metres), Y up, one node per part. */
export function toGlb(solids: Solid[], title: string): Uint8Array {
  const views: object[] = [], accessors: object[] = [], chunks: Uint8Array[] = [];
  let length = 0;
  const push = (data: Float32Array | Uint32Array, target: number, accessor: object) => {
    chunks.push(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    views.push({ buffer: 0, byteOffset: length, byteLength: data.byteLength, target });
    length += data.byteLength;
    return accessors.push({ bufferView: views.length - 1, ...accessor }) - 1;
  };
  const meshes = solids.map((s, material) => {
    const pos = s.pos.map((v) => v / 1000);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i++) {
      min[i % 3] = Math.min(min[i % 3], pos[i]);
      max[i % 3] = Math.max(max[i % 3], pos[i]);
    }
    const attributes: Record<string, number> = {
      POSITION: push(pos, 34962, { componentType: 5126, count: pos.length / 3, type: "VEC3", min, max }),
    };
    if (s.colors) attributes.COLOR_0 = push(s.colors.map(toLinear), 34962, { componentType: 5126, count: pos.length / 3, type: "VEC3" });
    const indices = push(s.index, 34963, { componentType: 5125, count: s.index.length, type: "SCALAR" });
    return { name: s.name, primitives: [{ attributes, indices, material }] };
  });
  const json = {
    asset: { version: "2.0", generator: "Topographer" },
    scene: 0,
    scenes: [{ name: title, nodes: solids.map((_, i) => i) }],
    nodes: solids.map((s, i) => ({ name: s.name, mesh: i })),
    meshes,
    // No normals on purpose: viewers must then flat-shade, which suits solids.
    materials: solids.map((s) => ({
      name: s.name,
      pbrMetallicRoughness: {
        baseColorFactor: s.colors ? [1, 1, 1, 1] : [...rgb(s.color).map((c) => toLinear(c / 255)), 1],
        metallicFactor: 0, roughnessFactor: 0.85,
      },
    })),
    accessors, bufferViews: views, buffers: [{ byteLength: length }],
  };
  const text = strToU8(JSON.stringify(json));
  const jl = Math.ceil(text.length / 4) * 4;
  const out = new Uint8Array(12 + 8 + jl + 8 + length), view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, out.length, true);
  view.setUint32(12, jl, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.fill(0x20, 20, 20 + jl);
  out.set(text, 20);
  view.setUint32(20 + jl, length, true);
  view.setUint32(24 + jl, 0x004e4942, true);
  let o = 28 + jl;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

/** A separate STL per part, all sharing one origin so they line up. */
export const toStlParts = (solids: Solid[]): Uint8Array =>
  zipSync(Object.fromEntries(solids.map((s) => [`${s.name}.stl`, toStl([s])])), { level: 4 });
