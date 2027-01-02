import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls } from "@react-three/drei/core/CameraControls.js";
import type CameraControlsImpl from "camera-controls";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useShallow } from "zustand/react/shallow";
import type { TerrainResult } from "@/engine/protocol";
import { type ModelSettings, RAISE } from "@/engine/settings";
import { routeColors, terrainColors, themeById, toLinear } from "@/engine/themes";
import { contourInterval } from "@/engine/export/vector";
import { FEATURE_KEYS, type LayerGeometry } from "@/engine/types";
import { indexAt, modelHull, pick, pointAt, ringStep, surfaceDistance } from "./ground";
import { advanceFades, fade, type PartMaterial, partMaterial, recolor, ringMaterial, still, stopFade, uniforms } from "./materials";
import { FOV, flyover, frame, type Shot, type ViewName, VIEWS } from "./shots";
import { usePrefs } from "@/app/prefs";
import { useEditor } from "./store";

/** Imperative handle for toolbars, shortcuts and exports. */
export const stage: {
  scene: THREE.Scene | null;
  camera: THREE.Camera | null;
  view: (name: ViewName) => void;
  /** Settle animations, run `fn` against the finished model, restore. */
  capture: <T>(fn: (scene: THREE.Scene) => Promise<T>) => Promise<T>;
  /** One frame from another camera, painted straight onto `to`. */
  snapshot: (shot: (aspect: number) => Shot, to: (canvas: HTMLCanvasElement) => void) => void;
  /** Draw only the first `fraction` of the route. */
  reveal: (fraction: number) => void;
  revealed: number;
} = {
  revealed: 1, scene: null, camera: null, view: () => {}, snapshot: () => {}, capture: () => Promise.reject(new Error("The preview is not ready.")), reveal: () => {},
};

const eye = new THREE.Vector3(), aim = new THREE.Vector3();

/** Zooming and orbiting stop just above the ground instead of passing through. */
function keepOutside(c: CameraControlsImpl | null, t: TerrainResult | null, s: ModelSettings) {
  if (!c || !t) return;
  c.getTarget(aim);
  const d = c.getPosition(eye).distanceTo(aim);
  const min = Math.max(t.size * 0.15, surfaceDistance(t, s, aim, eye.sub(aim).divideScalar(d || 1)) + t.size * 0.14);
  c.minDistance = min;
  if (d < min - 0.01) void c.dollyTo(min, true);
}

export const PLAY_SECONDS = 24;
/** Seconds into a route's first appearance. */
const INTRO = { draw: 0.7, end: 2.5 };
const linear = (c: Float32Array) => c.map(toLinear);

export default function Viewer() {
  return (
    <Canvas
      frameloop="demand"
      shadows="soft"
      dpr={[1, 2]}
      camera={{ fov: FOV, near: 2, far: 6000, position: [300, 400, 520] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping }}
      style={{ touchAction: "none" }}
      aria-label="3D preview of the model"
    >
      <Lights />
      <Model />
      <Marker />
      <Rig />
    </Canvas>
  );
}

function useGeometry(layer: LayerGeometry | null | undefined) {
  const geometry = useMemo(() => {
    if (!layer?.index.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(layer.position, 3));
    g.setAttribute("offset", new THREE.BufferAttribute(layer.offset, 1));
    g.setIndex(new THREE.BufferAttribute(layer.index, 1));
    return g;
  }, [layer]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  return geometry;
}

function useMaterial(options?: Parameters<typeof partMaterial>[0]) {
  // biome-ignore lint: options are static per call site
  const m = useMemo(() => partMaterial(options), []);
  useEffect(() => () => {
    m.surface.dispose();
    m.depth.dispose();
  }, [m]);
  return m;
}

function Part({ layer, color, raise = 1, name }: { layer?: LayerGeometry | null; color: string; raise?: number; name: string }) {
  const geometry = useGeometry(layer);
  const material = useMaterial();
  useSync(material, color, raise, [geometry]);
  if (!geometry) return null;
  return <Mesh geometry={geometry} material={material} name={name} />;
}

function Mesh({ geometry, material, name, innerRef }: {
  geometry: THREE.BufferGeometry; material: PartMaterial; name: string; innerRef?: React.Ref<THREE.Mesh>;
}) {
  return (
    <mesh
      ref={innerRef} name={name} geometry={geometry} material={material.surface} customDepthMaterial={material.depth}
      castShadow receiveShadow frustumCulled={false} dispose={null}
    />
  );
}

function useSync(m: PartMaterial, color: string, raise: number, deps: unknown[]) {
  const refresh = useRefresh();
  const shown = useRef(false), lit = useRef(false);
  const ready = deps.every(Boolean);
  useLayoutEffect(() => {
    const from = m.surface.color.clone(), to = new THREE.Color(color);
    if (!lit.current) m.surface.color.copy(to);
    else if (!from.equals(to)) fade(m.surface, 0.5, (k) => m.surface.color.lerpColors(from, to, k));
    lit.current = true;
    refresh();
  }, [m, color, refresh]);
  useLayoutEffect(() => {
    // Grow out of the land the first time, then follow the slider directly.
    if (ready && !shown.current) fade(m.raise, 0.7, (k) => {
      m.raise.value = raise * k;
    });
    else {
      stopFade(m.raise);
      m.raise.value = raise;
    }
    shown.current = ready;
    refresh();
  }, [m, raise, ready, refresh, ...deps]);
}

/** Redraw, including the shadow map, which is otherwise left untouched. */
function useRefresh() {
  const gl = useThree((s) => s.gl), invalidate = useThree((s) => s.invalidate);
  return useMemo(() => () => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, invalidate]);
}

function Model() {
  // Picked one by one: the cursor changes on every frame of a flyover.
  const { terrain, route, features, text, settings: s } = useEditor(
    useShallow((x) => ({ terrain: x.terrain, route: x.route, features: x.features, text: x.text, settings: x.settings })));
  const theme = themeById(s.theme);
  const routeColor = s.routeColor ?? theme.route;
  return (
    <group>
      <Terrain />
      {FEATURE_KEYS.map((k) => (
        <Part key={k} name={k} layer={s.layers[k] ? features?.layers[k] : null} color={theme.layers[k]}
          raise={k === "buildings" ? s.buildingScale : RAISE[k]} />
      ))}
      <Route />
      <Part name="pins" layer={route?.pins} color={routeColor} raise={s.routeHeight + 0.8} />
      <Part name="plate" layer={text?.plate} color={theme.plate} />
      <Part name="title" layer={text?.plateText} color={theme.text} raise={0.9} />
      <Part name="labels" layer={text?.labels} color={theme.text} raise={1.4} />
      {terrain && (
        <mesh rotation-x={-Math.PI / 2} position-y={-0.05} receiveShadow name="floor" dispose={null}>
          <planeGeometry args={[terrain.size * 6, terrain.size * 6]} />
          <shadowMaterial opacity={theme.light ? 0.22 : 0.5} />
        </mesh>
      )}
      <Rings />
    </group>
  );
}

function Rings() {
  const terrain = useEditor((s) => s.terrain), on = useEditor((s) => s.settings.rings);
  const light = themeById(useEditor((s) => s.settings.theme)).light;
  const units = usePrefs((s) => s.units);
  const invalidate = useThree((s) => s.invalidate);
  const material = useMemo(ringMaterial, []);
  useEffect(() => () => material.dispose(), [material]);
  useLayoutEffect(() => {
    if (!terrain) return;
    material.uniforms.uStep.value = ringStep(terrain, units).mm;
    material.uniforms.uReach.value = terrain.size * 2.1;
    material.uniforms.uInk.value.set(light ? "#000000" : "#ffffff");
    invalidate();
  }, [terrain, units, light, material, invalidate]);
  if (!terrain || !on) return null;
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.04} name="rings" material={material} dispose={null}>
      <planeGeometry args={[terrain.size * 4.4, terrain.size * 4.4]} />
    </mesh>
  );
}

function Terrain() {
  const terrain = useEditor((s) => s.terrain);
  const themeId = useEditor((s) => s.settings.theme);
  const contours = useEditor((s) => s.settings.contours);
  const theme = themeById(themeId);
  const whole = useGeometry(terrain?.layer);
  const top = useMaterial({ smooth: true, vertexColors: true, contours: true });
  const walls = useMaterial();
  const refresh = useRefresh();

  // Two draw ranges over one set of buffers: smooth top, flat-shaded walls.
  const [surface, sides] = useMemo(() => {
    if (!whole || !terrain) return [null, null];
    const a = new THREE.BufferGeometry(), b = new THREE.BufferGeometry();
    for (const g of [a, b]) {
      g.setAttribute("position", whole.getAttribute("position"));
      g.setAttribute("offset", whole.getAttribute("offset"));
      g.setIndex(whole.index);
    }
    a.setAttribute("normal", new THREE.BufferAttribute(terrain.normal, 3));
    a.setDrawRange(0, terrain.topCount);
    b.setDrawRange(terrain.topCount, Infinity);
    return [a, b];
  }, [whole, terrain]);

  useLayoutEffect(() => {
    if (!surface || !terrain) return;
    recolor(surface, top, linear(terrainColors(theme, terrain.layer.position, terrain.normal, terrain.maxGround)));
    refresh();
  }, [surface, terrain, theme, top, refresh]);
  useLayoutEffect(() => {
    const range = terrain ? terrain.maxGround / terrain.scale : 0;
    uniforms.uContour.value = contours && terrain ? contourInterval(range) * terrain.scale : 0;
    uniforms.uContourInk.value.set(theme.light ? "#1a1510" : theme.ramp[theme.ramp.length - 1]);
    refresh();
  }, [contours, terrain, theme, refresh]);
  useSync(walls, theme.side, 1, [sides]);

  if (!surface || !sides) return null;
  return (
    <>
      <Mesh name="terrain" geometry={surface} material={top} />
      <Mesh name="walls" geometry={sides} material={walls} />
    </>
  );
}

function Route() {
  const route = useEditor((s) => s.route), terrain = useEditor((s) => s.terrain), track = useEditor((s) => s.track);
  const s = useEditor((x) => x.settings);
  const geometry = useGeometry(route?.layer);
  const material = useMaterial({ vertexColors: true });
  const refresh = useRefresh();
  const solid = s.routeColor ?? themeById(s.theme).route;

  useLayoutEffect(() => {
    if (!geometry || !route || !terrain || !track) return;
    recolor(geometry, material, linear(routeColors(s.routeColorMode, solid, terrain.series, track.hr, route.src, null)));
    refresh();
  }, [geometry, route, terrain, track, s.routeColorMode, solid, material, refresh]);
  useSync(material, "#ffffff", s.routeHeight, [geometry]);

  useLayoutEffect(() => {
    const show = (fraction: number) => {
      stage.revealed = fraction;
      if (!geometry || !route || !terrain) return;
      if (fraction >= 1) return geometry.setDrawRange(0, Infinity);
      const at = indexAt(terrain.series.dist, fraction);
      let lo = 0, hi = route.src.length - 1;
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1;
        if (route.src[m] <= at) lo = m;
        else hi = m - 1;
      }
      geometry.setDrawRange(0, route.reveal[lo]);
    };
    stage.reveal = show;
    show(stage.revealed);
    return () => {
      stage.reveal = (f) => {
        stage.revealed = f;
      };
    };
  }, [geometry, route, terrain]);

  return geometry && <Mesh name="route" geometry={geometry} material={material} />;
}

function Marker() {
  const ref = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const color = useEditor((s) => s.settings.routeColor ?? themeById(s.settings.theme).route);
  const size = useEditor((s) => s.settings.routeWidth);
  // Cursor moves every frame, so bypass React.
  useEffect(() => useEditor.subscribe((s, p) => {
    if (s.cursor === p.cursor && s.settings === p.settings && s.terrain === p.terrain) return;
    const g = ref.current;
    if (!g) return;
    g.visible = s.cursor !== null && !!s.terrain;
    if (s.cursor !== null && s.terrain) g.position.copy(pointAt(s.terrain, s.settings, s.cursor));
    invalidate();
  }), [invalidate]);
  return (
    <group ref={ref} visible={false} name="marker">
      <mesh position-y={size * 0.9}>
        <sphereGeometry args={[size * 1.15, 32, 24]} />
        <meshStandardMaterial color="#ffffff" emissive={color} emissiveIntensity={0.35} roughness={0.35} />
      </mesh>
    </group>
  );
}

function Lights() {
  const size = useEditor((s) => s.terrain?.size ?? 150);
  const light = useRef<THREE.DirectionalLight>(null);
  const neutral = useEditor((s) => s.settings.theme === "ink");
  const refresh = useRefresh();
  useLayoutEffect(() => {
    const l = light.current!;
    const c = l.shadow.camera, r = size * 0.85;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = size * 0.5;
    c.far = size * 5;
    c.updateProjectionMatrix();
    refresh();
  }, [size, refresh]);
  return (
    <>
      <hemisphereLight args={["#ffffff", neutral ? "#9a9a9a" : "#b3a598", neutral ? 1.25 : 1.9]} />
      {/* Key light from the left: relief reads as relief from every default view. */}
      <directionalLight
        ref={light} castShadow intensity={3.1} color={neutral ? "#ffffff" : "#fff1de"} position={[-size * 1.45, size * 1.35, size * 0.3]}
        shadow-mapSize={[2048, 2048]} shadow-radius={5} shadow-normalBias={0.35} shadow-bias={-0.0004}
      />
      <directionalLight intensity={neutral ? 0.8 : 0.9} color={neutral ? "#ffffff" : "#dbe7ff"} position={[size * 0.9, size * 0.5, size * 1.5]} />
    </>
  );
}

function Rig() {
  const controls = useRef<CameraControlsImpl>(null);
  const { scene, camera, gl, invalidate, size } = useThree();
  const refresh = useRefresh();
  const framed = useRef<string | null>(null);

  // A panel sliding over the stage leaves less of it visible. The picture is
  // fitted to the visible part without resizing the canvas, which would flicker.
  const covered = useRef(0), untouched = useRef(true), view = useRef<ViewName>("hero");
  const aspectFor = useMemo(() => (cover: number) => size.width / Math.max(size.height - cover, 1), [size]);
  const fit = useMemo(() => (cover: number) => {
    const cam = camera as THREE.PerspectiveCamera;
    covered.current = cover;
    if (cover > 0.5) cam.setViewOffset(size.width, size.height - cover, 0, 0, size.width, size.height);
    else {
      cam.clearViewOffset();
      cam.aspect = aspectFor(0);
      cam.updateProjectionMatrix();
    }
  }, [camera, size, aspectFor]);
  useLayoutEffect(() => fit(Math.min(covered.current, size.height * 0.9)), [fit, size]);
  const intro = useRef(Infinity);
  const dpr = useThree((s) => s.viewport.dpr);
  useLayoutEffect(() => {
    uniforms.uLine.value = 0.5 * dpr;
    invalidate();
  }, [dpr, invalidate]);
  const go = useMemo(() => (name: ViewName, smooth = true) => {
    const { terrain, settings, cover } = useEditor.getState();
    if (!terrain) return;
    const aspect = aspectFor(cover);
    const { position: p, target: q } = frame(modelHull(terrain, settings), VIEWS[name], aspect, aspect < 0.8 ? 0.06 : 0.14);
    void controls.current?.setLookAt(p.x, p.y, p.z, q.x, q.y, q.z, smooth);
    untouched.current = true;
    view.current = name;
    invalidate();
  }, [aspectFor, invalidate]);

  // Until someone moves the model, keep it framed through every resize.
  useEffect(() => {
    const c = controls.current;
    const grab = () => {
      untouched.current = false;
      if (c) c.smoothTime = 0.28;
    };
    c?.addEventListener("controlstart", grab);
    return () => c?.removeEventListener("controlstart", grab);
  }, []);
  const cover = useEditor((s) => s.cover);
  useEffect(() => {
    if (untouched.current && framed.current && !useEditor.getState().playing) go(view.current);
    invalidate();
  }, [cover, go, invalidate]);

  useEffect(() => {
    stage.scene = scene;
    stage.camera = camera;
    stage.view = (n) => {
      useEditor.getState().set({ playing: false });
      go(n);
    };
    return () => {
      stage.scene = stage.camera = null;
    };
  }, [scene, camera, go]);

  useEffect(() => {
    const settle = () => {
      const { settings } = useEditor.getState();
      uniforms.uBase.value = settings.base;
      uniforms.uVertical.value = settings.verticalScale;
      advanceFades(Infinity);
      intro.current = Infinity;
    };
    // Shares the live renderer, whose shaders and buffers are already warm. Both
    // draws happen before the browser paints, so nothing flickers.
    stage.snapshot = (shot, to) => {
      const marker = scene.getObjectByName("marker"), seen = marker?.visible;
      const { width, height } = gl.domElement, cam = new THREE.PerspectiveCamera(FOV, width / height, 2, 6000);
      const { position, target } = shot(width / height);
      cam.position.copy(position);
      cam.lookAt(target);
      if (marker) marker.visible = false;
      const drawn = stage.revealed;
      stage.reveal(1);
      // Heavier lines, because the picture is about to be scaled down.
      const line = uniforms.uLine.value;
      uniforms.uLine.value = height / 900;
      gl.render(scene, cam);
      to(gl.domElement);
      uniforms.uLine.value = line;
      if (marker) marker.visible = !!seen;
      stage.reveal(drawn);
      gl.render(scene, camera);
    };
    stage.capture = async (fn) => {
      const marker = scene.getObjectByName("marker");
      const seen = marker?.visible;
      if (marker) marker.visible = false;
      settle();
      stage.reveal(1);
      try {
        return await fn(scene);
      } finally {
        if (marker) marker.visible = !!seen;
        stage.reveal(1);
        refresh();
      }
    };
  }, [gl, scene, camera, refresh]);

  // First appearance of a route, or a change of size or outline: reframe.
  const frameKey = useEditor((s) => s.terrain && `${s.project?.id}/${s.terrain.size}/${s.terrain.region.shape}/${s.settings.plate}`);
  useEffect(() => {
    if (!frameKey) return;
    const first = framed.current?.split("/")[0] !== frameKey.split("/")[0];
    framed.current = frameKey;
    const c = controls.current, t = useEditor.getState().terrain;
    if (c && t) c.maxDistance = t.size * 8;
    if (first) {
      // Opening move: swing in while the land rises, then draw the route over it.
      uniforms.uVertical.value = 0;
      go("hero", false);
      if (c && !still) {
        void c.rotate(-0.9, -0.28, false);
        void c.dolly(-c.distance * 0.22, false);
        c.smoothTime = 0.75;
        intro.current = 0;
        stage.reveal(0);
        go("hero");
      }
    } else go("hero");
    refresh();
    // biome-ignore lint: not on `go`, which changes with the window size
  }, [frameKey, refresh]);

  // Wake the loop whenever something that moves has changed.
  useEffect(() => useEditor.subscribe((s, p) => {
    if (s.settings !== p.settings || s.playing !== p.playing) invalidate();
    if (s.playing && !p.playing) intro.current = Infinity;
    if (p.playing && !s.playing) {
      stage.reveal(1);
      refresh();
    }
  }), [invalidate, refresh]);

  const tick = useRef(0);
  useFrame((_, dt) => {
    const st = useEditor.getState();
    const step = Math.min(dt, 0.05);
    if (intro.current < INTRO.end) {
      intro.current += step;
      stage.reveal(THREE.MathUtils.smoothstep(intro.current, INTRO.draw, INTRO.end));
      if (intro.current >= INTRO.end && controls.current) controls.current.smoothTime = 0.28;
      invalidate();
    }
    if (covered.current !== st.cover) {
      const next = still ? st.cover : THREE.MathUtils.damp(covered.current, st.cover, 14, step);
      fit(Math.abs(next - st.cover) < 0.5 ? st.cover : next);
      invalidate();
    }
    // Glide to new slider values instead of snapping.
    let moving = advanceFades(step);
    for (const [u, goal] of [[uniforms.uBase, st.settings.base], [uniforms.uVertical, st.settings.verticalScale]] as const) {
      if (u.value === goal) continue;
      u.value = Math.abs(u.value - goal) < 0.002 ? goal : THREE.MathUtils.damp(u.value, goal, intro.current < INTRO.end ? 4 : 11, step);
      moving = true;
    }
    if (!st.playing) keepOutside(controls.current, st.terrain, st.settings);
    // The route's shadow grows with it, at a quarter of the frame rate to stay cheap.
    if (st.playing || intro.current < INTRO.end) moving ||= ++tick.current % 4 === 0;
    if (moving) {
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }
    if (st.playing && st.terrain) {
      const next = (st.cursor ?? 0) + step / PLAY_SECONDS;
      if (next >= 1) {
        st.set({ playing: false, cursor: null });
        go("hero");
      } else {
        st.set({ cursor: next });
        stage.reveal(next);
        const { position: p, target: q } = flyover(st.terrain, st.settings, next, aspectFor(st.cover));
        void controls.current?.setLookAt(p.x, p.y, p.z, q.x, q.y, q.z, true);
      }
      invalidate();
    }
  });

  usePointer(controls);

  return (
    <CameraControls
      ref={controls as never} makeDefault smoothTime={0.28} draggingSmoothTime={0.09} dollySpeed={0.6}
      maxPolarAngle={Math.PI / 2 - 0.02}
    />
  );
}

/** Hovering the route, placing text and dragging labels. */
function usePointer(controls: React.RefObject<CameraControlsImpl | null>) {
  const { gl, camera } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const caster = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let drag: { id: string; du: number; dv: number } | null = null;
    let queued: PointerEvent | null = null, down: { x: number; y: number } | null = null;
    let hovering = false;

    const hit = (e: PointerEvent) => {
      const { terrain, settings } = useEditor.getState();
      if (!terrain) return null;
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      caster.setFromCamera(ndc, camera);
      return pick(terrain, settings, caster.ray);
    };
    const labelAt = (p: THREE.Vector3) => {
      const { terrain, settings } = useEditor.getState();
      return settings.labels.find((l) => {
        const a = (l.rotation * Math.PI) / 180;
        const dx = p.x - l.u * terrain!.size, dz = p.z - l.v * terrain!.size;
        const along = dx * Math.cos(a) - dz * Math.sin(a), across = dx * Math.sin(a) + dz * Math.cos(a);
        return Math.abs(along) < l.text.length * l.size * 0.36 + 1 && Math.abs(across) < l.size * 0.8;
      });
    };
    const hover = () => {
      const e = queued;
      queued = null;
      if (!e) return;
      const st = useEditor.getState();
      const p = hit(e);
      if (drag) {
        if (p && st.terrain) {
          const { id, du, dv } = drag, size = st.terrain.size;
          st.update({ labels: st.settings.labels.map((l) => (l.id === id ? { ...l, u: p.x / size + du, v: p.z / size + dv } : l)) });
        }
        return;
      }
      el.style.cursor = st.placing ? "crosshair" : p && labelAt(p) ? "grab" : "";
      if (st.playing || st.placing || !st.terrain) return;
      let best = st.settings.routeWidth * 2 + 1, at = -1;
      if (p) {
        const r = st.terrain.route;
        for (let i = 0; i < r.length; i += 2) {
          const d = Math.hypot(r[i] - p.x, r[i + 1] - p.z);
          if (d < best) {
            best = d;
            at = i / 2;
          }
        }
      }
      if (at >= 0) {
        const { dist } = st.terrain.series;
        st.set({ cursor: dist[at] / dist[dist.length - 1] });
        hovering = true;
      } else if (hovering) {
        st.set({ cursor: null });
        hovering = false;
      }
    };
    const move = (e: PointerEvent) => {
      if (e.buttons && !drag) return;
      if (!queued) requestAnimationFrame(hover);
      queued = e;
    };
    const press = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY };
      const st = useEditor.getState();
      if (e.button !== 0 || st.placing) return;
      const p = hit(e), label = p && labelAt(p);
      if (label && p) {
        drag = { id: label.id, du: label.u - p.x / st.terrain!.size, dv: label.v - p.z / st.terrain!.size };
        st.set({ activeLabel: label.id, tab: "text" });
        if (controls.current) controls.current.enabled = false;
        el.setPointerCapture(e.pointerId);
        el.style.cursor = "grabbing";
      }
    };
    const release = (e: PointerEvent) => {
      if (drag) {
        drag = null;
        if (controls.current) controls.current.enabled = true;
        el.style.cursor = "";
        return;
      }
      const st = useEditor.getState();
      // A click, not the end of an orbit.
      if (!st.placing || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const p = hit(e);
      if (!p || !st.terrain) return;
      const id = Math.random().toString(36).slice(2, 10);
      st.update({
        labels: [...st.settings.labels, {
          id, text: st.placing, u: p.x / st.terrain.size, v: p.z / st.terrain.size, size: Math.round(st.terrain.size * 0.045), rotation: 0,
        }],
      });
      st.set({ placing: null, activeLabel: id, sheet: "half" });
    };
    const leave = () => {
      if (hovering) useEditor.getState().set({ cursor: null });
      hovering = false;
    };
    // Capture phase: claim a label before the orbit controls see the press.
    el.addEventListener("pointerdown", press, true);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerdown", press, true);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", release);
      el.removeEventListener("pointercancel", release);
      el.removeEventListener("pointerleave", leave);
    };
  }, [gl, camera, controls]);
}

