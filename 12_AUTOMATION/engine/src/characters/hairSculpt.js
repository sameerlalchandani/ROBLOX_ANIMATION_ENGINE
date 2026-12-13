// Sculpted hair (12 Dec): one smooth mesh per hairstyle, built as signed-distance clumps melted into a scalp mass and
// carved at the hairline, with cavity shading in the grooves. Replaces stacks of boxes and flat blades, which read as
// "one shiny block". Head-local units: y up from the head joint (top of head = hh), z forward (face plane at +hd/2).
import * as S from "./sdf.js";
import { rng } from "../core/util.js";

export const SCULPTED = new Set(["messy", "bun", "crop", "long", "bob", "ponytail", "bowl"]);

export function sculptHair(hair, hw, hh, hd, seed, hr = hw * 0.2) {
  const r = rng(seed), top = hh, style = hair.style;
  const C = [0, top - hh * 0.38, -hd * 0.03], R = [hw * 0.58, hh * 0.5, hd * 0.6];
  // point on the scalp: azimuth ax (0 = front, +pi/2 = +x side), elevation el (0 = equator, pi/2 = crown); k scales out
  const on = (ax, el, k = 1) => [C[0] + Math.sin(ax) * Math.cos(el) * R[0] * k, C[1] + Math.sin(el) * R[1] * k, C[2] + Math.cos(ax) * Math.cos(el) * R[2] * k];
  const out = (p, k) => { const d = [(p[0] - C[0]) / R[0], (p[1] - C[1]) / R[1], (p[2] - C[2]) / R[2]]; const L = Math.hypot(...d) || 1; return [p[0] + (d[0] / L) * k, p[1] + (d[1] / L) * k, p[2] + (d[2] / L) * k]; };
  const lerp3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const add = [], sub = [];
  const L = (pts, r0, r1) => add.push(...S.lock(pts, r0, r1, 8));
  const sw = hair.sweep ?? 0.35, j = (a) => (r() - 0.5) * a;
  const hairline = top - hh * (hair.hairline ?? 0.2);
  // face carve: the front below the hairline; side carves: below mid-ear in front of the back of the head
  const faceCarve = (hl, sideY) => {
    sub.push(S.rbox([0, hl - hh * 0.6, hd * 0.62], [hw * 0.75, hh * 0.6, hd * 0.4], hw * 0.06));
    for (const sx of [-1, 1]) sub.push(S.rbox([sx * hw * 0.72, sideY - hh * 0.5, hd * 0.12], [hw * 0.24, hh * 0.5, hd * 0.5], hw * 0.06));
  };

  switch (style) {
    case "messy": {  // REF_022 kid (shot 41 close-up): big puffy hair of wide flat curved blades with sharp tips, layered
      const T = top, X = hw, Y = hh, Z = hd, v = hair.volume ?? 1;
      const base = S.field({ add: [S.rbox([0, T - Y * 0.1, -Z * 0.05], [X * 0.52, Y * 0.2, Z * 0.54], X * 0.16), S.ellipsoid([0, T + Y * 0.08 * v, -Z * 0.08], [X * 0.46, Y * 0.24 * v, Z * 0.5])], k: X * 0.1,
        sub: [S.rbox([0, T - Y * 0.47, Z * 0.66], [X * 0.8, Y * 0.48, Z * 0.3], X * 0.08), ...[-1, 1].map((s2) => S.rbox([s2 * X * 0.75, T - Y * 0.78, 0.1 * Z], [X * 0.26, Y * 0.5, Z * 0.6], X * 0.05))], subK: X * 0.02 });
      add.push(S.asPrim(base));
      const hc = [0, T - Y * 0.3, -Z * 0.05], rad = (p) => [p[0] - hc[0], (p[1] - hc[1]) * 1.2, p[2] - hc[2]];
      const B = (pts, w, nrm = rad, th = 0.3) => add.push(S.blade(pts.map((p) => [p[0] * X, T + p[1] * Y, p[2] * Z]), X * w, th, nrm, S.leaf));
      const J = (a) => j(a);
      // back layer: down to the nape, tips flick out
      for (let k = 0; k < 6; k++) { const x = -0.44 + k * 0.176 + J(0.04), fl = Math.sign(x) * 0.08;
        B([[x * 0.5, 0.3 * v, -0.25], [x * 0.95, 0.05, -0.64], [x * 1.05 + fl, -0.35 + J(0.06), -0.7], [x * 1.12 + fl * 1.8, -0.55 + J(0.06), -0.6]], 0.17 + J(0.02)); }
      // sides: overlapping blades over the ears, flaring out at the tips
      for (const s2 of [-1, 1]) for (let k = 0; k < 4; k++) { const z = 0.34 - k * 0.3 + J(0.04), dn = 0.34 + (k % 2) * 0.14 + J(0.05), up = k === 1 || k === 3 ? 0.12 + J(0.05) : 0;
        B([[s2 * 0.2, 0.36 * v, z * 0.7], [s2 * 0.58, 0.18, z], [s2 * 0.7, -dn * 0.6, z + 0.03], [s2 * (0.86 + J(0.05)), -dn + up, z + 0.08]], 0.16 + J(0.02)); }
      // back crown: sweep back over the dome, tips rising at the back
      for (let k = 0; k < 5; k++) { const x = -0.36 + k * 0.18 + J(0.05);
        B([[x * 0.4, 0.42 * v, 0.05], [x, 0.5 * v, -0.3], [x * 1.15, 0.3 * v, -0.64], [x * 1.3, 0.12 + J(0.06), -0.8]], 0.17 + J(0.02)); }
      // top sweeps out to each side: one flat out to a point, the other curling down past the temple
      B([[0.0, 0.44 * v, 0.05], [-0.32, 0.52 * v, 0.14], [-0.6, 0.42 * v, 0.2], [-0.76, 0.34 * v + J(0.04), 0.16]], 0.18);
      B([[0.0, 0.44 * v, -0.02], [0.36, 0.5 * v, 0.1], [0.68, 0.28 * v, 0.16], [0.84, -0.06, 0.14]], 0.18);
      B([[-0.1, 0.42 * v, -0.3], [-0.42, 0.44 * v, -0.2], [-0.7, 0.24 * v, -0.12], [-0.86, 0.3 * v, -0.06]], 0.16);
      B([[0.1, 0.42 * v, -0.36], [0.44, 0.42 * v, -0.28], [0.7, 0.2 * v, -0.22], [0.9, 0.26 * v, -0.2]], 0.16);
      // crown spikes rising, facing the camera
      for (const [x, h, lean] of [[0.08, 0.72, 0.16], [-0.22, 0.62, -0.14], [0.32, 0.6, 0.2]]) B([[x * 0.6, 0.3, -0.12], [x, 0.46 * v, -0.04], [x + lean * 0.5, (h - 0.06) * v, 0.0], [x + lean, h * v + J(0.04), -0.04]], 0.13 + J(0.02), [0, 0.3, 1], 0.32);
      // fringe: arching up over the top and down the forehead to points, swept to one side, the middle locks longest
      const nF = hair.fringeN ?? 5, fl = hair.fringeLen ?? 0.55;
      for (let i = 0; i < nF; i++) { const u = i / (nF - 1) - 0.5, x = u * 0.82 + sw * 0.06, ln = 0.14 + fl * 0.3 * (1 - Math.abs(u) * 1.3) + J(0.04);
        B([[x * 0.4, 0.4 * v, -0.1], [x * 0.85, 0.42 * v, 0.32], [x + sw * 0.08, 0.12, 0.64], [x + sw * 0.2 + J(0.05), -ln, 0.6]], 0.17 + J(0.02)); }
      return { f: S.field({ add, k: X * 0.012 }), cavity: 0.75 };
    }
    default: return sleek(hair, hw, hh, hd, j, hr);
  }
  return null;
}

// Sleek styles (12 Dec, REF_022 shot 32 Kevin's bowl): fat smooth lobes laid side by side, meeting in deep V creases,
// the way the reference sculpts combed hair; no tubes, no single shell. Units: x*hw, top + y*hh, z*hd (face at z 0.5).
function sleek(hair, X, Y, Z, j, hr) {
  const T = Y, style = hair.style, add = [];
  const band = (u) => (0.6 + 0.4 * Math.min(1, u / 0.25)) * (u < 0.8 ? 1 : Math.max(0.15, Math.sqrt(1 - ((u - 0.8) / 0.2) ** 2)));
  const W = (p) => [p[0] * X, T + p[1] * Y, p[2] * Z];
  const hc = [0, T - Y * 0.3, -Z * 0.04], rad = (p) => [p[0] - hc[0], (p[1] - hc[1]) * 1.1, p[2] - hc[2]];
  const lobe = (pts, w, th = 0.6, prof = band, nrm = rad) => add.push(S.blade(pts.map(W), X * w, th, nrm, prof));
  // point around the head at azimuth ax (0 front, +pi/2 = +x), height y, k x the box-head radius at that azimuth
  const sq = (ax) => 0.5 / Math.pow(Math.abs(Math.sin(ax)) ** 4 + Math.abs(Math.cos(ax)) ** 4, 0.25);
  const P = (ax, y, k) => [Math.sin(ax) * sq(ax) * k, y, Math.cos(ax) * sq(ax) * k - 0.04];
  const base = (y0, ry, carveY, sideY) => add.push(S.asPrim(S.field({ add: [S.ellipsoid(W([0, y0, -0.05]), [X * 0.56, Y * ry, Z * 0.58])], k: 0,
    sub: [S.rbox(W([0, carveY - 0.5, 0.65]), [X * 0.8, Y * 0.5, Z * 0.32], X * 0.06), ...[-1, 1].map((s2) => S.rbox(W([s2 * 0.76, sideY - 0.5, 0.1]), [X * 0.27, Y * 0.5, Z * 0.6], X * 0.06))], subK: X * 0.03 })));
  // a dome of lobes from the crown to a rim: rimY(ax) gives the rim height, n lobes, crown height ch
  const dome = (n, rimY, w, th, ch = 0.22, flare = 1.12, tuck = 0.9) => {
    for (let i = 0; i < n; i++) { const ax = (i / n) * Math.PI * 2 + j(0.06), ry = rimY(ax);
      lobe([[Math.sin(ax) * 0.06, ch, Math.cos(ax) * 0.06 - 0.06], P(ax, ch * 0.85, 0.55), P(ax, 0.06, 1.04), P(ax, ry * 0.6, flare), P(ax, ry, flare * (tuck < 0.9 ? 0.96 : 0.98)), P(ax, ry - (tuck < 0.9 ? 0.06 : 0.03), flare * tuck)], w + j(0.015), th); }
  };
  const f = (ax) => (1 - Math.cos(ax)) / 2;  // 0 at the front, 1 at the back
  switch (style) {
    case "bowl": {
      const fl = Math.min(hair.fringeLen ?? 0.2, 0.24);
      base(-0.02, 0.28, -0.1, -0.3);
      dome(Math.max(hair.ribs ?? 16, 14), (ax) => -(fl + (0.5 - fl) * Math.pow(f(ax), 0.7)), 0.2, 0.45, 0.26, 1.14);
      return { f: S.field({ add, k: X * 0.012 }), cavity: 0.6 };
    }
    case "crop": {
      const t = X * 0.04;  // a skin-tight cap (the head inflated by t), carved at the hairline, fuller on top
      add.push(S.asPrim(S.field({ add: [S.rbox([0, Y * 0.5, 0], [X / 2 + t, Y / 2 + t, Z / 2 + t], hr + t), S.ellipsoid(W([0, -0.02, -0.14]), [X * 0.44, Y * 0.14, Z * 0.42])], k: X * 0.06,
        sub: [S.rbox(W([0, -0.54, 0.6]), [X, Y * 0.5, Z * 0.42], X * 0.04), ...[-1, 1].map((s2) => S.rbox(W([s2 * 0.7, -0.86, 0.2]), [X * 0.3, Y * 0.5, Z * 0.48], X * 0.04)), S.rbox(W([0, -1.0, 0]), [X, Y * 0.5, Z], X * 0.04)], subK: X * 0.025 })));
      // short textured blades on top (REF_022 dads): rooted at the crown, combed forward and up at the front, back at the sides
      const sw = hair.sweep ?? 0.2, bl = (pts, w) => add.push(S.blade(pts.map(W), X * w, 0.32, rad, S.leaf));
      for (let i = 0; i < 7; i++) { const x = -0.36 + i * 0.12 + j(0.03);
        bl([[x * 0.5, 0.1, -0.2], [x * 0.9, 0.12, 0.2], [x + sw * 0.06, 0.04, 0.52], [x + sw * 0.1 + j(0.04), -0.15 + j(0.04), 0.56]], 0.12 + j(0.015)); }
      for (let i = 0; i < 7; i++) { const x = -0.38 + i * 0.127 + j(0.03);
        bl([[x * 0.6, 0.12, 0.1], [x, 0.12, -0.25], [x * 1.05, -0.06, -0.56], [x * 1.08, -0.5 + j(0.05), -0.58]], 0.12 + j(0.015)); }
      for (const s2 of [-1, 1]) for (let k = 0; k < 3; k++) { const z = 0.3 - k * 0.3;
        bl([[s2 * 0.25, 0.12, z], [s2 * 0.5, 0.02, z - 0.04], [s2 * 0.56, -0.2, z - 0.12], [s2 * 0.56, -0.44, z - 0.2]], 0.11); }
      return { f: S.field({ add, k: X * 0.012 }), cavity: 0.55 };
    }
    case "bun":
    case "ponytail": {  // centre parting, combed down the sides and back into a low bun (or a tail)
      add.push(S.asPrim(S.field({ add: [S.ellipsoid(W([0, -0.1, -0.06]), [X * 0.53, Y * 0.29, Z * 0.56])], k: 0,
        sub: [S.rbox(W([0, -0.62, 0.62]), [X * 0.8, Y * 0.5, Z * 0.3], X * 0.1), ...[-1, 1].map((s2) => S.rbox(W([s2 * 0.74, -0.82, 0.1]), [X * 0.26, Y * 0.5, Z * 0.6], X * 0.06))], subK: X * 0.03 })));
      const low = hair.low ?? style === "bun", tie = style === "bun" ? (low ? [0, -0.66, -0.62] : [0, 0.12, -0.58]) : [0, low ? -0.5 : -0.05, -0.6];
      if (style === "ponytail") {
        for (let i = 0; i < 9; i++) { const ax = -1.3 + i * (2.6 / 8);  // from the front hairline back over the top to the tie
          lobe([P(ax, -0.16 - 0.12 * Math.abs(ax), 0.86), P(ax, -0.08 - 0.1 * Math.abs(ax), 1.02), P(ax * 0.8, 0.1, 0.9), [ax * 0.06, 0.16, -0.2], [tie[0] + ax * 0.04, tie[1] + 0.04, tie[2] + 0.04]], 0.17, 0.45); }
        for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) lobe([P(sx * (1.55 + k * 0.45), -0.48 + k * 0.04, 0.86), P(sx * (1.55 + k * 0.45), -0.38 + k * 0.04, 1.02), P(sx * (2.0 + k * 0.35), -0.1, 1.03), [tie[0] + sx * 0.06, tie[1] - 0.02, tie[2] + 0.02]], 0.17, 0.45);
      }
      for (const sx of style === "ponytail" ? [] : [-1, 1]) {
        for (let k = 0; k < 4; k++) { const t = k / 3, z0 = 0.46 - 0.7 * t;  // side lobes: parting -> over the temple -> behind the ear -> tie
          const pts = k === 0 ? [[sx * 0.025, 0.13, 0.36], P(sx * 0.28, -0.08, 1.04), P(sx * 0.85, -0.2, 1.04), P(sx * 1.45, -0.36, 1.04)]
            : [[sx * 0.025, 0.14, z0], P(sx * (0.4 + 0.5 * t), 0.02, 1.03), P(sx * (1.2 + 0.4 * t), -0.28 + 0.06 * t, 1.04)];
          lobe([...pts, P(sx * (2.25 + 0.2 * t), -0.5 + 0.05 * t, 1.03), [tie[0] + sx * 0.12, tie[1] + 0.04, tie[2] + 0.06]], 0.17, 0.5); }
        for (let k = 0; k < 3; k++) lobe([[sx * 0.025, 0.13, -0.22 - k * 0.1], P(sx * (2.45 + 0.24 * k), -0.02 - 0.06 * k, 1.03), [tie[0] + sx * 0.05, tie[1] + 0.08, tie[2] - 0.02]], 0.16, 0.5);
        if (hair.strands) lobe([[sx * 0.4, -0.06, 0.52], [sx * 0.54, -0.36, 0.5], [sx * 0.5, -0.72, 0.46]], 0.05, 0.6, S.leaf);  // face-framing strands
      }
      if (style === "bun") {
        add.push(S.ellipsoid(W([tie[0], tie[1], tie[2] - 0.06]), [X * 0.25, Y * 0.2, Z * 0.18]));
        for (let c = 0; c < 3; c++) { const pts = []; for (let q = 0; q <= 6; q++) { const a = c * 2.1 + q * 0.55, rr = 0.19 - q * 0.012; pts.push([tie[0] + Math.cos(a) * rr, tie[1] + Math.sin(a) * rr * 0.85, tie[2] - 0.13 - q * 0.012]); }
          lobe(pts, 0.085, 0.85, band, [0, 0, -1]); }
      } else {
        add.push(S.ellipsoid(W(tie), [X * 0.12, Y * 0.1, Z * 0.1]));
        for (let c = 0; c < 3; c++) { const dx = (c - 1) * 0.07; lobe([[tie[0] + dx * 0.5, tie[1], tie[2] - 0.04], [tie[0] + dx, tie[1] - 0.3, tie[2] - 0.2], [tie[0] + dx * 1.3, tie[1] - 0.7, tie[2] - 0.16], [tie[0] + dx * 1.2, tie[1] - 0.95, tie[2] - 0.08]], 0.12, 0.6, S.leaf, [0, 0, -1]); }
      }
      return { f: S.field({ add, k: X * 0.012 }), cavity: 0.6 };
    }
    case "bob":
    case "long": {  // parting, face left open; lobes fall from the crown to the chin (bob) or past the shoulders (long), ends curl in
      const L = style === "bob" ? 0.95 : 1.55, pz = hair.part === "centre" ? 0 : 0.12;
      base(-0.1, 0.3, -0.1, -0.2);
      const n = 14;
      for (let i = 0; i < n; i++) { const ax0 = -Math.PI + ((i + 0.5) / n) * Math.PI * 2, s2 = Math.sign(ax0) || 1, a = Math.abs(ax0);
        const ax = s2 * (0.85 + (a / Math.PI) * (Math.PI - 0.85)), rim = -(L - (a < 1.2 ? 0.12 : 0) + j(0.06)), front = a < 1.2;
        lobe([[pz + s2 * 0.03, 0.1, front ? 0.36 : -0.1], front ? P(s2 * (0.35 + a * 0.3), -0.04, 1.03) : P(ax * 0.8, 0.08, 0.85), P(ax, -0.2, 1.12), P(ax, rim * 0.6, 1.16), P(ax, rim, 1.1), P(ax, rim - 0.02, 0.96)], 0.17 + j(0.02), 0.55); }
      return { f: S.field({ add, k: X * 0.012 }), cavity: 0.6 };
    }
  }
  return null;
}
