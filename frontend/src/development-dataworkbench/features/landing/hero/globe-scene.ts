import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// The landing hero's 3D scene (owner request 2026-12-15, from design/hero-b-3d.html): a turning
// globe with a dotted world map stands on still water. Data flows down a line of light into the
// globe from above, products rise out of it one by one and then orbit it, and ripples spread
// across the water. Plain three.js, no React: HeroGlobe mounts it in the browser only. Decorative:
// the canvas is hidden from assistive technology, so the words drawn on the products are sample
// content, like the hero fixtures, not interface text.

export interface GlobeSceneOptions {
  /** The label of the data node above the globe. */
  dataLabel: string;
  /** The world map as white dots on transparent, equirectangular. */
  dotsUrl: string;
  /** Reduced motion: draw one still frame, with everything in place. */
  still: boolean;
}

export interface GlobeScene {
  /**
   * Size in CSS pixels, the height (from the top) where the globe's centre should sit, and the
   * height of the frame the picture is composed for. A canvas taller than that frame shows more of
   * the water below it, at the same scale.
   */
  resize(width: number, height: number, globeY: number, frameHeight?: number): void;
  /** Stop drawing while the scene is off screen. */
  setRunning(running: boolean): void;
  dispose(): void;
}

// three.js cannot read CSS variables: the page background and brand colours as hex.
const BG = "#f4f9fd";
const BASE_ASPECT = 1192 / 720;
const FOV = 34;
const SANS = "'IBM Plex Sans', 'Open Sans', Arial, sans-serif";
const SERIF = "'IBM Plex Serif', Georgia, serif";

// ---------- Product faces ----------

type Shape = "port" | "land" | "sq";
type Kind = "profile" | "brief" | "compare" | "deck" | "dash" | "chart" | "map";
const SHAPE: Record<Kind, Shape> = { profile: "port", brief: "port", compare: "port", deck: "land", dash: "land", chart: "sq", map: "sq" };
// Canvas width and height in pixels, then the card's width and height in scene units.
const SIZE: Record<Shape, [number, number, number, number]> = { port: [600, 800, 0.82, 1.09], land: [800, 480, 1.3, 0.78], sq: [600, 600, 0.86, 0.86] };
const DEPTH: Record<Shape, number> = { port: 0.03, land: 0.035, sq: 0.08 };
const LINEUP: Kind[] = ["profile", "chart", "deck", "map", "dash", "brief"];

interface Relief { x: number; y: number; w: number; h: number; n: number; c1: string; c2: string }
interface Dot { x: number; y: number; v: number }

const barH = (i: number) => 0.35 + ((i * 37) % 60) / 100;
function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function line(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, k = 0) {
  g.strokeStyle = color; g.lineWidth = 5; g.lineCap = "round"; g.beginPath();
  for (let i = 0; i <= 40; i++) { const t = i / 40; const yy = y + h * (0.85 - t * 0.7 + Math.sin(t * 6 + k) * 0.07); if (i) g.lineTo(x + t * w, yy); else g.moveTo(x + t * w, yy); }
  g.stroke();
}
function bars(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number, c1: string, c2: string) {
  const bw = w / n;
  for (let i = 0; i < n; i++) { const hh = h * barH(i); g.fillStyle = i === n - 2 ? c2 : c1; rr(g, x + i * bw + 3, y + h - hh, bw - 6, hh, 4); g.fill(); }
}
function tick(g: CanvasRenderingContext2D, x: number, y: number) {
  g.fillStyle = "#00ab51"; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill();
  g.strokeStyle = "#fff"; g.lineWidth = 3.5; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x - 1, y + 4); g.lineTo(x + 6, y - 5); g.stroke();
}

// Draws a product's face, and says where its raised bars ("relief") and map columns ("dots") go.
function face(kind: Kind) {
  const shape = SHAPE[kind], [W2, H2] = SIZE[shape];
  const c = document.createElement("canvas"); c.width = W2; c.height = H2;
  const g = c.getContext("2d")!;
  const relief: Relief[] = [], dots: Dot[] = [];
  const dark = kind === "deck";
  if (dark) { const gr = g.createLinearGradient(0, 0, W2, H2); gr.addColorStop(0, "#002244"); gr.addColorStop(1, "#0a4f8f"); g.fillStyle = gr; } else g.fillStyle = kind === "dash" ? "#f2f7fb" : "#ffffff";
  g.fillRect(0, 0, W2, H2);
  const serif = `600 46px ${SERIF}`, sans = (s: number, w = 500) => `${w} ${s}px ${SANS}`;
  const muted = dark ? "rgba(255,255,255,.65)" : "#5a6b7d", ink = dark ? "#fff" : "#002244";
  const lines = (y: number, n: number) => { const w = [1, 0.95, 0.7]; g.fillStyle = "#e6edf3"; for (let i = 0; i < n; i++) { rr(g, 44, y + i * 26, (W2 - 88) * w[i % 3], 12, 6); g.fill(); } };
  const raised = (x: number, y: number, w: number, h: number, n: number, c1: string, c2: string) => { bars(g, x, y, w, h, n, c1, c2); relief.push({ x, y, w, h, n, c1, c2 }); };
  const kicker = (text: string, x = 44, y = 80) => { g.fillStyle = "#0071bc"; g.font = sans(22, 700); g.fillText(text, x, y); };
  if (kind === "profile") {
    (["#111", "#bb0000", "#006600"] as const).forEach((col, i) => { g.fillStyle = col; g.fillRect(44 + i * 34, 44, 34, 12); });
    g.fillStyle = muted; g.font = sans(22, 600); g.fillText("COUNTRY PROFILE", 44, 100);
    g.fillStyle = ink; g.font = serif; g.fillText("Kenya at a glance", 44, 160);
    g.fillStyle = muted; g.font = sans(24); g.fillText("2015 to 2023", 44, 198);
    ([["6.6%", "Inflation, 2023"], ["2.1k", "GDP per person"]] as const).forEach(([v, l], i) => { const x = 44 + i * 260; g.fillStyle = ink; g.font = sans(64, 700); g.fillText(v, x, 300); tick(g, x + g.measureText(v).width + 22, 278); g.fillStyle = muted; g.font = sans(22); g.fillText(l, x, 334); });
    g.fillStyle = "rgba(0,159,218,.08)"; g.fillRect(44, 380, W2 - 88, 190);
    raised(44, 390, W2 - 88, 180, 8, "#9fd2f0", "#0071bc");
    lines(610, 4);
  } else if (kind === "brief") {
    kicker("THEMATIC BRIEF");
    g.fillStyle = ink; g.font = serif; g.fillText("Lighting up", 44, 146); g.fillText("South Asia", 44, 200);
    lines(240, 4);
    raised(44, 370, 320, 190, 7, "#9fd2f0", "#0071bc");
    g.fillStyle = ink; g.font = sans(60, 700); g.fillText("94.6%", 390, 470); tick(g, 390 + g.measureText("94.6%").width + 20, 450);
    g.fillStyle = muted; g.font = sans(22); g.fillText("Nepal, 2023", 390, 506);
    lines(610, 4);
  } else if (kind === "compare") {
    kicker("COMPARATIVE ANALYSIS");
    g.fillStyle = ink; g.font = serif; g.fillText("Kenya and Uganda,", 44, 146); g.fillText("side by side", 44, 200);
    line(g, 44, 250, W2 - 88, 220, "#0071bc"); line(g, 44, 270, W2 - 88, 200, "#36b37e", 2);
    lines(680, 3);
  } else if (kind === "deck") {
    g.fillStyle = muted; g.font = sans(22, 600); g.fillText("INFLATION · KENYA AND UGANDA", 48, 70);
    g.fillStyle = "#fff"; g.font = sans(120, 700); g.fillText("6.6%", 48, 230); tick(g, 48 + g.measureText("6.6%").width + 24, 190);
    g.fillStyle = muted; g.font = sans(26); g.fillText("Kenya, 2023", 48, 280);
    raised(470, 110, 280, 200, 7, "#4f7fb0", "#7fd3f7");
    for (let i = 0; i < 6; i++) { g.fillStyle = i === 1 ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.25)"; rr(g, 48 + i * 112, 400, 100, 8, 4); g.fill(); }
  } else if (kind === "dash") {
    ([["94.6%", "Access"], ["+20 pts", "Since 2015"], ["8 / 8", "Checked"]] as const).forEach(([v, l], i) => { const x = 28 + i * 252; g.fillStyle = "#fff"; rr(g, x, 28, 236, 120, 14); g.fill(); g.fillStyle = "#002244"; g.font = sans(46, 700); g.fillText(v, x + 20, 92); g.fillStyle = "#5a6b7d"; g.font = sans(20); g.fillText(l, x + 20, 124); });
    g.fillStyle = "#fff"; rr(g, 28, 168, 440, 284, 14); g.fill(); rr(g, 484, 168, 288, 284, 14); g.fill();
    for (let i = 0; i < 18; i++) for (let j = 0; j < 9; j++) { const on = (i * 7 + j * 13) % 11 < 3 && i > 3 && i < 15; g.fillStyle = on ? "#0071bc" : "#d5e3ee"; g.beginPath(); g.arc(56 + i * 22.5, 200 + j * 27, 5, 0, 7); g.fill(); }
    raised(500, 196, 256, 236, 6, "#9fd2f0", "#0071bc");
  } else {
    const foot = (text: string) => { g.fillStyle = "#eef4f9"; g.fillRect(0, H2 - 70, W2, 70); g.fillStyle = muted; g.font = sans(22, 600); g.fillText(text, 40, H2 - 28); };
    if (kind === "chart") {
      kicker("WIDGET · CHART", 40, 64);
      g.fillStyle = ink; g.font = sans(32, 600); g.fillText("GDP growth by year, Kenya", 40, 112);
      raised(40, 160, W2 - 80, 300, 8, "#9fd2f0", "#0071bc");
      tick(g, W2 - 56, 104); foot("PNG · embed in your page");
    } else {
      kicker("WIDGET · MAP", 40, 64);
      g.fillStyle = ink; g.font = sans(30, 600); g.fillText("Poverty rate, Africa", 40, 112);
      for (let i = 0; i < 20; i++) for (let j = 0; j < 14; j++) {
        const x = i / 19 - 0.5, y = j / 13 - 0.45, inside = x * x * 3.2 + y * y * 2.6 < 0.5 + Math.sin(i * 1.3 + j) * 0.05;
        if (!inside) continue;
        const v = (i * 13 + j * 7) % 10, px = 70 + i * 24, py = 150 + j * 24;
        g.fillStyle = v > 6 ? "#0071bc" : v > 3 ? "#5fb6e6" : "#cde8f8"; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill();
        if (v > 3) dots.push({ x: px, y: py, v });
      }
      foot("Interactive · 48 countries");
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { t, shape, relief, dots };
}

// Indicator code · economy · value, the way the data service returns them. Sample values.
const DATA = ["NY.GDP.PCAP.CD · KEN · 2,099", "FP.CPI.TOTL.ZG · UGA · 5.4%", "EG.ELC.ACCS.ZS · NPL · 94.6%", "SI.POV.DDAY · ETH · 27.0%", "SP.POP.TOTL · IND · 1.43B", "SE.PRM.ENRR · BGD · 112%", "NY.GDP.MKTP.KD.ZG · KEN · 5.6%", "SH.H2O.BASW.ZS · TZA · 61%"];

function pill(text: string, dark = false) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, font = `600 34px ${SANS}`;
  g.font = font; c.width = Math.ceil(g.measureText(text).width + 92); c.height = 76;
  g.font = font; g.fillStyle = dark ? "#002244" : "#ffffff"; rr(g, 2, 2, c.width - 4, 72, 36); g.fill();
  if (!dark) { g.strokeStyle = "#bfdcf0"; g.lineWidth = 3; g.stroke(); }
  g.fillStyle = dark ? "#00ab51" : "#009fda"; g.beginPath(); g.arc(38, 38, 10, 0, 7); g.fill();
  g.fillStyle = dark ? "#ffffff" : "#0b4f8a"; g.textBaseline = "middle"; g.fillText(text, 60, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  return { s, aspect: c.width / c.height };
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x: number) => { x = clamp(x); return 1 + 2.5 * Math.pow(x - 1, 3) + 1.5 * Math.pow(x - 1, 2); };

export function createGlobeScene(canvas: HTMLCanvasElement, opts: GlobeSceneOptions): GlobeScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const bg = new THREE.Color(BG);
  const scene = new THREE.Scene();
  scene.background = bg;
  const fog = new THREE.Fog(bg, 12, 30);
  scene.fog = fog;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envMap;
  const camera = new THREE.PerspectiveCamera(FOV, BASE_ASPECT, 0.1, 100);
  const key = new THREE.DirectionalLight("#ffffff", 1.6); key.position.set(-4, 8, 6); scene.add(key);
  scene.add(new THREE.HemisphereLight("#ffffff", "#bcdcf2", 0.6));

  // ---------- Water, carrying the ripples ----------
  const MAX = 10;
  const ripples = Array.from({ length: MAX }, () => new THREE.Vector3(0, 0, -100)); // x, z, start time
  let ripIndex = 0;
  const ripple = (x: number, z: number, t: number) => { ripples[ripIndex % MAX].set(x, z, t); ripIndex++; };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uRip: { value: ripples }, uCam: { value: new THREE.Vector3() }, uBg: { value: bg }, uFog: { value: 1 } },
    vertexShader: "varying vec3 vPos; void main(){ vec4 w = modelMatrix * vec4(position,1.); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `
      uniform float uTime; uniform vec3 uRip[${MAX}]; uniform vec3 uCam; uniform vec3 uBg; uniform float uFog; varying vec3 vPos;
      void main(){
        vec2 p = vPos.xz; vec2 grad = vec2(0.); float h = 0.;
        for (int i = 0; i < ${MAX}; i++) {
          float age = uTime - uRip[i].z; if (age < 0. || age > 12.) continue;
          vec2 d2 = p - uRip[i].xy; float d = length(d2) + 1e-4;
          float x = d - age * 1.9;
          float env = exp(-x * x * .45) * exp(-age * .22) * smoothstep(0., .4, age);
          h += env * sin(x * 4.5);
          grad += env * (4.5 * cos(x * 4.5) - .9 * x * sin(x * 4.5)) * d2 / d;
        }
        h += .05 * sin(p.x * .9 + uTime * .7) * sin(p.y * .8 + uTime * .5);
        grad += .05 * vec2(.9 * cos(p.x * .9 + uTime * .7) * sin(p.y * .8 + uTime * .5), .8 * sin(p.x * .9 + uTime * .7) * cos(p.y * .8 + uTime * .5));
        vec3 n = normalize(vec3(-grad.x * .45, 1., -grad.y * .45));
        vec3 v = normalize(uCam - vPos);
        float fres = pow(1. - max(dot(n, v), 0.), 3.);
        float r = length(p);
        vec3 col = mix(vec3(.90, .955, .99), vec3(.80, .9, .97), smoothstep(0., 14., r));
        col = mix(col, vec3(1.), fres * .7);
        vec3 L = normalize(vec3(-.35, 1., .45)); vec3 hv = normalize(L + v);
        col += vec3(1.) * pow(max(dot(n, hv), 0.), 120.) * .8;
        vec2 g = fract(p * 1.35) - .5; float dot_ = smoothstep(.075, .035, length(g));
        col = mix(col, vec3(.45, .68, .86), dot_ * (.22 + max(h, 0.) * 1.2) * (1. - smoothstep(4., 16., r)));
        // Ripples: lit blue crests and shaded troughs, so the rings read clearly.
        col += vec3(0., .38, .7) * max(h, 0.) * .32;
        col -= vec3(.10, .07, .03) * max(-h, 0.);
        col = mix(col, vec3(.0, .32, .62), exp(-r * r * .55) * .3);
        gl_FragColor = vec4(mix(col, uBg, smoothstep(9. * uFog, 26. * uFog, length(uCam - vPos))), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), waterMat);
  water.rotation.x = -Math.PI / 2;
  scene.add(water);

  // ---------- The globe: a dotted world map that turns slowly ----------
  const GLOBE_R = 0.8, GLOBE_Y = 1.3;
  const orb = new THREE.Group(); orb.position.set(0, GLOBE_Y, 0); scene.add(orb);
  const tilt = new THREE.Group(); tilt.rotation.z = 0.35; orb.add(tilt);
  const spin = new THREE.Group(); tilt.add(spin);
  const dotsTex = new THREE.TextureLoader().load(opts.dotsUrl, () => { if (opts.still) render(); });
  dotsTex.colorSpace = THREE.SRGBColorSpace; dotsTex.anisotropy = 8;
  spin.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R, 96, 96), new THREE.MeshStandardMaterial({ color: "#083f78", emissive: "#0a4f96", emissiveIntensity: 0.45, roughness: 0.4, metalness: 0.1 })));
  spin.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R * 1.004, 96, 96), new THREE.MeshBasicMaterial({ map: dotsTex, transparent: true, depthWrite: false, toneMapped: false })));
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R * 1.1, 64, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide,
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
    fragmentShader: "varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(vN, vV)), 1.6); f = smoothstep(0., 1., f) * (1. - smoothstep(.85, 1., f)); gl_FragColor = vec4(.0, .55, .9, f * .4); }",
  })));
  const rings: { dot: THREE.Mesh; r: number; speed: number }[] = [];
  ([[1.25, 0.35, -0.3, "#0071bc"], [1.42, -0.28, 0.5, "#36b37e"]] as const).forEach(([r, tx, tz, c], i) => {
    const g = new THREE.Group(); g.rotation.set(Math.PI / 2 + tx, 0, tz);
    g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.005, 8, 200), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.5 })));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 16), new THREE.MeshBasicMaterial({ color: c }));
    g.add(dot); orb.add(g); rings.push({ dot, r, speed: i ? -0.7 : 0.9 });
  });

  // ---------- Data, connected to the top of the globe ----------
  const SRC_Y = 2.62, TOP = GLOBE_Y + GLOBE_R;
  const source = new THREE.Group(); source.position.y = SRC_Y; scene.add(source);
  const label = pill(opts.dataLabel, true);
  label.s.scale.set(0.2 * label.aspect, 0.2, 1); label.s.center.set(0.5, 0); label.s.position.y = 0.06; source.add(label.s);
  source.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 20), new THREE.MeshBasicMaterial({ color: "#009fda", toneMapped: false })));
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform float uTime; varying vec2 vUv; void main(){ float pulse = .5 + .5 * smoothstep(.75, 1., fract(vUv.y * 3. + uTime * .9)); gl_FragColor = vec4(0., .62, .85, .25 + .55 * pulse); }",
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, SRC_Y - TOP, 10, 1, true), beamMat);
  beam.position.y = (SRC_Y + TOP) / 2; scene.add(beam);
  const pills = DATA.map((d, i) => { const p = pill(d); p.s.visible = false; p.s.center.set(i % 2 ? 0 : 1, 0.5); scene.add(p.s); return { ...p, side: i % 2 ? 1 : -1, start: -100 }; });

  // ---------- Products: 3D objects that rise out of the globe, then orbit it ----------
  // Marked transparent so they draw after the globe's halo and never show through it.
  const paper = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.5, clearcoat: 0.3, transparent: true });
  const paperBack = new THREE.MeshStandardMaterial({ color: "#eef3f8", roughness: 0.6, transparent: true });
  const slideBack = new THREE.MeshStandardMaterial({ color: "#0d4680", roughness: 0.45, transparent: true });
  const solids = new Map<string, THREE.MeshStandardMaterial>();
  const solid = (c: string) => { let m = solids.get(c); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.05, transparent: true }); solids.set(c, m); } return m; };
  const shadowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!; const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(0,34,68,.55)"); gr.addColorStop(1, "rgba(0,34,68,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();

  const SLOTS = LINEUP.length, R = 3.3, FIRST = 3.6, GAP = 0.9, ZOOM = 3.2;
  const products = LINEUP.map((kind, i) => {
    const f = face(kind), [W2, H2, w, h] = SIZE[f.shape], d = DEPTH[f.shape];
    const group = new THREE.Group();
    const front = new THREE.MeshBasicMaterial({ map: f.t, toneMapped: false, transparent: true });
    const side = kind === "deck" ? slideBack : paper;
    group.add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(0.03, d / 2.2)), [side, side, side, side, front, side]));
    // Reports are a small stack of pages; the deck is fanned slides.
    if (f.shape === "port" || kind === "deck") for (let k = 1; k <= 2; k++) {
      const p = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.015), kind === "deck" ? slideBack : paperBack);
      p.position.set(k * 0.05, -k * 0.04, -k * 0.07); p.rotation.z = -k * 0.03; group.add(p);
    }
    // Raised bars sit exactly on the bars drawn on the face; map values stand up as columns.
    const X = (cx: number) => (cx / W2 - 0.5) * w, Y = (cy: number) => (0.5 - cy / H2) * h, px = w / W2;
    f.relief.forEach(({ x, y, w: rw, h: rh, n, c1, c2 }) => {
      const bw = rw / n;
      for (let j = 0; j < n; j++) {
        const hh = rh * barH(j), dz = 0.02 + 0.13 * barH(j);
        const box = new THREE.Mesh(new THREE.BoxGeometry((bw - 6) * px, hh * px, dz), solid(j === n - 2 ? c2 : c1));
        box.position.set(X(x + j * bw + bw / 2), Y(y + rh - hh / 2), d / 2 + dz / 2); group.add(box);
      }
    });
    f.dots.forEach(({ x, y, v }) => {
      const hz = 0.02 + (v - 3) * 0.022;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(7 * px, 7 * px, hz, 14), solid(v > 6 ? "#0071bc" : "#5fb6e6"));
      col.rotation.x = Math.PI / 2; col.position.set(X(x), Y(y), d / 2 + hz / 2); group.add(col);
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.3, w * 0.7), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }));
    shadow.rotation.x = -Math.PI / 2;
    scene.add(group, shadow);
    return { group, shadow, seed: i * 1.37, birth: FIRST + i * GAP, born: false };
  });

  // ---------- Animation ----------
  const ORB = new THREE.Vector3(0, GLOBE_Y, 0), tgt = new THREE.Vector3();
  const mouse = new THREE.Vector2(), smooth = new THREE.Vector2();
  let distScale = 1, t0 = performance.now(), running = true, raf = 0;
  let firstRipple = false, lastPulse = -100, orbPulse = -100, lastLaunch = -100, pillIndex = 0;
  const onPointer = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1); };
  if (!opts.still) window.addEventListener("pointermove", onPointer, { passive: true });

  function frame(t: number) {
    waterMat.uniforms.uTime.value = t; beamMat.uniforms.uTime.value = t;
    smooth.lerp(mouse, 0.04);

    // The camera starts high and wide, then glides down to the globe and drifts with the pointer.
    const z = ease(t / ZOOM);
    camera.position.set(smooth.x * 0.6, THREE.MathUtils.lerp(10.5, 2.45, z) - smooth.y * 0.25, THREE.MathUtils.lerp(17, 9.6, z) * distScale);
    camera.lookAt(0, THREE.MathUtils.lerp(0, 1.05, z), 0);
    waterMat.uniforms.uCam.value.copy(camera.position);

    orb.position.y = GLOBE_Y + Math.sin(t * 1.1) * 0.05;
    orb.scale.setScalar(1 + 0.07 * Math.max(0, 1 - (t - orbPulse) / 0.5));
    spin.rotation.y = t * 0.18;
    rings.forEach(({ dot, r, speed }) => dot.position.set(Math.cos(t * speed) * r, Math.sin(t * speed) * r, 0));

    // Ripples: one as the camera arrives, one as each product leaves the globe, then a steady pulse.
    if (t > ZOOM - 0.4 && !firstRipple) { ripple(0, 0, t); firstRipple = true; lastPulse = t; }
    if (t > FIRST + SLOTS * GAP && t - lastPulse > 2.6) { ripple(0, 0, t); lastPulse = t; }

    // Data flows down the line into the globe, one value at a time.
    const live = t > ZOOM - 0.6;
    source.visible = beam.visible = live;
    source.position.y = SRC_Y + Math.sin(t * 1.3) * 0.03;
    if (live && t - lastLaunch > 0.9) { pills[pillIndex++ % pills.length].start = t; lastLaunch = t; }
    pills.forEach((p) => {
      const u = (t - p.start) / 2.2;
      p.s.visible = u >= 0 && u <= 1;
      if (!p.s.visible) return;
      p.s.position.set(p.side * 0.05, THREE.MathUtils.lerp(SRC_Y - 0.12, orb.position.y + GLOBE_R + 0.05, u), 0);
      const k = 0.12 * (1 - u * 0.4);
      p.s.scale.set(k * p.aspect, k, 1);
      p.s.material.opacity = Math.min(u / 0.15, 1, (1 - u) / 0.2);
    });

    products.forEach((c, i) => {
      const a = (i / SLOTS) * Math.PI * 2 + t * 0.11 + 0.9;
      tgt.set(Math.cos(a) * R * 1.1, 1.25 + Math.sin(t * 0.9 + i * 1.7) * 0.1, Math.sin(a) * R * 0.55);
      if (t >= c.birth && !c.born) { c.born = true; ripple(0, 0, t); orbPulse = t; }
      const k = clamp((t - c.birth) / 1.3);
      c.group.position.copy(ORB).lerp(tgt, ease(k)); c.group.position.y += Math.sin(k * Math.PI) * 0.7;
      const scale = Math.max(0.001, t < c.birth ? 0 : back((t - c.birth) / 1.5));
      c.group.scale.setScalar(scale);
      c.group.lookAt(camera.position.x, c.group.position.y + 0.15, camera.position.z);
      c.group.rotateY(Math.sin(t * 0.5 + c.seed) * 0.3);
      c.group.rotateZ(Math.sin(t * 0.6 + c.seed) * 0.03);
      c.shadow.position.set(c.group.position.x, 0.02, c.group.position.z);
      c.shadow.scale.setScalar(scale);
      (c.shadow.material as THREE.MeshBasicMaterial).opacity = 0.3 * clamp(1 - (c.group.position.y - 0.5) / 2.5) * clamp(scale);
    });

    renderer.render(scene, camera);
  }

  // A still frame: everything in place, with one ripple on the water.
  function render() {
    if (opts.still) { ripples.forEach((r) => r.set(0, 0, -100)); ripple(0, 0, 18); frame(20); }
  }
  function loop(now: number) {
    if (!running) return;
    frame((now - t0) / 1000);
    raf = requestAnimationFrame(loop);
  }

  // The faces use the page's fonts: draw them again once the fonts have loaded.
  void document.fonts?.ready.then(() => {
    products.forEach((c, i) => {
      const body = c.group.children[0] as THREE.Mesh;
      const mats = body.material as THREE.Material[];
      const front = mats[4] as THREE.MeshBasicMaterial;
      front.map?.dispose(); front.map = face(LINEUP[i]).t; front.needsUpdate = true;
    });
    render();
  });

  let pausedAt = 0;
  if (opts.still) render(); else raf = requestAnimationFrame(loop);
  return {
    resize(width, height, globeY, frameHeight = height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Widen the view in step with the extra height, so the frame keeps its scale.
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (height / frameHeight)));
      // Narrow screens: step the camera back so the orbit still fits.
      distScale = Math.max(1, (BASE_ASPECT / (width / frameHeight)) * 0.8);
      fog.near = 12 * distScale; fog.far = 30 * distScale; waterMat.uniforms.uFog.value = distScale; // the fog steps back with the camera
      // Shift the picture so the globe sits at globeY.
      camera.setViewOffset(width, height, 0, -(globeY - height / 2), width, height);
      camera.updateProjectionMatrix();
      if (opts.still) render();
    },
    setRunning(on) {
      if (opts.still) { render(); return; }
      if (on === running) return;
      running = on;
      if (on) { t0 += performance.now() - pausedAt; raf = requestAnimationFrame(loop); } else { pausedAt = performance.now(); cancelAnimationFrame(raf); }
    },
    dispose() {
      running = false; cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mats = mesh.material ? ([] as THREE.Material[]).concat(mesh.material) : [];
        mats.forEach((m) => { (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); });
      });
      envMap.dispose(); pmrem.dispose(); renderer.dispose();
    },
  };
}
