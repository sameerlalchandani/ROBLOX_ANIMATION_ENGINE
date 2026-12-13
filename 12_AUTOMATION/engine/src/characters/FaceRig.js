// Procedural face: a parametric face drawn to a canvas each frame and mapped onto the head front.
// Parameters (all 0..1 or -1..1) blend between expression presets; visemes drive the mouth.
import * as THREE from "three";
import { clamp, lerp, rng } from "../core/util.js";

// Expression presets: deltas from neutral. brow*: raise (+) / lower (-); browTilt: + = worried (inner up), - = angry (inner down).
export const EXPRESSIONS = {
  neutral: {},
  happy: { smile: 0.75, lidLower: 0.25, browRaise: 0.15, cheek: 0.5 },
  smile: { smile: 0.6, browRaise: 0.1 },  // open-eyed gentle smile (classic decal smile)
  joy: { smile: 1.0, open: 0.45, lidLower: 0.45, browRaise: 0.3, cheek: 0.8, teeth: 1 },
  laugh: { smile: 1.0, open: 0.8, lidLower: 0.75, browRaise: 0.35, cheek: 1, teeth: 1 },
  sad: { smile: -0.6, browTilt: 0.8, browRaise: 0.1, lidUpper: 0.35, gazeY: -0.3 },
  crying: { smile: -0.9, open: 0.35, browTilt: 1, lidUpper: 0.45, tears: 1, gazeY: -0.2 },
  angry: { smile: -0.45, browTilt: -1, browRaise: -0.45, lidUpper: 0.3, teeth: 0.6, open: 0.1 },
  furious: { smile: -0.7, browTilt: -1, browRaise: -0.6, lidUpper: 0.35, open: 0.55, teeth: 1, squareMouth: 1 },
  surprised: { browRaise: 0.9, eyeWide: 0.6, open: 0.55, round: 0.8, pupil: -0.25 },
  shocked: { browRaise: 1, eyeWide: 1, open: 0.9, round: 0.6, pupil: -0.4, teeth: 0.4 },
  scared: { browRaise: 0.7, browTilt: 0.9, eyeWide: 0.8, open: 0.35, squareMouth: 0.6, teeth: 1, pupil: -0.3 },
  confused: { browAsym: 0.8, smile: -0.15, mouthSkew: 0.6, gazeX: 0.3, gazeY: 0.3 },
  thinking: { browAsym: 0.5, mouthSkew: -0.5, smile: -0.1, gazeX: -0.5, gazeY: 0.6, lidUpper: 0.15 },
  nervous: { smile: 0.15, browTilt: 0.7, squareMouth: 0.5, teeth: 1, open: 0.12, sweat: 1, gazeX: 0.4 },
  embarrassed: { smile: 0.35, browTilt: 0.6, blush: 1, lidUpper: 0.25, gazeY: -0.5, gazeX: -0.4 },
  smug: { smile: 0.5, mouthSkew: 0.7, lidUpper: 0.4, browAsym: 0.4 },
  excited: { smile: 0.95, open: 0.6, browRaise: 0.6, eyeWide: 0.35, teeth: 1, cheek: 0.6, sparkle: 1 },
  disgusted: { smile: -0.35, mouthSkew: -0.4, browRaise: -0.2, browTilt: -0.3, lidLower: 0.5, nose: 1 },
  determined: { smile: -0.1, browRaise: -0.3, browTilt: -0.5, lidUpper: 0.2 },
  grumpy: { lidUpper: 0.5, smile: -0.5, browTilt: -0.55, browRaise: -0.25 },  // REF_022 shot 9: half-lidded frown
  frown: { smile: -0.45, browTilt: -0.8, browRaise: -0.3, lidUpper: 0.04 },  // REF_022 shot 11: eyes wide open under knitted brows, small frown
  sleepy: { lidUpper: 0.7, browRaise: -0.1, smile: 0 },
  drowsy: { lidUpper: 0.5, browRaise: -0.05 },
  yawn: { lidUpper: 0.6, browTilt: 0.6, open: 0.7, round: 0.7, smile: -0.3 },  // REF_022 shot 12 Kevin: heavy lids, worried brows, round open mouth
  asleep: { lidUpper: 1, smile: 0.4, browRaise: 0.05 },  // REF_022 shot 12: eyes shut, content little smile  // REF_022 shot 11 baby: heavy lids, eyes still open
  suspicious: { lidUpper: 0.5, lidLower: 0.3, browAsym: 0.6, mouthSkew: 0.4, gazeX: 0.6 },
};

// Viseme mouth shapes (A=open, E=wide, I=narrow-wide, O=round, U=pucker, M=closed, F=teeth-on-lip, rest=neutral).
export const VISEMES = {
  rest: { open: 0.0, wide: 0, round: 0 },
  M: { open: 0.0, wide: -0.1, round: 0, press: 1 },
  A: { open: 0.75, wide: 0.1, round: 0 },
  E: { open: 0.4, wide: 0.55, round: 0, teethShow: 1 },
  I: { open: 0.28, wide: 0.45, round: 0, teethShow: 1 },
  O: { open: 0.6, wide: -0.35, round: 1 },
  U: { open: 0.25, wide: -0.55, round: 1 },
  F: { open: 0.12, wide: 0.15, round: 0, teethShow: 1, lipBite: 1 },
  L: { open: 0.4, wide: 0.1, tongue: 1 },
  S: { open: 0.12, wide: 0.4, teethShow: 1 },
};

export const FACE_PARAMS = ["smile", "open", "round", "wide", "press", "teeth", "teethShow", "lipBite", "tongue", "squareMouth", "mouthSkew", "browRaise", "browTilt", "browAsym", "lidUpper", "lidLower", "eyeWide", "pupil", "gazeX", "gazeY", "cheek", "blush", "tears", "sweat", "sparkle", "nose", "blink"];

export function blendExpression(a, b, u) {
  const o = {}; for (const k of FACE_PARAMS) o[k] = lerp(a[k] ?? 0, b[k] ?? 0, u); return o;
}

export class FaceRig {
  constructor(cfg) {
    this.cfg = {
      skin: "#f2c9a0", eyeColor: "#3b2a20", browColor: "#3a2a1e", lipColor: "#b5544c", style: "dynamic",
      eyeSpacing: 0.2, eyeY: 0.44, eyeSize: 0.09, browThickness: 0.035, mouthY: 0.72, mouthWidth: 0.24,
      freckles: false, lashes: false,
      // classic = reference decal layout (02_RESEARCH/character_analysis §3): small, widely spaced features on a big skin field
      ...(cfg.style === "classic" ? { eyeSpacing: 0.135, eyeY: 0.37, eyeSize: 0.1, browThickness: 0.02, mouthY: 0.68, mouthWidth: 0.27, eyeColor: "#0b0b0b" } : {}),
      ...cfg,
    };
    if (this.cfg.style === "classic" && (!cfg.eyeColor || cfg.eyeColor === "#3b2a20")) this.cfg.eyeColor = "#0b0b0b";
    this.size = cfg.texSize || 1024;
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.canvas.height = this.size;
    this.ctx = this.canvas.getContext("2d");
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.last = "";
    this.draw({});
  }

  draw(p) {
    const key = FACE_PARAMS.map((k) => (p[k] ?? 0).toFixed(3)).join(",");
    if (key === this.last) return;
    this.last = key;
    const g = this.ctx, S = this.size, c = this.cfg;
    g.clearRect(0, 0, S, S);
    const P = (k) => p[k] ?? 0;

    // cheeks / blush
    const blush = clamp(P("cheek") * 0.35 + P("blush"));
    if (blush > 0.01) {
      for (const sx of [-1, 1]) {
        const gr = g.createRadialGradient(S / 2 + sx * S * 0.27, S * 0.6, 2, S / 2 + sx * S * 0.27, S * 0.6, S * 0.12);
        gr.addColorStop(0, `rgba(240,110,110,${0.45 * blush})`); gr.addColorStop(1, "rgba(240,110,110,0)");
        g.fillStyle = gr; g.fillRect(0, 0, S, S);
      }
    }
    if (c.facialHair) this.drawFacialHair(g, S, c);
    if (c.freckles) {
      g.fillStyle = "rgba(160,90,50,0.55)";
      for (const [x, y] of [[-0.24, 0.57], [-0.2, 0.6], [-0.28, 0.61], [0.24, 0.57], [0.2, 0.6], [0.28, 0.61], [-0.16, 0.56], [0.16, 0.56]]) { g.beginPath(); g.arc(S / 2 + x * S, y * S, S * 0.008, 0, 7); g.fill(); }
    }

    // eyes
    const blink = clamp(P("blink"));
    const wide = P("eyeWide");
    const classic = c.style === "classic";
    for (const side of [-1, 1]) {
      let ex = S / 2 + side * c.eyeSpacing * S, ey = c.eyeY * S;
      let rx = c.eyeSize * S * (1 + 0.1 * wide), ry = c.eyeSize * S * (c.eyeAspect ?? 1.22) * (1 + 0.25 * wide);  // eyeAspect < 1 = wide almond eyes (REF_022 baby)
      if (classic) {
        // painted-decal eyes: glossy dark ovals that shift with gaze, squash for blinks/lids
        rx *= 0.62; ry *= 0.95;
        ex += clamp(P("gazeX"), -1, 1) * rx * 0.45; ey -= clamp(P("gazeY"), -1, 1) * ry * 0.25;
        const upper = clamp(P("lidUpper") + blink * (1 - P("lidUpper")));
        const lower = clamp(P("lidLower") * 0.6);
        if (upper > 0.9) {
          g.strokeStyle = c.eyeColor === "#3b2a20" ? "#1a1412" : c.eyeColor; g.lineWidth = S * 0.018; g.lineCap = "round";
          g.beginPath(); g.moveTo(ex - rx * 1.1, ey + ry * 0.15); g.quadraticCurveTo(ex, ey + ry * (P("smile") > 0.5 ? -0.5 : 0.45), ex + rx * 1.1, ey + ry * 0.15); g.stroke();
        } else {
          g.save(); g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); g.clip();
          g.fillStyle = c.eyeColor === "#3b2a20" ? "#1a1412" : c.eyeColor; g.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
          g.fillStyle = "#ffffff"; g.beginPath(); g.arc(ex - rx * 0.3, ey - ry * 0.5, rx * 0.36, 0, 7); g.fill();
          if (P("sparkle") > 0.5) { g.fillStyle = "#fff"; g.beginPath(); g.arc(ex + rx * 0.2, ey - ry * 0.1, rx * 0.16, 0, 7); g.fill(); }
          const tilt = -side * P("browTilt") * 0.25;
          g.fillStyle = c.skin; g.save(); g.translate(ex, ey); g.rotate(tilt);
          g.fillRect(-rx * 2, -ry * 1.3, rx * 4, ry * 2.2 * upper + 0.0001);
          g.fillRect(-rx * 2, ry * (1 - 2 * lower), rx * 4, ry * 2);
          g.restore(); g.restore();
        }
        if (P("tears") > 0.05) { g.fillStyle = `rgba(120,190,255,${0.85 * P("tears")})`; g.beginPath(); g.ellipse(ex + side * rx * 0.3, ey + ry * 1.7, rx * 0.35, ry * 0.7 * P("tears"), 0, 0, 7); g.fill(); }
        continue;
      }
      // eye opening is clipped by upper and lower lids
      const upper = clamp(P("lidUpper") + blink * (1 - P("lidUpper")));
      const lower = clamp(P("lidLower") * 0.5);
      g.save();
      g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = "#ffffff"; g.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
      const pr = rx * (0.62 + 0.12 * P("pupil"));
      const px = ex + clamp(P("gazeX"), -1, 1) * rx * 0.38, py = ey - clamp(P("gazeY"), -1, 1) * ry * 0.3;
      g.fillStyle = c.eyeColor; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#0d0a08"; g.beginPath(); g.arc(px, py, pr * 0.55, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(px - pr * 0.35, py - pr * 0.4, pr * 0.28, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(px + pr * 0.3, py + pr * 0.32, pr * 0.12, 0, Math.PI * 2); g.fill();
      if (P("sparkle") > 0.5) { g.beginPath(); g.arc(px + pr * 0.1, py - pr * 0.1, pr * 0.15, 0, 7); g.fill(); }
      // lids (skin coloured), angled with brow tilt for sad/angry reads
      g.fillStyle = c.skin;
      const tilt = -side * P("browTilt") * 0.25;
      g.save(); g.translate(ex, ey); g.rotate(tilt);
      g.fillRect(-rx * 1.5, -ry * 1.2, rx * 3, ry * 2.2 * upper + 0.0001);
      g.fillRect(-rx * 1.5, ry * (1 - 2 * lower), rx * 3, ry * 2);
      g.restore();
      g.restore();
      // outline + lid line
      g.strokeStyle = c.eyeOutline || "rgba(40,25,18,0.9)"; g.lineWidth = S * 0.009;  // eyeOutline: soft for painted-vinyl eyes (REF_022 baby)
      if (upper > 0.92) { g.beginPath(); g.moveTo(ex - rx, ey + ry * 0.1); g.quadraticCurveTo(ex, ey + ry * (0.35 + 0.3 * P("smile") * (P("lidLower") > 0.3 ? 1 : 0)), ex + rx, ey + ry * 0.1); g.stroke(); }
      else {
        g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); g.stroke();
        const lidY = ey - ry + ry * 2 * upper;
        if (upper > 0.05) { g.lineWidth = S * 0.012; g.beginPath(); g.moveTo(ex - rx * 1.02, lidY + Math.sin(tilt) * rx * side * -1); g.lineTo(ex + rx * 1.02, lidY - Math.sin(tilt) * rx * side * -1); g.stroke(); }
      }
      if (c.lashes) { g.lineWidth = S * 0.008; g.beginPath(); g.moveTo(ex + side * rx * 0.85, ey - ry * 0.55); g.lineTo(ex + side * rx * 1.25, ey - ry * 0.85); g.stroke(); }
      // tears
      if (P("tears") > 0.05) {
        g.fillStyle = `rgba(120,190,255,${0.85 * P("tears")})`;
        g.beginPath(); g.ellipse(ex + side * rx * 0.3, ey + ry * 1.6, rx * 0.22, ry * 0.9 * P("tears"), 0, 0, 7); g.fill();
      }
    }
    if (P("sweat") > 0.05) {
      g.fillStyle = `rgba(140,205,255,${0.9 * P("sweat")})`;
      g.beginPath(); g.moveTo(S * 0.8, S * 0.2); g.quadraticCurveTo(S * 0.86, S * 0.32, S * 0.8, S * 0.34); g.quadraticCurveTo(S * 0.74, S * 0.32, S * 0.8, S * 0.2); g.fill();
    }

    // brows
    if (classic && !c.thinBrows) {  // REF_022 close-ups: thick tapered arcs, one per eye, a clear gap between them
      g.fillStyle = c.browColor;
      for (const side of [-1, 1]) {
        const bx = S / 2 + side * c.eyeSpacing * S * 1.02, asym = side === 1 ? P("browAsym") * 0.06 : -P("browAsym") * 0.02;
        const by = (c.eyeY - c.eyeSize * 1.62 - P("browRaise") * 0.07 - asym - P("eyeWide") * 0.02) * S;
        const inner = -P("browTilt") * 0.05 * S, half = c.eyeSize * 0.78 * S, th = (c.browWeight ?? 0.046) * S, arch = S * (0.022 - 0.012 * Math.abs(P("browTilt")));
        const A = [bx - side * half, by + inner], B = [bx, by - arch + inner * 0.2], C2 = [bx + side * half, by - inner * 0.3 + S * 0.006];
        const pt = (u) => [(1 - u) ** 2 * A[0] + 2 * u * (1 - u) * B[0] + u * u * C2[0], (1 - u) ** 2 * A[1] + 2 * u * (1 - u) * B[1] + u * u * C2[1]];
        const top = [], bot = [];
        for (let i = 0; i <= 24; i++) { const u = i / 24, p0 = pt(Math.max(0, u - 0.01)), p1 = pt(Math.min(1, u + 0.01)), q = pt(u);
          let nx = -(p1[1] - p0[1]), ny = p1[0] - p0[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L; if (ny > 0) { nx = -nx; ny = -ny; }
          const t = th * (0.3 + 0.7 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.12)), 0.7)) * (1 - 0.35 * u) / 2;
          top.push([q[0] + nx * t, q[1] + ny * t]); bot.push([q[0] - nx * t, q[1] - ny * t]); }
        g.beginPath(); g.moveTo(...top[0]); for (const q of top) g.lineTo(...q); for (const q of bot.reverse()) g.lineTo(...q); g.closePath(); g.fill();
      }
    } else {
    g.strokeStyle = c.browColor; g.lineCap = "round"; g.lineWidth = c.browThickness * S;
    for (const side of [-1, 1]) {
      const bx = S / 2 + side * c.eyeSpacing * S;
      const asym = side === 1 ? P("browAsym") * 0.06 : -P("browAsym") * 0.02;
      const by = (c.eyeY - c.eyeSize * 1.85 - P("browRaise") * 0.07 - asym - P("eyeWide") * 0.02) * S;
      const inner = -P("browTilt") * 0.045 * S; // + tilt lifts the inner end (worry), - drops it (anger)
      const half = c.eyeSize * 1.25 * S;
      g.beginPath();
      g.moveTo(bx - side * half, by + inner);
      g.quadraticCurveTo(bx, by - S * 0.018, bx + side * half, by - inner * 0.35);
      g.stroke();
    }
    }

    // nose wrinkle (disgust)
    if (P("nose") > 0.1) { g.strokeStyle = "rgba(90,50,40,0.5)"; g.lineWidth = S * 0.006; g.beginPath(); g.moveTo(S * 0.46, S * 0.5); g.lineTo(S * 0.49, S * 0.52); g.moveTo(S * 0.54, S * 0.5); g.lineTo(S * 0.51, S * 0.52); g.stroke(); }

    // mouth, then the mustache over it
    this._m = null; this.drawMouth(g, S, p);
    this.drawMustache(g, S, c);
  }

  // Painted facial hair (references draw stubble as speckle and keep facial hair on the face decal, not as blocks).
  drawFacialHair(g, S, c) {
    const fh = c.facialHair, col = fh.color || "#3a2618", st = fh.style;
    const my = c.mouthY * S, mw = c.mouthWidth * S;
    if (st === "stubble" || st === "beard") {
      if (!this._stub) { const r = rng(7); this._stub = Array.from({ length: 900 }, () => [r(), r()]); }
      g.fillStyle = col; g.globalAlpha = st === "stubble" ? 0.5 : 0.35;
      for (const [u, v] of this._stub) {
        const x = (0.06 + u * 0.88) * S, y = (0.52 + v * 0.46) * S;
        const cheek = 0.52 + 0.06 * Math.cos((u - 0.5) * Math.PI);
        if (y < cheek * S) continue;
        g.beginPath(); g.arc(x, y, S * 0.0042, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (st === "beard") {
      g.fillStyle = col; g.beginPath();
      g.moveTo(0.04 * S, 0.5 * S);
      g.quadraticCurveTo(0.08 * S, 0.62 * S, 0.24 * S, my - 0.01 * S);
      g.quadraticCurveTo(S / 2, my - 0.09 * S, 0.76 * S, my - 0.01 * S);
      g.quadraticCurveTo(0.92 * S, 0.62 * S, 0.96 * S, 0.5 * S);
      g.lineTo(0.98 * S, 0.86 * S); g.quadraticCurveTo(S / 2, 1.08 * S, 0.02 * S, 0.86 * S); g.closePath(); g.fill();
      g.fillStyle = c.skin; g.beginPath(); g.ellipse(S / 2, my + 0.01 * S, mw * 0.62, 0.055 * S, 0, 0, 7); g.fill();
    }
  }

  // mustache: drawn after the mouth so an open mouth never covers it; two tapered lobes meeting under the nose
  drawMustache(g, S, c) {
    const fh = c.facialHair; if (!fh || !["mustache", "beard"].includes(fh.style)) return;
    const mw = c.mouthWidth * S * (fh.width ?? 1.1), top = Math.min(c.mouthY * S - 0.03 * S, (this._m?.ty ?? c.mouthY * S) - 0.012 * S), cx = S / 2, h = (fh.thick ?? 0.085) * S;
    g.fillStyle = fh.color || "#3a2618";
    for (const sd of [-1, 1]) {
      g.beginPath(); g.moveTo(cx, top - h * 0.55);
      g.bezierCurveTo(cx + sd * mw * 0.3, top - h * 0.8, cx + sd * mw * 0.6, top - h * 0.45, cx + sd * mw * 0.68, top + h * 0.3);
      g.bezierCurveTo(cx + sd * mw * 0.52, top + h * 0.42, cx + sd * mw * 0.22, top + h * 0.5, cx, top + h * 0.28);
      g.closePath(); g.fill();
    }
  }

  drawMouth(g, S, p) {
    const c = this.cfg; const P = (k) => p[k] ?? 0;
    const open = clamp(P("open"));
    const smile = clamp(P("smile"), -1, 1);
    const round = clamp(P("round"));
    const classic = c.style === "classic" && !c.oldMouth;
    const w = c.mouthWidth * S * (1 + 0.35 * P("wide") - (classic ? 0.15 : 0.45) * round + 0.15 * Math.max(0, smile)) * (classic && open > 0.2 ? 0.8 : 1);
    const cx = S / 2 + P("mouthSkew") * S * 0.025, cy = c.mouthY * S;
    const h = open * S * 0.15 * (1 + 0.3 * round);
    const corner = -smile * S * 0.045; // corners up when smiling
    const skew = P("mouthSkew") * S * 0.02;
    const sq = P("squareMouth");
    const L = { x: cx - w / 2, y: cy + corner - skew }, R = { x: cx + w / 2, y: cy + corner + skew };
    g.lineJoin = "round"; g.lineCap = "round";
    if (h < S * 0.006) {
      // closed mouth: a curve, pressed lips flatten it
      g.strokeStyle = classic ? "#2a120e" : "#5a2b25"; g.lineWidth = S * ((classic ? 0.017 : 0.012) + 0.006 * P("press"));
      g.beginPath(); g.moveTo(L.x, L.y); g.quadraticCurveTo(cx, cy - corner * 1.2 * (1 - P("press") * 0.7) + S * 0.01 * Math.max(0, smile), R.x, R.y); g.stroke();
      if (smile > 0.4 && !classic) { g.lineWidth = S * 0.007; for (const s of [L, R]) { g.beginPath(); g.arc(s.x, s.y, S * 0.012, 0, 7); g.stroke(); } }
      return;
    }
    // open mouth shape: upper lip line and lower lip curve, rounded vs square
    g.beginPath();
    const topY = cy - h * 0.25 - (smile > 0 ? 0 : 0);
    const botY = cy + h * 0.9 + Math.max(0, smile) * S * 0.02 - corner * 0.3;
    if (classic && round < 0.95 && smile < -0.2) {  // sad / crying: the D flipped, an arched top and a flat, slightly sagging bottom lip
      const hh = w * (0.26 + 0.36 * open), by2 = cy + hh * 0.45, ty = by2 - hh; this._m = { ty, by2, hh, sad: true };
      const sag = S * 0.012 * -smile;
      g.moveTo(L.x, by2 + sag);
      g.bezierCurveTo(L.x - w * 0.02, ty + hh * 0.25, cx - w * 0.3, ty - S * 0.01, cx, ty - S * 0.01);
      g.bezierCurveTo(cx + w * 0.3, ty - S * 0.01, R.x + w * 0.02, ty + hh * 0.25, R.x, by2 + sag);
      g.bezierCurveTo(R.x - w * 0.3, by2 - S * 0.004, L.x + w * 0.3, by2 - S * 0.004, L.x, by2 + sag);
    } else if (classic && round < 0.95 && smile <= 0.15 && (sq > 0.3 || round > 0.3)) {  // fear and shock: no smile shape
      if (sq > round) {  // scared grimace: a wide, short rounded box, upper teeth showing
        const bw = w * 1.05, hh = w * (0.3 + 0.42 * open), ty = cy - hh * 0.45, by2 = ty + hh, r = Math.min(hh * 0.45, bw * 0.2); this._m = { ty, by2, hh };
        g.roundRect ? g.roundRect(cx - bw / 2, ty, bw, hh, r) : g.rect(cx - bw / 2, ty, bw, hh);
      } else {  // shocked / surprised gasp: an upright oval
        const rx = w * (0.36 + 0.1 * (1 - round)), ry = w * (0.28 + 0.36 * open), ty = cy - ry * 0.8, by2 = ty + 2 * ry; this._m = { ty, by2, hh: 2 * ry };
        g.ellipse(cx, ty + ry, rx, ry, 0, 0, Math.PI * 2);
      }
    } else if (classic && round < 0.95) {  // REF_022 shot 41: a wide D, flat-ish top lip, deep rounded bottom
      const hh = w * (0.32 + 0.4 * open + 0.12 * round), ty = cy - hh * 0.3, by2 = ty + hh; this._m = { ty, by2, hh };
      g.moveTo(L.x, ty + (L.y - cy) * 0.5);
      g.bezierCurveTo(L.x + w * 0.3, ty - S * 0.012, R.x - w * 0.3, ty - S * 0.012, R.x, ty + (R.y - cy) * 0.5);
      g.bezierCurveTo(R.x + w * 0.02, ty + hh * 0.75, cx + w * 0.3, by2 + S * 0.01, cx, by2 + S * 0.01);
      g.bezierCurveTo(cx - w * 0.3, by2 + S * 0.01, L.x - w * 0.02, ty + hh * 0.75, L.x, ty + (L.y - cy) * 0.5);
    } else if (round > 0.5) {
      g.ellipse(cx, (topY + botY) / 2, Math.max(w / 2, S * 0.03), (botY - topY) / 2 + S * 0.01, 0, 0, Math.PI * 2);
    } else {
      g.moveTo(L.x, L.y);
      g.bezierCurveTo(L.x + w * 0.25, topY - S * 0.01 * sq, R.x - w * 0.25, topY - S * 0.01 * sq, R.x, R.y);
      g.bezierCurveTo(R.x - w * 0.1 * (1 - sq), botY + S * 0.01, L.x + w * 0.1 * (1 - sq), botY + S * 0.01, L.x, L.y);
    }
    g.closePath();
    g.fillStyle = classic ? "#26100d" : "#4a1712"; g.fill();
    g.save(); g.clip();
    const teeth = Math.max(P("teeth"), P("teethShow"), smile > 0.6 ? 1 : 0, classic && open > 0.3 ? 0.8 : 0);
    if (classic && round < 0.95) {  // thin curved teeth band under the top lip, small tongue at the bottom
      const { ty, by2, hh, sad } = this._m;
      if (teeth > 0.05 && !sad) { g.fillStyle = "#f7f3ea"; g.beginPath(); g.moveTo(cx - w, ty - S * 0.03); g.lineTo(cx + w, ty - S * 0.03); g.lineTo(cx + w, ty + hh * 0.2);
        g.quadraticCurveTo(cx, ty + hh * (0.2 + 0.14 * teeth), cx - w, ty + hh * 0.2); g.closePath(); g.fill(); }
      g.fillStyle = "#c22f36"; g.beginPath(); g.ellipse(cx, by2 + hh * 0.08, w * 0.3, hh * 0.32, 0, 0, Math.PI * 2); g.fill();
      g.restore(); return;
    }
    if (teeth > 0.05) { g.fillStyle = "#fbf8f1"; g.fillRect(cx - w, topY - S * 0.02, w * 2, S * 0.02 + h * 0.32 * teeth + S * 0.012); if (sq > 0.3) g.fillRect(cx - w, botY - h * 0.25, w * 2, h); }
    if (open > 0.25 || P("tongue") > 0) { g.fillStyle = classic ? "#c9343a" : "#d9665f"; g.beginPath();
      if (classic) g.ellipse(cx, cy + Math.max(botY - topY, S * 0.05) * 0.85, w * 0.36, h * 0.32 + S * 0.012, 0, 0, Math.PI * 2); else g.ellipse(cx, botY - S * 0.004, w * 0.32, h * 0.35 + S * 0.01 * P("tongue"), 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.strokeStyle = classic ? "#26100d" : "#5a2b25"; g.lineWidth = S * (classic ? 0.008 : 0.01); g.stroke();
    if (P("lipBite") > 0.5) { g.fillStyle = "#fbf8f1"; g.fillRect(cx - w * 0.25, cy - S * 0.012, w * 0.5, S * 0.018); }
  }

  update(params) { this.draw(params); this.texture.needsUpdate = true; }
}
