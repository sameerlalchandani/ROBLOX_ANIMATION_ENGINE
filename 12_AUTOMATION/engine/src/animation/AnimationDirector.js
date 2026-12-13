// Animation director: evaluates every character's pose for an absolute time t (random-access, deterministic).
// Layers: root path -> locomotion base (idle/walk/run/sit) -> timed action clips (eased envelopes, anticipation,
// overshoot) -> automatic talk/listen behaviour from dialogue timing -> gaze (head + eyes) -> face (expressions,
// blinks, visemes). All rotations are authored semantically (flex/abduct/bend) and mapped per side.
import * as THREE from "three";
import { clamp, lerp, ease, envelope, sampleTrack, fbm1, noise1, rng, getEase } from "../core/util.js";
import { EXPRESSIONS, VISEMES, FACE_PARAMS, blendExpression } from "../characters/FaceRig.js";
import * as P from "../world/props.js";

const D = Math.PI / 180;

// Pose helper: semantic values (degrees) -> raw local euler offsets per joint.
function pose(p = {}) {
  const o = {};
  const put = (j, x = 0, y = 0, z = 0) => { o[j] = o[j] || [0, 0, 0]; o[j][0] += x * D; o[j][1] += y * D; o[j][2] += z * D; };
  for (const side of ["L", "R"]) {
    const sg = side === "L" ? 1 : -1;
    const a = p[`arm${side}`]; if (a) put(`shoulder${side}`, -(a.flex || 0), sg * (a.twist || 0), sg * (a.abduct || 0));
    const e = p[`elbow${side}`]; if (e !== undefined) put(`elbow${side}`, -(e.bend ?? e), sg * (e.twist || 0), 0);
    const w = p[`wrist${side}`]; if (w) put(`wrist${side}`, -(w.flex || 0), sg * (w.twist || 0), sg * (w.side || 0));
    const l = p[`leg${side}`]; if (l) put(`hip${side}`, -(l.flex || 0), sg * (l.twist || 0), sg * (l.abduct || 0));
    const k = p[`knee${side}`]; if (k !== undefined) put(`knee${side}`, k.bend ?? k, 0, 0);
    const f = p[`ankle${side}`]; if (f !== undefined) put(`ankle${side}`, -(f.flex ?? f), 0, 0);
    const h = p[`hand${side}`]; if (h) { put(`fingers${side}`, 0, 0, -sg * (h.curl || 0)); put(`index${side}`, 0, 0, -sg * (h.index ?? h.curl ?? 0)); put(`thumb${side}`, h.thumb || 0, 0, 0); }  // curl folds tips toward the palm (inward)
  }
  if (p.head) put("head", p.head.pitch || 0, p.head.yaw || 0, p.head.roll || 0);
  if (p.neck) put("neck", p.neck.pitch || 0, p.neck.yaw || 0, p.neck.roll || 0);
  if (p.chest) put("chest", p.chest.pitch || 0, p.chest.yaw || 0, p.chest.roll || 0);
  if (p.waist) put("waist", p.waist.pitch || 0, p.waist.yaw || 0, p.waist.roll || 0);
  if (p.hips) put("hips", p.hips.pitch || 0, p.hips.yaw || 0, p.hips.roll || 0);
  if (p.hipsOffset) o.__hipsOffset = p.hipsOffset;
  return o;
}
function addPose(acc, p, w = 1) {
  if (w <= 0) return acc;
  for (const k of Object.keys(p)) {
    if (k === "__hipsOffset") { acc.__hipsOffset = acc.__hipsOffset || [0, 0, 0]; for (let i = 0; i < 3; i++) acc.__hipsOffset[i] += p[k][i] * w; continue; }
    acc[k] = acc[k] || [0, 0, 0]; for (let i = 0; i < 3; i++) acc[k][i] += p[k][i] * w;
  }
  return acc;
}

// Arms hang slightly away from the body at rest (blocky characters read better with a small gap).
const REST = pose({ armL: { abduct: 6 }, armR: { abduct: 6 }, elbowL: 8, elbowR: 8 });

// ---- action clip library: f(u in [0,1], time-in-clip s, dur, params) -> pose ----
export const CLIPS = {
  wave: (u, s, d, p) => { const side = p.side || "R"; const osc = Math.sin(s * 11) * 22; return pose({ [`arm${side}`]: { abduct: 150, flex: 15 }, [`elbow${side}`]: { bend: 35 + osc * 0.6, twist: osc }, head: { roll: side === "R" ? -6 : 6 }, chest: { roll: side === "R" ? 4 : -4 } }); },
  point: (u, s, d, p) => { const side = p.side || "R"; return pose({ [`arm${side}`]: { flex: 80, abduct: p.across ? -15 : 18 }, [`elbow${side}`]: 6, [`hand${side}`]: { curl: 95, index: 0, thumb: 20 }, chest: { yaw: side === "R" ? -10 : 10 }, head: { pitch: -3 } }); },
  // index finger raised beside the head ("go on, out you go"); bob gently with the speech
  point_up: (u, s, d, p) => { const side = p.side || "R"; const bob = Math.sin(s * 9) * 6; return pose({ [`arm${side}`]: { flex: 95 + bob, abduct: 32 }, [`elbow${side}`]: { bend: 105, twist: -10 },  /* REF_022: forearm upright, hand beside the face */ [`hand${side}`]: { curl: 100, index: 0, thumb: 25 }, head: { roll: side === "R" ? -5 : 5 } }); },
  // both hands forward on someone's shoulders, steering them out (REF_022 mom at the door)
  push_out: (u, s, d, p = {}) => { const f = p.flex ?? 68, ab = p.abduct ?? -6, b = p.bend ?? 38; return pose({ armL: { flex: f, abduct: ab }, armR: { flex: f, abduct: ab }, elbowL: b, elbowR: b, chest: { pitch: 6 }, head: { pitch: 8 } }); },  /* optional flex / abduct / bend (defaults = the original pose) */
  // reach forward to pull a door shut
  close_door: (u, s, d, p) => { const side = p.side || "R"; const r = ease.inOutCubic(clamp(u * 1.6)); return pose({ [`arm${side}`]: { flex: (p.flex ?? 75) * r, abduct: 12 }, [`elbow${side}`]: p.bend ?? 15, chest: { yaw: (side === "R" ? -12 : 12) * r, pitch: 4 * r } }); },
  // hands clasped in front at the waist (sulky walk)
  hands_clasped: (u, s, d, p) => { const sw = Math.sin(s * 2.2) * 2, f = (p.flex ?? 35) + sw, ab = p.abduct ?? -28, b = p.bend ?? 105, tw = p.twist ?? -82, wf = p.wflex ?? -50;  /* solved on a 7-pose lineup vs REF_022 10.15 s: negative elbow twist folds the forearms inward */ return pose({ armL: { flex: f, abduct: ab, twist: p.atwist ?? 0 }, armR: { flex: f, abduct: ab, twist: p.atwist ?? 0 }, elbowL: { bend: b, twist: tw }, elbowR: { bend: b, twist: tw }, wristL: { flex: wf }, wristR: { flex: wf } }); },  // REF_022 shot 10: pleading, hands together at the sternum
  // index finger pushes the glasses up the nose (REF_022 shot 36 Jack). Shoulder euler order is YXZ, so a raised arm swings
  // across the body with the shoulder TWIST (`swing`, negative = across), not abduct (abduct acts on the hanging arm first).
  // Fitted on a 4-up diagnostic: swing -80 with only ~78 deg of elbow keeps the hand IN FRONT of the face (120 tucks it
  // beside the head). Hand rising from the
  // mouth to the bridge over the first `rise` of the action, then holding. flex0/flex1, bend, across tune the fit.
  push_glasses: (u, s, d, p) => { const side = p.side || "R"; const r = ease.outCubic(clamp(u / (p.rise ?? 0.45))); return pose({ [`arm${side}`]: { flex: (p.flex0 ?? 75) + ((p.flex1 ?? 92) - (p.flex0 ?? 75)) * r, abduct: p.abduct ?? 0, twist: p.swing ?? -80 }, [`elbow${side}`]: { bend: p.bend ?? 78, twist: p.twist ?? 0 }, [`wrist${side}`]: { side: p.wrist ?? 65 }, [`hand${side}`]: { curl: 95, index: 0, thumb: 20 }, chest: { yaw: (side === "R" ? 1 : -1) * (p.turn ?? 15) }, head: { pitch: (p.nod ?? 4) * (1 - r), yaw: -(side === "R" ? 1 : -1) * (p.turn ?? 15) * 0.8 } }); },  // chest turn brings the shoulder in front of the face; the head counter-turns
  // both hands on a controller in the lap, leaning in, thumbs working (REF_022 shot 37: the parents gaming). Shoulder swing
  // (negative = across) brings the hands together in front of the belly; a small fast bob reads as button mashing.
  hold_gamepad: (u, s, d, p) => { const j = Math.sin(s * (p.rate ?? 14)) * (p.mash ?? 3), sw = Math.sin(s * 2.3 + (p.phase ?? 0)) * (p.sway ?? 3); return pose({ armL: { flex: (p.flex ?? 40) + j, twist: p.swing ?? -22, abduct: p.abduct ?? 0 }, armR: { flex: (p.flex ?? 40) - j, twist: p.swing ?? -22, abduct: p.abduct ?? 0 }, elbowL: { bend: p.bend ?? 62 }, elbowR: { bend: p.bend ?? 62 }, handL: { curl: 70, thumb: 30 }, handR: { curl: 70, thumb: 30 }, chest: { pitch: p.lean ?? 10, roll: sw }, head: { pitch: p.look ?? -6, roll: -sw * 0.6 } }); },
  point_self: (u, s, d, p) => { const side = p.side || "R"; return pose({ [`arm${side}`]: { flex: 45, abduct: -18 }, [`elbow${side}`]: 115, chest: { pitch: -3 } }); },
  shrug: (u, s, d) => pose({ armL: { abduct: 28, flex: 20 }, armR: { abduct: 28, flex: 20 }, elbowL: { bend: 85, twist: -30 }, elbowR: { bend: 85, twist: -30 }, head: { roll: 10, pitch: -4 }, neck: { pitch: -5 }, hipsOffset: [0, 0.015, 0] }),
  baby_sit: () => pose({ legL: { flex: 80, abduct: 5 }, legR: { flex: 80, abduct: 5 }, kneeL: 28, kneeR: 28, ankleL: -25, ankleR: -25, armL: { flex: 22, abduct: 8 }, armR: { flex: 22, abduct: 8 }, elbowL: { bend: 50 }, elbowR: { bend: 50 } }),  // REF_022 shot 11: baby upright in the stroller, legs straight out, hands on lap
  cross_arms: () => pose({ armL: { flex: 35, abduct: -22 }, armR: { flex: 38, abduct: -20 }, elbowL: { bend: 118, twist: 25 }, elbowR: { bend: 112, twist: 25 }, chest: { pitch: -4 }, head: { pitch: -4 } }),
  hands_on_hips: () => pose({ armL: { abduct: 38, flex: -12, twist: 20 }, armR: { abduct: 38, flex: -12, twist: 20 }, elbowL: { bend: 95, twist: -40 }, elbowR: { bend: 95, twist: -40 }, chest: { pitch: -5 } }),
  facepalm: (u, s) => pose({ armR: { flex: 95, abduct: -32 }, elbowR: { bend: 130, twist: 20 }, head: { pitch: 22, roll: 6 }, chest: { pitch: 12 }, neck: { pitch: 6 } }),
  head_in_hands: () => pose({ armR: { flex: 92, abduct: -25 }, elbowR: { bend: 140 }, armL: { flex: 92, abduct: -25 }, elbowL: { bend: 140 }, head: { pitch: 26 }, chest: { pitch: 18 } }),
  hands_up: () => pose({ armL: { abduct: 155, flex: 10 }, armR: { abduct: 155, flex: 10 }, elbowL: 25, elbowR: 25, head: { pitch: -12 }, chest: { pitch: -8 } }),
  celebrate: (u, s) => { const b = Math.abs(Math.sin(s * 7)); return pose({ armL: { abduct: 150 + b * 20, flex: 15 }, armR: { abduct: 150 + b * 20, flex: 15 }, elbowL: 30, elbowR: 30, head: { pitch: -14 + b * 4 }, hipsOffset: [0, b * 0.18, 0], kneeL: 20 * (1 - b), kneeR: 20 * (1 - b), legL: { flex: 10 * (1 - b) }, legR: { flex: 10 * (1 - b) } }); },
  jump: (u) => { const air = Math.sin(clamp((u - 0.2) / 0.6) * Math.PI); const crouch = u < 0.2 ? Math.sin(u / 0.2 * Math.PI / 2) : u > 0.8 ? Math.sin((1 - u) / 0.2 * Math.PI / 2) : 0; return pose({ hipsOffset: [0, air * 0.55 - crouch * 0.12, 0], kneeL: 45 * crouch + 25 * air, kneeR: 45 * crouch + 25 * air, legL: { flex: 30 * crouch + 15 * air }, legR: { flex: 30 * crouch + 15 * air }, ankleL: -15 * crouch, ankleR: -15 * crouch, armL: { abduct: 30 + 90 * air, flex: 20 }, armR: { abduct: 30 + 90 * air, flex: 20 }, chest: { pitch: 12 * crouch } }); },
  shocked: (u, s) => { const recoil = ease.outBack(clamp(s / 0.22)); return pose({ chest: { pitch: -10 * recoil }, head: { pitch: -8 * recoil }, armL: { abduct: 40 * recoil, flex: 35 * recoil }, armR: { abduct: 40 * recoil, flex: 35 * recoil }, elbowL: 70 * recoil, elbowR: 70 * recoil, hipsOffset: [0, 0, -0.06 * recoil] }); },
  nod: (u, s, d, p) => pose({ head: { pitch: Math.sin(s * (p.speed || 9)) * (p.amount || 10) } }),
  shake_head: (u, s, d, p) => pose({ head: { yaw: Math.sin(s * (p.speed || 11)) * (p.amount || 16) } }),
  lean_in: () => pose({ chest: { pitch: 12 }, waist: { pitch: 6 }, head: { pitch: -8 } }),
  lean_back: () => pose({ chest: { pitch: -10 }, waist: { pitch: -4 }, head: { pitch: 6 } }),
  thinking: () => pose({ armR: { flex: 70, abduct: -20 }, elbowR: { bend: 135, twist: 10 }, armL: { flex: 30, abduct: -15 }, elbowL: { bend: 100, twist: 30 }, head: { roll: 8, pitch: -6 } }),
  look_around: (u, s) => pose({ head: { yaw: Math.sin(s * 2.4) * 45, pitch: -5 }, chest: { yaw: Math.sin(s * 2.4 - 0.4) * 12 } }),
  sad_slump: () => pose({ chest: { pitch: 14 }, head: { pitch: 18 }, armL: { abduct: 2 }, armR: { abduct: 2 }, hipsOffset: [0, -0.02, 0] }),
  cry: (u, s) => pose({ armL: { flex: 95, abduct: -18 }, elbowL: 135, armR: { flex: 95, abduct: -18 }, elbowR: 135, head: { pitch: 20 + Math.sin(s * 14) * 3 }, chest: { pitch: 14 + Math.sin(s * 14) * 2 } }),
  laugh: (u, s) => pose({ chest: { pitch: -10 + Math.sin(s * 16) * 4 }, head: { pitch: -14 + Math.sin(s * 16) * 5 }, armL: { flex: 20, abduct: -10 }, elbowL: 80, armR: { flex: 20, abduct: -10 }, elbowR: 80 }),
  // one clenched fist comes up in front of the chest and trembles (REF_022 shot 41: the kid's jealous fist in the foreground)
  fist_up: (u, s, d, p) => { const side = p.side || "R", r = ease.outCubic(clamp(u / (p.rise ?? 0.2))), k = Math.sin(s * (p.rate ?? 22)) * (p.shake ?? 2) * r;
    return pose({ [`arm${side}`]: { flex: (p.flex ?? 70) * r + k, abduct: (p.abduct ?? 5) * r, twist: (p.swing ?? -20) * r }, [`elbow${side}`]: { bend: (p.bend ?? 110) * r }, [`hand${side}`]: { curl: 100, thumb: 60 },
      chest: { pitch: (p.lean ?? 4) * r } }); },
  angry_fists: (u, s) => pose({ armL: { abduct: 22, flex: 10 }, armR: { abduct: 22, flex: 10 }, elbowL: 65, elbowR: 65, chest: { pitch: 8 }, head: { pitch: -6 + Math.sin(s * 18) * 2 } }),
  stomp: (u, s) => { const k = Math.max(0, Math.sin(s * 9)); return pose({ legR: { flex: 40 * k }, kneeR: 60 * k, armL: { abduct: 25 }, armR: { abduct: 25 }, elbowL: 70, elbowR: 70, chest: { pitch: 8 } }); },
  thumbs_up: (u, s, d, p) => { const side = p.side || "R"; return pose({ [`arm${side}`]: { flex: 55, abduct: 14 }, [`elbow${side}`]: { bend: 95, twist: -30 }, [`hand${side}`]: { curl: 100, index: 100, thumb: -40 }, head: { pitch: -3, roll: side === "R" ? -4 : 4 }, chest: { yaw: side === "R" ? -6 : 6 } }); },
  // kneel on one knee (side = the knee that goes down), torso leaning in; drop = hip drop in metres (~upper leg length)
  kneel: (u, s, d, p) => { const dn = p.side || "R", up = dn === "R" ? "L" : "R"; return pose({ hipsOffset: [0, -(p.drop ?? 0.3), 0], [`leg${up}`]: { flex: 88, abduct: 6 }, [`knee${up}`]: 92, [`ankle${up}`]: 4,
    [`leg${dn}`]: { flex: p.back ?? 6, abduct: 4 }, [`knee${dn}`]: 92, [`ankle${dn}`]: -40, waist: { pitch: p.lean ?? 18 }, chest: { pitch: (p.lean ?? 18) * 0.6 } }); },
  // stand bent over at the waist (reaching into something low), knees soft
  bend_over: (u, s, d, p) => { const b = p.lean ?? 38; return pose({ waist: { pitch: b, yaw: p.yaw ?? 0 },  /* yaw: turn the bent torso (a shoulder away from a neighbour) */ chest: { pitch: b * 0.25 }, legL: { flex: p.hip ?? 6 }, legR: { flex: p.hip ?? 6 }, kneeL: p.knee ?? 10, kneeR: p.knee ?? 10, ankleL: -(p.knee ?? 10) * 0.5, ankleR: -(p.knee ?? 10) * 0.5 }); },
  // reach down and forward with one hand (into a basket, toward the floor)
  reach_down: (u, s, d, p) => { const side = p.side || "R"; return pose({ [`arm${side}`]: { flex: p.flex ?? 55, abduct: p.abduct ?? -8 }, [`elbow${side}`]: { bend: p.bend ?? 20 }, [`wrist${side}`]: { flex: p.wflex ?? 10 }, chest: { pitch: p.pitch ?? 8 }, head: { pitch: p.head ?? 12 } }); },
  // hold a paper up to read it: upper arm down, forearm forward/up across the chest
  read_note: (u, s, d, p) => { const side = p.side || "R"; return pose({ [`arm${side}`]: { flex: p.flex ?? 22, abduct: p.abduct ?? 4, twist: p.twist ?? 0 }, [`elbow${side}`]: { bend: p.bend ?? 95, twist: p.etwist ?? 0 }, [`wrist${side}`]: { flex: p.wflex ?? 0 }, head: { pitch: p.head ?? 6 } }); },
  hold_object: (u, s, d, p) => { const side = p.side || "R"; return pose({ [`arm${side}`]: { flex: p.flex ?? 45, abduct: p.abduct ?? 4 }, [`elbow${side}`]: { bend: p.bend ?? 70, twist: p.twist ?? 10 } }); },
  give: (u, s, d, p) => { const side = p.side || "R"; const r = ease.inOutCubic(clamp(u * 2)); return pose({ [`arm${side}`]: { flex: 30 + 50 * r, abduct: 5 }, [`elbow${side}`]: 70 - 55 * r, chest: { pitch: 6 * r } }); },
  phone: () => pose({ armR: { flex: 60, abduct: -12 }, elbowR: { bend: 105, twist: 15 }, armL: { flex: 55, abduct: -10 }, elbowL: { bend: 100, twist: 15 }, head: { pitch: 22 } }),
  knock: (u, s) => { const k = Math.max(0, Math.sin(s * 14)); return pose({ armR: { flex: 85, abduct: 8 }, elbowR: { bend: 70 + 30 * k } }); },
  bow: () => pose({ waist: { pitch: 30 }, chest: { pitch: 10 }, head: { pitch: 10 } }),
  fall: (u) => { const f = ease.inCubic(clamp(u * 1.5)); return pose({ hipsOffset: [0, -0.45 * f, 0], chest: { pitch: -60 * f }, legL: { flex: 70 * f }, legR: { flex: 80 * f }, kneeL: 30 * f, kneeR: 20 * f, armL: { abduct: 70 * f }, armR: { abduct: 70 * f } }); },
  sit_stand: () => ({}),
  // hug a post that stands just in front of one shoulder (REF_022 shot 22): that arm wraps the far side of the post,
  // the other crosses the chest to meet it in front; side = the shoulder the post is at
  hug_post: (u, s, d, p) => { const o = p.side === "L" ? "R" : "L", n = p.side === "L" ? "L" : "R";
    return pose({ [`arm${n}`]: { flex: p.flexNear ?? 72, abduct: p.abNear ?? 6 }, [`elbow${n}`]: { bend: p.bendNear ?? 80 }, [`arm${o}`]: { flex: p.flexFar ?? 78, abduct: p.abFar ?? -42 }, [`elbow${o}`]: { bend: p.bendFar ?? 55 },
      chest: { yaw: (p.side === "L" ? 1 : -1) * (p.turn ?? 8) }, head: { roll: (p.side === "L" ? 1 : -1) * (p.lean ?? 4) } }); },
  // a two-person hug (13 Dec, moments library): both arms come forward and wrap, chest leans in, head tilts; params.lean
  hug: (u, s, d, p) => { const r = ease.inOutCubic(clamp(u * 3)); return pose({ armL: { flex: 78 * r, abduct: -30 * r }, armR: { flex: 78 * r, abduct: -30 * r }, elbowL: { bend: 70 * r }, elbowR: { bend: 70 * r },
      chest: { pitch: (p.lean ?? 8) * r }, head: { roll: 8 * r, pitch: 4 * r } }); },
  // blown through the air lying on one side (REF_022 shot 22 Kevin): the whole body rolls about the hips and lifts
  fly_roll: (u, s, d, p) => pose({ hips: { roll: p.roll ?? -90, pitch: p.pitch ?? 0 }, hipsOffset: [0, p.lift ?? 0.8, 0], legL: { flex: 4 }, legR: { flex: 4 } }),
  // carry something in front with both hands at the waist (a pillow, a box)
  // both arms up overhead, reaching for a high shelf (REF_022 shot 33: Dad on the stool going for the cookie jar)
  reach_up: (u, s, d, p) => pose({ armL: { flex: p.flexL ?? p.flex ?? 165, abduct: p.abduct ?? 8 }, armR: { flex: p.flexR ?? p.flex ?? 165, abduct: p.abduct ?? 8 }, elbowL: { bend: p.bendL ?? p.bend ?? 25 }, elbowR: { bend: p.bendR ?? p.bend ?? 25 }, chest: { pitch: p.lean ?? -6 }, head: { pitch: p.look ?? -18, yaw: p.lookYaw ?? 0 } }),
  carry_front: (u, s, d, p) => pose({ armL: { flex: p.flex ?? 22, abduct: p.abduct ?? -4 }, armR: { flex: p.flex ?? 22, abduct: p.abduct ?? -4 }, elbowL: { bend: p.bend ?? 38 }, elbowR: { bend: p.bend ?? 38 }, chest: { pitch: -3 } }),
  // sit down where you stand (on a low ledge: drop = how far the hips sink); optional per-leg flexL/flexR, kneeL/kneeR, ankleL/ankleR, abductL/abductR (a lopsided crouch)
  sit_down: (u, s, d, p) => pose({ legL: { flex: p.flexL ?? p.flex ?? 85, abduct: p.abductL ?? 0 }, legR: { flex: p.flexR ?? p.flex ?? 85, abduct: p.abductR ?? 0 }, kneeL: p.kneeL ?? p.knee ?? 85, kneeR: p.kneeR ?? p.knee ?? 85, ankleL: p.ankleL ?? p.ankle ?? 0, ankleR: p.ankleR ?? p.ankle ?? 0, hipsOffset: [0, -(p.drop ?? 0.36), p.back ?? -0.05], chest: { pitch: p.lean ?? -3 }, armL: { abduct: p.arms ?? 14 }, armR: { abduct: p.arms ?? 14 } }),
  // lie back on a slope: the whole body reclines about the hips, legs forward along the run-out, arms out on the rails
  lie_back: (u, s, d, p) => { const r = p.recline ?? 53; return pose({ hips: { pitch: -r }, legL: { flex: p.legFlex ?? r * 0.8 }, legR: { flex: p.legFlex ?? r * 0.8 }, kneeL: p.knee ?? 8, kneeR: p.knee ?? 8, ankleL: p.ankle ?? -10, ankleR: p.ankle ?? -10,
    armL: { abduct: p.arms ?? 22, flex: p.armFlex ?? 10 }, armR: { abduct: p.arms ?? 22, flex: p.armFlex ?? 10 }, elbowL: p.elbow ?? 12, elbowR: p.elbow ?? 12, head: { pitch: p.head ?? 18 }, hipsOffset: p.offset ?? [0, -0.3, 0] }); },
  // talk beats: small two-handed gestures that read as explaining
  gesture_talk: (u, s, d, p) => { const ph = p.seed || 0; const a = 0.5 + 0.5 * Math.sin(s * 6.2 + ph); const b = 0.5 + 0.5 * Math.sin(s * 4.7 + ph * 1.7); const big = p.big ? 1.4 : 1; return pose({ armR: { flex: (30 + 42 * a) * big, abduct: 14 + 10 * b }, elbowR: { bend: 55 + 30 * a, twist: -20 }, armL: { flex: (20 + 36 * b) * big, abduct: 12 + 8 * a }, elbowL: { bend: 45 + 30 * b, twist: -20 }, chest: { yaw: (a - b) * 5 } }); },
  open_palms: (u, s, d, p) => pose({ armL: { flex: p.flex ?? 30, abduct: p.abduct ?? 25 }, armR: { flex: p.flex ?? 30, abduct: p.abduct ?? 25 }, elbowL: { bend: p.bend ?? 55, twist: p.twist ?? -45 }, elbowR: { bend: p.bend ?? 55, twist: p.twist ?? -45 }, wristL: { flex: p.wrist ?? 0 }, wristR: { flex: p.wrist ?? 0 }, head: { pitch: -4 } }),  // params flex/abduct/bend/twist/wrist (defaults = the old fixed pose)
  // ruffle a shorter character's hair at your side (REF_022 shot 39: Dad pats the kid). The arm swings out to the side and
  // up (abduct), the forearm drops onto the head (bend), the hand flat; a quick side-to-side rub (rub deg at rate).
  // one arm swings up and across toward a partner for a high five (REF_022 shot 40): flex up, abduct toward them, a near-straight elbow
  high_five: (u, s, d, p) => { const side = p.side || "R", sg = side === "R" ? 1 : -1, r = ease.outBack ? ease.outBack(clamp(u / (p.rise ?? 0.45))) : ease.outCubic(clamp(u / (p.rise ?? 0.45)));
    return pose({ [`arm${side}`]: { flex: (p.flex ?? 150) * r, abduct: (p.abduct ?? 25) * r }, [`elbow${side}`]: { bend: (p.bend ?? 25) * r }, [`hand${side}`]: { curl: 5, thumb: 25 },
      chest: { roll: -sg * (p.lean ?? 5) * r, yaw: -sg * (p.turn ?? 10) * r }, head: { pitch: -(p.look ?? 10) * r } }); },
  pat_head: (u, s, d, p) => { const side = p.side || "R", sg = side === "R" ? 1 : -1, r = ease.outCubic(clamp(u / (p.rise ?? 0.25))), w = Math.sin(s * (p.rate ?? 16)) * (p.rub ?? 6) * r;
    return pose({ [`arm${side}`]: { flex: (p.flex ?? 20) * r, abduct: (p.abduct ?? 70) * r + w, twist: (p.twist ?? 0) * r }, [`elbow${side}`]: { bend: (p.bend ?? 60) * r, twist: (p.etwist ?? 0) * r }, [`wrist${side}`]: { side: (p.wrist ?? 0) * r },
      [`hand${side}`]: { curl: 15, thumb: 10 }, chest: { roll: sg * (p.lean ?? 4) * r, yaw: sg * (p.turn ?? 8) * r }, head: { yaw: sg * (p.look ?? 20) * r, pitch: (p.nod ?? 8) * r } }); },
  scratch_head: (u, s) => pose({ armR: { flex: 120, abduct: 40 }, elbowR: { bend: 125 + Math.sin(s * 16) * 8 }, head: { roll: -10, pitch: 6 } }),
  arm_out_stop: (u, s, d, p) => { const side = p.side || "R"; return pose({ [`arm${side}`]: { flex: 88, abduct: 4 }, [`elbow${side}`]: 4, [`wrist${side}`]: { flex: -70 }, chest: { pitch: -5 } }); },
};

// Default in/out blend timing per clip (seconds); anticipation via inOutBack on entering big poses.
const CLIP_TIMING = { jump: [0.01, 0.01], fall: [0.05, 0.3], shocked: [0.08, 0.4], celebrate: [0.2, 0.3] };

export class AnimationDirector {
  constructor(spec, characters, world) {
    this.spec = spec; this.chars = characters; this.world = world;
    this.tracks = {};
    for (const c of characters) this.tracks[c.id] = this.compileTracks(c);
    // held props: performance.holds = [{prop, side, start, end, at:[x,y,z], rot:[deg]}] parent a prop to a wrist for a
    // time window; performance.hide = [{name, start, end}] hides a named mesh of the character (or its vehicle)
    for (const c of characters) {
      const tr = this.tracks[c.id];
      tr.holds = (tr.tl.holds || []).map((h) => {
        const o = P[h.prop](h.opts || {}); const at = h.at || [0, -0.1, 0.03], rot = (h.rot || [0, 0, 0]).map((v) => v * D);
        o.position.set(...at); o.rotation.set(...rot); o.visible = false; c.joints[h.joint || `wrist${h.side || "R"}`].add(o);  // h.joint: any joint, e.g. "head" for a hat
        return { o, start: h.start ?? -1e9, end: h.end ?? 1e9 };
      });
      tr.hides = (tr.tl.hide || []).map((h) => ({ o: c.root.getObjectByName(h.name), start: h.start ?? -1e9, end: h.end ?? 1e9 })).filter((h) => h.o);
    }
  }

  compileTracks(c) {
    const S = this.spec; const id = c.id;
    const tl = (S.performance || {})[id] || {};
    const lines = (S.dialogue || []).filter((l) => l.speaker === id);
    const listening = (S.dialogue || []).filter((l) => l.speaker !== id);
    const seed = [...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0;
    const r = rng(seed);
    // blink schedule: 2.2-5s gaps with occasional doubles
    const blinks = []; let t = r.range(0.3, 1.5);
    while (t < (S.duration || 60) + 1) { blinks.push(t); if (r() < 0.15) blinks.push(t + 0.28); t += r.range(2.2, 5.0); }
    return { tl, lines, listening, seed, blinks, energy: c.cfg.motion?.energy ?? 1, posture: c.cfg.motion?.posture ?? 0 };
  }

  resolvePoint(target) {
    if (!target) return null;
    if (Array.isArray(target)) return new THREE.Vector3(...target);
    if (typeof target === "string") {
      const [cid, part] = target.split(".");
      const ch = this.chars.find((c) => c.id === cid);
      if (ch) return ch.worldPoint(part || "head");
      if (this.world.anchors[cid]) { const a = this.world.anchor(cid); return a.position.clone().add(new THREE.Vector3(0, 1.5, 0)); }
      if (target === "camera") return this.cameraPos?.clone();
      return null;
    }
    if (typeof target === "object" && typeof target.rel === "string") {  // {rel: "MOM.head", offset?: [x,y,z]} (same form the camera uses)
      const p = this.resolvePoint(target.rel); if (p && target.offset) p.add(new THREE.Vector3(...target.offset));
      return p;
    }
    throw new Error(`Unknown point target ${JSON.stringify(target)}: use [x,y,z], "CHAR.part", "camera" or {rel, offset}`);
  }

  // Root transform from keyed path [{t, at:[x,y,z] | anchor, face: angle | target}] with walk detection.
  root(c, t) {
    const tr = this.tracks[c.id]; const path = tr.tl.path || [{ t: 0, at: tr.tl.at || [0, 0, 0], facing: tr.tl.facing || 0 }];
    const pts = path.map((k) => {
      let p, ry = k.facing !== undefined ? k.facing * D : undefined;
      if (k.anchor) { const a = this.world.anchor(k.anchor, k.offset || [0, 0, 0]); p = a.position; if (ry === undefined) ry = a.rotationY; }
      else p = new THREE.Vector3(...(k.at || [0, 0, 0]));
      return { t: k.t, p, ry, faceTarget: k.faceTarget, ease: k.ease, gait: k.gait, turn: k.turn, steer: k.steer };
    });
    let i = 0; while (i < pts.length - 1 && pts[i + 1].t <= t) i++;
    const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
    let pos, moving = false, speed = 0, dir = null, gait = b.gait || "walk", steerRy = null;
    if (b === a || t <= a.t) pos = a.p.clone();
    else {
      // key.steer: a rolled thing (stroller, cart) turns between the keys' facings instead of facing its travel
      if (b.steer && a.ry !== undefined && b.ry !== undefined) steerRy = lerpAngle(a.ry, b.ry, clamp((t - a.t) / (b.t - a.t)));
      const span = b.t - a.t; const u = clamp((t - a.t) / span);
      // ease in/out of walking so starts and stops are not instant
      const e = getEase(b.ease || "inOutSine")(u);
      // gait "slide" (a shuffle back onto a seat, a cheat between framings) keeps the keyed facings instead of facing its travel
      if (b.gait === "slide" && steerRy === null) steerRy = lerpAngle(a.ry ?? b.ry ?? 0, b.ry ?? a.ry ?? 0, e);
      pos = a.p.clone().lerp(b.p, e);
      const dist = a.p.distanceTo(b.p);
      moving = dist > 0.05 && u > 0 && u < 1;
      const du = 1e-3; const e2 = getEase(b.ease || "inOutSine")(clamp(u + du));
      speed = (dist * (e2 - e)) / (span * du);
      dir = b.p.clone().sub(a.p).setY(0).normalize();
    }
    // facing: explicit angle, a target, or direction of travel
    let ry = a.ry ?? 0;
    if (steerRy !== null) ry = steerRy;
    else if (moving && dir) ry = Math.atan2(dir.x, dir.z);
    else if (a.faceTarget || (b.faceTarget && t >= b.t)) {
      const tp = this.resolvePoint((t >= b.t ? b : a).faceTarget); if (tp) ry = Math.atan2(tp.x - pos.x, tp.z - pos.z);
    } else if (t >= b.t && b.ry !== undefined) ry = b.ry;
    // smooth turn into the new facing over 0.45s: after arriving from a walk, or when re-oriented in place
    const td = a.turn ?? 0.45;  // per-key turn time (a startled spin is quicker than a settle)
    if (!moving && steerRy === null && !a.steer && a.gait !== "slide" && i > 0 && t - a.t < td && pts[i - 1]) {
      const prev = pts[i - 1]; const prevDir = a.p.clone().sub(prev.p).setY(0);
      let from = null;
      const teleport = a.t - prev.t < 0.05;  // a cut-jump (repositioned across a cut) is not a walk: no arrival turn
      if (teleport) from = null;
      else if (prevDir.length() > 0.05) from = Math.atan2(prevDir.x, prevDir.z);
      else if (prev.faceTarget) { const tp = this.resolvePoint(prev.faceTarget); if (tp) from = Math.atan2(tp.x - pos.x, tp.z - pos.z); }
      else if (prev.ry !== undefined) from = prev.ry;
      if (from !== null) { const k = ease.inOutCubic(clamp((t - a.t) / td)); ry = lerpAngle(from, ry, k); }
    }
    // distance travelled for gait phase
    let travelled = 0; for (let k = 0; k < i; k++) travelled += pts[k].p.distanceTo(pts[k + 1].p);
    travelled += a.p.distanceTo(pos);
    return { pos, ry, moving, speed, travelled, gait };
  }

  evaluate(t, camera) {
    this.cameraPos = camera?.position;
    for (const c of this.chars) this.evaluateChar(c, t);
  }

  evaluateChar(c, t) {
    const tr = this.tracks[c.id]; const tl = tr.tl; const E = tr.energy;
    const rootInfo = this.root(c, t);
    c.root.position.copy(rootInfo.pos);
    c.root.rotation.y = rootInfo.ry;
    for (const h of tr.holds) h.o.visible = t >= h.start && t < h.end;
    for (const h of tr.hides) h.o.visible = !(t >= h.start && t < h.end);
    // scale track (the "shrink" gag): [{t, s, dur}] steps with a small overshoot pop; dur 0 = instant
    const sk = typeof tl.scale === "number" ? [{ t: -1e9, s: tl.scale, dur: 0 }] : tl.scale || [];  // a number = constant scale (fit a cast to a set)
    if (sk.length) {
      let v = 1, from = 1;
      for (const k of sk) { if (t < k.t) break; from = v; const d = k.dur ?? 0.22; const u = d > 0 ? clamp((t - k.t) / d) : 1; v = from + (k.s - from) * (k.ease ? getEase(k.ease) : ease.outBack)(u); }  // ease: smooth cheat-scaling between framings
      c.root.scale.setScalar(v);
    }
    if (c.vehicle) {  // riders sit at the vehicle's seat; wheels roll with the distance travelled along the vehicle's facing
      c.root.position.y += (c.seatLift || 0) * c.root.scale.x;
      const fwd = rootInfo.pos.x * Math.sin(rootInfo.ry) + rootInfo.pos.z * Math.cos(rootInfo.ry);
      for (const w of c.vehicle.userData.wheels || []) w.rotation.x = fwd / Math.max(0.02, w.position.y);
    }
    let acc = addPose({}, REST);
    const phaseSeed = tr.seed % 1000;

    // --- base layer ---
    const sitting = (tl.sit || []).some((s) => t >= s.start && t <= s.end);
    let walkHipY = null;  // set while the walk cycle runs: its own vertical bob, replaced by the foot plant below
    if (rootInfo.moving && !c.vehicle && rootInfo.gait !== "slide") {  // gait "slide": reposition between framings without a walk cycle
      const run = rootInfo.gait === "run";
      const stride = run ? 1.5 : 0.95;
      const ph = (rootInfo.travelled / stride) * Math.PI * 2;
      const amp = clamp(rootInfo.speed / (run ? 3.5 : 1.4), 0, 1.2);
      const sw = Math.sin(ph), cw = Math.cos(ph);
      const legA = (run ? 42 : 28) * amp, armA = (run ? 50 : 26) * amp;
      // a hand that carries something (world extra `hold` on handL/R or wristL/R) does not swing: no mug spilt mid-walk
      const held = (tr.heldSides ||= new Set((this.world.extraList || []).filter((e) => e.ex.hold?.char === c.id && /^(hand|wrist)[LR]$/.test(e.ex.hold.bone || "handR")).map((e) => (e.ex.hold.bone || "handR").slice(-1))));
      const swL = held.has("L") ? 0 : 1, swR = held.has("R") ? 0 : 1;
      walkHipY = Math.abs(cw) * 0.035 * amp - 0.015 * amp;
      // ankle flex counters 60% of the leg's pitch (thigh flex minus knee bend), so the long blocky foot stays within ~20 deg
      // of flat: a heel-strike toe-up at the front, a heel-up toe-off behind. Unflexed, both feet pitched ~33 deg and the
      // heel / toe corner dug 4-5 cm into the floor.
      const kL = Math.max(0, -cw) * (run ? 70 : 40) * amp + 5, kR = Math.max(0, cw) * (run ? 70 : 40) * amp + 5;
      const flat = 0.6;
      acc = addPose(acc, pose({
        legL: { flex: sw * legA }, legR: { flex: -sw * legA },
        kneeL: kL, kneeR: kR,
        ankleL: Math.max(0, sw) * 10 * amp - flat * (sw * legA - kL), ankleR: Math.max(0, -sw) * 10 * amp - flat * (-sw * legA - kR),
        armL: { flex: -sw * armA * swL, abduct: 4 }, armR: { flex: sw * armA * swR, abduct: 4 },
        elbowL: (15 + Math.max(0, -sw) * (run ? 60 : 18)) * swL, elbowR: (15 + Math.max(0, sw) * (run ? 60 : 18)) * swR,
        chest: { yaw: sw * 6 * amp, pitch: run ? 10 : 3 }, hips: { yaw: -sw * 5 * amp, roll: cw * 2 * amp },
        head: { yaw: -sw * 3 * amp },
        hipsOffset: [0, walkHipY, 0],
      }));
    } else if (sitting) {
      acc = addPose(acc, pose({ legL: { flex: 88 }, legR: { flex: 88 }, kneeL: 88, kneeR: 88, hipsOffset: [0, -0.36, -0.05], chest: { pitch: -3 } }));
    } else if (!tl.still) {  // performance.still: a rigid Roblox stand, no sway (REF_022 shot 18 crowd and kid)
      // idle: breathing, weight shift, micro head drift
      const br = Math.sin(t * 2.0 + phaseSeed) * 0.5 + 0.5;
      const shift = fbm1(t * 0.23, phaseSeed);
      acc = addPose(acc, pose({
        chest: { pitch: -br * 1.5 + tr.posture * -4, roll: shift * 1.2 },
        hips: { roll: shift * 2.2, yaw: fbm1(t * 0.17, phaseSeed + 3) * 3 },
        legL: { abduct: 2 + Math.max(0, shift) * 2 }, legR: { abduct: 2 + Math.max(0, -shift) * 2 },
        kneeL: 3 + Math.max(0, -shift) * 6, kneeR: 3 + Math.max(0, shift) * 6,
        armL: { flex: br * 1.5 }, armR: { flex: br * 1.5 },
        head: { pitch: fbm1(t * 0.31, phaseSeed + 5) * 2.5, yaw: fbm1(t * 0.27, phaseSeed + 9) * 4, roll: fbm1(t * 0.21, phaseSeed + 11) * 2 },
        hipsOffset: [0, -Math.abs(shift) * 0.006, 0],
      }));
    }

    // --- speaking / listening automatic layer ---
    const speaking = tr.lines.find((l) => t >= l.start - 0.05 && t <= l.end + 0.1);
    if (speaking && !tl.noAutoGesture) {
      const w = envelope(t, speaking.start - 0.25, speaking.end + 0.45, 0.35, 0.5);
      const intensity = (speaking.gesture_intensity ?? 0.8) * E;
      const s = t - speaking.start;
      // word emphasis beats -> head bobs
      let beat = 0;
      for (const wd of speaking.words || []) { const dt = t - wd.s; if (dt > -0.05 && dt < 0.35 && (wd.stress || wd.w.length > 5)) beat = Math.max(beat, Math.sin(clamp((dt + 0.05) / 0.4) * Math.PI)); }
      if (!(speaking.no_hands)) acc = addPose(acc, CLIPS.gesture_talk(0, s, 0, { seed: phaseSeed + speaking.start, big: intensity > 1.1 }), w * clamp(intensity * 0.8, 0, 1));
      acc = addPose(acc, pose({ head: { pitch: beat * 6 * intensity - 2, yaw: Math.sin(s * 1.7 + phaseSeed) * 5 }, chest: { pitch: beat * 2 } }), w);
    } else {
      const other = tr.listening.find((l) => t >= l.start && t <= l.end + 0.2);
      if (other && !tl.noAutoListen) {
        const w = envelope(t, other.start, other.end + 0.3, 0.4, 0.5);
        const s = t - other.start;
        const nodPhase = Math.max(0, Math.sin(s * 2.1 + phaseSeed)) ** 4;
        acc = addPose(acc, pose({ head: { pitch: nodPhase * 7 * (other.listener_nods ?? 1), roll: 4 * Math.sin(s * 0.6 + phaseSeed) } }), w * 0.8);
      }
    }

    // --- timed action clips ---
    for (const a of tl.actions || []) {
      if (t < a.start - 0.6 || t > a.end + 0.8) continue;
      const clip = CLIPS[a.clip]; if (!clip) continue;
      const [ti, to] = CLIP_TIMING[a.clip] || [a.in ?? 0.28, a.out ?? 0.35];
      const w = envelope(t, a.start, a.end, a.in ?? ti, a.out ?? to, a.anticipate ? (x) => ease.inOutBack(x) : ease.inOutCubic, ease.inOutCubic) * (a.weight ?? 1);
      if (w <= 0) continue;
      const s = Math.max(0, t - a.start); const u = clamp(s / Math.max(1e-3, a.end - a.start));
      acc = addPose(acc, clip(u, s, a.end - a.start, a.params || {}), w);
    }

    // --- gaze: head turns toward target, eyes do the rest ---
    let gazeX = 0, gazeY = 0;
    const gk = tl.gaze || [];
    const gaze = sampleGaze(gk, t);
    let gp = null;
    if (gaze) gp = this.resolvePoint(gaze.target);
    else if (speaking?.addressee) gp = this.resolvePoint(`${speaking.addressee}.eyes`);
    else { const other = tr.listening.find((l) => t >= l.start - 0.3 && t <= l.end + 0.6); if (other) gp = this.resolvePoint(`${other.speaker}.eyes`); }
    if (gp) {
      c.root.updateMatrixWorld(true);
      const headW = new THREE.Vector3(); c.joints.neck.getWorldPosition(headW); headW.y += c.dims.hh * 0.5;
      const local = gp.clone().sub(headW);
      const yawWorld = Math.atan2(local.x, local.z);
      let yaw = wrap(yawWorld - c.root.rotation.y) / D;
      const pitch = -Math.atan2(local.y, Math.hypot(local.x, local.z)) / D;
      const k = gaze ? gaze.w : 1;
      const headYaw = clamp(yaw, -45, 45) * 0.7, headPitch = clamp(pitch, -30, 30) * 0.6;
      acc = addPose(acc, pose({ head: { yaw: headYaw * 0.7, pitch: headPitch * 0.7 }, neck: { yaw: headYaw * 0.3, pitch: headPitch * 0.3 }, chest: { yaw: clamp(yaw - headYaw, -35, 35) * 0.5 } }), k);
      gazeX = clamp((yaw - headYaw) / 25, -1, 1) * k; gazeY = clamp(-(pitch - headPitch) / 20, -1, 1) * k;
    }

    // apply pose to joints
    if (walkHipY !== null && tr.restSole === undefined) tr.restSole = this.restSoleY(c);
    for (const [jn, j] of Object.entries(c.joints)) {
      const r = acc[jn] || [0, 0, 0];
      j.quaternion.copy(j.userData.restQuat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], "YXZ")));
    }
    const ho = acc.__hipsOffset || [0, 0, 0];
    c.joints.hips.position.copy(c.rest.hips).add(new THREE.Vector3(...ho));
    // foot plant: while walking, the hips ride at the height that puts the lowest sole corner exactly at the rest sole level
    // (heel on the front foot, toe on the back foot), so the stance foot neither sinks nor floats. Vertical hip offsets from
    // other layers (a hop, a slump) are kept on top of the plant.
    if (walkHipY !== null) {
      const other = ho[1] - walkHipY;
      c.joints.hips.position.y = c.rest.hips.y;
      c.joints.hips.position.y += tr.restSole - this.soleY(c) + other;
    }

    // --- face ---
    c.face.update(this.faceParams(c, t, speaking, { gazeX, gazeY }));
  }

  // lowest corner of the ankle meshes (shoe, sole, slipper) in root-local space, for the current pose
  soleY(c) {
    c.root.updateMatrixWorld(true);
    const inv = c.root.matrixWorld.clone().invert(), v = new THREE.Vector3(); let low = Infinity;
    for (const side of ["L", "R"]) c.joints[`ankle${side}`].traverse((m) => {
      if (!m.isMesh || !m.visible) return;
      const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const bb = g.boundingBox, toRoot = inv.clone().multiply(m.matrixWorld);
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(toRoot); if (v.y < low) low = v.y; }
    });
    return low;
  }
  restSoleY(c) {
    for (const j of Object.values(c.joints)) j.quaternion.copy(j.userData.restQuat);
    c.joints.hips.position.copy(c.rest.hips);
    return this.soleY(c);
  }

  faceParams(c, t, speaking, gaze) {
    const tr = this.tracks[c.id]; const keys = tr.tl.face || [];
    // expression track: near-instant decal swaps (default 0.05s, refs swap on a frame)
    let cur = { ...EXPRESSIONS.neutral };
    if (keys.length) {
      let i = -1; for (let k = 0; k < keys.length; k++) if (keys[k].t <= t) i = k;
      const prev = i >= 1 ? exprOf(keys[i - 1]) : exprOf({ expr: tr.tl.baseExpression || "neutral" });
      if (i >= 0) { const k = keys[i]; const u = getEase("inOutCubic")(clamp((t - k.t) / (k.dur ?? 0.05))); cur = blendExpression(prev, exprOf(k), u); }
      else cur = exprOf({ expr: tr.tl.baseExpression || "neutral" });
    } else cur = exprOf({ expr: tr.tl.baseExpression || "neutral" });
    const p = { ...cur };
    // gaze into eyes (combined with expression gaze offsets)
    p.gazeX = clamp((p.gazeX || 0) + gaze.gazeX, -1, 1); p.gazeY = clamp((p.gazeY || 0) + gaze.gazeY, -1, 1);
    // saccades: tiny eye darts
    p.gazeX += noise1(t * 1.3, tr.seed % 97) * 0.08; p.gazeY += noise1(t * 1.1, (tr.seed % 97) + 3) * 0.05;
    // blinks (0.16 s close/open)
    let blink = 0; for (const b of tr.blinks) { const dt = t - b; if (dt >= 0 && dt < 0.18) blink = Math.max(blink, Math.sin((dt / 0.18) * Math.PI)); }
    p.blink = Math.max(p.blink || 0, blink);
    // visemes while speaking override mouth shape, keeping some of the expression
    if (speaking && speaking.visemes?.length) {
      const vis = sampleViseme(speaking.visemes, t);
      const w = envelope(t, speaking.start - 0.05, speaking.end + 0.05, 0.06, 0.1);
      const intensity = speaking.mouth_intensity ?? 1;
      p.open = lerp(p.open || 0, (vis.open || 0) * intensity + Math.max(0, (p.open || 0) * 0.3), w);
      p.round = lerp(p.round || 0, vis.round || 0, w);
      p.wide = lerp(p.wide || 0, vis.wide || 0, w);
      p.press = lerp(p.press || 0, vis.press || 0, w);
      p.teethShow = lerp(p.teethShow || 0, vis.teethShow || 0, w);
      p.lipBite = lerp(p.lipBite || 0, vis.lipBite || 0, w);
      p.tongue = lerp(p.tongue || 0, vis.tongue || 0, w);
      p.smile = (p.smile || 0) * (1 - 0.35 * w);
    }
    return p;
  }
}

function exprOf(k) {
  const base = EXPRESSIONS[k.expr] || EXPRESSIONS.neutral; const i = k.intensity ?? 1;
  const o = {}; for (const f of FACE_PARAMS) o[f] = (base[f] || 0) * i + (k.params?.[f] || 0);
  return o;
}
function sampleViseme(list, t) {
  // crossfade between consecutive visemes over 60ms for smooth mouth motion
  let i = 0; while (i < list.length - 1 && list[i + 1].t <= t) i++;
  const a = list[i], b = list[Math.min(i + 1, list.length - 1)];
  const va = VISEMES[a.v] || VISEMES.rest, vb = VISEMES[b.v] || VISEMES.rest;
  const u = b === a ? 0 : ease.inOutSine(clamp((t - (b.t - 0.06)) / 0.06));
  const o = {}; for (const k of new Set([...Object.keys(va), ...Object.keys(vb)])) o[k] = lerp(va[k] || 0, vb[k] || 0, u);
  return o;
}
function sampleGaze(keys, t) {
  let cur = null; for (const k of keys) if (k.t <= t) cur = k;
  if (!cur || cur.target === null) return null;
  return { target: cur.target, w: ease.inOutCubic(clamp((t - cur.t) / (cur.dur ?? 0.35))) };
}
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const lerpAngle = (a, b, u) => a + wrap(b - a) * u;
