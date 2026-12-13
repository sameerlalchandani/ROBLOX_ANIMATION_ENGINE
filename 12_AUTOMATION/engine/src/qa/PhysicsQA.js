// Physical-correctness QA: steps a built scene graph through time (no rendering) and reports
//   penetration  character body parts vs solid world geometry and vs other characters
//   prop         moving / held / tethered props vs solid world geometry and bodies; static extras vs the set (once, t = 0)
//   hold         handheld props (userData.grip) that are NOT attached to a bone; attached props drifting > holdTol from the hand
//   feet         a standing / walking character's lowest sole not on the surface below it (raycast), unless a sit/jump/fly clip runs
// Geometry tests: every mesh gets a world OBB from its geometry bounds. Box-like geometry (Box, RoundedBox) is tested box-vs-box
// with SAT (gives the penetration depth, handles containment). Anything else (extruded frames with holes, tubes, lathes, planes)
// is tested triangle-accurately with three-mesh-bvh against the other side's OBB, shrunk until it no longer touches (= depth).
// Non-solid (never reported): instanced meshes, points/lines, transparent materials with opacity < 0.95 or depthWrite false
// (spray, glints, disco spots, sheers, glass), additive blending, sky/weather props (NON_SOLID). Ground = thin horizontal
// meshes >= 2 m across below 0.6 m (floors, lawns): used by the feet check only. Soft = double-sided fabric planes (curtains,
// drapes): reported as warnings. Allowlist: spec.qa.allow (see matchAllow). Only errors inside the camera frustum block.
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";

const FLOOR_COVER = /^(rug|rugRect|roundRug|beachTowel|mulchBed)$/;
const NON_SOLID = new Set(["cloud", "cloudDeck", "stars", "moon", "rain", "glowDecal", "waterMirror", "lightningBolt", "discoSpots", "waterSpray", "puddle", "leafLitter", "grassTufts", "mapleLeaf", "tallGrass", "dustMotes", "rainbow", "rainGlass"]);
const AIRBORNE = new Set(["jump", "fall", "fly_roll", "sit_down", "baby_sit", "lie_back", "kneel", "sit_stand", "celebrate"]);
const BOXLIKE = new Set(["BoxGeometry", "RoundedBoxGeometry"]);

// ---------- oriented boxes ----------
function obbOf(mesh) {
  const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox, m = mesh.matrixWorld, e = m.elements;
  const c = bb.getCenter(new THREE.Vector3()).applyMatrix4(m), size = bb.getSize(new THREE.Vector3());
  const ax = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(e[8], e[9], e[10])];
  const half = [0, 1, 2].map((i) => { const L = ax[i].length() || 1e-9; ax[i].divideScalar(L); return (size.getComponent(i) / 2) * L; });
  const aabb = new THREE.Box3(); for (let i = 0; i < 8; i++) aabb.expandByPoint(corner(c, ax, half, i));
  return { c, ax, half, aabb };
}
function corner(c, ax, h, i) { return c.clone().addScaledVector(ax[0], i & 1 ? h[0] : -h[0]).addScaledVector(ax[1], i & 2 ? h[1] : -h[1]).addScaledVector(ax[2], i & 4 ? h[2] : -h[2]); }
const proj = (o, L) => o.half[0] * Math.abs(o.ax[0].dot(L)) + o.half[1] * Math.abs(o.ax[1].dot(L)) + o.half[2] * Math.abs(o.ax[2].dot(L));
// SAT over the 15 axes: returns the minimum overlap (penetration depth; negative = separated by that much)
function satDepth(A, B) {
  const T = B.c.clone().sub(A.c); let best = Infinity;
  const axes = [...A.ax, ...B.ax]; for (const a of A.ax) for (const b of B.ax) { const x = a.clone().cross(b); if (x.lengthSq() > 1e-8) axes.push(x.normalize()); }
  for (const L of axes) { const d = proj(A, L) + proj(B, L) - Math.abs(T.dot(L)); if (d < best) best = d; if (best < -0.5) return best; }
  return best;
}
function pointObbDist(p, o) {
  const d = p.clone().sub(o.c); let s = 0;
  for (let i = 0; i < 3; i++) { const v = Math.abs(d.dot(o.ax[i])) - o.half[i]; if (v > 0) s += v * v; }
  return Math.sqrt(s);
}

// ---------- triangle-accurate depth for non-box meshes ----------
const bvhCache = new WeakMap();
function bvhOf(g) { let b = bvhCache.get(g); if (!b) { b = new MeshBVH(g); bvhCache.set(g, b); } return b; }
// depth with which the box (OBB `o`) cuts the surface of `mesh`: per box axis, the largest inward shrink of that axis that
// still touches (the other axes held at tol); the depth is the smallest of the three (the cheapest way out, SAT-like).
// An axis thinner than the shrink flattens to its mid-plane: still touching then = the thing is through at least half
// the slab (a pane, a mullion), reported as max(half, tol + 1 mm). <= tol -> 0
function bvhDepth(mesh, o, tol) {
  const bvh = bvhOf(mesh.geometry), inv = mesh.matrixWorld.clone().invert();
  const basis = new THREE.Matrix4().makeBasis(o.ax[0], o.ax[1], o.ax[2]).setPosition(o.c), toMesh = inv.multiply(basis);
  const hits = (k, s) => { const h = o.half.map((x, i) => Math.max(x - (i === k ? s : tol), 1e-4)); return bvh.intersectsBox(new THREE.Box3(new THREE.Vector3(-h[0], -h[1], -h[2]), new THREE.Vector3(...h)), toMesh); };
  if (!hits(-1, 0)) return 0;
  let depth = Infinity;
  for (let k = 0; k < 3; k++) {
    const H = o.half[k];
    if (H <= tol) { depth = Math.min(depth, Math.max(H, tol + 0.001)); continue; }
    if (hits(k, H)) { depth = Math.min(depth, H); continue; }
    let lo = tol, hi = H; for (let n = 0; n < 7; n++) { const mid = (lo + hi) / 2; if (hits(k, mid)) lo = mid; else hi = mid; }
    depth = Math.min(depth, lo);
  }
  return depth;
}
function pairDepth(A, B, tol) {  // A, B: entries {mesh, obb, box}
  if (A.box && B.box) return satDepth(A.obb, B.obb);
  if (A.box) return bvhDepth(B.mesh, A.obb, tol);
  if (B.box) return bvhDepth(A.mesh, B.obb, tol);
  const toA = A.mesh.matrixWorld.clone().invert().multiply(B.mesh.matrixWorld);  // neither box-like: surfaces cross or not
  return bvhOf(A.mesh.geometry).intersectsGeometry(B.mesh.geometry, toA) ? tol + 0.001 : 0;
}

// ---------- classification ----------
function visibleChain(o) { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; }
function seeThrough(m) {
  const ms = Array.isArray(m.material) ? m.material : [m.material];
  return ms.every((x) => !x || x.visible === false || (x.transparent && ((x.opacity ?? 1) < 0.95 || x.depthWrite === false)) || x.blending === THREE.AdditiveBlending || x.colorWrite === false);
}
function isSoft(m) { const x = Array.isArray(m.material) ? m.material[0] : m.material; return m.geometry.type === "PlaneGeometry" && x?.side === THREE.DoubleSide; }
function labelIn(world, m) {  // the extra / prop group the mesh belongs to (top-level child of world.group)
  let x = m; const names = [];
  while (x && x.parent && x !== world.group) { if (x.name) names.push(x.name); if (x.parent === world.group) break; x = x.parent; }
  if (names.length) return names.at(-1);
  return `${world.spec.template || "set"}:${m.geometry.type.replace("Geometry", "")}`;
}
function jointOf(m, c) { for (let x = m; x && x !== c.root; x = x.parent) { if (x.name.startsWith(c.id + ":")) return x.name.slice(c.id.length + 1); } return "root"; }

// spec.qa.allow: [{kind, a, part, b, t:[t0,t1], why}] -- each field optional except why; a field matches if absent, "*",
// equal, or a prefix of the issue's value (b also matches as a substring). kind: penetration | prop | hold | feet | "*".
function matchAllow(allow, is) {
  const f = (pat, v, sub) => pat === undefined || pat === "*" || (v != null && (v === pat || String(v).startsWith(pat) || (sub && String(v).includes(pat))));
  return allow.find((a) => f(a.kind, is.kind) && f(a.a, is.a) && f(a.part, is.part) && f(a.b, is.b, true) && (!a.t || (is.t >= a.t[0] && is.t <= a.t[1])));
}

export function runQA(engine, opts = {}) {
  const spec = engine.spec, Q = spec.qa || {}, tol = opts.tol ?? Q.tolerance ?? 0.03, feetTol = Q.feetTolerance ?? 0.03, holdTol = Q.holdTolerance ?? 0.05;
  const allow = Q.allow || []; for (const a of allow) if (!a.why) throw new Error(`qa.allow entry without "why": ${JSON.stringify(a)}`);
  const every = opts.every ?? 4, world = engine.world, chars = engine.characters, issues = [];
  const push = (is) => { const al = matchAllow(allow, is); issues.push({ ...is, depth: is.depth != null ? +is.depth.toFixed(3) : undefined, at: is.at?.map((v) => +v.toFixed(2)), allowed: al ? al.why : null }); };

  // held-by-character props from both systems (world extras with hold, performance.holds) are props, not body
  const heldObjs = new Set(world.extraList.filter((e) => e.ex.hold).map((e) => e.obj));
  for (const c of chars) for (const h of engine.anim.tracks[c.id].holds) { heldObjs.add(h.o); h.o.userData.heldBy ||= { char: c.id, joint: h.o.parent.name.split(":")[1], perf: true }; }
  const under = (root, stop) => { const out = []; root.traverse((m) => { if (m.isMesh) { for (let x = m; x && x !== root; x = x.parent) if (stop(x)) return; out.push(m); } }); return out; };
  const usable = (m) => m.isMesh && !m.isInstancedMesh && !seeThrough(m) && m.geometry?.attributes?.position;

  // world meshes (everything under world.group that is not a held prop)
  const worldMeshes = [];
  world.group.traverse((m) => { if (!usable(m)) return; const lab = labelIn(world, m); if (NON_SOLID.has(lab) || NON_SOLID.has(m.name)) return; worldMeshes.push({ mesh: m, label: lab, box: BOXLIKE.has(m.geometry.type), top: topExtra(m) }); });
  function topExtra(m) { for (let x = m; x; x = x.parent) if (x.userData.extra) return x; return null; }
  const bodies = chars.map((c) => ({ c, parts: under(c.root, (x) => heldObjs.has(x)).filter(usable).map((m) => ({ mesh: m, part: jointOf(m, c), box: true })) }));
  const props = [];  // moving props: held, tethered, movers, world.anim-keyed
  const animNames = new Set((world.spec.anim || []).map((a) => a.name));
  for (const { obj, ex } of world.extraList) if (ex.hold || ex.tether || ex.path || (ex.name && animNames.has(ex.name))) props.push({ obj, label: ex.name || ex.prop, ex });
  for (const c of chars) for (const h of engine.anim.tracks[c.id].holds) props.push({ obj: h.o, label: h.o.name || "heldProp", ex: null });

  const refresh = (e) => { e.obb = obbOf(e.mesh); return e; };
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4();
  // in view = inside the frustum and not hidden behind solid set geometry (a wall in front of the contact); `skip` = the
  // meshes involved in the contact itself (the ray always ends inside them)
  const occRay = new THREE.Raycaster();
  const inView = (p, skip = []) => {
    if (!frustum.containsPoint(p)) return false;
    const o = engine.camera.position, d = p.clone().sub(o), L = d.length(); occRay.set(o, d.normalize()); occRay.far = Math.max(0, L - 0.04);
    const sk = new Set(skip), occ = worldMeshes.filter((w) => !w.soft && w.vis && !sk.has(w.mesh)).map((w) => w.mesh);
    return occRay.intersectObjects(occ, false).length === 0;
  };
  const contact = (A, B) => { const b = A.obb.aabb.clone().intersect(B.obb.aabb); return b.isEmpty() ? A.obb.c.clone() : b.getCenter(new THREE.Vector3()); };
  const solidHits = (e, skip, t, f, mk) => {
    for (const w of worldMeshes) {
      if (w.ground || skip(w) || !w.vis) continue;
      if (!e.obb.aabb.intersectsBox(w.obb.aabb)) continue;
      const d = pairDepth(e, w, tol); if (d <= tol) continue;
      const p = contact(e, w); push({ ...mk(w), frame: f, t: +t.toFixed(3), depth: d, at: p.toArray(), inView: inView(p, [w.mesh, ...(e.skipView || [])]), severity: w.soft ? "warn" : "error" });
    }
  };

  // ---- static pass (t = 0): classify ground/soft; extras vs the set and each other ----
  engine.stepTo(0); engine.scene.updateMatrixWorld(true);
  for (const w of worldMeshes) {
    refresh(w); const s = w.obb.aabb.getSize(new THREE.Vector3());
    w.ground = (s.y < 0.03 && s.x >= 2 && s.z >= 2 && w.obb.aabb.max.y < 0.6) || (FLOOR_COVER.test(w.label) && w.obb.aabb.max.y < 0.05); w.soft = isSoft(w.mesh);  // rugs and towels are floor (13 Dec)
  }
  const ground = worldMeshes.filter((w) => w.ground).map((w) => w.mesh);
  for (const w of worldMeshes) w.vis = visibleChain(w.mesh);
  const movingTops = new Set(props.map((p) => p.obj));
  for (let i = 0; i < worldMeshes.length; i++) {
    const w = worldMeshes[i];
    if (!w.top || w.ground || !w.vis || movingTops.has(w.top)) continue;
    for (let j = 0; j < worldMeshes.length; j++) {
      const o = worldMeshes[j];  // extra vs set piece, or extra vs a later extra (each pair once); moving props are checked over time
      if (o === w || o.ground || !o.vis || o.top === w.top || movingTops.has(o.top) || (o.top && j < i)) continue;
      if (!w.obb.aabb.intersectsBox(o.obb.aabb)) continue;
      const d = pairDepth(w, o, tol); if (d <= tol) continue;
      const p = contact(w, o); push({ kind: "prop", a: w.label, part: w.mesh.geometry.type.replace("Geometry", ""), b: o.label, frame: 0, t: 0, depth: d, at: p.toArray(), inView: null, static: true, severity: o.soft || w.soft ? "warn" : "error" });
    }
  }
  // handheld props (userData.grip) standing in the world instead of a hand
  for (const { obj, ex } of world.extraList) if (obj.userData.grip && !ex.hold && !ex.rest)
    push({ kind: "hold", a: ex.name || ex.prop, part: "grip", b: "world", frame: 0, t: 0, inView: null, severity: "error", note: "handheld prop placed in the world, not attached to a bone (add hold, or rest:true if it is set down)" });

  // ---- time pass ----
  const raycaster = new THREE.Raycaster(); raycaster.firstHitOnly = true;
  const solidForRay = worldMeshes.filter((w) => !w.soft).map((w) => w.mesh);
  for (let f = 0; f < engine.totalFrames; f += every) {
    const t = engine.frameTime(f);
    engine.stepTo(t); engine.scene.updateMatrixWorld(true);
    engine.camera.updateMatrixWorld(); pv.multiplyMatrices(engine.camera.projectionMatrix, engine.camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv);
    for (const w of worldMeshes) { w.vis = visibleChain(w.mesh); if (w.vis) refresh(w); }
    for (const b of bodies) { b.vis = visibleChain(b.c.root); if (b.vis) b.parts.forEach(refresh); }

    // (a) bodies vs solid set, bodies vs other bodies
    for (const b of bodies) {
      if (!b.vis) continue;
      for (const e of b.parts) solidHits(e, (w) => movingTops.has(w.top), t, f, (w) => ({ kind: "penetration", a: b.c.id, part: e.part, b: w.label }));
    }
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const A = bodies[i], B = bodies[j]; if (!A.vis || !B.vis) continue;
      const seen = new Map();
      for (const e of A.parts) for (const o of B.parts) {
        if (!e.obb.aabb.intersectsBox(o.obb.aabb)) continue;
        const d = satDepth(e.obb, o.obb); if (d <= tol) continue;
        const k = `${e.part}|${o.part}`; if ((seen.get(k)?.depth ?? -1) >= d) continue;
        const p = contact(e, o); seen.set(k, { kind: "penetration", a: A.c.id, part: e.part, b: `${B.c.id}.${o.part}`, frame: f, t: +t.toFixed(3), depth: d, at: p.toArray(), inView: inView(p), severity: "error" });
      }
      for (const v of seen.values()) push(v);
    }

    // (b) holds: attached props stay at the hand; (d) moving props vs the set and bodies
    for (const pr of props) {
      if (!visibleChain(pr.obj)) continue;
      const meshes = under(pr.obj, () => false).filter(usable).map((m) => refresh({ mesh: m, box: BOXLIKE.has(m.geometry.type) }));
      const all = under(pr.obj, () => false).filter((m) => m.geometry?.attributes?.position).map((m) => refresh({ mesh: m }));  // glass counts for the grip
      const hb = pr.obj.userData.heldBy;
      if (hb?.char) {
        const c = chars.find((k) => k.id === hb.char), joint = c.joints[hb.joint];
        const boneParts = bodies.find((b) => b.c === c).parts.filter((e) => e.mesh.parent === joint || e.part === hb.joint);
        const gp = pr.obj.userData.grip ? pr.obj.localToWorld(new THREE.Vector3(...pr.obj.userData.grip)) : null;
        let dist = Infinity;
        for (const e of boneParts) dist = Math.min(dist, gp ? pointObbDist(gp, e.obb) : Math.max(0, Math.min(...all.map((m) => -satDepth(m.obb, e.obb)))));
        if (!boneParts.length || dist > holdTol) { const p = gp || pr.obj.getWorldPosition(new THREE.Vector3()); push({ kind: "hold", a: pr.label, part: hb.bone || hb.joint, b: hb.char, frame: f, t: +t.toFixed(3), depth: dist, at: p.toArray(), inView: inView(p), severity: "error", note: "held prop is not at the hand" }); }
      }
      // own meshes + linked props (what it is held by / tethered to, and what is tethered to or held by it) never count
      const own = new Set(), link = (o) => o?.traverse((x) => own.add(x)); link(pr.obj); link(world.extraObjs[hb?.prop]); link(world.extraObjs[pr.ex?.tether?.prop]);
      for (const { obj, ex } of world.extraList) if (pr.ex?.name && (ex.tether?.prop === pr.ex.name || ex.hold?.prop === pr.ex.name)) link(obj);
      for (const e of meshes) e.skipView = [...own].filter((x) => x.isMesh);
      // the holding hand + forearm may touch: the prop's own holder, or the holder of the prop it rides / is tethered to
      const hh = hb?.char ? hb : world.extraObjs[hb?.prop || pr.ex?.tether?.prop]?.userData.heldBy;
      const holdSide = hh?.char ? (hh.twoHanded ? "LR" : (hh.bone || hh.joint).slice(-1)) : null;
      for (const e of meshes) {
        solidHits(e, (w) => own.has(w.mesh), t, f, (w) => ({ kind: "prop", a: pr.label, part: e.mesh.geometry.type.replace("Geometry", ""), b: w.label }));
        for (const b of bodies) {
          if (!b.vis) continue;
          for (const o of b.parts) {
            if (b.c.id === hh?.char && (/^(wrist|fingers|index|thumb|elbow)/.test(o.part) && holdSide.includes(o.part.slice(-1)))) continue;
            if (!e.obb.aabb.intersectsBox(o.obb.aabb)) continue;
            const d = pairDepth(e, o, tol); if (d <= tol) continue;
            const p = contact(e, o); push({ kind: "prop", a: pr.label, part: e.mesh.geometry.type.replace("Geometry", ""), b: `${b.c.id}.${o.part}`, frame: f, t: +t.toFixed(3), depth: d, at: p.toArray(), inView: inView(p, e.skipView), severity: "error" });
          }
        }
      }
    }

    // (c) feet on the floor
    for (const b of bodies) {
      if (!b.vis || b.c.vehicle) continue;
      const tl = engine.anim.tracks[b.c.id].tl;
      if ((tl.sit || []).some((s) => t >= s.start - 0.3 && t <= s.end + 0.3)) continue;
      if ((tl.actions || []).some((a) => AIRBORNE.has(a.clip) && t >= a.start - (a.in ?? 0.3) && t <= a.end + (a.out ?? 0.4))) continue;
      let low = null;
      for (const e of b.parts) if (/^ankle/.test(e.part)) for (let i = 0; i < 8; i++) { const q = corner(e.obb.c, e.obb.ax, e.obb.half, i); if (!low || q.y < low.y) low = q; }
      if (!low) continue;
      raycaster.set(new THREE.Vector3(low.x, low.y + 0.25, low.z), new THREE.Vector3(0, -1, 0)); raycaster.far = 50;
      const hit = raycaster.intersectObjects(solidForRay.filter((m) => visibleChain(m)), false)[0];
      const floorY = hit ? hit.point.y : null, gap = floorY == null ? null : low.y - floorY;
      if (gap == null || Math.abs(gap) > feetTol) push({ kind: "feet", a: b.c.id, part: "sole", b: hit ? labelIn(world, hit.object) : "nothing below", frame: f, t: +t.toFixed(3), depth: gap ?? Infinity, at: low.toArray(), inView: inView(low, hit ? [hit.object] : []), severity: "error", note: gap == null ? "no floor under the feet" : gap > 0 ? "floating" : "sunk into the floor" });
    }
  }
  return summarize(issues, { scene: spec.id, frames: engine.totalFrames, every, tol, feetTol, holdTol, worldMeshes: worldMeshes.length, ground: ground.length });
}

// group per (kind, a, part, b): first/last time, worst depth; blocking = error, not allowed, in view (or static)
function summarize(issues, meta) {
  const groups = new Map();
  for (const is of issues) {
    const k = [is.kind, is.a, is.part, is.b, is.allowed ? "allowed" : ""].join("|"); let g = groups.get(k);
    if (!g) groups.set(k, (g = { kind: is.kind, a: is.a, part: is.part, b: is.b, severity: is.severity, note: is.note, allowed: is.allowed, static: !!is.static, t0: is.t, t1: is.t, frames: [], maxDepth: is.depth ?? null, minDepth: is.depth ?? null, at: is.at, inView: false }));
    g.t1 = is.t; g.frames.push(is.frame); if (is.depth != null && Math.abs(is.depth) < Math.abs(g.minDepth ?? Infinity)) g.minDepth = is.depth; if (is.depth != null && Math.abs(is.depth) > Math.abs(g.maxDepth ?? 0)) { g.maxDepth = is.depth; g.at = is.at; }
    if (is.inView || is.inView === null) g.inView = true; if (is.severity === "error") g.severity = "error";
  }
  const list = [...groups.values()].map((g) => ({ ...g, blocking: g.severity === "error" && !g.allowed && g.inView }));
  list.sort((a, b) => b.blocking - a.blocking || (b.maxDepth ?? 0) - (a.maxDepth ?? 0));
  return { ...meta, blocking: list.filter((g) => g.blocking).length, groups: list };
}

export function reportMarkdown(r) {
  const L = [`# Physical QA: ${r.scene}`, "", `frames ${r.frames} (every ${r.every}), tolerance ${r.tol} m, feet ${r.feetTol} m, hold ${r.holdTol} m; ${r.worldMeshes} world meshes (${r.ground} ground)`, "",
    `**${r.blocking} blocking** of ${r.groups.length} issue groups`, "", "| block | kind | a | part | b | t | depth m | at | note |", "|---|---|---|---|---|---|---|---|---|"];
  for (const g of r.groups) L.push(`| ${g.blocking ? "**YES**" : g.allowed ? "allowed" : g.inView ? g.severity : "hidden (off frame / behind a wall)"} | ${g.kind} | ${g.a} | ${g.part} | ${g.b} | ${g.static ? "static" : `${g.t0}-${g.t1}`} | ${g.maxDepth ?? ""}${g.minDepth != null && g.minDepth !== g.maxDepth ? ` (min ${g.minDepth})` : ""} | ${g.at ? g.at.join(", ") : ""} | ${g.allowed ? "allowed: " + g.allowed : g.note || ""} |`);
  return L.join("\n") + "\n";
}
