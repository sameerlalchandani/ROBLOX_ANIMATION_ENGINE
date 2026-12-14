// Engine entry: builds a scene from a resolved scene spec and renders any frame on demand (random access).
// Two render paths share the same scene: "raster" (WebGL + AO/bloom/DOF/AgX post stack) and "pt" (GPU path tracer).
import * as THREE from "three";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, DepthOfFieldEffect, SMAAEffect, VignetteEffect, HueSaturationEffect, BrightnessContrastEffect, SMAAPreset, Effect } from "postprocessing";
// Grade extras: `tint` multiplies the graded colour (white balance), `haze` fades the frame edges to `hazeColor`
// (REF_022 shot 33: the kitchen flashback sits in a pale blue-white edge haze, the opposite of a dark vignette)
// HueSaturation (saturation > 0) pushes a ~0 channel negative on saturated colours (blue rug: red = 0 -> -0.01); the sRGB encode
// in front of Brightness/Contrast does pow(negative) -> NaN, which the haze cannot lift (cyan rugs/panes) and bloom smears into blobs
// (REF_022 shot 33). Clamp between saturation and brightness/contrast.
class ClampEffect extends Effect { constructor() { super("ClampEffect", `void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = vec4(clamp(inputColor.rgb, 0.0, 1.0), inputColor.a); }`); } }
class TintHazeEffect extends Effect {
  constructor() {
    super("TintHazeEffect", `uniform vec3 tint; uniform float haze; uniform vec3 hazeColor; uniform vec2 hazeCenter; uniform vec2 hazeRange;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec2 d = (uv - hazeCenter) * vec2(1.25, 1.0); float v = smoothstep(hazeRange.x, hazeRange.y, length(d));
        outputColor = vec4(mix(max(inputColor.rgb, 0.0) * tint, hazeColor, v * haze), inputColor.a); }`,
      { uniforms: new Map([["tint", new THREE.Uniform(new THREE.Vector3(1, 1, 1))], ["haze", new THREE.Uniform(0)], ["hazeColor", new THREE.Uniform(new THREE.Vector3(0.9, 0.92, 0.96))], ["hazeCenter", new THREE.Uniform(new THREE.Vector2(0.5, 0.5))], ["hazeRange", new THREE.Uniform(new THREE.Vector2(0.36, 0.78))]]) });
  }
  set(tint, haze, hazeColor, hazeCenter, hazeRange) { this.uniforms.get("hazeCenter").value.set(...(hazeCenter || [0.5, 0.5])); this.uniforms.get("hazeRange").value.set(...(hazeRange || [0.36, 0.78])); this.uniforms.get("tint").value.set(...(tint || [1, 1, 1])); this.uniforms.get("haze").value = haze ?? 0; if (hazeColor) { const c = new THREE.Color(hazeColor); this.uniforms.get("hazeColor").value.set(c.r, c.g, c.b); } }
}
// Per-shot grade curves (shotlab fit): per-channel curves in display (sRGB) space, from knots [[x, y], ...] in 0..1.
// Fitted by matching our frame's channel quantiles to the target's; identity when a shot has no `curves`.
class CurvesEffect extends Effect {
  constructor() {
    const data = new Uint8Array(256 * 4); for (let i = 0; i < 256; i++) data.set([i, i, i, 255], i * 4);
    const tex = new THREE.DataTexture(data, 256, 1, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    super("CurvesEffect", `uniform sampler2D curveTex; uniform float curveOn;
      vec3 toS(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      vec3 toL(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
      float cv(float x, int ch) { vec4 t = texture2D(curveTex, vec2(x * 255.0 / 256.0 + 0.5 / 256.0, 0.5)); return ch == 0 ? t.r : ch == 1 ? t.g : t.b; }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        if (curveOn < 0.5) { outputColor = inputColor; return; }
        vec3 s = toS(inputColor.rgb); outputColor = vec4(toL(vec3(cv(s.r, 0), cv(s.g, 1), cv(s.b, 2))), inputColor.a); }`,
      { uniforms: new Map([["curveTex", new THREE.Uniform(tex)], ["curveOn", new THREE.Uniform(0)]]) });
    this.tex = tex; this.key = null;
  }
  set(curves) {
    const key = curves ? JSON.stringify(curves) : null; if (key === this.key) return; this.key = key;
    this.uniforms.get("curveOn").value = curves ? 1 : 0; if (!curves) return;
    const d = this.tex.image.data;
    ["r", "g", "b"].forEach((ch, c) => { const k = curves[ch]; if (!k) throw new Error(`curves.${ch} missing`);
      for (let i = 0; i < 256; i++) { const x = i / 255; let j = 0; while (j < k.length - 2 && x > k[j + 1][0]) j++;
        const [x0, y0] = k[j], [x1, y1] = k[j + 1], u = Math.min(1, Math.max(0, (x - x0) / Math.max(1e-6, x1 - x0)));
        d[i * 4 + c] = Math.round(255 * Math.min(1, Math.max(0, y0 + (y1 - y0) * u))); } });
    this.tex.needsUpdate = true;
  }
}
import { N8AOPostPass } from "n8ao";
import { Character } from "./characters/CharacterGenerator.js";
import { World, buildLights, skyTexture, LIGHTING } from "./world/WorldBuilder.js";
import { Timelapse } from "./world/Timelapse.js";
import { AnimationDirector } from "./animation/AnimationDirector.js";
import { CameraDirector } from "./camera/CameraDirector.js";
import { Captions } from "./overlay/Captions.js";
import { crowdConfigs, crowdPlacement } from "./characters/Crowd.js";
import { rng } from "./core/util.js";

export class Engine {
  async init(spec, opts) {
    this.spec = spec; this.opts = opts;
    const W = opts.width, H = opts.height;
    this.W = W; this.H = H; this.fps = opts.fps;
    const renderer = new THREE.WebGLRenderer({ antialias: opts.mode === "pt", preserveDrawingBuffer: true, powerPreference: "high-performance", stencil: false, depth: true });
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    document.body.appendChild(renderer.domElement);
    this.renderer = renderer;
    const L = this.buildScene(spec, opts);

    // composite canvas: 3D frame + captions/overlays
    this.out = document.createElement("canvas"); this.out.width = W; this.out.height = H;
    this.g = this.out.getContext("2d");

    if (opts.mode === "pt") await this.initPT(); else this.initRaster(L);
    await document.fonts.ready;
    return { totalFrames: this.totalFrames, gpu: this.gpuName(), mode: opts.mode, characters: this.characters.length, meshes: countMeshes(this.scene), triangles: countTris(this.scene) };
  }

  // Scene graph only (no GPU): world, lights, cast, held props, animation + camera directors. Shared by init (render) and
  // render/qa.mjs (physical QA in plain Node). Returns the lighting preset.
  buildScene(spec, opts) {
    this.spec = spec; this.opts = opts; this.W = opts.width; this.H = opts.height; this.fps = opts.fps;
    const W = this.W, H = this.H;
    const scene = new THREE.Scene(); this.scene = scene;
    const lightingName = spec.world?.lighting || "day";
    const L = LIGHTING[lightingName];
    const sky = skyTexture(lightingName);
    scene.background = spec.world?.sky ? skyTexture(lightingName, spec.world.sky) : sky; scene.environment = sky;  // world.sky repaints the backdrop only, lighting stays calibrated
    scene.environmentIntensity = spec.grade?.env ?? L.env;
    scene.backgroundIntensity = 1;
    const fog = spec.world?.fog ?? L.fog;
    if (fog && opts.mode !== "pt") scene.fog = new THREE.Fog(fog[0], fog[1], fog[2]);

    this.world = new World(spec.world || {});

    if (this.world.stars) this.world.stars.material.size *= W / 1080;  // star size is in pixels: keep it resolution-independent
    scene.add(this.world.group);
    this.lights = buildLights(scene, lightingName, this.world, { shadowMapSize: opts.width >= 1000 ? 4096 : 2048, ws: spec.world || {} });
    if (spec.world?.timelapse) this.timelapse = new Timelapse(spec.world.timelapse, scene, this.world, this.lights);  // keyed sky/sun/fog across a locked-off time-lapse
    // world.shadowSpot: a narrow moon-coloured spot that casts the hero's shadow where the night sun casts none
    // (REF_022 shot 10: a low moon behind the kid throws a long shadow strip down the road toward the camera)
    // world.spots: extra spot lights {from, to, color, intensity, angle, penumbra, shadow, when:[t0,t1]} (a key on the
    // hero for one set-up of a shot; `when` switches it on only inside that window, scene seconds)
    this.spots = [];
    const ss = spec.world?.shadowSpot;
    for (const sd of [...(ss ? [{ shadow: true, color: "#9fb4ff", intensity: 2.5, angle: 0.12, penumbra: 0.8, ...ss }] : []), ...(spec.world?.spots || [])]) {
      if (!sd.from || !sd.to) throw new Error("world spot needs from and to");
      const sp = new THREE.SpotLight(sd.color || "#ffe2c4", sd.intensity ?? 1, 0, sd.angle ?? 0.3, sd.penumbra ?? 0.8, 0);
      sp.position.set(...sd.from); sp.target.position.set(...sd.to);
      if (sd.shadow) { sp.castShadow = true; sp.shadow.mapSize.set(2048, 2048); sp.shadow.bias = -0.0004; sp.shadow.normalBias = 0.03; sp.shadow.radius = 3; }
      scene.add(sp); scene.add(sp.target); this.spots.push({ sp, I: sp.intensity, when: sd.when });
    }
    // face key (12 Dec): shot.faceKey true | number | {char, intensity, color, side}. A soft, shadowless spot from beside the
    // lens onto the subject's face, live only during that shot. shotcheck --look asks for it when faces fall below luma 70.
    this.faceKey = new THREE.SpotLight("#ffd9b0", 0, 0, 0.32, 1.0, 0); scene.add(this.faceKey); scene.add(this.faceKey.target);
    // rim (12 Dec): shot.rim true | number | {char, intensity, color}: a cool backlight behind the subject, opposite the lens, so
    // dark hair and shoulders separate from a night or storm background (REF_022 nights always carry a rim)
    this.rimKey = new THREE.SpotLight("#9fb8ff", 0, 0, 0.4, 0.9, 0); scene.add(this.rimKey); scene.add(this.rimKey.target);

    this.expandCrowds(spec);
    this.characters = (spec.characters || []).map((cfg) => { const c = new Character(cfg); scene.add(c.root); return c; });
    this.world.attachHolds(this.characters);  // extras with `hold` ride a character bone from here on
    for (const o of scene.children) o.traverse?.((m) => { if (m.isMesh && m.material?.map?.isCanvasTexture) m.material.map.needsUpdate = true; });

    const camera = new THREE.PerspectiveCamera(35, W / H, 0.05, 2000)  /* far > moon distance (800) */;
    this.camera = camera;
    this.anim = new AnimationDirector(spec, this.characters, this.world);
    this.cams = new CameraDirector(spec, this.characters, this.world, camera);
    this.cams.rootAt = (c, t) => this.anim.root(c, t);  // settled character placement, for per-shot camera frames + occlusion
    this.captions = new Captions(spec, W, H);
    this.totalFrames = Math.round((spec.duration || this.cams.shots.at(-1).end) * this.fps);
    return L;
  }

  // Crowds: seeded background characters with staggered actions so a group never moves in lockstep.
  expandCrowds(spec) {
    spec.performance = spec.performance || {}; spec.characters = spec.characters || [];
    for (const cr of spec.crowds || []) {
      const cfgs = crowdConfigs(cr.count, cr.seed ?? 1, cr);
      const base = cr.anchor ? this.world.anchor(cr.anchor, cr.offset || [0, 0, 0]).position.toArray() : (cr.at || [0, 0, 0]);
      const pts = cr.points || crowdPlacement(cr.count, cr.layout || "cluster", base, cr.seed ?? 1, cr.spacing ?? 1.2);  // points: exact spots (story extras, 14 Dec)
      const r = rng((cr.seed ?? 1) * 7 + 3);
      cfgs.forEach((cfg, i) => {
        if (spec.characters.some((c) => c.id === cfg.id)) return;  // already expanded (autoframe saves the built spec back): never twice (14 Dec)
        spec.characters.push(cfg);
        const jitter = () => r.range(0, cr.stagger ?? 0.3);
        spec.performance[cfg.id] = {
          path: [{ t: 0, at: pts[i], ...(cr.faceTarget ? { faceTarget: cr.faceTarget } : { facing: cr.facings ? cr.facings[i] : (cr.facing ?? 0) + r.range(-12, 12) }) }],
          face: (cr.face || [{ t: 0, expr: cr.expr || "neutral" }]).map((k) => ({ ...k, t: k.t + (k.t > 0 ? jitter() : 0) })),
          actions: (cr.actions || []).filter(() => r() < (cr.actionShare ?? 0.85)).map((a) => { const d = jitter(); return { ...a, start: a.start + d, end: a.end + d, params: { ...(a.params || {}), seed: r() * 10, side: r() < 0.5 ? "L" : "R" } }; }),
          gaze: cr.gaze ? [{ t: 0, target: cr.gaze }] : [],
          noAutoListen: !cr.listen,
        };
      });
    }
  }

  gpuName() {
    if (this.opts.mode === "pt") return "webgpu";
    const gl = this.renderer.getContext(); const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
  }

  initRaster(L) {
    const r = this.renderer;
    r.toneMapping = THREE.NoToneMapping;
    const composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    composer.addPass(new RenderPass(this.scene, this.camera));
    const ao = new N8AOPostPass(this.scene, this.camera, this.W, this.H);
    ao.configuration.aoRadius = 1.2; ao.configuration.distanceFalloff = 0.6; ao.configuration.intensity = 2.2; ao.configuration.halfRes = false; ao.configuration.screenSpaceRadius = false; ao.configuration.aoSamples = 16; ao.configuration.denoiseSamples = 8; ao.configuration.denoiseRadius = 8;
    ao.configuration.gammaCorrection = false;
    composer.addPass(ao); this.ao = ao;
    this.dof = new DepthOfFieldEffect(this.camera, { focusDistance: 0.02, focalLength: 0.03, bokehScale: 3.0, height: 960 });
    this.dof.target = new THREE.Vector3();
    const grade = this.spec.grade || {};
    const bloom = new BloomEffect({ intensity: grade.bloom ?? (this.world.night ? 0.75 : 0.45), luminanceThreshold: grade.bloomThreshold ?? (this.world.night ? 0.72 : 0.85), luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.7 });
    const tm = new ToneMappingEffect({ mode: ToneMappingMode[grade.tonemap || "ACES_FILMIC"] });
    const sat = new HueSaturationEffect({ saturation: grade.saturation ?? (this.world.night ? 0.02 : 0.28) })  /* REF_022: moonlit night reads navy, not royal blue */;
    const bc = new BrightnessContrastEffect({ brightness: grade.brightness ?? 0.02, contrast: grade.contrast ?? 0.12 });
    const vig = new VignetteEffect({ offset: 0.32, darkness: grade.vignette ?? 0.32 });
    const th = new TintHazeEffect(); th.set(grade.tint, grade.haze, grade.hazeColor); const curves = new CurvesEffect();
    const smaa = new SMAAEffect({ preset: SMAAPreset.HIGH });
    composer.addPass(new EffectPass(this.camera, this.dof));
    composer.addPass(new EffectPass(this.camera, bloom, tm, sat, new ClampEffect(), bc, vig, th, curves));
    composer.addPass(new EffectPass(this.camera, smaa));
    r.toneMappingExposure = grade.exposure ?? L.exposure;
    // per-shot grade: a shot may carry grade {exposure, saturation, contrast, vignette} over the scene grade
    // (REF_022 shots 15/17: the doghouse close-ups are graded deeper and more saturated than the wide yard)
    this.fx = { sat, bc, vig, th, curves, base: { exposure: r.toneMappingExposure, saturation: sat.saturation, contrast: bc.contrast, vignette: vig.darkness, tint: grade.tint, haze: grade.haze, hazeColor: grade.hazeColor, curves: grade.curves || null } };
    this.composer = composer;
  }

  async initPT() {
    // WebGPU path tracer (three-gpu-pathtracer >= 0.0.30). Rigid character parts only need transform updates per frame.
    const { WebGPURenderer, ACESFilmicToneMapping } = await import("three/webgpu");
    const { WebGPUPathTracer } = await import("three-gpu-pathtracer/webgpu");
    const { PhysicalCamera } = await import("three-gpu-pathtracer");
    this.renderer.domElement.remove();
    const r = new WebGPURenderer({ antialias: false });
    await r.init();
    r.setPixelRatio(1); r.setSize(this.W, this.H, false);
    r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = this.spec.grade?.exposure ?? 0.95;
    document.body.appendChild(r.domElement);
    this.renderer = r;
    const pc = new PhysicalCamera(35, this.W / this.H, 0.05, 600);
    this.camera = pc; this.cams.camera = pc;
    globalThis.VERBOSE_PT = true;
    const pt = new WebGPUPathTracer(r);
    Object.assign(pt, { renderDelay: 0, fadeDuration: 0, minSamples: 0, dynamicLowRes: false, interpolateDisplay: false, adaptiveFrameBudget: false, renderToCanvas: true, maxBounces: 6 });
    this.pt = pt; this.ptReady = false;
  }

  gpuNamePT() { return "webgpu"; }

  frameTime(i) { return i / this.fps; }

  placeShadowCamera(focus) {
    const sun = this.lights.sun; const d = this.lights.dir;  // the scene key (world.sunDir override or preset), never re-read from the preset
    const dist = this.camera.position.distanceTo(focus);
    const ext = THREE.MathUtils.clamp(dist * 0.9, 7, 45);
    sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(d, 70);
    const c = sun.shadow.camera; c.left = c.bottom = -ext; c.right = c.top = ext; c.updateProjectionMatrix();
  }

  // evaluate pose -> camera -> world at time t (characters must be posed before the camera resolves relative targets)
  stepTo(t) {
    for (const s of this.spots) if (s.when) s.sp.intensity = t >= s.when[0] && t < s.when[1] ? s.I : 0;
    this.anim.evaluate(t, this.camera);
    const hs = this.handStyles(this.cams.shotAt(t)); for (const c of this.characters) c.setHands?.(hs[c.id]);
    const cam = this.cams.evaluate(t);
    this.aimFaceKey(this.cams.shotAt(t));
    this.world.update?.(t, this.camera, this.cams.shotAt(t));
    this.timelapse?.apply(t, this.camera, this.fx && { exposure: this.fx.base.exposure, contrast: this.fx.base.contrast, brightness: this.fx.bc.brightness ?? 0.02 });
    if (this.world.signs) for (const s of this.world.signs) s.lookAt(this.camera.position.x, s.position.y, this.camera.position.z);
    const look = new THREE.Vector3(); this.camera.getWorldDirection(look);
    const focusPoint = this.camera.position.clone().addScaledVector(look, cam.focusDist);
    this.placeShadowCamera(focusPoint);
    return { cam, focusPoint };
  }

  aimFaceKey(shot) {
    this.aimRim(shot);
    const fk = shot?.faceKey; if (!fk) { this.faceKey.intensity = 0; return; }
    const o = typeof fk === "object" ? fk : { intensity: typeof fk === "number" ? fk : 6 };
    const refs = JSON.stringify([shot.from, shot.to, shot.lookAt, shot.lookAtTo]);
    const c = this.characters.find((x) => x.id === o.char) || this.characters.find((x) => refs.includes(`${x.id}.`)) || this.characters[0];
    if (!c) return;
    this.camera.updateMatrixWorld(); c.joints.head.updateWorldMatrix(true, false);
    const head = new THREE.Vector3(0, c.dims.hh / 2, 0).applyMatrix4(c.joints.head.matrixWorld), cp = this.camera.position;
    const right = new THREE.Vector3(1, 0, 0).transformDirection(this.camera.matrixWorld), d = head.distanceTo(cp);
    const pos = head.clone().lerp(cp, Math.min(0.7, 1.6 / Math.max(d, 0.01))).addScaledVector(right, (o.side ?? 1) * 0.5).add(new THREE.Vector3(0, 0.45, 0));
    this.faceKey.position.copy(pos); this.faceKey.target.position.copy(head); this.faceKey.target.updateMatrixWorld();
    this.faceKey.distance = pos.distanceTo(head) + 0.9;
    this.faceKey.color.set(o.color || "#ffd9b0"); this.faceKey.intensity = o.intensity ?? 6;
  }

  aimRim(shot) {
    const rk = shot?.rim; if (!rk) { this.rimKey.intensity = 0; return; }
    const o = typeof rk === "object" ? rk : { intensity: typeof rk === "number" ? rk : 10 };
    const refs = JSON.stringify([shot.from, shot.to, shot.lookAt, shot.lookAtTo]);
    const c = this.characters.find((x) => x.id === o.char) || this.characters.find((x) => refs.includes(`${x.id}.`)) || this.characters[0];
    if (!c) return;
    c.joints.head.updateWorldMatrix(true, false);
    const head = new THREE.Vector3(0, c.dims.hh / 2, 0).applyMatrix4(c.joints.head.matrixWorld), cp = this.camera.position;
    const away = head.clone().sub(cp).setY(0).normalize();
    const side = new THREE.Vector3(-away.z, 0, away.x).multiplyScalar(o.side ?? 0.6);
    this.rimKey.position.copy(head).addScaledVector(away, 1.8).add(side).add(new THREE.Vector3(0, 1.1, 0));
    this.rimKey.target.position.copy(head).add(new THREE.Vector3(0, -0.35, 0)); this.rimKey.target.updateMatrixWorld();
    this.rimKey.distance = this.rimKey.position.distanceTo(head) + 0.7; this.rimKey.angle = 0.3;  // range-limited: lights the figure, never pools on the ground past it
    this.rimKey.color.set(o.color || "#9fb8ff"); this.rimKey.intensity = o.intensity ?? 10;
  }

  // Hand style per shot and character: shot.hands "claw"|"block" or {ID: style}, else the cast's hands, else claw.
  handStyles(shot) {
    if (shot._hands) return shot._hands;
    const out = {};
    for (const c of this.characters) {
      const ex = typeof shot.hands === "string" ? shot.hands : shot.hands?.[c.id];
      if (ex) { out[c.id] = ex; continue; }
      if (c.cfg.hands === "claw" || c.cfg.hands === "block") { out[c.id] = c.cfg.hands; continue; }
      out[c.id] = "claw";  // sculpted claw hands in every shot (12 Dec: blocks read as boxes stuck on, even in wides)
    }
    return (shot._hands = out);
  }

  // shot.charFill k (0-0.6): lifts every character's own colour as emissive, a soft key on the cast only (three.js lights
  // cannot be linked to objects). For backlit night close-ups where the set must stay dark but faces read lit (REF_022).
  setCharFill(k) {
    k = k || 0; if (k === this._charFill) return; this._charFill = k;
    if (k < 0 || k > 0.6) throw new Error(`charFill ${k} out of range 0-0.6`);
    for (const c of this.characters || []) c.root.traverse((m) => {
      const ms = m.isMesh ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mt of ms) {
        if (!mt?.emissive || !mt.color) continue;
        mt.userData.baseEmissive ||= mt.emissive.clone(); mt.userData.baseEI ??= mt.emissiveIntensity;
        if (k === 0) { mt.emissive.copy(mt.userData.baseEmissive); mt.emissiveIntensity = mt.userData.baseEI; }
        else { mt.emissive.copy(mt.color).multiplyScalar(k).add(mt.userData.baseEmissive); mt.emissiveIntensity = 1; }
        if (mt.emissiveMap === null && mt.map) mt.emissiveMap = mt.map;  // textured skin/cloth: lift the texture, not a flat tint
        mt.needsUpdate = true;
      }
    });
  }
  renderRaster(cam, focusPoint) {
    this.setCharFill(cam.shot.charFill);
    this.dof.target.copy(focusPoint);
    // AO radius follows the framing: a close-up keeps contact shadows only (a 1.2 m radius blotched faces under the hair)
    if (this.ao) { const f = this.camera.position.distanceTo(focusPoint); this.ao.configuration.aoRadius = THREE.MathUtils.clamp(f * 0.18, 0.12, 1.2); this.ao.configuration.intensity = f < 2.5 ? 1.4 : 2.2; }
    if (this.fx) { const G = { ...this.fx.base, ...(cam.shot.grade || {}) }; this.renderer.toneMappingExposure = G.exposure * (this.world.flash ?? 1) * (this.world.tlExposure ?? 1); this.fx.sat.saturation = G.saturation; this.fx.bc.contrast = G.contrast; this.fx.vig.darkness = G.vignette; this.fx.th.set(G.tint, G.haze, G.hazeColor, G.hazeCenter, G.hazeRange); this.fx.curves.set(cam.shot.curves || this.fx.base.curves || null); }
    const dofOn = cam.dof && cam.shot.dof?.enabled !== false;
    this.dof.bokehScale = dofOn ? (cam.shot.dof?.bokeh ?? (this.camera.fov < 30 ? 4.5 : 2.2)) : 0;
    this.dof.cocMaterial.focusRange = cam.shot.dof?.range ?? Math.max(0.02, cam.focusDist * 0.004);
    this.composer.render(1 / this.fps);
  }

  async renderFrame(i) {
    const t = this.frameTime(i);
    const g = this.g;
    let { cam, focusPoint } = this.stepTo(t);
    if (this.opts.mode === "pt") { await this.renderPT(cam); g.clearRect(0, 0, this.W, this.H); g.drawImage(this.renderer.domElement, 0, 0); this.captions.draw(g, t); return this.out.toDataURL("image/png").split(",")[1]; }
    // motion blur: shot.motionBlur = sub-frame count; shutter = fraction of the frame interval (default 0.5 = 180 deg).
    // Sub-frames are averaged with a running-mean alpha, exact for N samples.
    const N = Math.max(1, Math.round(cam.shot.motionBlur || 1)), shutter = cam.shot.shutter ?? 0.5;
    g.clearRect(0, 0, this.W, this.H);
    for (let k = 0; k < N; k++) {
      if (N > 1) ({ cam, focusPoint } = this.stepTo(t + ((k + 0.5) / N - 0.5) * shutter / this.fps));
      this.renderRaster(cam, focusPoint);
      g.globalAlpha = 1 / (k + 1); g.drawImage(this.renderer.domElement, 0, 0);
    }
    g.globalAlpha = 1;
    if (N > 1) this.stepTo(t);  // leave the scene at the frame's own time
    this.captions.draw(g, t);
    return this.out.toDataURL("image/png").split(",")[1];
  }

  async renderPT(cam) {
    const pc = this.camera, pt = this.pt;
    pc.fStop = cam.dof ? Math.max(1.4, cam.fstop) : 22; pc.focusDistance = cam.focusDist; pc.apertureBlades = 6;
    pc.updateProjectionMatrix();
    this.scene.updateMatrixWorld(true);
    if (!this.ptReady) { await pt.setScene(this.scene, pc); this.ptReady = true; }
    else { pt.updateTransforms(); pt.updateMaterials(); pt.updateCamera(); }
    pt.reset();
    const target = this.opts.samples || 48;
    // the tracer compiles kernels and builds BVHs asynchronously: keep issuing samples until the count is reached
    const t0 = performance.now();
    let counts = { min: 0 };
    while (counts.min < target && performance.now() - t0 < 180000) {
      for (let k = 0; k < 4; k++) pt.renderSample();
      await new Promise((r) => setTimeout(r, 0));
      counts = (await pt.getSampleCountsAsync()) || { min: 0 };
    }
    this.lastSamples = counts;
    if (globalThis.VERBOSE_PT) console.log("pt samples", JSON.stringify(counts), "compiling", pt.compiling);
    // re-present the accumulated image so the canvas is readable in this same task
    pt.renderSample();
  }
}

function countMeshes(s) { let n = 0; s.traverse((o) => { if (o.isMesh) n++; }); return n; }
function countTris(s) { let n = 0; s.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry; const c = g.index ? g.index.count / 3 : g.attributes.position.count / 3; n += o.isInstancedMesh ? c * o.count : c; } }); return Math.round(n); }
