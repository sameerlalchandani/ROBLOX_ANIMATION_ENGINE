// Shot gate (12 Dec): camera grammar QA in plain Node, no frames drawn. For every shot it samples three moments and
// measures each subject's face: in frame, angle to camera (front / profile / back of head), size on screen and how much
// of it is hidden by the set or other people. A shot that frames people must show at least one readable face, unless the
// shot says it is deliberately a back view (shot.intent "back" | "ots" | "insert" | "establish"); "action" (falls, tumbles) and "reveal" (a turn
// toward the lens) need a readable face in one sample instead of two. It also blocks foreground
// clutter: more than 20% of the frame covered by set pieces in the near half of the lens-to-subject distance (intent "foreground" opts out).
// Usage: node render/shotcheck.mjs --scene X.json [--out dir/name] [--suggest] [--look]  (--look renders one small still per shot and gates exposure)  (--suggest: search a camera that reads the face)
// Exit code: 0 clean, 1 blocking shots, 2 crash.
import fs from "node:fs";
import path from "node:path";
import "./nodeShim.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]?.startsWith("--") || arr[i + 1] === undefined ? "1" : arr[i + 1]]] : acc), []));
if (!args.scene) { console.error("--scene is required"); process.exit(2); }
try {
  const THREE = await import("three");
  const { Engine } = await import("../src/engine.js");
  const scenePath = path.resolve(args.scene), spec = JSON.parse(fs.readFileSync(scenePath, "utf8"));
  const e = new Engine();
  e.buildScene(spec, { mode: "raster", width: spec.width || 1080, height: spec.height || 1920, fps: spec.fps || 30 });
  const cam = e.camera, ray = new THREE.Raycaster();
  const { makeVision } = await import("./vision.mjs");
  const { solids, charMeshes, clutter, coverage, faceScore } = makeVision(THREE, e);
  const rows = [];
  for (const [si, s] of (spec.camera?.shots || []).entries()) {
    const refs = JSON.stringify([s.from, s.to, s.lookAt, s.subject, s.fit, s.auto?.subject, s.auto?.resolved === "two" ? s.auto.with : null]);  // auto shots name their subject
    let subj = e.characters.filter((c) => refs.includes(`${c.id}.`) || refs.includes(`"${c.id}"`));
    const samples = [];
    for (const u of s.auto?.judge === "end" ? [0.68, 0.82, 0.96] : [0.15, 0.5, 0.85]) {
      const t = s.start + (s.end - s.start) * u; e.stepTo(t); cam.updateMatrixWorld(); e.scene?.updateMatrixWorld?.(true);
      const vis = [];
      for (const c of e.characters) {
        const head = c.joints.head; head.updateWorldMatrix(true, false);
        const k = c.root.scale.x || 1, hh = c.dims.hh * k, hc = new THREE.Vector3(0, c.dims.hh / 2, 0).applyMatrix4(head.matrixWorld);
        const ndc = hc.clone().project(cam); if (ndc.z > 1 || Math.abs(ndc.x) > 1.05 || Math.abs(ndc.y) > 1.05) continue;
        const top = hc.clone().add(new THREE.Vector3(0, hh / 2, 0)).project(cam), bot = hc.clone().add(new THREE.Vector3(0, -hh / 2, 0)).project(cam);
        const frac = Math.abs(top.y - bot.y) / 2;
        const fwd = new THREE.Vector3(0, 0, 1).transformDirection(head.matrixWorld), toCam = cam.position.clone().sub(hc).normalize();
        const ang = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(fwd.dot(toCam), -1, 1)));
        // face occlusion: rays from the camera to 5 points on the face plate; hits on anything but this head count
        const own = new Set(charMeshes(c)), others = [...solids, ...e.characters.filter((x) => x !== c).flatMap(charMeshes)];
        const right = new THREE.Vector3(1, 0, 0).transformDirection(head.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(head.matrixWorld);
        const face = hc.clone().addScaledVector(fwd, c.dims.hd * k * 0.5);
        let hid = 0; const pts = [[0, -0.05], [-0.25, 0.08], [0.25, 0.08], [0, -0.25], [0, 0.2]];
        for (const [a, b] of pts) {
          const p = face.clone().addScaledVector(right, a * c.dims.hw * k).addScaledVector(up, b * hh), d = p.clone().sub(cam.position), L = d.length();
          ray.set(cam.position, d.normalize()); ray.far = L - 0.03;
          const hit = ray.intersectObjects([...others, ...own], false)[0];
          if (hit && hit.distance < L - 0.05 - 0.03) hid++;
        }
        vis.push({ id: c.id, frac: +frac.toFixed(3), ang: Math.round(ang), hidden: hid / pts.length, nx: +ndc.x.toFixed(3), ny: +ndc.y.toFixed(3) });
      }
      samples.push({ t: +t.toFixed(2), vis });
    }
    if (!subj.length) { const seen = new Map(); for (const sm of samples) for (const v of sm.vis) seen.set(v.id, Math.max(seen.get(v.id) ?? 0, v.frac)); subj = e.characters.filter((c) => (seen.get(c.id) ?? 0) > 0.02); }
    const ids = new Set(subj.map((c) => c.id)), intent = s.intent || ({ ots: "ots", wide: "establish" })[s.auto?.resolved] || "";  // auto shots carry their intent in their size
    const readable = (v) => v.ang < 60 && v.hidden < (v.frac > 0.06 ? 0.3 : 0.5) && v.frac > 0.012;  // past ~60° sculpted hair covers the face
    const good = samples.filter((sm) => sm.vis.some((v) => ids.has(v.id) && readable(v))).length;
    const maxFrac = Math.max(0, ...samples.flatMap((sm) => sm.vis.filter((v) => ids.has(v.id)).map((v) => v.frac)));
    const notes = [];
    let block = false;
    var clut = 0;
    const moving = s.kind === "orbit" || (s.to && JSON.stringify(s.to) !== JSON.stringify(s.from));
    for (const u of [...(moving && s.auto?.judge === "end" ? [0.03] : []), ...(s.auto?.judge === "end" ? [0.68, 0.82, 0.96] : [0.1, 0.5, 0.92])]) {  // a moving camera is also checked where it starts; an arrival is judged where it lands; else start, middle and end: a follow move can end behind a trunk, a runner can pass the lens
      const tm = s.start + (s.end - s.start) * u; e.stepTo(tm); cam.updateMatrixWorld(); const P = cam.position.clone(), dir = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
      const sd = subj.length ? Math.min(...subj.map((c) => { const h = new THREE.Vector3(0, c.dims.hh / 2, 0).applyMatrix4(c.joints.head.matrixWorld); return h.distanceTo(P); })) : 6;
      // over the shoulder: the listener is meant to be in front; wide shots may have props in the foreground
      const rm = e.world.room; if (rm && !(P.x > rm.x0 && P.x < rm.x1 && P.z > rm.z0 && P.z < rm.z1 && P.y < rm.h)) { block = true; notes.push(`camera outside the room at ${tm.toFixed(2)}s (films the walls from behind)`); }
      const clIds = intent === "ots" ? e.characters.map((c) => c.id) : subj.map((c) => c.id), loose = s.auto?.resolved === "wide" || intent === "establish";
      const cl = clutter(P, P.clone().add(dir), Math.max(sd, 1.2), clIds); clut = Math.max(clut, +cl.toFixed(2));
      const lim = loose || intent === "spin" ? 0.42 : u === 0.5 ? 0.2 : 0.3;
      if (intent === "reveal_fg" && u === 0.1) continue;  // a foreground reveal starts behind a set piece on purpose (14 Dec)
      if (cl > lim && !["foreground", "insert"].includes(intent)) { block = true; notes.push(`foreground clutter ${Math.round(cl * 100)}% of frame at ${tm.toFixed(2)}s (set pieces or bystanders between lens and subject)`); }
      if (subj.length && !["foreground", "insert"].includes(intent)) { const cv = coverage(P, P.clone().add(dir), sd, clIds); if (process.env.SC_DEBUG) console.log("dbg", si, tm.toFixed(2), "clutter", cl.toFixed(2), "cover", cv.toFixed(2), "sd", sd.toFixed(2)); if (cv > (loose ? 0.42 : 0.33)) { block = true; notes.push(`frame ${Math.round(cv * 100)}% blocked at ${tm.toFixed(2)}s (wall, trunk or bystander in front of the subject)`); } }
      if (sd < 1.0 && !["foreground", "insert"].includes(intent)) { block = true; notes.push(`a subject is ${sd.toFixed(2)} m from the lens at ${tm.toFixed(2)}s (crowds or passes the camera)`); }
      // a subject's back filling the frame (a runner passing the lens)
      for (const c of subj) { const head = c.joints.head; const hc = new THREE.Vector3(0, c.dims.hh / 2, 0).applyMatrix4(head.matrixWorld);
        const fw = new THREE.Vector3(0, 0, 1).transformDirection(head.matrixWorld), tc = P.clone().sub(hc).normalize(), ang = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(fw.dot(tc), -1, 1)));
        const k = c.root.scale.x || 1, t2 = hc.clone().add(new THREE.Vector3(0, c.dims.hh * k / 2, 0)).project(cam), b2 = hc.clone().add(new THREE.Vector3(0, -c.dims.hh * k / 2, 0)).project(cam);
        const fr = Math.abs(t2.y - b2.y) / 2, nd = hc.clone().project(cam);
        if (fr > 0.12 && ang > 100 && nd.z < 1 && Math.abs(nd.x) < 1.1 && !["back", "ots", "spin"].includes(intent)) { block = true; notes.push(`${c.id}'s back fills the frame at ${tm.toFixed(2)}s (runner passing the lens: end the shot sooner or stop them short)`); } } }
    if (ids.size && !["back", "ots", "insert", "establish"].includes(intent)) {
      if (good < (["action", "reveal", "reveal_fg"].includes(intent) ? 1 : 2)) { block = true; notes.push(maxFrac > 0.06 ? "close on people but no readable face (back of head, turned away or hidden)" : "people in frame but no readable face"); }
    }
    for (const sm of samples) for (const v of sm.vis) if (ids.has(v.id) && v.frac > 0.06 && v.hidden >= 0.6) notes.push(`${v.id} face hidden at ${sm.t}s`);
    if (ids.size && maxFrac < 0.012 && intent !== "establish") notes.push("subjects tiny in frame");
    let suggest = null;
    if ((block || (args.suggest === "all")) && args.suggest && subj.length) suggest = suggestCam(s, subj[0]);
    rows.push({ shot: si, t: [s.start, s.end], intent, subjects: [...ids], block, clutter: clut, notes: [...new Set(notes)], samples, suggest });
  }
  // auto-framing search: keep the shot's distance, height and lens; orbit round the subject's face direction and pick the
  // nearest camera that reads the face at all three sample times. Moving shots keep their move (same delta on from/to).
  function suggestCam(s, c) {
    const tm = (s.start + s.end) / 2; e.stepTo(tm); cam.updateMatrixWorld();
    const P0 = cam.position.clone(), dir0 = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
    const head = c.joints.head; head.updateWorldMatrix(true, false);
    const hc = new THREE.Vector3(0, c.dims.hh / 2, 0).applyMatrix4(head.matrixWorld);
    const lookOff = new THREE.Vector3(0, -(c.dims.hh * (c.root.scale.x || 1)) * 0.6, 0);  // aim just under the chin: face in the upper third
    const fwd = new THREE.Vector3(0, 0, 1).transformDirection(head.matrixWorld).setY(0).normalize();
    const D = Math.hypot(P0.x - hc.x, P0.z - hc.z), dy = P0.y - hc.y, a0 = Math.atan2(P0.x - hc.x, P0.z - hc.z), af = Math.atan2(fwd.x, fwd.z);
    const times = [0.15, 0.5, 0.85].map((u) => s.start + (s.end - s.start) * u);
    let best = null;
    for (const da of [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75]) for (const ks of [1, 0.85, 1.25, 0.7, 0.55]) for (const hy of [dy, dy + 0.25, dy - 0.15, dy - 0.4, dy - 0.65, 0.05, 0.3, 0.6]) {
      const a = af + THREE.MathUtils.degToRad(da), C = new THREE.Vector3(hc.x + Math.sin(a) * D * ks, hc.y + hy, hc.z + Math.cos(a) * D * ks);
      let sc = 0; for (const t of times) { e.stepTo(t); const h2 = new THREE.Vector3(0, c.dims.hh / 2, 0).applyMatrix4(c.joints.head.matrixWorld); sc += faceScore(c, C, h2.clone().add(lookOff)); }
      const turn = Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0)));
      e.stepTo(tm); if (e.characters.some((o) => o !== c && ["head", "chest", "hips"].some((jn) => o.joints[jn] && o.joints[jn].getWorldPosition(new THREE.Vector3()).distanceTo(C) < 0.75))) continue;
      const cl = clutter(C, hc.clone().add(lookOff), C.distanceTo(hc), [c.id]); if (cl > 0.15) continue;
      const pitch = THREE.MathUtils.radToDeg(Math.atan2(Math.abs(hy), D * ks));  // the reference shoots near eye level; steep angles only when asked
      const score = sc - turn * 0.25 - Math.abs(ks - 1) * 0.3 - cl * 2 - Math.max(0, pitch - (s.pitchMax ?? 22)) / 40;
      if (sc >= 1.5 && (!best || score > best.score)) best = { score, C, look: hc.clone().add(lookOff), sc };
    }
    if (!best) return { found: false };
    const d = best.C.clone().sub(P0), r2 = (v) => v.toArray().map((x) => +x.toFixed(2));
    return { found: true, readability: +(best.sc / 3).toFixed(2), from: r2(best.C), lookAt: r2(best.look), delta: r2(d), note: "static camera at mid-shot; for a moving shot add delta to from and to" };
  }
  const out = path.resolve(args.out || path.join(path.dirname(scenePath), "qa", path.basename(scenePath, ".json") + "_shots"));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const md = ["# Shot check: " + (spec.id || ""), "", "| shot | t | subjects | block | notes | faces (id angle° size hidden) |", "|---|---|---|---|---|---|",
    ...rows.map((r) => `| ${r.shot} | ${r.t.join("-")} | ${r.subjects.join(" ")} | ${r.block ? "**YES**" : ""} | ${r.notes.join("; ")} | ${r.samples.map((sm) => sm.t + ": " + sm.vis.filter((v) => r.subjects.includes(v.id)).map((v) => `${v.id} ${v.ang}° ${v.frac} ${v.hidden}`).join(", ")).join("<br>")} |`)].join("\n");
  fs.writeFileSync(out + ".md", md + "\n"); fs.writeFileSync(out + ".json", JSON.stringify(rows, null, 1));
  for (const r of rows) console.log(`${r.block ? "BLOCK" : "ok   "} shot ${r.shot} [${r.t.join("-")}] ${r.subjects.join(",")} ${r.notes.join("; ")}`);
  for (const r of rows) if (r.suggest) console.log(`  suggest shot ${r.shot}: ${JSON.stringify(r.suggest)}`);
  // --look: render one small still at each shot's middle and measure exposure (clipped highlights, crushed blacks, mean luma)
  if (args.look) {
    const moods = JSON.parse(fs.readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "../../../05_WORLD_LIBRARY/lighting_presets/moods.json"), "utf8"));
    if (spec.mood && !moods[spec.mood]) throw new Error(`unknown mood "${spec.mood}" (have ${Object.keys(moods).filter((k) => k[0] !== "_").join(", ")})`);
    const band = spec.mood ? moods[spec.mood].targets : null;
    const { execFileSync } = await import("node:child_process");
    const fps = spec.fps || 30, dir = out + "_look"; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const idx = rows.map((r) => Math.round(((r.t[0] + r.t[1]) / 2) * fps));
    const idx0 = rows.map((r) => Math.round((r.t[0] + Math.min(0.4, (r.t[1] - r.t[0]) * 0.15)) * fps));  // the opening: a shot must not open on black
    execFileSync(process.execPath, [path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "render.mjs"), "--scene", scenePath, "--stills", [...idx, ...idx0].join(","), "--stills-dir", dir, "--scale", "0.3"], { stdio: "ignore", timeout: 15 * 60 * 1000 });
    // face boxes at the mid sample: [frameKey, id, nx, ny, frac] for readable subjects
    const boxes = []; rows.forEach((r, i) => { const sm = r.samples[1]; for (const v of sm?.vis || []) if (r.subjects.includes(v.id) && v.ang < 60 && v.frac > 0.02) boxes.push([String(idx[i]).padStart(5, "0"), v.id, v.nx, v.ny, v.frac]); });
    const py = `import sys,json,glob\nfrom PIL import Image\nL=lambda p:0.299*p[0]+0.587*p[1]+0.114*p[2]\nbx=json.loads(sys.argv[2]); out={}\nfor f in sorted(glob.glob(sys.argv[1]+'/*.png')):\n  im=Image.open(f).convert('RGB'); W,H=im.size; px=list(im.getdata()); n=len(px); k=f.split('_')[-1].split('.')[0]\n  hi=sum(1 for p in px if L(p)>=240)/n; lo=sum(1 for p in px if max(p)<=12)/n; m=sum(L(p) for p in px)/n; sat=sum(h[1] for h in im.convert('HSV').getdata())/n; warm=(sum(p[0] for p in px)-sum(p[2] for p in px))/n\n  faces={}\n  for b in bx:\n    if b[0]!=k: continue\n    cx=(b[2]+1)/2*W; cy=(1-b[3])/2*H; h=max(2,b[4]*H*0.3)\n    c=im.crop((int(cx-h),int(cy-h),int(cx+h),int(cy+h))); q=list(c.getdata())\n    if q: faces[b[1]]=round(sum(L(p) for p in q)/len(q),1)\n  out[k]=[round(hi,3),round(lo,3),round(m,1),faces,round(sat,1),round(warm,1)]\nprint(json.dumps(out))`;
    const meas = JSON.parse(execFileSync("python", ["-c", py, dir, JSON.stringify(boxes)]).toString());
    rows.forEach((r, i) => {
      const m = meas[String(idx[i]).padStart(5, "0")]; if (!m) return; r.look = { clipped: m[0], crushed: m[1], luma: m[2], faces: m[3] };
      const fl = Object.values(m[3] || {}); if (fl.length && Math.max(...fl) < 70 && !["silhouette", "back", "ots", "insert", "establish"].includes(r.intent)) { r.block = true; r.notes.push(`faces in shadow: brightest face luma ${Math.max(...fl)} (needs 70+); add a key or rim on the face`); }
      if (m[0] > 0.06) { r.block = true; r.notes.push(`blown out: ${Math.round(m[0] * 100)}% of pixels clipped`); }
      if (m[2] > 175) { r.block = true; r.notes.push(`washed out: mean luma ${m[2]}`); }
      r.look.sat = m[4]; r.look.warmth = m[5];
      if (band) {  // per shot only the hard limits (14 Dec): one shot's mean is ruled by what fills it (a yellow shirt in a
        // close-up, a navy wall behind a two-shot), so the mood band itself is judged on the scene average below
        const [l0, l1] = band.luma, [s0, s1] = band.sat;
        if (m[2] < l0 * 0.45 && r.intent !== "silhouette") { r.block = true; r.notes.push(`a dark void for "${spec.mood}": luma ${m[2]} (band ${l0}-${l1}); light that side of the set`); }
        const fmax = Math.max(0, ...Object.values(m[3] || {}));
        if (m[2] > l1 * 1.4 && !fl.length && r.intent !== "insert") { r.block = true; r.notes.push(`far too bright for "${spec.mood}": luma ${m[2]} (band ${l0}-${l1})`); }  // with a face in frame, a bright costume is not bright light: the face decides
        if (fmax > 232) { r.block = true; r.notes.push(`face burnt out: luma ${fmax}; lower the key on this side`); }
        if (m[4] > s1 * 1.35) { r.block = true; r.notes.push(`oversaturated for "${spec.mood}": ${m[4]} (band ${s0}-${s1})`); }
      } else {
        if (m[2] < 45 && r.intent !== "silhouette") { r.block = true; r.notes.push(`too dark: mean luma ${m[2]} (REF_022 nights sit at 60-76)`); }
        if (m[4] > 175) { r.block = true; r.notes.push(`oversaturated: mean saturation ${m[4]} (REF_022 sits at 110-150)`); }
      }
      if (m[1] > 0.35) r.notes.push(`${Math.round(m[1] * 100)}% crushed to black`);
    });
    rows.forEach((r, i) => { const m0 = meas[String(idx0[i]).padStart(5, "0")]; if (!m0 || !r.look) return; r.look.openLuma = m0[2];
      if (m0[2] < 22 && r.intent !== "silhouette") { r.block = true; r.notes.push(`opens on black: luma ${m0[2]} in the first ${Math.min(0.4, (r.t[1] - r.t[0]) * 0.15).toFixed(2)} s`); }
      if (m0[0] > 0.06) { r.block = true; r.notes.push(`opening blown out: ${Math.round(m0[0] * 100)}%`); } });
    // scene level (14 Dec): the average of every shot sits in the mood band (widened 15%, warmth ±15), and no cut jumps
    // more than 2.6x in brightness unless a light was switched between the two shots (a motivated change)
    const lk = rows.filter((r) => r.look && r.intent !== "insert");  // an insert is the prop filling the frame (a white page), not the room light
    if (band && lk.length) {
      const av = (k) => +(lk.reduce((a, r) => a + r.look[k], 0) / lk.length).toFixed(1);
      const L = av("luma"), S = av("sat"), Wm = av("warmth"), [l0, l1] = band.luma, [s0, s1] = band.sat, [w0, w1] = band.warmth, nt = [];
      if (L < l0 * 0.85 || L > l1 * 1.15) nt.push(`scene luma ${L} outside "${spec.mood}" ${l0}-${l1}`);
      if (S < s0 * 0.85 || S > s1 * 1.15) nt.push(`scene saturation ${S} outside ${s0}-${s1}`);
      if (Wm < w0 - 15 || Wm > w1 + 15) nt.push(`scene warmth ${Wm} outside ${w0}-${w1}`);
      const cues = (spec.world?.roomLightCues || []).map((c) => c[0]);
      for (let i = 1; i < lk.length; i++) { const a = lk[i - 1], b = lk[i], hi = Math.max(a.look.luma, b.look.luma), lo = Math.max(1, Math.min(a.look.luma, b.look.luma));
        if (hi / lo > 2.6 && !cues.some((t) => t > (a.t[0] + a.t[1]) / 2 && t < (b.t[0] + b.t[1]) / 2)) nt.push(`cut ${a.shot}->${b.shot} jumps ${a.look.luma}->${b.look.luma} luma: fill the darker side`); }
      console.log(`  look scene: luma ${L} sat ${S} warm ${Wm}${nt.length ? " BLOCK " + nt.join("; ") : ""}`);
      if (nt.length) rows.sceneBlock = true;
    }
    for (const r of rows) if (r.look) console.log(`  look shot ${r.shot}: open luma ${r.look.openLuma} sat ${r.look.sat} warm ${r.look.warmth} clipped ${r.look.clipped} crushed ${r.look.crushed} luma ${r.look.luma} faces ${JSON.stringify(r.look.faces)}${r.block ? " BLOCK " + r.notes.join("; ") : ""}`);
  }
  const nb = rows.filter((r) => r.block).length + (rows.sceneBlock ? 1 : 0);
  console.log(JSON.stringify({ scene: spec.id, shots: rows.length, blocking: nb, report: out + ".md" }));
  process.exit(nb ? 1 : 0);
} catch (err) { console.error(err); process.exit(2); }
