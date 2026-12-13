// Lets the engine's scene graph build in plain Node (QA, probes): props, faces and the sky paint canvases, but nothing is
// ever drawn there, so a no-op 2D context will do. Import before src/engine.js.
const ctx2d = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "measureText" ? () => ({ width: 10 }) : k === "getImageData" ? (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h }) : k === "createImageData" ? (w, h) => ({ data: new Uint8ClampedArray(Math.max(1, (w.width ?? w) * (w.height ?? h) * 4)), width: w.width ?? w, height: w.height ?? h }) : typeof k === "string" && k.startsWith("create") ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx2d }), fonts: { ready: Promise.resolve() }, body: { appendChild() {} } };
globalThis.window ??= globalThis; globalThis.self ??= globalThis;

