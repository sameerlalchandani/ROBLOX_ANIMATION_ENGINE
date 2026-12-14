// Motion gate (15 Dec, MOTION_GAP_REPORT.md): plays a scene's animation at 30 fps with no pixels drawn and reads the joints.
// It blocks the wobble that read as "weird" next to REF_022, where characters move pose to pose and hold still:
//   head wobble   head yaw/pitch reverses direction too often while nothing explains it (no clip, no gaze change, no walk)
//   head drift    the head keeps turning faster than 8 deg/s with nothing to explain it
//   arm pumping   a shoulder swings back and forth outside clips and walks
//   walk pace     a walk's speed changes by more than 15% between 0.3 s in and 0.3 s before it stops
//   short walk    a walk under 1.0 m (a shuffle: cut onto the mark instead)
// "Explained" time: any action clip on the character (+0.3 s), 0.5 s after a gaze key or a dialogue start/end (the head
// turns to the new speaker), walking. Thresholds sit between the old natural style (fails) and the roblox style (passes).
// Usage: node render/motioncheck.mjs --scene scene.json [--json out.json]   exit 0 clean, 1 blocks, 2 crash
import fs from "node:fs";
import path from "node:path";
import "./nodeShim.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]?.startsWith("--") || arr[i + 1] === undefined ? "1" : arr[i + 1]]] : acc), []));
if (!args.scene) { console.error("--scene is required"); process.exit(2); }
export const LIMITS = { wobble: 0.6, drift: 0.08, pump: 0.5, pace: 0.15, minWalk: 1.0, reverseDeg: 0.25 };

try {
  const THREE = await import("three");
  const { Engine } = await import("../src/engine.js");
  const spec = JSON.parse(fs.readFileSync(path.resolve(args.scene), "utf8"));
  for (const s of spec.camera?.shots || []) if (!s.from) Object.assign(s, { kind: "static", fov: 35, from: [0, 1.6, 6], lookAt: [0, 1, 0] });  // cameras are irrelevant here
  const e = new Engine();
  e.buildScene(spec, { mode: "raster", width: 108, height: 192, fps: 30 });
  const A = e.anim, fps = 30, N = Math.floor((spec.duration || 1) * fps);
  const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, "YXZ");
  const rows = {};
  for (const c of e.characters) rows[c.id] = { head: [], arm: [], walk: [] };
  for (let f = 0; f <= N; f++) {
    const t = f / fps;
    A.evaluate(t, e.camera);
    for (const c of e.characters) {
      c.root.updateMatrixWorld(true);
      c.root.getWorldQuaternion(qi).invert(); c.joints.head.getWorldQuaternion(q); eu.setFromQuaternion(qi.multiply(q), "YXZ");
      const R = rows[c.id]; R.head.push([eu.y / (Math.PI / 180), eu.x / (Math.PI / 180)]);
      const sh = (s) => { const j = c.joints[`shoulder${s}`]; eu.setFromQuaternion(j.userData.restQuat.clone().invert().multiply(j.quaternion), "YXZ"); return eu.x / (Math.PI / 180); };
      R.arm.push([sh("L"), sh("R")]);
      const ri = A.root(c, t); R.walk.push(ri.moving && ri.gait !== "slide" && !c.vehicle ? ri.speed : 0);
    }
  }
  const out = {}; let blocks = 0;
  const say = (id, msg) => { blocks++; console.log(`BLOCK motion ${id}: ${msg}`); };
  for (const c of e.characters) {
    const tr = A.tracks[c.id], tl = tr.tl, R = rows[c.id];
    const busy = new Array(N + 1).fill(false), mark = (t0, t1) => { for (let f = Math.max(0, Math.floor(t0 * fps)); f <= Math.min(N, Math.ceil(t1 * fps)); f++) busy[f] = true; };
    for (const a of tl.actions || []) mark(a.start - 0.2, a.end + 0.3);
    for (const g of tl.gaze || []) mark(g.t, g.t + 0.5);
    for (const l of spec.dialogue || []) { mark(l.start - 0.3, l.start + 0.5); mark(l.end, l.end + 0.7); }
    for (let f = 0; f <= N; f++) if (R.walk[f] > 0) mark(f / fps - 0.1, f / fps + 0.5);  // walking and the arrival turn
    for (const k of tl.path || []) mark(k.t - 0.05, k.t + 0.5);  // re-facing in place / pop-ins
    // reversals of a smoothed signal per free second; drift = share of free frames turning faster than 8 deg/s
    const free = busy.map((b) => !b), freeS = free.filter(Boolean).length / fps;
    const reversals = (sig) => { let n = 0, dir = 0, hi = sig[0], lo = sig[0]; const th = LIMITS.reverseDeg;  // turning points with hysteresis
      for (let f = 1; f <= N; f++) { const v = sig[f];
        if (!free[f]) { dir = 0; hi = lo = v; continue; }
        if (dir === 0) { hi = Math.max(hi, v); lo = Math.min(lo, v); if (v - lo > th) { dir = 1; hi = v; } else if (hi - v > th) { dir = -1; lo = v; } }
        else if (dir > 0) { hi = Math.max(hi, v); if (hi - v > th) { n++; dir = -1; lo = v; } }
        else { lo = Math.min(lo, v); if (v - lo > th) { n++; dir = 1; hi = v; } } }
      return n; };
    const hy = R.head.map((h) => h[0]), hp = R.head.map((h) => h[1]);
    const wob = freeS > 1 ? (reversals(hy) + reversals(hp)) / freeS : 0;
    let fast = 0, nf = 0; for (let f = 1; f <= N; f++) if (free[f] && free[f - 1]) { nf++; if (Math.hypot(hy[f] - hy[f - 1], hp[f] - hp[f - 1]) * fps > 8) fast++; }
    const drift = nf ? fast / nf : 0;
    const pump = freeS > 1 ? (reversals(R.arm.map((a) => a[0])) + reversals(R.arm.map((a) => a[1]))) / freeS : 0;
    // walks: each run of moving frames
    const walks = []; let s0 = -1;
    for (let f = 0; f <= N + 1; f++) { const m = f <= N && R.walk[f] > 0; if (m && s0 < 0) s0 = f; if (!m && s0 >= 0) { walks.push([s0, f - 1]); s0 = -1; } }
    const wr = walks.map(([a, b]) => { const t0 = a / fps, t1 = b / fps; const p0 = A.root(c, t0).pos, p1 = A.root(c, t1).pos; const dist = p0.distanceTo(p1);
      const mid = R.walk.slice(Math.ceil((t0 + 0.3) * fps), Math.floor((t1 - 0.3) * fps) + 1); const pace = mid.length > 3 ? (Math.max(...mid) - Math.min(...mid)) / Math.max(...mid) : 0;
      const exit = (A.tracks[c.id].tl.path || []).some((k) => k.exit && Math.abs(k.t - t1) < 0.15);  // 15 Dec: the two steps into a doorway on the way out
      return { t0: +t0.toFixed(2), t1: +t1.toFixed(2), dist: +dist.toFixed(2), pace: +pace.toFixed(3), exit }; });
    out[c.id] = { free_s: +freeS.toFixed(1), wobble: +wob.toFixed(2), drift: +drift.toFixed(3), pump: +pump.toFixed(2), walks: wr };
    console.log(`motion ${c.id}: free ${freeS.toFixed(1)}s  wobble ${wob.toFixed(2)}/s  drift ${(drift * 100).toFixed(0)}%  arm pump ${pump.toFixed(2)}/s  walks ${wr.map((w) => `${w.dist}m@${w.t0}s pace±${(w.pace * 100).toFixed(0)}%`).join(", ") || "-"}`);
    if (wob > LIMITS.wobble) say(c.id, `head wobble ${wob.toFixed(2)} reversals/s with nothing driving it (limit ${LIMITS.wobble})`);
    if (drift > LIMITS.drift) say(c.id, `head drifting >8 deg/s ${(drift * 100).toFixed(0)}% of still time (limit ${LIMITS.drift * 100}%)`);
    if (pump > LIMITS.pump) say(c.id, `arms pumping ${pump.toFixed(2)} reversals/s outside clips (limit ${LIMITS.pump})`);
    for (const w of wr) {
      if (w.pace > LIMITS.pace) say(c.id, `walk at ${w.t0}s changes pace by ${(w.pace * 100).toFixed(0)}% (limit ${LIMITS.pace * 100}%)`);
      if (w.dist < LIMITS.minWalk && w.dist > 0.05 && !w.exit) say(c.id, `walk at ${w.t0}s is only ${w.dist} m: cut onto the mark instead`);
    }
  }
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(out, null, 1));
  console.log(`motion gate: ${blocks} blocking`);
  process.exit(blocks ? 1 : 0);
} catch (err) { console.error(err.stack || err); process.exit(2); }
