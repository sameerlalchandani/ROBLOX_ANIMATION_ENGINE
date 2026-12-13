// Camera director: evaluates the shot list at time t. Shots are motivated moves (static, dolly/push, orbit,
// follow, crane) whose positions can be expressed relative to characters (in their local frame) or world anchors,
// so framing survives character movement. Adds optional subtle handheld drift and focus tracking for depth of field.
import * as THREE from "three";
import { clamp, getEase, fbm1, lerp } from "../core/util.js";

export class CameraDirector {
  constructor(spec, characters, world, camera) {
    this.shots = (spec.camera?.shots || []).slice().sort((a, b) => a.start - b.start);
    this.chars = characters; this.world = world; this.camera = camera;
    if (!this.shots.length) this.shots = [{ start: 0, end: spec.duration || 5, kind: "static", from: [0, 1.6, 8], lookAt: [0, 1.2, 0], fov: 35 }];
  }

  shotAt(t) { let s = this.shots[0]; for (const x of this.shots) if (x.start <= t) s = x; return s; }
  cutTimes() { return this.shots.map((s) => s.start); }

  point(spec, t) {
    if (spec == null) return null;
    if (Array.isArray(spec)) return new THREE.Vector3(...spec);
    if (typeof spec === "string") return this.namedPoint(spec);
    if (spec.rel) {
      const [cid, part] = spec.rel.split(".");
      const ch = this.chars.find((c) => c.id === cid);
      if (!ch) throw new Error(`Camera rel target not found: ${spec.rel}`);
      // lockFrame shots freeze each target at its first evaluated frame, so a shrink/grow plays inside a still frame
      const lc = this._lockCache;
      const base = lc ? (lc[spec.rel] ||= ch.worldPoint(part || "head")).clone() : ch.worldPoint(part || "head");
      const off = new THREE.Vector3(...(spec.offset || [0, 0, 0]));
      // framing units: "head" = head widths (close shots), "body" = character heights (wider shots), default metres.
      // abs: ignore the character's scale (frame a shrunken character at adult size so the size gag reads)
      const sc = spec.abs ? 1 : lc ? (lc[`${cid}#s`] ??= ch.root.scale.x) : ch.root.scale.x;
      if (spec.unit === "head") off.multiplyScalar(ch.dims.hw * sc); else if (spec.unit === "body") off.multiplyScalar(ch.dims.height * sc);
      // frame = the character's facing once the shot has settled (not live), so a turn inside a shot does not swing the camera
      if (spec.frame !== "world") off.applyAxisAngle(new THREE.Vector3(0, 1, 0), this._shotYaw?.[cid] ?? ch.root.rotation.y);
      return base.add(off);
    }
    if (spec.between) {
      const pts = spec.between.map((s) => this.namedPoint(s));
      const c = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length);
      return c.add(new THREE.Vector3(...(spec.offset || [0, 0, 0])));
    }
    if (spec.anchor) return this.world.anchor(spec.anchor, spec.offset || [0, 0, 0]).position;
    return null;
  }
  namedPoint(name) {
    const [cid, part] = name.split(".");
    const ch = this.chars.find((c) => c.id === cid);
    if (ch) return ch.worldPoint(part || "head");
    return this.world.anchor(cid).position;
  }

  // --- per-shot setup: settled facing per character + an occlusion dodge, computed from the animation tracks at a
  // fixed time so every frame of the shot (rendered in any order) gets the same answer ---
  prepareShot(s) {
    if (s._prepared) return s._prepared;
    const t0 = Math.min(s.end, s.start + 0.5);
    const yaw = {}, place = {};
    for (const c of this.chars) { if (!this.rootAt) break; const r = this.rootAt(c, t0); yaw[c.id] = r.ry; place[c.id] = r.pos; }
    const prep = { yaw, dodge: new THREE.Vector3() };
    s._prepared = prep;
    if (!this.rootAt) return prep;
    const partY = (c, part) => c.root.scale.x * partY0(c, part);
    const partY0 = (c, part) => {
      const d = c.dims;
      if (part === "head" || part === "eyes") return d.height - d.hh * 0.5;
      if (part === "chest") return d.legUp + d.legLo + d.footH + d.pelvisH + d.torsoH * 0.6;
      if (part === "hips") return d.legUp + d.legLo + d.footH;
      if (part === "feet") return 0;
      return d.height * 0.5;
    };
    const approx = (spec) => {
      if (spec == null) return null;
      if (Array.isArray(spec)) return new THREE.Vector3(...spec);
      const named = (name) => { const [cid, part] = name.split("."); const c = this.chars.find((x) => x.id === cid);
        return c ? place[cid].clone().add(new THREE.Vector3(0, partY(c, part || "head"), 0)) : this.world.anchor(cid).position.clone(); };
      if (typeof spec === "string") return named(spec);
      if (spec.rel) {
        const [cid, part] = spec.rel.split("."); const c = this.chars.find((x) => x.id === cid);
        const off = new THREE.Vector3(...(spec.offset || [0, 0, 0]));
        const sc = c.root.scale.x;
        if (spec.unit === "head") off.multiplyScalar(c.dims.hw * sc); else if (spec.unit === "body") off.multiplyScalar(c.dims.height * sc);
        if (spec.frame !== "world") off.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw[cid]);
        return named(`${cid}.${part || "head"}`).add(off);
      }
      if (spec.between) { const p = spec.between.map(named); return p.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / p.length).add(new THREE.Vector3(...(spec.offset || [0, 0, 0]))); }
      if (spec.anchor) return this.world.anchor(spec.anchor, spec.offset || [0, 0, 0]).position.clone();
      return null;
    };
    if (s.kind === "orbit") return prep;
    const look = approx(s.lookAt); let pA = approx(s.from), pB = approx(s.to ?? s.from);
    if (!look || !pA) return prep;
    // auto-fit (two_shot / group): pull back along the view axis until all fit targets fit the portrait width
    if (s.fit?.length) {
      const W = this.camera.aspect || 9 / 16;
      const tanH = Math.tan(THREE.MathUtils.degToRad(Math.min(s.fov ?? 35, s.fovTo ?? s.fov ?? 35)) / 2) * W;
      const back = pB.clone().sub(look).normalize(); const right = new THREE.Vector3().crossVectors(back, new THREE.Vector3(0, 1, 0)).normalize();
      const xs = s.fit.map((cid) => { const c = this.chars.find((x) => x.id === cid); return c ? place[cid].clone().sub(look).dot(right) : 0; });
      const half = Math.max(...xs.map(Math.abs)) + (s.fitMargin ?? 0.45);
      const need = half / tanH, have = pB.distanceTo(look);
      if (need > have) { const d = back.multiplyScalar(need - have); prep.dodge.add(d); pA = pA.clone().add(d); pB = pB.clone().add(d); }
    }
    // shot.dodge false: a measured (matched) camera never moves; whoever crosses its frame is staged, not blocking
    if (s.dodge === false) return prep;
    // subjects = characters the shot is framed on; everyone else is a potential blocker
    const refs = JSON.stringify([s.from, s.to, s.lookAt]);
    const blockers = this.chars.filter((c) => !refs.includes(`"${c.id}.`) && !refs.includes(`"rel":"${c.id}.`));
    const pts = blockers.flatMap((c) => ["head", "chest", "hips"].map((p) => ({ p: place[c.id].clone().add(new THREE.Vector3(0, partY(c, p), 0)), r: Math.max(c.dims.hw, c.dims.tw) * 0.75 })));
    const vfov = THREE.MathUtils.degToRad(s.fov ?? 35), tanV = Math.tan(vfov / 2), tanW = tanV * (this.camera.aspect || 9 / 16);
    const blocked = (cam) => {
      const f = look.clone().sub(cam); const dist = f.length(); f.normalize();
      const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(); const u = new THREE.Vector3().crossVectors(r, f);
      return pts.some(({ p, r: rad }) => {
        const v = p.clone().sub(cam); const z = v.dot(f);
        if (z < 0.05 || z > dist * 0.97) return false;                      // behind camera or behind the subject
        const x = Math.abs(v.dot(r) / z), y = v.dot(u) / z, k = rad / z;
        return x < tanW * 0.8 + k && y < tanV + k && y > -tanV * 0.85 - k;  // intrudes into the frame (bottom ~7% allowed as soft foreground)
      });
    };
    if (!blocked(pA) && !blocked(pB)) return prep;
    const fwd = look.clone().sub(pA).setY(0).normalize(); const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    for (const k of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) {
      const d = right.clone().multiplyScalar(k).add(new THREE.Vector3(0, Math.abs(k) * 0.15, 0));
      if (!blocked(pA.clone().add(d)) && !blocked(pB.clone().add(d))) { prep.dodge.add(d); break; }
    }
    return prep;
  }

  evaluate(t) {
    const s = this.shotAt(t);
    this._lockCache = s.lockFrame ? (s._lockCache ||= {}) : null;
    const prep = this.prepareShot(s); this._shotYaw = prep.yaw;
    const u = clamp((t - s.start) / Math.max(1e-3, s.end - s.start));
    const e = getEase(s.ease || "inOutSine")(u);
    let pos, look;
    const lookA = this.point(s.lookAt, t), lookB = this.point(s.lookAtTo ?? s.lookAt, t);
    look = lookA.clone().lerp(lookB, s.lookEase ? getEase(s.lookEase)(u) : e);  // lookEase: the aim can lag the move (hold the subject, then re-centre)
    if (s.kind === "orbit") {
      const c = this.point(s.center ?? s.lookAt, t);
      const ang = THREE.MathUtils.degToRad(lerp(s.angleFrom ?? 0, s.angleTo ?? 30, e));
      const rad = lerp(s.radius ?? 4, s.radiusTo ?? s.radius ?? 4, e);
      pos = new THREE.Vector3(c.x + Math.sin(ang) * rad, c.y + lerp(s.height ?? 0.3, s.heightTo ?? s.height ?? 0.3, e), c.z + Math.cos(ang) * rad);
    } else {
      const a = this.point(s.from, t), b = this.point(s.to ?? s.from, t);
      pos = a.clone().lerp(b, e).add(prep.dodge);
    }
    // handheld: low-frequency drift, scaled per shot (0 = locked off)
    const hh = s.handheld ?? 0.25;
    if (hh > 0) {
      const k = 0.02 * hh;
      pos.add(new THREE.Vector3(fbm1(t * 0.5, 1) * k, fbm1(t * 0.45, 2) * k * 0.7, fbm1(t * 0.4, 3) * k * 0.5));
      look.add(new THREE.Vector3(fbm1(t * 0.6, 4) * k * 0.6, fbm1(t * 0.55, 5) * k * 0.5, 0));
    }
    // impact shake (e.g. on a reveal)
    if (s.shake && t - s.start < (s.shakeDur ?? 0.35)) {
      const d = 1 - (t - s.start) / (s.shakeDur ?? 0.35); const k = s.shake * 0.06 * d;
      pos.add(new THREE.Vector3(Math.sin(t * 90) * k, Math.cos(t * 77) * k, 0));
    }
    // bumps: tiny impact shakes at given times inside the shot (e.g. the shrink pop)
    for (const bt of s.bumps || []) {
      const dt = t - bt; if (dt < 0 || dt > 0.3) continue; const k = 0.035 * (1 - dt / 0.3);
      pos.add(new THREE.Vector3(Math.sin(t * 90) * k, Math.cos(t * 77) * k, 0));
    }
    const cam = this.camera;
    cam.position.copy(pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(look);
    if (s.roll) cam.rotateZ(THREE.MathUtils.degToRad(lerp(s.roll, s.rollTo ?? s.roll, e)));
    cam.fov = lerp(s.fov ?? 35, s.fovTo ?? s.fov ?? 35, e);
    cam.updateProjectionMatrix();
    const focusP = this.point(s.dof?.focus ?? s.lookAt, t);
    const focusDist = focusP ? focusP.distanceTo(pos) : pos.distanceTo(look);
    return { shot: s, focusDist, fstop: s.dof?.fstop ?? (s.fov && s.fov < 30 ? 2.2 : 4.5), dof: s.dof?.enabled ?? true, u };
  }
}
