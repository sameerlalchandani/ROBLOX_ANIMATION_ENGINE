// Cast gate (12 Dec): run before any scene render. Builds every distinct character in the given scenes in plain Node and
// lints it against the toy-quality defaults (sculpted claw hands, sculpted hair, classic face), then renders a close-up
// sheet per character (head front, head 3/4, head back, hand, full body) so a person or a model can judge them in one look.
// Usage: node render/castcheck.mjs --scenes a.json,b.json [--out dir] [--no-render]
// Exit code: 0 clean, 1 lint failures (the sheet is still written), 2 crash.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import "./nodeShim.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]?.startsWith("--") || arr[i + 1] === undefined ? "1" : arr[i + 1]]] : acc), []));
if (!args.scenes) { console.error("--scenes a.json,b.json is required"); process.exit(2); }
try {
  const { Character } = await import("../src/characters/CharacterGenerator.js");
  const { SCULPTED } = await import("../src/characters/hairSculpt.js");
  const files = args.scenes.split(",").map((f) => path.resolve(f));
  const out = path.resolve(args.out || path.join(path.dirname(files[0]), "castcheck"));
  fs.mkdirSync(out, { recursive: true });
  // distinct characters: same id with a different look (e.g. a wet variant) counts separately
  const cast = new Map();
  for (const f of files) for (const c of JSON.parse(fs.readFileSync(f, "utf8")).characters || []) {
    const key = c.id + ":" + JSON.stringify([c.hair, c.outfit, c.face, c.hands, c.body, c.skin]).length;
    if (!cast.has(key)) cast.set(key, { cfg: c, scenes: [path.basename(f, ".json")] }); else cast.get(key).scenes.push(path.basename(f, ".json"));
  }
  const rows = [];
  for (const [, { cfg, scenes }] of cast) {
    const issues = [], ch = new Character(cfg);
    if (!ch.handSets || !ch.handSets.claw.length) issues.push("FAIL hands: not the sculpted claw (old finger/box hands; drop `hands: \"fingers\"` or the non-toy body)");
    if (cfg.hands === "block") issues.push("warn hands: forced block hands");
    const hs = cfg.hair?.style;
    if (hs && hs !== "bald" && !(SCULPTED.has(hs) && cfg.hair.sculpt !== false)) issues.push(`FAIL hair: style "${hs}" is not sculpted (use one of ${[...SCULPTED].join(", ")})`);
    if (cfg.face?.style !== "classic") issues.push(`warn face: style "${cfg.face?.style ?? "dynamic"}" (classic is the trained look)`);
    if (cfg.face?.thinBrows || cfg.face?.oldMouth) issues.push("warn face: old brows/mouth requested");
    rows.push({ id: cfg.id, name: cfg.name, scenes, issues });
  }
  const fails = rows.filter((r) => r.issues.some((i) => i.startsWith("FAIL")));
  const md = ["# Cast check", "", `${rows.length} characters, ${fails.length} failing`, "", "| id | scenes | issues |", "|---|---|---|",
    ...rows.map((r) => `| ${r.id} | ${r.scenes.join(" ")} | ${r.issues.join("<br>") || "ok"} |`)].join("\n");
  fs.writeFileSync(path.join(out, "castcheck.md"), md + "\n");
  for (const r of rows) console.log(`${r.issues.some((i) => i.startsWith("FAIL")) ? "FAIL" : "ok  "} ${r.id} ${r.issues.join(" | ")}`);
  if (!args["no-render"]) {
    // one studio scene: characters lined up 3 m apart, 5 one-second shots each
    const chars = [], perf = {}, shots = [], rel = (id, part, off) => ({ rel: `${id}.${part}`, offset: off, frame: "world" });
    [...cast.values()].forEach(({ cfg }, i) => {
      const id = `C${i}`; chars.push({ ...cfg, id });
      perf[id] = { path: [{ t: 0, at: [i * 3, 0, 0], facing: 0 }], face: [{ t: 0, expr: "surprised", intensity: 0.8 }], noAutoListen: true, actions: [{ clip: "wave", start: 0, end: 999, params: { side: "R" } }] };
      const t0 = i * 5, st = (k, from, part, fov) => ({ start: t0 + k, end: t0 + k + 1, kind: "static", from: rel(id, part, from), lookAt: rel(id, part, [0, 0, 0]), fov, handheld: 0, dof: { enabled: false } });
      shots.push(st(0, [0, 0.05, 1.2], "head", 30), st(1, [0.95, 0.15, 0.75], "head", 30), st(2, [-0.4, 0.25, -1.2], "head", 30), st(3, [0.5, 0.1, 0.6], "handR", 32), st(4, [0, 0.2, 3.6], "chest", 36));
    });
    // expression strip (12 Dec): the first character through the core emotions, two rows of head-front closeups, so a
    // mouth that reads wrong (a grin while crying, a smile while scared) is caught before any scene render
    const EXPR = ["neutral", "happy", "joy", "sad", "crying", "scared", "shocked", "surprised", "angry", "determined"];
    { const base = [...cast.values()][0]?.cfg, k0 = shots.length, x = cast.size * 3;
      if (base) { chars.push({ ...base, id: "FX" });
        perf.FX = { path: [{ t: 0, at: [x, 0, 0], facing: 0 }], noAutoListen: true, face: EXPR.map((e, k) => ({ t: k0 + k, expr: e, intensity: 1 })), gaze: [{ t: 0, target: "camera" }] };
        EXPR.forEach((e, k) => shots.push({ start: k0 + k, end: k0 + k + 1, kind: "static", from: rel("FX", "head", [0, 0.05, 1.2]), lookAt: rel("FX", "head", [0, 0, 0]), fov: 30, handheld: 0, dof: { enabled: false } })); } }
    const n = shots.length, spec = { id: "castcheck", fps: 30, width: 1080, height: 1920, duration: n, world: { template: "studio", lighting: "interior" }, grade: {}, characters: chars, performance: perf, camera: { shots } };
    const sp = path.join(out, "castcheck_scene.json"); fs.writeFileSync(sp, JSON.stringify(spec));
    const stills = Array.from({ length: n }, (_, k) => k * 30 + 15).join(",");
    const r = spawnSync(process.execPath, [path.join(HERE, "render.mjs"), "--scene", sp, "--stills", stills, "--stills-dir", path.join(out, "frames"), "--scale", "0.5"], { stdio: "inherit", timeout: 20 * 60 * 1000 });
    if (r.status !== 0) throw new Error(r.error?.code === "ETIMEDOUT" ? "castcheck render timed out after 20 min" : "castcheck render failed");
    const py = `import sys,glob\nfrom PIL import Image\nfs=sorted(glob.glob(sys.argv[1]+'/frame_*.png'))\nW,H=240,300\nrows=(len(fs)+4)//5\nc=Image.new('RGB',(W*5,H*rows),'white')\nfor i,f in enumerate(fs):\n  im=Image.open(f).convert('RGB'); w,h=im.size; im=im.crop((0,int(h*0.12),w,int(h*0.12)+int(w*1.25))).resize((W,H)); c.paste(im,((i%5)*W,(i//5)*H))\nc.save(sys.argv[2],quality=88)\n`;
    const pr = spawnSync("python", ["-c", py, path.join(out, "frames"), path.join(out, "castcheck_sheet.jpg")], { stdio: "inherit" });
    if (pr.status !== 0) throw new Error("sheet compose failed");
    console.log(`sheet: ${path.join(out, "castcheck_sheet.jpg")} (rows = characters; columns = head front, 3/4, back, hand, body; last two rows = expressions ${EXPR.join(", ")})`);
  }
  console.log(JSON.stringify({ characters: rows.length, failing: fails.length, report: path.join(out, "castcheck.md") }));
  process.exit(fails.length ? 1 : 0);
} catch (err) { console.error(err); process.exit(2); }
