import * as THREE from "three";
import { summary } from "@/app/format";
import { SAMPLES } from "@/app/import";
import { indexAt, ringStep } from "@/editor/ground";
import { type PartMaterial, partMaterial, recolor, ringMaterial, uniforms } from "@/editor/materials";
import { engine } from "@/engine/client";
import { contourInterval } from "@/engine/export/vector";
import type { FeaturesResult, RouteResult, TerrainResult, TextResult } from "@/engine/protocol";
import { autoVerticalScale, DEFAULT_SETTINGS, type ModelSettings, RAISE } from "@/engine/settings";
import { routeColors, terrainColors, type Theme, themeById, toLinear } from "@/engine/themes";
import { FEATURE_KEYS, type LayerGeometry, type Track } from "@/engine/types";

/** Everything the app would show for a route, built by the same engine. */
export interface Model {
  settings: ModelSettings;
  track: Track;
  terrain: TerrainResult;
  route: RouteResult;
  text: TextResult;
  features: FeaturesResult;
}

/** One at a time: the engine works on the route it was given last. */
export async function loadModel(file: string, extra: Partial<ModelSettings> = {}): Promise<Model> {
  const sample = SAMPLES.find((s) => s.file === file)!;
  const settings: ModelSettings = { ...DEFAULT_SETTINGS, resolution: 384, ...sample.settings, ...extra };
  const bytes = new Uint8Array(await (await fetch(`/samples/${file}.gpx`)).arrayBuffer());
  const { track, name } = await engine("parse", { bytes, name: `${file}.gpx` });
  await engine("open", track);
  const { shape, margin, size, resolution, smoothing } = settings;
  const terrain = await engine("terrain", { shape, margin, size, resolution, smoothing });
  settings.verticalScale = autoVerticalScale(terrain.maxGround, terrain.size);
  const route = await engine("route", { width: settings.routeWidth, pins: settings.pins });
  const text = await engine("text", { plate: settings.plate, title: name, subtitle: summary(terrain.stats, "metric"), labels: [] });
  const features = await engine("features", {});
  return { settings, track, terrain, route, text, features };
}

/** A model dressed in a theme: its own scene, lit like the editor. */
export class Dressed {
  scene = new THREE.Scene();
  theme: Theme;
  private lights: { light: THREE.Light; full: number }[] = [];
  private grow: { m: PartMaterial; raise: number }[] = [];
  private line: THREE.BufferGeometry;
  private lineMaterial: PartMaterial;
  private rings = ringMaterial();
  private marker: THREE.Mesh;
  private pins: THREE.Mesh;
  private plate: THREE.Object3D[] = [];

  constructor(public model: Model, themeId: string) {
    const { terrain, route, text, features, settings: s, track } = model;
    const theme = (this.theme = themeById(themeId)), size = terrain.size;

    const geometry = (l: LayerGeometry) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(l.position, 3));
      g.setAttribute("offset", new THREE.BufferAttribute(l.offset, 1));
      g.setIndex(new THREE.BufferAttribute(l.index, 1));
      return g;
    };
    const add = (g: THREE.BufferGeometry, m: PartMaterial) => {
      const mesh = new THREE.Mesh(g, m.surface);
      mesh.customDepthMaterial = m.depth;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return mesh;
    };
    const part = (l: LayerGeometry, color: string, raise: number) => {
      const m = partMaterial();
      m.surface.color.set(color);
      this.grow.push({ m, raise });
      return add(geometry(l), m);
    };

    const top = geometry(terrain.layer), walls = top.clone(), m = partMaterial({ smooth: true, vertexColors: true, contours: true });
    top.setAttribute("normal", new THREE.BufferAttribute(terrain.normal, 3));
    top.setDrawRange(0, terrain.topCount);
    walls.setDrawRange(terrain.topCount, Infinity);
    recolor(top, m, terrainColors(theme, terrain.layer.position, terrain.normal, terrain.maxGround).map(toLinear));
    add(top, m);
    const side = partMaterial();
    side.surface.color.set(theme.side);
    add(walls, side);
    for (const k of FEATURE_KEYS)
      if (s.layers[k] && features.layers[k].index.length) part(features.layers[k], theme.layers[k], k === "buildings" ? s.buildingScale : RAISE[k]);

    this.line = geometry(route.layer);
    this.lineMaterial = partMaterial({ vertexColors: true });
    this.lineMaterial.raise.value = s.routeHeight;
    recolor(this.line, this.lineMaterial, routeColors("solid", theme.route, terrain.series, track.hr, route.src, null).map(toLinear));
    add(this.line, this.lineMaterial);
    this.pins = part(route.pins, theme.route, s.routeHeight + 0.8);
    this.plate = [part(text.plate, theme.plate, 1), part(text.plateText, theme.text, 0.9)];

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(size * 6, size * 6), new THREE.ShadowMaterial({ opacity: theme.light ? 0.22 : 0.5 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.05;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.rings.uniforms.uStep.value = ringStep(terrain, "metric").mm;
    this.rings.uniforms.uInk.value.set(theme.light ? "#000000" : "#ffffff");
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(size * 4.4, size * 4.4), this.rings);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.04;
    this.scene.add(disc);

    this.marker = new THREE.Mesh(
      new THREE.SphereGeometry(s.routeWidth * 1.15, 48, 32),
      new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: theme.route, emissiveIntensity: 0.35, roughness: 0.35 }));
    this.scene.add(this.marker);

    const ink = themeId === "ink";
    const sky = new THREE.HemisphereLight("#ffffff", ink ? "#9a9a9a" : "#b3a598", ink ? 1.25 : 1.9);
    const sun = new THREE.DirectionalLight(ink ? "#ffffff" : "#fff1de", 3.1), back = new THREE.DirectionalLight(ink ? "#ffffff" : "#dbe7ff", ink ? 0.8 : 0.9);
    sun.position.set(-size * 1.45, size * 1.35, size * 0.3);
    back.position.set(size * 0.9, size * 0.5, size * 1.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.radius = 5;
    sun.shadow.normalBias = 0.35;
    sun.shadow.bias = -0.0004;
    const c = sun.shadow.camera, r = size * 0.85;
    Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: size * 0.5, far: size * 5 });
    c.updateProjectionMatrix();
    this.lights = [sky, sun, back].map((light) => ({ light, full: light.intensity }));
    this.scene.add(sky, sun, back);
  }

  /** Put the scene in the state one frame needs. Everything is set every time, so frames can render in any order. */
  pose(p: { rise?: number; light?: number; layers?: number; drawn?: number; rings?: number; marker?: THREE.Vector3 | null; contours?: number }) {
    const { rise = 1, light = 1, layers = 1, drawn = 1, rings = 1, marker = null, contours = 0 } = p;
    const { settings: s, terrain, route } = this.model;
    uniforms.uBase.value = s.base;
    uniforms.uVertical.value = s.verticalScale * rise;
    uniforms.uContour.value = contours ? contourInterval(terrain.maxGround / terrain.scale) * terrain.scale : 0;
    uniforms.uContourInk.value.set(this.theme.light ? "#1a1510" : this.theme.ramp[this.theme.ramp.length - 1]);
    for (const l of this.lights) l.light.intensity = l.full * light;
    for (const g of this.grow) g.m.raise.value = g.raise * layers;
    for (const o of [this.pins, ...this.plate]) o.visible = layers > 0.01;
    // Unlit at first: the line glows in the dark until the sun comes up.
    this.lineMaterial.surface.emissive.set(this.theme.route);
    this.lineMaterial.surface.emissiveIntensity = 1 - light;
    this.rings.uniforms.uReach.value = Math.max(1, terrain.size * 2.1 * rings);
    this.marker.visible = !!marker;
    if (marker) this.marker.position.copy(marker).y += s.routeWidth * 0.9;
    const at = indexAt(terrain.series.dist, drawn);
    let n = 0;
    while (n < route.src.length - 1 && route.src[n + 1] <= at) n++;
    this.line.setDrawRange(0, drawn >= 1 ? Infinity : drawn <= 0 ? 0 : route.reveal[n]);
  }
}
