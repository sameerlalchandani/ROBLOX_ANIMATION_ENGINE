// Material library: toy-plastic surfaces, fabrics and procedural canvas textures (all generated in code).
import * as THREE from "three";
import { rng } from "./util.js";

const cache = new Map();
const texCache = new Map();

function canvasTex(key, w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const k = `${key}|${repeat}`;
  if (texCache.has(k)) return texCache.get(k);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  texCache.set(k, t);
  return t;
}

// Kinds tune roughness/sheen so plastic, fabric, wood and glass read differently under the same light.
const KIND = {
  plastic: { roughness: 0.5, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.4 },
  skin: { roughness: 0.55, metalness: 0, clearcoat: 0.08, clearcoatRoughness: 0.5, sheen: 0.2, sheenRoughness: 0.6 },
  fabric: { roughness: 0.88, metalness: 0, sheen: 0.6, sheenRoughness: 0.7 },
  hair: { roughness: 0.62, metalness: 0, clearcoat: 0.05, sheen: 0.3, sheenRoughness: 0.5 },
  paint: { roughness: 0.72, metalness: 0 },
  wood: { roughness: 0.78, metalness: 0 },
  asphalt: { roughness: 0.95, metalness: 0 },
  rock: { roughness: 0.92, metalness: 0, flatShading: true },
  foliage: { roughness: 0.8, metalness: 0, flatShading: true },
  metal: { roughness: 0.35, metalness: 0.8 },
  glass: { roughness: 0.08, metalness: 0, transmission: 0, transparent: true, opacity: 0.55 },
  rubber: { roughness: 0.8, metalness: 0 },
};

export function mat(color, kind = "plastic", extra = {}) {
  const key = `${color}|${kind}|${JSON.stringify(extra, (k, v) => (v && v.isTexture ? v.uuid : v))}`;
  if (cache.has(key)) return cache.get(key);
  const p = { ...KIND[kind], ...extra };
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), ...p });
  if (kind === "fabric" && !extra.map) m.roughnessMap = fabricNoise();
  if (kind === "fabric" && !extra.noWeave) { m.bumpMap = fabricWeave(); m.bumpScale = extra.weave ?? 0.6; }  // 12 Dec: fine weave so cloth is not plastic-smooth up close
  cache.set(key, m);
  return m;
}

export function emissive(color, intensity = 1.5, extra = {}) {
  return mat(color, "plastic", { emissive: new THREE.Color(color), emissiveIntensity: intensity, ...extra });
}

// Printed cloth shading (14 Dec, spec §8 "premium materials" kept inside the Roblox look): Roblox shirt and pants
// templates bake soft folds into the print. A plain garment gets its colour plus a few blurred creases, a darker hem
// and a lighter shoulder, all within about ±7% so it still reads as one flat toy colour from a few metres away.
// part: "torso" (diagonal pull creases from the armpits, hem shadow), "limb" (bands at the elbow / knee), "legs" (hip + knee).
export function clothShade(color = "#ffffff", part = "torso", seed = 1) {
  color = "#" + new THREE.Color(color || "#ffffff").getHexString();
  return canvasTex(`clothShade${color}${part}${seed}`, 256, 256, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    const r = rng(seed * 7 + part.length);
    const line = (x0, y0, x1, y1, wd, a, dark) => { g.save(); g.filter = `blur(${Math.round(wd * 0.6)}px)`; g.strokeStyle = dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.lineWidth = wd; g.lineCap = "round";
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 30, (y0 + y1) / 2 + (r() - 0.5) * 20, x1, y1); g.stroke(); g.restore(); };
    const grad = g.createLinearGradient(0, 0, 0, h);
    if (part === "torso") {
      grad.addColorStop(0, "rgba(255,255,255,0.05)"); grad.addColorStop(0.25, "rgba(255,255,255,0)"); grad.addColorStop(0.82, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,0.09)");
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      for (const sgn of [-1, 1]) { const x = w / 2 + sgn * w * 0.42; line(x, h * 0.18, w / 2 + sgn * w * 0.08, h * 0.55, 14, 0.07, true); line(x - sgn * 9, h * 0.2, w / 2 + sgn * w * 0.12 - sgn * 9, h * 0.52, 8, 0.05, false); }
      line(w * 0.3, h * 0.86, w * 0.7, h * 0.88, 10, 0.06, true);
    } else {
      grad.addColorStop(0, "rgba(255,255,255,0.04)"); grad.addColorStop(0.5, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,0.06)");
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      const bands = part === "legs" ? [0.12, 0.55, 0.6] : [0.5, 0.56];
      for (const y of bands) { line(w * 0.05, h * y, w * 0.95, h * (y + (r() - 0.5) * 0.06), 9, 0.07, true); line(w * 0.1, h * y - 8, w * 0.9, h * y - 6, 5, 0.04, false); }
    }
  });
}

export function fabricWeave() {
  return canvasTex("fabricWeave", 256, 256, (g, w, h) => {
    const img = g.createImageData(w, h), r = rng(21);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x % 4) / 4, v = (y % 4) / 4, warp = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2) ? Math.sin(u * Math.PI) : Math.sin(v * Math.PI);
      const val = 110 + warp * 90 + r() * 40; img.data.set([val, val, val, 255], (y * w + x) * 4);
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false, repeat: [10, 10] });
}

export function fabricNoise() {
  return canvasTex("fabricNoise", 128, 128, (g, w, h) => {
    const r = rng(9); const img = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = 200 + r() * 55; img.data.set([v, v, v, 255], i * 4); }
    g.putImageData(img, 0, 0);
  }, { srgb: false, repeat: [3, 3] });
}

// Plaid / gingham shirt pattern.
export function plaidTex(base, line, line2 = "#ffffff", scale = 4) {
  return canvasTex(`plaid${base}${line}${line2}${scale}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const n = 8, s = w / n;
    g.globalAlpha = 0.55; g.fillStyle = line;
    for (let i = 0; i < n; i += 2) { g.fillRect(i * s, 0, s, h); g.fillRect(0, i * s, w, s); }
    g.globalAlpha = 0.35; g.fillStyle = line2;
    for (let i = 1; i < n; i += 2) { g.fillRect(i * s + s * 0.4, 0, s * 0.2, h); g.fillRect(0, i * s + s * 0.4, w, s * 0.2); }
    g.globalAlpha = 1;
  }, { repeat: [scale / 4, scale / 4] });
}

export function stripeTex(base, line, n = 6, vertical = false) {
  return canvasTex(`stripe${base}${line}${n}${vertical}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = line;
    for (let i = 0; i < n; i++) vertical ? g.fillRect((i + 0.25) * (w / n), 0, (w / n) * 0.45, h) : g.fillRect(0, (i + 0.25) * (h / n), w, (h / n) * 0.45);
  });
}

// Scattered five-point stars (pyjama print). density = stars per 256px tile row.
export function starTex(base, star = "#ffffff", density = 5, scale = 1) {
  return canvasTex(`stars${base}${star}${density}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const n = density, cell = w / n, R = cell * 0.2;
    g.fillStyle = star;
    for (let iy = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++) {
      const cx = (ix + 0.5 + (iy % 2 ? 0.5 : 0)) * cell, cy = (iy + 0.5) * cell, rot = ((ix * 7 + iy * 13) % 10) * 0.12;
      for (const ox of [0, -w]) { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? R * 0.45 : R, a = rot + (k * Math.PI) / 5 - Math.PI / 2; const x = cx + ox + Math.cos(a) * r, y = cy + Math.sin(a) * r; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.fill(); }
    }
  }, { repeat: [scale, scale] });
}

// Crescent moons on a staggered grid, each tilted a little differently (REF_022 shot 34: Zoe's lavender moon pyjamas).
export function moonTex(base, moon = "#f0c850", density = 5, scale = 1) {
  return canvasTex(`moons${base}${moon}${density}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const n = density, cell = w / n, R = cell * 0.2;
    for (let iy = 0; iy < n; iy++) for (let ix = 0; ix <= n; ix++) {
      const cx = (ix + (iy % 2 ? 0.5 : 0)) * cell, cy = (iy + 0.5) * cell, a = -0.6 + ((ix * 5 + iy * 3) % 7) * 0.18;
      g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); g.arc(0, 0, R, 0.35 * Math.PI, 1.65 * Math.PI, false); g.arc(R * 0.42, 0, R * 0.78, 1.6 * Math.PI, 0.4 * Math.PI, true); g.closePath(); g.fillStyle = moon; g.fill(); g.restore();
    }
  }, { repeat: [scale, scale] });
}

// Game-controller print on a staggered grid (REF_022 shot 36: Jack's green pyjamas with dark gamepads).
// Each pad: a rounded body with two grips, a d-pad cross and two face buttons cut out in the base colour.
export function gamepadTex(base, pad = "#1e3a24", density = 4, scale = 1) {
  return canvasTex(`pads${base}${pad}${density}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const n = density, cell = w / n, u = cell * 0.075;
    const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
    for (let iy = 0; iy < n; iy++) for (let ix = -1; ix <= n; ix++) {
      const cx = (ix + (iy % 2 ? 0.5 : 0)) * cell + cell / 2, cy = (iy + 0.5) * cell;
      g.save(); g.translate(cx, cy); g.rotate(((ix * 3 + iy * 5) % 5 - 2) * 0.12); g.fillStyle = pad;
      rr(-5 * u, -2.2 * u, 10 * u, 4.4 * u, 2 * u); g.fill();
      for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 3.4 * u, 1.9 * u, 1.7 * u, 2.4 * u, sx * 0.5, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = base; g.fillRect(-3.9 * u, -0.35 * u, 2.2 * u, 0.7 * u); g.fillRect(-3.15 * u, -1.1 * u, 0.7 * u, 2.2 * u);
      for (const [bx, by] of [[2.6, -0.5], [3.6, 0.4]]) { g.beginPath(); g.arc(bx * u, by * u, 0.45 * u, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
  }, { repeat: [scale, scale] });
}

// Polka dots on a staggered grid (pyjama print, REF_022 shot 18 crowd). density = dots per 256px tile row.
export function dotTex(base, dot = "#ffffff", density = 6, scale = 1) {
  return canvasTex(`dots${base}${dot}${density}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = dot;
    const n = density, cell = w / n, R = cell * 0.17;
    for (let iy = 0; iy < n; iy++) for (let ix = 0; ix <= n; ix++) { g.beginPath(); g.arc((ix + (iy % 2 ? 0.5 : 0)) * cell, (iy + 0.5) * cell, R, 0, Math.PI * 2); g.fill(); }
  }, { repeat: [scale, scale] });
}

// Rib-knit sweater: soft vertical ribs.
export function knitTex(base) {
  return canvasTex(`knit${base}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const n = 22;
    for (let i = 0; i < n; i++) { const x = (i / n) * w; const gr = g.createLinearGradient(x, 0, x + w / n, 0); gr.addColorStop(0, "rgba(0,0,0,0.10)"); gr.addColorStop(0.5, "rgba(255,255,255,0.08)"); gr.addColorStop(1, "rgba(0,0,0,0.10)"); g.fillStyle = gr; g.fillRect(x, 0, w / n, h); }
  });
}

// Front panel of a garment: zipper, open cardigan, hoodie pocket, graphic.
export function garmentFront(base, style, accent = "#ffffff", innerColor = "#f4f1ea") {
  return canvasTex(`garment${base}${style}${accent}${innerColor}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (style === "cloud") {  // REF_022 baby onesie: one soft white cloud on the chest
      g.fillStyle = accent; g.globalAlpha = 0.92;
      for (const [x, y, r] of [[0.38, 0.36, 0.1], [0.5, 0.3, 0.13], [0.62, 0.36, 0.1]]) { g.beginPath(); g.arc(w * x, h * y, w * r, 0, Math.PI * 2); g.fill(); }
      g.beginPath(); g.roundRect(w * 0.3, h * 0.34, w * 0.4, h * 0.1, 12); g.fill(); g.globalAlpha = 1;
    } else if (style === "cardigan") {
      g.fillStyle = innerColor; g.beginPath(); g.moveTo(w * 0.36, 0); g.lineTo(w * 0.64, 0); g.lineTo(w * 0.58, h); g.lineTo(w * 0.42, h); g.fill();
      g.fillStyle = "rgba(0,0,0,0.25)"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w * 0.33, h * (0.25 + i * 0.18), 6, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = "rgba(0,0,0,0.15)"; g.lineWidth = 4; g.strokeRect(10, h - 34, w - 20, 24);
    } else if (style === "hoodie") {
      g.fillStyle = "rgba(0,0,0,0.12)"; g.beginPath(); g.roundRect(w * 0.2, h * 0.58, w * 0.6, h * 0.3, 18); g.fill();
      g.strokeStyle = accent; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.42, 0); g.lineTo(w * 0.4, h * 0.3); g.moveTo(w * 0.58, 0); g.lineTo(w * 0.6, h * 0.3); g.stroke();
    } else if (style === "zip") {
      g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(w * 0.49, 0, w * 0.02, h);
      g.fillStyle = accent; g.fillRect(0, h * 0.86, w, h * 0.14);
    } else if (style === "tee_graphic") {
      g.fillStyle = accent; g.beginPath(); g.arc(w / 2, h * 0.45, w * 0.18, 0, Math.PI * 2); g.fill();
      g.fillStyle = base; g.beginPath(); g.arc(w / 2, h * 0.45, w * 0.09, 0, Math.PI * 2); g.fill();
    } else if (style === "sari") {  // blouse front with the pallu crossing from the right hip to the left shoulder, woven border
      g.fillStyle = innerColor; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.42, h); g.lineTo(w, h * 0.12); g.lineTo(w, 0); g.lineTo(w * 0.62, 0); g.lineTo(0, h * 0.72); g.closePath(); g.fill();
      g.strokeStyle = accent; g.lineWidth = 14; g.beginPath(); g.moveTo(w * 0.36, h); g.lineTo(w, h * 0.06); g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.35)"; g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.31, h); g.lineTo(w, h * -0.02); g.stroke();
    } else if (style === "dress") {
      g.fillStyle = accent; g.fillRect(0, h * 0.42, w, h * 0.06);
    } else if (style === "collar") {
      g.fillStyle = innerColor; g.beginPath(); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.5, h * 0.22); g.lineTo(w * 0.7, 0); g.fill();
      g.fillStyle = "rgba(0,0,0,0.3)"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w * 0.5, h * (0.3 + i * 0.17), 5, 0, Math.PI * 2); g.fill(); }
    }
  });
}

export function shingleTex(base) {
  return canvasTex(`shingle${base}`, 256, 256, (g, w, h) => {
    const c = new THREE.Color(base); const r = rng(4);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const rows = 8, cols = 6;
    for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) {
      const k = 0.85 + r() * 0.25; const cc = c.clone().multiplyScalar(k);
      g.fillStyle = `#${cc.getHexString()}`;
      const ox = (y % 2) * (w / cols / 2);
      g.fillRect(x * (w / cols) + ox + 2, y * (h / rows) + 2, w / cols - 4, h / rows - 2);
      g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x * (w / cols) + ox, (y + 1) * (h / rows) - 3, w / cols, 3);
    }
  }, { repeat: [3, 2] });
}

export function sidingTex(base) {
  return canvasTex(`siding${base}`, 128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) { g.fillStyle = "rgba(0,0,0,0.07)"; g.fillRect(0, y * 16 + 13, w, 3); g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(0, y * 16, w, 2); }
  }, { repeat: [2, 4] });
}

export function brickTex(base = "#a5513f") {
  return canvasTex(`brick${base}`, 128, 128, (g, w, h) => {
    g.fillStyle = "#d9cfc4"; g.fillRect(0, 0, w, h);
    const c = new THREE.Color(base); const r = rng(8);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
      const cc = c.clone().multiplyScalar(0.85 + r() * 0.3); g.fillStyle = `#${cc.getHexString()}`;
      g.fillRect(x * 32 + (y % 2) * 16 + 2, y * 16 + 2, 28, 12);
    }
  }, { repeat: [1, 2] });
}

export function asphaltTex() {
  return canvasTex("asphalt", 256, 256, (g, w, h) => {
    g.fillStyle = "#857b80"; g.fillRect(0, 0, w, h); const r = rng(3);
    for (let i = 0; i < 2500; i++) { const v = 105 + r() * 45; g.fillStyle = `rgba(${v},${v},${v + 8},0.4)`; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
  }, { repeat: [2, 30] });
}

export function grassTex() {
  return canvasTex("grass", 256, 256, (g, w, h) => {
    g.fillStyle = "#7bc96a"; g.fillRect(0, 0, w, h); const r = rng(5);
    for (let i = 0; i < 1800; i++) { g.fillStyle = r() > 0.5 ? "rgba(98,180,84,0.55)" : "rgba(140,214,120,0.5)"; g.fillRect(r() * w, r() * h, 2, 4); }
  }, { repeat: [40, 40] });
}

export function woodTex(base = "#9a6b45") {
  return canvasTex(`wood${base}`, 128, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(6);
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(60,30,10,${0.08 + r() * 0.12})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * w; g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); g.stroke(); }
  });
}

export function floorPlankTex(base = "#b88b5e") {
  return canvasTex(`plank${base}`, 256, 256, (g, w, h) => {
    const c = new THREE.Color(base); const r = rng(11);
    for (let y = 0; y < 8; y++) { const cc = c.clone().multiplyScalar(0.88 + r() * 0.22); g.fillStyle = `#${cc.getHexString()}`; g.fillRect(0, y * 32, w, 32); g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(0, y * 32 + 30, w, 2); g.fillRect(((y * 97) % 200) + 20, y * 32, 2, 32); }
  }, { repeat: [3, 3] });
}

export function wallpaperTex(base, accent) {
  return canvasTex(`wallpaper${base}${accent}`, 128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = accent;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc(x * 32 + 16 + (y % 2) * 16, y * 32 + 16, 3, 0, Math.PI * 2); g.fill(); }
  }, { repeat: [4, 3] });
}

export { canvasTex };

// Playground wood-chip mulch (REF_022 shot 12): dense small chips, warm tan to dark brown, dark gaps between them.
export function mulchTex(base = "#4a2f1c") {
  return canvasTex(`mulch${base}`, 512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(17);
    const cols = ["#c08a55", "#a86f40", "#d49b62", "#8a5a33", "#e0b07a", "#6e4528", "#b97d48"];
    for (let i = 0; i < 5200; i++) {
      const x = r() * w, y = r() * h, l = 5 + r() * 10, t = 2.5 + r() * 3.5;
      g.save(); g.translate(x, y); g.rotate(r() * Math.PI); g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.beginPath(); g.ellipse(0, 0, l / 2, t / 2, 0, 0, 7); g.fill(); g.restore();
    }
  }, { repeat: [5, 5] });
}
