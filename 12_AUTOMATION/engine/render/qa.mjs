// Physical QA in plain Node: builds the scene graph (no WebGL, no browser, no frames drawn), steps it through time and
// checks penetrations, held props, feet and prop collisions (src/qa/PhysicsQA.js). Writes <out>.json + <out>.md.
// Usage: node render/qa.mjs --scene <scene.json> [--out dir/name] [--every 4] [--tol 0.03]
// Exit code: 0 clean, 1 blocking issues (in-view errors that are not in spec.qa.allow), 2 crash.
import fs from "node:fs";
import path from "node:path";

import "./nodeShim.mjs";  // canvas/document stand-in so the scene graph builds in plain Node

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]?.startsWith("--") || arr[i + 1] === undefined ? "1" : arr[i + 1]]] : acc), []));
if (!args.scene) { console.error("--scene is required"); process.exit(2); }
try {
  const { Engine } = await import("../src/engine.js");
  const { runQA, reportMarkdown } = await import("../src/qa/PhysicsQA.js");
  const scenePath = path.resolve(args.scene), spec = JSON.parse(fs.readFileSync(scenePath, "utf8"));
  const fps = parseInt(args.fps || spec.fps || 30, 10);
  const e = new Engine();
  e.buildScene(spec, { mode: "raster", width: spec.width || 1080, height: spec.height || 1920, fps });
  const r = runQA(e, { every: parseInt(args.every || "4", 10), tol: args.tol ? parseFloat(args.tol) : undefined });
  const out = path.resolve(args.out || path.join(path.dirname(scenePath), "qa", path.basename(scenePath, ".json")));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out + ".json", JSON.stringify(r, null, 1)); fs.writeFileSync(out + ".md", reportMarkdown(r));
  for (const g of r.groups.filter((x) => x.blocking || args.all)) console.log(`${g.blocking ? "BLOCK" : g.allowed ? "allow" : g.inView ? g.severity : "hidden"} ${g.kind} ${g.a}.${g.part} x ${g.b} t ${g.static ? "static" : `${g.t0}-${g.t1}`} depth ${g.maxDepth} at ${g.at?.join(",") ?? ""} ${g.note || ""}`);
  console.log(JSON.stringify({ scene: r.scene, blocking: r.blocking, groups: r.groups.length, report: out + ".md" }));
  process.exit(r.blocking ? 1 : 0);
} catch (err) { console.error(err); process.exit(2); }
