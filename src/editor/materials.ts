import * as THREE from "three";

/** Shared by every part, so one write moves the whole model in step. */
export const uniforms = {
  uBase: { value: 5 },
  uVertical: { value: 0 },
  /** Contour spacing in ground mm; 0 turns the lines off. */
  uContour: { value: 0 },
  uContourInk: { value: new THREE.Color(0x000000) },
  /** Half the width of drawn lines, in device pixels. */
  uLine: { value: 0.5 },
};

export const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Short transitions, advanced by the viewer's frame loop. A new one replaces the old one on the same key. */
const fades = new Map<object, { at: number; seconds: number; step: (k: number) => void }>();
export function fade(key: object, seconds: number, step: (k: number) => void) {
  step(still ? 1 : 0);
  if (still) fades.delete(key);
  else fades.set(key, { at: 0, seconds, step });
}
export const stopFade = (key: object) => fades.delete(key);
/** Move every transition on by `dt` seconds; `Infinity` finishes them. True while any are running. */
export function advanceFades(dt: number): boolean {
  const any = fades.size > 0;
  for (const [key, f] of fades) {
    f.at = Math.min(1, f.at + dt / f.seconds);
    f.step(1 - (1 - f.at) ** 3);
    if (f.at === 1) fades.delete(key);
  }
  return any;
}

const HEAD = `
attribute float offset;
uniform float uBase;
uniform float uVertical;
uniform float uRaise;
#ifdef USE_COLOR
attribute vec3 before;
uniform float uBlend;
#endif
varying float vGround;
`;
// Mirrors bakeHeight() in engine/mesh.ts: what you see is what you print.
const BEGIN = `
vec3 transformed = vec3(position.x, max(0.0, uBase + position.y * uVertical + (offset > 0.0 ? offset * uRaise : offset)), position.z);
vGround = position.y;
`;

function patch<T extends THREE.Material>(material: T, raise: { value: number }, blend: { value: number }, contours = false): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uRaise: raise, uBlend: blend });
    shader.vertexShader = HEAD + shader.vertexShader
      .replace("#include <begin_vertex>", BEGIN)
      // Vertex colours cross-fade from the previous theme on the GPU.
      .replace("#include <color_vertex>", "#ifdef USE_COLOR\nvColor = mix(before, color, uBlend);\n#endif")
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = normalize(vec3(objectNormal.x, objectNormal.y / max(uVertical, 0.001), objectNormal.z));");
    if (contours)
      shader.fragmentShader = `uniform float uContour;\nuniform vec3 uContourInk;\nvarying float vGround;\n${shader.fragmentShader}`.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if (uContour > 0.0) {
          float line = vGround / uContour;
          float width = max(fwidth(line), 1e-5);
          float minor = 1.0 - smoothstep(0.6, 1.5, abs(fract(line - 0.5) - 0.5) / width);
          float major = 1.0 - smoothstep(1.0, 2.0, abs(fract(line / 5.0 - 0.5) - 0.5) / (width / 5.0));
          // Fade out where lines would merge into a solid patch.
          float clear = 1.0 - smoothstep(0.25, 0.6, width);
          diffuseColor.rgb = mix(diffuseColor.rgb, uContourInk, max(minor * 0.35 * clear, major * 0.6));
        }`);
  };
  material.customProgramCacheKey = () => `topo-${contours}`;
  return material;
}

/** Distance rings and north-south, east-west hairlines on the floor. */
export const ringMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    // A hair above the floor, which depth precision cannot tell apart from far away.
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    uniforms: { uStep: { value: 50 }, uReach: { value: 300 }, uInk: { value: new THREE.Color() }, uLine: uniforms.uLine },
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      varying vec2 vAt; uniform float uStep; uniform float uReach; uniform float uLine; uniform vec3 uInk;
      void main() {
        float d = length(vAt), r = d / uStep, weight = uLine;
        float ring = (1.0 - smoothstep(weight - 0.5, weight + 0.5, abs(fract(r - 0.5) - 0.5) / fwidth(r))) * step(0.5, r);
        vec2 a = 1.0 - smoothstep(vec2(weight - 0.5), vec2(weight + 0.5), abs(vAt) / fwidth(vAt));
        float fade = 1.0 - smoothstep(uReach * 0.45, uReach, d);
        gl_FragColor = vec4(uInk, max(ring, max(a.x, a.y)) * fade * 0.34);
      }`,
  });

export interface PartMaterial {
  surface: THREE.MeshStandardMaterial;
  depth: THREE.MeshDepthMaterial;
  raise: { value: number };
  /** 0 shows the `before` vertex colours, 1 the current ones. */
  blend: { value: number };
}

/** Give a geometry new vertex colours, fading over from the ones it shows now. */
export function recolor(g: THREE.BufferGeometry, m: PartMaterial, next: Float32Array) {
  const now = g.getAttribute("color")?.array as Float32Array | undefined, old = g.getAttribute("before")?.array as Float32Array | undefined;
  const from = now && old ? now.map((v, i) => old[i] + (v - old[i]) * m.blend.value) : next;
  g.setAttribute("before", new THREE.BufferAttribute(from, 3));
  g.setAttribute("color", new THREE.BufferAttribute(next, 3));
  if (now) fade(m.blend, 0.5, (k) => {
    m.blend.value = k;
  });
  else m.blend.value = 1;
}

export function partMaterial(o: { smooth?: boolean; vertexColors?: boolean; contours?: boolean } = {}): PartMaterial {
  const raise = { value: 1 }, blend = { value: 1 };
  return {
    raise, blend,
    surface: patch(new THREE.MeshStandardMaterial({
      roughness: 0.88, metalness: 0, flatShading: !o.smooth, vertexColors: !!o.vertexColors,
      // Coplanar-ish layers: nudge the terrain back so overlays always win.
      polygonOffset: !!o.smooth, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    }), raise, blend, o.contours),
    depth: patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), raise, blend),
  };
}
