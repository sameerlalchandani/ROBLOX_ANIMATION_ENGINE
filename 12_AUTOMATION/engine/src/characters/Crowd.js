// Crowd generator: seeded, original background townsfolk (varied builds, skins, hair, outfits) plus their
// performance tracks. Used for "everyone in this town..." group shots without hand-authoring dozens of characters.
import { rng } from "../core/util.js";

const SKINS = ["#f0be7a", "#e8b27a", "#dca36c", "#cb9b6c", "#b9804f", "#a8704a", "#8d5a3b", "#6e4630"];  // warm range measured in the references
const HAIR = ["#1a110c", "#2f1d13", "#3a2416", "#5a3a22", "#8a5a2b", "#c9a15a", "#e8c77a", "#b9b4ad", "#d24b3e"];
const TOPS = ["#e6a531", "#3c78d8", "#2f8f8a", "#d24b3e", "#6a4bc4", "#f29bb8", "#4caf6a", "#f4f1ea", "#1f1f2b", "#f2c230", "#7fb8e6", "#e0533d"];
const BOTTOMS = ["#2c3e66", "#1f1f2b", "#3b6fb6", "#c9b48f", "#5a5f6b", "#7a4b8c", "#2d3550"];
const SHOES = ["#f5f5f5", "#1c1c1c", "#d8403a", "#33d17a", "#8c8c8c", "#f2c230"];
const HAIRSTYLES = ["crop", "curly", "afro", "bob", "bun", "spiky", "ponytail", "side_part", "long", "receding"];
const TOPSTYLES = ["tee", "hoodie", "zip", "tee_graphic", "collar", "cardigan"];

export function crowdConfigs(n, seed = 1, opts = {}) {
  const r = rng(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    const kid = r() < (opts.kidRatio ?? 0.35);
    const build = kid ? "child" : r.pick(["slim", "average", "average", "broad", "round"]);
    const hs = r.pick(HAIRSTYLES);
    const pattern = r() < 0.18 ? "plaid" : r() < 0.2 ? "stripes" : undefined;
    const top = { color: r.pick(TOPS), style: r.pick(TOPSTYLES), sleeves: r() < 0.5 ? "long" : "short", pattern, patternColor: r.pick(TOPS), accent: r.pick(TOPS) };
    const bottomStyle = r() < 0.15 ? "skirt" : r() < 0.35 ? "shorts" : "pants";
    const cfg = {
      id: `CROWD_${seed}_${i}`, name: `townsperson ${i}`, skin: r.pick(SKINS),
      body: { build, head: r.pick(["block", "block", "round", "tall", "wide"]), height: kid ? r.range(...(opts.kidHeight || [0.92, 1.05])) : r.range(...(opts.adultHeight || [0.95, 1.06])) },
      face: { style: "classic", texSize: 512, browColor: "#2a1b12", lashes: r() < 0.4, freckles: r() < 0.15 },
      hair: { style: hs, color: hs === "receding" ? r.pick(["#9a948d", "#b9b4ad"]) : r.pick(HAIR) },
      outfit: { top, bottom: { color: r.pick(BOTTOMS), style: bottomStyle }, socks: bottomStyle !== "pants" ? "#ffffff" : undefined, shoes: { color: r.pick(SHOES) } },
      accessories: r() < 0.2 ? [{ type: "glasses", color: r.pick(["#1b1b1b", "#7a2f2f", "#2d3550"]) }] : r() < 0.1 ? [{ type: "cap", color: r.pick(TOPS) }] : [],
      facialHair: !kid && r() < 0.2 ? { style: r.pick(["beard", "mustache"]), color: r.pick(["#1e1510", "#2e2119", "#3d2b1f", "#5a5650"]) } : undefined  /* dark only: painted ginger/blond beards read as lipstick */,
      motion: { energy: r.range(0.8, 1.2) },
    };
    out.push(cfg);
  }
  return out;
}

// Layouts: "rows" (audience/assembly), "cluster" (loose group), "line" (queue), "arc" (facing a speaker).
export function crowdPlacement(n, layout, center, seed = 1, spacing = 0.95) {
  const r = rng(seed + 99); const pts = [];
  if (layout === "rows") { const perRow = Math.ceil(Math.sqrt(n * 2)); for (let i = 0; i < n; i++) { const row = Math.floor(i / perRow), col = i % perRow; pts.push([center[0] + (col - (perRow - 1) / 2) * spacing + (row % 2) * spacing * 0.5, center[1], center[2] - row * spacing * 1.1]); } }
  else if (layout === "line") for (let i = 0; i < n; i++) pts.push([center[0] + (i - (n - 1) / 2) * spacing, center[1], center[2] + r.range(-0.1, 0.1)]);
  else if (layout === "arc") for (let i = 0; i < n; i++) { const a = (i / Math.max(1, n - 1) - 0.5) * Math.PI * 0.8; const rad = 2.6 + (i % 2) * 0.9; pts.push([center[0] + Math.sin(a) * rad, center[1], center[2] - Math.cos(a) * rad]); }
  else for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * spacing * Math.sqrt(n) * 0.7; pts.push([center[0] + Math.cos(a) * d, center[1], center[2] + Math.sin(a) * d]); }
  return pts;
}
