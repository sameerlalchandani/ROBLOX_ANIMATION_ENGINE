// Programmatic character builder: blocky-stylized humanoid with a 15-joint rig, procedural face, hair, clothing and accessories.
// Every character is fully described by a JSON config (see 04_CHARACTER_LIBRARY/schema/character.schema.json).
import * as THREE from "three";
import * as P from "../world/props.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as SDF from "./sdf.js";
import { sculptHair, SCULPTED } from "./hairSculpt.js";
import { mat, plaidTex, stripeTex, garmentFront, starTex, knitTex, dotTex, moonTex, gamepadTex } from "../core/materials.js";
import { FaceRig } from "./FaceRig.js";
import { rng } from "../core/util.js";

const BUILDS = {
  slim: { torsoW: 0.44, torsoD: 0.24, armW: 0.18, legW: 0.2, scale: 1.0 },
  average: { torsoW: 0.5, torsoD: 0.27, armW: 0.2, legW: 0.22, scale: 1.0 },
  broad: { torsoW: 0.6, torsoD: 0.31, armW: 0.23, legW: 0.25, scale: 1.04 },
  round: { torsoW: 0.6, torsoD: 0.4, armW: 0.22, legW: 0.24, scale: 1.0, belly: true },
  child: { torsoW: 0.42, torsoD: 0.24, armW: 0.17, legW: 0.19, scale: 0.78, bigHead: 1.12 },
  // classic blocky proportions (REF_022 kid): torso wider than the head and as long as the legs, thick limbs
  // measured REF_022 shots 5/9: head+hair 0.85 of torso width, arms exactly torso length ending in a flush skin block
  classic_child: { torsoW: 0.58, torsoD: 0.29, armW: 0.27, legW: 0.28, scale: 0.78, torsoH: 0.62, pelvisH: 0.1, legUp: 0.3, legLo: 0.27, armUp: 0.28, armLo: 0.24, handH: 0.1, bigHead: 0.9 },
  classic_adult: { torsoW: 0.6, torsoD: 0.3, armW: 0.28, legW: 0.29, scale: 0.78, torsoH: 0.64, pelvisH: 0.1, legUp: 0.35, legLo: 0.32, armUp: 0.3, armLo: 0.27, handH: 0.1, bigHead: 0.82 },  // REF_022 pyjama parents: same blocks, ~1.27x the kid
  baby: { torsoW: 0.46, torsoD: 0.34, armW: 0.13, legW: 0.2, scale: 0.78, torsoH: 0.46, pelvisH: 0.08, legUp: 0.2, legLo: 0.17, armUp: 0.21, armLo: 0.18, handH: 0.09, bigHead: 1.85 },  // REF_022 shot 11 (measured; head 67 px vs stroller 150 px wide at 15.10): torso 0.73 of the head wide, arms+torso 1.1 heads
};
const HEADS = {
  block: { w: 0.42, h: 0.44, d: 0.4, r: 0.1 },
  baby: { w: 0.42, h: 0.49, d: 0.42, r: 0.12 },  // REF_022 shot 11: the baby's block head is ~1.15x taller than wide
  tall: { w: 0.39, h: 0.5, d: 0.39, r: 0.1 },
  wide: { w: 0.48, h: 0.42, d: 0.42, r: 0.11 },
  round: { w: 0.43, h: 0.45, d: 0.42, r: 0.17 },
};

const geoCache = new Map();
// Edge softness for every character block (REF_022 close-ups: heads, torsos and limbs read soft-cornered, not sharp boxes).
// Set per character from body.round while it builds; 1 = the old radii.
let ROUND = 1;
function rbox(w, h, d, r) {
  r *= ROUND;
  const k = [w, h, d, r].map((x) => x.toFixed(3)).join(",");
  if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, 6, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)));
  return geoCache.get(k);
}

// toy limbs: exact radius (not scaled by body.round), so blocks keep a crisp toy bevel
function tbox(w, h, d, r) {
  const k = `t${[w, h, d, r].map((x) => x.toFixed(3)).join(",")}`;
  if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, 5, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)));
  return geoCache.get(k);
}
// hinge: a cylinder along X through a joint, radius = half the block depth, so a bent joint shows a rounded elbow, not a gap
function hinge(w, d) {
  const k = `h${w.toFixed(3)},${d.toFixed(3)}`;
  if (!geoCache.has(k)) { const g = new THREE.CylinderGeometry(d / 2 - 0.002, d / 2 - 0.002, w * 0.9, 28); g.rotateZ(Math.PI / 2); geoCache.set(k, g); }
  return geoCache.get(k);
}
// toy claw hand (REF_022 hand inserts): a thick C ring in the arm's y-z plane, the opening facing away from the wrist
function clawGeo(aw) {
  const k = `c${aw.toFixed(3)}`;
  if (!geoCache.has(k)) {
    // the arc runs round the ring leaving a gap of ~125 deg centred on -y; both ends capped with spheres (rounded fingertips)
    const R = aw * 0.36, t = aw * 0.17, gap = Math.PI * 0.7, a0 = -Math.PI / 2 + gap / 2, a1 = a0 + Math.PI * 2 - gap;
    const pts = Array.from({ length: 33 }, (_, i) => { const a = a0 + (a1 - a0) * i / 32; return new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0); });
    const parts = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, t, 18, false)];
    for (const a of [a0, a1]) { const sp = new THREE.SphereGeometry(t, 18, 12); sp.translate(Math.cos(a) * R, Math.sin(a) * R, 0); parts.push(sp); }
    const g = mergeGeometries(parts.map((x) => x.toNonIndexed()));
    g.rotateY(Math.PI / 2); g.scale(0.86, 1, 1); geoCache.set(k, g);
  }
  return geoCache.get(k);
}

function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = receive; return m;
}

export class Character {
  constructor(cfg) {
    this.cfg = cfg;
    this.id = cfg.id;
    this.root = new THREE.Group(); this.root.name = cfg.id;
    this.joints = {};
    this.rest = {};
    ROUND = cfg.body?.round ?? 1.6; try { this.build(); } finally { ROUND = 1; }
  }

  joint(name, parent, pos) {
    const j = new THREE.Group(); j.name = `${this.id}:${name}`;
    j.position.set(...pos); parent.add(j); this.joints[name] = j; this.rest[name] = j.position.clone();
    return j;
  }

  build() {
    const c = this.cfg;
    const B = { ...BUILDS[c.body?.build || "average"], ...(c.body?.dims || {}) };  // body.dims: per-cast proportions (REF_022 Dad: shoulders wider than the window)
    const H = { ...HEADS[c.body?.head || "block"] };
    const s = (c.body?.height || 1) * B.scale;
    const hs = c.body?.bigHead ?? B.bigHead ?? 1;  // per-cast override: REF_022 Kevin's head is near torso width
    const skin = mat(c.skin || "#f2c9a0", "skin");
    const top = c.outfit?.top || { color: "#3c78d8" };
    const bottom = c.outfit?.bottom || { color: "#334", style: "pants" };
    const shoes = mat(c.outfit?.shoes?.color || "#f5f5f5", "rubber");
    const socks = c.outfit?.socks ? mat(c.outfit.socks, "fabric") : skin;

    // garment materials
    let topMap = null;
    if (top.pattern === "plaid") topMap = plaidTex(top.color, top.patternColor || "#1d6f6b", "#ffffff", 4);
    else if (top.pattern === "stripes") topMap = stripeTex(top.color, top.patternColor || "#ffffff", top.density || 6);
    else if (top.pattern === "stars") topMap = starTex(top.color, top.patternColor || "#ffffff", top.density || 5);
    else if (top.pattern === "dots") topMap = dotTex(top.color, top.patternColor || "#ffffff", top.density || 6);
    else if (top.pattern === "moons") topMap = moonTex(top.color, top.patternColor || "#f0c850", top.density || 5);
    else if (top.pattern === "gamepads") topMap = gamepadTex(top.color, top.patternColor || "#1e3a24", top.density || 4);
    else if (top.pattern === "vstripes") topMap = stripeTex(top.color, top.patternColor || "#ffffff", top.density || 6, true);
    else if (top.pattern === "knit") topMap = knitTex(top.color);
    const topMat = topMap ? mat("#ffffff", "fabric", { map: topMap }) : mat(top.color, "fabric");
    const frontStyle = ["cloud", "cardigan", "hoodie", "zip", "tee_graphic", "dress", "collar", "sari"].includes(top.style) ? top.style : null;
    const topFront = frontStyle ? mat("#ffffff", "fabric", { map: garmentFront(top.color, frontStyle, top.accent || "#ffffff", top.inner || "#f4f1ea") }) : topMat;
    const torsoMats = [topMat, topMat, topMat, topMat, top.pattern ? topMat : topFront, topMat];
    // limbs are narrower than the torso, so a print needs fewer repeats per face to keep the same printed size;
    // stripes instead keep their pitch along the length (REF_022 Kevin: one stripe width on chest, sleeves and legs)
    const limbDensity = (d) => Math.max(2, Math.round((d || 5) * 0.45));
    const tH = B.torsoH ?? 0.46;
    const printMat = (g, part, len) => {
      if (g.pattern === "stars") return mat("#ffffff", "fabric", { map: starTex(g.color, g.patternColor || "#ffffff", part === "torso" ? g.density || 5 : limbDensity(g.density)) });
      if (g.pattern === "gamepads") return mat("#ffffff", "fabric", { map: gamepadTex(g.color, g.patternColor || "#1e3a24", part === "torso" ? g.density || 4 : limbDensity(g.density || 4)) });
      if (g.pattern === "moons") return mat("#ffffff", "fabric", { map: moonTex(g.color, g.patternColor || "#f0c850", part === "torso" ? g.density || 5 : limbDensity(g.density || 5)) });
      if (g.pattern === "dots") return mat("#ffffff", "fabric", { map: dotTex(g.color, g.patternColor || "#ffffff", part === "torso" ? g.density || 6 : limbDensity(g.density || 6)) });
      if (g.pattern === "vstripes") return mat("#ffffff", "fabric", { map: stripeTex(g.color, g.patternColor || "#ffffff", part === "torso" ? g.density || 6 : limbDensity(g.density || 6), true) });
      if (g.pattern === "stripes") return mat("#ffffff", "fabric", { map: stripeTex(g.color, g.patternColor || "#ffffff", Math.max(2, Math.round((g.density || 6) * (len ?? tH) / tH))) });
      return null;
    };
    const bottomMat = printMat(bottom, "torso") || mat(bottom.color, "fabric");
    const sleeveMat = printMat(top, "limb", B.armUp ?? 0.3) || topMat;
    const legMat = printMat(bottom, "limb", B.legUp ?? 0.4) || bottomMat;
    const sleeveLong = (top.sleeves || "short") === "long";
    const legLong = !["shorts", "skirt"].includes(bottom.style || "pants");

    // dimensions
    const legUp = (B.legUp ?? 0.4) * s, legLo = (B.legLo ?? 0.36) * s, footH = 0.09 * s;
    const pelvisH = (B.pelvisH ?? 0.16) * s, torsoH = (B.torsoH ?? 0.46) * s;
    const tw = B.torsoW * s, td = B.torsoD * s, aw = B.armW * s, lw = B.legW * s;
    const armUp = (B.armUp ?? 0.3) * s, armLo = (B.armLo ?? 0.27) * s;
    const hw = H.w * s * hs, hh = H.h * s * hs, hd = H.d * s * hs;
    this.dims = { legUp, legLo, footH, pelvisH, torsoH, tw, td, aw, lw, armUp, armLo, hw, hh, hd, height: legUp + legLo + footH + pelvisH + torsoH + 0.05 * s + hh };

    const R = this.root;
    const hipsY = legUp + legLo + footH;
    const hips = this.joint("hips", R, [0, hipsY, 0]);
    // pelvis
    const pelvis = mesh(rbox(tw * 0.96, pelvisH, td * 0.98, 0.05 * s), legMat);
    pelvis.position.y = pelvisH / 2 - 0.02 * s; hips.add(pelvis);
    if (bottom.style === "sari") {  // ankle-length sari skirt with a woven border; the legs walk inside it (VIDEO_002 Meera)
      const L = legUp + legLo + footH * 0.4, sk = mesh(new THREE.CylinderGeometry(tw * 0.56, tw * 0.7, L, 22), bottomMat); sk.scale.z = td / tw * 1.45; sk.position.y = -L / 2 + pelvisH * 0.4; hips.add(sk);
      const bd = mesh(new THREE.CylinderGeometry(tw * 0.705, tw * 0.71, 0.05 * s, 22), mat(bottom.border || top.accent || "#e8b82a", "fabric")); bd.scale.z = td / tw * 1.45; bd.position.y = -L + pelvisH * 0.4 + 0.03 * s; hips.add(bd);
    }
    if (bottom.style === "skirt") { const sk = mesh(new THREE.CylinderGeometry(tw * 0.55, tw * 0.75, legUp * 0.75, 20), bottomMat); sk.scale.z = td / tw * 1.3; sk.position.y = -legUp * 0.3; hips.add(sk); }

    const waist = this.joint("waist", hips, [0, pelvisH, 0]);
    const chest = this.joint("chest", waist, [0, 0, 0]);
    const torso = mesh(rbox(tw, torsoH, td, 0.06 * s), torsoMats);
    torso.position.y = torsoH / 2; chest.add(torso);
    if (top.buttons) {  // pyjama front: a column of round buttons down the centre (REF_022 Kevin)
      const bm = mat(top.buttonColor || "#f4f1ea", "plastic", { roughness: 0.5 });
      for (let k = 0; k < top.buttons; k++) { const b = mesh(new THREE.CylinderGeometry(0.018 * s, 0.018 * s, 0.012 * s, 14).rotateX(Math.PI / 2), bm); b.position.set(0, torsoH * (0.84 - k * 0.68 / Math.max(1, top.buttons - 1)), td / 2 + 0.006 * s); chest.add(b); }
    }
    if (B.belly) { const belly = mesh(new THREE.SphereGeometry(tw * 0.4, 24, 16), topMat); belly.scale.set(1, 0.72, 0.32); belly.position.set(0, torsoH * 0.3, td * 0.36); chest.add(belly); }
    if (top.style === "sari") {  // the pallu: over the left shoulder and down the back
      const pm = mat(top.pallu || bottom.color || top.color, "fabric"), bm = mat(top.accent || "#e8b82a", "fabric");
      const sh = mesh(rbox(tw * 0.34, 0.035 * s, td * 1.12, 0.012 * s), pm); sh.position.set(tw * 0.28, torsoH + 0.005 * s, 0); chest.add(sh);
      const bk = mesh(rbox(tw * 0.36, torsoH * 1.25, 0.03 * s, 0.012 * s), pm); bk.position.set(tw * 0.26, torsoH * 0.4, -td / 2 - 0.016 * s); chest.add(bk);
      const be = mesh(rbox(tw * 0.37, 0.045 * s, 0.035 * s, 0.01 * s), bm); be.position.set(tw * 0.26, torsoH * 0.4 - torsoH * 0.6, -td / 2 - 0.02 * s); chest.add(be);
    }
    if (top.style === "hoodie") { const hood = mesh(rbox(tw * 0.8, 0.12 * s, td * 0.5, 0.05 * s), topMat); hood.position.set(0, torsoH - 0.02 * s, -td * 0.42); chest.add(hood); }
    if (top.style === "collar") {
      const col = mesh(rbox(tw * 0.42, 0.03 * s, td * 0.5, 0.012 * s), mat(top.inner || "#f4f1ea", "fabric"));
      col.position.set(0, torsoH - 0.005 * s, td * 0.22); chest.add(col);
    }
    if (!["sari", "dress", "cloud", "hoodie"].includes(top.style) && top.hem !== false) {  // 12 Dec detail: shirt bottom hem and a ribbed crew neck
      const hm = mesh(tbox(tw * 1.014, 0.036 * s, td * 1.02, 0.014 * s), torsoMats[0]); hm.position.y = 0.018 * s; chest.add(hm);
      if (!["collar", "cardigan", "zip"].includes(top.style)) {
        const rib = mesh(new THREE.TorusGeometry(1, 0.11, 10, 40).rotateX(Math.PI / 2), mat(top.neckColor || "#" + new THREE.Color(top.color || "#888888").multiplyScalar(0.82).getHexString(), "fabric"));
        rib.scale.set(H.w * s * hs * 0.34, 0.12 * s, H.d * s * hs * 0.3); rib.position.set(0, torsoH + 0.002 * s, 0.01 * s); chest.add(rib);
      }
    }
    this.torsoMesh = torso;

    // neck + head
    const neck = this.joint("neck", chest, [0, torsoH, 0]);
    // no visible neck (references): the head sits straight on the torso; the joint stays for animation
    // newer reference style (REF_022) shows a short skin neck; older refs have none
    const hasNeck = c.body?.neck ?? B.neck; const neckH = hasNeck ? 0.055 * s : 0.008 * s;
    if (hasNeck) { const nk = mesh(new THREE.CylinderGeometry(hw * 0.24, hw * 0.27, neckH + 0.03 * s, 20), skin); nk.position.y = neckH / 2 - 0.01 * s; neck.add(nk); }
    const head = this.joint("head", neck, [0, neckH, 0]);
    const paintFH = c.facialHair && c.facialHair.mode !== "mesh" && ["stubble", "beard", "mustache"].includes(c.facialHair.style);
    this.face = new FaceRig({ skin: c.skin || "#f2c9a0", ...(c.face || {}), ...(paintFH ? { facialHair: c.facialHair } : {}) });
    this._paintedFH = paintFH;
    const faceMat = mat("#ffffff", "skin", { map: this.face.texture });
    this.headR = H.r * s * hs;
    const headM = mesh(rbox(hw, hh, hd, H.r * s * hs), [skin, skin, skin, skin, faceMat, skin]);
    headM.position.y = hh / 2; head.add(headM);
    this.headMesh = headM; this.headCenter = new THREE.Vector3(0, hh / 2, 0);
    // face canvas must carry skin background because it maps onto the whole front face
    this._wrapFaceBackground();
    // nose
    const noseStyle = c.face?.nose || (c.face?.style === "classic" ? "none" : "button");
    if (noseStyle !== "none") {
      const nose = mesh(noseStyle === "block" ? rbox(0.07 * s * hs, 0.08 * s * hs, 0.06 * s, 0.025 * s) : new THREE.SphereGeometry(0.038 * s * hs, 18, 12), skin);
      if (noseStyle !== "block") nose.scale.set(1, 0.95, 0.8);
      nose.position.set(0, hh * 0.43, hd / 2 + 0.012 * s); head.add(nose);
    }
    // ears
    if (c.face?.ears ?? c.face?.style !== "classic") for (const sx of [-1, 1]) { const ear = mesh(new THREE.SphereGeometry(0.045 * s * hs, 12, 10), skin); ear.scale.set(0.45, 1, 0.8); ear.position.set(sx * hw / 2, hh * 0.47, 0); head.add(ear); }
    const nHead = head.children.length;
    this.buildHair(head, c.hair || { style: "crop", color: "#3a2618" }, hw, hh, hd, s * hs);
    // hair never shadows the face: REF_022 faces stay fully lit under a steep porch key (the fringe read as a dark mask)
    head.children.slice(nHead).forEach((o) => o.traverse((x) => { if (x.isMesh) x.castShadow = false; }));
    this.buildFacialHair(head, c.facialHair, hw, hh, hd, s * hs);

    // arms; this.grip[side] = the fist centre in wrist-joint space (where a held prop's userData.grip lands)
    const shoulderY = torsoH - 0.06 * s; this.grip = {};
    const toy = (c.body?.limbs ?? "toy") === "toy" && !(c.hands === "fingers" && c.allowFingers); this.handSets = { block: [], claw: [] };  // 12 Dec: finger hands read as a lumpy fist; the sculpted C claw is the default, fingers only on explicit opt-in
    for (const [side, sx] of [["L", 1], ["R", -1]]) {
      if (toy) { this.toyArm(side, sx, chest, { s, tw, aw, armUp, armLo, torsoH, hH: (B.handH ?? 0.1) * s, skin, sleeve: sleeveMat, sleeveLong, tank: top.style === "tank", shortLen: armUp * 0.5, cuff: top.cuff ? mat(top.cuff, "fabric") : null }); if (c.accessories?.some((a) => a.type === "watch") && side === "L") { const w = mesh(tbox(aw * 1.04, 0.05 * s, aw * 1.04, 0.012 * s), mat("#2b2b2b", "plastic")); w.position.y = -armLo * 0.85; this.joints.elbowL.add(w); } continue; }
      const sh = this.joint(`shoulder${side}`, chest, [sx * (tw / 2 + aw / 2 + 0.005 * s), shoulderY, 0]);
      const upper = mesh(rbox(aw, armUp + 0.04 * s, aw, 0.05 * s), sleeveLong || top.style !== "tank" ? sleeveMat : skin);
      upper.position.y = -armUp / 2 + 0.03 * s; sh.add(upper);
      if (!sleeveLong) { const bare = mesh(rbox(aw * 0.9, armUp * 0.45, aw * 0.9, 0.045 * s), skin); bare.position.y = -armUp * 0.78; sh.add(bare); upper.scale.y = 0.62; upper.position.y = -armUp * 0.3 + 0.03 * s; }
      const el = this.joint(`elbow${side}`, sh, [0, -armUp, 0]);
      const lower = mesh(rbox(aw * 0.94, armLo, aw * 0.94, 0.05 * s), sleeveLong ? sleeveMat : skin);
      lower.position.y = -armLo / 2 + 0.01 * s; el.add(lower);
      const wr = this.joint(`wrist${side}`, el, [0, -armLo, 0]);
      // wide/medium shots in the references use plain skin box ends; "c_clip" keeps the toy claw for hand-acting inserts
      if ((c.hands || "box") === "c_clip") {
        const hand = mesh(new THREE.TorusGeometry(0.068 * s, 0.04 * s, 12, 20, Math.PI * 1.45), skin);
        hand.rotation.set(0, Math.PI / 2, Math.PI * 0.27 + Math.PI); hand.position.set(0, -0.07 * s, 0); wr.add(hand); this.grip[side] = hand.position.clone();
      } else if (c.hands === "fingers") {
        // R15-style hand. At rest the palm faces the body and the thumb points forward (+z), so fingers spread
        // front-to-back: index at the front, a three-finger block behind it, thumb on the front-inner edge.
        // Each part has its own joint; pose key hand{L,R}: {curl, index, thumb} in degrees (0 = open/straight).
        const hz = aw * 0.95, hx = aw * 0.62, ph = 0.075 * s, fl = 0.08 * s;
        const palm = mesh(rbox(hx, ph, hz, 0.02 * s), skin); palm.position.y = -ph / 2; wr.add(palm); this.grip[side] = new THREE.Vector3(0, -ph * 0.8, 0);
        const fing = this.joint(`fingers${side}`, wr, [0, -ph, -hz * 0.13]);
        const fm = mesh(rbox(hx * 0.92, fl, hz * 0.7, 0.018 * s), skin); fm.position.y = -fl / 2; fing.add(fm);
        const idx = this.joint(`index${side}`, wr, [0, -ph, hz * 0.36]);
        const im = mesh(rbox(hx * 0.9, fl * 1.35, hz * 0.24, 0.018 * s), skin); im.position.y = -fl * 0.67; idx.add(im);
        const th = this.joint(`thumb${side}`, wr, [-sx * hx * 0.25, -ph * 0.3, hz * 0.48]);
        const tm = mesh(rbox(hx * 0.5, fl * 0.8, hz * 0.26, 0.018 * s), skin); tm.position.set(0, -fl * 0.35, hz * 0.06); tm.rotation.x = 0.4; th.add(tm);
      } else {
        const hH = (B.handH ?? 0.12) * s; const hand = mesh(rbox(aw * (B.handH ? 0.94 : 0.9), hH, aw * (B.handH ? 0.94 : 0.9), 0.04 * s), skin); hand.position.set(0, B.handH ? -hH / 2 + 0.01 * s : -0.05 * s, 0); wr.add(hand); this.grip[side] = hand.position.clone();
      }
      if (c.accessories?.some((a) => a.type === "watch") && side === "L") { const w = mesh(rbox(aw * 1.02, 0.05 * s, aw * 1.02, 0.015 * s), mat("#2b2b2b", "plastic")); w.position.y = -armLo * 0.85; el.add(w); }
    }

    // legs
    for (const [side, sx] of [["L", 1], ["R", -1]]) {
      if (toy) { this.toyLeg(side, sx, hips, { s, tw, lw, legUp, legLo, footH, skin, legMat: bottom.style === "skirt" ? (c.outfit?.socks ? socks : skin) : legMat, lowMat: legLong ? legMat : skin, socks: !legLong && c.outfit?.socks ? socks : null, shorts: bottom.style === "shorts", shoes, sole: mat(c.outfit?.shoes?.sole || "#e8e8e8", "rubber"), bunny: c.outfit?.shoes?.style === "bunny" ? c.outfit.shoes : null }); continue; }
      const hip = this.joint(`hip${side}`, hips, [sx * (tw / 4 + 0.005 * s), 0.02 * s, 0]);
      const upper = mesh(rbox(lw, legUp + 0.02 * s, lw * 1.05, 0.05 * s), bottom.style === "skirt" ? (c.outfit?.socks ? socks : skin) : legMat); upper.position.y = -legUp / 2; hip.add(upper);
      const kn = this.joint(`knee${side}`, hip, [0, -legUp, 0]);
      const lower = mesh(rbox(lw * 0.95, legLo, lw, 0.05 * s), legLong ? legMat : skin); lower.position.y = -legLo / 2 + 0.01 * s; kn.add(lower);
      if (!legLong && c.outfit?.socks) { const sock = mesh(rbox(lw * 0.98, legLo * 0.35, lw * 1.03, 0.04 * s), socks); sock.position.y = -legLo * 0.8; kn.add(sock); }
      const an = this.joint(`ankle${side}`, kn, [0, -legLo, 0]);
      const foot = mesh(rbox(lw * 1.05, footH, lw * 1.55, 0.04 * s), shoes); foot.position.set(0, -footH / 2, lw * 0.22); an.add(foot);
      const sole = mesh(rbox(lw * 1.07, footH * 0.3, lw * 1.58, 0.02 * s), mat(c.outfit?.shoes?.sole || "#e8e8e8", "rubber")); sole.position.set(0, -footH * 0.88, lw * 0.22); an.add(sole);
      if (c.outfit?.shoes?.style === "bunny") this.bunnySlipper(an, lw, footH, s, c.outfit.shoes);
    }

    for (const a of c.accessories || []) this.buildAccessory(a, head, chest, hw, hh, hd, s * hs, tw, td, torsoH);
    // vehicle: a prop that travels with the character (a baby's stroller); the character sits at its seat height
    if (c.vehicle) { const v = P[c.vehicle.prop || c.vehicle](c.vehicle.opts || {}); this.seatLift = (v.userData.seatY ?? 0) - hipsY - (c.vehicle.sink ?? 0); v.position.set(0, -this.seatLift, c.vehicle.z ?? 0); this.root.add(v); this.vehicle = v; }  // the director lifts the root by seatLift
    this.setHands(c.hands === "block" ? "block" : "claw");
    for (const k of Object.keys(this.joints)) this.joints[k].userData.restQuat = this.joints[k].quaternion.clone();
  }

  // Toy arm (VIDEO_002 close-up fix): one block width from shoulder to hand, rounded hinges at shoulder and elbow so a
  // bent arm reads as one plastic piece. Ends in a flush skin hand block (wides) and a C claw (close-ups); setHands() picks.
  toyArm(side, sx, chest, o) {
    const { s, aw, armUp, armLo, hH, skin, sleeve } = o, r = 0.022 * s;
    const sh = this.joint(`shoulder${side}`, chest, [sx * (o.tw / 2 + aw / 2 + 0.003 * s), o.torsoH - aw / 2, 0]);
    const slv = o.tank ? 0 : o.sleeveLong ? armUp + armLo : o.shortLen;
    sh.add(mesh(hinge(aw, aw), o.tank ? skin : sleeve));
    // each piece reaches 2r up into the piece above (lap), so the bevels of the butt joint are hidden: one smooth block
    const piece = (parent, yTop, yBot, w, m, lap) => { const h = yTop - yBot + lap; const b = mesh(tbox(w, h, w, r), m); b.position.y = yBot + h / 2; parent.add(b); return b; };
    const seg = (parent, y0, len, from) => {  // [from, from+len) along the arm; split where the sleeve ends
      const a = Math.min(Math.max(slv - from, 0), len), lap = from > 0 ? 2 * r : 0;
      const w = aw * (1 - 0.004 * (from > 0 ? 1 : 0));  // every lapped piece a hair narrower than the one above: no ridge
      if (a > 0) piece(parent, y0, y0 - a, w * 1.02, sleeve, lap);
      if (a > 0 && a < len) { const hem = mesh(tbox(w * 1.07, 0.032 * s, w * 1.07, r * 0.9), o.cuff || sleeve); hem.position.y = y0 - a + 0.014 * s; parent.add(hem); }  // sleeve hem: a turned-up cuff lip
      if (a < len) piece(parent, y0 - a, y0 - len, w * (a > 0 ? 0.997 : 1), skin, a > 0 ? 2 * r : lap);
    };
    seg(sh, 0, armUp, 0);
    const el = this.joint(`elbow${side}`, sh, [0, -armUp, 0]);
    el.add(mesh(hinge(aw, aw), slv > armUp ? sleeve : skin));
    seg(el, 0, armLo, armUp);
    const wr = this.joint(`wrist${side}`, el, [0, -armLo, 0]);
    const blk = piece(wr, 0, -hH, aw * 0.99, skin, 2 * r); this.handSets.block.push(blk);
    // sculpted claw (one smooth piece): a C ring melted into a short wrist that rises into the forearm block
    const cR = aw * 0.4, cy = -0.03 * s - cR * 1.02;  // REF_022 door-handle inserts: flat C ring, rounded-square section, short round wrist
    const hf = SDF.field({ add: [SDF.clawRect([0, cy, 0], cR, aw * 0.12, aw * 0.34, aw * 0.07, 80), SDF.cyl([0, (0.02 * s + cy + cR) / 2, 0], aw * 0.3, (0.02 * s - cy - cR) / 2, aw * 0.05)], k: aw * 0.07 });
    const claw = mesh(SDF.meshField(hf, aw / 48, { key: `claw${aw.toFixed(4)},${s.toFixed(4)}` }), skin); wr.add(claw);
    this.handSets.claw.push(claw);
    this.grip[side] = new THREE.Vector3(0, -hH / 2, 0);
    this.clawGrip = this.clawGrip || {}; this.clawGrip[side] = new THREE.Vector3(0, cy, 0);
  }

  // Toy leg: one block width hip to sole, a rounded knee hinge, a flush shoe at the bottom (R6/R15 blocky legs).
  toyLeg(side, sx, hips, o) {
    const { s, lw, legUp, legLo, footH } = o, r = 0.022 * s;
    const hip = this.joint(`hip${side}`, hips, [sx * (o.tw / 4 + 0.002 * s), 0.02 * s, 0]);
    const up = mesh(tbox(lw, legUp + 0.02 * s, lw * 1.04, r), o.legMat); up.position.y = -legUp / 2; hip.add(up);
    if (o.shorts) { const hem = mesh(tbox(lw * 1.06, 0.034 * s, lw * 1.1, r * 0.9), o.legMat); hem.position.y = -legUp + 0.016 * s; hip.add(hem); }  // shorts hem
    const kn = this.joint(`knee${side}`, hip, [0, -legUp, 0]);
    kn.add(mesh(hinge(lw, lw * 1.04), o.lowMat));
    const lo = mesh(tbox(lw * 0.996, legLo + 2 * r, lw * 1.036, r), o.lowMat); lo.position.y = -legLo / 2 + r; kn.add(lo);
    if (o.socks) { const k = mesh(tbox(lw * 1.02, legLo * 0.35, lw * 1.06, r), o.socks); k.position.y = -legLo * 0.82; kn.add(k); }
    const an = this.joint(`ankle${side}`, kn, [0, -legLo, 0]);
    const shoe = mesh(tbox(lw * 1.02, footH + 2 * r, lw * 1.2, r), o.shoes); shoe.position.set(0, -footH / 2 + r, lw * 0.08); an.add(shoe);
    const sole = mesh(tbox(lw * 1.04, footH * 0.28, lw * 1.22, r * 0.6), o.sole); sole.position.set(0, -footH * 0.86, lw * 0.08); an.add(sole);
    if (o.bunny) this.bunnySlipper(an, lw, footH, s, o.bunny);
  }

  // hands: "block" (flush skin end, wide and medium shots) or "claw" (C hand, close-ups and hand inserts)
  setHands(style) {
    if (!this.handSets || style === this._hands) return; this._hands = style;
    for (const m of this.handSets.block) m.visible = style !== "claw";
    for (const m of this.handSets.claw) m.visible = style === "claw";
    for (const side of ["L", "R"]) {  // a held prop moves from the block fist to the claw ring with the hand style
      const d = this.clawGrip?.[side]?.clone().sub(this.grip[side]); if (!d) continue;
      for (const o of this.joints[`wrist${side}`].children) { if (!o.userData.heldBy) continue; const on = style === "claw"; if (!!o.userData.clawShift === on) continue; o.position.addScaledVector(d, on ? 1 : -1); o.userData.clawShift = on; }
    }
  }

  _wrapFaceBackground() {
    const fr = this.face; const skin = this.cfg.skin || "#f2c9a0";
    const inner = fr.draw.bind(fr);
    fr.draw = (p) => {
      // paint skin first so the head front reads continuous, then the face features on top
      const key = JSON.stringify(p);
      if (fr._lastKey === key) return; fr._lastKey = key; fr.last = "";
      const g = fr.ctx; g.save(); inner(p); g.globalCompositeOperation = "destination-over"; g.fillStyle = skin; g.fillRect(0, 0, fr.size, fr.size); g.restore();
    };
    fr._lastKey = null; fr.draw({}); fr.texture.needsUpdate = true;
  }

  buildHair(head, hair, hw, hh, hd, s) {
    if (!hair || hair.style === "bald") return;
    if (hair.sculpt !== false && SCULPTED.has(hair.style)) {  // sculpted one-piece hair (hairSculpt.js)
      const seed = hash(`${this.id}:${hair.style}:${hair.seed ?? 0}`), sc = sculptHair(hair, hw, hh, hd, seed, this.headR ?? hw * 0.2);
      const key = `hair${seed},${JSON.stringify(hair)},${[hw, hh, hd].map((x) => x.toFixed(4))}`;
      const g = SDF.meshField(sc.f, hw * 0.011, { cavity: sc.cavity, cavityDist: hw * 0.04, key });
      const hm = mat(hair.color || "#2f1f14", "hair", { vertexColors: true, roughness: hair.roughness ?? 0.58, sheen: 0.35, sheenRoughness: 0.4, clearcoat: 0 });
      head.add(mesh(g, hm)); return;
    }
    const m = mat(hair.color || "#2f1f14", "hair");
    const add = (geo, pos, scl = [1, 1, 1], rot = [0, 0, 0]) => { const x = mesh(geo, m); x.position.set(...pos); x.scale.set(...scl); x.rotation.set(...rot); head.add(x); return x; };
    const top = hh;
    const r = rng(hash(this.id));
    // tapered lock: flattened cone, root at the given point, tip hanging along -y, tilted by rx (forward) / rz (sideways)
    const lockGeo = new THREE.CylinderGeometry(0.5, 0.2, 1, 10, 1); lockGeo.translate(0, -0.5, 0);  // root wide, tip blunt (sculpted clump, not a spike)
    const lock = (x, y, z, w, len, d, rx = 0, rz = 0, ry = 0) => add(lockGeo, [x, y, z], [w, len, d], [rx, ry, rz]);
    const fringe = (n, lenK, sweep = 0) => {
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : i / (n - 1) - 0.5;
        lock(u * hw * 0.85, top - hh * 0.04, hd * 0.47, hw * 0.3, hh * lenK * (0.8 + r() * 0.4), hd * 0.12, -0.35, u * 0.5 + sweep + (r() - 0.5) * 0.15);
      }
    };
    switch (hair.style) {
      case "bowl": {
        // REF_022 Kevin: a smooth rounded mushroom bowl. An ellipsoid dome over the head whose rim sits at the brows
        // in front, side panels down past the ears, a fuller nape at the back
        const R = Math.min(hw, hh, hd), fl = hair.fringeLen ?? 0.36, w = hair.width ?? 0.7;
        const dome = new THREE.SphereGeometry(1, hair.ribs ? 96 : 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.6);
        if (hair.ribs) {  // REF_022 shot 32 close-up: Kevin's bowl is ribbed like a pumpkin, rounded lobes split by sharp grooves
          const p = dome.attributes.position, n = hair.ribs, k = hair.ribDepth ?? 0.07;
          for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), rr = Math.hypot(x, z); if (rr < 1e-4) continue;
            const lobe = Math.pow(Math.abs(Math.cos((n * Math.atan2(z, x)) / 2)), 0.45), sc = 1 + k * (lobe - 0.75) * rr; p.setX(i, x * sc); p.setZ(i, z * sc); }
          dome.computeVertexNormals();
        }
        add(dome, [0, top - hh * (fl - 0.16), -hd * 0.02], [hw * w, hh * 0.5, hd * w]);
        for (const sx of [-1, 1]) add(new RoundedBoxGeometry(hw * 0.12, hh * 0.42, hd * 0.62, 4, hw * 0.058), [sx * hw * 0.5, top - hh * 0.3, -hd * 0.14]);  // fully rounded: a soft side lock, not a block
        add(rbox(hw * 1.16, hh * 0.72, hd * 0.5, R * 0.16), [0, top - hh * 0.36, -hd * 0.3]);
        // faint strand grooves down the fringe so it reads as hair, not a helmet
        const gm = mat(hair.groove || hair.color || "#b24c1c", "hair", { color: new THREE.Color(hair.groove || hair.color || "#b24c1c").multiplyScalar(0.8) });
        for (let k = 0; k < (hair.grooves ?? 7); k++) { const u = (k + 0.5) / (hair.grooves ?? 7) - 0.5, g = mesh(rbox(R * 0.018, hh * 0.22, R * 0.02, R * 0.008), gm); g.position.set(u * hw * 1.1, top - hh * (fl - 0.1), hd * 0.5 + R * 0.06 * (1 - Math.abs(u))); g.rotation.z = u * 0.5; head.add(g); }
        break;
      }
      case "curl": {  // single baby curl on the crown (REF_022 shot 11)
        const cm = add(new THREE.TorusGeometry(0.05 * s, 0.017 * s, 10, 24, Math.PI * 1.55), [0.012 * s, top + 0.045 * s, hd * 0.12], [1, 1, 1], [0, 0, -0.6]);
        add(new THREE.CylinderGeometry(0.017 * s, 0.017 * s, 0.05 * s, 10), [0.0, top + 0.01 * s, hd * 0.12]);
        void cm; break;
      }
      case "crop": {
        add(rbox(hw * 1.04, hh * 0.22, hd * 1.04, 0.06 * s), [0, top - hh * 0.06, -0.005]);
        add(rbox(hw * 1.04, hh * 0.45, hd * 0.35, 0.05 * s), [0, top - hh * 0.3, -hd * 0.35]);
        for (const sx of [-1, 1]) lock(sx * hw * 0.51, top - hh * 0.1, hd * 0.05, hw * 0.1, hh * 0.3, hd * 0.5, 0, sx * 0.05);
        fringe(5, 0.18);
        break;
      }
      case "curly": case "afro": {
        const big = hair.style === "afro" ? 1.35 : 1.0;
        const n = hair.style === "afro" ? 42 : 34;
        for (let i = 0; i < n; i++) {
          const th = r() * Math.PI * 2, ph = r() * Math.PI * 0.55;
          const rad = 0.075 * s * (0.8 + r() * 0.5) * big;
          const x = Math.cos(th) * Math.sin(ph) * hw * 0.55 * big, z = Math.sin(th) * Math.sin(ph) * hd * 0.55 * big - hd * 0.05;
          const y = top - hh * 0.02 + Math.cos(ph) * hh * 0.18 * big;
          if (z > hd * 0.3 && y < top - hh * 0.05) continue;
          add(new THREE.IcosahedronGeometry(rad, 2), [x, y, z]);
        }
        add(rbox(hw * 1.06, hh * 0.5, hd * 0.55, 0.08 * s), [0, top - hh * 0.25, -hd * 0.25]);
        break;
      }
      case "bob": case "long": {
        const len = hair.style === "long" ? 0.95 : 0.62;
        // rounded crown cap that follows the head, plus side curtains, back volume and a swept fringe
        const cp = hair.part === "center";  // centre part: cap sits higher so the forehead shows
        const cap = add(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * (cp ? 0.5 : 0.55)), [0, top - hh * (cp ? 0.16 : 0.32), -hd * 0.02], [hw * 0.6, hh * (cp ? 0.42 : 0.52), hd * 0.6]);
        add(rbox(hw * 1.12, hh * len, hd * 0.62, 0.1 * s), [0, top - hh * (len / 2 + 0.12), -hd * 0.22]);
        for (const sx of [-1, 1]) for (let k = 0; k < 3; k++)
          lock(sx * hw * 0.55, top - hh * 0.12, hd * (0.28 - k * 0.3), hw * 0.2, hh * (len + 0.08) * (0.9 + r() * 0.15), hd * 0.36, 0, sx * 0.12);
        if (hair.part === "center") {
          // centre part: smooth panels. Two front strands curve from the part down the sides of the face,
          // wide side panels flare slightly to the chest; no fringe, no spikes
          for (const sx of [-1, 1]) {
            add(rbox(hw * 0.26, hh * 0.5, hd * 0.16, 0.06 * s), [sx * hw * 0.24, top - hh * 0.06, hd * 0.44], [1, 1, 1], [0.1, 0, sx * 0.95]);
            add(rbox(hw * 0.2, hh * (len + 0.42), hd * 0.2, 0.07 * s), [sx * hw * 0.44, top - hh * (len + 0.42) / 2 + hh * 0.02, hd * 0.36], [1, 1, 1], [0, 0, sx * 0.06]);
            add(rbox(hw * 0.22, hh * (len + 0.5), hd * 0.62, 0.08 * s), [sx * hw * 0.52, top - hh * (len + 0.5) / 2 + hh * 0.05, -hd * 0.05], [1, 1, 1], [0, 0, sx * 0.05]);
          }
        } else fringe(4, 0.24, 0.25);
        break;
      }
      case "puffs": {  // two afro puffs high on the crown, each with a hair tie (REF_022 shot 31)
        add(rbox(hw * 1.05, hh * 0.24, hd * 1.05, 0.08 * s), [0, top - hh * 0.07, 0]);
        add(rbox(hw * 1.05, hh * 0.45, hd * 0.4, 0.06 * s), [0, top - hh * 0.28, -hd * 0.33]);
        const pr = (hair.puff ?? 0.2) * s, tie = mat(hair.tie || "#e8b830", "plastic");
        for (const sx of [-1, 1]) {
          const c = [sx * hw * (hair.puffX ?? 0.4), top + pr * (hair.puffY ?? 0.75), -hd * 0.08];  // puffX/puffY: shot 34's close-up puffs sit wide apart, high on the head
          for (let i = 0; i < 22; i++) { const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1), q = pr * (0.62 + r() * 0.2);
            add(new THREE.IcosahedronGeometry(pr * (0.34 + r() * 0.14), 2), [c[0] + Math.cos(th) * Math.sin(ph) * q, c[1] + Math.cos(ph) * q * 0.9, c[2] + Math.sin(th) * Math.sin(ph) * q]); }
          const ring = mesh(new THREE.TorusGeometry(pr * 0.42, pr * 0.1, 8, 20), tie); ring.rotation.x = Math.PI / 2; ring.position.set(c[0], c[1] - pr * 0.72, c[2]); head.add(ring);
        }
        break;
      }
      case "bun": {
        if (hair.sculpt !== false) {
          // sculpted sleek cap (VIDEO_002 close-up fix: the box cap read as a helmet): an ellipsoid shell whose lower edge
          // follows a hairline (forehead high, ears covered, nape low), a centre parting groove, a wrapped bun, soft strands
          const cap = new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.7), cp = cap.attributes.position;
          for (let i = 0; i < cp.count; i++) {
            let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
            const line = -0.62 + 1.2 * Math.pow((z + 1) / 2, 1.8);  // hairline height around the head
            if (y < line) { y = line; x *= 0.96; z *= 0.96; }
            if (z > 0 && Math.abs(x) < 0.07 && y > line + 0.02) { const k = 1 - Math.abs(x) / 0.07; x *= 1 - 0.25 * k; z *= 1 - 0.06 * k * z; }  // parting
            cp.setXYZ(i, x, y, z);
          }
          cap.computeVertexNormals();
          add(cap, [0, top - hh * 0.36, -hd * 0.02], [hw * 0.575, hh * 0.47, hd * 0.6]);
          const bz = -hd * 0.6, by = top - hh * (hair.low ? 0.66 : 0.02);
          add(new THREE.SphereGeometry(0.11 * s, 28, 18), [0, by, bz], [1.15, 0.95, 0.8]);
          add(new THREE.TorusGeometry(0.085 * s, 0.03 * s, 12, 28), [0, by, bz + 0.035 * s], [1.15, 0.95, 1], [0, 0, 0.4]);
          for (const sx of hair.strands ? [-1, 1] : []) {
            const crv = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * hw * 0.4, top - hh * 0.16, hd * 0.47), new THREE.Vector3(sx * hw * 0.5, top - hh * 0.42, hd * 0.47), new THREE.Vector3(sx * hw * 0.47, top - hh * 0.7, hd * 0.44)]);
            add(new THREE.TubeGeometry(crv, 16, 0.011 * s, 8, false), [0, 0, 0]);
          }
          break;
        }
        add(rbox(hw * 1.06, hh * 0.3, hd * 1.06, 0.08 * s), [0, top - hh * 0.08, 0]);
        add(rbox(hw * 1.06, hh * (hair.low ? 0.8 : 0.55), hd * 0.4, 0.06 * s), [0, top - hh * (hair.low ? 0.42 : 0.3), -hd * 0.33]);
        if (hair.low) add(new THREE.SphereGeometry(0.12 * s, 20, 14), [0, top - hh * 0.72, -hd * 0.62]);  // hair.low: a loose low bun at the nape
        else add(new THREE.SphereGeometry(0.11 * s, 20, 14), [0, top + hh * 0.12, -hd * 0.25]);
        for (const sx of hair.strands ? [-1, 1] : []) add(rbox(0.02 * s, hh * 0.5, 0.02 * s, 0.008 * s), [sx * hw * 0.42, top - hh * 0.45, hd * 0.5]);  // hair.strands: a few loose strands framing the face
        break;
      }
      case "spiky": {
        add(rbox(hw * 1.04, hh * 0.2, hd * 1.04, 0.05 * s), [0, top - hh * 0.05, 0]);
        for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * hw * 0.3, z = (Math.floor(i / 3) - 1) * hd * 0.3; add(new THREE.ConeGeometry(0.07 * s, 0.16 * s, 6), [x, top + 0.06 * s, z], [1, 1, 1], [z * 2, 0, -x * 2]); }
        break;
      }
      case "ponytail": {
        add(rbox(hw * 1.06, hh * 0.28, hd * 1.06, 0.08 * s), [0, top - hh * 0.07, 0]);
        add(rbox(hw * 1.06, hh * 0.5, hd * 0.4, 0.06 * s), [0, top - hh * 0.3, -hd * 0.33]);
        add(new THREE.CapsuleGeometry(0.07 * s, 0.22 * s, 6, 12), [0, top - hh * 0.35, -hd * 0.62], [1, 1, 1], [0.35, 0, 0]);
        break;
      }
      case "side_part": {
        add(rbox(hw * 1.06, hh * 0.26, hd * 1.06, 0.07 * s), [0, top - hh * 0.06, 0]);
        add(rbox(hw * 1.05, hh * 0.45, hd * 0.38, 0.05 * s), [0, top - hh * 0.3, -hd * 0.34]);
        add(rbox(hw * 0.8, hh * 0.12, hd * 0.3, 0.05 * s), [-hw * 0.08, top + hh * 0.03, hd * 0.33], [1, 1, 1], [0.15, 0, 0.1]);
        for (const sx of [-1, 1]) lock(sx * hw * 0.51, top - hh * 0.1, hd * 0.05, hw * 0.1, hh * 0.28, hd * 0.5, 0, sx * 0.05);
        fringe(4, 0.14, -0.45);
        break;
      }
      case "messy": {
        // tousled kid hair (REF_022): a full mass that rises well above the head, chunky pointed tufts aimed
        // along their own direction vectors (crown spikes up-and-out, side flicks out-and-down, fringe forward-down)
        // REF_022 kid hair is flat swept blades lying on the head, tips curling out (shot 41 close-up), matte brown.
        // hair.tuft "spike" keeps the old five-sided cones. Root at origin, tip along +y, blade face along +z.
        const spike = hair.tuft === "spike", up = new THREE.Vector3(0, 1, 0), hc = new THREE.Vector3(0, top - hh * 0.5, 0);
        const blade = spike ? new THREE.ConeGeometry(0.5, 1, 5, 1).translate(0, 0.5, 0) : (() => {
          const sh = new THREE.Shape(); sh.moveTo(-0.5, 0); sh.quadraticCurveTo(-0.5, 0.62, 0.08, 1.0); sh.quadraticCurveTo(0.32, 0.5, 0.5, 0); sh.quadraticCurveTo(0, -0.12, -0.5, 0);
          const g = new THREE.ExtrudeGeometry(sh, { depth: 0.14, curveSegments: 12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 2 });
          const P = g.attributes.position, cu = hair.curl ?? 0.4;
          for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setZ(i, P.getZ(i) - 0.07 + cu * y * y); }
          g.computeVertexNormals(); return g; })();
        const hm = spike ? m : m.clone(); if (!spike) { hm.roughness = Math.max(hm.roughness ?? 0.6, 0.85); hm.metalness = 0; }
        const tuft = (pos, dir, w, len, d) => { const x = mesh(blade, hm); x.position.set(...pos);
          const Y = new THREE.Vector3(...dir).normalize();
          if (spike) { x.scale.set(w, len, d); x.quaternion.setFromUnitVectors(up, Y); }
          else { const N = new THREE.Vector3(...pos).sub(hc).normalize(); const Z = N.sub(Y.clone().multiplyScalar(N.dot(Y))); if (Z.lengthSq() < 1e-4) Z.set(0, 0, 1); Z.normalize();
            const X = new THREE.Vector3().crossVectors(Y, Z); x.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); x.scale.set(w * 1.15, len * (hair.bladeLen ?? 1.15), w * 0.9); }
          head.add(x); return x; };
        const sw = hair.sweep ?? 0.35, cy = top - hh * 0.12;
        add(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), [0, cy, -hd * 0.06], [hw * 0.7, hh * 0.62, hd * 0.72]);
        add(rbox(hw * 1.1, hh * 0.6, hd * 0.55, 0.12 * s), [0, top - hh * 0.32, -hd * 0.28]);
        for (let i = 0; i < 9; i++) {  // crown clumps (chunky, not spikes)
          const a = r() * Math.PI * 2, el = 0.35 + r() * 0.5;
          const nx = Math.cos(el) * Math.sin(a), ny = Math.sin(el), nz = Math.cos(el) * Math.cos(a) - 0.2;
          if (spike) tuft([nx * hw * 0.5, cy + ny * hh * 0.4, nz * hd * 0.5], [nx * 0.55 + sw * 0.4, ny + 0.35, nz * 0.55], hw * (0.5 + r() * 0.12), hh * (0.28 + r() * 0.1), hd * 0.36);  // REF_022: tufts lie close, no antennae
          else tuft([nx * hw * 0.48, cy + hh * 0.06 + ny * hh * 0.42, nz * hd * 0.48], [nx * 0.6 + sw * 0.3, ny + 0.6, nz * 0.6], hw * (0.4 + r() * 0.1), hh * (0.3 + r() * 0.08), hd * 0.36);  // REF_022 41: the crown rises in swept blades
        }
        for (let i = 0; i < 10; i++) {  // side and back flicks
          const a = Math.PI * 0.35 + (i / 9) * Math.PI * 1.3; const nx = Math.sin(a), nz = Math.cos(a);
          tuft([nx * hw * 0.53, top - hh * (0.04 + r() * 0.06), nz * hd * 0.55 - hd * 0.05], [nx * 0.35, -1, nz * 0.35], hw * (0.4 + r() * 0.08), hh * (0.32 + r() * 0.08), hd * 0.3);  // side locks hang over the ears
        }
        // back of the head (REF_022 shot 6 is a back view): full coverage to the nape, layered pointed locks
        add(rbox(hw * 1.08, hh * 0.95, hd * 0.5, 0.14 * s), [0, top - hh * 0.5, -hd * 0.3]);  // down to the nape
        for (let i = 0; i < 12; i++) {  // back-crown clumps layered over the dome (REF_022 back view: shaggy, not a helmet)
          const a = Math.PI * (0.55 + (i + r() * 0.7) / 12 * 0.9), el = 0.05 + r() * 0.45; const nx = Math.sin(a) * Math.cos(el), nz = Math.cos(a) * Math.cos(el), ny = Math.sin(el);
          tuft([nx * hw * 0.55, cy + ny * hh * 0.45, nz * hd * 0.6 - hd * 0.06], [nx * 0.5 + (r() - 0.5) * 0.5, ny - 0.6, nz * 0.8], hw * (0.4 + r() * 0.12), hh * (0.3 + r() * 0.12), hd * 0.3);
        }
        for (let i = 0; i < 7; i++) {  // short irregular layered clumps, tips out-and-down (no curtain of teeth)
          const a = Math.PI * (0.7 + (i + r() * 0.5) / 7 * 0.6); const nx = Math.sin(a), nz = Math.cos(a);
          tuft([nx * hw * 0.5, top - hh * (0.22 + r() * 0.12), nz * hd * 0.56 - hd * 0.06], [nx * 0.45 + (r() - 0.5) * 0.4, -1, nz * 0.6], hw * (0.42 + r() * 0.1), hh * (0.3 + r() * 0.1), hd * 0.3);
        }
        // fringe: forward and down, swept to one side. fringeLen (head heights) sets how far the tips reach: REF_022
        // 11c (17.08 s, 260 px head) has the hair covering 47% of the head block, tips resting on the brows
        const fl = hair.fringeLen ?? 0.36, fn = hair.fringeN ?? 6, fw = hair.fringeW ?? 0.45;
        for (let i = 0; i < fn; i++) {
          const u = i / (fn - 1) - 0.5;
          if (spike) tuft([u * hw * 0.9, top + hh * 0.12, hd * 0.42], [u * 0.35 + sw, -1, 0.35], hw * fw, hh * (fl + r() * 0.06) * (1 - 0.25 * Math.abs(u)), hd * 0.3);  // outer clumps shorter
          else tuft([u * hw * 0.85, top + hh * 0.1, hd * 0.4], [u * 0.5 + sw * 2.2, -0.55, 0.5], hw * fw, hh * (fl * 0.72 + r() * 0.05) * (1 - 0.2 * Math.abs(u)), hd * 0.3);  // REF_022 41: fringe swept aside, forehead shows
        }
        break;
      }
      case "receding": {
        add(rbox(hw * 1.04, hh * 0.4, hd * 0.4, 0.05 * s), [0, top - hh * 0.3, -hd * 0.34]);
        for (const sx of [-1, 1]) for (let k = 0; k < 3; k++)
          lock(sx * hw * 0.53, top - hh * 0.26, -hd * (0.05 + k * 0.17), hw * 0.13, hh * 0.24, hd * 0.2, 0, sx * (0.35 + k * 0.1));
        break;
      }
    }
    if (hair.hat) this.buildAccessory({ type: "cap", color: hair.hat }, head, null, hw, hh, hd, s);
  }

  buildFacialHair(head, fh, hw, hh, hd, s) {
    if (!fh || fh.style === "none" || this._paintedFH) return;
    const m = mat(fh.color || "#3a2618", "hair");
    if (fh.style === "beard" || fh.style === "full_beard") {
      const b = mesh(rbox(hw * 1.02, hh * 0.38, hd * 0.5, 0.08 * s), m); b.position.set(0, hh * 0.15, hd * 0.27); head.add(b);
      for (const sx of [-1, 1]) { const sb = mesh(rbox(hw * 0.07, hh * 0.3, hd * 0.42, 0.025 * s), m); sb.position.set(sx * hw * 0.5, hh * 0.22, hd * 0.2); head.add(sb); }
      // mouth gap is painted on the face; push beard below mouth line
      b.scale.y = 0.6; b.position.y = hh * 0.08;
    }
    if (fh.style === "beard" || fh.style === "mustache" || fh.style === "full_beard") {
      const mu = mesh(rbox(hw * 0.38, hh * 0.06, hd * 0.08, 0.025 * s), m); mu.position.set(0, hh * 0.34, hd / 2 + 0.01 * s); head.add(mu);
    }
    // big handlebar moustache (REF_022 shot 40 neighbour): two fat lobes sweeping down-out from under the nose, curled tips
    if (fh.style === "handlebar") {
      const k = fh.size ?? 1, y0 = hh * (fh.y ?? 0.3);
      for (const sx of [-1, 1]) {
        const lobe = mesh(rbox(hw * 0.3 * k, hh * 0.11 * k, hd * 0.1, 0.03 * s), m); lobe.position.set(sx * hw * 0.15 * k, y0, hd / 2 + 0.02 * s); lobe.rotation.z = sx * -0.28; head.add(lobe);
        const tip = mesh(new THREE.SphereGeometry(hh * 0.055 * k, 12, 8), m); tip.position.set(sx * hw * 0.32 * k, y0 + hh * 0.02, hd / 2 + 0.02 * s); head.add(tip);
      }
    }
  }


  // Bunny slipper over the foot block: puffed toe, two ears standing up at the back of the toe, bead eyes, pink nose (REF_022 shot 34)
  bunnySlipper(an, lw, footH, s, o) {
    const fur = mat(o.color || "#f4b6c8", "fabric", { roughness: 1 }), pink = mat(o.inner || "#e87aa0", "fabric"), bead = mat("#181014", "plastic", { roughness: 0.2 });
    const toe = mesh(new THREE.SphereGeometry(lw * 0.62, 20, 14), fur); toe.scale.set(1.05, 0.78, 1.0); toe.position.set(0, -footH * 0.2, lw * 0.62); an.add(toe);
    for (const sx of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(lw * 0.27, 14, 10), fur); ear.scale.set(0.8, 2.3, 0.45); ear.position.set(sx * lw * 0.26, footH * 0.55 + lw * 0.45, lw * 0.4); ear.rotation.z = -sx * 0.25; an.add(ear);
      const inn = mesh(new THREE.SphereGeometry(lw * 0.15, 12, 8), pink); inn.scale.set(0.8, 2.3, 0.3); inn.position.set(sx * lw * 0.26, footH * 0.55 + lw * 0.45, lw * 0.4 + lw * 0.1); inn.rotation.z = -sx * 0.25; an.add(inn);
      const eye = mesh(new THREE.SphereGeometry(lw * 0.09, 10, 8), bead); eye.position.set(sx * lw * 0.2, footH * 0.05, lw * 1.12); an.add(eye);
    }
    const nose = mesh(new THREE.SphereGeometry(lw * 0.07, 10, 8), pink); nose.scale.set(1.2, 0.8, 0.8); nose.position.set(0, -footH * 0.25, lw * 1.22); an.add(nose);
  }

  buildAccessory(a, head, chest, hw, hh, hd, s, tw, td, torsoH) {
    const m = mat(a.color || "#222", a.type === "glasses" ? "plastic" : "fabric");
    if (a.type === "glasses") {
      for (const sx of [-1, 1]) {
        // a.size: rim radius as a fraction of head width (REF_022 shot 36 Jack: big round wire rims, 0.19); a.round: no oval squash
        const rimR = a.size ? a.size * hw : Math.min(0.06 * s, this.face.cfg.eyeSpacing * hw * 0.8); const rim = mesh(new THREE.TorusGeometry(rimR, (a.wire ?? 0.009) * s, 8, 36), mat(a.color || "#222", "plastic"));
        rim.scale.set(a.round ? 1 : 1.15, a.round ? 1 : 0.9, 1); rim.position.set(sx * ((a.spacing ?? this.face.cfg.eyeSpacing) * hw), hh * (1 - this.face.cfg.eyeY), hd / 2 + 0.03 * s); head.add(rim);
        const lens = mesh(new THREE.CircleGeometry(rimR * 0.97, 24), mat("#ffffff", "glass", { opacity: 0.05 }), { cast: false }); lens.scale.copy(rim.scale); lens.position.copy(rim.position); lens.position.z += 0.002; head.add(lens);
        const arm = mesh(new THREE.BoxGeometry(0.01 * s, 0.01 * s, hd * 0.55), m); arm.position.set(sx * hw * 0.5, rim.position.y, hd * 0.2); head.add(arm);
      }
      const br = mesh(new THREE.BoxGeometry(0.05 * s, 0.01 * s, 0.01 * s), m); br.position.set(0, hh * (1 - this.face.cfg.eyeY) + 0.01 * s, hd / 2 + 0.03 * s); head.add(br);
    } else if (a.type === "cap") {
      // 13 Dec: a cap sits over sculpted hair, not inside it (the old size sank into the hair and read as a headband)
      const k = a.size ?? (this.cfg.hair && this.cfg.hair.style !== "bald" ? 1.22 : 1), lift = (k - 1) * hh * 0.35;
      const cap = mesh(new THREE.SphereGeometry(hw * 0.58 * k, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m); cap.scale.set(1, 0.62, hd / hw); cap.position.y = hh - 0.02 * s + lift; head.add(cap);
      const band = mesh(new THREE.CylinderGeometry(hw * 0.58 * k, hw * 0.58 * k, 0.05 * s, 24, 1, true), m); band.scale.set(1, 1, hd / hw); band.position.y = cap.position.y; head.add(band);
      const brim = mesh(rbox(hw * 0.82 * k, 0.025 * s, hd * 0.5, 0.012 * s), m); brim.position.set(0, cap.position.y - 0.02 * s, hd * 0.58 * k); head.add(brim);
      if (a.badge) { const bd = mesh(rbox(0.06 * s, 0.05 * s, 0.01 * s, 0.006 * s), mat(a.badge, "metal")); bd.position.set(0, cap.position.y + hh * 0.12, hd * 0.5 * k + 0.005 * s); head.add(bd); }
    } else if (a.type === "necklace" && chest) {
      const n = mesh(new THREE.TorusGeometry(tw * 0.2, 0.008 * s, 6, 32, Math.PI), mat(a.color || "#d4af37", "metal")); n.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI); n.position.set(0, torsoH - 0.02 * s, td / 2 - 0.01 * s); chest.add(n);
    } else if (a.type === "headband") {
      const hb = mesh(rbox(hw * 1.06, 0.05 * s, hd * 1.06, 0.02 * s), m); hb.position.y = hh * 0.78; head.add(hb);
    } else if (a.type === "bow") {
      for (const sx of [-1, 1]) { const b = mesh(new THREE.ConeGeometry(0.05 * s, 0.1 * s, 4), m); b.rotation.z = sx * Math.PI / 2; b.position.set(hw * 0.25 + sx * 0.05 * s, hh + 0.02 * s, 0); head.add(b); }
    } else if (a.type === "pacifier") {
      // shield over the mouth + ring handle, both baby blue (REF_022 shot 11)
      const my = hh * (1 - (this.face.cfg.mouthY ?? 0.68)) + 0.005 * s, z = hd / 2;
      // measured on REF_022 16.4 s: shield ~0.31 head width, mid blue; small pale-teal ring hanging just below it
      const sh = mesh(rbox(hw * 0.33, hh * 0.13, 0.03 * s, 0.025 * s), mat(a.color || "#4f8fdb", "plastic", { roughness: 0.35 })); sh.position.set(0, my, z + 0.012 * s); head.add(sh);
      const nub = mesh(new THREE.CylinderGeometry(0.02 * s, 0.02 * s, 0.03 * s, 12).rotateX(Math.PI / 2), mat(a.ring || "#79c6d6", "plastic")); nub.position.set(0, my, z + 0.035 * s); head.add(nub);
      const ring = mesh(new THREE.TorusGeometry(hw * 0.085, 0.012 * s, 10, 28), mat(a.ring || "#86d0dc", "plastic", { roughness: 0.3 })); ring.position.set(0, my - hw * 0.075, z + 0.045 * s); ring.rotation.x = -0.15; head.add(ring);
    } else if (a.type === "backpack" && chest) {
      const bp = mesh(rbox(tw * 0.8, torsoH * 0.8, td * 0.6, 0.05 * s), m); bp.position.set(0, torsoH * 0.5, -td * 0.75); chest.add(bp);
    }
  }

  // World-space anchor helpers for camera/gaze targeting
  worldPoint(part = "head") {
    this.root.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    if (part === "head" || part === "eyes") { this.headMesh.getWorldPosition(p); if (part === "eyes") p.y += this.dims.hh * 0.05; return p; }
    if (part === "chest") { this.joints.chest.getWorldPosition(p); p.y += this.dims.torsoH * 0.6; return p; }
    if (part === "hips") { this.joints.hips.getWorldPosition(p); return p; }
    if (part === "feet") { this.root.getWorldPosition(p); return p; }
    if (part === "handR" || part === "handL") { this.joints[`wrist${part.slice(-1)}`].getWorldPosition(p); return p; }
    this.root.getWorldPosition(p); p.y += this.dims.height * 0.5; return p;
  }
}

function hash(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
