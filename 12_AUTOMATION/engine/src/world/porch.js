// Front-porch set (REF_022 shots 4-9): lap-siding wall with a working front door that swings inward, a warm lit
// hallway behind it, plank deck, doormat, topiary pots, wall lantern and a side window.
// Coordinates: the siding face is the plane z = 0, the deck top is y = 0, the street is toward +Z.
// Animated parts (driven by spec.tracks): door.open (0..1 = 0..100 deg inward), door.bolt (deadbolt slot angle, deg).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mat, emissive, woodTex } from "../core/materials.js";
import * as P from "./props.js";

const rb = (w, h, d, r = 0.02, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
function M(geo, m, cast = true, receive = true) { const x = new THREE.Mesh(geo, m); x.castShadow = cast; x.receiveShadow = receive; return x; }
function at(o, x, y, z) { o.position.set(x, y, z); return o; }

export const PORCH = { doorW: 0.98, doorH: 2.0, casing: 0.13, wallH: 2.3, deckD: 1.8, wallT: 0.16 };  // REF_022 door leaf measured 2.0:1 (blue mask, shot 9); trim 0.13 (the knob close-ups show a wide white jamb); low porch ceiling: REF_022 wide shows it just above the door

// Lap siding: real overlapping boards (each tilted so its lower edge stands proud) -> deep shadow lines like REF_022.
function sidingPanel(w, h, color, board = 0.27) {
  const g = new THREE.Group(), m = mat(color, "paint", { roughness: 0.8 });
  const n = Math.ceil(h / board);
  for (let i = 0; i < n; i++) {
    const b = M(rb(w, board + 0.02, 0.035, 0.008, 2), m); b.position.set(0, i * board + board / 2, 0.02);
    b.rotation.x = -0.2; g.add(b);                      // bottom edge kicks out ~2 cm
  }
  return g;
}

function brass() { return mat("#bc9c74", "metal", { roughness: 0.3, metalness: 0.55, clearcoat: 0.4 }); }  // pale gold, not copper

// Door leaf, hinge at the group origin (left edge as seen from the porch), leaf extends +X. Front face toward +Z.
export function frontDoor(color = "#5296ee", panel = "upper") {
  const { doorW: w, doorH: h } = PORCH;  const k = h / 2.18;  // hardware heights scale with the leaf (measured fractions of REF_022 door height)
  const hinge = new THREE.Group(); hinge.name = "frontDoor";
  const paint = mat(color, "paint", { roughness: 0.78 });   // satin, not gloss: the open leaf must not mirror the hall light
  const leaf = M(rb(w, h, 0.05, 0.012), paint); leaf.position.set(w / 2, h / 2, 0); hinge.add(leaf);
  // raised panel mouldings (upper tall panel, lower panel) on both faces
  const mould = mat(color, "paint", { roughness: 0.72 });
  const frame = (cx, cy, pw, ph, z) => {
    const t = 0.035, d = 0.018;
    for (const [x, y, ww, hh] of [[cx, cy + ph / 2, pw, t], [cx, cy - ph / 2, pw, t], [cx - pw / 2, cy, t, ph], [cx + pw / 2, cy, t, ph]])
      hinge.add(at(M(rb(ww, hh, d, 0.006, 2), mould, false), x, y, z));
  };
  // panel "upper": one tall upper panel, plain below (no rail in the bolt close-up); "tall": REF_022 shot 11 wide shows one
  // moulded panel nearly the whole leaf (0.82 m x 1.77 m), the knob just inside its edge
  for (const z of [0.03, -0.03]) { if (panel === "tall") frame(w / 2, 0.965, 0.82, 1.77, z); else frame(w / 2, 1.43 * k, 0.64, 1.02 * k, z); }  // REF_022: one tall upper panel, plain below (no rail in the bolt close-up)
  // hardware on the latch side: tall rounded back plate with knob and keyhole, deadbolt rosette above, peephole
  const B = brass(), dark = mat("#1a120c", "plastic", { roughness: 0.6 });
  const hx = w - 0.13;  // REF_022 hardware is chunky (stylised): 0.13 x 0.3 m plate, 0.105 m knob, 0.13 m deadbolt
  const side = (z, sgn) => {
    hinge.add(at(M(rb(0.13, 0.3, 0.016, 0.022, 3), B), hx, 0.94 * k, z));
    const neck = M(new THREE.CylinderGeometry(0.02, 0.03, 0.05, 20).rotateX(Math.PI / 2), B); hinge.add(at(neck, hx, 1.0 * k, z + sgn * 0.03));
    hinge.add(at(M(new THREE.SphereGeometry(0.052, 32, 20), B), hx, 1.0 * k, z + sgn * 0.075));
    // keyhole: round top + tapered slot
    const kh = new THREE.Shape(); kh.absarc(0, 0.012, 0.013, 0, Math.PI * 2, false);
    const sl = new THREE.Shape(); sl.moveTo(-0.006, 0.006); sl.lineTo(0.006, 0.006); sl.lineTo(0.011, -0.032); sl.lineTo(-0.011, -0.032); sl.closePath();
    for (const s of [kh, sl]) { const km = M(new THREE.ShapeGeometry(s), dark, false); km.position.set(hx, 0.84 * k, z + sgn * 0.0085); if (sgn < 0) km.rotation.y = Math.PI; hinge.add(km); }
  };
  side(0.031, 1); side(-0.031, -1);
  // deadbolt (front): rosette + cylinder face + rotating slot group
  const rose = M(new THREE.CylinderGeometry(0.06, 0.065, 0.018, 40).rotateX(Math.PI / 2), B); hinge.add(at(rose, hx, 1.25 * k, 0.034));
  const cyl = M(new THREE.CylinderGeometry(0.04, 0.04, 0.014, 40).rotateX(Math.PI / 2), mat("#a8874e", "metal", { roughness: 0.35, metalness: 0.55 })); hinge.add(at(cyl, hx, 1.25 * k, 0.045));
  const bolt = new THREE.Group(); bolt.position.set(hx, 1.25 * k, 0.0525); hinge.add(bolt);
  const slot = M(new THREE.PlaneGeometry(0.009, 0.05), dark, false); bolt.add(slot);
  const slotTop = M(new THREE.CircleGeometry(0.009, 16), dark, false); slotTop.position.y = 0.012; bolt.add(slotTop); slotTop.visible = false;
  hinge.add(at(M(rb(0.09, 0.09, 0.016, 0.02), B), hx, 1.25 * k, -0.034));
  // peephole
  hinge.add(at(M(new THREE.TorusGeometry(0.012, 0.005, 8, 20), B), w / 2, 1.62 * k, 0.03));
  hinge.add(at(M(new THREE.CircleGeometry(0.012, 16), dark, false), w / 2, 1.62 * k, 0.029));
  hinge.userData.set = (k, v) => {
    if (k === "open") hinge.rotation.y = THREE.MathUtils.degToRad(100 * v);
    if (k === "bolt") { bolt.rotation.z = THREE.MathUtils.degToRad(v); }
    if (k === "keyhole") slotTop.visible = v > 0.5;
  };
  hinge.userData.parts = { knob: [hx, 1.0 * k], bolt: [hx, 1.25 * k] };
  return hinge;
}

// The whole set. Returns { group, door, anchors }.
export function porchSet(opts = {}) {
  const g = new THREE.Group(); g.name = "porch";
  const { doorW, doorH, casing, wallH, deckD, wallT } = PORCH;
  const sidingColor = opts.siding || "#ddc5a6"  /* measured REF_022: warm sand beige (blue ~0.56 of red), not orange, not pink */, trim = mat("#f6efe6", "paint", { roughness: 0.6 });
  const halfW = opts.halfWidth ?? 4.2, ox = doorW / 2 + casing;
  // siding: left, right and over the door
  const L = sidingPanel(halfW - ox, wallH, sidingColor); L.position.set(-(ox + halfW) / 2, 0, 0); g.add(L);
  const R = sidingPanel(halfW - ox, wallH, sidingColor); R.position.set((ox + halfW) / 2, 0, 0); g.add(R);
  const T = sidingPanel(ox * 2, wallH - doorH - casing, sidingColor); T.position.set(0, doorH + casing, 0); g.add(T);
  // wall body behind the siding (and the depth of the door opening)
  const body = mat("#d9c6b0", "paint");
  g.add(at(M(rb(halfW - ox, wallH, wallT, 0.005), body), -(ox + halfW) / 2, wallH / 2, -wallT / 2));
  g.add(at(M(rb(halfW - ox, wallH, wallT, 0.005), body), (ox + halfW) / 2, wallH / 2, -wallT / 2));
  g.add(at(M(rb(ox * 2, wallH - doorH, wallT, 0.005), body), 0, (wallH + doorH) / 2, -wallT / 2));
  // casing (proud of the siding) + jambs lining the opening
  g.add(at(M(rb(casing, doorH + casing, 0.07, 0.015), trim), -(doorW / 2 + casing / 2), (doorH + casing) / 2, 0.06));
  g.add(at(M(rb(casing, doorH + casing, 0.07, 0.015), trim), doorW / 2 + casing / 2, (doorH + casing) / 2, 0.06));
  g.add(at(M(rb(doorW + casing * 2 + 0.06, casing + 0.02, 0.08, 0.015), trim), 0, doorH + casing / 2, 0.065));
  for (const sx of [-1, 1]) g.add(at(M(rb(0.03, doorH, wallT + 0.06, 0.005), trim), sx * (doorW / 2 + 0.015), doorH / 2, -wallT / 2 + 0.01));
  g.add(at(M(rb(doorW + 0.06, 0.03, wallT + 0.06, 0.005), trim), 0, doorH + 0.015, -wallT / 2 + 0.01));
  g.add(at(M(rb(doorW + 0.1, 0.03, wallT + 0.1, 0.005), mat("#d8cbb8", "paint")), 0, 0.015, -wallT / 2 + 0.02));  // threshold
  // the door: hinge on the left jamb, closed leaf sits in the opening just behind the casing
  const door = frontDoor(opts.doorColor, opts.doorPanel);
  door.position.set(-doorW / 2, 0.005, -0.045); g.add(door);
  // hallway behind: warm cream walls, wood floor, ceiling, a far wall with a picture
  const hall = mat("#f7d9a8", "paint", { roughness: 0.9 }), HD = 3.4, HW = 2.6;
  g.add(at(M(rb(HW, wallH, 0.1), hall), 0, wallH / 2, -HD));
  for (const sx of [-1, 1]) g.add(at(M(rb(0.1, wallH, HD), hall), sx * HW / 2, wallH / 2, -HD / 2));
  g.add(at(M(rb(HW, 0.1, HD), mat("#fbeedd", "paint")), 0, wallH - 0.05, -HD / 2));
  const fl = M(new THREE.PlaneGeometry(HW, HD), mat("#ffffff", "wood", { map: woodTex("#b98256") })); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.002, -HD / 2); g.add(fl);
  g.add(at(M(rb(HW, 0.12, 0.03), trim), 0, 0.06, -HD + 0.07));
  const hl = new THREE.PointLight("#ffcf8f", opts.hallLight ?? 34, 9, 1.5); hl.position.set(0.45, wallH - 0.45, -1.7)  /* deeper + right: lights the hall, not the open leaf */; g.add(hl);
  // deck: planks running toward the street, thick front edge, one step down
  const wood = mat("#ffffff", "wood", { map: woodTex("#cfa786"), roughness: 0.75 });  // measured shot 4 deck: muted tan-brown, wide boards
  const nP = Math.round((halfW * 2) / 0.28);
  for (let i = 0; i < nP; i++) g.add(at(M(rb(0.27, 0.08, deckD, 0.012, 2), wood), -halfW + 0.14 + i * 0.28, -0.04, deckD / 2));
  g.add(at(M(rb(halfW * 2, 0.18, 0.34, 0.02), wood), 0, -0.2, deckD + 0.17));      // step tread
  g.add(at(M(rb(halfW * 2, 0.2, deckD, 0.01), mat("#7a5238", "wood")), 0, -0.18, deckD / 2));
  // doormat
  g.add(at(M(rb(1.15, 0.025, 0.62, 0.012), mat("#7d5a4e", "fabric", { roughness: 1 })), 0, 0.012, 0.52));
  // porch ceiling + beam (blue-grey, catches the sky)
  const roof = new THREE.Group(); g.add(roof);
  const ov = 0.7;  // REF_022 wide: the roof overhangs the deck, deep beam + soffit fill the top of frame
  roof.add(at(M(rb(halfW * 2, 0.08, deckD + ov), mat("#8c7468", "paint", { roughness: 1 })), 0, wallH + 0.04, (deckD + ov) / 2));  // soffit reads dark tan in the wide, never hot
  roof.add(at(M(rb(halfW * 2, 0.5, 0.22), mat("#a07f72", "paint", { roughness: 0.8 })), 0, wallH - 0.21, deckD + ov - 0.11));  // fascia beam (measured 130,94,85)
  // window right of the door (warm, curtained)
  const winX = opts.windowX ?? 1.4;
  const wf = new THREE.Group(); wf.position.set(winX, 1.55, 0.04); g.add(wf);
  wf.add(M(rb(0.95, 1.35, 0.1, 0.02), trim));
  wf.add(at(M(new THREE.PlaneGeometry(0.75, 1.15), emissive("#ffd9a0", 0.75), false), 0, 0, 0.051));
  for (const s of [-1, 1]) wf.add(at(M(rb(0.16, 1.12, 0.02, 0.006), mat("#f2e6d4", "fabric")), s * 0.29, 0, 0.065));
  wf.add(at(M(rb(0.04, 1.15, 0.05, 0.006), trim), 0, 0, 0.07)); wf.add(at(M(rb(0.75, 0.04, 0.05, 0.006), trim), 0, 0.1, 0.07));
  wf.add(at(M(rb(1.1, 0.07, 0.18, 0.01), trim), 0, -0.71, 0.06));
  // wall lantern left of the door (black cage, warm glass)
  const lan = new THREE.Group(); lan.position.set(opts.lanternX ?? -0.92, 1.85, 0.05);  /* REF_022 wide: lantern just inside the left edge */ g.add(lan);
  const iron = mat("#1e1e22", "metal", { roughness: 0.5, metalness: 0.5 });
  lan.add(at(M(rb(0.06, 0.2, 0.05, 0.01), iron), 0, 0.02, 0.02));
  lan.add(at(M(rb(0.05, 0.05, 0.16, 0.01), iron), 0, 0.12, 0.1));
  lan.add(at(M(new THREE.CylinderGeometry(0.075, 0.1, 0.24, 4, 1).rotateY(Math.PI / 4), emissive("#ffc27a", 1.4)), 0, -0.02, 0.18));
  for (const [x, z] of [[-0.07, 0.11], [0.07, 0.11], [-0.07, 0.25], [0.07, 0.25]]) lan.add(at(M(rb(0.018, 0.26, 0.018, 0.004), iron), x, -0.02, z));
  lan.add(at(M(new THREE.ConeGeometry(0.13, 0.1, 4).rotateY(Math.PI / 4), iron), 0, 0.15, 0.18));
  lan.add(at(M(rb(0.16, 0.025, 0.16, 0.005), iron), 0, -0.145, 0.18));
  const ll = new THREE.PointLight("#ffc07a", 1.2, 5, 1.8); ll.position.set(0, -0.02, 0.3); lan.add(ll);
  // porch light: warm key from the ceiling in front of the door (REF_022's porch reads golden)
  const key = new THREE.PointLight("#ffd5a6", opts.keyLight ?? 13, 12, 1.4); key.position.set(0.5, wallH - 0.15, deckD - 0.2);  /* under the low porch ceiling: a pool at the door, neutral siding beyond */ key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.002; g.add(key);
  // warm spill out of the open doorway: rims whoever stands on the porch (REF_022 hair and shoulders glow from behind)
  const spill = new THREE.PointLight("#ffc98a", opts.spillLight ?? 4, 5, 1.6); spill.position.set(0, 1.7, -0.2); g.add(spill);
  // front fill from the street side: REF_022 faces and the door read bright and warm, never backlit
  const fill = new THREE.PointLight("#ffe2c4", opts.fillLight ?? 4.5, 14, 1.2)  /* shot 5 faces measured 30% hot at 9 */; fill.position.set(-0.4, 1.5, 5.5); g.add(fill);
  // topiary pots both sides of the door
  for (const sx of opts.pots ?? [-1, 1]) {   // opts.pots: which sides get a pot (REF_022 shot 11 shows only the left one)
    const pot = new THREE.Group(); pot.position.set(sx * (opts.potX ?? 1.0), 0, 0.42); g.add(pot);
    pot.add(at(M(new THREE.CylinderGeometry(0.22, 0.17, 0.36, 24), mat("#b8643a", "plastic", { roughness: 0.7 })), 0, 0.18, 0));
    pot.add(at(M(new THREE.TorusGeometry(0.21, 0.025, 8, 24).rotateX(Math.PI / 2), mat("#a95a33", "plastic")), 0, 0.36, 0));
    const leaf = mat("#4f8a45", "foliage", { roughness: 0.85 });
    const bush = M(new THREE.IcosahedronGeometry(0.3, 3), leaf); bush.position.y = 0.62; g.userData; pot.add(bush);
    // bumpy topiary surface: little leaf clumps
    for (let k = 0; k < 26; k++) { const a = k * 2.399, y = 1 - (k / 25) * 1.6, r = Math.sqrt(Math.max(0, 1 - y * y)); pot.add(at(M(new THREE.IcosahedronGeometry(0.085, 1), leaf), Math.cos(a) * r * 0.27, 0.62 + y * 0.27, Math.sin(a) * r * 0.27)); }
  }
  const anchors = {
    door_center: [0, 0, 0.0], doorway_in: [0.05, 0, -0.55], mat: [0, 0.012, 0.6], porch_front: [0, 0, 1.4],
    knob: [-doorW / 2 + door.userData.parts.knob[0], door.userData.parts.knob[1], 0.0], deadbolt: [-doorW / 2 + door.userData.parts.bolt[0], door.userData.parts.bolt[1], 0.0],
  };
  return { group: g, door, anchors, named: { porch_roof: roof } };
}
