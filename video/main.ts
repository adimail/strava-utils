import * as THREE from "three";
import { km, metres } from "@/app/format";
import { modelHull, pointAt } from "@/editor/ground";
import { uniforms } from "@/editor/materials";
import { FOV, flyover, frame, type Shot, VIEWS } from "@/editor/shots";
import { hexToRgb, THEMES } from "@/engine/themes";
import { Dressed, loadModel } from "./models";
import "./style.css";

/**
 * The explainer, as a pure function of time. `seek(t)` draws the frame at `t`
 * seconds; render.mjs steps through them, and opening the page plays it live.
 */

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const at = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const out = (k: number) => 1 - (1 - k) ** 4;
const inOut = (k: number) => (k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
const smooth = (k: number) => k * k * (3 - 2 * k);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** When each part starts. Chapters on the site (src/library/Watch.tsx) follow these. */
const T = { rise: 2.5, style: 6.2, fly: 9.8, keep: 13.2, end: 16.1, stop: 18 };

const svg = (body: string, box: string, extra = "") => `<svg viewBox="${box}" fill="none" ${extra}>${body}</svg>`;
const LOGO = svg(`<circle cx="16" cy="16" r="13" stroke="#f4f4f4" stroke-width="1.5"/><circle cx="18" cy="14" r="7" stroke="#f4f4f4" stroke-width="1.5"/>
  <path id="logo-line" d="M5 23c5 0 5-5 9-6s4 1 6-3" stroke="#ffa36c" stroke-width="2.5" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/><circle id="logo-dot" cx="20" cy="14" r="2.25" fill="#ffa36c"/>`, "0 0 32 32");
const PICKS = ["glacier", "canyon", "alpine", "midnight"];
const swatch = (id: string) => {
  const t = THEMES.find((x) => x.id === id)!;
  return svg(`<path d="M6 46 30 20l12 12 12-16 30 30z" fill="${t.ramp[t.ramp.length >> 1]}"/><path d="m54 16 11 11-8-2-5 5-4-6z" fill="${t.ramp[t.ramp.length - 1]}"/>
    <path d="M6 46h78v5H6z" fill="${t.side}"/><path d="M12 43c10 0 10-9 19-9s9 6 18 5 12-9 26 2" stroke="${t.route}" stroke-width="3" stroke-linecap="round"/>`, "0 0 90 56",
    `style="background:linear-gradient(${t.background[0]},${t.background[1]})"`);
};
/** Where each name starts, as a fraction of the half-screen from the middle. */
const APPS: [string, number, number][] = [
  ["Strava", -0.56, -0.16], ["Garmin", 0.56, -0.2], ["Komoot", -0.72, 0.2], ["AllTrails", 0.7, 0.16], ["COROS", -0.4, 0.5], ["Suunto", 0.42, 0.52], ["Polar", 0, 0.68],
];

document.body.insertAdjacentHTML("beforeend", `
  <canvas id="gl"></canvas>
  <div id="apps">${APPS.map(([n]) => `<span>${n}</span>`).join("")}</div>
  <div id="ring"></div>
  <div id="file">${svg('<circle cx="16" cy="16" r="16" fill="#0a0a0a"/><path d="M7 21c4 0 4-5 8-6s4 2 9-5" stroke="#ffa36c" stroke-width="2.6" stroke-linecap="round"/>', "0 0 32 32")}mount-fuji.gpx</div>
  <div id="veil"></div>
  <div id="profile"><svg viewBox="0 0 1000 100" preserveAspectRatio="none"><path id="ahead" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2" vector-effect="non-scaling-stroke"/><path id="land" fill="#ff7a59" fill-opacity=".22"/><path id="crest" fill="none" stroke="#ff7a59" stroke-width="4" vector-effect="non-scaling-stroke"/></svg>
    <div id="facts"><div><small>Distance</small><span id="far"></span></div><div><small>Elevation</small><span id="high"></span></div></div></div>
  <div id="themes">${PICKS.map(swatch).join("")}<div id="pick"></div></div>
  <div class="card" id="print" style="background-image:url(/samples/print.webp)"></div>
  <div class="card" id="poster" style="background-image:url(/samples/poster.webp);background-position:bottom"></div>
  <div class="label" id="l-print">Print it</div><div class="label" id="l-post">Post it</div><div class="label" id="l-hang">Hang it up</div>
  <div id="end">${LOGO}<b>Topographer</b><p>In your browser. No account.</p></div>
  <svg id="cursor" viewBox="0 0 24 24"><path d="M5 2.5v16.2l4.3-4 2.7 6.3 2.9-1.3-2.7-6.1 5.9-.4z" fill="#fff" stroke="#0a0a0a" stroke-width="1.3" stroke-linejoin="round"/></svg>`);
const $ = <E extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as E;
const W = innerWidth, H = innerHeight, tall = W < H * 1.2;
document.body.classList.toggle("tall", tall);

/** Headlines: words climb into view one after another and leave the same way. */
const TITLES = ([
  ["Bring a route", 0.1, 2.3], ["The land rises around it", 3.1, 6.0], ["Make it yours", 6.5, 9.6], ["Fly it again", 10.1, 12.9], ["Then keep it", 13.9, 16.0],
] as [string, number, number][]).map(([text, from, to]) => {
  const el = document.createElement("div");
  el.className = "title";
  el.innerHTML = text.split(" ").map((w) => `<span class="w"><i>${w}</i></span>`).join(" ");
  document.body.append(el);
  return { el, words: [...el.querySelectorAll("i")], from, to };
});

/** Centre an element on a point measured from the middle of the screen. */
const put = (el: HTMLElement | SVGElement, x: number, y: number, o: number, rest = "") => {
  el.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) ${rest}`;
  el.style.opacity = String(o);
  el.style.visibility = o > 0.002 ? "visible" : "hidden";
};
const show = (el: HTMLElement, o: number) => {
  el.style.opacity = String(o);
  el.style.visibility = o > 0.002 ? "visible" : "hidden";
};

const canvas = $<HTMLCanvasElement>("gl");
const gl = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
gl.setPixelRatio(2);
gl.setSize(W, H, false);
gl.toneMapping = THREE.NeutralToneMapping;
gl.shadowMap.enabled = true;
gl.shadowMap.type = THREE.PCFSoftShadowMap;
gl.autoClear = false;
uniforms.uLine.value = (Math.sqrt(W * H) / 1900) * 2;
const camera = new THREE.PerspectiveCamera(FOV, W / H, 2, 6000);

const back = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const wash = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { near: { value: [0, 0, 0] }, far: { value: [0, 0, 0] }, aspect: { value: W / H } },
  vertexShader: "varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }",
  fragmentShader: `varying vec2 p; uniform vec3 near, far; uniform float aspect;
    float grain(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453) - .5; }
    void main() { float d = length((p - vec2(0., .1)) * vec2(aspect, 1.)) / (length(vec2(aspect, 1.)) * .95); gl_FragColor = vec4(mix(near, far, smoothstep(0., 1., d)) + grain(gl_FragCoord.xy) / 255., 1.); }`,
});
back.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), wash));

const BLACK = [10 / 255, 10 / 255, 10 / 255];
/** Draw one dressed model into the part of the screen between two x fractions. `lit` brings its backdrop up from black. */
function paint(d: Dressed, shot: Shot, pose: Parameters<Dressed["pose"]>[0], x0 = 0, x1 = 1, lit = 1) {
  d.pose(pose);
  camera.position.copy(shot.position);
  camera.lookAt(shot.target);
  const [near, far] = d.theme.background.map(hexToRgb).map((c) => c.map((v, i) => mix(BLACK[i], v, lit)));
  wash.uniforms.near.value = near;
  wash.uniforms.far.value = far;
  gl.setScissorTest(true);
  gl.setScissor(x0 * W, 0, (x1 - x0) * W, H);
  gl.clear();
  gl.render(back, flat);
  gl.render(d.scene, camera);
}

const turn = (v: THREE.Vector3, angle: number) => v.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
/** Leave room for the headline and whatever sits underneath. */
const centred = (d: Dressed, dir: THREE.Vector3, zoom = 1, drop = 0.05): Shot => {
  const s = frame(modelHull(d.model.terrain, d.model.settings), dir, W / H, tall ? 0.1 : 0.37);
  const away = s.position.clone().sub(s.target).divideScalar(zoom), lift = away.length() * Math.tan((FOV * Math.PI) / 360) * 2 * drop;
  const target = s.target.clone().add(new THREE.Vector3(0, lift, 0));
  return { target, position: target.clone().add(away) };
};

async function start() {
  await document.fonts.load('400 40px "Host Grotesk Variable"');
  const plain = { contours: false };
  const fuji = await loadModel("mount-fuji", plain), canyon = await loadModel("grand-canyon", plain), katraj = await loadModel("katraj-sinhagad", plain);
  const ink = new Dressed(fuji, "ink"), glacier = new Dressed(fuji, "glacier");
  const looks = [glacier, new Dressed(canyon, "canyon"), new Dressed(katraj, "alpine"), new Dressed(fuji, "midnight")];
  await Promise.all(["print", "poster"].map((n) => Object.assign(new Image(), { src: `/samples/${n}.webp` }).decode()));

  const { series, stats } = fuji.terrain, total = series.dist[series.dist.length - 1];
  const eleAt = (f: number) => {
    let i = 0;
    while (i < series.dist.length - 1 && series.dist[i] < f * total) i++;
    return series.ele[i];
  };
  const heights = Array.from({ length: 241 }, (_, i) => 94 - ((eleAt(i / 240) - stats.minEle) / (stats.maxEle - stats.minEle)) * 84);

  $("ahead").setAttribute("d", `M${heights.map((y, i) => `${((i / 240) * 1000).toFixed(1)} ${y.toFixed(1)}`).join("L")}`);

  const draw = (t: number) => {
    /* ---- 3D ---- */
    const style = (t - T.style) / 0.9, n = Math.max(0, Math.min(3, Math.floor(style)));
    const hero = VIEWS.hero;
    if (t < T.style) {
      // The line draws on a dark map seen from above, then the camera tips over as the land comes up.
      const k = inOut(at(t, 3.1, 5.2)), lit = smooth(at(t, 3.2, 4.9));
      const dir = new THREE.Vector3(0.0001, 1, 0.0002).normalize().lerp(hero.clone().normalize(), k).normalize();
      paint(ink, centred(ink, turn(dir, mix(-1, -0.5, k) + (t - T.style) * 0.1), 1, mix(0.09, 0.05, k)), {
        rise: out(at(t, 3.3, 5.3)), light: mix(0.17, 1, lit), layers: out(at(t, 4.6, 5.5)), drawn: inOut(at(t, 2.05, 3.5)), rings: out(at(t, 0.2, 2.2)), contours: 1,
      });
    } else if (t < T.fly) {
      // Each look wipes across the last while the turntable keeps going.
      const spin = (t - T.style) * 0.28 - 0.5, k = inOut(at(style - n, 0, 0.5)), next = looks[n], last = n ? looks[n - 1] : ink;
      const shot = (d: Dressed) => centred(d, turn(hero, spin), 1, tall ? 0.03 : 0);
      if (k < 1) paint(last, shot(last), { contours: last === ink ? 1 : 0 }, k, 1);
      paint(next, shot(next), {}, 0, k);
    } else {
      const f = mix(0.1, 0.72, at(t, T.fly, T.end + 0.4));
      const p = pointAt(fuji.terrain, fuji.settings, f), fly = flyover(fuji.terrain, fuji.settings, f, W / H);
      // One wipe back to the trail, then follow it.
      const k = inOut(at(t, T.fly, T.fly + 0.45));
      if (k < 1) paint(looks[3], centred(looks[3], turn(hero, (t - T.style) * 0.28 - 0.5), 1, tall ? 0.03 : 0), {}, k, 1);
      const inWards = mix(1.5, 1, out(at(t, T.fly, T.fly + 1.6)));
      paint(glacier, { target: fly.target, position: fly.position.clone().sub(fly.target).multiplyScalar(inWards).add(fly.target) }, { drawn: f, marker: p }, 0, k);
    }

    /* ---- Opening: names fall into one file, the file drops on the map ---- */
    const pull = inOut(at(t, 0.85, 1.45));
    [...$("apps").children].forEach((el, i) => {
      const [, x, y] = APPS[i], inn = out(at(t, 0.15 + i * 0.05, 0.75 + i * 0.05)), k = clamp(pull * 1.15 - i * 0.02);
      put(el as HTMLElement, x * (W / 2) * (1 - k), (y * (H / 2) + (1 - inn) * 30) * (1 - k), inn * (1 - smooth(at(k, 0.55, 0.95))), `scale(${1 - k * 0.5})`);
    });
    const pop = out(at(t, 1.05, 1.5)), drop = inOut(at(t, 1.85, 2.15));
    put($("file"), 0, mix(0, H * 0.02, drop), pop * (1 - at(drop, 0.5, 1)), `scale(${mix(mix(0.6, 1, pop), 0.12, drop) * (1 - 0.05 * at(t, 1.72, 1.82))})`);
    const ripple = out(at(t, 2.02, 3.1)), ring = $("ring");
    ring.style.width = ring.style.height = `${ripple * H * 1.1}px`;
    put(ring, 0, H * 0.02, t > 2.02 ? (1 - ripple) * 0.9 : 0);

    /* ---- Themes ---- */
    const bar = out(at(t, T.style + 0.05, T.style + 0.6)) * (1 - inOut(at(t, T.fly - 0.35, T.fly)));
    const themes = $("themes"), cell = themes.children[0].getBoundingClientRect().width + 0.014 * themes.offsetHeight * 7;
    themes.style.transform = `translate(-50%, ${(1 - bar) * 140}%)`;
    show(themes, bar > 0.001 ? 1 : 0);
    const gap = (themes.children[1] as SVGElement).getBoundingClientRect().left - themes.children[0].getBoundingClientRect().left || cell;
    const step = n ? n - 1 + inOut(at(style - n, -0.12, 0.25)) : 0;
    $("pick").style.transform = `translateX(${gap * step}px)`;

    /* ---- Cursor: drops the file, then picks the looks ---- */
    const cursor = $<SVGElement>("cursor"), u = H / 100;
    if (t < T.style) {
      const k = out(at(t, 1.35, 1.75));
      put(cursor, mix(W * 0.3, 11 * u, k), mix(H * 0.42, 5 * u, k) + H * 0.02 * drop, at(t, 1.35, 1.5) * (1 - at(t, 2.3, 2.5)), `scale(${1 - 0.16 * at(t, 1.7, 1.8) * (1 - at(t, 2.1, 2.2))})`);
    } else {
      const r = themes.getBoundingClientRect(), k = out(at(t, T.style + 0.25, T.style + 0.75)), press = n ? Math.sin(Math.PI * at(style - n, -0.1, 0.18)) : 0;
      put(cursor, r.left + gap * (step + 0.72) - W / 2 + (1 - k) * 20 * u, r.top + r.height * 0.78 - H / 2 + (1 - k) * 10 * u, k * bar, `scale(${1 - 0.16 * press})`);
    }

    /* ---- Flight: numbers and the climb ---- */
    const f = mix(0.1, 0.72, at(t, T.fly, T.end + 0.4)), fly = out(at(t, T.fly + 0.3, T.fly + 0.9)) * (1 - inOut(at(t, T.keep - 0.25, T.keep + 0.15)));
    show($("profile"), fly);
    show($("veil"), fly);
    $("profile").style.transform = `translateY(${(1 - fly) * 30}%)`;
    const upto = heights.slice(0, Math.ceil(f * 240) + 1).map((y, i) => `${((i / 240) * 1000).toFixed(1)} ${y.toFixed(1)}`).join("L");
    $("crest").setAttribute("d", `M${upto}`);
    $("land").setAttribute("d", `M0 100L${upto}L${((Math.ceil(f * 240) / 240) * 1000).toFixed(1)} 100Z`);
    $("far").textContent = km(f * total, "metric");
    $("high").textContent = metres(eleAt(f), "metric");

    /* ---- Keep it: the flight shrinks into a phone between a print and a poster ---- */
    const k = inOut(at(t, T.keep, T.keep + 0.75)), leave = inOut(at(t, T.end - 0.35, T.end + 0.25));
    // Side by side on a wide screen; the print above the other two on a tall one.
    const ph = (tall ? 36 : 60) * u, pw = ph * 0.5, cx = (tall ? -15 : 14) * u, cy = (tall ? 23 : 7) * u;
    const ix = mix(0, (W - pw) / 2, k), iy = mix(0, (H - ph) / 2, k), radius = 3 * u * k;
    canvas.style.clipPath = `inset(${iy}px ${ix}px round ${radius}px)`;
    canvas.style.transform = `translate(${cx * k}px, ${cy * k - leave * 12 * u}px) scale(${1 - leave * 0.1})`;
    canvas.style.opacity = String(smooth(at(t, 0, 0.9)) * (1 - leave));
    // Image, label, side it enters from, size, centre, delay.
    const cards: [string, string, number, number, number, number, number, number][] = tall
      ? [["print", "l-print", -1, 52, 28, 0, -16, 0], ["poster", "l-hang", 1, 24, 36, 13, 23, 0.1]]
      : [["print", "l-print", -1, 62, 42, -38, 7, 0], ["poster", "l-hang", 1, 36, 60, 53.5, 7, 0.1]];
    for (const [id, label, side, w, h, x, y, wait] of cards) {
      const c = out(at(t, T.keep + 0.4 + wait, T.keep + 1.25 + wait)), el = $(id);
      el.style.width = `${w * u}px`;
      el.style.height = `${h * u}px`;
      const px = x * u + side * (1 - c) * W * 0.4, drift = (t - T.keep) * 0.6 * side;
      put(el, px, y * u - leave * 12 * u, c * (1 - leave), `perspective(${140 * u}px) rotateY(${-side * mix(50, tall ? 0 : 9, c) + drift}deg) scale(${1 - leave * 0.1})`);
      put($(label), x * u, (y + h / 2 + (tall ? 3.4 : 4.6)) * u - leave * 12 * u, out(at(t, T.keep + 0.9 + wait, T.keep + 1.4 + wait)) * (1 - leave));
    }
    put($("l-post"), cx, cy + ph / 2 + (tall ? 3.4 : 4.6) * u - leave * 12 * u, out(at(t, T.keep + 0.85, T.keep + 1.35)) * (1 - leave));

    /* ---- Sign-off ---- */
    const fin = out(at(t, T.end + 0.05, T.end + 0.8)), fade = 1 - at(t, T.stop - 0.25, T.stop);
    show($("end"), at(t, T.end, T.end + 0.3) * fade);
    $("end").style.transform = `translateY(${(1 - fin) * 4 * u}px)`;
    $("logo-line").setAttribute("stroke-dashoffset", String(1 - inOut(at(t, T.end + 0.1, T.end + 0.9))));
    $("logo-dot").setAttribute("r", String(2.25 * out(at(t, T.end + 0.75, T.end + 1.1))));

    for (const { el, words, from, to } of TITLES) {
      el.style.visibility = t > from && t < to + 0.5 ? "visible" : "hidden";
      // Dark letters while a pale look is behind them.
      el.classList.toggle("dark", t > T.style + 0.9 * 1.24 && t < T.style + 0.9 * 3.26);
      words.forEach((w, i) => {
        const up = out(at(t, from + i * 0.07, from + 0.65 + i * 0.07)), off = inOut(at(t, to - 0.1 + i * 0.03, to + 0.35 + i * 0.03));
        w.style.transform = `translateY(${(1 - up) * 115 - off * 115}%)`;
      });
    }
  };

  const w = window as unknown as Record<string, unknown>;
  w.seek = draw;
  w.duration = T.stop;
  if (new URLSearchParams(location.search).has("still")) return draw(0);
  const t0 = performance.now(), loop = () => {
    draw(((performance.now() - t0) / 1000) % T.stop);
    requestAnimationFrame(loop);
  };
  loop();
}
void start();
