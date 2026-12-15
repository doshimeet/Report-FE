// The Workbench in 3D (three.js, MIT). Two looks from one layout: "soft" and "chip".
// Built into workbench-3d.js; the mockup page calls Workbench3D(canvas, look).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import logo from "../frontend/public/brand/world-bank-globe.png";

const UNIT = 40, TILT = 38 * Math.PI / 180, Q = Math.SQRT1_2;
// Places on the board are given as seen on screen: right, and towards the viewer.
const at = (right, front, y = 0) => new THREE.Vector3((right + front) * Q, y, (front - right) * Q);

window.Workbench3D = async function (canvas, look) {
  const chip = look === "chip", w = canvas.clientWidth, h = canvas.clientHeight;
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(2); gl.setSize(w, h, false); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(gl);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = chip ? .42 : .5;
  const cam = new THREE.OrthographicCamera(-w / 2 / UNIT, w / 2 / UNIT, h / 2 / UNIT, -h / 2 / UNIT, .1, 80);
  cam.position.set(Math.cos(TILT) * Q * 30, Math.sin(TILT) * 30, Math.cos(TILT) * Q * 30); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const sun = new THREE.DirectionalLight("#ffffff", chip ? 2.1 : 1.35); sun.position.set(-9, 11, -1); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sun.shadow.radius = 7; sun.shadow.bias = -.0005; scene.add(sun);

  const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .45, metalness: 0, specularIntensity: .3, ...o });
  const add = (geo, m, p, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.copy(p); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
  const block = (s, hgt, r, m, p) => add(new RoundedBoxGeometry(s, hgt, s, 6, r), m, p);
  // A flat slab with round corners and soft edges; its top is at p.y.
  const slab = (s, hgt, r, m, p) => {
    const e = .06, a = s / 2 - e, q = r - e, f = new THREE.Shape(); f.moveTo(-a + q, -a); f.lineTo(a - q, -a); f.absarc(a - q, -a + q, q, -Math.PI / 2, 0); f.lineTo(a, a - q); f.absarc(a - q, a - q, q, 0, Math.PI / 2); f.lineTo(-a + q, a); f.absarc(-a + q, a - q, q, Math.PI / 2, Math.PI); f.lineTo(-a, -a + q); f.absarc(-a + q, -a + q, q, Math.PI, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(f, { depth: hgt - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 5, curveSegments: 24 }); g.rotateX(Math.PI / 2); g.translate(0, -e, 0); return add(g, m, p);
  };
  // A picture lying on a flat top, upright as seen by the viewer.
  const face = (size, draw, p) => {
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.translate(256, 256); g.textAlign = "center"; g.textBaseline = "middle"; g.lineCap = g.lineJoin = "round"; draw(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(size, size); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI / 4);
    const o = add(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), p, false); o.receiveShadow = false; return o;
  };
  const img = new Image(); img.src = logo; await img.decode();

  const ink = chip ? "#d7efff" : "#ffffff", spots = { gathers: [-3.25, 0], checks: [3.25, 0], creates: [0, 3.3] };
  const art = {
    gathers: (g) => { g.fillStyle = ink; g.font = "600 150px Geist"; ["99.5", "62.5"].forEach((n, j) => g.fillText(n, 0, j * 156 - 70)); },
    checks: (g) => { g.strokeStyle = ink; g.lineWidth = 46; g.beginPath(); g.moveTo(-150, 12); g.lineTo(-72, 104); g.lineTo(78, -104); g.moveTo(-8, 70); g.lineTo(22, 104); g.lineTo(172, -104); g.stroke(); },
    creates: (g) => { g.fillStyle = ink; g.beginPath(); g.roundRect(-108, -160, 216, 320, 20); g.fill(); g.fillStyle = chip ? "#0b3f6e" : "#0071bc"; g.fillRect(-78, -126, 110, 24); g.globalAlpha = .35; g.fillRect(-78, -84, 156, 14); g.globalAlpha = 1;
      [44, 70, 62, 104, 128].forEach((b, i) => g.fillRect(-78 + i * 33, 86 - b, 23, b)); g.globalAlpha = .35; g.fillRect(-78, 112, 156, 14); g.globalAlpha = 1; },
  };

  // The board.
  const top = 0;
  if (chip) slab(8.1, .4, .7, mat("#03294f", { roughness: .7, specularIntensity: .12 }), at(0, 0));
  else { slab(8.1, .36, 1.1, mat("#e9f2f9", { roughness: .5 }), at(0, 0)); slab(8.5, .26, 1.25, mat("#0071bc", { roughness: .35 }), at(0, 0, -.38)); }

  // Tracks, and the pulses that run along them.
  const runs = [], track = (pts, curve) => {
    let path; if (curve) path = new THREE.CatmullRomCurve3(pts, false, "catmullrom", .35); else { path = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1], pts[i])); }
    const m = chip ? mat("#4c9fd6", { metalness: .7, roughness: .35 }) : mat("#8cc6ec", { roughness: .5 });
    if (curve) add(new THREE.TubeGeometry(path, 60, .05, 10), m, new THREE.Vector3(), false); else path.curves.forEach((c) => { add(new THREE.TubeGeometry(c, 1, .03, 8), m, new THREE.Vector3(), false); add(new THREE.SphereGeometry(.03, 8, 8), m, c.v2, false); });
    runs.push(path); return path;
  };
  const y = top + .015;
  if (chip) {
    const lanes = [-.62, -.31, 0, .31, .62];
    for (const a of lanes) { track([at(a * 1.5, -4.9 + Math.abs(a * 1.5), y), at(a * 1.5, -3.6, y), at(a, -3.1, y), at(a, -1.2, y)]); track([at(a, 1.2, y), at(a, 2.4, y)]); track([at(-1.2, a, y), at(-2.5, a, y)]); track([at(1.2, a, y), at(2.5, a, y)]); }
  } else {
    for (const a of [-.45, 0, .45]) { track([at(a * .7, -4.9 + Math.abs(a) * .4, y), at(a * 1.4, -3.6, y), at(a, -1.5, y)], true); track([at(-1.4, a, y), at(-1.9, a * 1.25, y), at(-2.4, a, y)], true); track([at(1.4, a, y), at(1.9, a * 1.25, y), at(2.4, a, y)], true); track([at(a, 1.4, y), at(a * 1.25, 1.9, y), at(a, 2.4, y)], true); }
  }
  const pulses = runs.map((path, i) => { const o = new THREE.Mesh(new THREE.SphereGeometry(chip ? .07 : .095, 14, 14), new THREE.MeshBasicMaterial({ color: chip ? "#a5e6ff" : "#0071bc" })); scene.add(o); return { o, path, off: (i * .37) % 1 }; });

  if (chip) {
    // A processor in its socket: legs, dark package, brushed metal lid.
    const metal = mat("#c9d6e0", { metalness: 1, roughness: .28 }), dark = mat("#0a1420", { roughness: .5 });
    const legs = (p, s, n, len) => { const geo = new RoundedBoxGeometry(.075, .07, len, 2, .02), mesh = new THREE.InstancedMesh(geo, metal, n * 4), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1); let k = 0;
      for (let side = 0; side < 4; side++) for (let i = 0; i < n; i++) { const v = new THREE.Vector3((i - (n - 1) / 2) * (s * .84 / (n - 1)), .05, s / 2 + len * .3).applyAxisAngle(up, side * Math.PI / 2); q.setFromAxisAngle(up, side * Math.PI / 2); mesh.setMatrixAt(k++, m4.compose(v.add(p), q, one)); } mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); };
    const O = new THREE.Vector3(); legs(O, 2.7, 13, .5); block(2.7, .34, .06, dark, at(0, 0, .2)); block(2.15, .22, .09, mat("#1279c4", { metalness: .75, roughness: .3, clearcoat: .5 }), at(0, 0, .44));
    face(1.75, (g) => { g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 250, 0, 7); g.fill(); g.drawImage(img, -205, -205, 410, 410); }, at(0, 0, .56));
    for (const [n, [r, f]] of Object.entries(spots)) { const p = at(r, f); legs(p, 1.5, 8, .3); block(1.5, .3, .05, dark, at(r, f, .18)); face(1.3, art[n], at(r, f, .34)); }
    // Small parts, as on any board.
    const cap = new RoundedBoxGeometry(.3, .13, .17, 3, .03), body = mat("#8fa9bd", { roughness: .5 });
    for (const [x, z] of [[-3.4, -1.2], [-3.4, -.8], [-3.4, -.4], [-1.2, -3.4], [-.8, -3.4], [-.4, -3.4], [3.45, .5], [3.45, .9], [3.45, 1.3], [.5, 3.45], [.9, 3.45], [1.3, 3.45]]) { const o = add(cap, body, new THREE.Vector3(x, .07, z)); if (Math.abs(z) > Math.abs(x)) o.rotation.y = Math.PI / 2; }
    for (const [x, z] of [[-3.4, 3.4], [3.4, -3.4]]) { const o = add(new THREE.TorusGeometry(.17, .055, 12, 32), metal, new THREE.Vector3(x, .01, z)); o.rotation.x = Math.PI / 2; }
  } else {
    // A round hub and three round stations: the parts of a workbench, not of a computer.
    const puck = (R, H, m, p) => { const c = .09, s = new THREE.Shape(), pts = [[0, 0], [R, 0]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push([R - c + Math.cos(a) * c, H - c + Math.sin(a) * c]); } pts.push([0, H]); return add(new THREE.LatheGeometry(pts.map(([x, yy]) => new THREE.Vector2(x, yy)), 96), m, p); };
    const blue = mat("#0065b0", { roughness: .45, specularIntensity: .25, clearcoat: .15 }), white = mat("#ffffff", { roughness: .5 });
    puck(1.72, .22, white, at(0, 0, 0)); puck(1.46, .78, blue, at(0, 0, 0)); puck(1.14, .86, white, at(0, 0, 0));
    face(1.95, (g) => g.drawImage(img, -240, -240, 480, 480), at(0, 0, .875));
    for (const [n, [r, f]] of Object.entries(spots)) { puck(1.2, .14, white, at(r, f, 0)); puck(1.04, .42, blue, at(r, f, 0)); face(1.75, art[n], at(r, f, .435)); }
  }
  // Seconds in, picture out. Every pulse comes round in 2.2 seconds, so the clip loops.
  const draw = (s) => { for (const { o, path, off } of pulses) { const k = (s / 2.2 + off) % 1; o.position.copy(path.getPointAt(k)); o.position.y = y + .05; o.scale.setScalar(Math.min(1, k * 8, (1 - k) * 8) + .001); } gl.render(scene, cam); };
  const on = (right, front, yy = 0) => { const v = at(right, front, yy).project(cam); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }; };
  return { draw, on, spots };
};
