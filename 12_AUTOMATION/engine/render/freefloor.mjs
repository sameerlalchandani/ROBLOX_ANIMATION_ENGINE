// Free-floor map (13 Dec): where a person can stand in a set without touching furniture. Builds the set's world alone,
// samples a 0.25 m grid and keeps points whose standing cylinder (radius r, 0.1-1.5 m up) clears every solid mesh's
// bounding box (floors, rugs and other flat ground skipped). The story planner snaps marks and walk targets to these.
// Usage: node render/freefloor.mjs --world world.json [--r 0.42] [--x -4,4] [--z -3,4]   -> prints {"free": [[x,y,z],...]}
import fs from "node:fs";
import "./nodeShim.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
try {
  const THREE = await import("three");
  const { Engine } = await import("../src/engine.js");
  const world = JSON.parse(fs.readFileSync(args.world, "utf8"));
  const spec = { id: "FREEFLOOR", fps: 30, width: 270, height: 480, duration: 0.1, world, characters: [], performance: {}, camera: { shots: [{ start: 0, end: 0.1, kind: "static", from: [0, 1.6, 6], lookAt: [0, 1, 0], fov: 40 }] } };
  const e = new Engine(); e.buildScene(spec, { mode: "raster", width: 270, height: 480, fps: 30 }); e.stepTo(0); e.scene.updateMatrixWorld(true);
  const r = +(args.r || 0.42), [x0, x1] = (args.x || "-4.5,4.5").split(",").map(Number), [z0, z1] = (args.z || "-3.5,4.5").split(",").map(Number);
  const boxes = [];
  e.world.group.traverse((m) => {
    if (!m.isMesh || !m.visible || m.isInstancedMesh) return;
    const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3());
    if (sz.y < 0.06 && b.max.y < 0.2) return;  // floors, rugs, road paint
    if (b.min.y > 1.5 || b.max.y < 0.1) return;  // ceiling, overhead lights, flat ground
    if (sz.x > 30 || sz.z > 30) return;  // the ground plane, the sea
    boxes.push(b);
  });
  // the floor height under a point (pavements are raised): highest flat top below 0.3 m
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), solids = []; e.world.group.traverse((m) => { if (m.isMesh && m.visible) solids.push(m); });
  const free = [];
  for (let x = x0; x <= x1 + 1e-6; x += 0.25) for (let z = z0; z <= z1 + 1e-6; z += 0.25) {
    const hit = boxes.some((b) => x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z && b.max.y > 0.1 && b.min.y < 1.5 && !(b.max.y < 0.3 && b.getSize(new THREE.Vector3()).x > 3));
    if (hit) continue;
    ray.set(new THREE.Vector3(x, 0.6, z), down); const h = ray.intersectObjects(solids, false).find((i) => i.point.y < 0.4);
    if (!h) continue;  // no floor here (outside the room)
    free.push([+x.toFixed(2), +h.point.y.toFixed(2), +z.toFixed(2)]);
  }
  console.log(JSON.stringify({ free }));
  process.exit(0);
} catch (err) { console.error(err); process.exit(2); }
