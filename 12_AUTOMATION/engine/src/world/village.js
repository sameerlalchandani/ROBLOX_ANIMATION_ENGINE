// Rural village kit (first built for VIDEO_002, Kaveri Valley): mud-and-stone cottages with terracotta tile roofs,
// banyan trees, terraced hills, a river with a stone bridge, market stalls, a potter's wheel, chickens, laundry lines,
// oil lamps, storm lanterns, bamboo torches and small hand props. Every builder returns a Group at the origin facing +Z,
// sized in metres. Props that animate themselves expose userData.tick(t) (World calls it every frame); held props
// expose userData.grip (the point that lands in the fist).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { mat, emissive } from "../core/materials.js";
import { rng } from "../core/util.js";

const rb = (w, h, d, r = 0.04, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
function M(geo, m, cast = true, receive = true) { const x = new THREE.Mesh(geo, m); x.castShadow = cast; x.receiveShadow = receive; return x; }
function at(o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; return o; }
const D2R = Math.PI / 180;
const _tex = {};
function canvasTex(key, w, h, draw, repeat) {
  if (_tex[key]) return _tex[key];
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  return (_tex[key] = t);
}
const shadeHex = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
// keyed scalar track [[t, v], ...] (linear), constant outside
function track(keys, t, d = 0) {
  if (!keys || !keys.length) return d; if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [a, va] = keys[i - 1], [b, vb] = keys[i]; return va + (vb - va) * (t - a) / (b - a); }
  return keys[keys.length - 1][1];
}

// ---------- textures ----------
function mudTex(base, band) {  // lime/mud plaster: speckle, faint trowel streaks, a darker geru band at the foot
  return canvasTex(`mud${base}${band}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(11);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(60,30,10,0.07)"; g.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 3); }
    for (let i = 0; i < 18; i++) { g.strokeStyle = "rgba(80,40,15,0.06)"; g.lineWidth = 6; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10, w * 0.6, y - 10, w, y); g.stroke(); }
    if (band) { g.fillStyle = band; g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(0, h * 0.855, w, 3); }
  });
}
function tileTex(base) {  // terracotta pan tiles: columns of half-round tiles, staggered courses, shadowed laps
  return canvasTex(`tile${base}`, 256, 256, (g, w, h) => {
    const c = new THREE.Color(base); g.fillStyle = shadeHex(base, 0.55); g.fillRect(0, 0, w, h); const r = rng(4);
    const cols = 8, rows = 6;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const k = 0.85 + r() * 0.3, x0 = x * w / cols, y0 = y * h / rows, tw = w / cols, th = h / rows;
      const gr = g.createLinearGradient(x0, 0, x0 + tw, 0);
      gr.addColorStop(0, shadeHex(base, 0.62 * k)); gr.addColorStop(0.45, `#${c.clone().multiplyScalar(1.15 * k).getHexString()}`); gr.addColorStop(1, shadeHex(base, 0.7 * k));
      g.fillStyle = gr; g.fillRect(x0 + 1, y0, tw - 2, th - 3);
      g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(x0 + 1, y0 + th - 5, tw - 2, 4);
    }
  });
}
function stoneTex(base = "#9a8f80") {  // dressed stone blocks with dark mortar
  return canvasTex(`stone${base}`, 256, 256, (g, w, h) => {
    g.fillStyle = "#5a5248"; g.fillRect(0, 0, w, h); const r = rng(8);
    for (let y = 0; y < 8; y++) { let x = (y % 2) * -20; while (x < w) { const bw = 36 + r() * 30; g.fillStyle = shadeHex(base, 0.82 + r() * 0.32); g.fillRect(x + 2, y * 32 + 2, bw - 4, 28); x += bw; } }
  });
}
function earthTex(base, cobble) {  // packed earth path, optional cobbles
  return canvasTex(`earth${base}${cobble}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(21);
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,240,210,0.08)" : "rgba(60,35,15,0.10)"; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    if (cobble) for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, rr = 8 + r() * 9; g.fillStyle = "rgba(40,30,20,0.35)"; g.beginPath(); g.ellipse(x + 1.5, y + 2, rr, rr * 0.75, r(), 0, 7); g.fill(); g.fillStyle = shadeHex("#a89c88", 0.8 + r() * 0.35); g.beginPath(); g.ellipse(x, y, rr, rr * 0.75, r(), 0, 7); g.fill(); }
  });
}
function fieldTex(base) {  // village grass: two greens, dry patches
  return canvasTex(`field${base}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(31);
    for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? "rgba(150,130,60,0.12)" : "rgba(40,90,30,0.14)"; g.beginPath(); g.ellipse(r() * w, r() * h, 10 + r() * 30, 6 + r() * 18, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 1600; i++) { g.fillStyle = r() < 0.5 ? "rgba(30,80,20,0.25)" : "rgba(170,210,110,0.2)"; g.fillRect(r() * w, r() * h, 1.5, 4); }
  });
}
function weaveTex(base) {
  return canvasTex(`weave${base}`, 128, 128, (g, w, h) => {
    g.fillStyle = shadeHex(base, 0.6); g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = shadeHex(base, (x + y) % 2 ? 1.05 : 0.85); g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); }
  }, [3, 1]);
}

// texture helpers for the village template (fresh texture objects so repeats don't clash)
export function __earthTex(base, cobble, rx = 1, ry = 1) { const t = earthTex(base, cobble).clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t; }
export function __fieldTex(base = "#78a04a") { const t = fieldTex(base).clone(); t.needsUpdate = true; t.repeat.set(80, 80); return t; }

// ---------- buildings ----------
// Cottage: stone plinth, mud-plaster walls with a geru foot band, gable roof of terracotta pan tiles (ridge along X),
// a front veranda under a lean-to tile roof on two wooden posts, plank door, shuttered windows (glow at night).
// userData: height, porch (veranda deck centre, local), door (local), front (z of the veranda edge).
export function cottage(o = {}) {
  const g = new THREE.Group(); g.name = "cottage"; const r = rng(o.seed ?? 1);
  const W = o.width ?? 4.2, Dp = o.depth ?? 3.4, H = o.height ?? 2.3, plH = o.plinth ?? 0.35, ver = o.veranda ?? 1.5;
  const wall = mat("#ffffff", "paint", { map: mudTex(o.wall || "#d9a06a", o.band ?? "#8a3a22"), roughness: 0.92 });
  const stone = mat("#ffffff", "rock", { map: stoneTex(o.stone || "#9a8f80"), flatShading: false, roughness: 0.9 });
  const roofM = mat("#ffffff", "paint", { map: tileTex(o.roof || "#b4532e"), roughness: 0.75 });
  const wood = mat(o.wood || "#6a4128", "wood"), dark = mat("#2a1a12", "paint", { roughness: 1 });
  // plinth runs under the house and the veranda
  g.add(at(M(rb(W + 0.5, plH, Dp + ver + 0.3, 0.05), stone), 0, plH / 2, ver / 2));
  for (let k = 0; k < 2; k++) g.add(at(M(rb(1.2, plH * (1 - k * 0.5) , 0.35, 0.03), stone), o.doorX ?? 0, plH * (1 - k * 0.5) / 2, Dp / 2 + ver + 0.15 + 0.3 * k + 0.02));  // front steps
  g.add(at(M(rb(W, H, Dp, 0.06), wall), 0, plH + H / 2, 0));
  // gable roof (ridge along X) with overhang, gable end walls
  const pitch = (o.pitch ?? 30) * D2R, over = 0.45, half = Dp / 2 + over, rise = Math.tan(pitch) * (Dp / 2);
  for (const sg of [-1, 1]) { const sl = M(rb(W + 2 * over, 0.1, half / Math.cos(pitch), 0.03), roofM); sl.position.set(0, plH + H + rise / 2 + 0.04, sg * half / 2); sl.rotation.x = sg * pitch; g.add(sl); }
  g.add(at(M(rb(W + 2 * over + 0.05, 0.12, 0.16, 0.04), mat(shadeHex(o.roof || "#b4532e", 0.75), "paint")), 0, plH + H + rise + 0.07, 0));  // ridge tiles
  const tri = new THREE.Shape(); tri.moveTo(-Dp / 2, 0); tri.lineTo(Dp / 2, 0); tri.lineTo(0, rise); tri.closePath();
  const gab = new THREE.ExtrudeGeometry(tri, { depth: W - 0.02, bevelEnabled: false }); gab.translate(0, 0, -(W - 0.02) / 2); gab.rotateY(Math.PI / 2);
  g.add(at(M(gab, wall), 0, plH + H, 0));
  // veranda lean-to roof from under the eave down to the posts
  if (ver > 0) {
    const y0 = plH + H - 0.05, y1 = plH + H - 0.55, run = ver + 0.25, len = Math.hypot(run, y0 - y1), ang = Math.atan2(y0 - y1, run);
    const lean = M(rb(W + 0.3, 0.08, len, 0.03), roofM); lean.position.set(0, (y0 + y1) / 2, Dp / 2 + run / 2); lean.rotation.x = ang; g.add(lean);
    for (const sx of [-1, 1]) { const p = M(rb(0.14, y1 - plH, 0.14, 0.03), wood); p.position.set(sx * (W / 2 - 0.15), plH + (y1 - plH) / 2, Dp / 2 + ver - 0.05); g.add(p); }
    g.add(at(M(rb(W + 0.2, 0.12, 0.14, 0.03), wood), 0, y1 - 0.03, Dp / 2 + ver - 0.05));
  }
  // door + frame
  const dx = o.doorX ?? 0;
  g.add(at(M(rb(0.95, 1.85, 0.06, 0.02), wood), dx, plH + 0.93, Dp / 2 + 0.01));
  const door = M(rb(0.8, 1.72, 0.05, 0.02), mat("#ffffff", "wood", { map: plankTex(o.door || "#5b3a24") })); door.position.set(dx, plH + 0.86, Dp / 2 + 0.04); g.add(door);
  // windows: dark opening, wooden frame, open shutters; warm glow at night
  const glow = o.glow ? emissive(o.glow, o.glowI ?? 1.4) : dark;
  for (const sx of o.windows ?? [-1, 1]) {
    const wx = dx + sx * (W * 0.3);
    if (Math.abs(wx) > W / 2 - 0.4) continue;
    g.add(at(M(rb(0.7, 0.7, 0.06, 0.02), wood), wx, plH + 1.25, Dp / 2 + 0.01));
    g.add(at(M(rb(0.56, 0.56, 0.04, 0.01), glow), wx, plH + 1.25, Dp / 2 + 0.03));
    for (const k of [-1, 0, 1]) g.add(at(M(rb(0.035, 0.56, 0.035, 0.01), wood), wx + k * 0.14, plH + 1.25, Dp / 2 + 0.05));  // bars
    for (const ss of [-1, 1]) { const sh = M(rb(0.32, 0.66, 0.04, 0.01), mat(o.shutter || "#3f6f8a", "paint")); sh.position.set(wx + ss * 0.53, plH + 1.25, Dp / 2 + 0.06); g.add(sh); }
  }
  g.userData = { height: plH + H + rise, porch: [dx, plH, Dp / 2 + ver / 2], door: [dx, plH, Dp / 2 + 0.3], front: Dp / 2 + ver + 0.3, width: W, depth: Dp };
  return g;
}
function plankTex(base) {
  return canvasTex(`vplank${base}`, 128, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 26) { g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(x, 0, 3, h); } g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, h * 0.2, w, 10); g.fillRect(0, h * 0.75, w, 10); });
}

// Interior wall set for a cottage room (camera inside looking at the back wall): floor, back + side walls, rafters,
// a small window opening in the back wall (rain outside). userData.window = window centre (local).
export function cottageRoom(o = {}) {
  const g = new THREE.Group(); g.name = "cottageRoom";
  const W = o.width ?? 4, Dp = o.depth ?? 4, H = o.height ?? 2.5;
  const wall = mat("#ffffff", "paint", { map: mudTex(o.wall || "#c9925e", o.band ?? "#7a3220"), roughness: 0.95 });
  const floor = M(new THREE.PlaneGeometry(W, Dp), mat("#ffffff", "paint", { map: earthTex(o.floor || "#8a6a4a", false), roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; g.add(floor);
  const wx = o.winX ?? 0.9, wy = o.winY ?? 1.45, ww = o.winW ?? 0.8, wh = o.winH ?? 0.8;
  // back wall built around the window hole
  const back = new THREE.Shape(); back.moveTo(-W / 2, 0); back.lineTo(W / 2, 0); back.lineTo(W / 2, H); back.lineTo(-W / 2, H); back.closePath();
  const hole = new THREE.Path(); hole.moveTo(wx - ww / 2, wy - wh / 2); hole.lineTo(wx + ww / 2, wy - wh / 2); hole.lineTo(wx + ww / 2, wy + wh / 2); hole.lineTo(wx - ww / 2, wy + wh / 2); hole.closePath(); back.holes.push(hole);
  const bg = new THREE.ExtrudeGeometry(back, { depth: 0.2, bevelEnabled: false }); const bm = M(bg, wall); bm.position.z = -Dp / 2 - 0.2; g.add(bm);
  for (const sx of [-1, 1]) g.add(at(M(rb(0.2, H, Dp, 0.02), wall), sx * (W / 2 + 0.1), H / 2, 0));
  const wood = mat("#4a2e1c", "wood");
  for (let k = 0; k < 4; k++) g.add(at(M(rb(W + 0.4, 0.14, 0.16, 0.02), wood), 0, H - 0.1, -Dp / 2 + 0.5 + k * (Dp / 4)));  // rafters
  g.add(at(M(rb(W + 0.4, 0.05, Dp + 0.4, 0.01), mat("#3a2418", "wood")), 0, H + 0.03, 0));
  // window frame + bars
  for (const sx of [-1, 1]) g.add(at(M(rb(0.08, wh + 0.1, 0.26, 0.01), wood), wx + sx * (ww / 2 + 0.02), wy, -Dp / 2 - 0.1));
  for (const sy of [-1, 1]) g.add(at(M(rb(ww + 0.12, 0.08, 0.26, 0.01), wood), wx, wy + sy * (wh / 2 + 0.02), -Dp / 2 - 0.1));
  if (o.bars !== false) g.add(at(M(rb(0.035, wh, 0.035, 0.01), wood), wx, wy, -Dp / 2 - 0.1));
  // shelf with pots on the back wall
  g.add(at(M(rb(1.2, 0.05, 0.3, 0.01), wood), -0.9, 1.3, -Dp / 2 + 0.15));
  for (let k = 0; k < 3; k++) { const p = clayPot({ scale: 0.45 + k * 0.08 }); p.position.set(-1.3 + k * 0.38, 1.33, -Dp / 2 + 0.15); g.add(p); }
  g.userData = { window: [wx, wy, -Dp / 2 - 0.1], height: H };
  return g;
}

// ---------- nature ----------
// Banyan: a fused trunk of several stems, thick limbs, a wide low crown of flat blobs, aerial roots hanging to the
// ground. o.platform: a round stone seat (chabutra) around the trunk. o.roots: exposed surface roots arching out of the
// ground (a hollow to shelter in). userData.height.
export function banyanTree(seed = 1, scale = 1, o = {}) {
  const r = rng(seed), g = new THREE.Group(); g.name = "banyanTree"; const s = scale;
  const bark = mat(o.bark || "#7a5a44", "wood", { roughness: 0.95 }), leafCols = o.leaves || ["#3f7a34", "#4a8a3a", "#356b2e", "#5a9440"];
  const th = 3.0 * s, [lx, lz] = o.lean || [0, 0];  // lean: shift the limbs and crown sideways (m), a tree leaning out over water
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + r() * 0.5, d = 0.28 * s; const st = M(new THREE.CylinderGeometry(0.26 * s, 0.42 * s, th, 9), bark); st.position.set(Math.cos(a) * d, th / 2, Math.sin(a) * d); st.rotation.set(Math.sin(a) * 0.06, 0, Math.cos(a) * 0.06); g.add(st); }
  for (let i = 0; i < 5; i++) {  // limbs
    const a = (i / 5) * Math.PI * 2 + r() * 0.6, L = r.range(2.6, 3.6) * s;
    const lb = M(new THREE.CylinderGeometry(0.14 * s, 0.26 * s, L, 7), bark); lb.position.set(Math.cos(a) * L * 0.42 + lx * 0.5, th + L * 0.22, Math.sin(a) * L * 0.42 + lz * 0.5);
    lb.rotation.order = "YZX"; lb.rotation.y = -a; lb.rotation.z = -1.15; g.add(lb);
  }
  for (let i = 0; i < 11; i++) {  // crown
    const a = (i / 11) * Math.PI * 2 + r() * 0.4, d = i === 0 ? 0 : r.range(1.6, 3.4) * s, R = r.range(1.5, 2.3) * s;
    const b = M(new THREE.IcosahedronGeometry(R, 1), mat(r.pick(leafCols), "foliage", { roughness: 0.85 })); b.scale.y = 0.55;
    b.position.set(Math.cos(a) * d + lx, th + r.range(1.4, 2.4) * s, Math.sin(a) * d + lz); b.rotation.set(r() * 3, r() * 3, r() * 3); g.add(b);
  }
  const rootM = mat(shadeHex(o.bark || "#7a5a44", 1.1), "wood");
  for (let i = 0; i < (o.aerial ?? 14); i++) {  // aerial roots
    const a = r() * Math.PI * 2, d = r.range(1.3, o.aerialReach ?? 3.6) * s, top = th + r.range(0.4, 1.0) * s, len = top * r.range(0.55, 1.0);
    const rt = M(new THREE.CylinderGeometry(0.025 * s, 0.05 * s, len, 5), rootM); rt.position.set(Math.cos(a) * d, top - len / 2, Math.sin(a) * d); g.add(rt);
  }
  if (o.platform) {
    const st = mat("#ffffff", "rock", { map: stoneTex("#b0a28a"), flatShading: false });
    g.add(at(M(new THREE.CylinderGeometry(1.9 * s, 2.0 * s, 0.45, 24), st), 0, 0.225, 0));
    g.add(at(M(new THREE.CylinderGeometry(1.95 * s, 1.95 * s, 0.06, 24), mat("#cbbfa8", "paint")), 0, 0.47, 0));
  }
  if (o.roots) {  // arching surface roots, half buried
    const [a0, a1] = o.rootArc || [0, Math.PI * 2];  // rootArc: only on that side (radians from +X toward +Z), so a character can sit in front
    for (let i = 0; i < 7; i++) { const a = a0 + (i / 7) * (a1 - a0) + r() * 0.3, R = r.range(0.7, 1.2) * s; const tor = M(new THREE.TorusGeometry(R, 0.09 * s, 6, 14, Math.PI), bark); tor.position.set(Math.cos(a) * (0.5 * s + R), 0, Math.sin(a) * (0.5 * s + R)); tor.rotation.y = -a; g.add(tor); }
  }
  g.userData = { height: th + 3.5 * s };
  return g;
}

// Stepped green hill: stacked noisy discs (paddy/tea terraces), alternating greens, a darker bund on each step.
export function terracedHill(seed = 1, scale = 1, o = {}) {
  const r = rng(seed), g = new THREE.Group(); g.name = "terracedHill";
  const n = o.steps ?? 7, R = 10 * scale, step = (o.stepH ?? 1.4) * scale, cols = o.colors || ["#5f9a3a", "#6fae44", "#7dbb4c", "#548c34"];
  const f = [r.range(2, 3), r.range(3, 5), r() * 6, r() * 6];
  for (let k = 0; k < n; k++) {
    const rad = R * (1 - (k / n) * 0.82);
    let geo = new THREE.CylinderGeometry(rad * 0.98, rad, step, 36, 1); geo.deleteAttribute("uv"); geo = mergeVertices(geo);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pos, i), a = Math.atan2(v.z, v.x); const b = 1 + 0.1 * Math.sin(a * f[0] + f[2] + k * 0.3) + 0.05 * Math.sin(a * f[1] + f[3]); pos.setXYZ(i, v.x * b, v.y, v.z * b); }
    geo.computeVertexNormals();
    const m = M(geo, mat(cols[k % cols.length], "foliage", { roughness: 0.9 }), false, true); m.position.y = step * (k + 0.5); g.add(m);
    const bund = M(new THREE.TorusGeometry(rad * 0.985, 0.07 * scale, 4, 36), mat(shadeHex(cols[k % cols.length], 0.88), "foliage"), false, true); bund.rotation.x = Math.PI / 2; bund.position.y = step * (k + 1); bund.scale.set(1.04, 1.04, 1); g.add(bund);
  }
  g.scale.set(1, o.squash ?? 1, (o.depth ?? 0.8));
  g.userData = { height: n * step };
  return g;
}

// Rolling hill (12 Dec, replaces stacked discs that read as "piles of disk"): one smooth heightfield, 2-4 lumps for an
// organic ridge, optional soft terraces (gentle shelves + alternating paddy greens), darker slopes, lighter tops, a few
// low-poly tree clumps on the flanks. o: { height, terraces (0..1), colors, trees, ridge }.
export function rollingHill(seed = 1, scale = 1, o = {}) {
  const r = rng(seed), g = new THREE.Group(); g.name = "rollingHill";
  const R = 12 * scale, H = (o.height ?? 7) * scale, N = 72, cols = (o.colors || ["#5f9a3a", "#6fae44", "#7dbb4c", "#548c34"]).map((c) => new THREE.Color(c));
  const lumps = Array.from({ length: 2 + r.int(0, 2) }, (_, i) => ({ x: (i === 0 ? 0 : r.range(-0.55, 0.55)) * R * (o.ridge ?? 1), z: r.range(-0.2, 0.2) * R, s: r.range(0.45, 0.7) * R, h: i === 0 ? 1 : r.range(0.45, 0.8) }));
  const ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  const noise = (x, z) => 0.5 * Math.sin(x * 0.21 / scale + ph[0]) * Math.cos(z * 0.17 / scale + ph[1]) + 0.3 * Math.sin(x * 0.53 / scale + z * 0.41 / scale + ph[2]) + 0.2 * Math.sin(x * 1.1 / scale - z * 0.9 / scale + ph[3]);
  const step = H / (o.steps ?? 9), ter = o.terraces ?? 0.55;
  const height = (x, z) => {
    let h = 0; for (const l of lumps) { const d2 = ((x - l.x) ** 2 + (z - l.z) ** 2) / (l.s * l.s); h = Math.max(h, l.h * Math.exp(-d2 * 1.6)); }
    const rr = Math.hypot(x, z) / R, edge = Math.max(0, 1 - rr * rr); h *= edge * edge;
    h = h * H * (1 + 0.08 * noise(x, z));
    if (ter > 0 && h > 0.05) { const k = h / step, f = k - Math.floor(k), sm = f * f * (3 - 2 * f), shelf = (Math.floor(k) + Math.pow(sm, 3)) * step; h = h + (shelf - h) * ter; }
    return h;
  };
  const geo = new THREE.PlaneGeometry(2 * R, 2 * R, N, N).rotateX(-Math.PI / 2), P = geo.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) P.setY(i, height(P.getX(i), P.getZ(i)) - 0.05);
  geo.computeVertexNormals();
  const Nn = geo.attributes.normal, c = new THREE.Color(), dark = new THREE.Color("#3f6a2a");
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), band = Math.floor(Math.max(0, y) / step), slope = 1 - Nn.getY(i);
    c.copy(cols[band % cols.length]).lerp(dark, Math.min(0.55, slope * 1.6)).multiplyScalar(0.92 + 0.12 * (y / H) + 0.05 * noise(P.getX(i) * 3, P.getZ(i) * 3));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.add(M(geo, mat("#ffffff", "foliage", { vertexColors: true, roughness: 0.92 }), false, true));
  const nt = o.trees ?? 10;  // tree clumps on the lower flanks (not on the paddy shelves)
  for (let k = 0; k < nt; k++) {
    const a = r() * Math.PI * 2, d = r.range(0.35, 0.8) * R, x = Math.cos(a) * d, z = Math.sin(a) * d, y = height(x, z);
    if (y < 0.3) continue;
    const t = new THREE.Group(), cr = r.range(0.7, 1.3) * scale, tc = new THREE.Color(r.pick(["#3f7a34", "#4f8f3a", "#356a2c"]));
    for (let q = 0; q < 3; q++) { const b = M(new THREE.IcosahedronGeometry(cr * r.range(0.7, 1), 1), mat("#" + tc.getHexString(), "foliage", { flatShading: true }), false, false); b.position.set(r.range(-0.6, 0.6) * cr, cr * (0.9 + q * 0.25), r.range(-0.6, 0.6) * cr); t.add(b); }
    t.position.set(x, y - 0.2, z); g.add(t);
  }
  g.userData = { height: H, heightAt: height };
  return g;
}

// River: a long strip of water along X with muddy banks. o.color, o.flow (texture drift m/s), o.muddy (storm).
// tick(t) drifts a ripple texture so the water reads as moving.
export function river(o = {}) {
  const g = new THREE.Group(); g.name = "river";
  const L = o.length ?? 200, Wd = o.width ?? 6;
  const rip = canvasTex(`ripple${o.muddy ? "m" : ""}`, 256, 256, (c, w, h) => {
    c.fillStyle = "#808080"; c.fillRect(0, 0, w, h); const r = rng(3);
    for (let i = 0; i < 160; i++) { c.strokeStyle = r() < 0.5 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.2)"; c.lineWidth = 1 + r() * 2; const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 15, y - 3, x + 30 + r() * 20, y); c.stroke(); }
  });
  const tex = rip.clone(); tex.needsUpdate = true; tex.repeat.set(L / 6, Wd / 6);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(L, Wd), new THREE.MeshPhysicalMaterial({ color: o.color || (o.muddy ? "#6a5a44" : "#4f8fa0"), roughness: o.muddy ? 0.35 : 0.12, clearcoat: 1, clearcoatRoughness: 0.15, map: tex, metalness: 0 }));
  water.rotation.x = -Math.PI / 2; water.position.y = o.level ?? 0.02; water.receiveShadow = true; g.add(water);
  const bankM = mat("#ffffff", "paint", { map: earthTex(o.bank || "#7a5c3c", false), roughness: o.wet ? 0.4 : 0.95 });
  for (const sz of [-1, 1]) { const b = M(rb(L, 0.18, 0.9, 0.08), bankM, false, true); b.position.set(0, 0.03, sz * (Wd / 2 + 0.3)); g.add(b); }
  const flow = o.flow ?? 0.4;
  g.userData = { tick: (t) => { tex.offset.x = -(t * flow) / 6; } };
  return g;
}

// Stone arch bridge spanning Z (crosses a river that runs along X): arched barrel, parapets, ramps. userData.deck = deck height.
export function stoneBridge(o = {}) {
  const g = new THREE.Group(); g.name = "stoneBridge";
  const span = o.span ?? 8, wid = o.width ?? 2.2, H = o.height ?? 1.1, arch = o.arch ?? 2.6, rise = o.rise ?? 0.85;
  const st = mat("#ffffff", "rock", { map: stoneTex(o.color || "#a49884"), flatShading: false, roughness: 0.9 });
  const sh = new THREE.Shape(); sh.moveTo(-span / 2, 0); sh.lineTo(-arch / 2, 0); sh.absarc(0, 0, arch / 2, Math.PI, 0, true); sh.lineTo(span / 2, 0); sh.lineTo(span / 2, H); sh.lineTo(-span / 2, H); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: wid, bevelEnabled: false }); geo.translate(0, 0, -wid / 2); geo.rotateY(Math.PI / 2); geo.scale(1, 1, 1);
  const body = M(geo, st); body.scale.y = 1; g.add(body); void rise;
  for (const sx of [-1, 1]) g.add(at(M(rb(0.25, 0.45, span, 0.04), st), sx * (wid / 2 - 0.12), H + 0.22, 0));
  const ramp = (sz) => { const len = H / Math.sin(0.28); const rp = M(rb(wid, 0.2, len, 0.04), st); rp.position.set(0, H / 2 - 0.08, sz * (span / 2 + Math.cos(0.28) * len / 2 - 0.05)); rp.rotation.x = sz * 0.28; g.add(rp); };
  ramp(-1); ramp(1);
  g.userData = { deck: H, height: H + 0.45 };
  return g;
}

// Wedge of earth: a bank that rises from z=+run (ground) to a flat top of height h at z<=0, along X for `length`.
export function earthBank(o = {}) {
  const g = new THREE.Group(); g.name = "earthBank";
  const L = o.length ?? 10, h = o.height ?? 1.4, run = o.run ?? 2.2, top = o.top ?? 4;
  const sh = new THREE.Shape(); sh.moveTo(-top, 0); sh.lineTo(run, 0); sh.lineTo(0, h); sh.lineTo(-top, h); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); geo.translate(0, 0, -L / 2); geo.rotateY(-Math.PI / 2);
  const m = M(geo, mat("#ffffff", "paint", { map: earthTex(o.color || "#6a4c30", false), roughness: o.wet ? 0.35 : 0.95, clearcoat: o.wet ? 0.6 : 0 }), true, true); g.add(m);
  g.userData = { height: h };
  return g;
}

// Clump of tall grass blades that bend with wind keys o.wind [[t, strength 0..1], ...].
export function tallGrass(o = {}) {
  const g = new THREE.Group(); g.name = "tallGrass"; const r = rng(o.seed ?? 2);
  const [aw, ad] = o.area || [4, 2], n = o.count ?? 60, blades = [];
  const m = mat(o.color || "#7aa83c", "foliage", { side: THREE.DoubleSide });
  for (let i = 0; i < n; i++) {
    const h = r.range(0.4, 0.9) * (o.height ?? 1), piv = new THREE.Group(); piv.position.set(r.range(-aw / 2, aw / 2), 0, r.range(-ad / 2, ad / 2)); piv.rotation.y = r() * 3;
    const b = M(new THREE.ConeGeometry(0.035, h, 3), m, false, true); b.position.y = h / 2; piv.add(b); g.add(piv); blades.push({ piv, ph: r() * 6 });
  }
  g.userData = { tick: (t) => { const w = track(o.wind, t, 0.1); for (const b of blades) { b.piv.rotation.z = w * 0.7 + Math.sin(t * (3 + w * 6) + b.ph) * (0.05 + w * 0.2); } } };
  return g;
}

// Rainbow arc (far away): additive translucent bands. Place it ~60-150 m off, facing the camera.
export function rainbow(o = {}) {
  const R = o.radius ?? 40, w = o.width ?? 4;
  const tex = canvasTex("rainbow", 8, 256, (c, W, H) => { const cols = ["#ff3b3b", "#ff9a2a", "#ffe23a", "#4ad04a", "#3a8cff", "#5a3aff", "#a03aff"]; const gr = c.createLinearGradient(0, 0, 0, H); cols.forEach((col, i) => gr.addColorStop(0.1 + i * 0.8 / 6, col)); c.fillStyle = gr; c.fillRect(0, 0, W, H); });
  const geo = new THREE.RingGeometry(R - w / 2, R + w / 2, 96, 1, 0, Math.PI);
  const pos = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < pos.count; i++) { const d = Math.hypot(pos.getX(i), pos.getY(i)); uv.setXY(i, 0.5, (d - (R - w / 2)) / w); }
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: o.opacity ?? 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  const g = new THREE.Group(); g.name = "rainbow"; g.add(m); return g;
}

// ---------- market and work ----------
export function potterWheel(o = {}) {
  const g = new THREE.Group(); g.name = "potterWheel";
  const stone = mat("#7a6a5a", "rock"), clay = mat(o.clay || "#a85a34", "plastic", { roughness: 0.7 });
  g.add(at(M(new THREE.CylinderGeometry(0.35, 0.4, 0.18, 16), stone), 0, 0.09, 0));
  const spin = new THREE.Group(); spin.position.y = 0.2; g.add(spin);
  spin.add(at(M(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), mat("#5a3a24", "wood")), 0, 0, 0));
  for (let k = 0; k < 4; k++) { const sp = M(rb(0.8, 0.02, 0.05, 0.01), mat("#3a2418", "wood")); sp.rotation.y = k * Math.PI / 4; sp.position.y = 0.035; spin.add(sp); }
  const pts = [[0, 0], [0.12, 0], [0.14, 0.05], [0.11, 0.14], [0.07, 0.2], [0.08, 0.24], [0, 0.24]].map(([x, y]) => new THREE.Vector2(x, y));
  spin.add(at(M(new THREE.LatheGeometry(pts, 20), clay), 0, 0.03, 0));
  const rate = o.rate ?? 6;
  g.userData = { height: 0.5, tick: (t) => { spin.rotation.y = t * rate; } };
  return g;
}
export function clayPot(o = {}) {
  const s = o.scale ?? 1, pts = [[0, 0], [0.13, 0.01], [0.2, 0.12], [0.19, 0.24], [0.1, 0.33], [0.1, 0.36], [0.13, 0.38], [0, 0.38]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
  const g = new THREE.Group(); g.name = "clayPot"; g.add(M(new THREE.LatheGeometry(pts, 18), mat(o.color || "#b4562e", "plastic", { roughness: 0.8 })));
  g.userData = { height: 0.38 * s, grip: [0, 0.36 * s, 0] }; return g;
}
export function basket(o = {}) {
  const g = new THREE.Group(); g.name = "basket"; const r = rng(o.seed ?? 1), s = o.scale ?? 1;
  const w = mat("#ffffff", "wood", { map: weaveTex(o.color || "#c89a52") });
  const body = M(new THREE.CylinderGeometry(0.28 * s, 0.2 * s, 0.18 * s, 18, 1, true), w); body.material.side = THREE.DoubleSide; body.position.y = 0.09 * s; g.add(body);
  g.add(at(M(new THREE.CylinderGeometry(0.2 * s, 0.2 * s, 0.02 * s, 18), w), 0, 0.01 * s, 0));
  g.add(at(M(new THREE.TorusGeometry(0.28 * s, 0.018 * s, 6, 24).rotateX(Math.PI / 2), mat("#9a7038", "wood")), 0, 0.18 * s, 0));
  const veg = o.veg || ["#d8402a", "#e8902a", "#5aa040", "#7a3a8a", "#e8c83a"];
  if (o.fill !== false) for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.2 * s; const v = M(new THREE.SphereGeometry(r.range(0.05, 0.08) * s, 10, 8), mat(r.pick(veg), "plastic", { roughness: 0.5 })); v.position.set(Math.cos(a) * d, 0.16 * s + r() * 0.05 * s, Math.sin(a) * d); g.add(v); }
  g.userData = { height: 0.22 * s, grip: [0, 0, 0] };  // grip at the base: rides a head or a hip
  return g;
}
// Market stall: four posts, a table of produce, a cloth canopy. o.coverAt: the canopy drops over the goods at that time.
export function stall(o = {}) {
  const g = new THREE.Group(); g.name = "stall"; const r = rng(o.seed ?? 3);
  const W = o.width ?? 2, Dp = o.depth ?? 1.1, wood = mat("#7a5032", "wood");
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(M(rb(0.08, 2.0, 0.08, 0.02), wood), sx * (W / 2 - 0.05), 1.0, sz * (Dp / 2 - 0.05)));
  g.add(at(M(rb(W, 0.08, Dp, 0.02), wood), 0, 0.8, 0));
  const veg = o.veg || ["#d8402a", "#e8902a", "#5aa040", "#e8c83a", "#7a3a8a"];
  for (let i = 0; i < 4; i++) { const b = basket({ seed: (o.seed ?? 3) * 10 + i, scale: 0.75, veg: [r.pick(veg), r.pick(veg)] }); b.position.set(-W / 2 + 0.3 + i * (W - 0.6) / 3, 0.84, r.range(-0.15, 0.15)); g.add(b); }
  const cloth = mat(o.canopy || "#d8402a", "fabric", { side: THREE.DoubleSide });
  const can = new THREE.Group(); can.position.y = 2.0; g.add(can);
  can.add(M(rb(W + 0.3, 0.04, Dp + 0.4, 0.02), cloth));
  for (let k = 0; k < 6; k++) { const fl = M(rb((W + 0.3) / 6 - 0.02, 0.16, 0.02, 0.01), mat(k % 2 ? "#f4e4c4" : o.canopy || "#d8402a", "fabric")); fl.position.set(-W / 2 - 0.15 + (k + 0.5) * (W + 0.3) / 6, -0.1, Dp / 2 + 0.2); can.add(fl); }
  const tarp = M(rb(W + 0.2, 0.03, Dp + 0.2, 0.01), mat(o.tarp || "#3a5a8a", "plastic", { roughness: 0.4 })); tarp.visible = false; g.add(tarp);
  g.userData = { height: 2.05, tick: (t) => { if (o.coverAt == null) return; const u = Math.min(1, Math.max(0, (t - o.coverAt) / 0.6)); tarp.visible = u > 0; tarp.position.y = 2.1 - u * 1.1; tarp.rotation.x = (1 - u) * 0.6; } };
  return g;
}
// Blocky hen: body, head with comb and beak, stub tail, legs. Pecks by itself (tick); trots along a path (pose).
export function chicken(o = {}) {
  const g = new THREE.Group(); g.name = "chicken"; const s = o.scale ?? 1, r = rng(o.seed ?? 1);
  const feather = mat(o.color || r.pick(["#f4efe4", "#b8642a", "#8a4a22", "#2a2420"]), "plastic", { roughness: 0.7 }), red = mat("#d8282a", "plastic"), yel = mat("#e8a82a", "plastic");
  const root = new THREE.Group(); g.add(root);
  root.add(at(M(rb(0.18 * s, 0.16 * s, 0.24 * s, 0.05 * s), feather), 0, 0.18 * s, 0));
  root.add(at(M(rb(0.12 * s, 0.12 * s, 0.06 * s, 0.03 * s), feather), 0, 0.26 * s, -0.12 * s));
  const neck = new THREE.Group(); neck.position.set(0, 0.24 * s, 0.1 * s); root.add(neck);
  neck.add(at(M(rb(0.1 * s, 0.12 * s, 0.1 * s, 0.03 * s), feather), 0, 0.05 * s, 0.03 * s));
  neck.add(at(M(rb(0.03 * s, 0.05 * s, 0.07 * s, 0.01 * s), red), 0, 0.13 * s, 0.03 * s));
  neck.add(at(M(rb(0.04 * s, 0.03 * s, 0.05 * s, 0.01 * s), yel), 0, 0.05 * s, 0.1 * s));
  const eyeM = mat("#111111", "plastic"); for (const sx of [-1, 1]) neck.add(at(M(new THREE.SphereGeometry(0.01 * s, 6, 6), eyeM), sx * 0.051 * s, 0.07 * s, 0.05 * s));
  const legs = []; for (const sx of [-1, 1]) { const l = new THREE.Group(); l.position.set(sx * 0.04 * s, 0.1 * s, 0); l.add(at(M(rb(0.02 * s, 0.1 * s, 0.02 * s, 0.005 * s), yel), 0, -0.05 * s, 0)); root.add(l); legs.push(l); }
  const ph = r() * 10, rate = r.range(0.6, 1.2);
  g.userData = {
    height: 0.4 * s,
    pose(phase, amp) { legs[0].rotation.x = Math.sin(phase) * 0.6 * amp; legs[1].rotation.x = -Math.sin(phase) * 0.6 * amp; },
    tick: (t) => { if (o.peck === false) return; const u = ((t * rate + ph) % 2.2); neck.rotation.x = u < 0.35 ? Math.sin(u / 0.35 * Math.PI) * 1.1 : 0; },
  };
  return g;
}
// Laundry line: two posts, a rope, cloths hanging from it. o.cloths [colors]; o.wind [[t, strength 0..1], ...]
// makes the cloths stream out and whip (strength 1 = storm gust).
export function clothesline(o = {}) {
  const g = new THREE.Group(); g.name = "clothesline"; const r = rng(o.seed ?? 5);
  const L = o.length ?? 3.2, H = o.height ?? 1.9, wood = mat("#6a4a30", "wood");
  for (const sx of [-1, 1]) g.add(at(M(rb(0.08, H, 0.08, 0.02), wood), sx * L / 2, H / 2, 0));
  const rope = M(new THREE.CylinderGeometry(0.008, 0.008, L, 5), mat("#e8e0cc", "fabric")); rope.rotation.z = Math.PI / 2; rope.position.y = H - 0.05; g.add(rope);
  const cols = o.cloths || ["#d8402a", "#f4e4c4", "#2a6ab0", "#e8b82a", "#3a9a5a"], cloths = [];
  let x = -L / 2 + 0.25;
  for (const c of cols) {
    const w = r.range(0.45, 0.7), h = r.range(0.55, 0.9); if (x + w > L / 2 - 0.1) break;
    const piv = new THREE.Group(); piv.position.set(x + w / 2, H - 0.05, 0); g.add(piv);
    const cl = M(rb(w, h, 0.015, 0.005), mat(c, "fabric", { side: THREE.DoubleSide })); cl.position.y = -h / 2; piv.add(cl);
    cloths.push({ piv, ph: r() * 6 }); x += w + 0.08;
  }
  g.userData = { height: H, tick: (t) => { const w = track(o.wind, t, 0.08); for (const c of cloths) { c.piv.rotation.x = -(w * 1.1 + Math.sin(t * (2 + w * 10) + c.ph) * (0.06 + w * 0.35)); c.piv.rotation.z = Math.sin(t * (1.5 + w * 7) + c.ph * 2) * (0.03 + w * 0.12); } } };
  return g;
}

// ---------- light sources (flicker by themselves) ----------
function flame(s, col = "#ffb040") {
  const f = new THREE.Group();
  f.add(M(new THREE.ConeGeometry(0.03 * s, 0.1 * s, 10), emissive(col, 3, { transparent: true, opacity: 0.95 }), false, false));
  const core = M(new THREE.ConeGeometry(0.016 * s, 0.06 * s, 8), emissive("#fff2c0", 4), false, false); core.position.y = -0.01 * s; f.add(core);
  f.children[0].position.y = 0.04 * s; return f;
}
// Brass oil lamp (diya on a stand). o.litAt: the flame and light appear at that time (lighting it); default lit.
export function oilLamp(o = {}) {
  const g = new THREE.Group(); g.name = "oilLamp"; const s = o.scale ?? 1, brass = mat("#c8962e", "metal", { roughness: 0.3, metalness: 0.9 });
  g.add(at(M(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 0.02 * s, 16), brass), 0, 0.01 * s, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.012 * s, 0.018 * s, 0.14 * s, 10), brass), 0, 0.09 * s, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.06 * s, 0.03 * s, 0.03 * s, 16), brass), 0, 0.175 * s, 0));
  const f = flame(s); f.position.set(0.03 * s, 0.2 * s, 0); g.add(f);
  const pl = new THREE.PointLight(o.color || "#ffb060", o.intensity ?? 2.5, o.reach ?? 5, 2); pl.position.set(0.03 * s, 0.28 * s, 0); g.add(pl);
  const base = pl.intensity;
  g.userData = { height: 0.22 * s, tick: (t) => { const on = o.litAt == null || t >= o.litAt, k = on ? Math.min(1, o.litAt == null ? 1 : (t - o.litAt) / 0.25) : 0; f.visible = on; f.scale.setScalar(0.4 + 0.6 * k + Math.sin(t * 23) * 0.06); pl.intensity = base * k * (0.9 + 0.1 * Math.sin(t * 17) + 0.05 * Math.sin(t * 41)); } };
  return g;
}
// Hurricane storm lantern: tank, glass globe glowing warm, wire guard, cap, carry loop. userData.grip = top of the loop.
export function stormLantern(o = {}) {
  const g = new THREE.Group(); g.name = "stormLantern"; const s = o.scale ?? 1;
  const tin = mat(o.color || "#b83a2a", "metal", { roughness: 0.45, metalness: 0.5 }), wire = mat("#2a2420", "metal", { roughness: 0.5, metalness: 0.6 });
  g.add(at(M(new THREE.CylinderGeometry(0.09 * s, 0.1 * s, 0.07 * s, 18), tin), 0, 0.035 * s, 0));
  const globe = M(new THREE.SphereGeometry(0.075 * s, 18, 14), emissive(o.glow || "#ffd890", o.glowI ?? 3, { transparent: true, opacity: 0.9 }), false, false); globe.scale.y = 1.35; globe.position.y = 0.16 * s; g.add(globe);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.add(at(M(new THREE.CylinderGeometry(0.004 * s, 0.004 * s, 0.2 * s, 4), wire), Math.cos(a) * 0.085 * s, 0.16 * s, Math.sin(a) * 0.085 * s)); }
  g.add(at(M(new THREE.CylinderGeometry(0.05 * s, 0.085 * s, 0.05 * s, 16), tin), 0, 0.28 * s, 0));
  const loop = M(new THREE.TorusGeometry(0.07 * s, 0.006 * s, 6, 18, Math.PI), wire); loop.position.y = 0.3 * s; g.add(loop);
  const pl = new THREE.PointLight(o.light || "#ffb45a", o.intensity ?? 6, o.reach ?? 9, 1.6); pl.position.y = 0.16 * s; g.add(pl);
  const base = pl.intensity;
  g.userData = { height: 0.37 * s, grip: [0, 0.37 * s, 0], tick: (t) => { pl.intensity = base * (0.92 + 0.08 * Math.sin(t * 13) + 0.04 * Math.sin(t * 37)); } };
  return g;
}
// Bamboo torch (mashaal): pole, cloth-wrapped head, flame, flickering warm light. userData.grip = a third of the way up.
export function bambooTorch(o = {}) {
  const g = new THREE.Group(); g.name = "bambooTorch"; const s = o.scale ?? 1, L = 1.3 * s;
  const bam = mat("#c8a860", "wood", { roughness: 0.6 });
  g.add(at(M(new THREE.CylinderGeometry(0.022 * s, 0.026 * s, L, 8), bam), 0, L / 2, 0));
  for (let k = 1; k < 4; k++) g.add(at(M(new THREE.CylinderGeometry(0.028 * s, 0.028 * s, 0.015 * s, 8), mat("#9a7a3a", "wood")), 0, k * L / 4, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.045 * s, 0.035 * s, 0.12 * s, 10), mat("#3a2a1a", "fabric")), 0, L + 0.04 * s, 0));
  const f = new THREE.Group(); f.position.y = L + 0.1 * s; g.add(f);
  const outer = M(new THREE.ConeGeometry(0.08 * s, 0.26 * s, 10), emissive("#ff7a1a", 3, { transparent: true, opacity: 0.9 }), false, false); outer.position.y = 0.12 * s; f.add(outer);
  const inner = M(new THREE.ConeGeometry(0.045 * s, 0.15 * s, 8), emissive("#ffe08a", 4), false, false); inner.position.y = 0.07 * s; f.add(inner);
  const pl = new THREE.PointLight(o.light || "#ff9a40", o.intensity ?? 5, o.reach ?? 8, 1.6); pl.position.y = L + 0.2 * s; g.add(pl);
  const base = pl.intensity, ph = (o.seed ?? 1) * 1.7;
  g.userData = { height: L + 0.35 * s, grip: [0, L * 0.12, 0], tick: (t) => { const k = 0.85 + 0.15 * Math.sin(t * 19 + ph) + 0.07 * Math.sin(t * 43 + ph); f.scale.set(1, k * 1.1, 1); f.rotation.z = Math.sin(t * 7 + ph) * 0.12; pl.intensity = base * k; } };
  return g;
}

// ---------- hand props ----------
export function stick(o = {}) {
  const g = new THREE.Group(); g.name = "stick"; const L = o.length ?? 0.7;
  const m = mat(o.color || "#8a6440", "wood");
  const a = M(new THREE.CylinderGeometry(0.014, 0.018, L * 0.6, 6), m); a.position.y = L * 0.3; g.add(a);
  const b = M(new THREE.CylinderGeometry(0.011, 0.014, L * 0.42, 6), m); b.position.set(0.02, L * 0.78, 0); b.rotation.z = -0.12; g.add(b);
  g.userData = { grip: [0, L * 0.2, 0] }; return g;
}
export function ropeCoil(o = {}) {
  const g = new THREE.Group(); g.name = "ropeCoil"; const m = mat(o.color || "#b8935a", "fabric");
  for (let k = 0; k < 4; k++) { const t = M(new THREE.TorusGeometry(0.16 - k * 0.004, 0.018, 6, 22), m); t.rotation.y = k * 0.3; t.rotation.x = 0.15 * (k % 2 ? 1 : -1); t.position.y = -k * 0.012; g.add(t); }
  g.userData = { grip: [0, 0.15, 0] }; return g;
}
export function broom(o = {}) {
  const g = new THREE.Group(); g.name = "broom"; const straw = mat("#d8b860", "fabric");
  const h = M(new THREE.CylinderGeometry(0.03, 0.025, 0.25, 8), mat("#c82a2a", "fabric")); h.position.y = 0.6; g.add(h);
  const b = M(new THREE.ConeGeometry(0.12, 0.62, 10, 1, true), straw); b.rotation.x = Math.PI; b.position.y = 0.31; b.scale.z = 0.4; g.add(b);
  g.userData = { grip: [0, 0.62, 0] }; return g;
}
export function kulhad(o = {}) {
  const pts = [[0, 0], [0.025, 0], [0.034, 0.07], [0.03, 0.075], [0, 0.075]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.Group(); g.name = "kulhad"; g.add(M(new THREE.LatheGeometry(pts, 14), mat(o.color || "#b4562e", "plastic", { roughness: 0.85 })));
  const tea = M(new THREE.CylinderGeometry(0.029, 0.029, 0.004, 14), mat("#b8784a", "plastic", { roughness: 0.3 })); tea.position.y = 0.068; g.add(tea);
  g.userData = { grip: [0, 0.035, 0] }; return g;
}
// Shawl or towel over the shoulders: back panel, two front tails, a rolled collar. Hold it on the chest bone:
// {"hold": {"char": ID, "bone": "chest", "offset": [0, torsoH, 0]}}. o.w = torso width, o.d = torso depth, o.len = tail length.
export function drape(o = {}) {
  const g = new THREE.Group(); g.name = "drape";
  const w = o.w ?? 0.6, d = o.d ?? 0.3, len = o.len ?? 0.5, th = o.thick ?? 0.035, m = mat(o.color || "#e8dcc4", "fabric");
  g.add(at(M(rb(w + 2 * th, len * 1.1, th, 0.015), m), 0, -len * 0.55 + 0.02, -d / 2 - th / 2));
  for (const sx of [-1, 1]) { const t = M(rb(w * 0.32, len, th, 0.015), m); t.position.set(sx * w * 0.3, -len / 2 + 0.02, d / 2 + th / 2); g.add(t); }
  for (const sx of [-1, 1]) { const sh = M(rb(w * 0.34, th * 1.4, d + 2 * th, 0.02), m); sh.position.set(sx * w * 0.3, 0.02, 0); g.add(sh); }
  if (o.border) for (const sx of [-1, 1]) { const b = M(rb(w * 0.33, 0.04, th * 1.1, 0.01), mat(o.border, "fabric")); b.position.set(sx * w * 0.3, -len + 0.04, d / 2 + th / 2 + 0.002); g.add(b); }
  return g;
}
// Rain-streaked glass pane in a wooden frame (camera looks through it). o.w, o.h; drops and runs painted in.
export function rainGlass(o = {}) {
  const g = new THREE.Group(); g.name = "rainGlass"; const w = o.w ?? 1, h = o.h ?? 1;
  const tex = canvasTex(`rainglass${o.seed ?? 1}`, 512, 512, (c, W, H) => {
    c.clearRect(0, 0, W, H); const r = rng(o.seed ?? 1);
    for (let i = 0; i < (o.drops ?? 420); i++) { const x = r() * W, y = r() * H, rr = (0.8 + r() * 2.2) * (o.dropSize ?? 1); c.fillStyle = "rgba(220,230,255,0.4)"; c.beginPath(); c.ellipse(x, y, rr * 0.8, rr, 0, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,0.8)"; c.beginPath(); c.arc(x - rr * 0.3, y - rr * 0.3, rr * 0.3, 0, 7); c.fill(); }
    for (let i = 0; i < 26; i++) { const x = r() * W; let y = r() * H * 0.5; c.strokeStyle = "rgba(220,230,255,0.3)"; c.lineWidth = (0.8 + r() * 1.4) * (o.dropSize ?? 1); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 8; k++) { y += 20 + r() * 30; c.lineTo(x + (r() - 0.5) * 8, y); } c.stroke(); }
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: o.opacity ?? 0.85 })); g.add(pane);
  const tint = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: o.tint || "#9aaac8", transparent: true, opacity: o.tintOpacity ?? 0.12, depthWrite: false })); tint.position.z = -0.005; g.add(tint);
  if (o.frame !== false) { const wood = mat(o.wood || "#4a2e1c", "wood"); for (const sx of [-1, 1]) g.add(at(M(rb(0.08, h + 0.16, 0.08, 0.01), wood), sx * (w / 2 + 0.04), 0, 0)); for (const sy of [-1, 1]) g.add(at(M(rb(w + 0.16, 0.08, 0.08, 0.01), wood), 0, sy * (h / 2 + 0.04), 0)); }
  return g;
}

// Dust motes drifting in a sunbeam: tiny additive specks in a box o.area [w, h, d], slow drift and twinkle.
export function dustMotes(o = {}) {
  const r = rng(o.seed ?? 9), n = o.count ?? 400, [w, h, d] = o.area || [6, 3, 4], pos = new Float32Array(n * 3), base = [];
  for (let i = 0; i < n; i++) { base.push([r.range(-w / 2, w / 2), r.range(0.2, h), r.range(-d / 2, d / 2), r() * 6]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const tex = canvasTex("mote", 32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "rgba(255,240,200,1)"); g.addColorStop(1, "rgba(255,240,200,0)"); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: o.size ?? 0.035, map: tex, transparent: true, opacity: o.opacity ?? 0.7, blending: THREE.AdditiveBlending, depthWrite: false, color: o.color || "#ffe2a8" }));
  const g = new THREE.Group(); g.name = "dustMotes"; g.add(pts);
  g.userData = { tick: (t) => { for (let i = 0; i < n; i++) { const [x, y, z, p] = base[i]; pos[i * 3] = x + Math.sin(t * 0.3 + p) * 0.25; pos[i * 3 + 1] = y + Math.sin(t * 0.21 + p * 2) * 0.15; pos[i * 3 + 2] = z + Math.cos(t * 0.26 + p) * 0.2; } geo.attributes.position.needsUpdate = true; } };
  return g;
}
