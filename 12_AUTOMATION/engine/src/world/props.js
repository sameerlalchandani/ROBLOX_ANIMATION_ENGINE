// Procedural prop library: houses, trees, fences, mailboxes, lamps, clouds, mountains, furniture.
// Each builder returns a THREE.Group positioned at the origin, facing +Z, sized in metres.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { mat, emissive, shingleTex, sidingTex, brickTex, woodTex } from "../core/materials.js";
import { mulchTex } from "../core/materials.js";
import { rng } from "../core/util.js";
import { Reflector } from "three/addons/objects/Reflector.js";
export * from "./village.js";  // rural village kit (VIDEO_002)
export * from "./rooms.js";  // bedroom + classroom kit (13 Dec set library)
export * from "./places.js";  // shop, hospital, office, outdoor kit (13 Dec set library)

const rb = (w, h, d, r = 0.04, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
function M(geo, material, cast = true, receive = true) { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = receive; return m; }
function at(obj, x, y, z, ry = 0) { obj.position.set(x, y, z); obj.rotation.y = ry; return obj; }

export const PALETTES = {
  pastel_houses: ["#9fd8c7", "#c4b5e6", "#f3e3a1", "#f4b9c4", "#a9d3f0", "#bfe3a9", "#f6c99b", "#e8e4dc"],
  roofs: ["#4a4f5a", "#b5523b", "#5b6170", "#8a3f33", "#3f4654"],
  lane_houses: ["#dfe6ef", "#a9b994", "#e3aea9", "#e8d49a", "#b9cfb4", "#c9c5d8", "#e8c3a0", "#c5d3a1"],
  lane_roofs: ["#2b2f42", "#30344a", "#352f42", "#2c3346"],
  trim: "#fbfaf6",
};

// Gable-roof house with porch, windows, door, chimney. opts.night lights the windows.
export function house(opts = {}) {
  const r = rng(opts.seed ?? 1);
  const w = opts.width ?? r.range(5.2, 7), d = opts.depth ?? r.range(5, 6.5), h = opts.height ?? r.range(3.1, 3.6);
  const wall = opts.wall ?? r.pick(PALETTES.pastel_houses);
  const roof = opts.roof ?? r.pick(PALETTES.roofs);
  const trim = mat(PALETTES.trim, "paint");
  const g = new THREE.Group(); g.name = "house";
  const wallMat = mat("#ffffff", "paint", { map: sidingTex(wall) });
  const body = M(rb(w, h, d, 0.06), wallMat); body.position.y = h / 2; g.add(body);
  // foundation strip
  g.add(at(M(rb(w + 0.1, 0.35, d + 0.1, 0.03), mat("#c9c3ba", "paint")), 0, 0.17, 0));
  // gable roof: two slabs + triangular gables
  const pitch = opts.pitch ?? 0.62, over = 0.45;
  const halfSpan = d / 2 + over, slab = halfSpan / Math.cos(pitch), rise = Math.tan(pitch) * (d / 2);
  const roofMat = mat("#ffffff", "paint", { map: shingleTex(roof), roughness: 0.8 });
  for (const s of [-1, 1]) {
    const sl = M(rb(w + over * 2, 0.16, slab, 0.04), roofMat);
    sl.position.set(0, h + rise / 2 + 0.02, s * (halfSpan / 2 - over * 0.02));
    sl.rotation.x = s * pitch; g.add(sl);
  }
  const ridge = M(rb(w + over * 2 + 0.05, 0.18, 0.28, 0.06), mat(roof, "paint")); ridge.position.set(0, h + rise + 0.04, 0); g.add(ridge);
  const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, rise); tri.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(tri, { depth: 0.12, bevelEnabled: false });
  for (const s of [-1, 1]) { const gb = M(gableGeo, wallMat); gb.rotation.y = Math.PI / 2; gb.position.set(s * (w / 2 - 0.06) - 0.06 * (s < 0 ? 0 : 1) * 0, h, 0); gb.position.x = s > 0 ? w / 2 - 0.12 : -w / 2; g.add(gb); }
  // fascia trim along eaves
  for (const s of [-1, 1]) g.add(at(M(rb(w + over * 2, 0.1, 0.1, 0.02), trim), 0, h - 0.02, s * (d / 2 + over * 0.85)));
  // chimney
  if (opts.chimney ?? r() > 0.25) {
    const ch = M(rb(0.6, 1.6, 0.6, 0.03), mat("#ffffff", "paint", { map: brickTex(opts.chimneyColor || "#a5513f") }));
    ch.position.set(w * (r() > 0.5 ? 0.3 : -0.3), h + rise * 0.7, -d * 0.12); g.add(ch);
    g.add(at(M(rb(0.72, 0.12, 0.72, 0.02), mat("#8d4436", "paint")), ch.position.x, ch.position.y + 0.82, ch.position.z));
  }
  // front windows + door
  const glassMat = opts.night ? emissive("#ffd58a", 2.2) : mat("#b9dcf2", "plastic", { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
  const winW = 1.0, winH = 1.15, winY = h * 0.55;
  const doorX = opts.doorX ?? 0;
  const winXs = opts.windows ?? [-w * 0.3, w * 0.3];
  for (const x of winXs) g.add(windowUnit(winW, winH, glassMat, trim, opts.curtains ?? true, opts.night, opts.curtainColor || "#fff7e8").translateX(x).translateY(winY).translateZ(d / 2 + 0.02));
  g.add(door(opts.doorColor || "#fbfaf6", trim).translateX(doorX).translateY(0.35).translateZ(d / 2 + 0.03));
  // porch roof + posts + steps
  if (opts.porch ?? true) {
    const pw = opts.porchWidth ?? Math.min(w * 0.55, 3.4), pd = 1.7;
    const porch = new THREE.Group(); porch.name = "porch";
    porch.add(at(M(rb(pw, 0.22, pd, 0.03), mat("#d5d0c8", "paint")), 0, 0.33, d / 2 + pd / 2));
    for (let i = 0; i < 2; i++) porch.add(at(M(rb(pw * 0.55 - i * 0.25, 0.17, 0.4, 0.02), mat("#cfcac2", "paint")), 0, 0.1 + 0.0 * i, d / 2 + pd + 0.2 + i * 0.32).translateY(-i * 0.08));
    for (const s of [-1, 1]) porch.add(at(M(rb(0.18, 2.45, 0.18, 0.03), trim), s * (pw / 2 - 0.15), 0.44 + 1.22, d / 2 + pd - 0.15));
    const proof = M(rb(pw + 0.4, 0.16, pd + 0.35, 0.03), mat(roof, "paint")); proof.position.set(0, 2.95, d / 2 + pd / 2 + 0.05); proof.rotation.x = 0.16; porch.add(proof);
    porch.add(at(M(rb(pw + 0.3, 0.14, 0.12, 0.02), trim), 0, 2.78, d / 2 + pd + 0.1));
    if (opts.porchLight || opts.night) { const pl = new THREE.PointLight("#ffcf8a", opts.night ? 6 : 0, 6, 2); pl.position.set(0, 2.5, d / 2 + 1.0); porch.add(pl); porch.add(at(M(new THREE.SphereGeometry(0.1, 12, 8), emissive("#ffe2b0", opts.night ? 3 : 0.3)), 0, 2.6, d / 2 + 0.15)); }
    g.add(porch);
  }
  // side windows
  for (const s of [-1, 1]) { const wu = windowUnit(0.9, 1.0, glassMat, trim, true, opts.night, opts.curtainColor || "#fff7e8"); wu.rotation.y = s * Math.PI / 2; wu.position.set(s * (w / 2 + 0.02), winY, 0); g.add(wu); }
  // wear & tear for "poor" houses: patches and a crooked shutter
  if (opts.worn) {
    const r2 = rng((opts.seed ?? 1) + 99);
    for (let i = 0; i < 7; i++) { const p = M(new THREE.CircleGeometry(r2.range(0.15, 0.35), 7), mat("#d8d0bd", "paint"), false); p.position.set(r2.range(-w / 2 + 0.4, w / 2 - 0.4), r2.range(0.6, h - 0.4), d / 2 + 0.035); p.scale.y = r2.range(0.6, 1.1); g.add(p); }
  }
  g.userData = { width: w, depth: d, height: h, frontZ: d / 2, porchDepth: 1.7 };
  return g;
}

function windowUnit(w, h, glassMat, trimMat, curtains, night, curtainColor, frameColor) {
  const g = new THREE.Group();
  g.add(M(rb(w + 0.32, h + 0.32, 0.1, 0.03), frameColor ? mat(frameColor, "paint") : trimMat));
  const glass = M(new THREE.PlaneGeometry(w, h), glassMat, false); glass.position.z = 0.055; g.add(glass);
  g.add(at(M(rb(0.06, h, 0.06, 0.01), trimMat), 0, 0, 0.08));
  g.add(at(M(rb(w, 0.06, 0.06, 0.01), trimMat), 0, 0, 0.08));
  g.add(at(M(rb(w + 0.4, 0.1, 0.22, 0.02), trimMat), 0, -h / 2 - 0.14, 0.08));
  // tied-back drapes: each curtain hangs from the top corner and sweeps to a tie at 60% height (REF_022 window look)
  if (curtains) for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(s * w / 2, h / 2); sh.lineTo(s * w * 0.05, h / 2); sh.quadraticCurveTo(s * w * 0.3, h * 0.05, s * w / 2, -h * 0.12);
    sh.lineTo(s * w * 0.42, -h / 2); sh.lineTo(s * w / 2, -h / 2); sh.closePath();
    const c = M(new THREE.ShapeGeometry(sh), night ? emissive("#ffe0c8", 0.85) : mat(curtainColor, "fabric"), false); if (s < 0) c.geometry.scale(1, 1, 1);
    c.material.side = THREE.DoubleSide; c.position.z = 0.06; g.add(c);
  }
  return g;
}

function door(color, trimMat, opts = {}) {
  const g = new THREE.Group();
  if (opts.deadbolt) g.add(at(M(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16).rotateX(Math.PI / 2), mat(opts.knob || "#c9a44c", "metal")), 0.38, 1.3, 0.12));
  g.add(at(M(rb(1.25, 2.35, 0.1, 0.03), trimMat), 0, 1.17, 0));
  // opts.open (0-1): the leaf swings outward on its left hinge and a warm lit hall shows through the opening
  const open = opts.open ?? 0, sw = new THREE.Group(); sw.position.set(-0.5, 0, 0); g.add(sw);
  const leaf = M(rb(1.0, 2.15, 0.08, 0.02), mat(color, "paint")); leaf.position.set(0.5, 1.1, 0.04); sw.add(leaf);
  for (const [y, hh] of [[1.55, 0.7], [0.62, 0.8]]) sw.add(at(M(rb(0.7, hh, 0.03, 0.02), mat(color, "paint", { roughness: 0.6 })), 0.5, y, 0.09));
  sw.add(at(M(new THREE.SphereGeometry(0.05, 12, 8), mat(opts.knob || "#c9a44c", "metal")), 0.88, 1.05, 0.12));
  if (open > 0) {
    sw.rotation.y = -open * 1.75;
    g.add(at(M(new THREE.PlaneGeometry(1.0, 2.15), emissive(opts.hallColor || "#ffc778", opts.hallGlow ?? 1.4), false), 0, 1.1, 0.055));
  }
  return g;
}

export function tree(seed = 1, scale = 1, color) {
  const r = rng(seed);
  const g = new THREE.Group(); g.name = "tree";
  const trunkH = r.range(1.0, 1.6) * scale;
  g.add(at(M(new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, trunkH, 8), mat("#7a5233", "wood")), 0, trunkH / 2, 0));
  const leaf = mat(color || r.pick(["#5fb04a", "#6cbf53", "#4f9f43", "#79c95b"]), "foliage");
  const n = r.int(3, 5);
  for (let i = 0; i < n; i++) {
    const rad = r.range(0.6, 0.95) * scale;
    const b = M(new THREE.IcosahedronGeometry(rad, 1), leaf);
    b.position.set(r.range(-0.45, 0.45) * scale, trunkH + r.range(0.3, 1.1) * scale, r.range(-0.45, 0.45) * scale);
    b.rotation.set(r() * 3, r() * 3, r() * 3); g.add(b);
  }
  return g;
}

export function bush(seed = 1, scale = 1, color = null) {
  const r = rng(seed); const g = new THREE.Group();
  const pick = r.pick(["#5fb04a", "#4f9f43", "#6cbf53"]), leaf = mat(color || pick, "foliage");
  // smooth round blobs (REF_022 bushes are soft spheres, not faceted)
  for (let i = 0; i < 3; i++) { const b = M(new THREE.IcosahedronGeometry(r.range(0.35, 0.5) * scale, 4), leaf); b.position.set(r.range(-0.4, 0.4) * scale, 0.3 * scale, r.range(-0.2, 0.2) * scale); g.add(b); }
  return g;
}

// Roblox box hedge: a rounded block with a slightly smaller block on top (REF_022 front yards)
export function boxHedge(w = 1.4, h = 0.7, d = 0.7, seed = 1, color = null) {
  const r = rng(seed), g = new THREE.Group(); g.name = "boxHedge";
  const pick = r.pick(["#3d7a3a", "#437f3d", "#386f36"]);  // always drawn so the seed stream is unchanged
  const leaf = mat(color || pick, "foliage", { roughness: 0.9, flatShading: false });
  g.add(at(M(rb(w, h, d, 0.14), leaf), 0, h / 2, 0));
  g.add(at(M(rb(w * 0.8, h * 0.3, d * 0.8, 0.1), leaf), r.range(-0.05, 0.05) * w, h + h * 0.1, 0));
  return g;
}

export function picketFence(length = 6, opts = {}) {
  const g = new THREE.Group(); g.name = "fence";
  const m = mat(opts.color || "#fbfaf6", "paint");
  // opts.picketW / opts.height (picket body) / opts.pitch (centre spacing): REF_022 shot 40's street fence is short with fat pickets
  const pw = opts.picketW ?? 0.12, ph = opts.height ?? 0.95, k = ph / 0.95, n = Math.max(2, Math.round(length / (opts.pitch ?? 0.32)));
  const geos = [];
  for (let i = 0; i < n; i++) {
    if (opts.broken && (i === 3 || i === 4)) continue;
    const p = new THREE.BoxGeometry(pw, ph, 0.05); p.translate(-length / 2 + (i + 0.5) * (length / n), ph / 2, 0); geos.push(p);
    const th = pw * (opts.tip ?? 1.17); const tip = new THREE.ConeGeometry(pw * 0.71, th, 4); tip.rotateY(Math.PI / 4); tip.scale(1, 1, 0.42); tip.translate(-length / 2 + (i + 0.5) * (length / n), ph + th / 2 - 0.01, 0); geos.push(tip);  // opts.tip: tip height / picket width
  }
  for (const y of [0.3 * k, 0.72 * k]) { const rail = new THREE.BoxGeometry(length, 0.08 * Math.max(k, 0.8), 0.04); rail.translate(0, y, -0.04); geos.push(rail); }
  const merged = M(mergeGeometries(geos.map((x) => x.toNonIndexed())), m); g.add(merged);
  if (opts.broken) { const p = M(new THREE.BoxGeometry(0.12, 0.95, 0.05), m); p.position.set(-length / 2 + 3.5 * (length / n), 0.3, 0.3); p.rotation.set(1.2, 0, 0.5); g.add(p); }
  return g;
}

export function mailbox(color = "#3f7fd6", flag = true) {
  const g = new THREE.Group(); g.name = "mailbox";
  g.add(at(M(rb(0.12, 1.05, 0.12, 0.02), mat("#7a5233", "wood")), 0, 0.52, 0));
  const box = new THREE.Group();
  box.add(M(rb(0.32, 0.26, 0.55, 0.03), mat(color, "plastic")));
  const top = M(new THREE.CylinderGeometry(0.16, 0.16, 0.55, 20, 1, false, 0, Math.PI), mat(color, "plastic")); top.rotation.set(Math.PI / 2, 0, Math.PI / 2); top.position.y = 0.13; box.add(top);
  if (flag) box.add(at(M(new THREE.BoxGeometry(0.03, 0.18, 0.1), mat("#d93a32", "plastic")), 0.18, 0.18, -0.1));
  box.position.y = 1.15; g.add(box);
  return g;
}

let _lanternTex;
function lanternGlowTex() {  // radial glow: warm white centre -> amber -> deep orange at the frame
  if (_lanternTex) return _lanternTex;
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 58, 4, 64, 64, 80); gr.addColorStop(0, "#ffd890"); gr.addColorStop(0.3, "#ffa848"); gr.addColorStop(0.7, "#f57a22"); gr.addColorStop(1, "#c8501a");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  _lanternTex = new THREE.CanvasTexture(c); _lanternTex.colorSpace = THREE.SRGBColorSpace; return _lanternTex;
}

export function streetLamp(on = false, power = 4.5, reach = 12) {
  // Lantern street lamp (REF_022 v2): square iron post, collar box, square lantern that widens toward the top,
  // thick dark frame around warm glass, flat overhanging cap with a low pyramid. userData.switch(on) toggles glow.
  const g = new THREE.Group(); g.name = "lamp";
  const iron = mat("#2c3244", "metal", { roughness: 0.38, metalness: 0.35, emissive: new THREE.Color("#0b0f1a"), emissiveIntensity: 1 });  // faint navy fill: backlit by the moon the frame still reads blue, not black  // not pure black: REF_022 lamps catch moonlight on edges and cap
  g.add(at(M(rb(0.34, 0.3, 0.34, 0.03), iron), 0, 0.15, 0));
  g.add(at(M(rb(0.18, 3.3, 0.18, 0.03), iron), 0, 1.95, 0));  // REF_022: post is ~0.4 of the cap width
  g.add(at(M(rb(0.27, 0.17, 0.27, 0.02), mat("#4a3328", "metal", { roughness: 0.55, metalness: 0.2, emissive: new THREE.Color("#140b07"), emissiveIntensity: 1 })), 0, 3.715, 0));  // bronze bottom box under the lantern (reads warm brown in REF_022 shot 1)
  const lan = new THREE.Group(); lan.position.y = 3.8; g.add(lan);
  const frus = (rb0, rt, h) => new THREE.CylinderGeometry(rt, rb0, h, 4, 1).rotateY(Math.PI / 4);
  lan.add(at(M(frus(0.24, 0.36, 0.62), iron), 0, 0.31, 0));                       // frame body
  const glassOff = emissive("#4c4044", 0.4, { roughness: 0.3 }),  /* unlit glass still reads lighter than the frame (REF_022 shot 1) */ glassOn = emissive("#ffffff", 0.62, { map: lanternGlowTex(), emissiveMap: lanternGlowTex() });  // REF_022: warm-white core fading to orange edges
  const coreOn = emissive("#ffc070", 1.25);
  const panes = [];
  for (let k = 0; k < 4; k++) {   // inset glass panes on each face (tapered quads)
    const sh = new THREE.Shape(); sh.moveTo(-0.125, 0); sh.lineTo(0.125, 0); sh.lineTo(0.19, 0.5); sh.lineTo(-0.19, 0.5); sh.closePath();  // thicker frame border (REF_022)
    const pg = new THREE.ShapeGeometry(sh), pp = pg.attributes.position, uv = pg.attributes.uv;
    for (let q = 0; q < pp.count; q++) uv.setXY(q, (pp.getX(q) + 0.19) / 0.38, pp.getY(q) / 0.5);  // 0..1 UVs for the glow map
    const pane = M(pg, on ? glassOn : glassOff, false);
    const a = k * Math.PI / 2; pane.rotation.y = a; pane.position.set(Math.sin(a) * 0.178, 0.05, Math.cos(a) * 0.178);
    pane.rotateX(0.109); pane.translateZ(0.01); lan.add(pane); panes.push(pane);  // top tilted outward onto the flared face
  }
  const core = M(frus(0.14, 0.23, 0.44), on ? coreOn : glassOff, false); core.position.y = 0.3; lan.add(core);
  lan.add(at(M(rb(0.54, 0.06, 0.54, 0.02), iron), 0, 0.65, 0));                     // cap flush with the flared body: no underside slab from below                     // thin flat cap
  lan.add(at(M(new THREE.ConeGeometry(0.34, 0.12, 4).rotateY(Math.PI / 4), iron), 0, 0.76, 0));
  lan.add(at(M(rb(0.1, 0.08, 0.1, 0.02), iron), 0, 0.85, 0));
  const light = new THREE.PointLight("#ffa452", on ? power : 0, reach, 1.9); light.position.y = 4.2; light.castShadow = false; g.add(light);
  g.userData.switch = (v) => { for (const pn of panes) pn.material = v ? glassOn : glassOff; core.material = v ? coreOn : glassOff; light.intensity = v ? power : 0; };
  g.userData.isLamp = true; g.userData.height = 4.69;
  return g;
}

// Two-storey storybook house with the GABLE FACING THE STREET (REF_022 lane houses). Front = +Z.
// opts: width, depth, floors, wall, roof, seed, night, door (bool), doorColor, chimney
export function gableHouse(opts = {}) {
  const r = rng(opts.seed ?? 1);
  const w = opts.width ?? r.range(...(opts.widthRange || [5.6, 6.6])), d = opts.depth ?? 7, fl = opts.floors ?? 2, fh = opts.floorHeight ?? 3.1, h = fl * fh + 0.3;
  const wall = opts.wall ?? r.pick(opts.walls || PALETTES.lane_houses), roof = opts.roof ?? r.pick(opts.roofs || PALETTES.lane_roofs);  // walls/roofs: a street's own palette
  const trim = mat(PALETTES.trim, "paint"), g = new THREE.Group(); g.name = "gableHouse";
  const wallMat = opts.siding ? mat("#ffffff", "paint", { map: sidingTex(wall) }) : mat(wall, "paint", { roughness: 0.85 });
  const band = mat(`#${new THREE.Color(wall).multiplyScalar(0.78).getHexString()}`, "paint", { roughness: 0.85 });
  g.add(at(M(rb(w, h, d, 0.05), wallMat), 0, h / 2, 0));
  g.add(at(M(rb(w + 0.12, 0.3, d + 0.12, 0.03), mat("#bdb5aa", "paint")), 0, 0.15, 0));
  // front-facing gable: roof slabs pitched about Z, ridge runs front to back
  const pitch = opts.pitch ?? 0.82, over = opts.eave ?? 0.55, half = w / 2 + over, rise = Math.tan(pitch) * (w / 2);
  const roofMat = mat("#ffffff", "paint", { map: shingleTex(roof), roughness: 0.85 });
  for (const sg of [-1, 1]) { const sl = M(rb(half / Math.cos(pitch), 0.2, d + over * 2, 0.04), roofMat); sl.position.set(sg * (half / 2 - 0.02), h + rise / 2 + 0.05, 0); sl.rotation.z = -sg * pitch; g.add(sl); }
  const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, rise); tri.closePath();
  const gab = new THREE.ExtrudeGeometry(tri, { depth: d - 0.1, bevelEnabled: false }); gab.translate(0, 0, -(d - 0.1) / 2);
  g.add(at(M(gab, wallMat), 0, h, 0));
  // white bargeboards along the gable edges + belt course between floors
  const fascia = opts.barge ? trim : mat(roof, "paint", { roughness: 0.8 });
  for (const sg of [-1, 1]) { const b = M(rb(half / Math.cos(pitch) + 0.1, 0.36, 0.14, 0.02), fascia); b.position.set(sg * (half / 2), h + rise / 2 - 0.1, d / 2 + over + 0.02); b.rotation.z = -sg * pitch; g.add(b); }
  // belt course between floors: a protruding band a shade darker than the wall (white only with opts.whiteBelt)
  for (let f = 1; f < fl; f++) g.add(at(M(rb(w + 0.2, 0.32, d + 0.2, 0.03), opts.whiteBelt ? trim : band), 0, f * fh + 0.12, 0));
  // opts.garland: heart strings across the front under the eave and over the ground floor (REF_022 Valentine's street)
  if (opts.garland) { const gl = opts.garland === true ? {} : opts.garland; for (const yy of gl.rows || [h - 0.05, fh + 0.3]) { const gr = heartGarland(w + (gl.extra ?? 0.1), gl); gr.position.set(0, yy, d / 2 + 0.22); g.add(gr); } }
  // chimney
  if (opts.chimney ?? r() > 0.35) { const cx = (opts.chimneyX ?? (r() > 0.5 ? 1 : -1) * 0.22) * w; const ch = M(rb(0.62, 3.0, 0.62, 0.03), mat("#8e4f3e", "paint", { roughness: 0.85 })); ch.position.set(cx, h + rise * 0.62, d * 0.1); g.add(ch); g.add(at(M(rb(0.76, 0.14, 0.76, 0.02), mat("#7a4234", "paint")), cx, h + rise * 0.62 + 1.5, d * 0.1)); }
  // windows: two per floor; ground floor gets a door between them unless door:false
  const glassMat = opts.night ? emissive(opts.winColor || "#ffa940", opts.winGlow ?? 0.62) : mat("#b9dcf2", "plastic", { roughness: 0.1, clearcoat: 1 });  // winGlow: dim lit rooms behind curtains (REF_022 shot 19)
  // opts.doorShift (fraction of width, signed): door moves off-centre and replaces that side's ground-floor window
  const ds = opts.doorShift ?? 0;
  // opts.windows: windows per floor, e.g. [2, 3] (REF_022 shot 19 house: three upstairs over two plus the door)
  const winX = (f) => ((opts.windows?.[f] ?? 2) === 3 ? [-w * 0.31, 0, w * 0.31] : [-w * 0.29, w * 0.29]);
  for (let f = 0; f < fl; f++) for (const x of winX(f)) if (!(f === 0 && ds && Math.sign(x) === Math.sign(ds))) g.add(windowUnit(opts.winW ?? 0.95, opts.winH ?? 1.15, glassMat, trim, opts.curtains ?? true, opts.night, "#f3d7c8", opts.night && !opts.whiteFrames ? "#b8654f" : null).translateX(x).translateY(f * fh + 1.75).translateZ(d / 2 + 0.02));
  if (opts.door ?? true) g.add(door(opts.doorColor || "#6b3f2a", mat("#8a6448", "wood"), { open: opts.doorOpen }).translateX(ds * w).translateY(0.3).translateZ(d / 2 + 0.03));
  // porch sconce beside the door (REF_022 backyard house): a dark lantern with a warm lit glass and a short-reach point light
  if (opts.sconce) {
    const sc = opts.sconce === true ? {} : opts.sconce, lg = new THREE.Group(); lg.name = "sconce";
    lg.add(M(rb(0.18, 0.28, 0.14, 0.02), mat("#2b2622", "metal", { roughness: 0.5, metalness: 0.4 })));
    lg.add(at(M(rb(0.12, 0.18, 0.06, 0.02), emissive("#ffd08a", sc.glow ?? 1.6)), 0, 0, 0.05));
    if (opts.night) { const pl = new THREE.PointLight(sc.color || "#ffc27a", sc.intensity ?? 4, sc.reach ?? 5, 2); pl.position.set(0, 0, 0.35); lg.add(pl); }
    lg.position.set(ds * w + (sc.dx ?? -0.85), sc.y ?? 2.55, d / 2 + 0.1); g.add(lg);
  }
  if (opts.atticWindow ?? false) g.add(windowUnit(0.55, 0.6, glassMat, trim, false, opts.night).translateY(h + rise * 0.38).translateZ(d / 2 + 0.02));
  g.userData = { width: w, depth: d, height: h + rise, frontZ: d / 2 };
  return g;
}

// REF_022 lane house: facade on +Z with the RIDGE PARALLEL to the facade, so a camera looking down the street sees
// the gable ends. Smooth pastel walls, a deep white cornice between floors, tall warm windows in thick white frames,
// dark slate roof with deep eaves, red-brown chimney on the ridge, wood door with a white surround and a stoop.
// opts: width, depth, floors, floorHeight, wall, roof, seed, night, windows (per floor), pitch, eave
export function sideGableHouse(opts = {}) {
  const r = rng(opts.seed ?? 1), g = new THREE.Group(); g.name = "sideGableHouse";
  const w = opts.width ?? r.range(5.0, 5.8), d = opts.depth ?? 6.6, fl = opts.floors ?? 2, fh = opts.floorHeight ?? 3.0, h = fl * fh + 0.25;
  const wall = opts.wall ?? r.pick(opts.walls || PALETTES.lane_houses), roof = opts.roof ?? r.pick(opts.roofs || PALETTES.lane_roofs);  // walls/roofs: a street's own palette
  const trim = mat(PALETTES.trim, "paint", { roughness: 0.7 }), wallMat = mat(wall, "paint", { roughness: 0.85 });
  g.add(at(M(rb(w, h, d, 0.05), wallMat), 0, h / 2, 0));
  g.add(at(M(rb(w + 0.1, 0.28, d + 0.1, 0.03), mat("#b9b1a6", "paint")), 0, 0.14, 0));
  // roof: two slabs pitched about X (ridge along X), eaves overhanging front and back, gable triangles at the ends
  const pitch = opts.pitch ?? 0.62, over = opts.eave ?? 0.6, half = d / 2 + over, rise = Math.tan(pitch) * (d / 2), ov = 0.35;
  const roofMat = mat(roof, "paint", { roughness: 0.8 }), fascia = mat(`#${new THREE.Color(roof).multiplyScalar(0.75).getHexString()}`, "paint");
  for (const sg of [-1, 1]) { const sl = M(rb(w + ov * 2, 0.26, half / Math.cos(pitch), 0.04), roofMat); sl.position.set(0, h + rise / 2 + 0.06, sg * (half / 2 - 0.02)); sl.rotation.x = sg * pitch; g.add(sl); }
  const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, rise); tri.closePath();
  const gab = new THREE.ExtrudeGeometry(tri, { depth: w - 0.1, bevelEnabled: false }); gab.translate(0, 0, -(w - 0.1) / 2); gab.rotateY(Math.PI / 2);
  g.add(at(M(gab, wallMat), 0, h, 0));
  // gable-end bargeboards in roof colour, ridge cap
  for (const sx of [-1, 1]) for (const sg of [-1, 1]) { const b = M(rb(0.12, 0.3, half / Math.cos(pitch) + 0.05, 0.02), fascia); b.position.set(sx * (w / 2 + ov), h + rise / 2 - 0.04, sg * half / 2); b.rotation.x = sg * pitch; g.add(b); }
  g.add(at(M(rb(w + ov * 2 + 0.05, 0.16, 0.3, 0.03), fascia), 0, h + rise + 0.12, 0));
  // white cornice between floors, wrapping the house
  for (let f = 1; f < fl; f++) g.add(at(M(rb(w + 0.3, 0.3, d + 0.3, 0.05), trim), 0, f * fh + 0.1, 0));
  if (opts.chimney ?? r() > 0.3) { const cx = (r() > 0.5 ? 1 : -1) * w * r.range(0.2, 0.32); g.add(at(M(rb(0.62, 2.0, 0.62, 0.03), mat("#8e4f3e", "paint", { roughness: 0.85 })), cx, h + rise * 0.7, -0.4)); g.add(at(M(rb(0.76, 0.14, 0.76, 0.02), mat("#7a4234", "paint")), cx, h + rise * 0.7 + 1.0, -0.4)); }
  // windows: tall, thick white frames, warm glow; ground floor keeps a slot for the door
  const glass = opts.night ? emissive("#ffc477", 1.45) : mat("#b9dcf2", "plastic", { roughness: 0.1, clearcoat: 1 });
  const nw = opts.windows ?? 3, doorSlot = opts.doorSlot ?? Math.floor(r() * nw);
  for (let f = 0; f < fl; f++) for (let k = 0; k < nw; k++) {
    const x = -w / 2 + (k + 0.5) * (w / nw);
    if (f === 0 && k === doorSlot) {
      const dr = door(opts.doorColor || "#6b4434", trim); dr.position.set(x, 0.28, d / 2 + 0.03); g.add(dr);
      for (let s2 = 0; s2 < 2; s2++) g.add(at(M(rb(1.5 - s2 * 0.2, 0.14, 0.5, 0.02), mat("#c9bfb2", "paint")), x, 0.07 + s2 * 0.14 - 0.0, d / 2 + 0.6 - s2 * 0.2));
      continue;
    }
    const wu = windowUnit(0.9, 1.45, glass, trim, false, opts.night, null, PALETTES.trim); wu.position.set(x, f * fh + 1.6, d / 2 + 0.02); g.add(wu);
  }
  g.userData = { width: w, depth: d, height: h + rise, frontZ: d / 2 };
  return g;
}

// REF_022 end-of-street house: two front-gable wings (grey-blue + yellow) joined by a recessed centre bay
// with a covered porch, blue door, brass knob, wall lantern, potted plant and steps. Front = +Z.
export function endHouse(opts = {}) {
  const g = new THREE.Group(); g.name = "endHouse";
  const night = opts.night ?? true, ww = opts.wingWidth ?? 4.7, cw = opts.centerWidth ?? 3.0, d = 7.5, fh = opts.floorHeight ?? 3.05, pitch = opts.pitch ?? 0.78;
  const lw = opts.leftWall || "#b3aeb0", rwc = opts.rightWall || "#e2be66";
  const wing = (wall, seed, cx) => gableHouse({ width: ww, depth: d, wall, roof: "#2b2f42", night, seed, chimney: true, chimneyX: cx, door: true, doorColor: "#6b4434", floorHeight: fh, pitch, eave: 0.5 });
  const left = wing(lw, 3, 0.24), right = wing(rwc, 4, 0.24);
  left.position.x = -(cw + ww) / 2; right.position.x = (cw + ww) / 2; g.add(left, right);
  // centre bay, set back 0.6 m: upper wall in the right wing's colour with an unlit white-framed window, low hip roof
  const trim = mat(PALETTES.trim, "paint"), bayH = 2 * fh + 0.3;
  const bayMat = mat(`#${new THREE.Color(rwc).multiplyScalar(0.92).getHexString()}`, "paint", { roughness: 0.85 });
  const bay = M(rb(cw + 0.2, bayH, d - 1.2, 0.04), bayMat); bay.position.set(0, bayH / 2, -0.6); g.add(bay);
  const hip = M(new THREE.ConeGeometry((cw + 2.2) * 0.72, 2.1, 4).rotateY(Math.PI / 4), mat("#2b2f42", "paint", { roughness: 0.8 })); hip.scale.set(1, 1, 1.5); hip.position.set(0, bayH + 1.0, -0.6); g.add(hip);
  const unlit = mat("#3c4250", "plastic", { roughness: 0.25 });
  const uw = windowUnit(1.25, 1.05, unlit, trim, false, false, null, "#e9e2d4"); uw.position.set(0, fh + 1.65, d / 2 - 0.58); g.add(uw);
  const glass = night ? emissive("#ffc477", 1.5) : mat("#b9dcf2", "plastic");
  // porch: cream clapboard alcove, white posts, dark shed roof with white beam, blue door, sidelight, lantern, plant, steps
  const pz = d / 2 - 0.55;
  g.add(at(M(rb(cw - 0.1, 2.75, 0.12, 0.02), mat("#ffffff", "paint", { map: sidingTex("#e8dcc0") })), 0, 1.72, pz));
  const dr = door(opts.doorColor || "#3f74c8", trim, { knob: "#b17229", deadbolt: true }); dr.position.set(-0.15, 0.3, pz + 0.06); g.add(dr);
  g.add(windowUnit(0.32, 1.55, glass, trim, false, night).translateX(0.98).translateY(1.55).translateZ(pz + 0.07));
  g.add(at(M(rb(cw + 0.45, 0.22, 1.6, 0.03), mat("#2c3140", "paint")), 0, 3.22, pz + 0.7));
  g.add(at(M(rb(cw + 0.1, 0.14, 0.12, 0.02), trim), 0, 3.06, pz + 1.42));
  for (const sx of [-1, 1]) g.add(at(M(rb(0.12, 2.75, 0.12, 0.02), trim), sx * (cw / 2 - 0.02), 1.65, pz + 1.38));
  const wl = wallLantern(night); wl.position.set(-1.1, 2.2, pz + 0.1); g.add(wl);
  const pot = pottedPlant(1.15); pot.position.set(-1.05, 0.6, pz + 0.55); g.add(pot);
  const wood = mat("#9a5a3a", "wood", { map: woodTex("#9a5a3a") });
  for (let k = 0; k < 3; k++) g.add(at(M(rb(cw - 0.1, 0.2, 0.42, 0.02), wood), 0, 0.5 - k * 0.2, pz + 0.75 + k * 0.38));
  g.add(at(M(rb(cw, 0.12, 1.3, 0.02), wood), 0, 0.56, pz + 0.65));
  // box hedges along the wing fronts
  for (const sx of [-1, 1]) for (const ox of [-0.95, 0.95]) { const b = boxHedge(1.3, 0.62, 0.62, 7 + sx * 3 + ox * 10); b.position.set(sx * (cw + ww) / 2 + ox, 0, d / 2 + 0.45); g.add(b); }
  for (const sx of [-1, 1]) { const b = boxHedge(0.6, 0.5, 0.6, 30 + sx); b.position.set(sx * (cw / 2 + 0.45), 0, pz + 1.9); g.add(b); }
  g.userData = { width: cw + ww * 2, depth: d, height: bayH + 3.5, frontZ: d / 2 };
  return g;
}

export function wallLantern(on = true) {
  const g = new THREE.Group(), iron = mat("#2a2a2e", "metal");
  g.add(at(M(rb(0.16, 0.34, 0.16, 0.02), on ? emissive("#ffcf86", 3) : mat("#333", "glass")), 0, 0, 0.12));
  g.add(at(M(new THREE.ConeGeometry(0.14, 0.1, 4).rotateY(Math.PI / 4), iron), 0, 0.22, 0.12));
  g.add(at(M(rb(0.06, 0.06, 0.12, 0.01), iron), 0, 0.05, 0.03));
  if (on) { const l = new THREE.PointLight("#ffc77a", 1.4, 4, 2); l.position.set(0, 0, 0.4); g.add(l); }
  return g;
}

export function pottedPlant(scale = 1) {
  const g = new THREE.Group();
  g.add(at(M(new THREE.CylinderGeometry(0.2 * scale, 0.15 * scale, 0.32 * scale, 12), mat("#b5643c", "plastic")), 0, 0.16 * scale, 0));
  const leaf = mat("#3f8a3a", "foliage");
  for (const [x, y, z, rr] of [[0, 0.45, 0, 0.2], [0.1, 0.38, 0.08, 0.14], [-0.1, 0.4, -0.05, 0.15]]) g.add(at(M(new THREE.IcosahedronGeometry(rr * scale, 1), leaf), x * scale, y * scale, z * scale));
  return g;
}

// Blocky Roblox-style tree: square trunk + stacked canopy cubes (REF_022 lane trees)
export function voxelTree(seed = 1, scale = 1, color = null) {
  const r = rng(seed), g = new THREE.Group(); g.name = "voxelTree";
  const leaf = mat(color || r.pick(["#2f5f3c", "#356b42", "#2b5636"]), "foliage", { roughness: 0.9 });
  g.add(at(M(rb(0.4 * scale, 1.6 * scale, 0.4 * scale, 0.03), mat("#5a3b26", "wood")), 0, 0.8 * scale, 0));
  for (const [w, y] of [[2.0, 2.2], [2.4, 3.0], [1.7, 3.9], [1.0, 4.6]]) g.add(at(M(rb(w * scale, 0.9 * scale, w * scale, 0.06), leaf), 0, y * scale, 0));
  return g;
}

// Photo-like moon painted in code (REF_022): bright blue-white highlands, soft bluish maria laid out like the real
// near side, fine regolith grain, hundreds of tiny rimmed craters, a rayed crater low on the disc, mild limb
// darkening and a feathered edge. Two additive glows: a tight blue-white rim and a wide blue bloom into the sky.
// Placed relative to the camera every frame (World.update) so shots can cheat its size and position.
let _moonTex = null, _moonGlowTex = null;
function vhash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = vhash(xi, yi, s), b = vhash(xi + 1, yi, s), c = vhash(xi, yi + 1, s), d = vhash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function vfbm(x, y, s, oct) { let t = 0, amp = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { t += vnoise(x * f, y * f, s + o * 17) * amp; n += amp; amp *= 0.5; f *= 2.03; } return t / n; }
function moonTexture() {
  if (_moonTex) return _moonTex;
  const N = 1024, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d");
  const img = g.createImageData(N, N), px = img.data, R = N / 2 - 2;
  // maria centres in disc units (-1..1, y down), radius, darkness: Imbrium, Serenitatis, Tranquillitatis, Crisium,
  // Procellarum, Nubium, Fecunditatis, Nectaris, Frigoris band
  // (radii trimmed so the seas stay separate patches with highland channels between them, as on the real disc)
  const maria = [[-0.34, -0.4, 0.25, 1], [0.1, -0.38, 0.15, 0.95], [0.3, -0.08, 0.19, 0.9], [0.7, -0.26, 0.1, 0.95], [-0.66, 0.02, 0.28, 0.75],
    [-0.62, -0.32, 0.12, 0.7], [-0.2, 0.36, 0.15, 0.62], [0.58, 0.14, 0.12, 0.75], [0.38, 0.28, 0.08, 0.7], [-0.05, -0.7, 0.09, 0.6], [-0.42, -0.68, 0.08, 0.55], [0.02, -0.02, 0.08, 0.6]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (x - N / 2) / R, dy = (y - N / 2) / R, r2 = dx * dx + dy * dy, i = (y * N + x) * 4;
    if (r2 > 1.02) { px[i + 3] = 0; continue; }
    // mare coverage: blobs warped by noise so edges are ragged, not round
    const wx = dx + (vfbm(dx * 4, dy * 4, 5, 3) - 0.5) * 0.45, wy = dy + (vfbm(dx * 4 + 9, dy * 4, 6, 3) - 0.5) * 0.45;
    let f = 0; for (const [mx, my, mr, md] of maria) { const q = Math.hypot(wx - mx, wy - my) / mr; f = Math.max(f, md * Math.max(0, Math.min(1, (1.3 - q) * 1.4))); }
    // REF_022 maria are defined shapes but only ~8% darker than the highlands (a photo moon, not cloud smudges)
    const fe = f * (0.75 + 0.5 * vfbm(dx * 7, dy * 7, 9, 4));
    const m = Math.max(0, Math.min(1, (fe - 0.3) / 0.24)) * (0.8 + 0.4 * vfbm(dx * 16, dy * 16, 12, 3));
    const grain = vfbm(dx * 90, dy * 90, 3, 3) - 0.5, mid = vfbm(dx * 22, dy * 22, 4, 4) - 0.5;
    let L = 0.96 - m * 0.11 + mid * 0.1 + grain * 0.11;
    const limb = Math.sqrt(Math.max(0, 1 - Math.min(1, r2)));
    L *= 0.95 + 0.05 * Math.pow(limb, 0.5);
    // highlands near-white with a faint blue; maria a slightly bluer grey (measured: 0.91 / 0.94 / 0.98 of highland)
    const rr = L * (224 - m * 40), gg = L * (233 - m * 26), bb = L * (250 - m * 8);
    px[i] = Math.min(255, rr); px[i + 1] = Math.min(255, gg); px[i + 2] = Math.min(255, bb);
    px[i + 3] = 255 * Math.max(0, Math.min(1, (1.0 - Math.sqrt(r2)) / 0.035));  // soft limb (~4% of the radius, as filmed)
  }
  g.putImageData(img, 0, 0);
  // tiny craters: bright rim on the lit (upper-left) side, soft dark floor; more on the highlands (south)
  const r = rng(23);
  g.save(); g.beginPath(); g.arc(N / 2, N / 2, R, 0, 7); g.clip();
  for (let k = 0; k < 900; k++) {
    const a = r() * 7, d = Math.sqrt(r()) * 0.97, x = N / 2 + Math.cos(a) * d * R, y = N / 2 + Math.sin(a) * d * R * (r() > 0.4 ? 1 : 0.6) + (r() > 0.5 ? R * 0.25 : 0);
    const rad = 1.0 + Math.pow(r(), 4) * 14;
    const fl = g.createRadialGradient(x + rad * 0.15, y + rad * 0.15, 0, x, y, rad); fl.addColorStop(0, "rgba(120,135,170,0.2)"); fl.addColorStop(0.75, "rgba(130,145,175,0.1)"); fl.addColorStop(1, "rgba(110,120,145,0)");
    g.fillStyle = fl; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = Math.max(0.8, rad * 0.18); g.beginPath(); g.arc(x, y, rad * 0.9, 2.6, 5.6); g.stroke();
  }
  // Tycho: bright rayed crater low on the disc, Copernicus upper-left
  for (const [cx, cy, rays] of [[N / 2 - R * 0.12, N / 2 + R * 0.62, 26], [N / 2 - R * 0.36, N / 2 - R * 0.1, 12]]) {
    for (let k = 0; k < rays; k++) { const a = r() * 7, l = R * (0.15 + r() * 0.5); const lg = g.createLinearGradient(cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l); lg.addColorStop(0, "rgba(255,255,255,0.16)"); lg.addColorStop(1, "rgba(255,255,255,0)"); g.strokeStyle = lg; g.lineWidth = 1.5 + r() * 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke(); }
    const sp = g.createRadialGradient(cx, cy, 0, cx, cy, 16); sp.addColorStop(0, "rgba(255,255,255,0.85)"); sp.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = sp; g.beginPath(); g.arc(cx, cy, 16, 0, 7); g.fill();
  }
  g.restore();
  _moonTex = new THREE.CanvasTexture(c); _moonTex.colorSpace = THREE.SRGBColorSpace; _moonTex.anisotropy = 8;
  return _moonTex;
}
function moonGlowTexture() {
  if (_moonGlowTex) return _moonGlowTex;
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), h = N / 2;
  // plane spans 8 moon diameters (radius = 8 moon radii); stops are placed in moon radii: a tight blue-white rim,
  // then a long blue tail that lifts the whole sky around the moon (REF_022 shots 1 and 3)
  const gr = g.createRadialGradient(h, h, 0, h, h, h), at = (rr) => rr / 8;
  gr.addColorStop(0, "rgba(150,200,250,0.9)"); gr.addColorStop(at(0.98), "rgba(150,200,250,0.9)");
  gr.addColorStop(at(1.04), "rgba(120,180,245,0.7)"); gr.addColorStop(at(1.15), "rgba(100,150,225,0.5)"); gr.addColorStop(at(1.3), "rgba(95,135,205,0.4)");
  gr.addColorStop(at(1.6), "rgba(110,140,175,0.4)"); gr.addColorStop(at(2.2), "rgba(95,120,150,0.17)"); gr.addColorStop(at(3), "rgba(85,105,135,0.06)");
  gr.addColorStop(at(4.5), "rgba(70,85,110,0.0)");  // measured REF_022 shot 1: the lift is gone by ~2.5 moon radii
  gr.addColorStop(1, "rgba(50,70,120,0)");
  g.fillStyle = gr; g.fillRect(0, 0, N, N);
  _moonGlowTex = new THREE.CanvasTexture(c); _moonGlowTex.colorSpace = THREE.SRGBColorSpace;
  return _moonGlowTex;
}
export function moon() {
  const grp = new THREE.Group(); grp.name = "moon";
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.5, 96), new THREE.MeshBasicMaterial({ map: moonTexture(), transparent: true, color: new THREE.Color(0.71, 0.76, 0.85), fog: false, depthWrite: false }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: moonGlowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.55 }));
  halo.position.z = -0.01; grp.add(halo); grp.add(disc);
  disc.renderOrder = -1; halo.renderOrder = -2;
  return grp;
}

// Star field as points on a sphere (crisp at any focal length, unlike a painted sky texture).
export function starField(n = 2400, seed = 5, gain = 1) {
  const r = rng(seed), pos = [], col = [];
  for (let i = 0; i < n; i++) {
    const u = r(), v = 0.04 + r() * 0.96, th = u * Math.PI * 2, el = Math.asin(v);
    pos.push(Math.cos(el) * Math.sin(th), Math.sin(el), Math.cos(el) * Math.cos(th));
    const b = 0.3 + Math.pow(r(), 3) * 1.0;  /* REF_022: plenty of visible stars, a few bright ones */ col.push(b * gain, b * gain, b * 1.05 * gain);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const sc = document.createElement("canvas"); sc.width = sc.height = 32; const sg = sc.getContext("2d"); const rg = sg.createRadialGradient(16, 16, 0, 16, 16, 16); rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.4, "rgba(255,255,255,0.6)"); rg.addColorStop(1, "rgba(255,255,255,0)"); sg.fillStyle = rg; sg.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 4.6, sizeAttenuation: false, vertexColors: true, map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, fog: false }));
  pts.name = "stars"; pts.renderOrder = -3; pts.frustumCulled = false;
  return pts;
}

export function cloud(seed = 1, scale = 1) {
  const r = rng(seed); const g = new THREE.Group(); g.name = "cloud";
  const m = mat("#ffffff", "plastic", { roughness: 0.95, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.35 });
  const n = r.int(5, 8);
  for (let i = 0; i < n; i++) { const s = r.range(0.9, 1.8) * scale; const b = M(new THREE.SphereGeometry(s, 18, 12), m, false, false); b.position.set((i - n / 2) * 1.1 * scale + r.range(-0.3, 0.3), r.range(0, 0.6) * scale + (i > 1 && i < n - 2 ? 0.7 * scale : 0), r.range(-0.5, 0.5) * scale); b.scale.y = 0.8; g.add(b); }
  const base = M(new THREE.CylinderGeometry(n * 0.55 * scale, n * 0.55 * scale, 0.6 * scale, 20), m, false, false); base.scale.z = 0.35; base.position.y = -0.4 * scale; g.add(base);
  return g;
}

export function mountain(seed = 1, scale = 1, color = "#79a86f") {
  // Smooth rolling hill: indexed sphere, low-frequency radial bumps, flattened base, smooth normals (no shards).
  const r = rng(seed);
  let geo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.deleteAttribute("uv"); geo.deleteAttribute("normal"); geo = mergeVertices(geo);
  const pos = geo.attributes.position;
  const f = [r.range(1.5, 2.5), r.range(2.5, 4), r.range(0, 6), r.range(0, 6)];
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    const a = Math.atan2(v.z, v.x);
    const bump = 1 + 0.12 * Math.sin(a * f[0] + f[2]) + 0.06 * Math.sin(a * f[1] + f[3]);
    v.x *= bump; v.z *= bump; v.y *= bump * (0.85 + 0.15 * Math.sin(a * 2 + f[2]));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const m = M(geo, mat(color, "foliage"), false, true);
  m.scale.set(scale * r.range(1.4, 2.0), scale * r.range(0.28, 0.45), scale * r.range(1.0, 1.4));
  return m;
}

export function grassTufts(area = [10, 10], count = 120, seed = 3, color = "#5fb04a") {  // color: sunlit foreground blades read olive (REF_022 shot 39)
  const r = rng(seed);
  const blade = new THREE.ConeGeometry(0.03, 0.22, 3); blade.translate(0, 0.11, 0);
  const inst = new THREE.InstancedMesh(blade, mat(color, "foliage"), count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < count; i++) { e.set(r.range(-0.3, 0.3), r() * 6, r.range(-0.3, 0.3)); q.setFromEuler(e); m4.compose(new THREE.Vector3(r.range(-area[0] / 2, area[0] / 2), 0, r.range(-area[1] / 2, area[1] / 2)), q, new THREE.Vector3(1, r.range(0.6, 1.4), 1)); inst.setMatrixAt(i, m4); }
  inst.castShadow = false; inst.receiveShadow = true;
  return inst;
}

export function steppingStones(n = 4, seed = 2) {
  const r = rng(seed); const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const s = M(new THREE.CylinderGeometry(r.range(0.32, 0.42), r.range(0.34, 0.44), 0.1, 8), mat("#b9b6b0", "rock")); s.position.set(r.range(-0.15, 0.15), 0.04, i * 0.85); s.rotation.y = r() * 3; g.add(s); }
  return g;
}

export function groceryBag() {
  const g = new THREE.Group();
  g.add(at(M(rb(0.38, 0.45, 0.25, 0.02), mat("#c49a6c", "paint", { roughness: 0.9 })), 0, 0.225, 0));
  for (let i = 0; i < 2; i++) { const b = M(new THREE.CapsuleGeometry(0.05, 0.4, 4, 10), mat("#d8a35a", "paint")); b.position.set(-0.08 + i * 0.12, 0.55, 0); b.rotation.z = (i ? -0.2 : 0.15); g.add(b); }
  g.add(at(M(new THREE.IcosahedronGeometry(0.1, 1), mat("#4f9f43", "foliage")), 0.1, 0.5, 0.02));
  return g;
}

export function priceSign(text, opts = {}) {
  // world-space billboard sign (used e.g. for value labels on houses)
  const c = document.createElement("canvas"); c.width = 512; c.height = 200;
  const g = c.getContext("2d");
  g.fillStyle = opts.bg || "#141414"; g.beginPath(); g.roundRect(8, 8, 496, 184, 34); g.fill();
  g.strokeStyle = opts.border || "#6b6f76"; g.lineWidth = 10; g.stroke();
  g.fillStyle = opts.color || "#ffffff"; g.font = "800 112px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 256, 106);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.0), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
  return m;
}

// ---- interior furniture ----
export function sofa(color = "#6d8fbf") {
  const g = new THREE.Group(); const m = mat(color, "fabric");
  g.add(at(M(rb(2.2, 0.45, 0.9, 0.1), m), 0, 0.35, 0));
  g.add(at(M(rb(2.2, 0.7, 0.25, 0.1), m), 0, 0.8, -0.35));
  for (const s of [-1, 1]) g.add(at(M(rb(0.25, 0.6, 0.9, 0.1), m), s * 1.05, 0.55, 0));
  for (const s of [-1, 1]) g.add(at(M(rb(0.95, 0.15, 0.7, 0.07), mat(color, "fabric", { roughness: 0.95 })), s * 0.48, 0.63, 0.05));
  return g;
}
export function table(w = 1.4, d = 0.8, h = 0.75, color = "#a0724a") {
  const g = new THREE.Group(); const m = mat("#ffffff", "wood", { map: woodTex(color) });
  g.add(at(M(rb(w, 0.08, d, 0.02), m), 0, h, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(M(rb(0.08, h, 0.08, 0.02), m), sx * (w / 2 - 0.1), h / 2, sz * (d / 2 - 0.1)));
  return g;
}
export function chair(color = "#a0724a") {
  const g = new THREE.Group(); const m = mat(color, "wood");
  g.add(at(M(rb(0.5, 0.06, 0.5, 0.02), m), 0, 0.48, 0));
  g.add(at(M(rb(0.5, 0.55, 0.06, 0.02), m), 0, 0.78, -0.22));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(M(rb(0.05, 0.48, 0.05, 0.01), m), sx * 0.2, 0.24, sz * 0.2));
  return g;
}
export function floorLamp(on = true) {
  const g = new THREE.Group();
  g.add(at(M(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), mat("#333", "metal")), 0, 0.8, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16), mat("#333", "metal")), 0, 0.02, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.18, 0.3, 0.35, 16, 1, true), on ? emissive("#fff1cf", 1.2, { side: THREE.DoubleSide }) : mat("#f5efe2", "fabric", { side: THREE.DoubleSide })), 0, 1.65, 0));
  if (on) { const l = new THREE.PointLight("#ffd9a0", 5, 7, 1.8); l.position.y = 1.55; g.add(l); }
  return g;
}
export function rug(w = 2.6, d = 1.8, color = "#c8564b") {
  const m = M(rb(w, 0.02, d, 0.01), mat(color, "fabric")); m.position.y = 0.011; return m;
}
export function tv() {
  const g = new THREE.Group();
  g.add(at(M(rb(1.5, 0.5, 0.45, 0.03), mat("#6b4a32", "wood")), 0, 0.25, 0));
  g.add(at(M(rb(1.3, 0.75, 0.06, 0.02), mat("#151515", "plastic", { roughness: 0.2, clearcoat: 1 })), 0, 0.95, 0));
  return g;
}
export function picture(color = "#e7b35a") {
  const g = new THREE.Group();
  g.add(M(rb(0.7, 0.55, 0.04, 0.01), mat("#5a3e2b", "wood")));
  g.add(at(M(new THREE.PlaneGeometry(0.58, 0.43), mat(color, "paint")), 0, 0, 0.025));
  return g;
}
export function plant() {
  const g = new THREE.Group();
  g.add(at(M(new THREE.CylinderGeometry(0.18, 0.13, 0.35, 12), mat("#c76b4a", "paint")), 0, 0.17, 0));
  for (let i = 0; i < 5; i++) { const l = M(new THREE.IcosahedronGeometry(0.18, 0), mat("#4f9f43", "foliage")); l.position.set(Math.cos(i) * 0.12, 0.5 + (i % 2) * 0.15, Math.sin(i) * 0.12); g.add(l); }
  return g;
}


// Wooden crate (worn: darker, dented planks). userData.height = standing height on top.
export function crate(w = 0.7, h = 0.45, d = 0.55, worn = true, label = "") {
  const g = new THREE.Group(); const col = worn ? "#8a6440" : "#b98a55";
  const m = mat("#ffffff", "wood", { map: woodTex(col) });
  g.add(at(M(rb(w, h, d, 0.02), m), 0, h / 2, 0));
  const slat = mat("#ffffff", "wood", { map: woodTex(worn ? "#6e4e30" : "#9c7446") });
  for (const y of [0.25, 0.75]) for (const sz of [-1, 1]) g.add(at(M(rb(w * 1.02, h * 0.12, 0.03, 0.01), slat), 0, h * y, sz * (d / 2 + 0.005)));
  if (label) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 96; const x = c.getContext("2d");
    x.fillStyle = "rgba(0,0,0,0)"; x.fillRect(0, 0, 256, 96); x.font = "bold 64px Segoe UI Black, Arial Black"; x.fillStyle = "rgba(35,22,12,0.85)"; x.textAlign = "center"; x.fillText(label, 128, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, w * 0.6 * 96 / 256), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 }));
    p.position.set(0, h * 0.5, d / 2 + 0.022); g.add(p);
  }
  g.userData.height = h;
  return g;
}

// Serving dish with a wobbly dome pudding.
export function dish(color = "#c9b48a") {
  const g = new THREE.Group();
  g.add(at(M(new THREE.CylinderGeometry(0.2, 0.16, 0.04, 28), mat("#f4f4f2", "plastic")), 0, 0.02, 0));
  const dome = M(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(color, "plastic", { roughness: 0.35 })); dome.scale.y = 0.75; dome.position.y = 0.04; g.add(dome);
  return g;
}

// Raised talent-show stage with a curtain backdrop.
export function stage(w = 6, d = 3.2, h = 0.6, curtain = "#a3202a") {
  const g = new THREE.Group();
  g.add(at(M(rb(w, h, d, 0.04), mat("#ffffff", "wood", { map: woodTex("#7a4f2e") })), 0, h / 2, 0));
  const cm = mat(curtain, "fabric");
  for (let i = 0; i < 14; i++) { const x = -w / 2 + (i + 0.5) * (w / 14); const f = M(new THREE.CylinderGeometry(0.22, 0.22, 4.2, 12), cm); f.position.set(x, h + 2.1, -d / 2 + 0.2); g.add(f); }
  g.add(at(M(rb(w + 0.6, 0.5, 0.4, 0.05), mat("#7a141c", "fabric")), 0, h + 4.3, -d / 2 + 0.2));
  g.userData.height = h;
  return g;
}

// Baby stroller (REF_022 shot 11): grey hood over a black seat, chrome frame, four black wheels, open basket below.
// Front = +Z (the baby faces +Z). Origin on the ground under the seat. userData.seatY = seat top; userData.wheels for roll.
export function stroller(opts = {}) {
  const g = new THREE.Group(); g.name = "stroller";
  const chrome = mat(opts.frame || "#c9ccd2", "metal", { roughness: 0.28, metalness: 0.85 });
  const black = mat("#1d1e22", "rubber", { roughness: 0.7 }), seatM = mat(opts.seat || "#2a2b30", "fabric"), hoodM = mat(opts.hood || "#a3a5ab", "fabric", { roughness: 0.95 });
  const W = opts.width ?? 0.56, seatY = opts.seatY ?? 0.44, wheels = [];
  const tube = (a, b, r = 0.014) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B); const t = M(new THREE.CylinderGeometry(r, r, L, 10), chrome); t.position.copy(A).lerp(B, 0.5); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); g.add(t); return t; };
  for (const sx of [-1, 1]) {
    for (const [z, r] of [[0.3, 0.075], [-0.28, 0.09]]) {
      const wh = new THREE.Group(); wh.position.set(sx * (W / 2 + 0.03), r, z); g.add(wh); wheels.push(wh);
      const tyre = M(new THREE.CylinderGeometry(r, r, 0.045, 24).rotateZ(Math.PI / 2), black); wh.add(tyre);
      const hub = M(new THREE.CylinderGeometry(r * 0.4, r * 0.4, 0.05, 12).rotateZ(Math.PI / 2), chrome); wh.add(hub);
    }
    const x = sx * W / 2;
    tube([x, 0.075, 0.3], [x, seatY, 0.12]);              // front leg
    tube([x, 0.09, -0.28], [x, seatY + 0.05, -0.05]);     // rear leg
    tube([x, seatY + 0.05, -0.05], [x, 1.0, -0.36]);     // push bar rising to the handle
    tube([x, 0.2, 0.24], [x, 0.2, -0.22], 0.01);          // basket rail
  }
  tube([-W / 2, 1.0, -0.36], [W / 2, 1.0, -0.36], 0.022).material = black;  // handle grip
  // seat + backrest + footrest (dark padded fabric)
  g.add(at(M(rb(W - 0.04, 0.07, 0.34, 0.025), seatM), 0, seatY - 0.035, 0.02));
  const back = M(rb(W - 0.04, 0.4, 0.07, 0.03), seatM); back.position.set(0, seatY + 0.18, -0.12); back.rotation.x = -0.22; g.add(back);
  g.add(at(M(rb(W - 0.08, 0.05, 0.12, 0.02), seatM), 0, seatY - 0.17, 0.22));
  // hood: half-shell over the back, opening toward +Z
  // hood: the top-back quarter of a stretched sphere behind the baby's head, open to the front and below. Front view: a grey
  // arch framing the baby against a black lining; side view: a rounded quarter-circle canopy (REF_022 shot 11)
  const hR = W / 2 + 0.01, lining = mat("#16171b", "fabric", { side: THREE.BackSide }), hood = new THREE.Group();
  hood.position.set(0, seatY + 0.04, 0.0); hood.scale.set(...(opts.hoodScale || [1, 2.05, 1.7])); hood.rotation.x = opts.hoodTilt ?? 0; g.add(hood);  // hoodTilt > 0 leans the canopy forward over a big head
  hood.add(M(new THREE.SphereGeometry(hR, 32, 16, Math.PI, Math.PI, 0, Math.PI / 2), hoodM));
  hood.add(M(new THREE.SphereGeometry(hR - 0.012, 32, 16, Math.PI, Math.PI, 0, Math.PI / 2), lining));
  hood.add(M(new THREE.TorusGeometry(hR - 0.005, 0.013, 8, 32, Math.PI), hoodM));  // rolled front rim
  // basket: dark open tray under the seat, a folded white note in it (opts.note)
  g.add(at(M(rb(W - 0.02, 0.03, 0.46, 0.01), mat("#6c6d73", "fabric")), 0, 0.18, 0.01));
  for (const [x, z, w, d] of [[0, 0.23, W - 0.02, 0.02], [0, -0.21, W - 0.02, 0.02], [-(W / 2 - 0.02), 0.01, 0.02, 0.46], [W / 2 - 0.02, 0.01, 0.02, 0.46]]) g.add(at(M(rb(w, 0.12, d, 0.005), mat(opts.basket || "#8e8f95", "fabric")), x, 0.24, z));
  if (opts.note !== false) { const n = M(rb(0.12, 0.006, 0.09, 0.002), mat("#f3f1ea", "paint")); n.position.set(0.06, 0.2, 0.1); n.rotation.set(0.12, 0.5, 0.08); n.name = "note"; g.add(n); }
  hood.traverse((m) => { m.castShadow = false; });  // hood + bar: the baby stays in the key light (REF_022)
  const k = opts.scale ?? 1; g.scale.setScalar(k);
  g.userData = { seatY: seatY * k, wheels, height: 1.0 * k };
  return g;
}

// handheld paper note (a character carries it with hold: "note")
export function note() { const g = new THREE.Group(); g.add(M(rb(0.13, 0.17, 0.006, 0.002), mat("#f6f4ee", "paint"))); return g; }

// Playground slide (REF_022 shot 12): red moulded chute with side walls, a flat run-out ending in a rolled lip, an
// incline of `angle` deg up to a platform on yellow wooden posts with a slatted rail guard. Origin = the lip centre on
// the ground; the chute climbs along -Z. userData.lip / .top give the chute surface points (local).
export function slide(opts = {}) {
  const g = new THREE.Group(); g.name = "slide";
  const red = mat(opts.color || "#b8352b", "plastic", { roughness: opts.rough ?? 0.42 }), wood = mat("#ffffff", "wood", { map: woodTex(opts.wood || "#d9a441"), roughness: 0.7 });
  const W = opts.width ?? 0.62, L = opts.length ?? 3.0, ang = (opts.angle ?? 38) * Math.PI / 180, runL = opts.run ?? 0.7, lipY = opts.lipY ?? 0.3, wallH = opts.wallH ?? 0.17, th = opts.floorT ?? 0.04, wT = opts.wallT ?? 0.05;
  // centreline (z, y) of the chute floor: run-out, a 4-step bend, then the straight incline
  const pts = [[0, lipY], [-runL, lipY]]; let z = -runL, y = lipY;
  const bs = opts.bendStep ?? 0.14, bn = opts.bendN ?? 4;  // REF_022: a long gentle bend reads as a real moulded slide
  for (let k = 1; k <= bn; k++) { const a = ang * k / (bn + 1); z -= bs * Math.cos(a); y += bs * Math.sin(a); pts.push([z, y]); }
  z -= L * Math.cos(ang); y += L * Math.sin(ang); pts.push([z, y]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [z0, y0] = pts[i], [z1, y1] = pts[i + 1], len = Math.hypot(z1 - z0, y1 - y0) + 0.02, seg = new THREE.Group();
    seg.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2); seg.rotation.x = Math.atan2(y1 - y0, z0 - z1); g.add(seg);
    seg.add(at(M(rb(W, th, len, 0.012), red), 0, -th / 2, 0));
    for (const sx of [-1, 1]) seg.add(at(M(rb(wT, wallH, len, wT * 0.45), red), sx * (W / 2 + wT / 2 - 0.015), wallH / 2 - th, 0));
  }
  // rolled lip at the bottom end, curling down
  const lr = opts.lipR ?? 0.045, LW = W + 2 * wT - 0.03;
  const lip = M(new THREE.CylinderGeometry(lr, lr, LW, 16).rotateZ(Math.PI / 2), red); lip.position.set(0, lipY - lr * 0.9, 0.02); g.add(lip);
  g.add(at(M(rb(LW, lr * 2.2, 0.05, 0.02), red), 0, lipY - lr * 1.55, 0.03));
  // run-out support leg
  g.add(at(M(rb(0.1, lipY, 0.1, 0.02), red), 0, lipY / 2, -runL * 0.55));
  // platform: deck on four yellow posts, slatted guard rails on the sides
  const [zt, yt] = pts[pts.length - 1], postH = yt + 1.0, px = W / 2 + wT + 0.07;
  for (const sx of [-1, 1]) for (const dz of [0, -0.85]) g.add(at(M(rb(0.1, postH, 0.1, 0.02), wood), sx * px, postH / 2, zt + dz - 0.05));
  g.add(at(M(rb(W + 0.34, 0.06, 0.95, 0.015), wood), 0, yt - 0.03, zt - 0.45));
  for (const sx of [-1, 1]) {
    for (const ry of [0.45, 0.9]) g.add(at(M(rb(0.06, 0.06, 0.95, 0.015), wood), sx * px, yt + ry, zt - 0.45));
    for (let k = 0; k < 5; k++) g.add(at(M(rb(0.035, 0.45, 0.035, 0.01), wood), sx * px, yt + 0.67, zt - 0.1 - k * 0.17));
  }
  g.userData = { lip: [0, lipY, 0], top: [0, yt, zt], angle: ang, run: runL };
  return g;
}

// Low timber-edged bed of wood-chip mulch, w x d metres, centred on the origin.
export function mulchBed(w = 8, d = 8) {
  const g = new THREE.Group(); g.name = "mulch";
  const t = mulchTex(); const tt = t.clone(); tt.needsUpdate = true; tt.repeat.set(w / 1.6, d / 1.6);
  const bed = M(new THREE.PlaneGeometry(w, d), mat("#ffffff", "rock", { map: tt, roughness: 0.95 }), false, true); bed.rotation.x = -Math.PI / 2; bed.position.y = 0.012; g.add(bed);
  const edge = mat("#ffffff", "wood", { map: woodTex("#8a6a4a"), roughness: 0.8 });
  for (const [ex, ez, ew, ed] of [[0, d / 2, w, 0.12], [0, -d / 2, w, 0.12], [w / 2, 0, 0.12, d], [-w / 2, 0, 0.12, d]]) g.add(at(M(rb(ew, 0.14, ed, 0.02), edge), ex, 0.07, ez));
  return g;
}

// Park bench (iron legs, wooden slats), front = +Z.
export function bench() {
  const g = new THREE.Group(); g.name = "bench";
  const iron = mat("#2a2d33", "metal", { roughness: 0.5, metalness: 0.3 }), slat = mat("#ffffff", "wood", { map: woodTex("#7a5236") });
  for (const sx of [-1, 1]) { g.add(at(M(rb(0.06, 0.45, 0.45, 0.01), iron), sx * 0.7, 0.225, 0)); g.add(at(M(rb(0.06, 0.45, 0.06, 0.01), iron), sx * 0.7, 0.67, -0.2)); }
  for (let k = 0; k < 3; k++) g.add(at(M(rb(1.6, 0.04, 0.12, 0.01), slat), 0, 0.46, 0.15 - k * 0.15));
  for (let k = 0; k < 2; k++) g.add(at(M(rb(1.6, 0.1, 0.03, 0.01), slat), 0, 0.62 + k * 0.16, -0.22));
  return g;
}

// Park bin: dark green slatted cylinder with a rim.
export function bin() {
  const g = new THREE.Group(); g.name = "bin";
  const m = mat("#2c3a32", "metal", { roughness: 0.55, metalness: 0.2 });
  g.add(at(M(new THREE.CylinderGeometry(0.25, 0.23, 0.8, 16), m), 0, 0.4, 0));
  g.add(at(M(new THREE.TorusGeometry(0.25, 0.025, 8, 24).rotateX(Math.PI / 2), m), 0, 0.8, 0));
  return g;
}

// Bed pillow: a soft white rounded slab (carried, then laid on the slide).
export function pillow(opts = {}) {
  const g = new THREE.Group(); g.name = "pillow";
  const w = opts.w ?? 0.52, h = opts.h ?? 0.14, d = opts.d ?? 0.34;
  let geo = rb(w, h, d, 0.065, 5);
  if (opts.puffy) {  // REF_022 shot 32: a soft pillow, fat in the middle, thin pinched corners, sides bowed in
    geo = new THREE.BoxGeometry(w, h, d, 28, 6, 22); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (w / 2), v = p.getZ(i) / (d / 2), t = p.getY(i) / (h / 2);
      const fat = Math.pow(Math.max(0, 1 - u * u), 0.55) * Math.pow(Math.max(0, 1 - v * v), 0.55), pin = 1 - 0.07 * (1 - Math.abs(v)) * Math.abs(u) - 0.07 * (1 - Math.abs(u)) * Math.abs(v);
      p.setXYZ(i, p.getX(i) * (1 - 0.06 * (1 - Math.abs(v))), t * (h / 2) * (0.12 + 0.88 * fat), p.getZ(i) * (1 - 0.06 * (1 - Math.abs(u))) * pin / pin); }
    geo.computeVertexNormals();
  }
  const p = M(geo, mat(opts.color || "#f3f1ec", "fabric", { roughness: 0.9 }));
  p.scale.set(1, 1, 1); g.add(p); return g;
}

// ---------------- REF_022 shots 13-17: backyard dog, doghouse, padlock ----------------

// Face decal for the blocky dog: drowsy half-lidded eyes, brows, flat mouth line (drawn on the head's front face).
function dogFaceTex(o = {}) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  g.fillStyle = o.fur || "#d39a4a"; g.fillRect(0, 0, 256, 256);
  const lid = o.lid ?? 0.5;
  for (const sx of [-1, 1]) {
    const x = 128 + sx * 56, y = 92;
    g.fillStyle = "#1c120c"; g.beginPath(); g.ellipse(x, y, 17, 19, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 5, y - 6, 4, 0, 7); g.fill();
    // heavy upper lid in fur colour with a dark lash line
    g.fillStyle = o.lidColor || "#c78c3e"; g.fillRect(x - 22, y - 24, 44, 24 + 38 * (lid - 0.5));
    g.strokeStyle = "#3b2414"; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 19, y + 38 * (lid - 0.5)); g.lineTo(x + 19, y + 38 * (lid - 0.5)); g.stroke();
    // brow: short dark stroke tilted down at the outer end
    g.lineWidth = 6; g.beginPath(); g.moveTo(x - 16 * sx, y - 34); g.lineTo(x + 14 * sx, y - 28); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Blocky golden dog (Roblox-style): rounded boxes for body, head, snout, legs; flop ears, stub tail, red collar
// with a gold tag. Faces +Z. userData.pose(phase, amp) drives a trot; userData.parts names head/legs for keyed acting.
export function dog(opts = {}) {
  const g = new THREE.Group(); g.name = "dog"; const s = opts.scale ?? 1;
  const fur = mat(opts.color || "#d49a48", "plastic", { roughness: opts.wet ? 0.2 : 0.55, clearcoat: opts.wet ? 0.8 : 0 })  /* opts.wet: plastered fur, darker and glossy */, dark = mat(opts.earColor || "#a86c2a", "plastic", { roughness: 0.6 });
  const light = mat(opts.muzzle || "#ecd3a6", "plastic", { roughness: 0.6 });
  const bodyW = 0.4 * s, bodyH = 0.34 * s, bodyL = 0.56 * s, legH = 0.26 * s, legW = 0.12 * s;
  const root = new THREE.Group(); root.name = "dog_root"; g.add(root);
  const body = M(rb(bodyW, bodyH, bodyL, 0.07 * s), fur); body.position.y = legH + bodyH / 2; root.add(body);
  // legs on hip pivots (front at +z)
  const legs = {};
  for (const [n, x, z] of [["FL", 1, 1], ["FR", -1, 1], ["BL", 1, -1], ["BR", -1, -1]]) {
    const p = new THREE.Group(); p.name = `dog_leg${n}`; p.position.set(x * (bodyW / 2 - legW / 2 - 0.01 * s), legH + 0.02 * s, z * (bodyL / 2 - legW / 2 - 0.02 * s)); root.add(p);
    const l = M(rb(legW, legH + 0.02 * s, legW, 0.035 * s), fur); l.position.y = -(legH + 0.02 * s) / 2; p.add(l);
    const f = M(rb(legW * 1.08, 0.05 * s, legW * 1.3, 0.02 * s), opts.paw === n ? mat(opts.pawColor || "#f4efe6", "plastic", { roughness: 0.6 }) : fur); f.position.set(0, -legH + 0.005 * s, legW * 0.15); p.add(f);  // opts.paw: one white paw ("FL")
    if (opts.paw === n) { const sock = M(rb(legW * 1.02, legH * 0.45, legW * 1.02, 0.03 * s), mat(opts.pawColor || "#f4efe6", "plastic", { roughness: 0.6 })); sock.position.y = -legH * 0.75; p.add(sock); }
    legs[n] = p;
  }
  // tail: short stub pointing up and back
  const tail = M(rb(0.06 * s, 0.16 * s, 0.06 * s, 0.025 * s), fur); tail.position.set(0, legH + bodyH + 0.03 * s, -bodyL / 2 + 0.02 * s); tail.rotation.x = -0.5; tail.name = "dog_tail"; root.add(tail);
  // head on a neck pivot at the front-top of the body
  const neck = new THREE.Group(); neck.name = "dog_neck"; neck.position.set(0, legH + bodyH * 0.85, bodyL / 2 - 0.06 * s); root.add(neck);
  const hs = 0.36 * s;
  const faceMat = mat("#ffffff", "plastic", { map: dogFaceTex(opts), roughness: 0.55 });
  const head = M(rb(hs, hs, hs * 0.92, 0.07 * s), [fur, fur, fur, fur, faceMat, fur]); head.position.set(0, hs * 0.32, hs * 0.38); head.name = "dog_head"; neck.add(head);
  const snout = M(rb(hs * 0.42, hs * 0.28, hs * 0.2, 0.03 * s), light); snout.position.set(0, -hs * 0.2, hs * 0.5); head.add(snout);
  const nose = M(rb(hs * 0.16, hs * 0.1, hs * 0.06, 0.02 * s), mat("#1b1411", "plastic", { roughness: 0.3 })); nose.position.set(0, -hs * 0.1, hs * 0.6); head.add(nose);
  for (const sx of [-1, 1]) { const ear = M(rb(0.05 * s, hs * 0.38, hs * 0.26, 0.02 * s), dark); ear.position.set(sx * (hs / 2 + 0.01 * s), hs * 0.22, -hs * 0.05); ear.rotation.z = sx * 0.35; head.add(ear); }
  // collar + tag
  const collar = M(new THREE.TorusGeometry(hs * 0.55, 0.026 * s, 10, 28), mat(opts.collar || "#b8262c", "plastic", { roughness: 0.45 })); collar.rotation.x = Math.PI / 2 - 0.5; collar.position.set(0, 0.02 * s, 0.02 * s); collar.scale.set(1.05, 1.15, 1); neck.add(collar);
  const tag = M(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.01 * s, 18).rotateX(Math.PI / 2), mat("#e1b23a", "metal", { roughness: 0.3, metalness: 0.8 })); tag.position.set(0, -hs * 0.36, hs * 0.38); neck.add(tag);
  g.userData = {
    height: legH + bodyH + hs, legs, neck, head, tail,
    // trot: diagonal pairs swing together, the body bobs twice per cycle
    pose(phase, amp) {
      const a = Math.sin(phase) * 0.55 * amp;
      legs.FL.rotation.x = a; legs.BR.rotation.x = a; legs.FR.rotation.x = -a; legs.BL.rotation.x = -a;
      root.position.y = Math.abs(Math.sin(phase)) * 0.025 * s * amp; tail.rotation.z = Math.sin(phase * 2) * 0.3 * amp;
    },
  };
  return g;
}

// Red plank doghouse with white trim, dark shingle gable roof and a hinged plank door (child "dh_door", hinge on the
// left jamb, opens inward with +ry) carrying a hasp plate. Faces +Z. userData.lockAt = hasp position on the door.
export function doghouse(opts = {}) {
  const g = new THREE.Group(); g.name = "doghouse";
  const W = opts.width ?? 1.3, D = opts.depth ?? 1.4, H = opts.height ?? 0.95, pitch = opts.pitch ?? 0.9, over = 0.14;
  const red = mat("#ffffff", "wood", { map: plankTex(opts.color || "#c23a2c"), roughness: 0.7 }), trim = mat("#ece6dc", "paint", { roughness: 0.7 });
  const dw = opts.doorW ?? 0.5, dh = opts.doorH ?? 0.72, dx = opts.doorX ?? 0.08;
  // walls (front wall built around the door opening)
  g.add(at(M(rb(W, H, 0.06, 0.01), red), 0, H / 2, -D / 2 + 0.03));
  for (const sx of [-1, 1]) g.add(at(M(rb(0.06, H, D, 0.01), red), sx * (W / 2 - 0.03), H / 2, 0));
  const lw = W / 2 + dx - dw / 2, rw = W / 2 - dx - dw / 2;
  g.add(at(M(rb(lw, H, 0.07, 0.01), red), -W / 2 + lw / 2, H / 2, D / 2 - 0.035));
  g.add(at(M(rb(rw, H, 0.07, 0.01), red), W / 2 - rw / 2, H / 2, D / 2 - 0.035));
  g.add(at(M(rb(dw, H - dh, 0.07, 0.01), red), dx, dh + (H - dh) / 2, D / 2 - 0.035));
  const dark = M(new THREE.PlaneGeometry(dw, dh), mat("#0a0706", "paint", { roughness: 1 })); dark.position.set(dx, dh / 2, -D / 2 + 0.07); g.add(dark);
  // door frame
  for (const sx of [-1, 1]) g.add(at(M(rb(0.07, dh + 0.06, 0.09, 0.012), trim), dx + sx * (dw / 2 + 0.03), (dh + 0.06) / 2, D / 2 - 0.02));
  g.add(at(M(rb(dw + 2 * (opts.lintelOver ?? 0.1), 0.07, 0.09, 0.012), trim), dx, dh + 0.04, D / 2 - 0.02));  // lintelOver: overhang past the opening each side
  // corner boards + base
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(M(rb(0.07, H, 0.07, 0.012), trim), sx * (W / 2 - 0.02), H / 2, sz * (D / 2 - 0.02)));
  // gable triangles front/back
  const rise = Math.tan(pitch) * (W / 2), tri = new THREE.Shape(); tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(0, rise); tri.closePath();
  const gab = new THREE.ExtrudeGeometry(tri, { depth: D - 0.02, bevelEnabled: false }); gab.translate(0, 0, -(D - 0.02) / 2); g.add(at(M(gab, red), 0, H, 0));
  // roof slabs (shingles) and white bargeboards
  const half = W / 2 + over, roofMat = mat("#ffffff", "paint", { map: shingleTex(opts.roof || "#3a2d2a"), roughness: 0.85 });
  for (const sg of [-1, 1]) {
    const sl = M(rb(half / Math.cos(pitch), 0.07, D + over * 2, 0.015), roofMat); sl.position.set(sg * (half / 2 - 0.01), H + rise / 2 + 0.03, 0); sl.rotation.z = -sg * pitch; g.add(sl);
    const b = M(rb(half / Math.cos(pitch) + 0.04, 0.1, 0.05, 0.01), trim); b.position.set(sg * (half / 2), H + rise / 2 - 0.02, D / 2 + over + 0.01); b.rotation.z = -sg * pitch; g.add(b);
  }
  // door: vertical planks on a hinge group at the left jamb; hasp plate across the door (plateX: 0 = hinge, 1 = free edge;
  // REF_022 hangs the padlock dead centre on the door, so 0.5 is the default)
  const px = dw * (opts.plateX ?? 0.5)
  const hinge = new THREE.Group(); hinge.name = "dh_door"; hinge.position.set(dx - dw / 2, 0, D / 2 - 0.05); g.add(hinge);
  const planks = mat("#ffffff", "wood", { map: plankTex(opts.doorColor || "#b23a2a", true), roughness: 0.7 });
  const door = M(rb(dw - 0.01, dh - 0.01, 0.04, 0.008), planks); door.position.set(dw / 2, dh / 2, 0); hinge.add(door);
  const [pw, ph] = opts.plate || [0.13, 0.13];  // hasp plate size (REF_022 close-up: a wide 0.18 x 0.12 plate)
  const plate = M(rb(pw, ph, 0.012, 0.01), mat("#b9bcc2", "metal", { roughness: 0.35, metalness: 0.8 })); plate.position.set(px, dh * (opts.plateY ?? 0.84), 0.027); hinge.add(plate);
  const loop = M(new THREE.TorusGeometry(0.025, 0.007, 8, 16), mat("#b9bcc2", "metal", { roughness: 0.3, metalness: 0.85 })); loop.position.set(px, dh * (opts.plateY ?? 0.84) - 0.02, 0.04); hinge.add(loop);
  g.userData = { height: H + rise, lockAt: [dx - dw / 2 + px, dh * (opts.plateY ?? 0.84) - 0.03, D / 2 + 0.0], door: hinge, front: D / 2 };
  return g;
}

// Plank texture: horizontal boards (or vertical with v) with dark seams and faint grain.
function plankTex(base, v = false) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  const col = new THREE.Color(base); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  const n = 6, step = 256 / n;
  for (let i = 0; i < n; i++) {
    const k = 0.9 + ((i * 37) % 7) / 40; g.fillStyle = `#${col.clone().multiplyScalar(k).getHexString()}`;
    v ? g.fillRect(i * step, 0, step, 256) : g.fillRect(0, i * step, 256, step);
    g.fillStyle = "rgba(40,10,5,0.55)"; v ? g.fillRect(i * step, 0, 3, 256) : g.fillRect(0, i * step, 256, 3);
  }
  g.globalAlpha = 0.08; g.fillStyle = "#000"; for (let i = 0; i < 300; i++) { const x = (i * 97) % 256, y = (i * 53) % 256; v ? g.fillRect(x, y, 1, 14) : g.fillRect(x, y, 14, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// A dog's muzzle on its own (REF_022 shot 15: the snout pokes out under the door below the padlock). Faces +Z.
export function dogMuzzle(w = 0.14, h = 0.1, d = 0.12, color = "#d49a48") {
  const g = new THREE.Group(); g.name = "dogMuzzle";
  g.add(at(M(rb(w, h, d, Math.min(w, h) * 0.22), mat(color, "plastic", { roughness: 0.55 })), 0, h / 2, 0));
  g.add(at(M(rb(w * 0.4, h * 0.3, d * 0.2, 0.01), mat("#1b1411", "plastic", { roughness: 0.3 })), 0, h * 0.8, d / 2));
  return g;
}

// Dust / smoke puff: a cluster of soft camera-facing sprites (radial alpha, no hard silhouette) -- REF_022 shot 19,
// the huff of dust rolling round the houses. Origin at the base; key its size with world.anim "s" to billow it in.
let _softTex = null;
function softTex() {
  if (_softTex) return _softTex;
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.45, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); _softTex = new THREE.CanvasTexture(c); _softTex.colorSpace = THREE.SRGBColorSpace; return _softTex;
}
export function dustPuff(seed = 1, scale = 1, color = "#9a8f8c", opacity = 0.5, fog = true) {  // fog false: storm clouds far off in the sky keep their own colour
  const r = rng(seed), g = new THREE.Group(); g.name = "dustPuff";
  const m = new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, opacity, depthWrite: false, fog });
  const n = r.int(10, 16);
  for (let i = 0; i < n; i++) { const s = r.range(0.9, 1.7) * scale; const b = new THREE.Sprite(m); b.scale.set(s, s, 1); b.position.set(r.range(-1, 1) * scale, s * 0.35 + r.range(0, 0.7) * scale, r.range(-0.4, 0.4) * scale); g.add(b); }
  return g;
}

// Rain: a field of falling streaks in a box that travels with the camera (REF_022 shots 20-21 storm).
// opts {count, area:[w,h,d], speed m/s, length m, wind (x drift per metre fallen), color, opacity}. Call step(t, camera).
export function rain(o = {}) {
  const n = o.count ?? 6000, [W, H, D] = o.area ?? [30, 18, 45], len = o.length ?? 0.6, wind = o.wind ?? 0.12, speed = o.speed ?? 14, r = rng(o.seed ?? 7);
  const seeds = Array.from({ length: n }, () => [r.range(-W / 2, W / 2), r.range(0, H), r.range(1, D)]);
  const pos = new Float32Array(n * 6), geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineBasicMaterial({ color: o.color || "#c8d2e6", transparent: true, opacity: o.opacity ?? 0.35, depthWrite: false, fog: true });
  const obj = new THREE.LineSegments(geo, m); obj.frustumCulled = false; obj.name = "rain";
  const f = new THREE.Vector3();
  const step = (t, cam) => {
    cam.getWorldDirection(f); f.y = 0; f.normalize(); const rx = -f.z, rz = f.x, c = cam.position;
    for (let i = 0; i < n; i++) {
      const [sx, sy, sz] = seeds[i], y = ((sy - t * speed) % H + H) % H, x = sx + wind * (H - y);
      const px = c.x + rx * x + f.x * sz, pz = c.z + rz * x + f.z * sz, py = c.y - H * 0.45 + y, k = i * 6;
      pos[k] = px; pos[k + 1] = py; pos[k + 2] = pz; pos[k + 3] = px - wind * len * rx; pos[k + 4] = py + len; pos[k + 5] = pz - wind * len * rz;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return { obj, step };
}

// Rainbow party stripes along a canvas height (party hat, party horn).
const RAINBOW = ["#e8413c", "#f59a2c", "#f3d23a", "#4cb648", "#3a8fd8", "#8a4cc8"];
const _rbTex = {};
function rainbowTex(n = 12) {
  if (_rbTex[n]) return _rbTex[n];
  const cv = document.createElement("canvas"); cv.width = 16; cv.height = 256; const c = cv.getContext("2d");
  for (let i = 0; i < n; i++) { c.fillStyle = RAINBOW[i % RAINBOW.length]; c.fillRect(0, (i / n) * 256, 16, 256 / n + 1); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (_rbTex[n] = t);
}

// Party hat: a rainbow-striped cone with a spiky pom-pom on the tip (REF_022 shot 24 Dad). Base at the origin.
export function partyHat(o = {}) {
  const h = o.height ?? 0.42, r = o.radius ?? 0.14, g = new THREE.Group(); g.name = "partyHat";
  const cone = M(new THREE.ConeGeometry(r, h, 28, 1, true), mat("#ffffff", "plastic", { map: rainbowTex(o.stripes ?? 9), roughness: 0.55, side: THREE.DoubleSide }));
  cone.position.y = h / 2; g.add(cone);
  const pm = mat(o.pom || "#c8327c", "fabric", { roughness: 0.9 });
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996, y = 1 - (i / 17) * 2, rr = Math.sqrt(1 - y * y), dir = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    const sp = M(new THREE.ConeGeometry(0.012, 0.07, 5), pm); sp.position.set(0, h + 0.01, 0).addScaledVector(dir, 0.03);
    sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(sp);
  }
  g.add(at(M(new THREE.SphereGeometry(0.03, 12, 8), pm), 0, h + 0.01, 0));
  return g;
}

// Party horn (blowout): a mouthpiece and a rainbow tube running along +Z for `length` m, ending in a pink rim.
export function partyHorn(o = {}) {
  const L = o.length ?? 0.25, r = o.radius ?? 0.04, g = new THREE.Group(); g.name = "partyHorn";
  const tube = M(new THREE.CylinderGeometry(r, r * 1.15, L, 20, 1, true), mat("#ffffff", "plastic", { map: rainbowTex(Math.max(4, Math.round(L * 30))), roughness: 0.5, side: THREE.DoubleSide }));
  tube.rotation.x = Math.PI / 2; tube.position.z = L / 2; g.add(tube);
  const rim = M(new THREE.TorusGeometry(r * 1.15, r * 0.28, 10, 24), mat(o.rim || "#e8327a", "plastic", { roughness: 0.4 })); rim.position.z = L; g.add(rim);
  g.add(at(M(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.05, 12).rotateX(Math.PI / 2), mat("#e8327a", "plastic")), 0, 0, -0.02));
  return g;
}

// Close-up window in a wall (REF_022 shot 24): a cream wall with an opening, a thick rounded frame, a cross mullion,
// pink curtains tied back, and a warm lit room behind. Window centre at the origin, wall face at z = 0.
// opts {w, h, wallW, wallH, frame, wall, frameColor, curtain, glow, glowI, belt, mullionY, curtainW, roomDepth}
export function bigWindow(o = {}) {
  const g = new THREE.Group(); g.name = "bigWindow";
  const w = o.w ?? 1.2, h = o.h ?? 1.5, ft = o.frame ?? 0.12, WW = o.wallW ?? 6, WH = o.wallH ?? 7, iw = w - 2 * ft, ih = h - 2 * ft;
  const wallM = mat(o.wall || "#e6d2b8", "paint", { roughness: 0.9 });
  const side = (WW - iw) / 2, top = WH / 2 - ih / 2;
  g.add(at(M(new THREE.BoxGeometry(side, WH, 0.2), wallM), -(iw / 2 + side / 2), 0, -0.1), at(M(new THREE.BoxGeometry(side, WH, 0.2), wallM), iw / 2 + side / 2, 0, -0.1));
  g.add(at(M(new THREE.BoxGeometry(iw, top, 0.2), wallM), 0, ih / 2 + top / 2, -0.1), at(M(new THREE.BoxGeometry(iw, top, 0.2), wallM), 0, -(ih / 2 + top / 2), -0.1));
  if (o.belt !== false) { const b = o.belt || {}; g.add(at(M(rb(WW, b.h ?? 0.14, 0.12, 0.03), mat(b.color || "#d9c6b6", "paint")), 0, b.y ?? -1.95, 0.06)); }
  const fm = mat(o.frameColor || "#d4c4c0", "paint", { roughness: 0.6 });
  const fr = new THREE.Shape(); fr.moveTo(-w / 2, -h / 2); fr.lineTo(w / 2, -h / 2); fr.lineTo(w / 2, h / 2); fr.lineTo(-w / 2, h / 2);
  const hole = new THREE.Path(); hole.moveTo(-iw / 2, -ih / 2); hole.lineTo(-iw / 2, ih / 2); hole.lineTo(iw / 2, ih / 2); hole.lineTo(iw / 2, -ih / 2); fr.holes.push(hole);
  g.add(M(new THREE.ExtrudeGeometry(fr, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 4 }), fm));
  const mw = o.mullion ?? 0.045, my = o.mullionY ?? 0.0;
  g.add(at(M(rb(mw, ih, 0.06, 0.012), fm), 0, 0, 0.0), at(M(rb(iw, mw, 0.06, 0.012), fm), 0, my, 0.0));
  // the room behind: warm walls lit from inside
  const rd = o.roomDepth ?? 2.4, gc = o.glow || "#f2cf98", room = mat(gc, "paint", { roughness: 0.9, emissive: new THREE.Color(gc), emissiveIntensity: o.glowI ?? 0.55 });
  const rz = rd - 0.25;   // room shell stops behind the wall (a shell reaching z = 0 pokes through the wall face)
  g.add(at(M(new THREE.BoxGeometry(WW, WH, 0.1), room), 0, 0, -rd), at(M(new THREE.BoxGeometry(0.1, WH, rz), room), -iw / 2 - 0.6, 0, -0.25 - rz / 2), at(M(new THREE.BoxGeometry(0.1, WH, rz), room), iw / 2 + 0.6, 0, -0.25 - rz / 2));
  g.add(at(M(new THREE.BoxGeometry(WW, 0.1, rz), room), 0, ih / 2 + (o.ceil ?? 0.35), -0.25 - rz / 2));  // o.ceil: room ceiling above the opening top (a tall party hat needs headroom)
  // curtains: soft folds hanging just inside the opening, pinched toward the sides at a tie
  const cm = mat(o.curtain || "#e7a3a8", "fabric", { roughness: 0.95, side: THREE.DoubleSide });
  for (const sg of [-1, 1]) {
    const cw = iw * (o.curtainW ?? 0.3), geo = new THREE.PlaneGeometry(cw, ih + 0.1, 12, 16), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), v = (y + ih / 2) / ih, pinch = 1 - 0.55 * Math.exp(-Math.pow((v - 0.35) / 0.12, 2));
      p.setX(i, (x + cw / 2) * pinch - cw / 2); p.setZ(i, Math.sin((x / cw) * Math.PI * 5) * 0.025 * pinch);
    }
    geo.computeVertexNormals(); const c = M(geo, cm); c.scale.x = -sg; c.position.set(sg * (iw / 2 - cw / 2), 0.05, -0.12); g.add(c);
  }
  // optional sheer: a glowing translucent panel across the whole opening behind the curtains. REF_022 shot 35: the
  // dancers behind it read as soft plum shadows, never crisp black figures.
  if (o.sheer) {
    const sh = o.sheer, sc = new THREE.Color(sh.color || "#f2b07a");
    const sm = new THREE.MeshStandardMaterial({ color: sc, emissive: sc, emissiveIntensity: sh.glow ?? 0.6, roughness: 1, transparent: true, opacity: sh.opacity ?? 0.6, depthWrite: false, side: THREE.DoubleSide });
    const p = M(new THREE.PlaneGeometry(iw, ih + 0.1), sm, false); p.position.set(0, 0.05, sh.z ?? -0.17); p.renderOrder = 2; g.add(p);
  }
  return g;
}

// ---------------- REF_022 shots 25-29: the Valentine's camp-out in the street ----------------

// Puffy 3D heart: an extruded heart outline with a deep round bevel, point down, centred at the origin, facing +Z.
// size = full width in metres. Geometry is cached per (size, depth).
const _heartGeo = {};
export function heartGeometry(size = 0.3, depth = 0.4) {
  const key = `${size}_${depth}`; if (_heartGeo[key]) return _heartGeo[key];
  const s = new THREE.Shape(), k = 1 / 2.2;  // outline drawn 2.2 units wide, then scaled to 1
  s.moveTo(0, -1.0 * k);
  s.bezierCurveTo(-0.35 * k, -0.62 * k, -1.1 * k, -0.25 * k, -1.1 * k, 0.28 * k);
  s.bezierCurveTo(-1.1 * k, 0.78 * k, -0.55 * k, 1.0 * k, -0.25 * k, 0.92 * k);
  s.bezierCurveTo(-0.08 * k, 0.86 * k, 0, 0.7 * k, 0, 0.62 * k);
  s.bezierCurveTo(0, 0.7 * k, 0.08 * k, 0.86 * k, 0.25 * k, 0.92 * k);
  s.bezierCurveTo(0.55 * k, 1.0 * k, 1.1 * k, 0.78 * k, 1.1 * k, 0.28 * k);
  s.bezierCurveTo(1.1 * k, -0.25 * k, 0.35 * k, -0.62 * k, 0, -1.0 * k);
  const bev = 0.16 * depth;
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, 0.4 * depth - 2 * bev), bevelEnabled: true, bevelThickness: 0.3 * depth, bevelSize: 0.09, bevelSegments: 6, curveSegments: 18 });
  g.center(); g.scale(size, size, size); g.computeVertexNormals();
  return (_heartGeo[key] = g);
}
export function heart(size = 0.3, color = "#d8283a", depth = 0.4) {
  const h = M(heartGeometry(size, depth), mat(color, "plastic", { roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 }));
  h.name = "heart"; return h;
}

// Heart garland: hearts strung along a sagging line from (-len/2, 0) to (len/2, 0) in the XY plane, alternating
// colours, each hanging a little under the string. Faces +Z. REF_022: red and pink hearts under every eave.
export function heartGarland(len = 5, o = {}) {
  const g = new THREE.Group(); g.name = "heartGarland";
  const n = o.n ?? Math.max(3, Math.round(len / (o.spacing ?? 0.42))), sag = o.sag ?? 0.35, size = o.size ?? 0.36, cols = o.colors || ["#d42a3c", "#f08aa8"];
  const mats = cols.map((c) => mat(c, "plastic", { roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 }));
  const geo = heartGeometry(size, o.depth ?? 0.45);
  const y = (x) => -sag * (1 - Math.pow((2 * x) / len, 2));
  const pts = []; for (let i = 0; i <= 24; i++) { const x = -len / 2 + (len * i) / 24; pts.push(new THREE.Vector3(x, y(x), 0)); }
  g.add(M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.012, 4), mat("#c8b8b0", "plastic"), false));
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (len * (i + 0.5)) / n, h = M(geo, mats[i % mats.length]);
    h.position.set(x, y(x) - size * 0.42, 0.02); h.rotation.z = (i % 2 ? 1 : -1) * 0.12; g.add(h);
  }
  return g;
}

// Heart balloon on a string: the heart floats `lift` m above the tie point (the origin). Faces +Z.
export function heartBalloon(color = "#d8283a", size = 0.7, lift = 1.2, lean = 0) {
  const g = new THREE.Group(); g.name = "heartBalloon";
  const top = new THREE.Vector3(lean, lift, 0);
  const h = M(heartGeometry(size, 0.55), mat(color, "plastic", { roughness: 0.25, clearcoat: 1.0, clearcoatRoughness: 0.15 }));
  h.position.copy(top).add(new THREE.Vector3(0, size * 0.42, 0)); h.rotation.z = -lean * 0.25; g.add(h);
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.35, lift * 0.5, 0.02), top];
  g.add(M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.008, 4), mat("#e8e2dc", "plastic"), false));
  return g;
}

// A-frame camping tent (REF_022 shot 25): tan canvas over a ridge, crossed dark poles poking out at each end, the
// front flaps tied back into a dark triangular doorway. Front (door) faces +Z, base centred at the origin.
export function aTent(o = {}) {
  const g = new THREE.Group(); g.name = "aTent";
  const w = o.w ?? 1.8, h = o.h ?? 1.9, d = o.d ?? 2.0, cm = mat(o.color || "#d9a75a", "fabric", { roughness: 0.92, side: THREE.DoubleSide });
  const slope = Math.hypot(w / 2, h), ang = Math.atan2(w / 2, h);
  for (const sg of [-1, 1]) { const p = M(new THREE.BoxGeometry(0.03, slope, d), cm); p.position.set(sg * w / 4, h / 2, 0); p.rotation.z = sg * ang; g.add(p); }
  // back wall and the front gable with a doorway cut (the flaps fold aside)
  const tri = (hole) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    if (hole) { const p = new THREE.Path(); p.moveTo(-w * 0.3, 0.02); p.lineTo(0, h * 0.78); p.lineTo(w * 0.3, 0.02); p.closePath(); s.holes.push(p); } return new THREE.ShapeGeometry(s); };
  g.add(at(M(tri(false), cm), 0, 0, -d / 2));
  g.add(at(M(tri(true), cm), 0, 0, d / 2));
  g.add(at(M(tri(false), mat("#2a1c14", "fabric", { roughness: 1, side: THREE.DoubleSide })), 0, 0, d / 2 - 0.5));  // dark interior
  g.children[g.children.length - 1].scale.set(0.98, 0.98, 1);
  // flaps folded back beside the doorway: lighter inner canvas
  const fm = mat(o.flap || "#e6bb72", "fabric", { roughness: 0.92, side: THREE.DoubleSide });
  if (o.flaps) for (const sg of [-1, 1]) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(sg * w * 0.24, 0); s.lineTo(0, h * 0.74); s.closePath();
    const f = M(new THREE.ShapeGeometry(s), fm); f.position.set(sg * w * 0.28, 0.02, d / 2 + 0.02); f.rotation.y = sg * 0.5; g.add(f); }
  // crossed poles at both ends + ridge pole
  const pm = mat(o.pole || "#4a3426", "wood", { roughness: 0.7 });
  for (const z of [-d / 2 - 0.02, d / 2 + 0.02]) for (const sg of [-1, 1]) {
    const L = slope + 0.35, p = M(new THREE.CylinderGeometry(0.022, 0.022, L, 6), pm);
    p.position.set(sg * w / 4 - sg * 0.04, h / 2 + 0.1, z); p.rotation.z = sg * ang; g.add(p);
  }
  g.add(at(M(new THREE.CylinderGeometry(0.02, 0.02, d + 0.1, 6).rotateX(Math.PI / 2), pm), 0, h - 0.01, 0));
  g.userData.height = h; return g;
}

// Camping lantern: a dark base and cap around a glowing glass cylinder, with a short warm point light.
export function campLantern(o = {}) {
  const g = new THREE.Group(), s = o.scale ?? 1; g.name = "campLantern";
  const dark = mat("#2c2a2a", "metal", { roughness: 0.5, metalness: 0.4 });
  g.add(at(M(new THREE.CylinderGeometry(0.08 * s, 0.09 * s, 0.05 * s, 16), dark), 0, 0.025 * s, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.06 * s, 0.06 * s, 0.16 * s, 16), emissive(o.glow || "#fff0c8", o.glowI ?? 2.2)), 0, 0.13 * s, 0));
  g.add(at(M(new THREE.CylinderGeometry(0.075 * s, 0.085 * s, 0.04 * s, 16), dark), 0, 0.23 * s, 0));
  g.add(at(M(new THREE.TorusGeometry(0.05 * s, 0.008 * s, 6, 16, Math.PI), dark), 0, 0.26 * s, 0));
  if (o.light !== false) { const pl = new THREE.PointLight(o.color || "#ffd9a0", o.intensity ?? 3, o.reach ?? 4, 2); pl.position.y = 0.3 * s; g.add(pl); }
  return g;
}

// A tray of s'mores laid out in a diamond on the road (REF_022's "campfire"): golden graham squares with a melted
// marshmallow top, lit warm from below as if by embers. Centred at the origin.
export function smoresPile(o = {}) {
  const g = new THREE.Group(); g.name = "smoresPile";
  const n = o.n ?? 4, sp = o.spacing ?? 0.24, sz = o.size ?? 0.2;
  const cr = mat(o.cracker || "#b8642c", "paint", { roughness: 0.75, emissive: new THREE.Color("#ff7a2a"), emissiveIntensity: o.ember ?? 0.35 });
  const mm = mat(o.mallow || "#f6e8d0", "paint", { roughness: 0.6, emissive: new THREE.Color("#ffd8a0"), emissiveIntensity: (o.ember ?? 0.35) * 0.8 });
  const geoC = rb(sz, 0.05, sz, 0.012), geoM = rb(sz * 0.62, 0.05, sz * 0.62, 0.02);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i - j) * sp * 0.72, z = (i + j - (n - 1)) * sp * 0.72;
    const c = M(geoC, cr); c.position.set(x, 0.03, z); c.rotation.y = Math.PI / 4; g.add(c);
    const m = M(geoM, mm); m.position.set(x, 0.07, z); m.rotation.y = Math.PI / 4; g.add(m);
  }
  if (o.light !== false) { const pl = new THREE.PointLight(o.color || "#ffb060", o.intensity ?? 4, o.reach ?? 3.5, 2); pl.position.y = 0.35; g.add(pl); }
  return g;
}

// Sleeping pad with a rolled pillow at one end: a low rounded slab, length along Z, top at `h`.
export function sleepMat(color = "#2c4fa8", o = {}) {
  const g = new THREE.Group(); g.name = "sleepMat";
  const w = o.w ?? 1.0, l = o.l ?? 1.6, h = o.h ?? 0.08;
  g.add(at(M(rb(w, h, l, 0.03), mat(color, "fabric", { roughness: 0.85 })), 0, h / 2, 0));
  if (o.pillow !== false) { const p = M(new THREE.CylinderGeometry(0.11, 0.11, w * 0.8, 16).rotateZ(Math.PI / 2), mat(o.pillowColor || color, "fabric", { roughness: 0.85 })); p.position.set(0, h + 0.09, -l / 2 + 0.14); g.add(p); }
  g.userData.height = h; return g;
}

// Sleeping bag over a lying kid: a long soft rounded block with a turned-down top edge, length along Z.
export function sleepBag(color = "#2c4fa8", o = {}) {
  const g = new THREE.Group(); g.name = "sleepBag";
  const w = o.w ?? 0.8, l = o.l ?? 1.5, h = o.h ?? 0.32;
  g.add(at(M(rb(w, h, l, 0.12, 4), mat(color, "fabric", { roughness: 0.9 })), 0, h / 2, 0));
  g.add(at(M(rb(w + 0.02, h * 0.35, 0.2, 0.06, 3), mat(o.cuff || "#f2ece4", "fabric", { roughness: 0.9 })), 0, h * 0.82, -l / 2 + 0.12));
  return g;
}

// ---------------- REF_022 shot 30: autumn street, a falling maple leaf, the stroller line-up ----------------

// Maple leaf outline in the XY plane, base (stem point) at the origin, tip up +Y, about 1 unit wide and 1 unit tall.
// Pointed lobes from a polar profile: top, two upper sides, two lower sides, small serrations between.
function mapleShape(teeth = true) {
  const lobes = [[90, 1.0, 34], [36, 0.92, 32], [144, 0.92, 32], [-22, 0.6, 30], [202, 0.6, 30]];
  const s = new THREE.Shape(), N = 260;
  for (let i = 0; i <= N; i++) {
    const a = -90 + (360 * i) / N;  // start at the bottom notch
    let r = 0.42;
    for (const [c, L, w] of lobes) { let d = Math.abs(((a - c + 540) % 360) - 180); if (d < w) r = Math.max(r, 0.42 + (L - 0.42) * Math.pow(1 - d / w, 1.6)); }
    if (teeth) r *= 1 + 0.045 * Math.max(0, Math.sin((a + 90) * Math.PI / 180 * 18));
    const notch = Math.abs(a + 90) < 14 || Math.abs(a - 270) < 14 ? 0.35 : 1;  // the stem notch
    const x = Math.cos(a * Math.PI / 180) * r * 0.55, y = Math.sin(a * Math.PI / 180) * r * 0.55 * notch + 0.42;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  return s;
}
const _leafTex = {};
function leafTex(base = "#e8762a", edge = "#c8401a", vein = "#a8381a", glow = "#f6b24a") {
  const key = base + edge + vein + glow; if (_leafTex[key]) return _leafTex[key];
  const cv = document.createElement("canvas"); cv.width = cv.height = 512; const g = cv.getContext("2d");
  const gr = g.createRadialGradient(256, 300, 10, 256, 280, 300); gr.addColorStop(0, glow); gr.addColorStop(0.45, base); gr.addColorStop(1, edge);
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  // veins: midrib to each lobe tip, with side veins
  const o = [256, 512 - 0.42 * 512 + 40];
  g.strokeStyle = vein; g.lineCap = "round";
  for (const [a, L] of [[90, 1.0], [38, 0.9], [142, 0.9], [-18, 0.56], [198, 0.56]]) {
    const tx = 256 + Math.cos(a * Math.PI / 180) * L * 0.55 * 512, ty = (1 - 0.42) * 512 - Math.sin(a * Math.PI / 180) * L * 0.55 * 512;
    g.lineWidth = 5; g.globalAlpha = 0.7; g.beginPath(); g.moveTo(256, 0.58 * 512 + 0); g.lineTo(tx, ty); g.stroke();
    g.lineWidth = 2.5; g.globalAlpha = 0.45;
    for (let k = 1; k <= 4; k++) { const u = k / 5, px = 256 + (tx - 256) * u, py = 0.58 * 512 + (ty - 0.58 * 512) * u;
      for (const sg of [-1, 1]) { const ang = Math.atan2(ty - 0.58 * 512, tx - 256) + sg * 0.75; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(ang) * 40 * (1 - u * 0.6), py + Math.sin(ang) * 40 * (1 - u * 0.6)); g.stroke(); } }
  }
  g.globalAlpha = 1; void o;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (_leafTex[key] = t);
}
function leafGeometry(size, curl = 0.08) {
  const geo = new THREE.ShapeGeometry(mapleShape(true), 6), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); uv.setXY(i, x + 0.5, y); p.setZ(i, curl * (x * x * 4) - curl * 0.5 * y); }
  geo.computeBoundingBox(); const b = geo.boundingBox, cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, k = 1 / (b.max.x - b.min.x);
  geo.translate(-cx, -cy, 0); geo.scale(k * size, k * size, size); geo.userData.notchY = (0.42 - 0.42 * 0.55 * 0.35 - cy) * k * size;  // blade centred on the origin, `size` wide
  geo.computeVertexNormals(); return geo;
}

// Maple leaf: textured blade with veins and a short stem, base at the origin, facing +Z. size = width in metres.
export function mapleLeaf(size = 0.4, o = {}) {
  const g = new THREE.Group(); g.name = "mapleLeaf";
  const tex = leafTex(o.base, o.edge, o.vein, o.glow);
  const bg = leafGeometry(size, o.curl ?? 0.08), blade = M(bg, mat("#ffffff", "paint", { map: tex, roughness: 0.65, side: THREE.DoubleSide, emissive: new THREE.Color(o.base || "#e8762a"), emissiveIntensity: o.selfLit ?? 0.08 }), false, false);
  g.add(blade);
  const stem = M(new THREE.CylinderGeometry(size * 0.012, size * 0.022, size * 0.38, 6), mat(o.stem || "#a8401a", "paint"), false, false); stem.position.y = bg.userData.notchY - size * 0.17; g.add(stem);  // origin = blade centre; the stem hangs from the notch
  return g;
}

// Fallen leaves: an instanced scatter of small maple leaves lying flat over a w x d patch (centre at the origin).
export function leafLitter(w = 6, d = 2, n = 60, seed = 3, o = {}) {
  const r = rng(seed), cols = o.colors || ["#e8762a", "#d0401e", "#f0a43a", "#e0602a", "#c83a2a"], sz = o.size ?? 0.16;
  const geo = leafGeometry(1, 0.04); geo.rotateX(-Math.PI / 2);
  const im = new THREE.InstancedMesh(geo, mat("#ffffff", "paint", { map: leafTex("#ffffff", "#d8d8d8", "#b0b0b0", "#ffffff"), roughness: 0.8, side: THREE.DoubleSide }), n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const s = sz * r.range(0.7, 1.3);
    q.setFromEuler(new THREE.Euler(r.range(-0.15, 0.15), r() * Math.PI * 2, r.range(-0.15, 0.15)));
    m4.compose(new THREE.Vector3(r.range(-w / 2, w / 2), 0.005 + r() * 0.01, r.range(-d / 2, d / 2)), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m4);
    im.setColorAt(i, c.set(cols[Math.floor(r() * cols.length)]));
  }
  im.castShadow = false; im.receiveShadow = true;
  const g = new THREE.Group(); g.name = "leafLitter"; g.add(im); return g;
}

// Autumn tree: a short trunk under a big round crown shingled with maple leaves (REF_022 shot 30 orange and red trees).
const _crownTex = {};
function crownTex(color, seed) {
  const key = color + seed; if (_crownTex[key]) return _crownTex[key];
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 512; const g = cv.getContext("2d"), r = rng(seed), base = new THREE.Color(color);
  g.fillStyle = `#${base.clone().multiplyScalar(0.72).getHexString()}`; g.fillRect(0, 0, 1024, 512);
  const pts = mapleShape(false).getPoints(40);
  for (let i = 0; i < 1100; i++) {
    const x = r() * 1024, y = r() * 512, s = r.range(30, 52), a = r() * Math.PI * 2, k = r.range(0.9, 1.35);
    g.fillStyle = `#${base.clone().multiplyScalar(k).getHexString()}`;
    g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(p.x * s * 1.8, -p.y * s * 1.8) : g.moveTo(p.x * s * 1.8, -p.y * s * 1.8))); g.closePath(); g.fill();
    g.strokeStyle = `rgba(60,10,0,0.32)`; g.lineWidth = 2; g.stroke(); g.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return (_crownTex[key] = t);
}
export function autumnTree(seed = 1, scale = 1, color = "#e07a2a", o = {}) {
  const g = new THREE.Group(); g.name = "autumnTree"; const r = rng(seed);
  const R = (o.radius ?? 2.2) * r.range(0.92, 1.08), th = o.trunk ?? 2.4;
  g.add(at(M(rb(0.32, th + 0.6, 0.32, 0.05), mat(o.trunkColor || "#5a3a26", "wood", { roughness: 0.9 })), 0, (th + 0.6) / 2, 0));
  const geo = new THREE.SphereGeometry(R, 64, 40), p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); const k = 1 + 0.05 * Math.sin(n.x * 7 + seed) * Math.sin(n.y * 6) * Math.sin(n.z * 8 + seed * 0.5); v.copy(n.multiplyScalar(R * k)); v.y *= o.squash ?? 1.0; p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  const tex = crownTex(color, seed % 7);
  g.add(at(M(geo, mat("#ffffff", "fabric", { map: tex, bumpMap: tex, bumpScale: 2.0, roughness: 0.85 })), 0, th + R * (o.squash ?? 1) * 0.92, 0));
  g.scale.setScalar(scale); g.userData.height = (th + 2 * R) * scale; return g;
}

// Plain rounded slab (kerb, cross sidewalk, plinth): w x h x d, top at y = h.
export function slab(w = 4, h = 0.18, d = 2, color = "#b8948c", kind = "paint") {
  const g = new THREE.Group(); g.name = "slab"; g.add(at(M(rb(w, h, d, 0.04), mat(color, kind, { roughness: 0.85 })), 0, h / 2, 0)); return g;
}

// Flooded road: a flat tinted mirror (REF_022 shot 23: the low camera sees the kid and lamp mirrored in the water).
export function waterMirror(w = 20, l = 20, color = "#7f88a2", res = 512) {
  const m = new Reflector(new THREE.PlaneGeometry(w, l), { color: new THREE.Color(color), textureWidth: res, textureHeight: res * 1.6, clipBias: 0.003 });
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.name = "waterMirror";
  const g = new THREE.Group(); g.add(m); return g;
}

// Glow decal: a soft additive light pool lying flat on the ground (the lightning's glare on a wet road). Its opacity
// follows the world's lightning flashes (userData.flashGlow), so it shows only while the sky is lit.
export function glowDecal(w = 6, l = 30, color = "#dfe6ff", opacity = 0.6, flash = true) {  // flash false: a steady sheen (wet road mirroring the bright horizon)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: softTex(), color, transparent: true, opacity: flash ? 0 : opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; if (flash) m.userData.flashGlow = opacity; m.name = "glowDecal";
  const g = new THREE.Group(); g.add(m); return g;
}

// Storm cloud deck: one painted backdrop of billowing cumulus (dark bellies, grey-blue lit tops), fading out at the
// bottom so the fogged horizon shows under it. Stand it far off, facing the camera (REF_022 shots 20-21).
// opts {w, h, puffs, dark, mid, light, seed}
export function cloudDeck(o = {}) {
  const r = rng(o.seed ?? 5), cv = document.createElement("canvas"); cv.width = 1024; cv.height = 640; const c = cv.getContext("2d");
  const dark = o.dark || "#1a2134", mid = o.mid || "#2a3349", light = o.light || "#5a6782";
  c.fillStyle = mid; c.fillRect(0, 0, 1024, 640);
  const N = o.puffs ?? 260;
  for (let i = 0; i < N; i++) {   // painted from the top down, so lower (nearer) billows overlap the ones above
    const y = (i / N) * 720 - 60 + r.range(-50, 50), x = r.range(-100, 1124), R = r.range(50, 150) * (0.7 + y / 1000);
    const g = c.createRadialGradient(x - R * 0.2, y - R * 0.5, R * 0.05, x, y + R * 0.1, R);
    const lit = r() < 0.22 ? light : r() < 0.5 ? mid : dark;   // only some billows catch light; most stay heavy and dark
    g.addColorStop(0, lit); g.addColorStop(0.5, mid); g.addColorStop(0.85, dark); g.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = r.range(0.55, 0.95); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill();
  }
  if (o.topShade) { const s = c.createLinearGradient(0, 0, 0, 640); s.addColorStop(0, `rgba(8,10,18,${o.topShade})`); s.addColorStop(0.5, "rgba(8,10,18,0)"); c.globalAlpha = 1; c.fillStyle = s; c.fillRect(0, 0, 1024, 640); }  // heavier overhead
  c.globalAlpha = 1; c.globalCompositeOperation = "destination-in";   // fade the bottom edge into the fog
  const f = c.createLinearGradient(0, 0, 0, 640); f.addColorStop(0, "rgba(0,0,0,1)"); f.addColorStop(0.72, "rgba(0,0,0,1)"); f.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = f; c.fillRect(0, 0, 1024, 640);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w ?? 60, o.h ?? 36), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false, toneMapped: false }));
  m.name = "cloudDeck"; m.renderOrder = -1; return m;
}

// Lightning bolt: a jagged unlit tube with a couple of forks, top at the origin, falling -Y (place it far off in the sky).
export function lightningBolt(seed = 1, length = 40, width = 0.35, color = "#e8f0ff", haloSize = 0.9, haloOpacity = 0.35) {  // halo: glow size as a multiple of length
  const r = rng(seed), g = new THREE.Group(); g.name = "lightningBolt";
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false });
  const branch = (start, len, w, depth) => {
    const pts = [start.clone()]; let p = start.clone(); const n = 9;
    for (let i = 1; i <= n; i++) { p = p.clone().add(new THREE.Vector3(r.range(-0.5, 0.5) * len / n * 2.2, -len / n * r.range(0.6, 1.4), r.range(-0.1, 0.1) * len / n)); pts.push(p); }
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], d = b.clone().sub(a); const c = M(new THREE.CylinderGeometry(w, w, d.length(), 5), m, false, false); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(c); }
    if (depth < 2) for (let k = 0; k < 3 - depth; k++) { const at = pts[r.int(1, n - 2)]; branch(at, len * 0.45, w * 0.6, depth + 1); }
  };
  branch(new THREE.Vector3(), length, width, 0);
  // halo: the bolt lights the cloud it falls from
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: "#8a9ac8", transparent: true, opacity: haloOpacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(length * haloSize, length * haloSize * 0.78, 1); halo.position.set(0, -length * 0.1, -2); g.add(halo);
  return g;
}

// Rain puddle: a flat irregular glossy blob on the road.
export function puddle(seed = 1, scale = 1, color = "#3a4260") {  // REF_022: puddles read light, mirroring the grey storm sky
  const r = rng(seed), sh = new THREE.Shape(), n = 14, ph = r.range(0, 6);
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, rr = scale * (1 + 0.28 * Math.sin(a * 3 + ph) + 0.15 * Math.sin(a * 5 + ph * 2)); const x = Math.cos(a) * rr * 1.4, y = Math.sin(a) * rr; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  const p = M(new THREE.ShapeGeometry(sh, 2), mat(color, "plastic", { roughness: 0.08, metalness: 0.1, clearcoat: 1, emissive: new THREE.Color(color), emissiveIntensity: 0.2 }), false, true); p.rotation.x = -Math.PI / 2; p.position.y = 0.012; p.name = "puddle";
  return p;
}

// Chrome padlock: rounded body with a keyhole, U shackle. Origin at the top of the shackle (hangs from a loop):
// the body swings about the origin, so rotation.z / x on the group reads as a dangling lock.
export function padlock(opts = {}) {
  const g = new THREE.Group(); g.name = "padlock"; const s = opts.scale ?? 1;
  const chrome = mat(opts.color || "#eef0f4", "metal", { roughness: 0.28, metalness: 0.55, clearcoat: 1 });  // REF_022: the lock reads bright chrome even at night (half-metal keeps it from going black without an env)
  const sh = M(new THREE.TorusGeometry(0.05 * s, 0.013 * s, 12, 24, Math.PI), chrome); sh.position.y = -0.055 * s; g.add(sh);
  for (const sx of [-1, 1]) g.add(at(M(new THREE.CylinderGeometry(0.013 * s, 0.013 * s, 0.05 * s, 12), chrome), sx * 0.05 * s, -0.08 * s, 0));
  const body = M(rb(0.15 * s, 0.13 * s, 0.06 * s, 0.025 * s), chrome); body.position.y = -0.165 * s; g.add(body);
  const hole = new THREE.Shape(); hole.absarc(0, 0.012 * s, 0.014 * s, 0, Math.PI * 2);
  const kh = M(new THREE.CircleGeometry(0.014 * s, 18), mat("#111214", "paint")); kh.position.set(0, -0.155 * s, 0.031 * s); g.add(kh);
  const slot = M(new THREE.PlaneGeometry(0.012 * s, 0.035 * s), mat("#111214", "paint")); slot.position.set(0, -0.178 * s, 0.031 * s); g.add(slot);
  return g;
}

// Steel dog bowl.
export function dogBowl() {
  const g = new THREE.Group(); g.name = "bowl";
  const m = mat("#b7bcc4", "metal", { roughness: 0.3, metalness: 0.85 });
  const pts = [[0, 0], [0.13, 0], [0.16, 0.06], [0.15, 0.065], [0.11, 0.015], [0, 0.015]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(M(new THREE.LatheGeometry(pts, 32), m)); return g;
}

// Tall wooden privacy fence (vertical boards, two rails), length along X.
export function woodFence(length = 10, opts = {}) {
  const g = new THREE.Group(); g.name = "woodFence"; const h = opts.height ?? 1.8;
  const m = mat("#ffffff", "wood", { map: plankTex(opts.color || "#9a6e4a", true), roughness: 0.8 });
  m.map.repeat.set(opts.boards ? opts.boards / 6 : 1, 1);  // boards per 1.8 m panel (texture holds 6)
  const n = Math.round(length / 1.8);
  for (let i = 0; i < n; i++) { const p = M(rb(1.8, h, 0.05, 0.01), m); p.position.set(-length / 2 + 0.9 + i * 1.8, h / 2, 0); g.add(p); }
  for (const y of [0.35, h - 0.3]) g.add(at(M(rb(length, 0.08, 0.05, 0.01), mat("#7e5838", "wood")), 0, y, -0.05));
  return g;
}

// ---------------- REF_022 shot 33: the night kitchen (shelf unit, stool, cookie jar, scalloped rug, cookies) ----------------

// Cookie: a thick golden disc with dark chocolate chips on top. Origin at its centre, flat in XZ.
export function cookie(size = 0.09, seed = 1) {
  const g = new THREE.Group(); g.name = "cookie"; const r = rng(seed);
  g.add(M(new THREE.CylinderGeometry(size / 2, size / 2 * 0.96, size * 0.22, 18), mat("#c98a48", "paint", { roughness: 0.85 }), true, true));
  const chip = mat("#3a2014", "paint", { roughness: 0.6 });
  for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * size * 0.36; g.add(at(M(new THREE.SphereGeometry(size * 0.07, 8, 6), chip, false, false), Math.cos(a) * d, size * 0.11, Math.sin(a) * d)); }
  return g;
}

// Cookie jar: a squat glass barrel with a red lid and knob, a stack of cookies inside. Origin at the base centre.
export function cookieJar(o = {}) {
  const g = new THREE.Group(); g.name = "cookieJar"; const R = o.radius ?? 0.17, H = o.height ?? 0.3;
  const glass = new THREE.MeshPhysicalMaterial({ color: "#dfe8f0", roughness: 0.06, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(R * (0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, t * 1.1))), H * t)); }
  const body = M(new THREE.LatheGeometry(prof, 40), glass, false, false); body.renderOrder = 2; g.add(body);
  const red = mat(o.lid || "#c8302a", "plastic", { roughness: 0.35 });
  g.add(at(M(new THREE.CylinderGeometry(R * 0.95, R * 0.95, H * 0.12, 32), red), 0, H + H * 0.06, 0));
  g.add(at(M(new THREE.SphereGeometry(R * 0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), red), 0, H * 1.12, 0));
  if (o.cookies !== false) for (let i = 0; i < (o.n ?? 7); i++) { const n = o.n ?? 7, hh = R * 0.95 / 2 * Math.sin(1.2) + 0.005, c = cookie(R * 0.95, 40 + i); c.position.set((i % 2 ? 0.25 : -0.25) * R, hh + i * Math.max(0, H - 2 * hh) / Math.max(1, n - 1), (i % 3 - 1) * 0.2 * R); c.rotation.set(1.2 * (i % 2 ? 1 : -1), i, 0.3); g.add(c); }  // the tilted cookies stay inside the glass (they poked 4 cm out of the bottom: QA)
  g.userData.height = H * 1.2; return g;
}

// Wooden step stool: square seat on four splayed legs with rungs. Origin at the floor centre; seat top at h.
export function stool(o = {}) {
  const g = new THREE.Group(); g.name = "stool"; const h = o.h ?? 0.62, s = o.seat ?? 0.42;
  const wood = mat("#ffffff", "wood", { map: woodTex(o.wood || "#a87a50"), roughness: 0.7 });
  g.add(at(M(rb(s, 0.05, s, 0.012), wood), 0, h - 0.025, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = M(rb(0.045, h - 0.04, 0.045, 0.008), wood); l.position.set(sx * s * 0.4, (h - 0.04) / 2, sz * s * 0.4); l.rotation.z = -sx * 0.05; l.rotation.x = sz * 0.05; g.add(l); }
  for (const y of [h * 0.3, h * 0.62]) { for (const sz of [-1, 1]) g.add(at(M(rb(s * 0.82, 0.03, 0.03, 0.006), wood), 0, y, sz * s * 0.4)); for (const sx of [-1, 1]) g.add(at(M(rb(0.03, 0.03, s * 0.82, 0.006), wood), sx * s * 0.4, y, 0)); }
  g.userData.seatY = h; return g;
}

// Tall open shelf unit (pantry dresser): dark wood carcass, open front facing +Z, plates, bowls and jars on the shelves.
export function shelfUnit(o = {}) {
  const g = new THREE.Group(); g.name = "shelfUnit"; const W = o.w ?? 1.6, H = o.h ?? 2.3, D = o.d ?? 0.45, n = o.shelves ?? 6, r = rng(o.seed ?? 5);
  const wood = mat("#ffffff", "wood", { map: woodTex(o.wood || "#6e5440"), roughness: 0.75 });
  const t = 0.045;
  g.add(at(M(rb(W, H, 0.03, 0.01), wood), 0, H / 2, -D / 2 + 0.015));
  for (const sx of [-1, 1]) g.add(at(M(rb(t, H, D, 0.012), wood), sx * (W / 2 - t / 2), H / 2, 0));
  g.add(at(M(rb(W + 0.06, 0.06, D + 0.05, 0.015), wood), 0, H + 0.03, 0.01));
  // lower cupboard doors
  const doorH = H * 0.3;
  for (const sx of [-1, 1]) { g.add(at(M(rb(W / 2 - 0.04, doorH - 0.04, 0.03, 0.01), wood), sx * (W / 4 - 0.005), doorH / 2 + 0.04, D / 2 - 0.01)); g.add(at(M(new THREE.SphereGeometry(0.016, 10, 8), mat("#c8a868", "metal", { roughness: 0.3, metalness: 0.8 })), sx * 0.05, doorH * 0.6, D / 2 + 0.02)); }
  const plate = mat(o.plate || "#e8eef4", "paint", { roughness: 0.35 }), blue = mat(o.bowl || "#3a68b8", "paint", { roughness: 0.35 });
  for (let k = 0; k <= n; k++) {
    const y = doorH + (H - doorH - 0.06) * k / n; g.add(at(M(rb(W - 2 * t, t, D - 0.03, 0.008), wood), 0, y, 0.0));
    if (k === n) break;
    const gap = (H - doorH - 0.06) / n;
    // a stack of plates, a stack of bowls or a jar, scattered along the shelf
    for (let x = -W / 2 + 0.18; x < W / 2 - 0.15; x += r.range(0.28, 0.42)) {
      const kind = r(); if (kind < 0.45) { const m = Math.floor(r.range(3, 7)); for (let i = 0; i < m; i++) g.add(at(M(new THREE.CylinderGeometry(0.11, 0.09, 0.014, 24), plate), x, y + t / 2 + 0.01 + i * 0.017, 0.02)); }
      else if (kind < 0.75) { for (let i = 0; i < 2; i++) g.add(at(M(new THREE.CylinderGeometry(0.09, 0.055, 0.06, 20, 1, true), blue), x, y + t / 2 + 0.035 + i * 0.03, 0.02)); }
      else if (kind < 0.9) { const pl = M(new THREE.CylinderGeometry(0.12, 0.12, 0.014, 24), plate); pl.rotation.x = Math.PI / 2 - 0.25; pl.position.set(x, y + t / 2 + Math.min(gap - 0.06, 0.13), -D / 2 + 0.09); g.add(pl); }
    }
  }
  g.userData.top = H + 0.06; return g;
}

// Round rug with a stepped (pixel-scalloped) edge: a flat disc in XZ. REF_022 shot 33's blue kitchen rug.
export function roundRug(radius = 1.1, color = "#3466c0") {
  const g = new THREE.Group(); g.name = "roundRug";
  const s = new THREE.Shape(), N = 64; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, rr = radius * (1 + 0.025 * Math.sign(Math.sin(a * 32))); if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false, curveSegments: 4 }); geo.rotateX(-Math.PI / 2);
  g.add(M(geo, mat(color, "paint", { roughness: 1 }), false, true));
  g.add(at(M(new THREE.TorusGeometry(radius * 0.82, 0.012, 6, 64).rotateX(Math.PI / 2), mat(new THREE.Color(color).multiplyScalar(0.8).getStyle(), "paint", { roughness: 1 }), false, true), 0, 0.016, 0));
  return g;
}

// Puffed cheek: a skin-coloured squashed ball, held on the head joint (REF_022 shot 33: mouths stuffed with cookies).
export function cheekPuff(o = {}) {
  const g = new THREE.Group(); g.name = "cheekPuff";
  const b = M(new THREE.SphereGeometry(o.r ?? 0.1, 24, 16), mat(o.color || "#f1c48f", "paint", { roughness: 0.55 }), false, false); b.scale.set(1, 0.9, 0.85); g.add(b); return g;
}

// Disco light spots thrown on a lit window (REF_022 shot 35): soft coloured ellipses on a transparent additive plane, laid just
// inside the opening so they land on the curtains and the room. Name it and spin it with world.anim (key rz) for the moving lights.
export function discoSpots(o = {}) {
  const w = o.w ?? 1.0, h = o.h ?? 1.3, n = o.n ?? 70, cols = o.colors || ["#ff4fb0", "#5aa8ff", "#c070ff"], r = rng(o.seed ?? 7);
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 512; const g = cv.getContext("2d");
  for (let i = 0; i < n; i++) {
    const x = r() * 512, y = r() * 512, rx = (o.size ?? 1) * (7 + r() * 6), ry = rx * (1.7 + r() * 0.7), a = r() * Math.PI;
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1); const c = cols[i % cols.length];
    grd.addColorStop(0, c); grd.addColorStop(0.6, c); grd.addColorStop(1, "rgba(0,0,0,0)");
    g.save(); g.translate(x, y); g.rotate(a); g.scale(rx, ry); g.fillStyle = grd; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = Math.max(w, h) * 1.5;  // oversized so a spin never shows the plane's corners inside the opening
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: o.opacity ?? 0.85, blending: o.blend === "normal" ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));  // normal keeps spots saturated on a bright glow (additive washes to white)
  m.name = "discoSpots"; m.renderOrder = 3; return m;
}

// ---------------- REF_022 shot 37: the parents' late-night gaming den ----------------

// Chunky two-seat sofa: low rounded base, two fat back cushions, two seat cushions, rolled arms. Faces +Z, seat top at seatH.
export function chunkySofa(o = {}) {
  const g = new THREE.Group(); g.name = "chunkySofa";
  const W = o.w ?? 2.3, D = o.d ?? 0.95, sh = o.seatH ?? 0.46, bh = o.backH ?? 0.62, m = mat(o.color || "#56607a", "fabric", { roughness: 0.95 });
  const armW = o.armW ?? 0.26, inner = W - 2 * armW;
  g.add(at(M(rb(W, 0.24, D, 0.06), m), 0, 0.14, 0));
  for (const sx of [-1, 1]) {
    g.add(at(M(rb(armW, sh + 0.2, D, 0.11), m), sx * (W / 2 - armW / 2), (sh + 0.2) / 2 + 0.02, 0));
    g.add(at(M(rb(inner / 2 - 0.02, sh - 0.24, D - 0.28, 0.09), m), sx * inner / 4, 0.26 + (sh - 0.24) / 2, 0.1));
    const bc = M(rb(inner / 2 - 0.03, bh, 0.3, 0.12), m); bc.position.set(sx * inner / 4, sh + bh / 2 - 0.06, -D / 2 + 0.2); bc.rotation.x = -0.12; g.add(bc);
  }
  g.add(at(M(rb(W, bh + 0.1, 0.16, 0.06), m), 0, sh + (bh - 0.1) / 2, -D / 2 + 0.06));
  return g;
}

// Pink bowl heaped with popcorn: an open flared bowl (radius r) and a dome of lumpy cream kernels. Seeded.
export function popcornBowl(o = {}) {
  const g = new THREE.Group(); g.name = "popcornBowl"; const r = o.radius ?? 0.2, h = o.height ?? r * 0.55, rand = rng(o.seed ?? 3);
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(r * (0.55 + 0.45 * Math.sin(t * Math.PI / 2)), h * t)); }
  const bm = mat(o.color || "#e0789a", "plastic", { roughness: 0.35, side: THREE.DoubleSide });
  g.add(M(new THREE.LatheGeometry(pts, 40), bm));
  g.add(at(M(new THREE.TorusGeometry(r, h * 0.06, 8, 40).rotateX(Math.PI / 2), bm), 0, h, 0));
  const pop = mat(o.pop || "#f6ecdc", "plastic", { roughness: 0.8 }), kernel = new THREE.IcosahedronGeometry(1, 1);
  const n = o.n ?? 140, dome = o.dome ?? r * 0.45;
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, q = Math.sqrt(rand()) * r * 0.92, y = h * 0.6 + dome * Math.sqrt(Math.max(0, 1 - (q / r) ** 2)) * rand.range(0.7, 1.05);
    const k = M(kernel, pop, false); const s = r * rand.range(0.07, 0.1); k.scale.set(s * rand.range(0.8, 1.25), s * rand.range(0.8, 1.2), s * rand.range(0.8, 1.25));
    k.rotation.set(rand() * 3, rand() * 3, rand() * 3); k.position.set(Math.cos(a) * q, y, Math.sin(a) * q); g.add(k);
  }
  return g;
}

// Game controller: a rounded body, two grips angled down, sticks, d-pad, face buttons. ~0.16 m wide.
// Origin at the body centre, buttons facing +Y (it lies flat in the hands), grips toward +Z (the player).
export function gamepad(o = {}) {
  const g = new THREE.Group(); g.name = "gamepad"; const s = o.size ?? 0.16;
  g.userData.grip = [-s * 0.3, -s * 0.03, s * 0.16];  // the -X grip = the RIGHT hand of a player facing +Z (hold with handR; the left hand meets the other grip by pose)
  const body = mat(o.color || "#16161a", "plastic", { roughness: 0.4 }), dark = mat("#060608", "plastic", { roughness: 0.5 });
  g.add(M(rb(s * 0.62, s * 0.16, s * 0.36, s * 0.07), body));
  for (const sx of [-1, 1]) { const gr = M(new THREE.CapsuleGeometry(s * 0.1, s * 0.22, 4, 10), body); gr.rotation.set(Math.PI / 2 - 0.5, 0, sx * 0.35); gr.position.set(sx * s * 0.3, -s * 0.03, s * 0.16); g.add(gr); }
  for (const sx of [-1, 1]) g.add(at(M(new THREE.CylinderGeometry(s * 0.06, s * 0.07, s * 0.07, 16), dark), sx * s * 0.12, s * 0.1, s * 0.06));
  g.add(at(M(rb(s * 0.12, s * 0.03, s * 0.04, 0.003), dark), -s * 0.22, s * 0.085, -s * 0.05));
  g.add(at(M(rb(s * 0.04, s * 0.03, s * 0.12, 0.003), dark), -s * 0.22, s * 0.085, -s * 0.05));
  for (const [bx, bz] of [[0.22, -0.1], [0.28, -0.04], [0.22, 0.02], [0.16, -0.04]]) g.add(at(M(new THREE.CylinderGeometry(s * 0.025, s * 0.025, s * 0.03, 12), dark), bx * s, s * 0.085, bz * s));
  return g;
}

// Bookcase: dark wood carcass, `shelves` rows of books in muted spines (upright runs, a lying stack), a vase now and then.
export function bookcase(o = {}) {
  const g = new THREE.Group(); g.name = "bookcase"; const W = o.w ?? 1.0, H = o.h ?? 2.0, D = o.d ?? 0.32, n = o.shelves ?? 5, rand = rng(o.seed ?? 11), t = 0.04;
  const wood = mat("#ffffff", "wood", { map: woodTex(o.wood || "#4a3326"), roughness: 0.75 });
  g.add(at(M(rb(W, H, 0.02, 0.005), wood), 0, H / 2, -D / 2 + 0.01));
  for (const sx of [-1, 1]) g.add(at(M(rb(t, H, D, 0.01), wood), sx * (W / 2 - t / 2), H / 2, 0));
  const spines = (o.colors || ["#6a3a34", "#3e4a62", "#7a6a48", "#4a5a48", "#8a7a6a", "#5a3e52", "#a08a6a"]).map((c) => mat(c, "paint", { roughness: 0.7 }));
  const pick = () => spines[Math.floor(rand() * spines.length)];
  for (let k = 0; k <= n; k++) {
    const y = 0.06 + (H - 0.1) * k / n; g.add(at(M(rb(W - 2 * t, t, D - 0.02, 0.006), wood), 0, y, 0));
    if (k === n) break;
    const gap = (H - 0.1) / n - t; let x = -W / 2 + t + 0.02;
    while (x < W / 2 - t - 0.06) {
      const r = rand();
      if (r < 0.12 && x < W / 2 - 0.2) { const v = M(new THREE.CylinderGeometry(0.05, 0.07, gap * 0.6, 14), mat(rand() < 0.5 ? "#c8c0b4" : "#7a8a9a", "plastic", { roughness: 0.4 })); v.position.set(x + 0.07, y + t / 2 + gap * 0.3, 0.02); g.add(v); x += 0.16; continue; }
      if (r < 0.2 && x < W / 2 - 0.25) { for (let i = 0; i < 3; i++) g.add(at(M(rb(0.2, 0.035, D * 0.7, 0.004), pick()), x + 0.11, y + t / 2 + 0.018 + i * 0.036, 0.01)); x += 0.24; continue; }
      const bw = rand.range(0.025, 0.05), bh = gap * rand.range(0.62, 0.9);
      g.add(at(M(rb(bw, bh, D * rand.range(0.6, 0.78), 0.004), pick()), x + bw / 2, y + t / 2 + bh / 2, 0.01)); x += bw + 0.004;
    }
  }
  return g;
}

// Pleated drapes on a rod: `panels` gathered panels across width w, height h, hung from the rod at the origin (top), facing +Z.
export function drapes(o = {}) {
  const g = new THREE.Group(); g.name = "drapes"; const W = o.w ?? 2.2, H = o.h ?? 2.2, n = o.panels ?? 2, folds = o.folds ?? 7;
  const cm = mat(o.color || "#5a6478", "fabric", { roughness: 0.95, side: THREE.DoubleSide });
  for (let i = 0; i < n; i++) {
    const pw = W / n, geo = new THREE.PlaneGeometry(pw, H, folds * 6, 4), p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin((p.getX(j) / pw) * Math.PI * 2 * folds) * (o.depth ?? 0.04));
    geo.computeVertexNormals(); const c = M(geo, cm); c.position.set(-W / 2 + pw * (i + 0.5), -H / 2, 0); g.add(c);
  }
  g.add(at(M(new THREE.CylinderGeometry(0.018, 0.018, W + 0.3, 10).rotateZ(Math.PI / 2), mat(o.rod || "#2a2a2e", "metal", { roughness: 0.4 })), 0, 0.04, 0.03));
  return g;
}

// ---------------- REF_022 shot 39: Dad watering the lawn ----------------

// Garden hose: a tube through `points` (local space, Catmull-Rom), radius r. Lay the tail along the ground (y ~ r).
export function hoseGeometry(points, o = {}) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)))), o.segments ?? 80, o.radius ?? 0.022, 10, false); }
export function hose(o = {}) {
  const m = M(hoseGeometry(o.points || [[0, 0.8, 0], [0.3, 0.4, 0.1], [0.6, 0.03, 0.3], [2, 0.03, -1]], o), mat(o.color || "#2a5a3a", "plastic", { roughness: 0.45 }));
  const g = new THREE.Group(); g.name = "hose"; g.add(m); return g;
}

// Spray-gun nozzle: grey barrel pointing down-forward (-Y tilted to +Z by `tilt` deg), a grip and trigger behind it.
// Origin at the barrel's back end (where the hose joins); userData.tip = the spray origin in local space.
export function hoseNozzle(o = {}) {
  const g = new THREE.Group(); g.name = "hoseNozzle"; const L = o.length ?? 0.2, t = (o.tilt ?? 25) * Math.PI / 180;
  const metal = mat(o.color || "#8a8e94", "metal", { roughness: 0.35, metalness: 0.6 }), dark = mat("#3a3c40", "plastic", { roughness: 0.5 });
  const b = new THREE.Group(); b.rotation.x = Math.PI - t; g.add(b);   // barrel along local +Y turned to point DOWN, tipped `tilt` deg toward the camera (+Z)
  b.add(at(M(new THREE.CylinderGeometry(0.018, 0.022, L, 14), metal), 0, L / 2, 0));
  b.add(at(M(new THREE.CylinderGeometry(0.03, 0.026, 0.035, 16), dark), 0, L + 0.012, 0));
  b.add(at(M(rb(0.035, 0.11, 0.03, 0.008), metal), 0, 0.04, -0.05));
  const tip = new THREE.Vector3(0, L + 0.03, 0).applyEuler(b.rotation); g.userData.tip = tip.toArray();
  g.userData.grip = new THREE.Vector3(0, 0.04, -0.05).applyEuler(b.rotation).toArray();  // the pistol grip: lands in the fist when held
  g.userData.hoseEnd = new THREE.Vector3(0, -0.02, -0.05).applyEuler(b.rotation).toArray();  // the hose leaves the grip's butt (tether socket)
  return g;
}

// Water spray: `n` thin translucent streaks fanning from the origin along `dir` to a spread of `spread` m over `length` m,
// slight droop. Static (the camera's motion blur and the grade do the rest).
export function waterSpray(o = {}) {
  const g = new THREE.Group(); g.name = "waterSpray"; const r = rng(o.seed ?? 7), n = o.n ?? 40, L = o.length ?? 0.8, sp = o.spread ?? 0.12;
  const dir = new THREE.Vector3(...(o.dir || [0, -1, 0.25])).normalize();
  const m = new THREE.MeshBasicMaterial({ color: o.color || "#e8f2f8", transparent: true, opacity: o.opacity ?? 0.35, depthWrite: false });
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, q = Math.sqrt(r()) * sp, end = dir.clone().multiplyScalar(L * r.range(0.85, 1.05));
    end.x += Math.cos(a) * q; end.z += Math.sin(a) * q * 0.6;
    const len = end.length(), s = M(new THREE.CylinderGeometry(o.width ?? 0.004, o.width ?? 0.004, len, 4, 1, true), m, false, false);
    s.quaternion.setFromUnitVectors(up, end.clone().normalize()); s.position.copy(end.clone().multiplyScalar(0.5)); s.renderOrder = 3; g.add(s);
  }
  return g;
}

// Coffee mug: white cylinder, a rim, a side handle (+X). Origin at the base centre.
export function mug(o = {}) {
  const g = new THREE.Group(); g.name = "mug"; const r = o.radius ?? 0.05, h = o.height ?? 0.1, m = mat(o.color || "#f4f4f2", "plastic", { roughness: 0.3 });
  g.add(at(M(new THREE.CylinderGeometry(r, r * 0.95, h, 24), m), 0, h / 2, 0));
  g.add(at(M(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.004, 24), mat(o.fill || "#5a3a24", "plastic", { roughness: 0.2 })), 0, h - 0.008, 0));
  const hd = M(new THREE.TorusGeometry(h * 0.28, r * 0.16, 8, 16, Math.PI), m); hd.rotation.z = -Math.PI / 2; hd.position.set(r, h * 0.52, 0); g.add(hd);
  g.userData.grip = [r + h * 0.2, h * 0.52, 0];  // fingers through the handle
  return g;
}
