import * as THREE from "three";

/**
 * Generates a Wavefront OBJ string from named geometries.
 * This format supports multiple named objects in a single file.
 */
export function generateOBJ(
  objects: Record<string, THREE.BufferGeometry>,
): string {
  let output = "# TerrainGen Export\n";
  let vertexOffset = 1;

  // Remap one vertex from Three.js space to OBJ/Blender space
  // Three.js (Y-up) -> Blender (Z-up):
  // X -> X
  // Y -> Z
  // Z -> -Y
  const toOBJ = (x: number, y: number, z: number) => ({
    x: x,
    y: z,
    z: -y,
  });

  for (const [name, geo] of Object.entries(objects)) {
    output += `o ${name}\n`;

    const posAttr = geo.getAttribute("position");
    if (!posAttr) continue;

    // 1. Write Vertices
    for (let i = 0; i < posAttr.count; i++) {
      const v = toOBJ(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      output += `v ${v.x.toFixed(6)} ${v.y.toFixed(6)} ${v.z.toFixed(6)}\n`;
    }

    // 2. Write Faces
    // OBJ indices are 1-based
    if (geo.index) {
      const idx = geo.index.array;
      for (let i = 0; i < idx.length; i += 3) {
        output += `f ${idx[i] + vertexOffset} ${idx[i + 1] + vertexOffset} ${
          idx[i + 2] + vertexOffset
        }\n`;
      }
    } else {
      for (let i = 0; i < posAttr.count; i += 3) {
        output += `f ${i + vertexOffset} ${i + 1 + vertexOffset} ${
          i + 2 + vertexOffset
        }\n`;
      }
    }

    vertexOffset += posAttr.count;
  }

  return output;
}
