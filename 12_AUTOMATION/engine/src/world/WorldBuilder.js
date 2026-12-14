// World builder: assembles environment templates from props, sky and lighting presets, and exposes named anchors
// (e.g. "hero_porch", "street_center") that scene specs use to place characters and aim cameras.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as P from "./props.js";
import { porchSet } from "./porch.js";
import { PLACE_TEMPLATES } from "./places.js";
import { mat, asphaltTex, grassTex, floorPlankTex, wallpaperTex } from "../core/materials.js";
import { rng, ease as EASE, clamp, getEase } from "../core/util.js";
const WIND_SWAY = { palmTree: 3.0, tree: 1.6, voxelTree: 1.4, autumnTree: 1.6, banyanTree: 0.8, beachUmbrella: 1.2 };  // lean in degrees at strength 1
// small canvas textures for the kitchen template
const _kt = {};
function tileTex(c) { if (_kt["t" + c]) return _kt["t" + c]; const cv = document.createElement("canvas"); cv.width = cv.height = 256; const g = cv.getContext("2d");
  g.fillStyle = "#b8c0c8"; g.fillRect(0, 0, 256, 256); g.fillStyle = c; for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < 256; x += 64) g.fillRect(x + 2, y + 2, 60, 28);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 2); return (_kt["t" + c] = t); }
function ginghamTex(c) { if (_kt["g" + c]) return _kt["g" + c]; const cv = document.createElement("canvas"); cv.width = cv.height = 128; const g = cv.getContext("2d");
  g.fillStyle = "#fbf6e4"; g.fillRect(0, 0, 128, 128); g.globalAlpha = 0.55; g.fillStyle = c; for (let i = 0; i < 128; i += 32) { g.fillRect(i, 0, 16, 128); g.fillRect(0, i, 128, 16); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 8); return (_kt["g" + c] = t); }

const rb = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, r);
function M(geo, m, cast = false, receive = true) { const x = new THREE.Mesh(geo, m); x.castShadow = cast; x.receiveShadow = receive; return x; }

export const LIGHTING = {
  day: { sky: ["#1f6fd8", "#5fa4ee", "#cfe7fb"], sun: { color: "#fff1dc", intensity: 3.0, dir: [-0.55, 0.72, 0.42] }, env: 0.55, exposure: 0.95, fog: ["#bcdcf8", 110, 420], stars: false },
  golden: { sky: ["#4a7fd4", "#f6c79a", "#ffe4c2"], sun: { color: "#ffd6a6", intensity: 2.6, dir: [-0.75, 0.36, 0.45] }, env: 0.7, exposure: 1.0, fog: ["#f6dcc0", 70, 240], stars: false },
  overcast: { sky: ["#7f93ab", "#b9c6d4", "#dfe5ea"], sun: { color: "#ffffff", intensity: 1.2, dir: [-0.3, 0.9, 0.2] }, env: 1.2, exposure: 1.0, fog: ["#c6cfd8", 40, 180], stars: false },
  night: { sky: ["#2a3552", "#262c44", "#3c4669"], sun: { color: "#aab8e0", intensity: 1.4, dir: [0.25, 0.8, 0.5] }, env: 0.6, exposure: 1.25, fog: ["#1b2f63", 55, 260], stars: true, moon: [0.35, 0.55, -0.75], hemi: ["#64749c", "#3d3848", 0.75], sunShadow: false },  // REF_022: moonlit blue, not black
  interior: { sky: ["#6aa6e8", "#bfe0fa", "#f0f8ff"], sun: { color: "#fff0d8", intensity: 2.6, dir: [-0.4, 0.6, 0.7] }, env: 0.8, exposure: 1.0, fog: null, stars: false },
};

// Equirectangular sky painted in code: vertical gradient, sun glow, optional stars and moon.
export function skyTexture(preset, colors) {
  const L = LIGHTING[preset] || LIGHTING.day, S = colors || L.sky;  // colors: optional [zenith, mid, horizon] override
  const c = document.createElement("canvas"); c.width = 2048; c.height = 1024;
  const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, S[0]); gr.addColorStop(0.3, S[1]); gr.addColorStop(0.49, S[2]); gr.addColorStop(0.53, S[2]); gr.addColorStop(1, shade(S[2], 0.55));
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  const d = new THREE.Vector3(...L.sun.dir).normalize();
  const sx = (0.5 + Math.atan2(d.x, -d.z) / (2 * Math.PI)) * 2048, sy = (0.5 - Math.asin(d.y) / Math.PI) * 1024;
  if (!L.stars) {
    const sg = g.createRadialGradient(sx, sy, 2, sx, sy, 260); sg.addColorStop(0, "rgba(255,250,235,0.95)"); sg.addColorStop(0.08, "rgba(255,245,220,0.6)"); sg.addColorStop(1, "rgba(255,245,220,0)");
    g.fillStyle = sg; g.fillRect(0, 0, 2048, 1024);
  } else {
    const r = rng(77);
    void r;  // stars and moon are real objects now (props.starField / props.moon)
    const m = new THREE.Vector3(...L.moon).normalize();
    const mx = (0.5 + Math.atan2(m.x, -m.z) / (2 * Math.PI)) * 2048, my = (0.5 - Math.asin(m.y) / Math.PI) * 1024;
    void mx; void my; const mg = g.createRadialGradient(0, 0, 0, 0, 0, 1); mg.addColorStop(0, "rgba(230,236,255,0.9)"); mg.addColorStop(0.2, "rgba(200,215,255,0.25)"); mg.addColorStop(1, "rgba(200,215,255,0)");
    g.fillStyle = mg; g.fillRect(0, 0, 2048, 1024);

  }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function shade(hex, k) { return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`; }

export class World {
  constructor(spec) {
    this.spec = spec;
    this.group = new THREE.Group(); this.group.name = "world";
    this.anchors = {};
    this.lightingName = spec.lighting || "day";
    this.night = this.lightingName === "night";
    const builder = TEMPLATES[spec.template || "suburb_street"] || PLACE_TEMPLATES[spec.template];  // forest, beach, city_street live in places.js
    if (!builder) throw new Error(`Unknown world template: ${spec.template}`);
    builder(this, spec);
    if (this.night) {
      if (spec.stars !== false) { this.stars = P.starField(spec.stars?.n, spec.stars?.seed, spec.stars?.gain); this.group.add(this.stars); }  // spec.stars: denser/brighter skies for looking-up shots; false under a storm
      if (spec.moon !== false) { this.moon = P.moon(); this.group.add(this.moon); }
      this.moonDefault = { dir: spec.moon?.dir || LIGHTING.night.moon, size: spec.moon?.size ?? 2.4 };
    }
    if (spec.rain) { this.rain = P.rain(spec.rain); this.group.add(this.rain.obj); }
    // story props placed by the production: [{prop, anchor|at, offset, ry, args, name}]; a prop with userData.height
    // registers an anchor `<name>_top` so a character can stand on it
    // ex.hold {char, bone, offset, rot} | {prop, socket, offset, rot}: the prop rides a character bone (or another named
    // extra) every frame instead of standing at `at` (attachHolds, once the cast exists). ex.tether {prop, socket, tail, sag}:
    // a hose-like tube rebuilt each frame from that prop's socket down to fixed world-space tail points (stepTether).
    this.extraList = []; this.extraObjs = {};
    for (const ex of spec.extras || []) {
      const make = P[ex.prop]; if (!make) throw new Error(`Unknown prop "${ex.prop}"`);
      const label = ex.name || ex.prop;
      if (ex.hold && (ex.path || ex.anchor || ex.at || ex.tether)) throw new Error(`extra "${label}": hold replaces at/anchor/path/tether`);
      if (ex.tether && ex.path) throw new Error(`extra "${label}": tether and path are exclusive`);
      const obj = make(...(ex.args || [])); if (ex.name) obj.name = ex.name;  // named so world.anim can key it
      const p = ex.anchor ? this.anchor(ex.anchor, ex.offset || [0, 0, 0]).position : new THREE.Vector3(...(ex.at || [0, 0, 0]));
      const r = ex.hold ? ex.hold.rot || [0, 0, 0] : [ex.rx || 0, ex.ry || 0, ex.rz || 0];
      obj.position.copy(ex.hold || ex.tether ? new THREE.Vector3() : p); obj.rotation.set(r[0] * Math.PI / 180, r[1] * Math.PI / 180, r[2] * Math.PI / 180, "YXZ"); if (ex.scale) obj.scale.setScalar(ex.scale);
      if (ex.when) (this.timedExtras ||= []).push({ obj, when: ex.when });  // a prop that is set down mid-shot (REF_022 shot 12: the pillow on the slide)
      if (ex.path) (this.movers ||= []).push({ obj, path: ex.path, stride: ex.stride ?? 0.55 });  // a walking prop (REF_022 dog): keyed path + userData.pose gait
      if (ex.tether) (this.tethers ||= []).push({ obj, ex });
      if (obj.userData.tick) (this.tickers ||= []).push(obj);  // props that animate themselves (flames, laundry in wind, a potter's wheel)
      obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } if (m.userData.flashGlow != null) (this.flashGlows ||= []).push(m); });
      obj.userData.extra = ex; this.extraList.push({ obj, ex }); if (ex.name) this.extraObjs[ex.name] = obj;
      if (ex.name && obj.userData.set && !ex.hold) (this.animated ||= {})[ex.name] = obj;  // a named working prop (a room door) takes spec.tracks "<name>.open" (15 Dec)
      if (!ex.hold) this.group.add(obj);
      if (ex.name && !ex.hold && !ex.tether) { this.anchors[ex.name] = { p: [p.x, p.y, p.z], ry: 0 }; if (obj.userData.height) this.anchors[`${ex.name}_top`] = { p: [p.x, p.y + obj.userData.height, p.z], ry: 0 }; }
    }
    // ex.drop (14 Dec): set the prop down on whatever is under it (a notebook on the desk, a cup on the counter). A ray
    // from ex.dropFrom (default 1.9 m: under any ceiling or fan, over any table) straight down; lands on the first surface.
    const drops = this.extraList.filter((d) => d.ex.drop && !d.ex.hold);
    if (drops.length) {
      this.group.updateMatrixWorld(true); const rc = new THREE.Raycaster();
      for (const { obj, ex } of drops) {
        const wp = obj.getWorldPosition(new THREE.Vector3()); rc.set(new THREE.Vector3(wp.x, ex.dropFrom ?? 1.9, wp.z), new THREE.Vector3(0, -1, 0)); rc.far = 3;
        const hit = rc.intersectObjects(this.group.children.filter((c) => c !== obj), true).find((h) => h.object.isMesh && h.object.visible);
        if (!hit) continue;
        const lift = wp.y - new THREE.Box3().setFromObject(obj).min.y;  // its own underside rests on the surface (any rotation)
        obj.position.y = this.group.worldToLocal(hit.point.clone()).y + lift + 0.002;
        if (ex.name && this.anchors[ex.name]) this.anchors[ex.name].p[1] = obj.position.y;
      }
    }
  }
  stepMover(m, t) {
    const ks = m.path; let i = 0; while (i < ks.length - 1 && ks[i + 1].t <= t) i++;
    const k0 = ks[i], k1 = ks[Math.min(i + 1, ks.length - 1)], D = Math.PI / 180;
    const u = k1 === k0 || t <= k0.t ? 0 : Math.min(1, (t - k0.t) / (k1.t - k0.t)), e = getEase(k1.ease || "linear")(u);
    const p0 = new THREE.Vector3(...k0.at), p1 = new THREE.Vector3(...k1.at), pos = p0.clone().lerp(p1, e);
    m.obj.position.copy(pos);
    const f0 = k0.facing ?? 0, f1 = k1.facing ?? f0; m.obj.rotation.y = (f0 + (f1 - f0) * e) * D;
    if (k0.scale !== undefined) { const s1 = k1.scale ?? k0.scale; m.obj.scale.setScalar(k0.scale + (s1 - k0.scale) * e); }  // per-shot size cheat (REF_022 shot 17: the dog fits its doorway)
    let trav = 0; for (let j = 0; j < i; j++) trav += new THREE.Vector3(...ks[j].at).distanceTo(new THREE.Vector3(...ks[j + 1].at));
    trav += p0.distanceTo(pos);
    const moving = u > 0 && u < 1 && p0.distanceTo(p1) > 0.02;
    m.amp = (m.amp ?? 0) + ((moving ? 1 : 0) - (m.amp ?? 0)) * 0.25;  // ease the gait in and out over a few frames
    m.obj.userData.pose?.((trav / m.stride) * Math.PI * 2, m.amp);
  }
  // per-frame: sky objects follow the camera; the moon can be re-placed per shot (shot.moon {dir, size deg});
  // street lamps switch at spec.lampsOn (seconds; -1 = always on, omitted = built state)
  // Held props (extras with `hold`), attached once the characters exist (Engine.init):
  //   {char: "DADDAY", bone: "handR", offset: [x,y,z], rot: [degX,degY,degZ], twoHanded}  bone = any joint name, or handL/handR (the fist:
  //     wrist joint + Character.grip); offset is in the bone's frame (character units, before the character's root scale)
  //   {prop: "dadNozzle", socket: "tip", offset, rot}  ride another named extra at its userData[socket] point (origin if no socket)
  // The prop's userData.grip (prop-local point: a handle, a pistol grip) lands on bone+offset, so offset can stay [0,0,0].
  // The prop is parented to the bone: it follows every pose, scales with the character, and keeps its own `scale`.
  attachHolds(characters) {
    for (const { obj, ex } of this.extraList.filter((e) => e.ex.hold)) {
      const h = ex.hold, label = ex.name || ex.prop; let parent; const base = new THREE.Vector3();
      if (h.char) {
        const c = characters.find((k) => k.id === h.char); if (!c) throw new Error(`hold: no character "${h.char}" for extra "${label}"`);
        const bone = h.bone || "handR", hand = /^hand[LR]$/.test(bone);
        parent = c.joints[hand ? `wrist${bone.slice(-1)}` : bone]; if (!parent) throw new Error(`hold: ${h.char} has no bone "${bone}" (joints: ${Object.keys(c.joints).join(", ")})`);
        if (hand) base.copy(c.grip[bone.slice(-1)]);
        obj.userData.heldBy = { char: h.char, bone, joint: parent.name.split(":")[1], twoHanded: !!h.twoHanded };  // twoHanded: the other fist grips it too (QA)
      } else if (h.prop) {
        parent = this.extraObjs[h.prop]; if (!parent) throw new Error(`hold: no named extra "${h.prop}" for extra "${label}"`);
        if (h.socket) { const sp = parent.userData[h.socket]; if (!sp) throw new Error(`hold: extra "${h.prop}" has no socket "${h.socket}"`); base.set(...sp); }
        obj.userData.heldBy = { prop: h.prop, socket: h.socket || "origin" };
      } else throw new Error(`hold on "${label}" needs char or prop`);
      const grip = new THREE.Vector3(...(obj.userData.grip || [0, 0, 0])).multiply(obj.scale).applyEuler(obj.rotation);
      obj.position.copy(base).add(new THREE.Vector3(...(h.offset || [0, 0, 0]))).sub(grip);
      parent.add(obj);
    }
  }
  // tethered tube (a garden hose): rebuilt every frame from the tethered prop's socket (default userData.hoseEnd) to the tail
  stepTether(e) {
    const te = e.ex.tether, src = this.extraObjs[te.prop]; if (!src) throw new Error(`tether: no named extra "${te.prop}"`);
    src.updateWorldMatrix(true, false);
    const a = new THREE.Vector3(...(src.userData[te.socket || "hoseEnd"] || [0, 0, 0])).applyMatrix4(src.matrixWorld);
    const tail = te.tail.map((q) => new THREE.Vector3(...q)), b = tail[0], h = Math.max(0, a.y - b.y), sag = te.sag ?? 0.3;
    const p1 = a.clone().lerp(b, 0.12).setY(a.y - h * sag), p2 = a.clone().lerp(b, 0.55).setY(b.y + h * 0.12);
    this.group.updateWorldMatrix(true, false); const inv = this.group.matrixWorld.clone().invert();
    const pts = [a, p1, p2, ...tail].map((q) => q.applyMatrix4(inv));
    const m = e.obj.children[0]; m.geometry.dispose(); m.geometry = P.hoseGeometry(pts, e.ex.args?.[0] || {});
  }
  update(t, camera, shot) {
    if (this.roomLight) this.roomLight.set(t, this.spec.roomLightCues || []);
    for (const e of this.timedExtras || []) e.obj.visible = t >= e.when[0] && t < e.when[1];
    for (const m of this.movers || []) this.stepMover(m, t);
    for (const e of this.tethers || []) this.stepTether(e);
    for (const o of this.tickers || []) o.userData.tick(t);
    // keyed part acting: world.anim = [{name, keys:[{t, rx, ry, rz (deg), x, y, z, ease}]}] on any named object (a door swinging, a lock dangling)
    for (const a of this.spec.anim || []) {
      const o = a.obj ||= this.group.getObjectByName(a.name); if (!o) continue;
      a.base ||= { p: o.position.clone(), r: o.rotation.clone(), s: o.scale.x };
      const ks = a.keys; let i = 0; while (i < ks.length - 1 && ks[i + 1].t <= t) i++;
      const k0 = ks[i], k1 = ks[Math.min(i + 1, ks.length - 1)];
      const u = k1 === k0 || t <= k0.t ? 0 : Math.min(1, (t - k0.t) / (k1.t - k0.t)), e = getEase(k1.ease || "inOutSine")(u);
      const L = (f, d) => (k0[f] ?? d) + ((k1[f] ?? k0[f] ?? d) - (k0[f] ?? d)) * e, D = Math.PI / 180;
      o.rotation.set(a.base.r.x + L("rx", 0) * D, a.base.r.y + L("ry", 0) * D, a.base.r.z + L("rz", 0) * D);
      o.position.set(a.base.p.x + L("x", 0), a.base.p.y + L("y", 0), a.base.p.z + L("z", 0));
      if (a.scaled ??= ks.some((k) => k.s != null)) o.scale.setScalar(a.base.s * L("s", 1));  // key "s" = size multiplier (REF_022: the padlock is drawn bigger in its close-up than in the wide)
    }
    // spec.wind {dir (deg, the way it blows, 0 = +Z), strength (1 = a breeze), rate}: every tree, palm and umbrella leans the
    // same way and sways on one slow gust cycle, so the wind reads as one wind (15 Dec, spec 10.4)
    if (this.spec.wind) {
      const wd = this.spec.wind, d = (wd.dir ?? 60) * Math.PI / 180, ax = new THREE.Vector3(Math.cos(d), 0, -Math.sin(d));
      this.swayers ||= (() => { const out = []; this.group.traverse((o) => { const k = WIND_SWAY[o.name]; if (k && !out.some((q) => q.o === o.parent)) out.push({ o, k, q0: o.quaternion.clone(), ph: (o.position.x * 0.37 + o.position.z * 0.21) }); }); return out; })();
      const q = new THREE.Quaternion();
      for (const s of this.swayers) {
        const gust = 0.6 + 0.4 * Math.sin(t * Math.PI * 2 * (wd.rate ?? 0.18) - s.ph * 0.15), flutter = Math.sin(t * 5.3 + s.ph) * 0.12;
        q.setFromAxisAngle(ax, (wd.strength ?? 1) * s.k * (gust + flutter) * Math.PI / 180); s.o.quaternion.copy(q).multiply(s.q0);
      }
    }
    if (this.stars) { this.stars.position.copy(camera.position); this.stars.scale.setScalar(900); }
    if (this.rain) this.rain.step(t, camera);
    // spec.flashes [{t, dur, gain, rise}]: lightning lifts the whole exposure for a moment (engine reads world.flash); rise = fraction of dur spent brightening
    this.flash = 1; for (const f of this.spec.flashes || []) { const u = (t - f.t) / (f.dur ?? 0.2), ru = f.rise ?? 0.15; if (u >= 0 && u < 1) this.flash = Math.max(this.flash, 1 + ((f.gain ?? 1.8) - 1) * (u < ru ? u / ru : Math.pow((1 - u) / (1 - ru), 1.5))); }
    // flash-linked glows (userData.flashGlow = peak opacity) brighten and fade with the strongest flash
    if (this.flashGlows) { const pk = Math.max(1.0001, ...this.spec.flashes.map((f) => f.gain ?? 1.8)); for (const m of this.flashGlows) m.material.opacity = m.userData.flashGlow * Math.min(1, (this.flash - 1) / (pk - 1)); }
    if (this.moon) {
      // shot.moon may be one placement or a list (REF_022 shows a second, smaller moon in shots 1-2)
      const list0 = Array.isArray(shot?.moon) ? shot.moon : [shot?.moon || {}];
      // shot.moonTo: the moon drifts across a camera move (a whip can re-stage it without a visible jump)
      let list = list0;
      if (shot?.moonTo) {
        const to = Array.isArray(shot.moonTo) ? shot.moonTo : [shot.moonTo];
        const u = clamp((t - shot.start) / Math.max(1e-3, shot.end - shot.start)), e = (EASE[shot.ease] || EASE.inOutSine)(u);
        list = list0.map((m, k) => {
          const b = to[k]; if (!b) return m;
          const da = new THREE.Vector3(...(m.dir || this.moonDefault.dir)).normalize(), db = new THREE.Vector3(...(b.dir || m.dir || this.moonDefault.dir)).normalize();
          const sa = m.size ?? this.moonDefault.size, sb = b.size ?? sa, ga = m.glow ?? 1, gb = b.glow ?? ga;
          return { ...m, dir: da.lerp(db, e).normalize().toArray(), size: sa + (sb - sa) * e, glow: ga + (gb - ga) * e };
        });
      }
      this.moons ||= [this.moon];
      while (this.moons.length < list.length) { const m2 = P.moon(); this.group.add(m2); this.moons.push(m2); }
      this.moons.forEach((obj, k) => {
        obj.visible = k < list.length; if (!obj.visible) return;
        const m = { ...this.moonDefault, ...list[k] }, d = new THREE.Vector3(...m.dir).normalize(), R = 800;
        obj.position.copy(camera.position).addScaledVector(d, R);
        obj.lookAt(camera.position); obj.scale.setScalar(2 * R * Math.tan(THREE.MathUtils.degToRad(m.size) / 2));
        obj.children[0].material.opacity = 0.55 * (m.glow ?? 1);  // halo strength per shot (a cheated giant moon needs less)
        const disc = obj.children[1]; disc.userData.base ||= disc.material.color.clone(); disc.material.color.copy(disc.userData.base).multiplyScalar(m.bright ?? 1);  // per-shot moon brightness
      });
    }
    // shot.hide: named set pieces hidden for that shot (a cheat, e.g. the porch roof in a looking-up reverse)
    if (this.named) { const hide = new Set(shot?.hide || []); for (const [n, o] of Object.entries(this.named)) o.visible = !hide.has(n); }
    // animated set pieces: spec.tracks {"door.open": [[t, v, ease?], ...]} -> obj.userData.set(param, value)
    if (this.spec.tracks && this.animated) for (const [key, keys] of Object.entries(this.spec.tracks)) {
      const [name, param] = key.split("."); const obj = this.animated[name];
      if (!obj) throw new Error(`track "${key}": no animated object "${name}" (have ${Object.keys(this.animated).join(", ")})`);
      let v = keys[0][1];
      for (let i = 1; i < keys.length; i++) {
        const [ta, va] = keys[i - 1], [tb, vb, e] = keys[i];
        if (t >= tb) { v = vb; continue; }
        if (t > ta) v = va + (vb - va) * (EASE[e] || EASE.inOutSine)(clamp((t - ta) / (tb - ta)));
        break;
      }
      obj.userData.set(param, v);
    }
    const on = this.spec.lampsOn;
    if (on !== undefined && this.lampObjs) { const v = on < 0 || t >= on; if (v !== this._lampState) { this._lampState = v; for (const l of this.lampObjs) l.userData.switch(v); } }
  }
  anchor(name, offset = [0, 0, 0]) {
    const a = this.anchors[name];
    if (!a) throw new Error(`Unknown anchor "${name}". Known: ${Object.keys(this.anchors).join(", ")}`);
    return { position: new THREE.Vector3(a.p[0] + offset[0], a.p[1] + offset[1], a.p[2] + offset[2]), rotationY: a.ry ?? 0 };
  }
  add(o) { this.group.add(o); return o; }
}

const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
// switchable room light (14 Dec): s.roomLight = {at:[x,y,z], color, intensity, distance, on:false (state at t=0)}.
// A warm ceiling fixture (a glowing disc) plus a shadowless point light that fills the room; world.roomLightCues =
// [[t, true|false], ...] switch it (the compiler writes these from story beats with "light": "on"/"off"). Real switches are
// near instant: 0.06 s on, 0.12 s off, so the brightness change reads as a motivated event, not a fade.
function roomLight(W, s, RH) {
  const r = s.roomLight; if (!r) return;
  const at = r.at || [0, RH - 0.02, 0];
  const glowMat = new THREE.MeshStandardMaterial({ color: "#fff6e8", emissive: r.color || "#ffe2b8", emissiveIntensity: 0, roughness: 0.6 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.05, 28), glowMat); disc.position.set(at[0], RH - 0.03, at[2]); W.add(disc);
  const l = new THREE.PointLight(r.color || "#ffe2b8", 0, r.distance ?? 9, 1.2); l.position.set(at[0], at[1] - 0.25, at[2]); W.add(l);
  const I = r.intensity ?? 6;
  W.roomLight = { set(t, cues) {
    let on = !!r.on, was = !!r.on, tc = -1e9;
    for (const [ct, v] of cues) if (t >= ct) { was = on; on = v; tc = ct; }
    const k = Math.min(1, Math.max(0, (t - tc) / (on ? 0.06 : 0.12)));
    const f = on === was ? (on ? 1 : 0) : (on ? k : 1 - k);
    l.intensity = I * f; glowMat.emissiveIntensity = 1.6 * f;
  } };
  W.roomLight.set(0, []);
}

const TEMPLATES = {
  // Front porch at night (REF_022 shots 4-9): lap siding, working front door, lit hallway. Door face = plane z 0.
  porch(W, s) {
    const night = W.night;
    const ground = M(new THREE.PlaneGeometry(60, 60), mat("#ffffff", "paint", { map: grassTex(), roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; W.add(ground);
    const set = porchSet({ doorColor: s.doorColor, siding: s.siding, keyLight: s.keyLight, hallLight: s.hallLight, lanternX: s.lanternX, pots: s.pots, potX: s.potX, doorPanel: s.doorPanel }); W.add(set.group);
    W.animated = { door: set.door }; W.named = { ...set.named, ground };
    for (const [k, p] of Object.entries(set.anchors)) W.anchors[k] = { p, ry: 0 };
    void night;
    W.bounds = { center: new THREE.Vector3(0, 1.2, 1), radius: 6 };
  },

  // A suburban street running along X. North-side houses (z<0) face +Z toward the road.
  suburb_street(W, s) {
    const r = rng(s.seed ?? 7);
    const night = W.night;
    const roadZ = 4, roadW = 7, len = s.length ?? 180;
    // ground
    const grass = M(new THREE.PlaneGeometry(len + 200, 260), mat("#ffffff", "paint", { map: grassTex(), roughness: 0.95 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.01; W.add(grass);
    const road = M(new THREE.PlaneGeometry(len + 200, roadW), mat("#ffffff", "asphalt", { map: asphaltTex() })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, roadZ); W.add(road);
    // dashed centre + edge lines
    const lineMat = mat("#f7f7f2", "paint", { roughness: 0.6 });
    const dashGeo = new THREE.PlaneGeometry(2.2, 0.18);
    const dashes = new THREE.InstancedMesh(dashGeo, lineMat, Math.ceil((len + 200) / 5));
    const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    for (let i = 0; i < dashes.count; i++) { m4.compose(new THREE.Vector3(-(len + 200) / 2 + i * 5, 0.02, roadZ), q, new THREE.Vector3(1, 1, 1)); dashes.setMatrixAt(i, m4); }
    dashes.receiveShadow = true; W.add(dashes);
    for (const z of [roadZ - roadW / 2 + 0.3, roadZ + roadW / 2 - 0.3]) { const e = M(new THREE.PlaneGeometry(len + 200, 0.16), lineMat); e.rotation.x = -Math.PI / 2; e.position.set(0, 0.02, z); W.add(e); }
    // sidewalks + curbs
    for (const [z, wdt] of [[roadZ - roadW / 2 - 0.9, 1.8], [roadZ + roadW / 2 + 0.9, 1.8]]) {
      const sw = M(rb(len + 200, 0.16, wdt, 0.03), mat("#d9d7d2", "paint")); sw.position.set(0, 0.08, z); W.add(sw);
    }
    // houses: north row faces +Z, south row faces -Z
    const spacing = s.spacing ?? 10.5;
    const n = s.housesPerSide ?? 9;
    const yard = s.yard ?? 4.2;
    const frontN = roadZ - roadW / 2 - 1.8 - yard; // house front line (north)
    const frontS = roadZ + roadW / 2 + 1.8 + yard;
    const heroCfg = s.hero || {};
    for (const side of [-1, 1]) {
      for (let i = -Math.floor(n / 2); i <= Math.floor(n / 2); i++) {
        const isHero = side === -1 && i === 0;
        const seed = (s.seed ?? 7) * 100 + i * 7 + (side + 2);
        const hopts = { seed, night, ...(isHero ? heroCfg.house || {} : {}) };
        const h = P.house(hopts);
        const ud = h.userData;
        const x = i * spacing + (isHero ? 0 : r.range(-0.4, 0.4));
        const zFront = side === -1 ? frontN : frontS;
        h.position.set(x, 0, side === -1 ? zFront - ud.depth / 2 : zFront + ud.depth / 2);
        h.rotation.y = side === -1 ? 0 : Math.PI;
        W.add(h);
        // yard: fence along sidewalk, mailbox, tree/bush, walkway
        const fenceZ = side === -1 ? roadZ - roadW / 2 - 1.85 : roadZ + roadW / 2 + 1.85;
        for (const fx of [-1, 1]) { const f = P.picketFence(spacing / 2 - 1.1, { broken: isHero && hopts.worn && fx === 1 }); f.position.set(x + fx * (spacing / 4 + 0.55), 0, fenceZ); if (side === 1) f.rotation.y = Math.PI; W.add(f); }
        const mb = P.mailbox(r.pick(["#3f7fd6", "#3f7fd6", "#2d5fb3", "#d24b3e"]), !hopts.worn); mb.position.set(x + 1.6 * -side * -1, 0, fenceZ + side * -0.45 * -1); mb.rotation.y = side === -1 ? 0 : Math.PI; W.add(mb);
        const walk = M(rb(1.3, 0.06, yard, 0.02), mat("#cfcbc4", "paint")); walk.position.set(x, 0.03, side === -1 ? frontN + yard / 2 : frontS - yard / 2); W.add(walk);
        if (!isHero || !heroCfg.noTree) { const t = P.tree(seed + 5, r.range(0.9, 1.25)); t.position.set(x + spacing * 0.42, 0, zFront + (side === -1 ? 2.2 : -2.2)); W.add(t); }
        if (r() > 0.4) { const b = P.bush(seed + 9); b.position.set(x - ud.width * 0.35, 0, zFront + (side === -1 ? 0.7 : -0.7)); W.add(b); }
        if (isHero) {
          W.anchors.hero_house = { p: [x, 0, zFront - ud.depth / 2], ry: 0 };
          W.anchors.hero_porch = { p: [x, 0.44, zFront + 1.0], ry: 0 };
          W.anchors.hero_door = { p: [x, 0.44, zFront + 0.4], ry: 0 };
          W.anchors.hero_yard = { p: [x, 0, zFront + 3.6], ry: 0 };
          W.anchors.hero_mailbox = { p: [mb.position.x, 0, mb.position.z], ry: 0 };
          W.anchors.hero_sign = { p: [x, ud.height + 2.4, zFront - ud.depth / 2], ry: 0 };
          W.anchors.hero_gate = { p: [x, 0, fenceZ + 0.6], ry: 0 };
          const stones = P.steppingStones(4, seed); stones.position.set(x + 0.8, 0, zFront + 2.4); W.add(stones);
          if (heroCfg.grocery) { const gb = P.groceryBag(); gb.position.set(x + 1.0, 0.44, zFront + 0.9); W.add(gb); }
        }
        W.anchors[`house_${side === -1 ? "n" : "s"}${i}`] = { p: [x, 0, zFront + (side === -1 ? 1.0 : -1.0)], ry: side === -1 ? 0 : Math.PI };
      }
    }
    // street lamps
    W.lampObjs = [];
    for (let i = -5; i <= 5; i++) for (const side of s.lampsBothSides ? [-1, 1] : [-1]) {
      const l = P.streetLamp(night && Math.abs(i) < 3); l.position.set(i * spacing + spacing / 2, 0, side < 0 ? roadZ - roadW / 2 - 1.4 : roadZ + roadW / 2 + 1.4); W.add(l); W.lampObjs.push(l);
      W.anchors[(side < 0 ? "lamp_n" : "lamp_s") + i] = { p: [l.position.x, 0, l.position.z], ry: 0 };
    }
    // backdrop mountains and clouds
    // low faceted mountain ring all around (reads at the vanishing point of street-axis shots and behind houses)
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2 + r.range(-0.08, 0.08); const d = r.range(150, 190); const m = P.mountain(300 + i, r.range(16, 26)); m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d * 0.85 - 20); W.add(m); }
    if (!night) for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + r.range(-0.12, 0.12); const d = r.range(110, 170); const c = P.cloud(500 + i, r.range(2.2, 3.6)); c.position.set(Math.cos(a) * d, r.range(30, 52), Math.sin(a) * d * 0.9); c.lookAt(0, c.position.y, 0); W.add(c); }
    // tufts in hero yard (foreground texture for low cameras)
    const tufts = P.grassTufts([14, 6], 260, 11); tufts.position.set(0, 0, frontN + 3.2); W.add(tufts);
    if (heroCfg.sign) { const sg = P.priceSign(heroCfg.sign); const a = W.anchors.hero_sign.p; sg.position.set(a[0], a[1], a[2] + 3); W.add(sg); W.signs = [sg]; }
    W.anchors.street_center = { p: [0, 0, roadZ], ry: 0 };
    W.anchors.sidewalk_n = { p: [0, 0.16, roadZ - roadW / 2 - 0.9], ry: 0 };
    W.anchors.sidewalk_s = { p: [0, 0.16, roadZ + roadW / 2 + 0.9], ry: Math.PI };
    W.bounds = { center: new THREE.Vector3(0, 0, 0), radius: 40 };
  },

  // Rural village (VIDEO_002 Kaveri Valley): a packed-earth path along X at z=0, mud-and-stone cottages facing it from the
  // north (z<0), a square with a banyan on a stone seat, stalls and a potter, the hero cottage with a laundry line, a river
  // along X to the south with a stone bridge, terraced green hills behind. Camera convention: stand south of the path
  // (z>0) looking -Z. Options: seed, ground, wet, pathW, cobble, cottages [{x, seed, wall, roof, shutter, width, veranda,
  // band}], hero (index into cottages), square, stallCover (t), laundry {wind:[[t,s]], cloths}, river {z, width, muddy,
  // flow} | false, bridge {x} | false, hills, far, trees, chickens, grass {wind}.
  village(W, s) {
    const r = rng(s.seed ?? 11), night = s.glow ?? W.night, wet = !!s.wet;
    const tick = (o) => { if (o.userData.tick) (W.tickers ||= []).push(o); return o; };
    const ground = M(new THREE.PlaneGeometry(400, 400), mat("#ffffff", "paint", { map: P.__fieldTex(s.ground || "#78a04a"), roughness: wet ? 0.45 : 0.95, clearcoat: wet ? 0.4 : 0 }), false, true);
    ground.rotation.x = -Math.PI / 2; W.add(ground);
    const pw = s.pathW ?? 2.6;
    const path = M(new THREE.PlaneGeometry(160, pw), mat(s.pathColor || "#ffffff", "paint", { map: P.__earthTex(s.pathColor || "#b08a5e", s.cobble !== false, 160 / 4, pw / 4), roughness: wet ? 0.3 : 0.95, clearcoat: wet ? 0.7 : 0, clearcoatRoughness: 0.2 }), false, true);
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.012, 0); W.add(path);
    W.anchors.path = { p: [0, 0, 0], ry: 0 };
    // cottages north of the path
    const list = s.cottages || [{ x: -26 }, { x: -19.5 }, { x: 4.5, wall: "#e2b27a" }, { x: 12, hero: true, wall: "#d9a06a", shutter: "#2f7f8a" }, { x: 19.5, wall: "#cfa070", roof: "#a84a2a" }, { x: 26.5, wall: "#e6c08a" }];
    const walls = ["#d9a06a", "#e2b27a", "#cf9666", "#e6c08a", "#d8a878"], roofs = ["#b4532e", "#a84a2a", "#c0603a", "#9a4428"];
    list.forEach((c, i) => {
      const h = P.cottage({ seed: (s.seed ?? 11) * 10 + i, wall: c.wall || r.pick(walls), roof: c.roof || r.pick(roofs), shutter: c.shutter || r.pick(["#3f6f8a", "#2f7f6a", "#8a3a2a", "#4a5a8a"]), width: c.width ?? r.range(3.8, 4.6), veranda: c.veranda ?? 1.5, glow: night ? (c.glow ?? "#ffb060") : null, glowI: c.glowI, band: c.band, door: c.door });
      const front = h.userData.front, z = c.z ?? -(pw / 2 + 0.3) - front;
      h.position.set(c.x, 0, z); h.rotation.y = (c.ry ?? 0) * Math.PI / 180; W.add(h);
      const tag = c.hero ? "hero" : `cottage${i}`;
      const toW = (v) => new THREE.Vector3(...v).applyAxisAngle(new THREE.Vector3(0, 1, 0), h.rotation.y).add(h.position).toArray();
      W.anchors[`${tag}_porch`] = { p: toW(h.userData.porch), ry: 0 }; W.anchors[`${tag}_door`] = { p: toW(h.userData.door), ry: 0 };
      W.anchors[`${tag}_yard`] = { p: [c.x, 0, 0], ry: 0 };
      if (c.hero) {
        (W.named ||= {}).hero = h;
        if (s.laundry !== false) { const L = tick(P.clothesline({ length: 3.0, wind: s.laundry?.wind, cloths: s.laundry?.cloths, seed: 7 })); L.position.set(c.x + h.userData.width / 2 + 1.9, 0, z + h.userData.depth / 2 + 0.6); L.rotation.y = Math.PI / 2; W.add(L); W.anchors.laundry = { p: [L.position.x, 0, L.position.z], ry: 0 }; (W.named ||= {}).laundry = L; }
      }
    });
    // the square: banyan on its stone seat, stalls, potter, chickens
    if (s.square !== false) {
      const sq = s.squareAt || [-7, 0, -5.2];
      const b = P.banyanTree(s.seed ?? 11, s.banyanScale ?? 1.25, { platform: true, aerialReach: 2.4 }); b.position.set(...sq); W.add(b);
      W.anchors.banyan = { p: [sq[0], 0.5, sq[2] + 2.4], ry: 0 }; W.anchors.square = { p: [sq[0] + 2, 0, 0], ry: 0 };
      for (const [k, sx] of [[0, -4.2], [1, 4.6]].entries()) { const st = tick(P.stall({ seed: 3 + k, canopy: ["#d8402a", "#e8a82a"][k], coverAt: s.stallCover })); st.position.set(sq[0] + sx[1], 0, -pw / 2 - 1.1); W.add(st); W.anchors[`stall${k}`] = { p: [st.position.x, 0, st.position.z + 0.9], ry: 0 }; }
      const pot = tick(P.potterWheel()); pot.position.set(sq[0] + 2.2, 0, -pw / 2 - 0.9); W.add(pot); W.anchors.potter = { p: [pot.position.x - 0.55, 0, pot.position.z - 0.15], ry: 0 };
      for (let k = 0; k < 5; k++) { const cp = P.clayPot({ scale: r.range(0.7, 1.1), color: r.pick(["#b4562e", "#a84a26", "#c06a3a"]) }); cp.position.set(sq[0] + 2.9 + (k % 3) * 0.32, 0, -pw / 2 - 1.2 - Math.floor(k / 3) * 0.3); W.add(cp); }
      for (let k = 0; k < (s.chickens ?? 5); k++) { const ch = tick(P.chicken({ seed: 40 + k })); ch.position.set(sq[0] + r.range(-3, 5), 0, r.range(pw / 2 + 0.5, pw / 2 + 1.8)); ch.rotation.y = r() * 6.28; W.add(ch); }
    }
    // river to the south, stone bridge on a side path
    if (s.river !== false) {
      const rv = s.river || {}, rz = rv.z ?? 9.5, rw = rv.width ?? 5;
      const R = tick(P.river({ width: rw, muddy: rv.muddy, flow: rv.flow, wet, color: rv.color })); R.position.set(0, 0, rz); W.add(R);
      W.anchors.river = { p: [0, 0, rz], ry: 0 };
      if (s.bridge !== false) {
        const bx = s.bridge?.x ?? 30; const br = P.stoneBridge({ span: rw + 2.2 }); br.position.set(bx, 0, rz); W.add(br);
        const side = M(new THREE.PlaneGeometry(2.0, rz - pw / 2 - 2.5), mat("#ffffff", "paint", { map: P.__earthTex("#b08a5e", false, 1, 2), roughness: wet ? 0.3 : 0.95 }), false, true); side.rotation.x = -Math.PI / 2; side.position.set(bx, 0.011, pw / 2 + (rz - pw / 2 - 2.5) / 2); W.add(side);
        W.anchors.bridge = { p: [bx, br.userData.deck, rz], ry: 0 };
      }
      for (let i = 0; i < 6; i++) { const h = P.cottage({ seed: 900 + i, wall: r.pick(walls), roof: r.pick(roofs), veranda: 1.2, glow: night ? "#ffb060" : null }); h.position.set(-40 + i * 15 + r.range(-2, 2), 0, rz + rw / 2 + 7 + r.range(0, 3)); h.rotation.y = Math.PI + r.range(-0.3, 0.3); W.add(h); }
    }
    // greenery
    const clear = (x, z) => (s.keepClear || []).some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);  // keepClear: [[x0,z0,x1,z1]] rectangles kept free of trees (camera paths)
    if (s.trees !== false) {
      for (let i = 0; i < 26; i++) { const x = r.range(-45, 45), z = r() < 0.6 ? r.range(-22, -10) : r.range(3.2, 6.5); if (Math.abs(z) < pw / 2 + 2 && z > 0 && z < 3) continue; if (clear(x, z)) continue; const t = r() < 0.5 ? P.tree(60 + i, r.range(1.1, 1.7), r.pick(["#4f8f3a", "#5a9a40", "#3f7a34"])) : P.bush(80 + i, r.range(0.9, 1.4), r.pick(["#4f8f3a", "#5a9a40"])); t.position.set(x, 0, z); W.add(t); }
      for (const [x, z, sc] of s.banyans || [[-34, -13, 1.1], [36, -12, 1.2], [-15, 6, 0.9]]) { if (clear(x, z)) continue; const b = P.banyanTree(Math.round(x * 3 + z), sc); b.position.set(x, 0, z); W.add(b); }
      const tu = P.grassTufts([60, 3], 380, 13, s.tuftColor || "#5f9a3a"); tu.position.set(0, 0, pw / 2 + 2.2); W.add(tu);
      if (s.grass) { const tg = tick(P.tallGrass({ area: [70, 2.2], count: 700, seed: 5, wind: s.grass.wind, color: s.grass.color })); tg.position.set(0, 0, pw / 2 + 3.6); W.add(tg); }
    }
    if (s.hills !== false) {
      for (let i = 0; i < 9; i++) { const h = s.hillStyle === "discs" ? P.terracedHill(70 + i, r.range(3.2, 4.4), { steps: r.int(7, 10), stepH: 1.1, squash: 0.75, depth: 0.55, colors: s.hillColors }) : P.rollingHill(70 + i, r.range(3.0, 4.2), { height: r.range(5.5, 8), terraces: r.range(0.35, 0.65), colors: s.hillColors, trees: 14 }); h.position.set(-130 + i * 32 + r.range(-6, 6), -0.5, r.range(-120, -95)); h.rotation.y = r() * 6; W.add(h); }
      for (let i = 0; i < 6; i++) { const h = s.hillStyle === "discs" ? P.terracedHill(90 + i, r.range(1.2, 1.6), { steps: r.int(5, 7), stepH: 0.9, squash: 0.6, depth: 0.5, colors: s.hillColors }) : P.rollingHill(90 + i, r.range(1.3, 1.7), { height: r.range(3, 4.2), terraces: r.range(0.45, 0.75), colors: s.hillColors, trees: 6 }); h.position.set(-60 + i * 24 + r.range(-4, 4), -0.3, r.range(-80, -68)); W.add(h); }
      if (s.far !== false) for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, d = r.range(160, 200); const m = P.mountain(300 + i, r.range(18, 28), s.farColor || "#6f9a62"); m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d * 0.85); W.add(m); }
    }
    W.bounds = { center: new THREE.Vector3(0, 1, 0), radius: 40 };
  },

  // Seamless cyclorama for turnarounds, lineups and character QA.
  // Storybook dead-end lane (REF_022): narrow road running along -Z into an end house, tall front-gable
  // two-storey houses packed on both sides, lantern lamps on both sidewalks, picket fences, blocky trees.
  // Camera convention: stand at +Z on the road (x=0) and look toward -Z; the end house front sits at z=0.
  lane(W, s) {
    const r = rng(s.seed ?? 22), night = W.night;
    const L = s.length ?? 150, rw = s.roadWidth ?? 5, sw = s.sidewalk ?? 1.5, yard = s.yard ?? 4.2, gap = s.houseGap ?? 1.6;
    const curb = rw / 2, walkOut = curb + sw, front = walkOut + yard;
    const grass = M(new THREE.PlaneGeometry(260, L + 160), mat(s.grassColor || (night ? "#7f9483" : "#ffffff"), "paint", { map: grassTex(), roughness: 0.95 })); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.01, L / 2 - 40); W.add(grass);
    const road = M(new THREE.PlaneGeometry(rw, L + 4), mat(s.roadColor || "#ffffff", "asphalt", { map: asphaltTex(), roughness: s.roadRoughness ?? 0.5, clearcoat: s.roadClearcoat ?? 0.25, clearcoatRoughness: 0.35 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, L / 2 + 2); W.add(road);  // roadClearcoat 0: a dry matte road (no key-light streak)
    const lineMat = mat("#f2f0ea", "paint", { roughness: 0.6 });
    for (let z = 3; z < L; z += 4.2) { const dsh = M(new THREE.PlaneGeometry(0.16, 2.0), lineMat, false); dsh.rotation.x = -Math.PI / 2; dsh.position.set(0, 0.02, z); W.add(dsh); }
    const walkMat = mat(s.walkColor || "#d9b39c", "paint", { roughness: 0.8 });
    for (const sg of [-1, 1]) { const wk = M(rb(sw, 0.18, L + 4, 0.04), walkMat); wk.position.set(sg * (curb + sw / 2), 0.09, L / 2 + 2); W.add(wk); }
    // cross walk in front of the end house (the road "tees" into it)
    const tee = M(rb(rw + sw * 2 + 6, 0.18, 1.8, 0.04), walkMat); tee.position.set(0, 0.09, 0.2); W.add(tee);
    // end house
    const eh = P.endHouse({ night, ...(s.endHouse || {}) }); const ehs = s.endHouse?.scale ?? 1;  // storybook cheat: the hero house can be oversized
    eh.scale.setScalar(ehs); eh.position.set(0, 0, -eh.userData.depth * ehs / 2 - 1.2);
    if (s.endHouse !== false) W.add(eh); else { const t = P.voxelTree(905, 1.1); t.position.set(0, 0, -3); W.add(t); }  // endHouse false: the lane ends on a lone tree (REF_022 shot 30)
    W.anchors.end_house = { p: [0, 0, -1.2], ry: 0 };
    W.anchors.end_door = { p: [-0.35, 0.56, -1.2 - eh.userData.depth / 2 + eh.userData.depth / 2 - 0.2], ry: 0 };
    for (const sg of [-1, 1]) { const f = P.picketFence(7, { color: s.fenceColor || "#e8dcc4" }); f.position.set(sg * (eh.userData.width / 2 + 3.6), 0, -0.6); W.add(f); const t = P.voxelTree(900 + sg, 1.05); t.position.set(sg * (eh.userData.width / 2 + 2.4), 0, -3); W.add(t); }
    // side houses, fronts facing the road
    W.lampObjs = [];
    let z = s.firstHouse ?? 7.5, k = 0;
    while (z < L) {
      for (const sg of [-1, 1]) {
        let ud;
        if (s.houseFacing === "street") {
          // REF_022 cheat: every lane house turns its gable front (door, windows) down the street toward the viewer,
          // angled a little toward the road, so a camera looking up the lane reads a row of gable fronts
          // doorToRoad: each door sits at the road-side corner of the front, so open doors face the street (REF_022 shot 10)
          const h = P.gableHouse({ seed: (s.seed ?? 22) * 31 + k * 2 + (sg > 0 ? 1 : 0), night, whiteBelt: true, barge: true, curtains: false, whiteFrames: true, ...(s.house || {}), ...(s.doorToRoad && { doorShift: -sg * s.doorToRoad }) });
          ud = h.userData; h.rotation.y = -sg * (s.houseTurn ?? 20) * Math.PI / 180; h.position.set(sg * (front + ud.width / 2), 0, z + ud.depth / 2); W.add(h);
          ud = { ...ud, width: ud.depth };  // along-street extent
        } else {
          const make = s.houseType === "frontGable" ? P.gableHouse : P.sideGableHouse;
          const h = make({ seed: (s.seed ?? 22) * 31 + k * 2 + (sg > 0 ? 1 : 0), night, ...(s.house || {}) });
          ud = h.userData; h.rotation.y = -sg * Math.PI / 2; h.position.set(sg * (front + ud.depth / 2), 0, z + ud.width / 2); W.add(h);
        }
        if (s.fences !== false) { const fence = P.picketFence(ud.width + gap - 2.4, { color: s.fenceColor || "#e8dcc4" }); fence.rotation.y = -sg * Math.PI / 2; fence.position.set(sg * (walkOut + 0.35), 0, z + ud.width / 2 + 0.8); fence.scale.y = 0.85; W.add(fence); }
        if (s.mailboxes !== false) { const mb = P.mailbox(s.mailboxColor || "#e4e0d8"); mb.rotation.y = -sg * Math.PI / 2; mb.position.set(sg * (walkOut + 0.45), 0, z + 0.9); W.add(mb); }
        if (r() > 0.3) { const b = P.boxHedge(r.range(1.2, 2.0), 0.7, 0.7, k * 7 + sg + 50); b.rotation.y = Math.PI / 2; b.position.set(sg * (front - 0.6), 0, z + r.range(1.0, ud.width - 1.0)); W.add(b); }
        if (r() > 0.55) { const t = P.voxelTree(k * 13 + sg, r.range(0.85, 1.05)); t.position.set(sg * (front + 1.0), 0, z + ud.width + gap / 2); W.add(t); }
        W.anchors[`house_${sg < 0 ? "l" : "r"}${k}`] = { p: [sg * (front - 0.5), 0, z + ud.width / 2], ry: -sg * Math.PI / 2 };
        if (sg > 0) z += ud.width + gap;
      }
      k++;
    }
    // lamps in facing pairs every lampSpacing metres, first pair lampFirst from the end house
    const ls = s.lampSpacing ?? 16, lx = curb + (s.lampInset ?? 0.75);
    // lampStagger shifts the right-hand row along the street (REF_022 shot 10: the two rows alternate, not face)
    for (let i = 0, lz0 = s.lampFirst ?? 9; lz0 < L; i++, lz0 += ls) for (const sg of [-1, 1]) {
      const lz = lz0 + (sg > 0 ? s.lampStagger ?? 0 : 0); if (lz < 0.5 || lz > (s.lampLast ?? L)) continue;  // lampLast: no lamp past it (keeps a pole off the lens)
      const l = P.streetLamp(false, s.lampLight ?? 4.5, s.lampReach ?? 12); l.position.set(sg * lx, 0.18, lz); W.add(l); W.lampObjs.push(l);
      // lampBalloons [{color, size, lift, lean, y, z}]: heart balloons tied to every lamp post (REF_022 Valentine's street)
      for (const b of s.lampBalloons || []) { const hb = P.heartBalloon(b.color, b.size ?? 0.85, b.lift ?? 1.5, b.lean ?? 0); hb.position.set(0, b.y ?? 0.9, b.z ?? 0.12); l.add(hb); }
      const yawKey = `${sg < 0 ? "l" : "r"}${i}`; if (s.lampYaw?.[yawKey] !== undefined) l.rotation.y = s.lampYaw[yawKey] * Math.PI / 180;  // turn a hero lamp's face to its camera
      W.anchors[`lamp_${sg < 0 ? "l" : "r"}${i}`] = { p: [l.position.x, 0.18, lz], ry: 0 };
    }
    W.anchors.street_center = { p: [0, 0, L / 2], ry: 0 };
    W.bounds = { center: new THREE.Vector3(0, 0, 20), radius: 60 };
  },
  // Night backyard (REF_022 shots 13-17): smooth lawn, a cream house with lit windows at left, a tall board fence with
  // bushes, stepping stones, a red doghouse (hinged door "dh_door" with a padlock "dh_lock" hanging on its hasp), a bowl.
  backyard(W, s) {
    const lawn = M(new THREE.PlaneGeometry(120, 120), mat(s.lawn || "#3d6a3c", "paint", { roughness: 0.92 })); lawn.rotation.x = -Math.PI / 2; W.add(lawn);
    const h = P.gableHouse({ seed: 5, night: W.night, wall: s.houseWall || "#e6d9bd", roof: s.houseRoof || "#4b3a33", floors: 2, width: 6, depth: 7, whiteBelt: false, barge: true, chimney: true, chimneyX: 0.2, ...(s.house || {}) });
    h.position.set(...(s.houseAt || [-6, 0, -3])); h.rotation.y = (s.houseYaw ?? 60) * Math.PI / 180; h.scale.setScalar(s.houseScale ?? 1); W.add(h);  // houseScale: REF_022's yard house is toy-sized next to the fence
    for (const f of s.fences || [{ at: [2, 0, -7], len: 20, ry: 0 }, { at: [8, 0, 0], len: 16, ry: 90 }]) { const fe = P.woodFence(f.len, { height: s.fenceH ?? 1.8, color: s.fenceColor, boards: s.fenceBoards }); fe.position.set(...f.at); fe.rotation.y = f.ry * Math.PI / 180; W.add(fe); }
    for (const [i, b] of (s.bushes || [[-2.2, 0, -6.4], [4.5, 0, -6.3], [7.2, 0, -4.5]]).entries()) { const bu = P.bush(10 + i, s.bushScale ?? 1.1, s.bushColor); bu.position.set(...b); W.add(bu); }
    const st = P.steppingStones(s.stones ?? 5, 3); st.position.set(...(s.stonesAt || [-2.5, 0, 0])); st.rotation.y = (s.stonesYaw ?? 30) * Math.PI / 180; W.add(st);
    // optional street in front of the house (REF_022 shot 19: sidewalk strip, then the road): runs along X from z
    if (s.street) {
      const st = s.street, ww = st.walkW ?? 1.6, rw = st.roadW ?? 6;
      const wk = M(rb(200, 0.15, ww, 0.03), mat(st.walkColor || "#d9b39c", "paint", { roughness: 0.8 })); wk.position.set(0, 0.075, st.z + ww / 2); W.add(wk);
      const road = M(new THREE.PlaneGeometry(200, rw), mat(st.roadColor || "#ffffff", "asphalt", { map: asphaltTex(), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, st.z + ww + rw / 2); W.add(road);
    }
    W.named = { house: h };
    if (s.doghouse !== false) {  // doghouse: false -> just the house and its yard
      const dh = P.doghouse(s.doghouse || {}); dh.position.set(...(s.dhAt || [0, 0, 0])); dh.rotation.y = (s.dhYaw ?? -25) * Math.PI / 180; W.add(dh);
      const lock = P.padlock({ scale: s.lockScale ?? 1.4, color: s.lockColor }); lock.name = "dh_lock"; lock.position.set(dh.userData.lockAt[0] - (dh.userData.door.position.x), dh.userData.lockAt[1], 0.06); dh.userData.door.add(lock);
      if (s.bowl !== false) { const bw = P.dogBowl(); bw.position.set(...(s.bowlAt || [-1.1, 0, 0.6])); W.add(bw); }
      Object.assign(W.named, { doghouse: dh, door: dh.userData.door, lock });
      const toW = (v) => new THREE.Vector3(...v).applyAxisAngle(new THREE.Vector3(0, 1, 0), dh.rotation.y).add(dh.position).toArray();
      W.anchors.dh_door = { p: toW([0.08, 0, dh.userData.front + 0.4]), ry: dh.rotation.y };
      W.anchors.center = { p: [0, 0, 0], ry: 0 };
    }
    W.bounds = { center: new THREE.Vector3(0, 1, -2), radius: 12 };
  },

  // Night playground (REF_022 shot 12): a slide in a timber-edged wood-chip bed, a lit street lamp, a bench and bin,
  // a tree, and a row of lit lane houses along a street that recedes behind. Slide lip = origin; slideYaw turns it.
  playground(W, s) {
    const night = W.night;
    const grass = M(new THREE.PlaneGeometry(200, 200), mat(s.grassColor || "#5f7a63", "paint", { map: grassTex(), roughness: 0.95 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.005; W.add(grass);
    const sl = P.slide(s.slide || {}); sl.rotation.y = (s.slideYaw ?? -24) * Math.PI / 180; sl.position.set(...(s.slideAt || [0, 0, 0])); W.add(sl); W.named = { slide: sl };
    const u = sl.userData, toW = (v) => new THREE.Vector3(...v).applyAxisAngle(new THREE.Vector3(0, 1, 0), sl.rotation.y).add(sl.position).toArray();
    // the bed is laid square to the slide (REF_022: its timber edge runs parallel to the chute); bedAt is slide-local
    const bed = P.mulchBed(...(s.bed || [5, 7])); bed.rotation.y = sl.rotation.y; bed.position.set(...toW(s.bedAt || [0.2, 0, -1.8])); W.add(bed);
    W.anchors.slide_lip = { p: toW(u.lip), ry: sl.rotation.y }; W.anchors.slide_top = { p: toW(u.top), ry: sl.rotation.y };
    W.lampObjs = [];
    for (const la of s.lamps || [[-0.8, 0, -7]]) { const l = P.streetLamp(true, s.lampLight ?? 4.5, s.lampReach ?? 12); l.position.set(...la); l.scale.setScalar(s.lampScale ?? 1); W.add(l); W.lampObjs.push(l); }
    // street behind: path, road, a row of gable houses facing it, lamps along it
    const sx = s.streetX ?? -3.3, walkMat = mat(s.walkColor || "#c9b6a6", "paint", { roughness: 0.85 });
    const path = M(rb(1.6, 0.06, 120, 0.02), walkMat); path.position.set(sx + (s.pathOff ?? 0.4), 0.03, (s.streetZ ?? -12) - 60); W.add(path);
    const road = M(new THREE.PlaneGeometry(s.roadW ?? 5, 120), mat("#ffffff", "asphalt", { map: asphaltTex(), roughness: 0.6 })); road.rotation.x = -Math.PI / 2; road.position.set(sx - (s.roadOff ?? 2.7), 0.01, (s.streetZ ?? -12) - 60); W.add(road);
    for (let k = 0, z = s.houseStart ?? -34; k < (s.houses ?? 9); k++) {
      const h = P.gableHouse({ seed: 300 + k, night, whiteBelt: true, barge: true, whiteFrames: true, ...(s.house || {}) }); const ud = h.userData;
      h.rotation.y = Math.PI / 2 - (s.houseTurn ?? 25) * Math.PI / 180; h.position.set(sx - (s.houseOff ?? 5.5) - ud.depth / 2, 0, z - ud.width / 2); W.add(h); z -= ud.width + (s.houseGap ?? 2.5);
      if (k % 2 === 0) { const l = P.streetLamp(true, 3, 9); l.position.set(sx + 1.2, 0, z + 1); W.add(l); W.lampObjs.push(l); }
    }
    const t = P.voxelTree(s.treeSeed ?? 41, s.treeScale ?? 1.0); t.position.set(...(s.treeAt || [-3.3, 0, -16])); W.add(t);
    const bn = P.bench(); bn.rotation.y = (s.benchYaw ?? 30) * Math.PI / 180; bn.position.set(...(s.benchAt || [-2.0, 0, -11])); W.add(bn);
    const bi = P.bin(); bi.position.set(...(s.binAt || [-1.3, 0, -11.3])); W.add(bi);
    W.anchors.center = { p: [0, 0, 0], ry: 0 };
    W.bounds = { center: new THREE.Vector3(0, 1, -2), radius: 12 };
  },

  studio(W, s) {
    const col = s.color || "#dfe6ee";
    const floor = M(new THREE.PlaneGeometry(80, 80), mat(col, "paint", { roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; W.add(floor);
    const curve = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 80, 32, 1, true, Math.PI / 2, Math.PI / 2), mat(col, "paint", { side: THREE.BackSide, roughness: 0.9 }));
    curve.rotation.z = Math.PI / 2; curve.position.set(0, 10, -12); curve.receiveShadow = true; W.add(curve);
    const back = M(new THREE.PlaneGeometry(80, 60), mat(col, "paint", { roughness: 0.9 })); back.position.set(0, 30, -22); W.add(back);
    for (let i = -6; i <= 6; i++) W.anchors[`mark${i}`] = { p: [i * 1.1, 0, 0], ry: 0 };
    W.anchors.center = { p: [0, 0, 0], ry: 0 };
    if (s.stage) {
      const st = P.stage(s.stageWidth ?? 6, 3.2, 0.6, s.curtain || "#a3202a"); st.position.set(0, 0, -1.2); W.add(st);
      W.anchors.stage = { p: [0, 0.6, -1.0], ry: 0 };
      for (let i = -3; i <= 3; i++) W.anchors[`stage${i}`] = { p: [i * 0.9, 0.6, -1.0], ry: 0 };
      W.anchors.audience = { p: [0, 0, 4.5], ry: Math.PI };   // front-row centre, facing the stage
      const spot = new THREE.SpotLight("#fff1d6", 60, 20, 0.32, 0.6, 1.4); spot.position.set(0, 7, 4); spot.target.position.set(0, 0.6, -1); spot.castShadow = true; W.add(spot); W.add(spot.target);
    }
    W.interior = true;
    W.bounds = { center: new THREE.Vector3(0, 1, 0), radius: 8 };
  },

  // A furnished living room with a window to a day/night sky; open on +Z for camera access.
  // Night kitchen (REF_022 shot 33): plank floor, grey-blue walls, a back wall of teal base units under a pale worktop,
  // wall cupboards, a fridge in the left corner, a moonlit window with yellow gingham curtains, ceiling downlights.
  // Camera convention: stand at +Z and look toward the back wall at z = backZ.
  kitchen(W, s) {
    const RW = s.width ?? 7, RD = s.depth ?? 11, RH = s.height ?? 3.0, cx = s.cx ?? -1, bz = s.backZ ?? -5, xl = cx - RW / 2, xr = cx + RW / 2;
    const floor = M(new THREE.PlaneGeometry(RW, RD), mat("#ffffff", "wood", { map: floorPlankTex(s.floor || "#b89068"), roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0, bz + RD / 2); W.add(floor);
    const wallMat = mat(s.wall || "#a4b2c6", "paint", { roughness: 0.9 });
    if (s.pane === false) {  // back wall with a real opening for the window, so the yard is visible through it
      const ox = s.winX ?? -1.0, ow = (s.winW ?? 1.3) - 0.02, oh = (s.winH ?? 1.15) - 0.02, oy = s.winY ?? 1.62, l = ox - ow / 2 - xl, r = xr - (ox + ow / 2);
      if (l > 0) W.add(at(M(rb(l, RH, 0.2), wallMat), xl + l / 2, RH / 2, bz - 0.1));
      if (r > 0) W.add(at(M(rb(r, RH, 0.2), wallMat), xr - r / 2, RH / 2, bz - 0.1));
      W.add(at(M(rb(ow, RH - oy - oh / 2, 0.2), wallMat), ox, (RH + oy + oh / 2) / 2, bz - 0.1)); W.add(at(M(rb(ow, oy - oh / 2, 0.2), wallMat), ox, (oy - oh / 2) / 2, bz - 0.1));
    } else W.add(at(M(rb(RW, RH, 0.2), wallMat), cx, RH / 2, bz - 0.1));
    for (const x of [xl - 0.1, xr + 0.1]) W.add(at(M(rb(0.2, RH, RD), wallMat), x, RH / 2, bz + RD / 2));
    const ceil = M(new THREE.PlaneGeometry(RW, RD), mat(s.ceiling || "#c4ccd8", "paint")); ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, RH, bz + RD / 2); W.add(ceil);
    W.add(at(M(rb(RW, 0.12, 0.04), mat("#dfe4ea", "paint")), cx, 0.06, bz + 0.02));
    // fridge in the back-left corner
    const fx = xl + 0.5, fr = new THREE.Group(), frM = mat(s.fridge || "#8ea4bc", "paint", { roughness: 0.4 }), hM = mat("#d8dee6", "metal", { roughness: 0.25, metalness: 0.7 });
    fr.add(at(M(rb(0.86, 1.9, 0.72, 0.05), frM), 0, 0.95, 0)); fr.add(at(M(rb(0.86, 0.012, 0.73, 0.004), mat("#5a6a7e", "paint")), 0, 1.28, 0));
    for (const y of [1.0, 1.55]) fr.add(at(M(rb(0.03, 0.3, 0.04, 0.012), hM), 0.33, y, 0.38));
    for (const [px, py, c] of [[-0.18, 1.5, "#e8c040"], [-0.12, 1.15, "#e8eef4"], [0.05, 1.62, "#e86a5a"]]) fr.add(at(M(rb(0.12, 0.12, 0.01, 0.003), mat(c, "paint")), px, py, 0.365));
    fr.position.set(fx, 0, bz + 0.38); if (s.fridge !== false) W.add(fr);
    // base units + worktop + wall cupboards along the back wall
    const c0 = xl + 1.0, c1 = s.counterEnd ?? xr - 0.2, cab = mat(s.cab || "#4f7f90", "paint", { roughness: 0.55 }), top = mat(s.worktop || "#d8dde2", "paint", { roughness: 0.35 }), seam = mat("#2e4a56", "paint");
    W.add(at(M(rb(c1 - c0, 0.86, 0.6, 0.02), cab), (c0 + c1) / 2, 0.43, bz + 0.3));
    W.add(at(M(rb(c1 - c0 + 0.04, 0.045, 0.64, 0.01), top), (c0 + c1) / 2, 0.88, bz + 0.32));
    for (let x = c0 + 0.5; x < c1 - 0.1; x += 0.5) W.add(at(M(rb(0.012, 0.76, 0.01, 0.003), seam), x, 0.43, bz + 0.605));
    for (let x = c0 + 0.25; x < c1; x += 0.5) W.add(at(M(rb(0.12, 0.018, 0.02, 0.006), hM), x, 0.78, bz + 0.62));
    const wx = s.winX ?? -1.0, ww = s.winW ?? 1.3, wh = s.winH ?? 1.15, wy = s.winY ?? 1.62;
    for (const [a, b] of [[c0, wx - ww / 2 - 0.35], [wx + ww / 2 + 0.35, c1]]) if (s.uppers !== false && b - a > 0.3) {
      W.add(at(M(rb(b - a, 0.72, 0.34, 0.02), cab), (a + b) / 2, 1.95, bz + 0.17));
      for (let x = a + 0.45; x < b - 0.1; x += 0.45) W.add(at(M(rb(0.012, 0.66, 0.01, 0.003), seam), x, 1.95, bz + 0.345));
    }
    // splashback tiles
    W.add(at(M(rb(c1 - c0, 0.55, 0.02, 0.004), mat("#ffffff", "paint", { map: tileTex(s.tile || "#e8ecf0"), roughness: 0.3 })), (c0 + c1) / 2, 1.18, bz + 0.01));
    // window: white frame, deep-blue night pane, a moon in it, four lights; yellow gingham curtains either side
    const win = new THREE.Group(), white = mat("#f2f4f6", "paint");
    if (s.pane === false) {  // open window: a frame of four bars (the night kitchen's frame is a solid box behind its pane)
      for (const sy of [-1, 1]) win.add(at(M(rb(ww + 0.16, 0.08, 0.1, 0.02), white), 0, sy * (wh / 2 + 0.04), 0));
      for (const sx of [-1, 1]) win.add(at(M(rb(0.08, wh + 0.16, 0.1, 0.02), white), sx * (ww / 2 + 0.04), 0, 0));
    } else win.add(M(rb(ww + 0.16, wh + 0.16, 0.1, 0.02), white));
    // s.pane === false: no backing pane, the world outside shows through (REF_022 shot 38 day kitchen: a voxel tree, the fence)
    if (s.pane !== false) { const pane = M(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ color: s.night || "#0e1a3a" })); pane.position.z = 0.051; win.add(pane); }
    if (s.pane !== false) { const moon = M(new THREE.CircleGeometry(0.075, 32), new THREE.MeshBasicMaterial({ color: "#fff6e0", toneMapped: false })); moon.position.set(ww * 0.22, wh * 0.08, 0.06); win.add(moon); }
    // muntins: s.panesX x s.panesY lights (default 2 x 2, the night kitchen's cross)
    const nx = s.panesX ?? 2, ny = s.panesY ?? 2;
    for (let i = 1; i < nx; i++) win.add(at(M(rb(0.05, wh, 0.07, 0.01), white), -ww / 2 + ww * i / nx, 0, 0.06));
    for (let j = 1; j < ny; j++) win.add(at(M(rb(ww, 0.05, 0.07, 0.01), white), 0, -wh / 2 + wh * j / ny + (ny === 2 ? 0.05 : 0), 0.06));
    win.position.set(wx, wy, bz + 0.03); W.add(win);
    const gm = mat("#ffffff", "fabric", { map: ginghamTex(s.curtain || "#e8d070"), roughness: 0.9, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) { const cu = M(new THREE.PlaneGeometry(0.42, wh + 0.4, 8, 1), gm, false, false); const p = cu.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 30) * 0.03); cu.geometry.computeVertexNormals(); cu.position.set(wx + sx * (ww / 2 + 0.12), wy + 0.05, bz + 0.16); W.add(cu); }
    // moonlight through the window, ceiling downlights
    const ml = new THREE.SpotLight(s.moonColor || "#b8c8f0", s.moonLight ?? 30, 14, 0.6, 0.8, 1.4); ml.position.set(wx, wy + 0.2, bz - 1.2); ml.target.position.set(wx + 1.5, 0, bz + 4); ml.castShadow = true; ml.shadow.mapSize.set(1024, 1024); W.add(ml, ml.target);
    for (const [x, z] of s.downlights || [[cx - 1.2, bz + 1.6], [cx + 1.2, bz + 1.6], [cx, bz + 4.5]]) {
      W.add(at(M(new THREE.CircleGeometry(0.07, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }), false, false), x, RH - 0.005, z));
      const pl = new THREE.PointLight(s.downColor || "#dfe6f4", s.downPower ?? 6, 7, 1.6); pl.position.set(x, RH - (s.downDrop ?? 0.15), z); W.add(pl);
    }
    W.interior = true; W.bounds = { center: new THREE.Vector3(cx, 1.4, bz + 4), radius: 7 };
  },
  // Bare night room (REF_022 shot 37 den): plank floor, three walls, ceiling; everything else comes in as extras.
  // Camera convention: stand at +Z and look toward the back wall at z = backZ. s.lamp adds one warm practical point light.
  den(W, s) {
    const RW = s.width ?? 6, RD = s.depth ?? 8, RH = s.height ?? 2.8, cx = s.cx ?? 0, bz = s.backZ ?? -3;
    const floor = M(new THREE.PlaneGeometry(RW, RD), mat("#ffffff", "wood", { map: floorPlankTex(s.floor || "#4a3a30"), roughness: 0.7 })); floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0, bz + RD / 2); W.add(floor);
    const wallMat = mat(s.wall || "#3e4660", "paint", { roughness: 0.95 });
    W.add(at(M(rb(RW, RH, 0.2), wallMat), cx, RH / 2, bz - 0.1));
    for (const x of [cx - RW / 2 - 0.1, cx + RW / 2 + 0.1]) W.add(at(M(rb(0.2, RH, RD), wallMat), x, RH / 2, bz + RD / 2));
    const ceil = M(new THREE.PlaneGeometry(RW, RD), mat(s.ceiling || "#2e3448", "paint")); ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, RH, bz + RD / 2); W.add(ceil);
    if (s.lamp) { const l = new THREE.PointLight(s.lamp.color || "#ffc890", s.lamp.intensity ?? 3, s.lamp.distance ?? 5, 1.6); l.position.set(...s.lamp.at); W.add(l); }
    roomLight(W, s, RH);
    W.interior = true; W.bounds = { center: new THREE.Vector3(cx, 1.2, bz + 3), radius: 6 };
    W.room = { x0: cx - RW / 2, x1: cx + RW / 2, z0: bz, z1: bz + RD, h: RH };  // cameras stay inside (autoframe, shot gate)
  },
  living_room(W, s) {
    const night = W.night;
    const RW = s.width ?? 9, RD = s.depth ?? 7, RH = 3.2;
    const floor = M(new THREE.PlaneGeometry(RW, RD), mat("#ffffff", "wood", { map: floorPlankTex(s.floor || "#c09065") })); floor.rotation.x = -Math.PI / 2; W.add(floor);
    const wallMat = mat("#ffffff", "paint", { map: wallpaperTex(s.wall || "#efe3cf", s.wallAccent || "#e2d2b8") });
    const back = M(rb(RW, RH, 0.2), wallMat); back.position.set(0, RH / 2, -RD / 2); W.add(back);
    for (const sx of [-1, 1]) { const w = M(rb(0.2, RH, RD), wallMat); w.position.set(sx * RW / 2, RH / 2, 0); W.add(w); }
    const ceiling = M(new THREE.PlaneGeometry(RW, RD), mat("#f7f4ee", "paint")); ceiling.rotation.x = Math.PI / 2; ceiling.position.y = RH; W.add(ceiling);
    // skirting
    W.add(at(M(rb(RW, 0.14, 0.05), mat("#fbfaf6", "paint")), 0, 0.07, -RD / 2 + 0.12));
    // window on back wall (cut look: frame + glowing sky panel)
    const win = new THREE.Group();
    win.add(M(rb(2.2, 1.6, 0.12), mat("#fbfaf6", "paint")));
    const pane = M(new THREE.PlaneGeometry(1.95, 1.35), new THREE.MeshBasicMaterial({ color: night ? "#1a2a55" : "#a8d4f7", toneMapped: true })); pane.position.z = 0.065; win.add(pane);
    win.add(at(M(rb(0.06, 1.35, 0.08), mat("#fbfaf6", "paint")), 0, 0, 0.08));
    win.position.set(-RW * 0.22, 1.75, -RD / 2 + 0.12); W.add(win);
    const sofa = P.sofa(s.sofa || "#6d8fbf"); sofa.position.set(RW * 0.12, 0, -RD / 2 + 1.0); W.add(sofa);
    const rug = P.rug(3.2, 2.2, s.rug || "#c8564b"); rug.position.set(RW * 0.12, 0, -RD / 2 + 2.6); W.add(rug);
    const tbl = P.table(1.2, 0.6, 0.42); tbl.position.set(RW * 0.12, 0, -RD / 2 + 2.4); W.add(tbl);
    const lamp = P.floorLamp(true); lamp.position.set(RW / 2 - 0.6, 0, -RD / 2 + 0.6); W.add(lamp);
    const pic = P.picture(); pic.position.set(RW * 0.12, 2.1, -RD / 2 + 0.13); W.add(pic);
    const pl = P.plant(); pl.position.set(-RW / 2 + 0.6, 0, -RD / 2 + 0.7); W.add(pl);
    const tvs = P.tv(); tvs.position.set(-RW / 2 + 0.5, 0, 0.2); tvs.rotation.y = Math.PI / 2; W.add(tvs);
    const ceil = new THREE.PointLight(night ? "#ffd29a" : "#fff4e2", night ? 10 : 4, 12, 1.6); ceil.position.set(0, RH - 0.3, -0.5); W.add(ceil);
    // fill light through window
    const rect = new THREE.SpotLight(night ? "#6f86c8" : "#fff2dc", night ? 4 : 28, 14, 0.7, 0.9, 1.2); rect.position.set(-RW * 0.22, 2.0, -RD / 2 - 1.5); rect.target.position.set(0, 0, 1); rect.castShadow = true; rect.shadow.mapSize.set(2048, 2048); W.add(rect); W.add(rect.target);
    W.anchors.sofa = { p: [RW * 0.12, 0, -RD / 2 + 1.0], ry: 0 };
    W.anchors.room_center = { p: [0, 0, -0.5], ry: 0 };
    W.anchors.window = { p: [-RW * 0.22, 0, -RD / 2 + 1.2], ry: 0 };
    W.anchors.room_front = { p: [0, 0, RD / 2 - 1.0], ry: Math.PI };
    W.interior = true;
    W.bounds = { center: new THREE.Vector3(0, 1.4, 0), radius: 7 };
  },
};

// ws (spec.world) may override the key per scene: sunDir (toward the light), sunIntensity, sunShadow, shadowCenter
// (the shadow box follows the action: REF_022 shot 10 backlights a kid 127 m down the lane with the moon behind him)
export function buildLights(scene, preset, world, { shadowMapSize = 4096, ws = {} } = {}) {
  const L = LIGHTING[preset] || LIGHTING.day;
  const sun = new THREE.DirectionalLight(L.sun.color, ws.sunIntensity ?? L.sun.intensity);
  const d = new THREE.Vector3(...(ws.sunDir || L.sun.dir)).normalize(), c0 = new THREE.Vector3(...(ws.shadowCenter || [0, 0, 0]));
  sun.position.copy(d.clone().multiplyScalar(60).add(c0)); sun.target.position.copy(c0);
  sun.castShadow = ws.sunShadow ?? L.sunShadow ?? true;  // night: REF_022 moonlight leaves no hard shadows (they blacked out whole facades)
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4; sun.shadow.blurSamples = 16;
  const cam = sun.shadow.camera; cam.near = 1; cam.far = 160; cam.left = cam.bottom = -22; cam.right = cam.top = 22;
  scene.add(sun); scene.add(sun.target);
  // ws.fills: extra shadowless directional fills, e.g. the warm lamp/door spill on facades when the key is a backlight
  for (const f of ws.fills || []) { const fl = new THREE.DirectionalLight(f.color || "#ffd2a0", f.intensity ?? 0.8); fl.position.set(...f.dir).normalize().multiplyScalar(60).add(c0); fl.target.position.copy(c0); scene.add(fl); scene.add(fl.target); }
  const Hm = ws.hemi || L.hemi;  // ws.hemi [sky, ground, intensity]: e.g. a neutral grey storm light instead of moonlit blue
  const hemi = new THREE.HemisphereLight(Hm?.[0] ?? L.sky[1], Hm?.[1] ?? "#6f8f5a", Hm?.[2] ?? (world?.interior ? 0.4 : 0.12));
  scene.add(hemi);
  return { sun, hemi, preset: L, dir: d };
}
