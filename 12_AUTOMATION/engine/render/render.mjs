// Headless renderer: serves the engine, drives Chrome frame-by-frame, pipes PNG frames into FFmpeg.
// Usage: node render/render.mjs --scene <scene.json> --out <video.mp4> [--mode raster|pt] [--scale 0.5]
//        [--from 0] [--to N] [--stills 0,30,60 --stills-dir dir] [--samples 64] [--fps 30]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]?.startsWith("--") || arr[i + 1] === undefined ? "1" : arr[i + 1]]] : acc), [])
);
if (!args.scene) throw new Error("--scene is required");
const scenePath = path.resolve(args.scene);
const spec = JSON.parse(fs.readFileSync(scenePath, "utf8"));
const mode = args.mode || "raster";
const scale = parseFloat(args.scale || "1");
const fps = parseInt(args.fps || spec.fps || 30, 10);
const W = Math.round((spec.width || 1080) * scale / 2) * 2;
const H = Math.round((spec.height || 1920) * scale / 2) * 2;
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".wasm": "application/wasm", ".hdr": "application/octet-stream", ".ttf": "font/ttf", ".woff2": "font/woff2" };
const ASSET_ROOTS = { "/engine/": ROOT, "/project/": path.resolve(ROOT, "..", "..") };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const base = Object.keys(ASSET_ROOTS).find((k) => url.startsWith(k));
  if (!base) { res.writeHead(404); return res.end(); }
  const file = path.join(ASSET_ROOTS[base], url.slice(base.length));
  if (!file.startsWith(ASSET_ROOTS[base]) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const browser = await puppeteer.launch({ protocolTimeout: 1800000,
  executablePath: CHROME,
  headless: true,
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu", "--force_high_performance_gpu", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", `--window-size=${W},${H}`],
  defaultViewport: { width: W, height: H, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
page.on("console", (m) => { if (["error", "warn"].includes(m.type()) || process.env.VERBOSE) console.log("[page]", m.type(), m.text()); });
page.on("pageerror", (e) => console.error("[pageerror]", e.message));
await page.goto(`http://127.0.0.1:${port}/engine/web/index.html`, { waitUntil: "load" });
await page.waitForFunction("window.ENGINE_READY === true", { timeout: 60000 });
const info = await page.evaluate(async (spec, opts) => window.engine.init(spec, opts), spec, { mode, width: W, height: H, fps, samples: parseInt(args.samples || "48", 10), scenePath: path.relative(path.resolve(ROOT, "..", ".."), scenePath).replaceAll("\\", "/") });
console.log("renderer:", JSON.stringify(info));

const total = info.totalFrames;
const from = parseInt(args.from || "0", 10);
const to = Math.min(parseInt(args.to || String(total), 10), total);
const t0 = Date.now();

async function grab(i) {
  const b64 = await page.evaluate(async (i) => window.engine.renderFrame(i), i);
  return Buffer.from(b64, "base64");
}

if (args.stills) {
  const dir = path.resolve(args["stills-dir"] || "stills");
  fs.mkdirSync(dir, { recursive: true });
  for (const s of args.stills.split(",").map(Number)) {
    fs.writeFileSync(path.join(dir, `frame_${String(s).padStart(5, "0")}.png`), await grab(s));
    console.log("still", s);
    if (args.probe) console.log("probe", JSON.stringify(await page.evaluate(() => { const e = window.engine, r = (v) => v.toArray().map((x) => +x.toFixed(2)); const d = new e.camera.position.constructor(); e.camera.getWorldDirection(d); return { cam: r(e.camera.position), dir: r(d), fov: +e.camera.fov.toFixed(1), chars: e.characters.map((c) => ({ id: c.id, s: +c.root.scale.x.toFixed(2), head: r(c.worldPoint("head")), feet: r(c.worldPoint("feet")), hh: +(c.dims.hh * c.root.scale.x).toFixed(2) })) }; })));
  }
} else {
  if (!args.out) throw new Error("--out is required");
  fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-", "-c:v", "libx264", "-preset", scale < 1 ? "veryfast" : "slow", "-crf", scale < 1 ? "23" : "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path.resolve(args.out)], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = from; i < to; i++) {
    const buf = await grab(i);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 30 === 0) console.log(`frame ${i}/${to}  ${((Date.now() - t0) / 1000 / (i - from + 1)).toFixed(2)}s/frame`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
}
const secs = (Date.now() - t0) / 1000;
console.log(JSON.stringify({ frames: args.stills ? args.stills.split(",").length : to - from, seconds: +secs.toFixed(1), perFrame: +(secs / Math.max(1, (args.stills ? args.stills.split(",").length : to - from))).toFixed(3), mode, W, H }));
await browser.close();
server.close();
