import * as THREE from "three";

/**
 * Writes a binary STL from an array of BufferGeometries.
 *
 * Axis convention fix — Three.js (Y-up) → STL/Blender (Z-up):
 *   X  →  X
 *   Y  →  Z   (Three.js "up" becomes Blender "up")
 *   Z  →  -Y  (Three.js depth axis, negated)
 *
 * Swapping two axes preserves winding order, so normals stay correct.
 */
export function exportToSTL(
  geometries: THREE.BufferGeometry[],
  filename: string = "terrain.stl",
): void {
  // Remap one vertex from Three.js space to STL/Blender space
  const toSTL = (x: number, y: number, z: number): THREE.Vector3 =>
    new THREE.Vector3(x, z, -y);

  const triangles: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [];

  for (const geo of geometries) {
    const posAttr = geo.getAttribute("position") as THREE.BufferAttribute;
    if (!posAttr) continue;

    const v = (i: number) =>
      toSTL(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));

    if (geo.index) {
      const idx = geo.index.array;
      for (let i = 0; i < idx.length; i += 3) {
        triangles.push([v(idx[i]), v(idx[i + 1]), v(idx[i + 2])]);
      }
    } else {
      for (let i = 0; i < posAttr.count; i += 3) {
        triangles.push([v(i), v(i + 1), v(i + 2)]);
      }
    }
  }

  if (triangles.length === 0) throw new Error("No triangles to export.");

  const buffer = new ArrayBuffer(80 + 4 + triangles.length * 50);
  const view = new DataView(buffer);

  const header = "TerrainGen STL Export";
  for (let i = 0; i < 80; i++) {
    view.setUint8(i, i < header.length ? header.charCodeAt(i) : 0);
  }
  view.setUint32(80, triangles.length, true);

  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();
  let off = 84;

  for (const [v0, v1, v2] of triangles) {
    e1.subVectors(v1, v0);
    e2.subVectors(v2, v0);
    n.crossVectors(e1, e2).normalize();

    view.setFloat32(off, n.x, true);
    off += 4;
    view.setFloat32(off, n.y, true);
    off += 4;
    view.setFloat32(off, n.z, true);
    off += 4;
    view.setFloat32(off, v0.x, true);
    off += 4;
    view.setFloat32(off, v0.y, true);
    off += 4;
    view.setFloat32(off, v0.z, true);
    off += 4;
    view.setFloat32(off, v1.x, true);
    off += 4;
    view.setFloat32(off, v1.y, true);
    off += 4;
    view.setFloat32(off, v1.z, true);
    off += 4;
    view.setFloat32(off, v2.x, true);
    off += 4;
    view.setFloat32(off, v2.y, true);
    off += 4;
    view.setFloat32(off, v2.z, true);
    off += 4;
    view.setUint16(off, 0, true);
    off += 2;
  }

  const blob = new Blob([buffer], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TerrainExportParams {
  elevationData: Float32Array;
  dimWidth: number;
  dimHeight: number;
  resolution: number;
  exaggeration: number;
  verticalExaggeration: number;
  minElevation: number;
  visualScale: number;
}

export interface RouteExportParams {
  routePath: { x: number; y: number }[];
  elevationData: Float32Array;
  dimWidth: number;
  dimHeight: number;
  resolution: number;
  exaggeration: number;
  verticalExaggeration: number;
  routeWidth: number;
  routeHeight: number;
  minElevation: number;
  visualScale: number;
}

// ─── Print scaling ────────────────────────────────────────────────────────────

/**
 * STL files are conventionally in millimetres.
 * This function computes a uniform scale factor so the largest XZ footprint
 * dimension of the terrain equals `targetMm` (default 150 mm = 15 cm), then
 * applies it in-place to every geometry's position buffer.
 *
 * @param geometries  Array of BufferGeometries to rescale (mutated in place).
 * @param dimWidth    Unscaled terrain width  (metadata.dimensions.width).
 * @param dimHeight   Unscaled terrain height (metadata.dimensions.height).
 * @param visualScale The visualScale already baked into the geometries.
 * @param targetMm    Desired longest base dimension in millimetres (default 150).
 */
export function rescaleGeometriesToPrintSize(
  geometries: THREE.BufferGeometry[],
  dimWidth: number,
  dimHeight: number,
  visualScale: number,
  targetMm: number = 150,
): void {
  // The terrain base spans (dimWidth * visualScale) × (dimHeight * visualScale)
  // in Three.js units.  We want the larger of those two to map to targetMm.
  const largestThreeJsUnit = Math.max(dimWidth, dimHeight) * visualScale;
  const printScale = targetMm / largestThreeJsUnit;

  for (const geo of geometries) {
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(
        i,
        pos.getX(i) * printScale,
        pos.getY(i) * printScale,
        pos.getZ(i) * printScale,
      );
    }
    pos.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeVertexNormals();
  }
}

// ─── Terrain solid ────────────────────────────────────────────────────────────

/**
 * Rebuilds the full CLOSED terrain solid (top + flat bottom + 4 side walls)
 * using the exact same math as Terrain.tsx, so the export matches the viewport.
 */
export function buildTerrainSolid(
  p: TerrainExportParams,
): THREE.BufferGeometry {
  const {
    elevationData,
    resolution,
    exaggeration,
    verticalExaggeration,
    minElevation,
    visualScale,
  } = p;

  const width = p.dimWidth * visualScale;
  const height = p.dimHeight * visualScale;
  const stepX = width / (resolution - 1);
  const stepZ = height / (resolution - 1);
  const originX = -width / 2;
  const originZ = height / 2;
  const floorY = 0;

  const scaledY = (rawEle: number) =>
    (exaggeration + (rawEle - minElevation) * verticalExaggeration) *
    visualScale;

  const verts: number[] = [];
  const indices: number[] = [];

  // ── Top surface ─────────────────────────────────────────────────────────────
  const TOP = 0;
  for (let row = 0; row < resolution; row++) {
    for (let col = 0; col < resolution; col++) {
      const rawEle = elevationData[row * resolution + col] || minElevation;
      verts.push(
        originX + col * stepX,
        scaledY(rawEle),
        -(originZ - row * stepZ),
      );
    }
  }
  for (let row = 0; row < resolution - 1; row++) {
    for (let col = 0; col < resolution - 1; col++) {
      const a = TOP + row * resolution + col;
      const b = TOP + (row + 1) * resolution + col;
      const c = TOP + (row + 1) * resolution + (col + 1);
      const d = TOP + row * resolution + (col + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  // ── Bottom face (flat, reversed winding = faces down) ───────────────────────
  const BOT = verts.length / 3;
  for (let row = 0; row < resolution; row++) {
    for (let col = 0; col < resolution; col++) {
      verts.push(originX + col * stepX, floorY, -(originZ - row * stepZ));
    }
  }
  for (let row = 0; row < resolution - 1; row++) {
    for (let col = 0; col < resolution - 1; col++) {
      const a = BOT + row * resolution + col;
      const b = BOT + (row + 1) * resolution + col;
      const c = BOT + (row + 1) * resolution + (col + 1);
      const d = BOT + row * resolution + (col + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  // ── Side walls: emit 2 verts (top, floor) per edge point ────────────────────
  const addWall = (edgeTopIdxs: number[], reverse: boolean) => {
    const base = verts.length / 3;
    for (const ti of edgeTopIdxs) {
      verts.push(verts[ti * 3], verts[ti * 3 + 1], verts[ti * 3 + 2]); // top
      verts.push(verts[ti * 3], floorY, verts[ti * 3 + 2]); // bottom
    }
    for (let i = 0; i < edgeTopIdxs.length - 1; i++) {
      const tl = base + i * 2,
        tr = base + (i + 1) * 2;
      const bl = base + i * 2 + 1,
        br = base + (i + 1) * 2 + 1;
      if (reverse) indices.push(tl, bl, tr, bl, br, tr);
      else indices.push(tl, tr, bl, tr, br, bl);
    }
  };

  const north: number[] = [],
    south: number[] = [],
    west: number[] = [],
    east: number[] = [];
  for (let col = 0; col < resolution; col++) {
    north.push(TOP + col);
    south.push(TOP + (resolution - 1) * resolution + col);
  }
  for (let row = 0; row < resolution; row++) {
    west.push(TOP + row * resolution);
    east.push(TOP + row * resolution + (resolution - 1));
  }
  addWall(north, false);
  addWall(south, true);
  addWall(west, true);
  addWall(east, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ─── Route solid ─────────────────────────────────────────────────────────────

/**
 * Rebuilds the route as a fully closed ribbon solid.
 */
export function buildRouteSolid(
  p: RouteExportParams,
): THREE.BufferGeometry | null {
  const {
    routePath,
    elevationData,
    resolution,
    exaggeration,
    verticalExaggeration,
    routeWidth,
    routeHeight,
    minElevation,
    visualScale,
  } = p;
  const dimWidth = p.dimWidth;
  const dimHeight = p.dimHeight;

  if (routePath.length < 2) return null;

  const scaledY = (rawEle: number) =>
    (exaggeration + (rawEle - minElevation) * verticalExaggeration) *
    visualScale;

  const sampleEle = (px: number, py: number) => {
    const gridX = ((px + dimWidth / 2) / dimWidth) * (resolution - 1);
    const gridY = ((dimHeight / 2 - py) / dimHeight) * (resolution - 1);
    const x0 = Math.floor(gridX),
      x1 = Math.min(x0 + 1, resolution - 1);
    const y0 = Math.floor(gridY),
      y1 = Math.min(y0 + 1, resolution - 1);
    const tx = gridX - x0,
      ty = gridY - y0;
    const h00 = elevationData[y0 * resolution + x0] || minElevation;
    const h10 = elevationData[y0 * resolution + x1] || minElevation;
    const h01 = elevationData[y1 * resolution + x0] || minElevation;
    const h11 = elevationData[y1 * resolution + x1] || minElevation;
    return (
      (1 - tx) * (1 - ty) * h00 +
      tx * (1 - ty) * h10 +
      (1 - tx) * ty * h01 +
      tx * ty * h11
    );
  };

  const pts3D = routePath.map(
    ({ x, y }) =>
      new THREE.Vector3(
        x * visualScale,
        scaledY(sampleEle(x, y)) + 0.5,
        -y * visualScale,
      ),
  );

  const curve = new THREE.CatmullRomCurve3(pts3D, false, "centripetal", 0.5);
  const divisions = Math.max(pts3D.length * 2, 200);
  const spline = curve.getSpacedPoints(divisions);

  const verts: number[] = [];
  const indices: number[] = [];
  const UP = new THREE.Vector3(0, 1, 0);
  const halfW = routeWidth / 2;

  for (let i = 0; i <= divisions; i++) {
    const pt = spline[i];
    const tangent = curve.getTangentAt(i / divisions).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();

    const LB = pt.clone().sub(side.clone().multiplyScalar(halfW));
    const RB = pt.clone().add(side.clone().multiplyScalar(halfW));
    const LT = LB.clone().add(new THREE.Vector3(0, routeHeight, 0));
    const RT = RB.clone().add(new THREE.Vector3(0, routeHeight, 0));

    verts.push(LB.x, LB.y, LB.z);
    verts.push(RB.x, RB.y, RB.z);
    verts.push(LT.x, LT.y, LT.z);
    verts.push(RT.x, RT.y, RT.z);
  }

  for (let i = 0; i < divisions; i++) {
    const c = i * 4,
      nx = c + 4;
    indices.push(c + 2, c + 3, nx + 2, c + 3, nx + 3, nx + 2); // top
    indices.push(c + 0, nx + 0, c + 1, c + 1, nx + 0, nx + 1); // bottom
    indices.push(c + 0, c + 2, nx + 0, c + 2, nx + 2, nx + 0); // left
    indices.push(c + 1, nx + 1, c + 3, c + 3, nx + 1, nx + 3); // right
  }

  // End caps
  indices.push(0, 2, 1, 1, 2, 3);
  const E = divisions * 4;
  indices.push(E + 0, E + 1, E + 2, E + 1, E + 3, E + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
