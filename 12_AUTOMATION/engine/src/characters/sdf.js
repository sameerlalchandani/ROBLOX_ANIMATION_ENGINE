// Signed-distance sculpting kit (12 Dec): smooth one-piece parts (claw hands, clumped hair) built from primitives that
// melt into each other (smooth union), meshed with marching cubes and shaded with normals taken from the field gradient,
// so a part reads as one sculpted plastic piece rather than boxes stuck together. Optional cavity shading darkens the
// grooves between hair clumps (vertex colours), which is what gives the reference hair its depth.
import * as THREE from "three";
import { edgeTable, triTable } from "three/addons/objects/MarchingCubes.js";

// ---------- primitives: each is {d(x,y,z), box:[minx,miny,minz,maxx,maxy,maxz]} ----------
export function sphere(c, r) {
  return { d: (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r, box: [c[0] - r, c[1] - r, c[2] - r, c[0] + r, c[1] + r, c[2] + r] };
}
export function ellipsoid(c, r) {
  return { d: (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], e = (z - c[2]) / r[2]; const k0 = Math.hypot(a, b, e); const k1 = Math.hypot(a / r[0], b / r[1], e / r[2]); return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; },
    box: [c[0] - r[0], c[1] - r[1], c[2] - r[2], c[0] + r[0], c[1] + r[1], c[2] + r[2]] };
}
// round cone (tapered capsule) between a (radius ra) and b (radius rb): Inigo Quilez's exact distance
export function cone(a, b, ra, rb) {
  const ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  const d = (x, y, z) => {
    const pa = [x - a[0], y - a[1], z - a[2]], yy = pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2], zz = yy - l2;
    const xv = [pa[0] * l2 - ba[0] * yy, pa[1] * l2 - ba[1] * yy, pa[2] * l2 - ba[2] * yy], x2 = xv[0] ** 2 + xv[1] ** 2 + xv[2] ** 2, y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
  };
  const m = Math.max(ra, rb);
  return { d, box: [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.min(a[2], b[2]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, Math.max(a[2], b[2]) + m] };
}
// rounded box centred at c with half extents h and corner radius r (axis aligned)
export function rbox(c, h, r) {
  return { d: (x, y, z) => { const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; },
    box: [c[0] - h[0], c[1] - h[1], c[2] - h[2], c[0] + h[0], c[1] + h[1], c[2] + h[2]] };
}
// C ring (capped torus) in the y-z plane: ring radius R, tube t, the gap (gapDeg) faces -y; flat: x squash (<1 = thinner)
export function claw(c, R, t, gapDeg, flat = 1) {
  const an = Math.PI - (gapDeg * Math.PI) / 360, sc = [Math.sin(an), Math.cos(an)];
  return { d: (x, y, z) => {
    const px = Math.abs(z - c[2]), py = y - c[1], pz = (x - c[0]) / flat;
    const k = sc[1] * px > sc[0] * py ? px * sc[0] + py * sc[1] : Math.hypot(px, py);
    return (Math.sqrt(Math.max(px * px + py * py + pz * pz + R * R - 2 * R * k, 0)) - t) * Math.min(1, flat);
  }, box: [c[0] - t, c[1] - R - t, c[2] - R - t, c[0] + t, c[1] + R + t, c[2] + R + t] };
}

// vertical capped cylinder centred at c (radius r, half height h, edge rounding rr)
export function cyl(c, r, h, rr) {
  return { d: (x, y, z) => { const qx = Math.hypot(x - c[0], z - c[2]) - r + rr, qy = Math.abs(y - c[1]) - h + rr; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr; },
    box: [c[0] - r, c[1] - h, c[2] - r, c[0] + r, c[1] + h, c[2] + r] };
}

// REF_022 claw hand: a flat C ring in the y-z plane (axis x), rounded-square cross-section (radial half-thickness tr,
// axial half-width ta, corner rounding rr), its gap (gapDeg) facing -y with flat, softly rounded cut ends
export function clawRect(c, R, tr, ta, rr, gapDeg) {
  const g = (gapDeg * Math.PI) / 360;
  return { d: (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2], rho = Math.hypot(py, pz);
    const qx = Math.abs(rho - R) - tr + rr, qy = Math.abs(px) - ta + rr;
    const ring = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr;
    const th = Math.abs(Math.atan2(pz, -py)), cut = (g - th) * Math.max(rho, R * 0.5);
    return -smin(-ring, -cut, rr * 1.2);
  }, box: [c[0] - ta, c[1] - R - tr, c[2] - R - tr, c[0] + ta, c[1] + R + tr, c[2] + R + tr] };
}

// a lock of hair: a chain of round cones along a Catmull-Rom path through pts, radius r0 at the root to r1 at the tip
export function lock(pts, r0, r1, seg = 7) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const P = curve.getPoints(seg), parts = [];
  for (let i = 0; i < seg; i++) {
    const u0 = i / seg, u1 = (i + 1) / seg, rad = (u) => r0 + (r1 - r0) * Math.pow(u, 0.85);
    parts.push(cone(P[i].toArray(), P[i + 1].toArray(), rad(u0), rad(u1)));
  }
  return parts;
}

// a ribbon lock (12 Dec, ref hair = flat swept locks with sharp tips): like lock(), but each segment is flattened along
// the surface normal nrm(p) -> [nx,ny,nz] (thickness th*width), so the lock lies on the head as a wide, thin blade
export function ribbon(pts, w0, w1, th, nrm, seg = 9, prof = null) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const P = curve.getPoints(seg), parts = [], K = 1 / th;
  for (let i = 0; i < seg; i++) {
    const u0 = i / seg, u1 = (i + 1) / seg, rad = prof ? (u) => Math.max(w1, w0 * prof(u)) : (u) => w0 + (w1 - w0) * Math.pow(u, 0.9);
    const a = P[i].toArray(), b = P[i + 1].toArray(), c = cone(a, b, rad(u0), rad(u1));
    const t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const n = new THREE.Vector3(...(typeof nrm === "function" ? nrm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]) : nrm)); n.addScaledVector(t, -n.dot(t));
    if (n.lengthSq() < 1e-6) n.set(0, 0, 1).addScaledVector(t, -t.z); n.normalize();
    const sK = K - 1, sq = Math.sqrt(K);
    parts.push({ d: (x, y, z) => { const dn = (x - a[0]) * n.x + (y - a[1]) * n.y + (z - a[2]) * n.z; return c.d(x + n.x * dn * sK, y + n.y * dn * sK, z + n.z * dn * sK) / sq; }, box: c.box });
  }
  return parts;
}

// a swept hair blade (12 Dec): one smooth surface along a curve, elliptical cross-section w wide (half) by w*th thick,
// width following prof(u) (0 root .. 1 tip), flattened along nrm (function of point, or a fixed vector). No beading.
export function blade(pts, w, th, nrm, prof, n = 48) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const P = [], T = [], N = [], Bn = [], R = [], K = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = curve.getPoint(u), t = curve.getTangent(u).normalize();
    const nv = new THREE.Vector3(...(typeof nrm === "function" ? nrm(p.toArray()) : nrm)); nv.addScaledVector(t, -nv.dot(t));
    if (nv.lengthSq() < 1e-8) nv.set(0, 0, 1).addScaledVector(t, -t.z); nv.normalize();
    P.push(p); T.push(t); N.push(nv); Bn.push(new THREE.Vector3().crossVectors(t, nv)); R.push(Math.max(w * prof(u), 1e-5)); K.push(w * th * (0.45 + 0.55 * prof(u)) + 1e-5);
  }
  let box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  P.forEach((p, i) => { box = [Math.min(box[0], p.x - R[i]), Math.min(box[1], p.y - R[i]), Math.min(box[2], p.z - R[i]), Math.max(box[3], p.x + R[i]), Math.max(box[4], p.y + R[i]), Math.max(box[5], p.z + R[i])]; });
  const d = (x, y, z) => {
    let best = Infinity, bi = 0, bt = 0;
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[i + 1], ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, L = ex * ex + ey * ey + ez * ez;
      let t = L > 0 ? ((x - a.x) * ex + (y - a.y) * ey + (z - a.z) * ez) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - a.x - ex * t, dy = y - a.y - ey * t, dz = z - a.z - ez * t, q = dx * dx + dy * dy + dz * dz;
      if (q < best) { best = q; bi = i; bt = t; }
    }
    const a = P[bi], b = P[bi + 1], lp = (A, B2) => A + (B2 - A) * bt;
    const qx = lp(a.x, b.x), qy = lp(a.y, b.y), qz = lp(a.z, b.z), vx = x - qx, vy = y - qy, vz = z - qz;
    const nn = N[bi], nb = N[bi + 1], bb = Bn[bi], b2 = Bn[bi + 1], tt = T[bi], t2 = T[bi + 1];
    const an = vx * lp(nn.x, nb.x) + vy * lp(nn.y, nb.y) + vz * lp(nn.z, nb.z), ab = vx * lp(bb.x, b2.x) + vy * lp(bb.y, b2.y) + vz * lp(bb.z, b2.z);
    const al = vx * lp(tt.x, t2.x) + vy * lp(tt.y, t2.y) + vz * lp(tt.z, t2.z);
    const r = lp(R[bi], R[bi + 1]), k = lp(K[bi], K[bi + 1]), m = Math.min(r, k);
    const dc = (Math.hypot(ab / r, an / k) - 1) * m;
    const end = (bi === 0 && bt === 0) || (bi === n - 1 && bt === 1);
    return end ? Math.hypot(Math.max(dc, 0), al) + Math.min(dc, 0) : dc;
  };
  return { d, box };
}

// leaf profile for hair blades: full width near the root, swelling a little, then tapering to a sharp point
export const leaf = (u) => (0.75 + 0.25 * Math.sin(Math.min(u / 0.3, 1) * Math.PI / 2)) * (u < 0.5 ? 1 : Math.pow(Math.cos(((u - 0.5) / 0.5) * Math.PI / 2), 0.85));
// wrap a field (e.g. a carved base) as a primitive so it can join a larger union
export const asPrim = (f) => ({ d: f, box: f.box });

// ---------- combining ----------
// polynomial smooth min: k = blend width (0 = hard union)
export function smin(a, b, k) { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }

// scene: {add: [...prims], k (blend), sub: [...prims], subK}: union of add, then carve sub. Returns f(x,y,z).
export function field({ add, k = 0.01, sub = [], subK = 0.005 }) {
  const far = Math.max(k, subK) * 4 + 0.02;
  const near = (p, x, y, z) => x > p.box[0] - far && x < p.box[3] + far && y > p.box[1] - far && y < p.box[4] + far && z > p.box[2] - far && z < p.box[5] + far;
  const f = (x, y, z) => {
    let d = far;
    for (const p of add) if (near(p, x, y, z)) d = smin(d, p.d(x, y, z), k);
    for (const p of sub) if (near(p, x, y, z)) d = -smin(-d, p.d(x, y, z), subK);
    return d;
  };
  const box = add.reduce((b, p) => [Math.min(b[0], p.box[0]), Math.min(b[1], p.box[1]), Math.min(b[2], p.box[2]), Math.max(b[3], p.box[3]), Math.max(b[4], p.box[4]), Math.max(b[5], p.box[5])], [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  f.box = box; return f;
}

// ---------- meshing ----------
const C = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
const cache = new Map();

// f: field; cell: grid spacing; opts.cavity (0..1): darken grooves (vertex colours); opts.key: cache key
export function meshField(f, cell, opts = {}) {
  if (opts.key && cache.has(opts.key)) return cache.get(opts.key);
  const pad = cell * 2, b = f.box, o = [b[0] - pad, b[1] - pad, b[2] - pad];
  const nx = Math.ceil((b[3] - b[0] + 2 * pad) / cell) + 1, ny = Math.ceil((b[4] - b[1] + 2 * pad) / cell) + 1, nz = Math.ceil((b[5] - b[2] + 2 * pad) / cell) + 1;
  const V = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  // narrow band: sample a 4x coarser grid first; fine cells far from the surface take the coarse value (sign is all that matters there)
  const cx = Math.ceil(nx / 4) + 1, cy = Math.ceil(ny / 4) + 1, cz = Math.ceil(nz / 4) + 1, V0 = new Float32Array(cx * cy * cz), c4 = cell * 4, band = c4 * 1.6;
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) V0[(k * cy + j) * cx + i] = f(o[0] + i * c4, o[1] + j * c4, o[2] + k * c4);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = V0[(Math.round(k / 4) * cy + Math.round(j / 4)) * cx + Math.round(i / 4)];
    V[id(i, j, k)] = Math.abs(c) > band ? c : f(o[0] + i * cell, o[1] + j * cell, o[2] + k * cell);
  }
  const pos = [], idx = [], vmap = new Map();
  const vert = (i, j, k, e) => {
    const [a, c] = E[e], A = C[a], B = C[c];
    const ia = [i + A[0], j + A[1], k + A[2]], ib = [i + B[0], j + B[1], k + B[2]];
    const ga = id(...ia), gb = id(...ib), key = ga < gb ? ga * 4 + (ib[0] - ia[0]) + 2 * (ib[1] - ia[1]) + 3 * (ib[2] - ia[2]) : gb * 4 + (ia[0] - ib[0]) + 2 * (ia[1] - ib[1]) + 3 * (ia[2] - ib[2]);
    let v = vmap.get(key); if (v !== undefined) return v;
    const va = V[ga], vb = V[gb], t = va / (va - vb);
    pos.push(o[0] + (ia[0] + (ib[0] - ia[0]) * t) * cell, o[1] + (ia[1] + (ib[1] - ia[1]) * t) * cell, o[2] + (ia[2] + (ib[2] - ia[2]) * t) * cell);
    v = pos.length / 3 - 1; vmap.set(key, v); return v;
  };
  const ev = new Array(12);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let ci = 0;
    for (let c = 0; c < 8; c++) if (V[id(i + C[c][0], j + C[c][1], k + C[c][2])] < 0) ci |= 1 << c;
    const em = edgeTable[ci]; if (!em) continue;
    for (let e = 0; e < 12; e++) if (em & (1 << e)) ev[e] = vert(i, j, k, e);
    for (let t = ci * 16; triTable[t] !== -1; t += 3) idx.push(ev[triTable[t]], ev[triTable[t + 1]], ev[triTable[t + 2]]);
  }
  // normals from the field gradient (smooth by construction), then fix each triangle's winding to face outward
  const n = new Float32Array(pos.length), h = cell * 0.5;
  for (let v = 0; v < pos.length; v += 3) {
    const x = pos[v], y = pos[v + 1], z = pos[v + 2];
    let gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h); const L = Math.hypot(gx, gy, gz) || 1;
    n[v] = gx / L; n[v + 1] = gy / L; n[v + 2] = gz / L;
  }
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b2, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
    const ux = pos[b2] - pos[a], uy = pos[b2 + 1] - pos[a + 1], uz = pos[b2 + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    if (fx * (n[a] + n[b2] + n[c]) + fy * (n[a + 1] + n[b2 + 1] + n[c + 1]) + fz * (n[a + 2] + n[b2 + 2] + n[c + 2]) < 0) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(idx);
  // cavity: sample the field a little way out along the normal; in a groove the surface is close on the other side too,
  // so the sampled distance is short of the step -> darker. Stored as vertex colour (1 = open, lower = crevice).
  if (opts.cavity) {
    const col = new Float32Array(pos.length), steps = [0.6, 1.4, 2.6].map((s) => s * (opts.cavityDist ?? cell * 3));
    for (let v = 0; v < pos.length; v += 3) {
      let occ = 0;
      for (const s of steps) { const d = f(pos[v] + n[v] * s, pos[v + 1] + n[v + 1] * s, pos[v + 2] + n[v + 2] * s); occ += Math.max(0, (s - d) / s); }
      const c = 1 - opts.cavity * Math.min(1, occ / steps.length * 1.6);
      col[v] = col[v + 1] = col[v + 2] = c;
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  }
  g.computeBoundingSphere(); g.computeBoundingBox();
  if (opts.key) cache.set(opts.key, g);
  return g;
}
