// Room kit (13 Dec, set library): bedroom and classroom furniture in the toy style (rounded blocks, flat colours,
// soft bevels). Each builder returns a Group at the origin facing +Z, sized in metres for the classic cast
// (kid stage scale 0.92 ~ 1.2 m tall, adult 1.2 ~ 1.6 m). Used by the set presets in 05_WORLD_LIBRARY/scene_templates.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mat, woodTex } from "../core/materials.js";
import { rng } from "../core/util.js";

const rb = (w, h, d, r = 0.04, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
function M(geo, material, cast = true, receive = true) { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = receive; return m; }
function at(obj, x, y, z, ry = 0) { obj.position.set(x, y, z); obj.rotation.y = ry; return obj; }
const wood = (c) => mat("#ffffff", "wood", { map: woodTex(c), roughness: 0.7 });

// Single bed, headboard at -Z: frame, mattress, duvet with a folded top, pillow.
export function bed(o = {}) {
  const g = new THREE.Group(); g.name = "bed"; const W = o.w ?? 1.1, L = o.l ?? 2.0, fr = wood(o.wood || "#a87850");
  g.add(at(M(rb(W, 0.3, L, 0.05), fr), 0, 0.2, 0));
  g.add(at(M(rb(W, 0.95, 0.1, 0.05), fr), 0, 0.52, -L / 2 + 0.05));
  g.add(at(M(rb(W - 0.06, 0.18, L - 0.16, 0.08), mat(o.sheet || "#f4f1ea", "fabric")), 0, 0.44, 0.03));
  const duvet = mat(o.duvet || "#4a78c8", "fabric", { roughness: 0.95 });
  g.add(at(M(rb(W + 0.04, 0.12, L * 0.62, 0.06), duvet), 0, 0.55, L * 0.17));
  g.add(at(M(rb(W + 0.05, 0.09, 0.22, 0.045), mat(o.fold || "#f4f1ea", "fabric")), 0, 0.6, L * 0.17 - L * 0.31 + 0.1));
  g.add(at(M(rb(W * 0.62, 0.13, 0.36, 0.07), mat(o.pillow || "#ffffff", "fabric")), 0, 0.6, -L / 2 + 0.32));
  g.userData.top = 0.6; return g;
}

export function nightstand(o = {}) {
  const g = new THREE.Group(); g.name = "nightstand"; const fr = wood(o.wood || "#a87850");
  g.add(at(M(rb(0.45, 0.5, 0.4, 0.03), fr), 0, 0.25, 0));
  g.add(at(M(rb(0.38, 0.16, 0.02, 0.01), wood("#8a6040")), 0, 0.33, 0.2));
  g.add(at(M(new THREE.SphereGeometry(0.018, 10, 8), mat("#e8c040", "metal")), 0, 0.33, 0.215));
  if (o.lamp !== false) {
    g.add(at(M(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 16), mat(o.lampBase || "#e8c040", "paint")), 0, 0.6, 0));
    g.add(at(M(new THREE.CylinderGeometry(0.1, 0.15, 0.16, 20, 1, true), mat(o.shade || "#fff0d0", "fabric", { emissive: o.on ? "#ffd9a0" : "#000000", emissiveIntensity: o.on ? 0.8 : 0, side: THREE.DoubleSide })), 0, 0.77, 0));
    if (o.on) { const l = new THREE.PointLight(o.lightColor || "#ffc890", o.power ?? 2.5, 4, 1.6); l.position.set(0, 0.8, 0.1); g.add(l); }
  }
  return g;
}

export function wardrobe(o = {}) {
  const g = new THREE.Group(); g.name = "wardrobe"; const W = o.w ?? 1.1, H = o.h ?? 2.0, fr = wood(o.wood || "#c89868"), dr = mat(o.door || "#e8dcc8", "paint", { roughness: 0.6 });
  g.add(at(M(rb(W, H, 0.55, 0.04), fr), 0, H / 2, 0));
  for (const sx of [-1, 1]) { g.add(at(M(rb(W / 2 - 0.06, H - 0.16, 0.03, 0.02), dr), sx * (W / 4), H / 2, 0.28)); g.add(at(M(rb(0.03, 0.22, 0.03, 0.012), mat("#d8b040", "metal")), sx * 0.06, H * 0.52, 0.31)); }
  return g;
}

// Desk with a chair tucked in, a lamp, books and a laptop or a pencil pot.
export function studyDesk(o = {}) {
  const g = new THREE.Group(); g.name = "studyDesk"; const W = o.w ?? 1.2, D = o.d ?? 0.6, H = o.h ?? 0.72, fr = wood(o.wood || "#c89868"), r = rng(o.seed ?? 3);
  g.add(at(M(rb(W, 0.05, D, 0.015), fr), 0, H, 0));
  for (const sx of [-1, 1]) g.add(at(M(rb(0.05, H, D - 0.04, 0.015), fr), sx * (W / 2 - 0.03), H / 2, 0));
  g.add(at(M(rb(0.4, 0.25, D - 0.06, 0.015), fr), W / 2 - 0.25, H - 0.15, 0));
  const ch = chairBlock(o.chair || "#d84a3a"); ch.position.set(-0.1, 0, D / 2 + 0.12); ch.rotation.y = Math.PI; g.add(ch);
  for (let i = 0; i < 4; i++) g.add(at(M(rb(0.2, 0.035, 0.28, 0.008), mat(["#d84a3a", "#3a78c8", "#e8c040", "#3a9a5a"][i % 4], "paint")), -W / 2 + 0.2, H + 0.03 + i * 0.036, -0.05, r.range(-0.2, 0.2)));
  if (o.laptop !== false) { g.add(at(M(rb(0.34, 0.02, 0.24, 0.008), mat("#c8ccd4", "metal")), 0.05, H + 0.035, 0.02)); const sc = M(rb(0.34, 0.22, 0.015, 0.008), mat("#c8ccd4", "metal")); sc.position.set(0.05, H + 0.15, -0.1); sc.rotation.x = -0.25; g.add(sc); }
  return g;
}

// Toy chair (one rounded seat block, back, four legs) in a flat colour.
export function chairBlock(color = "#d84a3a") {
  const g = new THREE.Group(); g.name = "chairBlock"; const m = mat(color, "paint", { roughness: 0.5 });
  g.add(at(M(rb(0.42, 0.06, 0.42, 0.02), m), 0, 0.44, 0));
  g.add(at(M(rb(0.42, 0.42, 0.05, 0.02), m), 0, 0.68, -0.19));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(M(rb(0.045, 0.44, 0.045, 0.01), m), sx * 0.17, 0.22, sz * 0.17));
  return g;
}

// A wall window: frame, sill, sky panel (day blue or night navy with a moon), optional curtains.
export function wallWindow(o = {}) {
  const g = new THREE.Group(); g.name = "wallWindow"; const W = o.w ?? 1.3, H = o.h ?? 1.2, white = mat(o.frame || "#f4f2ee", "paint");
  g.add(M(rb(W + 0.14, H + 0.14, 0.08, 0.02), white));
  const pane = M(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: o.sky || (o.night ? "#122044" : "#9fd0f4") })); pane.position.z = 0.045; g.add(pane);
  if (o.night) { const moon = M(new THREE.CircleGeometry(0.07, 24), new THREE.MeshBasicMaterial({ color: "#fff6e0", toneMapped: false })); moon.position.set(W * 0.25, H * 0.2, 0.05); g.add(moon); }
  g.add(at(M(rb(0.05, H, 0.06, 0.01), white), 0, 0, 0.06)); g.add(at(M(rb(W, 0.05, 0.06, 0.01), white), 0, 0, 0.06));
  g.add(at(M(rb(W + 0.3, 0.06, 0.18, 0.02), white), 0, -H / 2 - 0.08, 0.08));
  if (o.curtain) for (const sx of [-1, 1]) g.add(at(M(rb(0.32, H + 0.35, 0.05, 0.02), mat(o.curtain, "fabric")), sx * (W / 2 + 0.12), 0.05, 0.1));
  return g;
}

export function poster(o = {}) {
  const g = new THREE.Group(); g.name = "poster"; const r = rng(o.seed ?? 1), W = o.w ?? 0.6, H = o.h ?? 0.8;
  g.add(M(rb(W, H, 0.015, 0.005), mat(o.color || "#f4e6c8", "paint")));
  const cols = ["#d84a3a", "#3a78c8", "#e8c040", "#3a9a5a", "#8a4ac8"];
  for (let i = 0; i < 3; i++) g.add(at(M(new THREE.CircleGeometry(r.range(0.06, 0.14), 20), mat(cols[(o.seed + i) % 5], "paint")), r.range(-W / 3, W / 3), r.range(-H / 4, H / 3), 0.01));
  g.add(at(M(rb(W * 0.7, 0.05, 0.005, 0.002), mat("#2a2a2a", "paint")), 0, -H / 2 + 0.1, 0.01));
  return g;
}

export function rugRect(o = {}) {
  const g = new THREE.Group(); g.name = "rugRect";
  const r = M(rb(o.w ?? 2.0, 0.02, o.d ?? 1.4, 0.01), mat(o.color || "#e8a040", "fabric")); r.position.y = 0.01; g.add(r);
  const b = M(rb((o.w ?? 2.0) - 0.2, 0.022, (o.d ?? 1.4) - 0.2, 0.01), mat(o.inner || "#f4d080", "fabric")); b.position.y = 0.012; g.add(b);
  return g;
}

// --- classroom ---
export function chalkboard(o = {}) {
  const g = new THREE.Group(); g.name = "chalkboard"; const W = o.w ?? 3.2, H = o.h ?? 1.2, fr = wood(o.wood || "#a87850");
  g.add(M(rb(W + 0.12, H + 0.12, 0.06, 0.02), fr));
  const board = M(new THREE.PlaneGeometry(W, H), mat(o.board || "#2e5a46", "paint", { roughness: 0.95 })); board.position.z = 0.032; g.add(board);
  const chalk = mat("#f4f4ee", "paint", { roughness: 0.9 }), r = rng(o.seed ?? 2);
  for (let i = 0; i < (o.lines ?? 4); i++) g.add(at(M(new THREE.PlaneGeometry(r.range(0.6, 1.4), 0.03), chalk), -W / 2 + 0.9 + r.range(0, 0.4), H / 2 - 0.25 - i * 0.22, 0.034));
  g.add(at(M(rb(W, 0.04, 0.1, 0.01), fr), 0, -H / 2 - 0.04, 0.06));
  return g;
}

// Kid's school desk with its chair (chair at +Z, the kid faces -Z toward the board).
export function schoolDesk(o = {}) {
  const g = new THREE.Group(); g.name = "schoolDesk"; const top = wood(o.top || "#d8b070"), metal = mat(o.frame || "#3a78c8", "paint", { roughness: 0.4 });
  g.add(at(M(rb(0.7, 0.04, 0.5, 0.012), top), 0, 0.62, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(M(rb(0.035, 0.6, 0.035, 0.01), metal), sx * 0.3, 0.3, sz * 0.2));
  g.add(at(M(rb(0.62, 0.12, 0.42, 0.01), metal), 0, 0.52, 0));
  if (o.chair !== false) { const c = chairBlock(o.chairColor || "#3a78c8"); c.scale.setScalar(0.85); c.position.set(0, 0, 0.42); c.rotation.y = Math.PI; g.add(c); }
  if (o.book) g.add(at(M(rb(0.22, 0.02, 0.28, 0.005), mat(o.book, "paint")), 0.08, 0.65, 0.02, 0.2));
  return g;
}

export function teacherDesk(o = {}) {
  const g = new THREE.Group(); g.name = "teacherDesk"; const fr = wood(o.wood || "#8a5a3a");
  g.add(at(M(rb(1.5, 0.76, 0.7, 0.03), fr), 0, 0.38, 0));
  g.add(at(M(rb(1.56, 0.05, 0.76, 0.015), wood("#a87850")), 0, 0.78, 0));
  g.add(at(M(new THREE.SphereGeometry(0.07, 16, 12), mat("#d83a2a", "paint", { roughness: 0.4 })), 0.5, 0.86, 0.1));
  g.add(at(M(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 14), mat("#3a78c8", "paint")), -0.55, 0.86, 0.05));
  for (let i = 0; i < 3; i++) g.add(at(M(rb(0.24, 0.04, 0.3, 0.008), mat(["#e8c040", "#3a9a5a", "#d84a3a"][i], "paint")), -0.15, 0.83 + i * 0.042, 0));
  return g;
}

export function wallClock(o = {}) {
  const g = new THREE.Group(); g.name = "wallClock"; const R = o.r ?? 0.22;
  const rim = M(new THREE.CylinderGeometry(R, R, 0.06, 32).rotateX(Math.PI / 2), mat(o.rim || "#d84a3a", "paint")); g.add(rim);
  const face = M(new THREE.CircleGeometry(R * 0.86, 32), mat("#fbfaf6", "paint")); face.position.z = 0.031; g.add(face);
  const hand = mat("#1a1a1a", "paint");
  const h1 = M(rb(0.02, R * 0.5, 0.01, 0.004), hand); h1.position.set(0, R * 0.22, 0.035); g.add(h1);
  const h2 = M(rb(0.016, R * 0.7, 0.01, 0.004), hand); h2.rotation.z = -1.1; h2.position.set(Math.sin(1.1) * R * 0.32, Math.cos(1.1) * R * 0.32, 0.036); g.add(h2);
  return g;
}

export function cubbyShelf(o = {}) {
  const g = new THREE.Group(); g.name = "cubbyShelf"; const nx = o.nx ?? 4, ny = o.ny ?? 2, c = 0.38, fr = wood(o.wood || "#d8b070"), r = rng(o.seed ?? 4);
  g.add(at(M(rb(nx * c + 0.04, ny * c + 0.04, 0.36, 0.02), fr), 0, (ny * c) / 2, 0));
  const cols = ["#d84a3a", "#3a78c8", "#e8c040", "#3a9a5a", "#8a4ac8", "#e88a3a"];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = -nx * c / 2 + c / 2 + i * c, y = c / 2 + j * c;
    g.add(at(M(rb(c - 0.04, c - 0.04, 0.02, 0.006), mat("#5a4030", "paint")), x, y, -0.15));
    if (r() < 0.75) g.add(at(M(rb(c - 0.1, c - 0.12, 0.26, 0.04), mat(cols[(i + j * 2) % 6], "paint")), x, y - 0.03, 0.02));
  }
  return g;
}
