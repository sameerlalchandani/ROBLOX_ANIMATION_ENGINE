// Reach solver: searches one action clip's params so a body part lands on reference pixels at given times.
// Plain Node (no frames drawn), ~1 ms per evaluation. Prints the best params as JSON; it does not edit the scene.
// Usage:
//   node render/reach.mjs --scene S.json --char JACK36 --action 0 --part indexR \
//        --keys "0.05:540:1300;0.85:540:900" --params "flex0:0:90,flex1:30:110,bend:40:150,swing:-120:-20,turn:0:30"
// --keys   [joint@]t(scene seconds):px:py at the scene's full resolution (1080x1920 unless spec.width/height say otherwise);
//          a joint@ prefix targets another joint (e.g. wristR@0.8:600:1300 to aim the forearm), default --part
// --front  the part must stay at least this many metres in front of --face joint's depth (default 0.04; 0 = off)
// --face   joint whose depth the part must stay in front of (default head)
// --iters  random-restart coordinate-descent rounds (default 6)
import fs from "node:fs";
import path from "node:path";
import "./nodeShim.mjs";

const A = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]?.startsWith("--") || arr[i + 1] === undefined ? "1" : arr[i + 1]]] : acc), []));
for (const k of ["scene", "char", "part", "keys", "params"]) if (!A[k]) { console.error(`--${k} is required`); process.exit(2); }
const THREE = await import("three");
const { Engine } = await import("../src/engine.js");
const spec = JSON.parse(fs.readFileSync(path.resolve(A.scene), "utf8"));
const W = spec.width || 1080, H = spec.height || 1920;
const e = new Engine(); e.buildScene(spec, { mode: "raster", width: W, height: H, fps: spec.fps || 30 });
const c = e.characters.find((k) => k.id === A.char); if (!c) throw new Error(`no character ${A.char}`);
const tl = e.anim.tracks[c.id].tl, act = (tl.actions || [])[parseInt(A.action || "0", 10)];
if (!act) throw new Error(`${A.char} has no action ${A.action || 0}`);
act.params ||= {};
const jointOf = (n) => { const j = c.joints[n] || c.root.getObjectByName(`${c.id}:${n}`); if (!j) throw new Error(`no joint ${n} (box hands have no index/fingers: set cast hands "fingers"); have ${Object.keys(c.joints).join(",")}`); return j; };
const face = c.joints[A.face || "head"]; const front = parseFloat(A.front ?? "0.04");
const keys = A.keys.split(";").map((s) => { const [pre, rest] = s.includes("@") ? s.split("@") : [A.part, s]; const [t, x, y] = rest.split(":").map(Number); return { j: jointOf(pre), name: pre, t, x, y }; });
const P = A.params.split(",").map((s) => { const [k, lo, hi] = s.split(":"); return { k, lo: +lo, hi: +hi }; });

const box = new THREE.Box3(), tip = new THREE.Vector3(), hp = new THREE.Vector3(), cp = new THREE.Vector3();
function partPoint(j) { box.setFromObject(j); return box.isEmpty() ? j.getWorldPosition(tip) : box.getCenter(tip); }
function cost(vals) {
  P.forEach((p, i) => { act.params[p.k] = vals[i]; });
  let sum = 0; const per = [];
  for (const k of keys) {
    e.stepTo(k.t); e.scene.updateMatrixWorld(true);
    const w = partPoint(k.j).clone(); const s = w.clone().project(e.camera);
    const px = (s.x + 1) / 2 * W, py = (1 - s.y) / 2 * H, d = Math.hypot(px - k.x, py - k.y);
    let pen = 0;
    if (front > 0) { e.camera.getWorldPosition(cp); face.getWorldPosition(hp); const gap = hp.distanceTo(cp) - w.distanceTo(cp); if (gap < front) pen = (front - gap) * 4000; }
    sum += d + pen; per.push({ j: k.name, t: k.t, px: Math.round(px), py: Math.round(py), err: Math.round(d), behind: pen > 0 });
  }
  return { sum, per };
}
const start = P.map((p) => act.params[p.k] ?? (p.lo + p.hi) / 2);
let best = start.slice(), bc = cost(best).sum; const c0 = cost(start);
const rnd = (() => { let s = 12345; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
for (let r = 0; r < parseInt(A.iters || "6", 10); r++) {
  let cur = r === 0 ? best.slice() : P.map((p) => p.lo + rnd() * (p.hi - p.lo)), cc = cost(cur).sum;
  for (let step = 0.25; step > 0.004; step *= 0.5) {
    let improved = true;
    while (improved) {
      improved = false;
      for (let i = 0; i < P.length; i++) for (const dir of [1, -1]) {
        const v = cur.slice(); v[i] = Math.min(P[i].hi, Math.max(P[i].lo, v[i] + dir * step * (P[i].hi - P[i].lo)));
        const cv = cost(v).sum; if (cv < cc - 1e-6) { cur = v; cc = cv; improved = true; }
      }
    }
  }
  if (cc < bc) { best = cur; bc = cc; }
}
const out = Object.fromEntries(P.map((p, i) => [p.k, +best[i].toFixed(1)]));
console.log(JSON.stringify({ before: c0.per, after: cost(best).per, params: out }));
