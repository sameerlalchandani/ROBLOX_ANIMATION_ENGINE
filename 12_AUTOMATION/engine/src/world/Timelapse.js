// Time-lapse lighting (REF_022 shots 25-29: one locked-off street view runs night -> dawn -> day -> sunset -> night).
// world.timelapse = { skyEl: [top, mid, horizon elevation deg], keys: [{t, sky:[zenith, mid, horizon], fog, hemi:[sky, ground, i], sun:{dir, color, intensity},
//   exposure (x grade), env, stars 0..1, moon 0..1, sun disc 0..1 (`disc`), lamps 0..1 (on above 0.5)}],
//   disc: {size (deg), color, glow} }
// Any field a key leaves out holds the previous key's value. The sky becomes a shader dome (gradient + sun disc)
// so it can change every frame; the painted equirect sky stays as the environment map.
import * as THREE from "three";

const VS = `varying vec3 vDir; void main() { vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const FS = `uniform vec3 cTop, cMid, cHor, sunDir, sunCol; uniform float disc, discSize, glow; uniform vec3 el; varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir); float e = degrees(asin(clamp(d.y, -1.0, 1.0)));
  // colour stops pinned to elevations (deg): what the frame shows at its top, middle and horizon
  vec3 c = e > el.x ? cTop : e > el.y ? mix(cMid, cTop, (e - el.y) / (el.x - el.y)) : e > el.z ? mix(cHor, cMid, (e - el.z) / (el.y - el.z)) : e > -5.0 ? cHor : mix(cHor, cHor * 0.55, clamp((-5.0 - e) / 40.0, 0.0, 1.0));
  float a = acos(clamp(dot(d, normalize(sunDir)), -1.0, 1.0)) * 57.2958;
  float core = 1.0 - smoothstep(discSize * 0.85, discSize, a);
  float halo = exp(-a / (discSize * 2.2)) * glow + exp(-a / (discSize * 9.0)) * glow * 0.35;
  c = mix(c, sunCol, clamp(core * disc, 0.0, 1.0)) + sunCol * halo * disc;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

const col = (h) => new THREE.Color(h);  // sRGB hex -> linear working colour

// The dome goes through the same grade as the set (ACES at the scene exposure, then brightness/contrast in sRGB),
// which crushes night skies and bleaches day skies. Key colours are what the FINAL frame should show, so solve
// backwards for the linear colour that lands on them (measured: REF_022 day sky came out 2 stops pale uncompensated).
const IM = [[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]];
const OM = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];
const mv = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
function aces(v, e) { const c = mv(IM, v.map((x) => (x * e) / 0.6)).map((x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081)); return mv(OM, c).map((x) => Math.min(1, Math.max(0, x))); }
const toLin = (s) => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4));
function ungrade(c, g) {  // c: THREE.Color holding the wanted final colour (linear); g {exposure, contrast, brightness}
  const want = [c.r, c.g, c.b].map((l) => { const s = l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; return toLin(Math.min(0.995, Math.max(0.002, (s - 0.5) * (1 - g.contrast) + 0.5 - g.brightness))); });
  let x = want.slice();
  for (let i = 0; i < 40; i++) { const y = aces(x, g.exposure); x = x.map((v, k) => Math.max(1e-5, v * Math.pow(want[k] / Math.max(1e-5, y[k]), 0.8))); }
  return c.setRGB(x[0], x[1], x[2]);
}

export class Timelapse {
  constructor(spec, scene, world, lights) {
    this.keys = [...spec.keys].sort((a, b) => a.t - b.t);
    // fill holes: every key carries every field
    let prev = {};
    this.keys = this.keys.map((k) => (prev = { ...prev, ...k, sun: { ...(prev.sun || {}), ...(k.sun || {}) } }));
    this.scene = scene; this.world = world; this.lights = lights;
    const D = spec.disc || {};
    this.uni = { cTop: { value: new THREE.Color() }, cMid: { value: new THREE.Color() }, cHor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunCol: { value: col(D.color || "#fff4dc") }, disc: { value: 0 }, discSize: { value: D.size ?? 2.2 }, glow: { value: D.glow ?? 0.5 }, el: { value: new THREE.Vector3(...(spec.skyEl || [36, 18, 1.8])) } };  // skyEl: elevations of the three sky colours
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(950, 48, 24), new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome);
    scene.background = null;
    if (world.stars) { world.stars.material.transparent = true; }
    world.tlExposure = 1;
  }
  apply(t, camera, grade) {
    const ks = this.keys; let i = 0; while (i < ks.length - 1 && ks[i + 1].t <= t) i++;
    const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
    const u = b === a || t <= a.t ? 0 : Math.min(1, (t - a.t) / (b.t - a.t)), e = u * u * (3 - 2 * u);
    const C = (x, y) => col(x).lerp(col(y ?? x), e), N = (x, y, d) => (x ?? d) + ((y ?? x ?? d) - (x ?? d)) * e;
    const g = grade && { ...grade, exposure: grade.exposure * N(a.exposure, b.exposure, 1) }, U = (c) => (g ? ungrade(c, g) : c);
    if (a.sky) { this.uni.cTop.value.copy(U(C(a.sky[0], b.sky?.[0]))); this.uni.cMid.value.copy(U(C(a.sky[1], b.sky?.[1]))); this.uni.cHor.value.copy(U(C(a.sky[2], b.sky?.[2]))); }
    this.dome.position.copy(camera.position);
    if (a.fog && this.scene.fog) this.scene.fog.color.copy(C(a.fog, b.fog));
    if (a.hemi) { const h = this.lights.hemi; h.color.copy(C(a.hemi[0], b.hemi?.[0])); h.groundColor.copy(C(a.hemi[1], b.hemi?.[1])); h.intensity = N(a.hemi[2], b.hemi?.[2], 0.5); }
    const s = this.lights.sun;
    if (a.sun.dir) { const d = new THREE.Vector3(...a.sun.dir).normalize().lerp(new THREE.Vector3(...(b.sun.dir || a.sun.dir)).normalize(), e).normalize(); this.lights.dir.copy(d); this.uni.sunDir.value.copy(d); }
    if (a.sun.color) s.color.copy(C(a.sun.color, b.sun.color));
    if (a.sun.intensity != null) s.intensity = N(a.sun.intensity, b.sun.intensity, 1);
    if (a.discDir) this.uni.sunDir.value.copy(new THREE.Vector3(...a.discDir).normalize().lerp(new THREE.Vector3(...(b.discDir || a.discDir)).normalize(), e).normalize());  // the painted sun may sit apart from the key light (a storybook cheat)
    this.uni.disc.value = N(a.disc, b.disc, 0);
    if (a.discColor) this.uni.sunCol.value.copy(C(a.discColor, b.discColor));
    this.world.tlExposure = N(a.exposure, b.exposure, 1);
    if (a.env != null) this.scene.environmentIntensity = N(a.env, b.env, 1);
    const w = this.world;
    if (w.stars) { const k = N(a.stars, b.stars, 1); w.stars.material.opacity = k; w.stars.visible = k > 0.01; }
    if (w.moons || w.moon) { const k = N(a.moon, b.moon, 1); for (const m of w.moons || [w.moon]) { m.visible = k > 0.01; m.traverse((o) => { if (o.material) { o.material.transparent = true; o.userData.op0 ??= o.material.opacity; o.material.opacity = (o === m.children[0] ? o.material.opacity : o.userData.op0) * k; } }); } }
    if (a.lamps != null && w.lampObjs) { const on = N(a.lamps, b.lamps, 1) > 0.5; if (on !== w._lampState) { w._lampState = on; for (const l of w.lampObjs) l.userData.switch(on); } }
  }
}
