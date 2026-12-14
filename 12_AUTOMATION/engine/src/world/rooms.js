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
// Window with a living view (14 Dec, "living sets"): the pane shows sky texture that scrolls (clouds drift), a bird
// layer crosses it now and then with flapping wings, and curtains sway a little. Everything stays inside the pane:
// the view is a scrolling texture, never geometry poking past the frame. o.life false = the old still window.
const _skyCache = {};
function skyCanvas(night) {
  if (_skyCache[night]) return _skyCache[night];
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d"), r = rng(night ? 11 : 7);
  const grd = g.createLinearGradient(0, 0, 0, 256);
  if (night) { grd.addColorStop(0, "#0e1838"); grd.addColorStop(1, "#22346a"); } else { grd.addColorStop(0, "#6fb2ee"); grd.addColorStop(1, "#bfe2fa"); }
  g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
  if (night) for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,248,220,${r.range(0.4, 0.9)})`; g.fillRect(r.range(0, 512), r.range(0, 170), 2, 2); }
  // clouds: soft rounded clusters, drawn twice across the seam so the scroll wraps without a cut
  for (let i = 0; i < 5; i++) {
    const cx = r.range(0, 512), cy = r.range(40, 170), w = r.range(50, 95);
    for (const dx of [0, -512, 512]) for (let k = 0; k < 5; k++) {
      g.fillStyle = night ? "rgba(70,90,150,0.55)" : "rgba(255,255,255,0.92)";
      g.beginPath(); g.ellipse(cx + dx + (k - 2) * w * 0.28, cy + (k % 2 ? -8 : 4), w * 0.3, w * 0.2, 0, 0, Math.PI * 2); g.fill();
    }
  }
  return (_skyCache[night] = c);
}
function birdCanvas(up) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d");
  g.strokeStyle = "#2a2a34"; g.lineWidth = 5; g.lineCap = "round";
  for (const [x, y, s] of [[60, 120, 1], [96, 100, 0.8], [124, 132, 0.7]]) {  // a small flock in one corner of the strip
    const w = 16 * s, h = (up ? -9 : 6) * s;
    g.beginPath(); g.moveTo(x - w, y + h); g.quadraticCurveTo(x - w * 0.4, y + h * 0.2, x, y); g.quadraticCurveTo(x + w * 0.4, y + h * 0.2, x + w, y + h); g.stroke();
  }
  return c;
}
export function wallWindow(o = {}) {
  const g = new THREE.Group(); g.name = "wallWindow"; const W = o.w ?? 1.3, H = o.h ?? 1.2, white = mat(o.frame || "#f4f2ee", "paint");
  g.add(M(rb(W + 0.14, H + 0.14, 0.08, 0.02), white));
  const life = o.life !== false;
  let skyTex = null, birdMat = null, birdTex = [];
  if (life) {
    skyTex = new THREE.CanvasTexture(skyCanvas(!!o.night)); skyTex.wrapS = THREE.RepeatWrapping; skyTex.colorSpace = THREE.SRGBColorSpace; skyTex.repeat.set(W / (H * 2), 1);
    birdTex = [birdCanvas(true), birdCanvas(false)].map((cv) => { const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(W / (H * 2), 1); return t; });
    birdMat = new THREE.MeshBasicMaterial({ map: birdTex[0], transparent: true, depthWrite: false });
  }
  const pane = M(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial(life ? { map: skyTex } : { color: o.sky || (o.night ? "#122044" : "#9fd0f4") }), false, false); pane.position.z = 0.045; g.add(pane);
  if (o.night) { const moon = M(new THREE.CircleGeometry(0.07, 24), new THREE.MeshBasicMaterial({ color: "#fff6e0", toneMapped: false }), false, false); moon.position.set(W * 0.25, H * 0.2, 0.05); g.add(moon); }
  if (life && !o.night) { const birds = M(new THREE.PlaneGeometry(W, H), birdMat, false, false); birds.position.z = 0.05; g.add(birds); }
  g.add(at(M(rb(0.05, H, 0.06, 0.01), white), 0, 0, 0.06)); g.add(at(M(rb(W, 0.05, 0.06, 0.01), white), 0, 0, 0.06));
  g.add(at(M(rb(W + 0.3, 0.06, 0.18, 0.02), white), 0, -H / 2 - 0.08, 0.08));
  const curtains = [];
  if (o.curtain) for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * (W / 2 + 0.12), 0.05 + (H + 0.35) / 2, 0.1);  // pivot at the rail: the hem swings
    const c = M(rb(0.32, H + 0.35, 0.05, 0.02), mat(o.curtain, "fabric")); c.position.y = -(H + 0.35) / 2; piv.add(c); g.add(piv); curtains.push([piv, sx]);
  }
  if (life) g.userData.tick = (t) => {
    skyTex.offset.x = t * (o.night ? 0.004 : 0.012);  // clouds drift slowly across the pane
    const cyc = 9, ph = (t % cyc) / cyc;              // a flock crosses every 9 s, left to right, flapping ~3x a second
    birdMat.map = birdTex[Math.floor(t * 6) % 2]; birdMat.map.offset.set(-ph * 1.6 + 0.5, Math.sin(t * 1.3) * 0.03);
    for (const [piv, sx] of curtains) piv.rotation.z = sx * (0.012 + 0.012 * Math.sin(t * 0.9 + sx));  // a draught, barely there
  };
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
  // hands pivot at the centre and turn (14 Dec, living sets): second hand ticks once a second, minute hand creeps
  const mk = (w, len, z, m) => { const p = new THREE.Group(); p.position.z = z; const h = M(rb(w, len, 0.01, 0.004), m, false, false); h.position.y = len * 0.4; p.add(h); g.add(p); return p; };
  const hr = mk(0.02, R * 0.5, 0.035, hand), mn = mk(0.016, R * 0.7, 0.037, hand), sc = mk(0.008, R * 0.78, 0.039, mat("#d84a3a", "paint"));
  const t0 = o.time ?? 10.2;  // hours on the dial at t = 0
  g.userData.tick = (t) => { hr.rotation.z = -((t0 + t / 3600) / 12) * Math.PI * 2; mn.rotation.z = -(((t0 * 60 + t / 60) % 60) / 60) * Math.PI * 2 - t * 0.02; sc.rotation.z = -(Math.floor(t) / 60) * Math.PI * 2; };
  g.userData.tick(0);
  return g;
}

// Ceiling fan (14 Dec, living sets): hangs from the ceiling at its origin (place it at the ceiling height), blades turn.
export function ceilingFan(o = {}) {
  const g = new THREE.Group(); g.name = "ceilingFan"; const body = mat(o.color || "#f2f0ea", "plastic"), blade = wood(o.wood || "#b8865a");
  g.add(at(M(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 10), body, false), 0, -0.17, 0));  // stops 3 cm under the ceiling plane
  g.add(at(M(new THREE.CylinderGeometry(0.11, 0.09, 0.1, 20), body, false), 0, -0.33, 0));
  const rot = new THREE.Group(); rot.position.y = -0.36; g.add(rot);
  for (let i = 0; i < 4; i++) { const b = M(rb(0.5, 0.015, 0.12, 0.006), blade, false); b.position.x = 0.32; const arm = new THREE.Group(); arm.rotation.y = (i / 4) * Math.PI * 2; arm.add(b); b.rotation.x = 0.12; rot.add(arm); }
  const spd = o.speed ?? 2.4;  // rad/s: a slow, readable turn (a fast fan strobes at 30 fps)
  g.userData.tick = (t) => { rot.rotation.y = t * spd; };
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

// Interior door (15 Dec, door actions): a painted leaf in a white casing, with a dim hallway behind it, so an opened
// door shows somewhere to go. Group origin = floor centre of the doorway, front face +Z (into the room); mount it on a
// wall's inner face with ry. The leaf hinges on the left edge (seen from the room) and swings into the room.
// Animated via spec.world.tracks {"<name>.open": [[t, 0..1, ease?], ...]} (1 = 95 degrees open); userData.knob = the
// handle point (group-local) the open_door clip reaches for.
export function roomDoor(o = {}) {
  const g = new THREE.Group(); g.name = "roomDoor"; const W = o.w ?? 0.9, H = o.h ?? 2.0, cs = 0.09;
  const trim = mat(o.trim || "#f4f1ea", "paint", { roughness: 0.55 }), leafM = mat(o.color || "#b8865a", "paint", { roughness: 0.7 });
  const hall = mat(o.hall || "#3a3430", "paint", { roughness: 1 });
  const back = M(new THREE.PlaneGeometry(W, H), hall, false, true); back.position.set(0, H / 2, -0.01); g.add(back);  // the hallway seen through the opening
  g.add(at(M(rb(cs, H + cs, 0.06, 0.015), trim), -(W / 2 + cs / 2), (H + cs) / 2, 0.03));
  g.add(at(M(rb(cs, H + cs, 0.06, 0.015), trim), W / 2 + cs / 2, (H + cs) / 2, 0.03));
  g.add(at(M(rb(W + cs * 2, cs, 0.06, 0.015), trim), 0, H + cs / 2, 0.03));
  const hinge = new THREE.Group(); hinge.position.set(-W / 2, 0, 0.02); g.add(hinge);
  hinge.add(at(M(rb(W - 0.01, H - 0.01, 0.045, 0.012), leafM), W / 2, H / 2, 0));
  for (const [y, h] of [[H * 0.72, H * 0.38], [H * 0.27, H * 0.34]]) hinge.add(at(M(rb(W * 0.64, h, 0.012, 0.01), mat(o.color || "#b8865a", "paint", { roughness: 0.6 })), W / 2, y, 0.028));  // two raised panels
  const brass = mat("#d8b040", "metal", { roughness: 0.3, metalness: 0.6 });
  for (const z of [0.045, -0.045]) hinge.add(at(M(new THREE.SphereGeometry(0.035, 16, 12), brass), W - 0.09, 0.98, z));
  g.userData.set = (k, v) => { if (k === "open") hinge.rotation.y = -THREE.MathUtils.degToRad(95 * v); };
  g.userData.knob = [W / 2 - 0.09, 0.98, 0.06]; g.userData.width = W; g.userData.height = H;
  return g;
}

// Wall light switch (15 Dec, cause and effect): a white plate with a rocker, mounted by the door at hand height, so the
// "light" beats have something the hand goes to. Front +Z.
export function wallSwitch(o = {}) {
  const g = new THREE.Group(); g.name = "wallSwitch";
  g.add(at(M(rb(0.09, 0.13, 0.015, 0.006), mat(o.plate || "#f4f1ea", "plastic", { roughness: 0.4 }), false), 0, 0, 0.008));
  g.add(at(M(rb(0.03, 0.05, 0.012, 0.004), mat("#e4e0d6", "plastic", { roughness: 0.35 }), false), 0, 0, 0.02));
  return g;
}
