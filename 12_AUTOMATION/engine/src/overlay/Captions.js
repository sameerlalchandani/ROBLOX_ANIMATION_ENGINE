// Caption + overlay compositor. Draws timed caption phrases on top of the rendered frame.
// Reference style A (TYPOGRAPHY_FINDINGS §1-7, checked by eye on REF_001/006): 1-4 word phrases (median 3), uppercase bold
// grotesk, white fill, thin dark outline (~3.5% of size) + soft shadow, block centred at 0.775 H, hard swaps (no pop),
// and a karaoke cursor: the word being spoken turns lemon yellow #f3ff1a at its onset, then back to white.
import { clamp, ease } from "../core/util.js";

export const CAPTION_STYLES = {
  story_pop: { font: "Segoe UI, Arial, sans-serif", weight: 800, size: 0.078, upper: true, fill: "#ffffff", highlight: "#f3ff1a", karaoke: true, stroke: "#0d0d0d", strokeW: 0.07, shadow: "rgba(0,0,0,0.55)", shadowBlur: 0.1, shadowY: 0.012, y: 0.775, maxWidth: 0.8, pop: 0, popFrom: 1, lineGap: 1.15 },
  dialogue: { font: "Segoe UI, Arial, sans-serif", weight: 800, size: 0.078, upper: true, fill: "#ffffff", highlight: "#f3ff1a", karaoke: true, stroke: "#0d0d0d", strokeW: 0.07, shadow: "rgba(0,0,0,0.55)", shadowBlur: 0.1, shadowY: 0.012, y: 0.775, maxWidth: 0.8, pop: 0, popFrom: 1, lineGap: 1.15 }, // references use one caption look for narration and speech
  // style C (REF_018/020/022): one word at a time, elastic pop, all white
  single_pop: { font: "Segoe UI, Arial, sans-serif", weight: 800, size: 0.085, upper: false, fill: "#ffffff", highlight: "#ffffff", stroke: "#0d0d0d", strokeW: 0.19, shadow: "rgba(0,0,0,0.6)", shadowBlur: 0.13, shadowY: 0.04, y: 0.779, maxWidth: 0.8, pop: 0.22, popKeys: [[0, 0.4], [0.05, 1.3], [0.1, 0.88], [0.15, 1.05], [0.22, 1]], lineGap: 1.0 },
  title: { font: "Segoe UI Black, Arial Black, sans-serif", weight: 900, size: 0.11, upper: true, fill: "#ffffff", highlight: "#f8ec0b", stroke: "#000000", strokeW: 0.14, shadow: "rgba(0,0,0,0.6)", shadowBlur: 0.1, y: 0.22, maxWidth: 0.9, pop: 0.2, popFrom: 0.6, lineGap: 1.0 },
  sfx: { font: "Impact, Arial Black, sans-serif", weight: 900, size: 0.09, upper: true, fill: "#ffd84a", highlight: "#ff5a3c", stroke: "#2a1300", strokeW: 0.14, shadow: "rgba(0,0,0,0.5)", shadowBlur: 0.06, y: 0.35, maxWidth: 0.8, pop: 0.14, popFrom: 0.5, lineGap: 1.0, rotate: -6 },
};

export class Captions {
  constructor(spec, W, H) {
    this.items = (spec.captions || []).slice().sort((a, b) => a.start - b.start);
    this.overlays = spec.overlays || [];
    this.W = W; this.H = H;
  }

  draw(g, t) {
    for (const o of this.overlays) if (t >= o.start && t < o.end) this.drawOverlay(g, o, t);
    for (const c of this.items) if (t >= c.start && t < c.end) this.drawCaption(g, c, t);
  }

  drawCaption(g, c, t) {
    const st = { ...CAPTION_STYLES[c.style || "story_pop"], ...(c.styleOverrides || {}) };
    const W = this.W, H = this.H;
    const size = st.size * W;
    const words = c.text.split(/\s+/).filter(Boolean).map((w) => (st.upper ? w.toUpperCase() : w));
    const hl = new Set((c.highlight || []).map((w) => (st.upper ? w.toUpperCase() : w)));
    g.save();
    g.font = `${st.weight} ${size}px ${st.font}`;
    g.textBaseline = "alphabetic"; g.lineJoin = "round"; g.miterLimit = 2;
    // wrap into lines
    const space = g.measureText(" ").width * 0.9;
    const lines = []; let cur = [], curW = 0;
    for (const w of words) { const ww = g.measureText(w).width; if (cur.length && curW + space + ww > st.maxWidth * W) { lines.push(cur); cur = []; curW = 0; } cur.push({ w, ww }); curW += (cur.length > 1 ? space : 0) + ww; }
    if (cur.length) lines.push(cur);
    const age = t - c.start;
    const p = st.pop > 0 ? clamp(age / st.pop) : 1;
    let sc = st.pop > 0 ? st.popFrom + (1 - st.popFrom) * ease.outBack(p, 2.2) : 1;
    if (st.popKeys) { const k = st.popKeys; sc = k[k.length - 1][1]; for (let i = 1; i < k.length; i++) if (age < k[i][0]) { const u = (age - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); sc = k[i - 1][1] + (k[i][1] - k[i - 1][1]) * clamp(u); break; } }
    // karaoke cursor: index of the word being spoken (onset lead 0.05 s)
    let active = -1; if (st.karaoke && c.times) c.times.forEach((tw, i) => { if (t >= tw - 0.05) active = i; });
    let wi = 0;
    const fadeOut = c.fade ? clamp((c.end - t) / 0.08) : 1;
    const cy = (c.y ?? st.y) * H;
    const totalH = lines.length * size * st.lineGap;
    g.translate(W / 2, cy - totalH / 2 + size * 0.8);
    if (st.rotate) g.rotate((st.rotate * Math.PI) / 180);
    g.scale(sc, sc);
    g.globalAlpha = (st.popKeys ? clamp(age / 0.03) : clamp(p * 3)) * fadeOut;
    lines.forEach((line, li) => {
      const lw = line.reduce((a, x) => a + x.ww, 0) + space * (line.length - 1);
      let x = -lw / 2; const y = li * size * st.lineGap;
      for (const { w, ww } of line) {
        const clean = w.replace(/[^\p{L}\p{N}']/gu, "");
        const isHl = st.karaoke && c.times ? wi === active : hl.has(clean) || hl.has(w); wi++;
        // shadow pass, outline pass, fill pass
        g.shadowColor = st.shadow; g.shadowBlur = st.shadowBlur * size; g.shadowOffsetY = size * (st.shadowY ?? 0.04);
        g.strokeStyle = st.stroke; g.lineWidth = st.strokeW * size; g.strokeText(w, x, y);
        g.shadowColor = "transparent";
        g.fillStyle = isHl ? st.highlight : st.fill; g.fillText(w, x, y);
        x += ww + space;
      }
    });
    g.restore();
  }

  drawOverlay(g, o, t) {
    const W = this.W, H = this.H;
    if (o.type === "flash") { const a = clamp(1 - (t - o.start) / (o.end - o.start)); g.fillStyle = `rgba(255,255,255,${a * (o.opacity ?? 0.8)})`; g.fillRect(0, 0, W, H); }
    if (o.type === "fade") { const u = clamp((t - o.start) / (o.end - o.start)); const a = o.direction === "in" ? 1 - u : u; g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, 0, W, H); }
    if (o.type === "vignette") { const gr = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, `rgba(0,0,0,${o.strength ?? 0.35})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    if (o.type === "label") {
      // pill label anchored in screen space (e.g. "$20,000"); pops in
      const p = clamp((t - o.start) / 0.15); const sc = 0.7 + 0.3 * ease.outBack(p, 2);
      const size = (o.size ?? 0.05) * W;
      g.save(); g.font = `700 ${size}px Segoe UI, Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      const tw = g.measureText(o.text).width; const pw = tw + size * 0.9, ph = size * 1.55;
      g.translate(o.x * W, o.y * H); g.scale(sc, sc); g.globalAlpha = clamp(p * 2);
      g.fillStyle = o.bg || "rgba(18,18,18,0.92)"; g.beginPath(); g.roundRect(-pw / 2, -ph / 2, pw, ph, ph * 0.25); g.fill();
      g.fillStyle = o.color || "#ffffff"; g.fillText(o.text, 0, size * 0.04); g.restore();
    }
  }
}
