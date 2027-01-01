import { asset } from "@/app/asset";

/**
 * The home page mountain: Mount Fuji from real elevation data, in low sunlight.
 * Plain WebGL2, so the page never waits for the 3D library the editor uses.
 */

const LAND_VERT = `#version 300 es
in vec3 position; in vec3 normal; in float sun;
uniform mat4 uView; uniform float uShift, uRise;
out vec3 vPos; out vec3 vNormal; out float vSun;
void main() {
  vec3 p = vec3(position.x, position.y * uRise, position.z);
  vPos = position; vNormal = normal; vSun = sun;
  gl_Position = uView * vec4(p, 1.);
  gl_Position.y += uShift * gl_Position.w;
}`;

const LAND_FRAG = `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNormal; in float vSun; out vec4 color;
uniform vec3 uPaper, uSun; uniform float uFade;
void main() {
  vec3 n = normalize(vNormal);
  float h = vPos.y, steep = 1. - n.y;
  vec3 land = mix(vec3(.05, .085, .075), vec3(.13, .12, .11), smoothstep(.12, .3, h));
  land = mix(land, vec3(.27, .2, .17), smoothstep(.26, .4, h));
  // Snow sits high and lets go of the steepest ribs.
  land = mix(land, vec3(.86, .89, .95), smoothstep(.37, .47, h - steep * .16));
  float key = max(dot(n, uSun), 0.) * vSun;
  vec3 lit = land * (key * vec3(2.5, 1.62, 1.05) + vec3(.2, .28, .46) * (.55 + .45 * n.y));
  float line = h / .031, w = fwidth(line);
  lit += lit * .28 * (1. - smoothstep(.4, 1.4, abs(fract(line - .5) - .5) / w)) * (1. - smoothstep(.2, .5, w));
  lit = pow(lit / (lit + .62) * 1.35, vec3(1. / 2.2));
  float edge = 1. - smoothstep(.38, .98, length(vPos.xz));
  color = vec4(mix(uPaper, lit, edge * uFade), 1.);
}`;

const ROUTE_VERT = `#version 300 es
in vec3 a; in vec3 b; in vec3 end;
uniform mat4 uView; uniform float uShift, uRise, uWidth; uniform vec2 uSize;
out float vT;
vec4 at(vec3 p) { vec4 c = uView * vec4(p.x, p.y * uRise + .004, p.z, 1.); c.y += uShift * c.w; c.z -= .006 * c.w; return c; }
void main() {
  vec4 p = at(a), q = at(b);
  vec2 dir = normalize((q.xy / q.w - p.xy / p.w) * uSize + 1e-6);
  vec4 c = end.x < .5 ? p : q;
  c.xy += (vec2(-dir.y, dir.x) * end.y + dir * (end.x * 2. - 1.) * .5) * uWidth / uSize * c.w;
  vT = end.z; gl_Position = c;
}`;
const ROUTE_FRAG = `#version 300 es
precision highp float;
in float vT; out vec4 color; uniform vec3 uInk; uniform float uDrawn;
void main() { if (vT > uDrawn) discard; color = vec4(uInk, 1.); }`;

export interface HeroFrame {
  /** Canvas pixels (CSS) of the summit and the start of the trail. */
  summit: [number, number];
  start: [number, number];
  drawn: number;
}

type Vec3 = [number, number, number];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

const FOV = Math.tan((15 * Math.PI) / 180);
const RELIEF = 0.62;
/** Low, from the left of the opening view. */
const SUN: Vec3 = [0.82, 0.38, 0.1];

/** Column-major projection * view for a camera looking at `to`. */
function viewProjection(from: Vec3, to: Vec3, aspect: number): Float32Array {
  const z = unit(sub(from, to)), x = unit(cross([0, 1, 0], z)), y = cross(z, x);
  const near = 0.1, far = 20, sx = 1 / (FOV * aspect), sy = 1 / FOV, a = (far + near) / (near - far), b = (2 * far * near) / (near - far);
  const t: Vec3 = [-dot(x, from), -dot(y, from), -dot(z, from)];
  return new Float32Array([
    x[0] * sx, y[0] * sy, z[0] * a, -z[0], x[1] * sx, y[1] * sy, z[1] * a, -z[1],
    x[2] * sx, y[2] * sy, z[2] * a, -z[2], t[0] * sx, t[1] * sy, t[2] * a + b, -t[2],
  ]);
}

function program(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "shader");
  const cache = new Map<string, WebGLUniformLocation | null>();
  const at = (n: string) => cache.get(n) ?? (cache.set(n, gl.getUniformLocation(p, n)), cache.get(n)!);
  return { p, at, loc: (n: string) => gl.getAttribLocation(p, n) };
}

export async function startHero(canvas: HTMLCanvasElement, summitY: () => number, onFrame: (f: HeroFrame) => void): Promise<() => void> {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL2 is not available");
  const raw = await (await fetch(asset("samples/hero.bin"))).arrayBuffer();
  const [n, count] = new Uint16Array(raw, 0, 4), data = new Uint16Array(raw, 8);
  const height = (c: number, r: number) => (data[r * n + c] / 65535) * RELIEF;

  const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), index = new Uint32Array((n - 1) ** 2 * 6);
  let top: Vec3 = [0, 0, 0], k = 0;
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const i = (r * n + c) * 3, h = height(c, r), step = 2 / (n - 1);
      pos.set([c * step - 1, h, r * step - 1], i);
      if (h > top[1]) top = [c * step - 1, h, r * step - 1];
      const c0 = Math.max(0, c - 1), c1 = Math.min(n - 1, c + 1), r0 = Math.max(0, r - 1), r1 = Math.min(n - 1, r + 1);
      nor.set(unit([(height(c0, r) - height(c1, r)) / ((c1 - c0) * step), 1, (height(c, r0) - height(c, r1)) / ((r1 - r0) * step)]), i);
      if (r && c) {
        const d = r * n + c;
        index.set([d - n - 1, d - 1, d, d - n - 1, d, d - n], k);
        k += 6;
      }
    }
  // Cast shadows, worked out once: the sun does not move.
  const sun = new Float32Array(n * n), dir = unit(SUN), flat = Math.hypot(dir[0], dir[2]);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      let clear = 1;
      const h0 = height(c, r);
      for (let d = 2; d < 90; d += 2) {
        const x = Math.round(c + (dir[0] / flat) * d), y = Math.round(r + (dir[2] / flat) * d);
        if (x < 0 || y < 0 || x >= n || y >= n) break;
        const ray = h0 + (d * 2 * dir[1]) / ((n - 1) * flat);
        clear = Math.min(clear, 1 - (height(x, y) - ray) / 0.02);
      }
      sun[r * n + c] = Math.max(0, clear);
    }
  // Round the switchbacks off: at this size they only read as noise.
  const way = Array.from({ length: count }, (_, i) => [data[n * n + i * 2] / 65535, data[n * n + i * 2 + 1] / 65535]);
  for (let pass = 0; pass < 5; pass++)
    for (let i = 1; i < count - 1; i++) for (const a of [0, 1]) way[i][a] = (way[i - 1][a] + 2 * way[i][a] + way[i + 1][a]) / 4;
  const trail: Vec3[] = [];
  for (const [u, v] of way) {
    const fc = Math.min(n - 1.001, u * (n - 1)), fr = Math.min(n - 1.001, v * (n - 1)), c = Math.floor(fc), r = Math.floor(fr), a = fc - c, b = fr - r;
    trail.push([u * 2 - 1, (height(c, r) * (1 - a) + height(c + 1, r) * a) * (1 - b) + (height(c, r + 1) * (1 - a) + height(c + 1, r + 1) * a) * b, v * 2 - 1]);
  }
  const quads: number[] = [];
  for (let i = 1; i < count; i++)
    for (const [e, s] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) quads.push(...trail[i - 1], ...trail[i], e, s, i / count);

  const land = program(gl, LAND_VERT, LAND_FRAG), route = program(gl, ROUTE_VERT, ROUTE_FRAG);
  const buffer = (target: number, d: BufferSource) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, d, gl.STATIC_DRAW);
  };
  const attribute = (loc: number, stride: number, offset: number, width = 3) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, width, gl.FLOAT, false, stride, offset);
  };
  const landVao = gl.createVertexArray(), routeVao = gl.createVertexArray();
  gl.bindVertexArray(landVao);
  buffer(gl.ARRAY_BUFFER, pos);
  attribute(land.loc("position"), 0, 0);
  buffer(gl.ARRAY_BUFFER, nor);
  attribute(land.loc("normal"), 0, 0);
  buffer(gl.ARRAY_BUFFER, sun);
  attribute(land.loc("sun"), 0, 0, 1);
  buffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bindVertexArray(routeVao);
  buffer(gl.ARRAY_BUFFER, new Float32Array(quads));
  attribute(route.loc("a"), 36, 0);
  attribute(route.loc("b"), 36, 12);
  attribute(route.loc("end"), 36, 24);
  gl.enable(gl.DEPTH_TEST);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let pointer = 0, tilt = 0, yaw = 0, pitch = 0, began = 0, last = 0, raf = 0, visible = true;
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    pointer = (e.clientX / innerWidth) * 2 - 1;
    tilt = (e.clientY / innerHeight) * 2 - 1;
    if (still) queue();
  };
  const ease = (from: number, to: number, rate: number, dt: number) => (still ? to : to + (from - to) * Math.exp(-rate * dt));

  const draw = (now: number) => {
    raf = 0;
    began ||= now;
    const t = (now - began) / 1000, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const dpr = Math.min(2, devicePixelRatio), w = canvas.clientWidth, h = canvas.clientHeight, aspect = w / h;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const drift = still ? 0 : Math.sin(t * 0.16);
    yaw = ease(yaw, pointer * 0.16 + drift * 0.08, 1.8, dt);
    pitch = ease(pitch, tilt * 0.035, 1.8, dt);

    const angle = 0.62 + yaw, up = 0.24 - pitch, away = Math.max(2.35, 0.6 / (FOV * aspect));
    const aim: Vec3 = [top[0], RELIEF * 0.45, top[2]];
    const eye: Vec3 = [aim[0] + Math.sin(angle) * Math.cos(up) * away, aim[1] + Math.sin(up) * away, aim[2] - Math.cos(angle) * Math.cos(up) * away];
    const view = viewProjection(eye, aim, aspect);
    const rise = still ? 1 : 1 - Math.exp(-t * 2.4), drawn = still ? 1 : Math.min(1, Math.max(0, (t - 0.9) / 2.6));
    const ndc = (p: Vec3) => {
      const v = [0, 1, 3].map((r) => view[r] * p[0] + view[4 + r] * p[1] * rise + view[8 + r] * p[2] + view[12 + r]);
      return [v[0] / v[2], v[1] / v[2]];
    };
    // Aim the finished summit at the spot the layout leaves for it.
    const peak = [0, 1, 3].map((r) => view[r] * top[0] + view[4 + r] * top[1] + view[8 + r] * top[2] + view[12 + r]);
    const shift = 1 - (summitY() / h) * 2 - peak[1] / peak[2];
    const screen = (p: Vec3): [number, number] => {
      const [x, y] = ndc(p);
      return [((x + 1) / 2) * w, ((1 - y - shift) / 2) * h];
    };

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.039, 0.039, 0.039, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(land.p);
    gl.uniformMatrix4fv(land.at("uView"), false, view);
    gl.uniform1f(land.at("uShift"), shift);
    gl.uniform1f(land.at("uRise"), rise);
    gl.uniform3f(land.at("uPaper"), 0.039, 0.039, 0.039);
    gl.uniform3f(land.at("uSun"), ...dir);
    gl.uniform1f(land.at("uFade"), still ? 1 : Math.min(1, t * 1.6));
    gl.bindVertexArray(landVao);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0);
    gl.useProgram(route.p);
    gl.uniformMatrix4fv(route.at("uView"), false, view);
    gl.uniform1f(route.at("uShift"), shift);
    gl.uniform1f(route.at("uRise"), rise);
    gl.uniform1f(route.at("uWidth"), 4.5 * dpr);
    gl.uniform2f(route.at("uSize"), canvas.width, canvas.height);
    gl.uniform3f(route.at("uInk"), 1, 0.639, 0.424);
    gl.uniform1f(route.at("uDrawn"), drawn);
    gl.bindVertexArray(routeVao);
    gl.drawArrays(gl.TRIANGLES, 0, quads.length / 9);

    onFrame({ summit: screen(top), start: screen(trail[0]), drawn });
    if (!still && visible) queue();
  };
  function queue() {
    raf ||= requestAnimationFrame(draw);
  }

  // No work at all while the mountain is scrolled away.
  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    last = performance.now();
    if (visible) queue();
  });
  const sized = new ResizeObserver(() => still && queue());
  seen.observe(canvas);
  sized.observe(canvas);
  addEventListener("pointermove", move, { passive: true });
  return () => {
    visible = false;
    cancelAnimationFrame(raf);
    seen.disconnect();
    sized.disconnect();
    removeEventListener("pointermove", move);
  };
}
