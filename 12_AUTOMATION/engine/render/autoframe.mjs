// Auto camera (13 Dec): turns shot intents into concrete cameras that read faces, in any set.
// A shot only says what it wants:
//   {"start": 0, "end": 2.5, "auto": {"subject": "BOY", "size": "close", "move": "push"}}
//   sizes: close | medium | full | wide | two (needs "with") | ots (over "with"'s shoulder onto subject)
//   move: static (default) | push | pull | follow (camera rides along with the subject)
//   angle: eye (default) | low | high        side: prefer the subject's left (+1) or right (-1), 0 = either
// The search orbits the subject's face direction and keeps the camera whose face readability, foreground clutter and
// frame coverage pass at the start, middle and end of the shot (the same measures the shot gate uses, from vision.mjs).
// Face key and, at night, a rim light are added automatically. Unresolvable shots fall back one size wider.
// Usage: node render/autoframe.mjs --scene in.json [--out resolved.json]   (default: writes in place)
// Exit code: 0 all resolved, 1 some shots fell back or failed (see the printed notes), 2 crash.
import fs from "node:fs";
import path from "node:path";
import "./nodeShim.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]?.startsWith("--") || arr[i + 1] === undefined ? "1" : arr[i + 1]]] : acc), []));
if (!args.scene) { console.error("--scene is required"); process.exit(2); }

// shot sizes: lens and head height as a share of the frame height (13 Dec, measured on renders: close-up head ~26%,
// chest-up ~16%, full body ~10% for the classic cast). Wide shots judge the frame loosely: props in the foreground are fine.
export const SIZES = {
  close: { fov: 30, frac: 0.26, look: (c) => -0.35 },
  medium: { fov: 34, frac: 0.16, look: (c) => -1.0 },
  full: { fov: 38, frac: 0.1, look: (c) => -2.0 },
  wide: { fov: 44, frac: 0.04, look: (c) => -2.4, loose: true },
};
const WIDER = { close: "medium", medium: "full", full: "wide", two: "ots", ots: "medium", wide: null };

try {
  const THREE = await import("three");
  const { Engine } = await import("../src/engine.js");
  const { makeVision } = await import("./vision.mjs");
  const scenePath = path.resolve(args.scene), spec = JSON.parse(fs.readFileSync(scenePath, "utf8"));
  for (const s of spec.camera?.shots || []) if (s.auto && !s.from) Object.assign(s, { kind: "static", fov: 35, from: { rel: `${s.auto.subject}.head`, offset: [0, 0, 3], frame: "world" }, lookAt: { rel: `${s.auto.subject}.head`, offset: [0, 0, 0], frame: "world" } });  // placeholder so the engine can step
  const e = new Engine();
  e.buildScene(spec, { mode: "raster", width: spec.width || 1080, height: spec.height || 1920, fps: spec.fps || 30 });
  const V = makeVision(THREE, e), aspect = (spec.width || 1080) / (spec.height || 1920);
  const moods = JSON.parse(fs.readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "../../../05_WORLD_LIBRARY/lighting_presets/moods.json"), "utf8"));
  const night = /night|storm|dusk|dark/i.test(JSON.stringify([spec.world?.lighting, spec.world?.look, spec.world?.sky]));
  const faceLight = moods[spec.mood]?.face || (night ? moods.night.face : moods.day.face);  // the scene's mood decides the face key and rim
  const byId = (id) => { const c = e.characters.find((x) => x.id === id); if (!c) throw new Error(`auto shot: no character ${id}`); return c; };
  const hipsAt = (c) => c.worldPoint("hips");
  const r2 = (v) => v.toArray().map((x) => +x.toFixed(3));
  const flat = (v) => v.clone().setY(0).normalize();
  const report = [], T0 = Date.now();
  const rep = (x) => { report.push(x); console.log(`${x}  (${((Date.now() - T0) / 1000).toFixed(0)}s)`); };
  let bad = 0;

  function tooClose(C, ids) { return e.characters.some((o) => !ids.includes(o.id) && ["head", "chest", "hips"].some((j) => o.joints[j] && o.joints[j].getWorldPosition(new THREE.Vector3()).distanceTo(C) < 0.75)); }

  // Time-major search: pose the scene once per sample time and score every candidate camera there (stepTo is the
  // expensive part), then run the frame tests (clutter, coverage) only on survivors, best first, until one passes.
  // cand = { C: () => Vector3, L: () => Vector3, pen, faces: [char], ids: [id] } evaluated at the current pose.
  // interiors (13 Dec): a camera outside the room films the walls from behind; every candidate must stand inside it
  const room = e.world.room, inRoom = (C) => !room || (C.x > room.x0 + 0.25 && C.x < room.x1 - 0.25 && C.z > room.z0 + 0.25 && C.z < room.z1 - 0.25 && C.y < room.h - 0.25 && C.y > 0.2);
  function pick(s, cands, { minSum, minEach = 0.2, clutMid = 0.15, clutEnd = 0.22, coverMax = 0.3, edge = [0.82, 0.86], us = [0.15, 0.5, 0.85] }) {
    const times = us.map((u) => s.start + (s.end - s.start) * u);
    for (const cd of cands) { cd.sum = 0; cd.min = 9; cd.alive = true; cd.poses = []; }
    for (const t of times) {
      e.stepTo(t);
      for (const cd of cands) {
        if (!cd.alive) continue;
        V.cam.fov = cd.fov ?? 35;  // judge through the lens the shot will render with (13 Dec: was always the 35 deg placeholder)
        const C = cd.C(), L = cd.L();
        let f = 0, fmin = 9; for (const ch of cd.faces) { const v = V.faceScore(ch, C, L, edge); f += v; fmin = Math.min(fmin, v); }
        cd.sum += f; cd.min = Math.min(cd.min, fmin);
        if (cd.min < minEach || tooClose(C, cd.ids) || !inRoom(C)) { cd.alive = false; continue; }
        cd.poses.push([t, C, L, V.headCenter(cd.faces[0])]);
      }
    }
    const live = cands.filter((cd) => cd.alive && cd.sum >= minSum).map((cd) => ({ ...cd, score: cd.sum - cd.pen })).sort((a, b) => b.score - a.score);
    for (const cd of live) {
      let ok = true;
      for (const [k, [t, C, L, h]] of cd.poses.entries()) {
        e.stepTo(t); const dist = C.distanceTo(h); V.cam.fov = cd.fov ?? 35;
        if (V.clutter(C, L, dist, cd.ids) > (k === 1 ? clutMid : clutEnd) || (coverMax < 1 && V.coverage(C, L, dist, cd.ids) > coverMax)) { ok = false; break; }
      }
      if (ok) return cd;
    }
    return null;
  }

  // one subject: orbit the face direction; a candidate is a camera offset from the head (world frame) at mid-shot
  function solveSingle(s, a, size, tier = "all") {
    const c = byId(a.subject), Z = room && SIZES[size].loose ? { ...SIZES[size], fov: SIZES[size].fov + 12 } : SIZES[size], k = c.root.scale.x || 1, hh = c.dims.hh * k;  // a room wide opens the lens
    // a subject who walks off the mark gets a travelling camera; one who turns a long way is a reveal (judged after the turn)
    const yawAt = (t) => { e.stepTo(t); const f = flat(V.headFwd(c)); return [Math.atan2(f.x, f.z), hipsAt(c)]; };
    const [y0, p0] = yawAt(s.start + 0.05), [y1, p1] = yawAt(s.end - 0.05);
    const travels = p0.distanceTo(p1) > 0.6, turn = Math.abs(Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0))) > THREE.MathUtils.degToRad(60);
    if (travels && a.move !== "follow" && a.judge !== "end" && a.move !== "static") a = { ...a, move: "follow", _auto: "follow (subject travels)" };  // an arrival stays static
    // judge "end": an arrival, read where the subject ends up (they may start far or turned away)
    const us = turn ? [0.82, 0.9, 0.97] : a.judge === "end" ? [0.68, 0.82, 0.96] : [0.15, 0.5, 0.85], tm = s.start + (s.end - s.start) * us[1]; e.stepTo(tm);
    const hc = V.headCenter(c), hp = hipsAt(c), fwd = flat(V.headFwd(c)), af = Math.atan2(fwd.x, fwd.z);
    const lookOff = new THREE.Vector3(0, Z.look(c) * hh, 0);
    const D = hh / (Z.frac * 2 * Math.tan(THREE.MathUtils.degToRad(Z.fov) / 2));
    V.focus(hc, D * 1.4 + (a.move === "follow" ? 8 : 2));
    let baseY = a.angle === "low" ? Math.max(0.35, hp.y - 0.25) - hc.y : a.angle === "high" ? D * 0.5 : 0.04;
    if (room) baseY = Math.min(baseY, room.h - 0.45 - hc.y);  // a high angle in a room stops under the ceiling
    const pref = a.side ? Math.sign(a.side) : 0, follow = a.move === "follow", cands = [];
    // a wide in a small room cannot stand back 14 m: it also tries pulling in (the wall would sit between lens and subject)
    for (const da of [12, -12, 25, -25, 0, 40, -40, 55, -55]) for (const ks of Z.loose ? [1, 0.7, 0.5, 0.36, 0.26, 0.18] : room ? [1, 0.9, 0.75, 1.15] : [1, 0.9, 1.15]) for (const dy of [baseY, baseY + 0.15, baseY - 0.15]) {
      const ang = af + THREE.MathUtils.degToRad(da), off = new THREE.Vector3(Math.sin(ang) * D * ks, dy, Math.cos(ang) * D * ks);
      cands.push({ fov: Z.fov, off, faces: [c], ids: [c.id], pen: Math.abs(da - 12 * (pref || Math.sign(da) || 1)) / 120 + Math.abs(ks - 1) * (Z.loose ? 0.15 : 0.4) + Math.abs(dy - baseY) * 0.5,
        C: () => (follow ? V.headCenter(c) : hc).clone().add(off), L: () => (follow ? V.headCenter(c) : hc).clone().add(lookOff) });
    }
    // speed (13 Dec): try the plain candidates first (eye height, base distance; all distances for a wide), then the rest
    const opts = { us, ...(Z.loose ? { minSum: 1.0, minEach: 0, clutMid: 0.3, clutEnd: 0.35, coverMax: 0.3 } : { minSum: 1.6 }) };
    const plain = cands.filter((cd) => cd.off.y === baseY && (Z.loose || cd.pen < 0.5) && Math.abs(cd.off.length() - Math.hypot(D, baseY)) < D * (Z.loose ? 1 : 0.01));
    const best = tier === "rest" ? pick(s, cands.filter((cd) => !plain.includes(cd)), opts) : tier === "plain" ? pick(s, plain, opts) : pick(s, plain, opts) || pick(s, cands.filter((cd) => !plain.includes(cd)), opts);
    if (!best) return null;
    e.stepTo(tm);
    const C = hc.clone().add(best.off), L = hc.clone().add(lookOff);
    let shot;
    if (follow) shot = { kind: "dolly", from: { rel: `${c.id}.head`, offset: r2(best.off), frame: "world" }, lookAt: { rel: `${c.id}.head`, offset: r2(lookOff), frame: "world" } };
    else if (a.move === "push" || a.move === "pull") {
      const C2 = C.clone().lerp(L, 0.14);
      shot = a.move === "push" ? { kind: "dolly", from: r2(C), to: r2(C2), lookAt: r2(L), lookAtTo: r2(L) } : { kind: "dolly", from: r2(C2), to: r2(C), lookAt: r2(L), lookAtTo: r2(L) };
    } else shot = { kind: "static", from: r2(C), lookAt: r2(L) };
    return { shot: { ...shot, fov: Z.fov, ...(turn && !Z.loose ? { intent: "reveal" } : {}) }, read: +(best.sum / 3).toFixed(2), subjects: [c.id], note: [a._auto, turn ? "reveal (subject turns)" : ""].filter(Boolean).join(", ") };
  }

  // two people: camera on the side both faces point to, wide enough horizontally for both heads
  function solveTwo(s, a) {
    const A = byId(a.subject), B = byId(a.with), tm = (s.start + s.end) / 2; e.stepTo(tm);
    const ha = V.headCenter(A), hb = V.headCenter(B), mid = ha.clone().add(hb).multiplyScalar(0.5); V.focus(mid, 9);
    const ab = hb.clone().sub(ha).setY(0), sep = ab.length(), n = new THREE.Vector3(-ab.z, 0, ab.x).normalize();
    if (flat(V.headFwd(A)).add(flat(V.headFwd(B))).dot(n) < 0) n.negate();
    const fov = 38, hh = Math.max(A.dims.hh * A.root.scale.x, B.dims.hh * B.root.scale.x);
    const tanH = Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect;
    const D = Math.max(hh / (0.06 * 2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2)), (sep / 2 + 0.5) / tanH);
    const L = mid.clone().add(new THREE.Vector3(0, -1.4 * hh, 0)), cands = [];
    for (const da of [0, 12, -12, 25, -25]) for (const ks of [1, 1.15]) for (const dy of [0.1, 0.35]) {
      const dir = n.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(da)), C = mid.clone().addScaledVector(dir, D * ks).add(new THREE.Vector3(0, dy, 0));
      cands.push({ fov, Cv: C, faces: [A, B], ids: [A.id, B.id], pen: Math.abs(da) / 100 + Math.abs(ks - 1) * 0.3, C: () => C, L: () => L });
    }
    const best = pick(s, cands, { minSum: 3, minEach: 0.1, coverMax: 1, edge: [0.9, 0.86] });
    if (!best) return null;
    return { shot: { kind: "dolly", from: r2(best.Cv), to: r2(best.Cv.clone().lerp(L, 0.08)), lookAt: r2(L), lookAtTo: r2(L), fov }, read: +(best.sum / 6).toFixed(2), subjects: [A.id, B.id] };
  }

  // over the listener's shoulder onto the speaker's face (the listener's shoulder is meant to be in frame)
  function solveOts(s, a) {
    const S = byId(a.subject), Lc = byId(a.with), tm = (s.start + s.end) / 2; e.stepTo(tm);
    const hs = V.headCenter(S), hl = V.headCenter(Lc), v = hl.clone().sub(hs).setY(0).normalize(), perp = new THREE.Vector3(-v.z, 0, v.x); V.focus(hs, 5);
    const hh = S.dims.hh * S.root.scale.x, look = hs.clone().add(new THREE.Vector3(0, -0.35 * hh, 0)), cands = [];
    for (const side of a.side ? [Math.sign(a.side)] : [1, -1]) for (const back of [0.7, 0.9, 0.55]) for (const lat of [0.42, 0.55, 0.32]) for (const up of [0.08, 0.2]) {
      const C = hl.clone().addScaledVector(v, back).addScaledVector(perp, lat * side).add(new THREE.Vector3(0, up, 0));
      cands.push({ fov: 32, Cv: C, faces: [S], ids: [S.id, Lc.id], pen: Math.abs(back - 0.7) + Math.abs(lat - 0.42), C: () => C, L: () => look });
    }
    const best = pick(s, cands, { minSum: 1.5, clutMid: 1, clutEnd: 1, edge: [0.8, 0.86] });
    if (!best) return null;
    return { shot: { kind: "dolly", from: r2(best.Cv), to: r2(best.Cv.clone().lerp(look, 0.06)), lookAt: r2(look), lookAtTo: r2(look), fov: 32, intent: "ots" }, read: +(best.sum / 3).toFixed(2), subjects: [S.id] };
  }

  const shots = spec.camera?.shots || [];
  for (const [i, s] of shots.entries()) {
    let a = s.auto; if (!a) continue;
    let size = a.size || "medium", res = null, tried = [];
    // speed (13 Dec): the cheap plain candidates at every size first, the expensive full search only after all of them fail
    for (const tier of ["plain", "rest"]) {
      size = a.size || "medium";
      while (size && !res) {
        if (tier === "plain") tried.push(size);
        res = size === "two" ? (tier === "plain" ? solveTwo(s, a) : null) : size === "ots" ? (tier === "plain" ? solveOts(s, a) : null) : solveSingle(s, a, size, tier);
        if (!res) size = WIDER[size];
      }
      if (res) break;
    }
    // last resort (13 Dec, the story planner must never ship a blind shot): cut away to someone else in the scene who
    // can be read (the reaction shot), medium then wide; the shot keeps its timing and is logged as a cutaway
    if (!res) for (const c2 of [a.with, ...e.characters.map((c) => c.id)].filter((x, k, arr) => x && x !== a.subject && arr.indexOf(x) === k)) {
      for (const sz of ["medium", "wide"]) { res = solveSingle(s, { ...a, subject: c2, with: undefined }, sz, "plain"); if (res) { size = sz; tried.push(`cutaway ${c2} ${sz}`); a = { ...a, subject: c2 }; break; } }
      if (res) break;
    }
    if (!res) { bad++; rep(`FAIL shot ${i} [${s.start}-${s.end}] ${a.subject} ${a.size}: no camera reads the face (tried ${tried.join(" > ")}); re-stage or turn the subject`); continue; }
    if (tried.length > 1) bad++;
    const keyChar = a.subject;
    const light = a.light === false ? {} : { faceKey: { char: keyChar, intensity: faceLight.key, color: faceLight.keyColor }, ...(faceLight.rim ? { rim: { char: keyChar, intensity: faceLight.rim, color: faceLight.rimColor } } : {}) };
    shots[i] = { start: s.start, end: s.end, ease: s.ease || "inOutSine", handheld: s.handheld ?? (a.move === "follow" ? 0.4 : 0.15), dof: s.dof || { enabled: false }, dodge: false,
      ...res.shot, ...light, ...(s.grade ? { grade: s.grade } : {}), ...(s.intent ? { intent: s.intent } : {}), auto: { ...a, resolved: size, read: res.read } };
    rep(`${tried.length > 1 ? "WIDER" : "ok   "} shot ${i} [${s.start}-${s.end}] ${a.size}${tried.length > 1 ? "->" + size : ""} on ${res.subjects.join("+")} read ${res.read}${res.note ? " (" + res.note + ")" : ""}`);
  }
  const out = path.resolve(args.out || scenePath);
  fs.writeFileSync(out, JSON.stringify(spec, null, 1));
  console.log(JSON.stringify({ scene: spec.id, auto: report.length, problems: bad, out }));
  process.exit(bad ? 1 : 0);
} catch (err) { console.error(err); process.exit(2); }
