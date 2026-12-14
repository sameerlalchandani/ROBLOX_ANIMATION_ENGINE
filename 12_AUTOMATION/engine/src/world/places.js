// Place kit (13 Dec, set library part 2): shop, hospital, office furniture and outdoor pieces (palm, umbrella, rock,
// log, city block, traffic light), plus three open-air world templates (forest, beach, city_street) that WorldBuilder
// merges into its TEMPLATES. Same toy style as rooms.js: rounded blocks, flat colours, soft bevels. Props face +Z.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mat, emissive, woodTex, grassTex, asphaltTex, brickTex } from "../core/materials.js";
import { rng } from "../core/util.js";
import { voxelTree, bush, streetLamp, bench, bin, cloud } from "./props.js";

const rb = (w, h, d, r = 0.04, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
function M(geo, material, cast = true, receive = true) { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = receive; return m; }
function at(obj, x, y, z, ry = 0) { obj.position.set(x, y, z); obj.rotation.y = ry; return obj; }
const wood = (c) => mat("#ffffff", "wood", { map: woodTex(c), roughness: 0.7 });
const paint = (c, r = 0.5) => mat(c, "paint", { roughness: r });
const BRIGHT = ["#d84a3a", "#3a78c8", "#e8c040", "#3a9a5a", "#8a4ac8", "#e88a3a", "#f4f1ea"];

// --- shop ---
// Shop counter (customer side +Z) with a cash register and a small jar of sweets.
export function shopCounter(o = {}) {
  const g = new THREE.Group(); g.name = "shopCounter"; const W = o.w ?? 2.2;
  g.add(at(M(rb(W, 0.95, 0.7, 0.04), paint(o.color || "#3a9a5a")), 0, 0.475, 0));
  g.add(at(M(rb(W + 0.08, 0.06, 0.78, 0.02), wood(o.top || "#d8b070")), 0, 0.98, 0));
  g.add(at(M(rb(W - 0.2, 0.08, 0.02, 0.01), paint("#f4f1ea")), 0, 0.75, 0.355));
  // register
  const reg = new THREE.Group(); reg.position.set(W / 2 - 0.45, 1.01, -0.05); g.add(reg);
  reg.add(at(M(rb(0.42, 0.14, 0.36, 0.03), paint("#4a4e5a")), 0, 0.07, 0));
  const scr = M(rb(0.3, 0.2, 0.04, 0.02), paint("#4a4e5a")); scr.position.set(0, 0.26, -0.08); scr.rotation.x = -0.3; reg.add(scr);
  const disp = M(new THREE.PlaneGeometry(0.24, 0.13), emissive("#7ee0a0", 1.2)); disp.position.set(0, 0.267, -0.057); disp.rotation.x = -0.3; reg.add(disp);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) reg.add(at(M(rb(0.07, 0.02, 0.06, 0.01), paint(BRIGHT[(i + j) % 4])), -0.1 + i * 0.1, 0.15, 0.04 + j * 0.08));
  // sweets jar
  const jar = M(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 20), mat("#dff2ff", "glass", { transparent: true, opacity: 0.45, roughness: 0.1 })); jar.position.set(-W / 2 + 0.35, 1.13, 0.05); g.add(jar);
  const r = rng(o.seed ?? 6); for (let i = 0; i < 9; i++) g.add(at(M(new THREE.SphereGeometry(0.035, 10, 8), paint(BRIGHT[i % 6], 0.3)), -W / 2 + 0.35 + r.range(-0.06, 0.06), 1.05 + r.range(0, 0.1), 0.05 + r.range(-0.06, 0.06)));
  g.userData.top = 1.01; return g;
}

// Shop shelf: four shelves of colourful boxes, cans and bottles.
export function goodsShelf(o = {}) {
  const g = new THREE.Group(); g.name = "goodsShelf"; const W = o.w ?? 1.8, H = o.h ?? 2.0, D = 0.45, r = rng(o.seed ?? 9), fr = paint(o.color || "#f4f1ea", 0.4);
  g.add(at(M(rb(W, H, 0.04, 0.01), fr), 0, H / 2, -D / 2));
  for (const sx of [-1, 1]) g.add(at(M(rb(0.05, H, D, 0.015), fr), sx * (W / 2 - 0.025), H / 2, 0));
  const n = o.shelves ?? 4;
  for (let k = 0; k < n; k++) {
    const y = 0.12 + k * ((H - 0.2) / n);
    g.add(at(M(rb(W - 0.08, 0.04, D - 0.02, 0.01), fr), 0, y, 0));
    g.add(at(M(rb(W - 0.08, 0.06, 0.015, 0.005), paint(o.label || "#d84a3a")), 0, y - 0.01, D / 2 - 0.01));
    for (let x = -W / 2 + 0.14; x < W / 2 - 0.12;) {
      const kind = r(), c = paint(BRIGHT[Math.floor(r() * 6)], 0.4);
      if (kind < 0.45) { const w = r.range(0.14, 0.22), h = r.range(0.18, 0.3); g.add(at(M(rb(w, h, 0.22, 0.015), c), x + w / 2, y + 0.02 + h / 2, 0.02)); x += w + 0.03; }
      else if (kind < 0.75) { for (let i = 0; i < 2; i++) g.add(at(M(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 16), c), x + 0.05 + i * 0.11, y + 0.085, 0.04)); x += 0.24; }
      else { g.add(at(M(new THREE.CylinderGeometry(0.045, 0.055, 0.26, 16), c), x + 0.06, y + 0.15, 0.03)); g.add(at(M(new THREE.CylinderGeometry(0.02, 0.025, 0.06, 10), paint("#f4f1ea")), x + 0.06, y + 0.31, 0.03)); x += 0.15; }
    }
  }
  return g;
}

// Glass-door drinks fridge with a lit inside.
export function fridgeCase(o = {}) {
  const g = new THREE.Group(); g.name = "fridgeCase"; const W = o.w ?? 1.0, H = 2.0, r = rng(o.seed ?? 3);
  g.add(at(M(rb(W, H, 0.6, 0.04), paint(o.color || "#e8ecf0", 0.35)), 0, H / 2, 0));
  const inside = M(new THREE.PlaneGeometry(W - 0.12, H - 0.4), emissive("#eaf6ff", 0.7)); inside.position.set(0, H / 2 + 0.05, 0.296); g.add(inside);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) g.add(at(M(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 12), paint(BRIGHT[Math.floor(r() * 5)], 0.3)), -W / 2 + 0.14 + i * ((W - 0.28) / 5), 0.45 + k * 0.38, 0.27));
  g.add(at(M(rb(0.04, H - 0.2, 0.04, 0.01), paint("#9aa4b0", 0.3)), 0, H / 2 + 0.05, 0.32));
  g.add(at(M(rb(W, 0.24, 0.62, 0.03), paint(o.band || "#3a78c8")), 0, H - 0.1, 0));
  return g;
}

// Fruit stand: a slanted crate of round fruit.
export function fruitStand(o = {}) {
  const g = new THREE.Group(); g.name = "fruitStand"; const r = rng(o.seed ?? 2);
  g.add(at(M(rb(1.0, 0.6, 0.6, 0.03), wood(o.wood || "#b88850")), 0, 0.3, 0));
  const tray = new THREE.Group(); tray.position.set(0, 0.66, 0); tray.rotation.x = 0.35; g.add(tray);
  tray.add(at(M(rb(1.0, 0.1, 0.6, 0.02), wood("#a87840")), 0, 0, 0));
  const fruit = o.fruit || ["#d83a2a", "#e88a2a", "#e8c040", "#5ab040"];
  for (let i = 0; i < 3; i++) for (let x = 0; x < 8; x++) tray.add(at(M(new THREE.SphereGeometry(0.055, 14, 10), paint(fruit[i % fruit.length], 0.35)), -0.42 + x * 0.12 + r.range(-0.01, 0.01), 0.09, -0.18 + i * 0.18));
  return g;
}

// --- hospital ---
export function hospitalBed(o = {}) {
  const g = new THREE.Group(); g.name = "hospitalBed"; const W = 1.0, L = 2.1, metal = paint("#c8d0d8", 0.3);
  g.add(at(M(rb(W, 0.12, L, 0.03), metal), 0, 0.55, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { g.add(at(M(rb(0.05, 0.5, 0.05, 0.01), metal), sx * 0.42, 0.3, sz * 0.95)); g.add(at(M(new THREE.SphereGeometry(0.05, 12, 8), paint("#3a3e48")), sx * 0.42, 0.05, sz * 0.95)); }
  g.add(at(M(rb(W - 0.06, 0.16, L - 0.1, 0.06), mat("#f4f6f8", "fabric")), 0, 0.69, 0));
  g.add(at(M(rb(W + 0.02, 0.1, L * 0.55, 0.05), mat(o.blanket || "#8ab8e0", "fabric")), 0, 0.79, L * 0.2));
  const back = M(rb(W - 0.08, 0.14, 0.7, 0.06), mat("#f4f6f8", "fabric")); back.position.set(0, 0.92, -L / 2 + 0.4); back.rotation.x = -0.6; g.add(back);
  g.add(at(M(rb(W * 0.6, 0.12, 0.34, 0.06), mat("#ffffff", "fabric")), 0, 1.1, -L / 2 + 0.22));
  g.add(at(M(rb(W, 0.7, 0.06, 0.03), metal), 0, 0.85, -L / 2));
  for (const sx of [-1, 1]) g.add(at(M(rb(0.04, 0.2, L * 0.5, 0.015), metal), sx * (W / 2 + 0.02), 0.86, -0.1));
  g.userData.top = 0.8; return g;
}

export function ivStand() {
  const g = new THREE.Group(); g.name = "ivStand"; const metal = paint("#b8c0c8", 0.25);
  g.add(at(M(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 10), metal), 0, 0.95, 0));
  for (let i = 0; i < 5; i++) { const leg = M(rb(0.28, 0.03, 0.04, 0.01), metal); leg.position.set(Math.sin(i * 1.257) * 0.13, 0.03, Math.cos(i * 1.257) * 0.13); leg.rotation.y = i * 1.257 + Math.PI / 2; g.add(leg); }
  g.add(at(M(rb(0.4, 0.02, 0.02, 0.008), metal), 0, 1.86, 0));
  g.add(at(M(rb(0.16, 0.24, 0.05, 0.04), mat("#e8f4ff", "glass", { transparent: true, opacity: 0.75, roughness: 0.1 })), 0.15, 1.68, 0));
  return g;
}

// Heart-rate monitor on a pole, screen glowing green.
export function vitalsMonitor() {
  const g = new THREE.Group(); g.name = "vitalsMonitor"; const metal = paint("#b8c0c8", 0.25);
  g.add(at(M(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 10), metal), 0, 0.65, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 20), metal), 0, 0.02, 0));
  g.add(at(M(rb(0.5, 0.38, 0.12, 0.04), paint("#3a3e48")), 0, 1.45, 0));
  const scr = M(new THREE.PlaneGeometry(0.42, 0.3), emissive("#0e2a1c", 1)); scr.position.set(0, 1.45, 0.061); g.add(scr);
  const pts = [[-0.19, 0], [-0.08, 0], [-0.05, 0.08], [-0.02, -0.07], [0.01, 0.1], [0.04, 0], [0.19, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#6af0a0", toneMapped: false })); line.position.set(0, 1.47, 0.063); g.add(line);
  return g;
}

// Pale green curtain on a ceiling rail, partly drawn.
export function privacyCurtain(o = {}) {
  const g = new THREE.Group(); g.name = "privacyCurtain"; const W = o.w ?? 2.0, H = o.h ?? 2.3, c = mat(o.color || "#a8d8c8", "fabric", { side: THREE.DoubleSide });
  g.add(at(M(rb(W + 0.2, 0.04, 0.04, 0.01), paint("#c8d0d8", 0.3)), 0, H + 0.05, 0));
  for (let i = 0; i < Math.round(W / 0.16); i++) g.add(at(M(rb(0.17, H - 0.2, 0.05, 0.025), c), -W / 2 + 0.08 + i * 0.16, H / 2 + 0.1, (i % 2) * 0.05));
  return g;
}

// --- office ---
export function officeDesk(o = {}) {
  const g = new THREE.Group(); g.name = "officeDesk"; const W = o.w ?? 1.5, D = 0.75, H = 0.74;
  g.add(at(M(rb(W, 0.05, D, 0.015), wood(o.top || "#e0c8a0")), 0, H, 0));
  for (const sx of [-1, 1]) g.add(at(M(rb(0.05, H, D - 0.06, 0.015), paint("#5a5e6a", 0.4)), sx * (W / 2 - 0.04), H / 2, 0));
  g.add(at(M(rb(0.42, 0.6, D - 0.1, 0.02), paint("#5a5e6a", 0.4)), W / 2 - 0.27, 0.36, 0));
  // monitor (screen faces +Z, the worker sits at +Z)
  g.add(at(M(rb(0.06, 0.25, 0.06, 0.02), paint("#2e3038")), 0, H + 0.13, -0.18));
  g.add(at(M(rb(0.62, 0.38, 0.04, 0.02), paint("#2e3038")), 0, H + 0.42, -0.18));
  const scr = M(new THREE.PlaneGeometry(0.56, 0.32), emissive(o.screen || "#8ac4f0", 0.9)); scr.position.set(0, H + 0.42, -0.158); g.add(scr);
  g.add(at(M(rb(0.44, 0.02, 0.15, 0.01), paint("#e8eaee", 0.4)), 0, H + 0.035, 0.12));
  g.add(at(M(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), paint(o.mug || "#d84a3a")), -W / 2 + 0.25, H + 0.075, 0.1));
  for (let i = 0; i < 2; i++) g.add(at(M(rb(0.24, 0.02, 0.32, 0.005), paint("#f4f4f0", 0.6)), -W / 2 + 0.3, H + 0.035 + i * 0.022, -0.15, 0.1 * i));
  if (o.chair !== false) { const c = officeChair(o.chairColor); c.position.set(-0.05, 0, D / 2 + 0.3); c.rotation.y = Math.PI; g.add(c); }
  return g;
}

export function officeChair(color = "#2e3442") {
  const g = new THREE.Group(); g.name = "officeChair"; const m = paint(color, 0.6), metal = paint("#9aa0a8", 0.3);
  g.add(at(M(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 10), metal), 0, 0.25, 0));
  for (let i = 0; i < 5; i++) { const leg = M(rb(0.3, 0.03, 0.05, 0.01), metal); leg.position.set(Math.sin(i * 1.257) * 0.15, 0.06, Math.cos(i * 1.257) * 0.15); leg.rotation.y = i * 1.257 + Math.PI / 2; g.add(leg); }
  g.add(at(M(rb(0.48, 0.09, 0.46, 0.04), m), 0, 0.46, 0));
  g.add(at(M(rb(0.46, 0.55, 0.08, 0.04), m), 0, 0.82, -0.21));
  return g;
}

export function filingCabinet(o = {}) {
  const g = new THREE.Group(); g.name = "filingCabinet"; const n = o.drawers ?? 3, m = paint(o.color || "#8a9aa8", 0.35);
  g.add(at(M(rb(0.5, 0.42 * n, 0.6, 0.02), m), 0, 0.21 * n, 0));
  for (let i = 0; i < n; i++) { g.add(at(M(rb(0.44, 0.36, 0.02, 0.01), paint("#9aaab8", 0.35)), 0, 0.21 + i * 0.42, 0.305)); g.add(at(M(rb(0.14, 0.03, 0.03, 0.01), paint("#d8dce0", 0.2)), 0, 0.3 + i * 0.42, 0.325)); }
  return g;
}

export function waterCooler() {
  const g = new THREE.Group(); g.name = "waterCooler";
  g.add(at(M(rb(0.36, 1.0, 0.36, 0.03), paint("#f0f2f4", 0.4)), 0, 0.5, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 20), mat("#7ec0f0", "glass", { transparent: true, opacity: 0.6, roughness: 0.1 })), 0, 1.22, 0));
  for (const [x, c] of [[-0.06, "#3a78c8"], [0.06, "#d84a3a"]]) g.add(at(M(rb(0.04, 0.05, 0.04, 0.01), paint(c)), x, 0.78, 0.19));
  return g;
}

// --- outdoor ---
export function palmTree(seed = 1, scale = 1) {
  const r = rng(seed), g = new THREE.Group(); g.name = "palmTree";
  const trunk = paint("#a8804e", 0.8), leaf = mat("#3aa048", "foliage", { side: THREE.DoubleSide }), segs = 8, lean = r.range(-0.25, 0.25);
  let top = new THREE.Vector3();
  for (let i = 0; i < segs; i++) { const s = M(new THREE.CylinderGeometry(0.13 - i * 0.006, 0.16 - i * 0.006, 0.55, 10), trunk); const y = 0.27 + i * 0.5; s.position.set(Math.sin(i / segs * 1.2) * lean * i * 0.25, y, 0); s.rotation.z = -lean * 0.3; g.add(s); top.set(s.position.x, y + 0.28, 0); }
  for (let k = 0; k < 7; k++) {
    const f = new THREE.Group(); f.position.copy(top); f.rotation.y = k * 0.9 + r.range(-0.2, 0.2); g.add(f);
    const blade = M(rb(0.32, 0.03, 1.6, 0.012), leaf); blade.position.set(0, -0.15, 0.75); blade.rotation.x = 0.4; f.add(blade);
  }
  for (let k = 0; k < 3; k++) g.add(at(M(new THREE.SphereGeometry(0.09, 12, 10), paint("#6a4a2a", 0.6)), top.x + Math.sin(k * 2.1) * 0.12, top.y - 0.15, Math.cos(k * 2.1) * 0.12));
  g.scale.setScalar(scale); return g;
}

export function beachUmbrella(o = {}) {
  const g = new THREE.Group(); g.name = "beachUmbrella"; const cols = o.colors || ["#d84a3a", "#f4f1ea"], R = 1.1, n = 8;
  g.add(at(M(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 10), paint("#f4f1ea")), 0, 1.05, 0));
  for (let i = 0; i < n; i++) { const seg = M(new THREE.ConeGeometry(R, 0.45, 2 * n, 1, true, (i / n) * Math.PI * 2, Math.PI * 2 / n), mat(cols[i % cols.length], "fabric", { side: THREE.DoubleSide })); seg.position.y = 2.15; g.add(seg); }
  return g;
}

export function beachTowel(o = {}) {
  const g = new THREE.Group(); g.name = "beachTowel";
  const cols = o.colors || ["#3a78c8", "#f4f1ea"];
  for (let i = 0; i < 6; i++) g.add(at(M(rb(0.8, 0.02, 0.27, 0.01), mat(cols[i % 2], "fabric")), 0, 0.012, -0.8 + i * 0.27 + 0.13));
  return g;
}

export function sandcastle(scale = 1) {
  const g = new THREE.Group(); g.name = "sandcastle"; const s = paint("#e8cc8a", 0.95);
  g.add(at(M(rb(0.6, 0.22, 0.6, 0.04), s), 0, 0.11, 0));
  for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) { g.add(at(M(new THREE.CylinderGeometry(0.09, 0.11, 0.32, 14), s), x, 0.16, z)); g.add(at(M(new THREE.ConeGeometry(0.1, 0.14, 14), s), x, 0.39, z)); }
  g.add(at(M(new THREE.CylinderGeometry(0.13, 0.16, 0.42, 16), s), 0, 0.43, 0));
  g.add(at(M(new THREE.PlaneGeometry(0.14, 0.09), mat("#d84a3a", "fabric", { side: THREE.DoubleSide })), 0.07, 0.86, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), paint("#6a4a2a")), 0, 0.77, 0));
  g.scale.setScalar(scale); return g;
}

export function rock(seed = 1, scale = 1, color = "#8a8e94") {
  const r = rng(seed), g = new THREE.Group(); g.name = "rock";
  for (let i = 0; i < 2; i++) { const m = M(new THREE.DodecahedronGeometry(r.range(0.3, 0.45) * scale, 1), mat(color, "rock", { roughness: 0.9 })); m.scale.y = r.range(0.55, 0.8); m.position.set(r.range(-0.2, 0.2) * scale, 0.15 * scale, r.range(-0.15, 0.15) * scale); m.rotation.set(r() * 3, r() * 3, r() * 3); g.add(m); }
  return g;
}

export function log(o = {}) {
  const g = new THREE.Group(); g.name = "log"; const L = o.l ?? 2.0, R = o.r ?? 0.22;
  const b = M(new THREE.CylinderGeometry(R, R * 1.05, L, 14), paint("#7a5233", 0.85)); b.rotation.z = Math.PI / 2; b.position.y = R; g.add(b);
  for (const sx of [-1, 1]) { const e = M(new THREE.CircleGeometry(R * 0.94, 14), paint("#d8b080", 0.8)); e.position.set(sx * (L / 2 + 0.002), R, 0); e.rotation.y = sx * Math.PI / 2; g.add(e); }
  g.userData.height = R * 2; return g;
}

export function mushroom(seed = 1, scale = 1) {
  const r = rng(seed), g = new THREE.Group(); g.name = "mushroom";
  for (let i = 0; i < 3; i++) { const s = r.range(0.6, 1.1) * scale, x = r.range(-0.15, 0.15), z = r.range(-0.15, 0.15);
    g.add(at(M(new THREE.CylinderGeometry(0.03 * s, 0.04 * s, 0.14 * s, 10), paint("#f4f1ea")), x, 0.07 * s, z));
    const cap = M(new THREE.SphereGeometry(0.09 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), paint("#d83a2a", 0.4)); cap.position.set(x, 0.13 * s, z); g.add(cap); }
  return g;
}

// City building with a shopfront: brick or painted block, window grid, ground-floor glass, striped awning, a sign.
export function cityBlock(o = {}) {
  const r = rng(o.seed ?? 1), g = new THREE.Group(); g.name = "cityBlock";
  const W = o.w ?? r.range(5, 7), F = o.floors ?? r.int(3, 5), D = o.d ?? 6, H = 1.0 + F * 2.6;
  const wallC = o.wall || r.pick(["#c86a50", "#e8d8b8", "#8ab0c8", "#e0b080", "#b8c8a0", "#d89890"]);
  const wall = o.brick ?? r() < 0.4 ? mat("#ffffff", "paint", { map: brickTex(wallC), roughness: 0.9 }) : paint(wallC, 0.85);
  g.add(at(M(rb(W, H, D, 0.06), wall), 0, H / 2, -D / 2));
  g.add(at(M(rb(W + 0.2, 0.3, D + 0.2, 0.05), paint("#f4f1ea", 0.6)), 0, H + 0.15, -D / 2));
  const win = paint(o.night ? "#ffd890" : "#9fc8e8", 0.2), frame = paint("#f4f1ea", 0.5);
  for (let f = 1; f < F; f++) for (let x = -W / 2 + 0.9; x < W / 2 - 0.5; x += 1.3) {
    const y = 1.0 + f * 2.6 - 1.0;
    g.add(at(M(rb(0.9, 1.25, 0.06, 0.02), frame), x + 0.2, y, 0.01));
    const p = M(new THREE.PlaneGeometry(0.76, 1.1), o.night && r() < 0.6 ? emissive("#ffd890", 1.2) : win); p.position.set(x + 0.2, y, 0.045); g.add(p);
  }
  // shopfront
  const sf = paint(o.shop || r.pick(["#3a78c8", "#3a9a5a", "#d84a3a", "#2e3442"]), 0.4);
  g.add(at(M(rb(W - 0.6, 2.4, 0.1, 0.02), sf), 0, 1.3, 0.03));
  const glass = M(new THREE.PlaneGeometry(W - 2.2, 1.6), o.night ? emissive("#ffe0a8", 0.9) : mat("#cfe6f4", "glass", { roughness: 0.1 })); glass.position.set(-0.4, 1.2, 0.085); g.add(glass);
  g.add(at(M(rb(0.95, 2.1, 0.06, 0.02), paint("#5a3a28", 0.6)), W / 2 - 1.0, 1.05, 0.08));
  // awning stripes
  const aw = new THREE.Group(); aw.position.set(0, 2.6, 0.5); aw.rotation.x = 0.4; g.add(aw);
  const ac = [o.awning || r.pick(["#d84a3a", "#3a78c8", "#3a9a5a", "#e8c040"]), "#f4f1ea"];
  for (let i = 0, n = Math.round((W - 0.6) / 0.35); i < n; i++) aw.add(at(M(rb(0.35, 0.04, 1.0, 0.01), mat(ac[i % 2], "fabric")), -(W - 0.6) / 2 + 0.175 + i * 0.35, 0, 0));
  g.add(at(M(rb(Math.min(3, W - 1.5), 0.5, 0.08, 0.03), paint("#f4f1ea", 0.4)), 0, 3.2, 0.06));
  g.add(at(M(rb(Math.min(2.6, W - 1.9), 0.18, 0.02, 0.01), paint(ac[0], 0.4)), 0, 3.2, 0.11));
  g.userData.width = W; g.userData.depth = D; return g;
}

export function trafficLight(o = {}) {
  const g = new THREE.Group(); g.name = "trafficLight"; const m = paint("#2e3442", 0.4), on = o.on || "green";
  g.add(at(M(new THREE.CylinderGeometry(0.07, 0.08, 3.2, 12), m), 0, 1.6, 0));
  g.add(at(M(rb(0.34, 0.95, 0.3, 0.06), m), 0, 3.4, 0.05));
  for (const [i, c] of [["red", "#ff3a2a"], ["amber", "#ffb020"], ["green", "#3aff7a"]].entries()) {
    const l = M(new THREE.CircleGeometry(0.1, 18), c[0] === on ? emissive(c[1], 2.5) : paint("#3a3e48", 0.3)); l.position.set(0, 3.72 - i * 0.3, 0.205); g.add(l);
  }
  return g;
}

// --- open-air templates (merged into WorldBuilder TEMPLATES). Camera convention as the rooms: the action is near the
// origin, the camera side is +Z, the backdrop recedes toward -Z.
function ground(W, size, color, tex) { const gr = M(new THREE.PlaneGeometry(size, size), mat(tex ? "#ffffff" : color, "paint", { ...(tex ? { map: tex } : {}), roughness: 0.95 }), false, true); gr.rotation.x = -Math.PI / 2; W.add(gr); return gr; }

export const PLACE_TEMPLATES = {
  // Forest clearing: grass, a ring of voxel trees thick toward the back, bushes, rocks, a log, mushrooms, a dirt path.
  forest(W, s) {
    const r = rng(s.seed ?? 31);
    ground(W, 300, null, grassTex());
    const path = M(new THREE.PlaneGeometry(1.6, 40), paint(s.path || "#a8865a", 0.95), false, true); path.rotation.x = -Math.PI / 2; path.rotation.z = 0.15; path.position.set(0.4, 0.01, -10); W.add(path);
    const clear = s.clearing ?? 4.5;
    for (let i = 0; i < (s.trees ?? 70); i++) {
      const a = r.range(-Math.PI * 0.95, Math.PI * 0.95) + Math.PI, d = clear + r.range(0, 22) * (Math.cos(a) < 0 ? 0.6 : 1);
      const x = Math.sin(a) * d, z = Math.cos(a) * d - 2; if (z > 3.5 || (z > -0.5 && Math.abs(x) < 7.5)) continue;  // keep the camera side open (cameras stand up to ~6 m out)
      if (Math.abs(x - 0.4 + (z + 10) * 0.15) < 1.2 && z < 0) continue;  // and the path clear
      const t = voxelTree(100 + i, r.range(0.9, 1.35), r.pick([null, "#4f9a3e", "#3e8a3a", "#5aa84a"])); t.position.set(x, 0, z); t.rotation.y = r() * 6; W.add(t);
    }
    for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, d = clear + r.range(-0.5, 3); const x = Math.sin(a) * d, z = Math.cos(a) * d - 2; if (z > 2.5) continue; const b = bush(200 + i, r.range(0.8, 1.2)); b.position.set(x, 0, z); W.add(b); }
    for (const [i, p] of (s.rocks || [[-3, 0, -2.5], [3.4, 0, -3.5], [-2, 0, 1.8]]).entries()) { const k = rock(40 + i, 1.1); k.position.set(...p); W.add(k); }
    const lg = log({}); lg.position.set(...(s.logAt || [-2.2, 0, -0.8])); lg.rotation.y = 0.5; W.add(lg); W.anchors.log = { p: [lg.position.x, 0.44, lg.position.z], ry: 0 };
    for (const [i, p] of [[1.6, 0, -1.8], [-1.0, 0, -3.2], [2.6, 0, 1.0]].entries()) { const m = mushroom(70 + i, 1.4); m.position.set(...p); W.add(m); }
    W.anchors.center = { p: [0, 0, 0], ry: 0 };
    W.bounds = { center: new THREE.Vector3(0, 1, -2), radius: 14 };
  },

  // Beach: sand, sea to the horizon with a foam line, palms, an umbrella and towel, a sandcastle, a few rocks.
  beach(W, s) {
    const r = rng(s.seed ?? 12);
    ground(W, 300, s.sand || "#ecd6a0");
    const seaZ = s.seaZ ?? -7;
    const sea = M(new THREE.PlaneGeometry(600, 300), mat(s.sea || "#3aa8d8", "plastic", { roughness: 0.15, metalness: 0.05, clearcoat: 0.6 }), false, true); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.03, seaZ - 150); W.add(sea);
    const shallow = M(new THREE.PlaneGeometry(600, 3), mat("#7ed4e8", "plastic", { roughness: 0.2 }), false, true); shallow.rotation.x = -Math.PI / 2; shallow.position.set(0, 0.035, seaZ - 1.5); W.add(shallow);
    const foam = M(new THREE.PlaneGeometry(600, 0.35), paint("#f8fbff", 0.6), false, true); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.04, seaZ); W.add(foam);
    const wet = M(new THREE.PlaneGeometry(600, 1.4), paint("#d8bc84", 0.5), false, true); wet.rotation.x = -Math.PI / 2; wet.position.set(0, 0.02, seaZ + 0.85); W.add(wet);
    for (const [i, p] of (s.palms || [[-4.5, 0, -2.5], [-6.5, 0, 0.5], [5.2, 0, -3.0], [7.5, 0, 1.0]]).entries()) { const pt = palmTree(10 + i, r.range(0.95, 1.2)); pt.position.set(...p); pt.rotation.y = r() * 6; W.add(pt); }
    if (s.umbrella !== false) { const u = beachUmbrella({}); u.position.set(...(s.umbrellaAt || [2.6, 0, -1.2])); W.add(u); const t = beachTowel({}); t.position.set(2.1, 0, -0.6); t.rotation.y = 0.3; W.add(t); }
    const sc = sandcastle(1.2); sc.position.set(...(s.castleAt || [-1.8, 0, -2.2])); W.add(sc);
    for (const [i, p] of [[-8, 0, -5.5], [9, 0, -5.2]].entries()) { const k = rock(60 + i, 1.6, "#9a9488"); k.position.set(...p); W.add(k); }
    for (let i = 0; i < 4; i++) { const c = cloud(300 + i, 3); c.position.set(-60 + i * 40, 24 + r.range(0, 8), -150); W.add(c); }
    W.anchors.center = { p: [0, 0, 0], ry: 0 }; W.anchors.shore = { p: [0, 0, seaZ + 1.2], ry: 0 };
    W.bounds = { center: new THREE.Vector3(0, 1, -2), radius: 14 };
  },

  // City street: a wide pavement at the origin running along X, a road behind it (toward -Z), a row of shopfront
  // blocks across the road, more blocks on the near side out of shot, lamps, a bench, a bin, a traffic light.
  city_street(W, s) {
    const r = rng(s.seed ?? 7), night = W.night;
    ground(W, 400, "#b8b0a4");
    const walkW = 4.0, roadW = s.roadW ?? 7;
    const walk = M(rb(200, 0.16, walkW, 0.03), paint(s.walk || "#d8d0c4", 0.8)); walk.position.set(0, 0.08, 0); W.add(walk);
    for (let x = -100; x < 100; x += 1.5) W.add(at(M(new THREE.PlaneGeometry(0.03, walkW), paint("#c0b8ac", 0.8), false, true), x, 0.162, 0)).rotation.x = -Math.PI / 2;
    const road = M(new THREE.PlaneGeometry(200, roadW), mat("#ffffff", "asphalt", { map: asphaltTex(), roughness: 0.6 }), false, true); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, -walkW / 2 - roadW / 2); W.add(road);
    for (let x = -100; x < 100; x += 4) W.add(at(M(new THREE.PlaneGeometry(2, 0.16), paint("#f4f1ea", 0.6), false, true), x, 0.02, -walkW / 2 - roadW / 2)).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 6; i++) W.add(at(M(new THREE.PlaneGeometry(0.5, roadW - 0.6), paint("#f4f1ea", 0.6), false, true), 3.5 + i * 0.9, 0.021, -walkW / 2 - roadW / 2)).rotation.x = -Math.PI / 2;
    const far = M(rb(200, 0.16, 3, 0.03), paint(s.walk || "#d8d0c4", 0.8)); far.position.set(0, 0.08, -walkW / 2 - roadW - 1.5); W.add(far);
    // blocks behind the far pavement, fronts facing +Z
    for (let x = -40; x < 40;) { const b = cityBlock({ seed: 50 + Math.round(x), night }); const w = b.userData.width; b.position.set(x + w / 2, 0, -walkW / 2 - roadW - 3.0); W.add(b); x += w + 0.1; }
    // near side: shopfronts 10 m behind the camera's pavement, facing -Z (seen in reverse shots; cameras stand in front of them)
    for (let x = -40; x < 40;) { const b = cityBlock({ seed: 150 + Math.round(x), night }); const w = b.userData.width; b.rotation.y = Math.PI; b.position.set(x + w / 2, 0, walkW / 2 + 10); W.add(b); x += w + 0.1; }
    W.lampObjs = [];
    for (let x = -24; x <= 24; x += 12) { const l = streetLamp(night, 4.5, 12); l.position.set(x, 0.16, -walkW / 2 + 0.4); W.add(l); W.lampObjs.push(l); }
    const bn = bench(); bn.position.set(-3.2, 0.16, 1.2); bn.rotation.y = Math.PI; W.add(bn);
    const bi = bin(); bi.position.set(-4.6, 0.16, 1.4); W.add(bi);
    const tl = trafficLight({ on: s.light || "red" }); tl.position.set(2.8, 0.16, -walkW / 2 + 0.35); W.add(tl);
    for (const x of [-9, 9]) { const t = voxelTree(400 + x, 0.9); t.position.set(x, 0.16, -walkW / 2 + 0.6); W.add(t); }
    W.anchors.center = { p: [0, 0.16, 0], ry: 0 }; W.anchors.curb = { p: [0, 0.16, -walkW / 2 + 0.3], ry: 0 };
    W.bounds = { center: new THREE.Vector3(0, 1, -4), radius: 16 };
  },
};

// --- hand props for moments (held via extras.hold; userData.grip lands in the fist) ---
// Exercise book / homework: a thin cover-coloured block with a white page edge and a title label.
export function notebook(o = {}) {
  const g = new THREE.Group(); g.name = "notebook"; const W = o.w ?? 0.17, H = o.h ?? 0.23;
  g.add(M(rb(W, H, 0.018, 0.004), paint(o.color || "#d84a3a", 0.5)));
  g.add(at(M(rb(W - 0.008, H - 0.014, 0.012, 0.002), paint("#f6f4ee", 0.8)), 0.006, 0, 0));  // pages: thinner than the cover, peeking out on the open edge only
  g.add(at(M(rb(W * 0.6, 0.04, 0.003, 0.002), paint("#f6f4ee", 0.6)), 0, H * 0.22, 0.011));
  g.userData.grip = [0, H * 0.4, 0]; return g;  // gripped at one end: the book reaches out past the fist, away from arm and head
}

// Toy car (15 Dec, ambient traffic): rounded body, cabin with windows, four wheels. Faces +Z. Driven by an extra's
// keyed path (WorldBuilder movers); userData.pose(phase) spins the wheels with the distance travelled.
export function toyCar(o = {}) {
  const g = new THREE.Group(); g.name = "toyCar"; const r = rng(o.seed ?? 1);
  const col = o.color || r.pick(["#d84a3a", "#3a78c8", "#e8c040", "#3a9a5a", "#f4f1ea", "#2e3442"]), L = 3.4, Wd = 1.6;
  g.add(at(M(rb(Wd, 0.55, L, 0.16), paint(col, 0.35)), 0, 0.55, 0));
  g.add(at(M(rb(Wd - 0.12, 0.5, L * 0.5, 0.14), paint(col, 0.35)), 0, 1.05, -0.15));
  const glass = mat("#9fc8e8", "glass", { roughness: 0.1 });
  for (const sx of [-1, 1]) g.add(at(M(rb(0.02, 0.32, L * 0.42, 0.01), glass), sx * (Wd / 2 - 0.055), 1.08, -0.15));
  for (const sz of [-1, 1]) g.add(at(M(rb(Wd - 0.24, 0.32, 0.02, 0.01), glass), 0, 1.08, -0.15 + sz * (L * 0.25 - 0.005)));
  for (const sx of [-1, 1]) g.add(at(M(new THREE.CircleGeometry(0.1, 14), emissive("#fff4d0", 0.8)), sx * 0.52, 0.62, L / 2 + 0.005));
  const wheels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sx * (Wd / 2 - 0.05), 0.3, sz * L * 0.32); g.add(w); wheels.push(w);
    w.add(M(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 18).rotateZ(Math.PI / 2), paint("#22242a", 0.8)));
    w.add(at(M(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 12).rotateZ(Math.PI / 2), paint("#c8ccd4", 0.4)), 0, 0, 0));
  }
  g.userData.pose = (phase) => { for (const w of wheels) w.rotation.x = phase * (o.stride ?? 0.55) / (Math.PI * 2) / 0.3;  /* distance / wheel radius */ };
  g.userData.length = L; return g;
}

// Lunchbox (15 Dec, series example): a rounded two-tone box with a clasp and a carry handle. Sits on a desk or the floor;
// held by the handle (userData.grip) when given or picked up.
export function lunchbox(o = {}) {
  const g = new THREE.Group(); g.name = "lunchbox"; const W = o.w ?? 0.24, H = o.h ?? 0.13, D = o.d ?? 0.17;
  g.add(at(M(rb(W, H * 0.62, D, 0.03), paint(o.color || "#3a78c8", 0.4)), 0, H * 0.31, 0));
  g.add(at(M(rb(W + 0.01, H * 0.38, D + 0.01, 0.03), paint(o.lid || "#e8c040", 0.4)), 0, H * 0.81, 0));
  g.add(at(M(rb(0.04, 0.035, 0.012, 0.006), paint("#f4f1ea", 0.4)), 0, H * 0.62, D / 2 + 0.006));
  const hd = M(new THREE.TorusGeometry(0.045, 0.009, 8, 16, Math.PI), paint("#2e3442", 0.5)); hd.position.set(0, H, 0); g.add(hd);
  g.userData.grip = [0, H + 0.04, 0]; g.userData.height = H + 0.05; return g;
}
