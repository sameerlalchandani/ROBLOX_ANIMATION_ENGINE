// Shared camera measures (13 Dec), used by the shot gate (shotcheck.mjs) and the auto camera (autoframe.mjs), so the tool
// that places a camera and the tool that judges it agree. All measures pose e.camera themselves.
//   faceScore(c, camPos, look) 0..1 readability of c's face (angle to lens, occlusion by set/people/own hair, in frame)
//   clutter(camPos, look, subjDist, ids)  share of the frame hit by set pieces or bystanders in the near 55% of the distance
//   coverage(camPos, look, subjDist, ids) share of the frame hidden up to the subject's depth (floors ignored)
import { computeBoundsTree, acceleratedRaycast } from "three-mesh-bvh";

export function makeVision(THREE, e) {
  // speed (13 Dec): BVH raycasts. Every ray used to test every triangle of the set and the cast (sculpted hair is dense);
  // a bounds tree per geometry, built on first hit, makes the auto camera and the shot gate several times faster.
  if (!THREE.Mesh.prototype._bvhPatched) {
    THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
    const accel = acceleratedRaycast, plain = THREE.Mesh.prototype.raycast;
    THREE.Mesh.prototype.raycast = function (rc, out) {
      const g = this.geometry; if (this.isSkinnedMesh || this.morphTargetInfluences || !g?.attributes?.position) return plain.call(this, rc, out);
      if (!g.boundsTree) { try { g.computeBoundsTree(); } catch { return plain.call(this, rc, out); } }
      return accel.call(this, rc, out);
    };
    THREE.Mesh.prototype._bvhPatched = true;
  }
  const cam = e.camera, ray = new THREE.Raycaster();
  // 13 Dec: stepTo poses bones and props but leaves world matrices stale until a render; raycasts then test where
  // people stood at build time (a head in front of the lens went unseen). Every step now refreshes the whole scene.
  if (!e._visionSync) { const step = e.stepTo.bind(e); e.stepTo = (t) => { const r = step(t); e.scene?.updateMatrixWorld?.(true); return r; }; e._visionSync = true; }
  const seeThru = (m) => { for (let x = m; x; x = x.parent) if (/rain|glass|dust|grass|mote|rainbow|fog|cloud/i.test(x.name || "")) return true; const mm = Array.isArray(m.material) ? m.material[0] : m.material; return !!mm?.transparent || (mm?.transmission ?? 0) > 0.2; };
  const allSolids = []; e.world.group.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && m.visible !== false && !seeThru(m)) allSolids.push(m); });
  let solids = allSolids;
  // focus(centre, radius): only test set pieces whose bounds come within radius of centre (an order of magnitude faster in big sets)
  const bs = new Map();
  const focus = (centre, radius) => {
    if (!centre) { solids = allSolids; return; }
    solids = allSolids.filter((m) => { let b = bs.get(m); if (!b) { m.geometry.computeBoundingSphere?.(); m.updateWorldMatrix(true, false); b = m.geometry.boundingSphere ? m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld) : null; bs.set(m, b); } return !b || b.center.distanceTo(centre) - b.radius < radius; });
  };
  const meshCache = new Map();
  const charMeshes = (c) => { if (!meshCache.has(c)) { const out = []; c.root.traverse((m) => { if (m.isMesh) out.push(m); }); meshCache.set(c, out); } return meshCache.get(c); };
  const pose = (camPos, look) => { cam.position.copy(camPos); cam.lookAt(look); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); };
  const headCenter = (c) => { c.joints.head.updateWorldMatrix(true, false); return new THREE.Vector3(0, c.dims.hh / 2, 0).applyMatrix4(c.joints.head.matrixWorld); };
  const headFwd = (c) => new THREE.Vector3(0, 0, 1).transformDirection(c.joints.head.matrixWorld);
  function grid(camPos, look, far, blockers, floorsCount) {
    pose(camPos, look); let n = 0, hit = 0;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 11; j++) {  // odd grid: a pole down the centre line is sampled
      const v = new THREE.Vector3(-0.9 + (1.8 * i) / 6, -0.9 + (1.8 * j) / 10, 0.5).unproject(cam).sub(camPos).normalize();
      ray.set(camPos, v); ray.far = far; n++;
      const h = ray.intersectObjects(blockers, false)[0];
      if (h && (floorsCount || !(h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > 0.7))) hit++;
    }
    return hit / n;
  }
  const blockersFor = (ids) => [...solids, ...e.characters.filter((c) => !ids.includes(c.id)).flatMap(charMeshes)];
  const clutter = (camPos, look, subjDist, ids = []) => grid(camPos, look, subjDist * 0.55, blockersFor(ids), true);
  const coverage = (camPos, look, subjDist, ids = []) => grid(camPos, look, subjDist * 0.95, blockersFor(ids), false);
  function faceScore(c, camPos, look, edge = [0.8, 0.85]) {
    pose(camPos, look);
    const k = c.root.scale.x || 1, hh = c.dims.hh * k, hc = headCenter(c);
    const ndc = hc.clone().project(cam); if (ndc.z > 1 || Math.abs(ndc.x) > edge[0] || Math.abs(ndc.y) > edge[1]) return 0;
    const fwd = headFwd(c), toCam = camPos.clone().sub(hc).normalize();
    const ang = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(fwd.dot(toCam), -1, 1)));
    const own = charMeshes(c), others = [...solids, ...e.characters.filter((x) => x !== c).flatMap(charMeshes)];
    const right = new THREE.Vector3(1, 0, 0).transformDirection(c.joints.head.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(c.joints.head.matrixWorld);
    const face = hc.clone().addScaledVector(fwd, c.dims.hd * k * 0.5); let hid = 0;
    for (const [a, b] of [[0, -0.05], [-0.25, 0.08], [0.25, 0.08], [0, -0.25], [0, 0.2]]) {
      const p = face.clone().addScaledVector(right, a * c.dims.hw * k).addScaledVector(up, b * hh), d = p.clone().sub(camPos), L = d.length();
      ray.set(camPos, d.normalize()); ray.far = L - 0.03; const h0 = ray.intersectObjects([...others, ...own], false)[0]; if (h0 && h0.distance < L - 0.08) hid++;
    }
    ray.set(camPos, hc.clone().sub(camPos).normalize()); ray.far = 0.25; if (ray.intersectObjects(solids, false).length) return 0;  // camera inside the set
    return ang > 60 ? 0 : Math.max(0, 1 - ang / 75) * (1 - hid / 5);
  }
  // head height on screen as a share of the frame height, from a posed camera
  function headFrac(c, camPos, look) {
    pose(camPos, look); const k = c.root.scale.x || 1, hc = headCenter(c);
    const t = hc.clone().add(new THREE.Vector3(0, c.dims.hh * k / 2, 0)).project(cam), b = hc.clone().add(new THREE.Vector3(0, -c.dims.hh * k / 2, 0)).project(cam);
    return Math.abs(t.y - b.y) / 2;
  }
  return { cam, ray, get solids() { return solids; }, focus, charMeshes, pose, headCenter, headFwd, clutter, coverage, faceScore, headFrac };
}
