"""Shot lab: the shot-by-shot recreate loop as one tool (stills, passes, sheets, compares, colour and camera solves).

Run from 12_AUTOMATION/python:  PYTHONPATH=. python -P -m rae.shotlab <cmd> [--job BENCH_022] ...
See SHOTLAB.md next to this file for every command with an example.

Everything is derived from the job: 08_PRODUCTION/benchmark_jobs/<JOB> (build_scenes.py, scenes/, ref_frames/full,
regions.json), its reference (REF_<nnn> from the job name, or "ref" in <job>/shotlab.json), the reference metadata
(shot_starts_s / shot_lengths_s / fps) and 09_RENDERING/intermediate_renders/<JOB>.
Pixel coordinates are always in the 540x960 half-res frame the scorer and the renders use.
Times are reference seconds. A cumulative render (ABCD..._passN.mp4) shares the reference timeline (offset 0);
a single scene clip (Y_pass5.mp4) starts at the scene's t0: pass --scene Y (or --offset 62.067) so ours = t - offset.
"""
from __future__ import annotations
import argparse, json, math, os, re, shutil, subprocess, sys
from pathlib import Path

import cv2
import numpy as np

from rae.paths import ROOT, REFS, PRODUCTION, RENDERING

W, H = 540, 960


# ---------------------------------------------------------------- job / reference ----------------------------------------------------------------
class Job:
    def __init__(self, name: str):
        self.name = name
        self.dir = PRODUCTION / "benchmark_jobs" / name
        if not self.dir.is_dir(): raise SystemExit(f"no job folder {self.dir}")
        cfg_p = self.dir / "shotlab.json"
        self.cfg = json.loads(cfg_p.read_text(encoding="utf-8")) if cfg_p.exists() else {}
        m = re.search(r"(\d+)$", name)
        self.ref_id = self.cfg.get("ref") or (f"REF_{m.group(1)}" if m else None)
        if not self.ref_id: raise SystemExit(f"cannot derive the reference for job {name}: add {{\"ref\": \"REF_nnn\"}} to {cfg_p}")
        meta_p = REFS / "video_metadata" / f"{self.ref_id}.json"
        if not meta_p.exists(): raise SystemExit(f"no reference metadata {meta_p}")
        self.meta_path = meta_p
        self.meta = json.loads(meta_p.read_text(encoding="utf-8"))
        self.ref = REFS / "original_videos" / self.meta["filename"]
        if not self.ref.exists(): raise SystemExit(f"reference video missing: {self.ref}")
        self.fps = float(self.meta.get("fps", 60))
        self.starts, self.lengths = self.meta["shot_starts_s"], self.meta["shot_lengths_s"]
        self.scenes = self.dir / "scenes"
        self.frames = self.dir / "ref_frames" / "full"
        self.renders = RENDERING / "intermediate_renders" / name
        self.lab = self.renders / "shotlab"   # default home for this tool's sheets / compares
        self.prefix = self.cfg.get("prefix", "ABCD")

    # shots are 1-based like the reference metadata and the scorer
    def shot(self, n: int) -> tuple[float, float]:
        if not 1 <= n <= len(self.starts): raise SystemExit(f"shot {n} out of range 1..{len(self.starts)}")
        return self.starts[n - 1], self.starts[n - 1] + self.lengths[n - 1]

    def shot_at(self, t: float) -> int:
        for i, (s, l) in enumerate(zip(self.starts, self.lengths)):
            if s <= t < s + l: return i + 1
        return len(self.starts)

    def scene_json(self, s: str) -> Path:
        return self.scenes / f"{s}.json"

    def scene(self, s: str) -> dict:
        p = self.scene_json(s)
        if not p.exists(): raise SystemExit(f"no scene {p} (build it first)")
        return json.loads(p.read_text(encoding="utf-8"))

    def scene_shots(self, s: str) -> str:
        """Reference shot range a scene covers, from its camera shots' ref_shot (e.g. '41' or '33-35')."""
        sc = self.scene(s); ns = sorted({c["ref_shot"] for c in sc.get("camera", {}).get("shots", []) if "ref_shot" in c})
        if ns: return f"{ns[0]}" if ns[0] == ns[-1] else f"{ns[0]}-{ns[-1]}"
        t0 = sc["t0"]; a, b = self.shot_at(t0 + 1e-3), self.shot_at(t0 + sc["duration"] - 1e-3)
        return f"{a}" if a == b else f"{a}-{b}"

    def render_path(self, p: str) -> Path:
        """A video argument: an existing path, else a file in the job's renders folder (with or without .mp4)."""
        q = Path(p)
        if q.exists(): return q.resolve()
        for c in (self.renders / p, self.renders / f"{p}.mp4"):
            if c.exists(): return c
        raise SystemExit(f"no video {p} (looked in {self.renders})")

    def out_path(self, p: str | None, default: str) -> Path:
        q = Path(p or default)
        if not q.is_absolute(): q = self.lab / q
        q.parent.mkdir(parents=True, exist_ok=True); return q


# ---------------------------------------------------------------- helpers ----------------------------------------------------------------
def lower_priority() -> None:
    """Idle priority for this process; Windows children (ffmpeg, node) inherit it. Same as `start /low`."""
    if os.name == "nt":
        import ctypes
        k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x40)  # IDLE_PRIORITY_CLASS
    else:
        try: os.nice(10)
        except OSError: pass


def run(cmd: list, **kw) -> subprocess.CompletedProcess:
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, **kw)
    if r.returncode:
        sys.stderr.write((r.stdout or "")[-2000:] + (r.stderr or "")[-3000:]); raise SystemExit(f"failed: {' '.join(map(str, cmd[:4]))} ...")
    return r


def grab(video, t: float, size=(W, H)) -> np.ndarray:
    """One frame at t seconds (accurate seek), BGR at size."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(0.0, t):.3f}", "-i", str(video), "-frames:v", "1", "-vf", f"scale={size[0]}:{size[1]}",
                          "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], capture_output=True).stdout
    n = size[0] * size[1] * 3
    if len(raw) < n: raise SystemExit(f"no frame at {t:.3f}s in {video}")
    return np.frombuffer(raw[:n], np.uint8).reshape(size[1], size[0], 3).copy()


def floats(s: str) -> list[float]:
    return [float(x) for x in s.split(",") if x.strip()]


def shot_range(s: str) -> tuple[int, int]:
    a, _, b = str(s).partition("-"); return int(a), int(b or a)


def resolve_times(job: Job, times: str | None, shot: str | None) -> list[float]:
    """--times wins; else a shot's start / middle / end (the scorer's a/b positions plus the middle)."""
    if times: return floats(times)
    if not shot: raise SystemExit("give --times t1,t2,... or --shot N")
    out = []
    for n in range(shot_range(shot)[0], shot_range(shot)[1] + 1):
        s, e = job.shot(n); l = e - s
        out += [round(s + min(0.05, l / 3), 3), round((s + e) / 2, 3), round(e - min(0.07, l / 3), 3)]
    return out


def resolve_offset(job: Job, offset: float | None, scene: str | None) -> float:
    if offset is not None: return offset
    return float(job.scene(scene)["t0"]) if scene else 0.0


def label(img, text, org=(6, 20)):
    cv2.putText(img, text, org, cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 4); cv2.putText(img, text, org, cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)


def hexc(rgb) -> str:
    return "#" + "".join(f"{int(np.clip(round(v), 0, 255)):02x}" for v in rgb)


# ---------------------------------------------------------------- stills (was cmpS.py) ----------------------------------------------------------------
def cmd_stills(job: Job, a) -> None:
    if not a.no_build: build(job, a.scene)
    sc = job.scene(a.scene); t0, fps = float(sc["t0"]), float(sc.get("fps", job.fps))
    ts = resolve_times(job, a.times, a.shot)
    fr = [max(0, round((t - t0) * fps)) for t in ts]
    od = job.frames / f"ours{a.scene}"
    run(["node", ROOT / "12_AUTOMATION/engine/render/render.mjs", "--scene", job.scene_json(a.scene), "--stills", ",".join(map(str, fr)),
         "--stills-dir", od, "--scale", str(a.scale)], cwd=ROOT)
    cols = []
    for t, f in zip(ts, fr):
        rp = job.frames / f"ref{a.scene}_{f}.png"
        if not rp.exists(): cv2.imwrite(str(rp), grab(job.ref, t0 + f / fps + 0.001))
        r = cv2.resize(cv2.imread(str(rp)), (W, H)); o = cv2.resize(cv2.imread(str(od / f"frame_{f:05d}.png")), (W, H))
        col = np.vstack([r, o])[::2, ::2].copy(); label(col, f"{t:.2f} s{job.shot_at(t)}"); cols.append(col)
    out = job.frames / f"{a.tag}_{a.scene}.jpg"; cv2.imwrite(str(out), np.hstack(cols)); print(out)


# ---------------------------------------------------------------- fit: auto grade curves + reframe per shot ----------------------------------------------------------------
def fit_path(job: Job) -> Path: return job.dir / "fit.json"


def load_fit(job: Job) -> dict:
    p = fit_path(job); return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def _rot(frm, look, dx, dy):
    """Turn the view by small screen-space angles (dx right, dy down, radians) keeping the lens where it is."""
    f, l = np.array(frm, float), np.array(look, float); d = l - f; n = np.linalg.norm(d); d /= n
    r = np.cross(d, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, d)
    d2 = d + r * np.tan(dx) - u * np.tan(dy); d2 /= np.linalg.norm(d2)
    return [round(float(v), 4) for v in f + d2 * n]


def inject_fit(job: Job, scene: str) -> int:
    """Apply <job>/fit.json (per ref shot: curves, reframe) to a freshly built scene JSON. Returns shots touched."""
    fit = load_fit(job); p = Path(job.scene_json(scene)); sc = json.loads(p.read_text(encoding="utf-8")); n = 0
    for c in sc["camera"]["shots"]:
        F = fit.get(f"{scene}:{c.get('ref_shot')}")
        if not F: continue
        n += 1
        cm = F.get("cam")
        if cm and isinstance(c.get("from"), list) and isinstance(c.get("lookAt"), list):
            for fk, lk in (("from", "lookAt"), ("to", "lookTo")):
                if not isinstance(c.get(fk), list): continue
                L = np.array(c.get(lk) if isinstance(c.get(lk), list) else c["lookAt"], float); Fp = np.array(c[fk], float)
                dh = cm.get("dh", 0) * float(np.linalg.norm(Fp - L))
                c[fk] = [round(float(v), 4) for v in L + (Fp - L) * cm.get("k", 1) + [0, dh, 0]]
                if isinstance(c.get(lk), list): c[lk] = [round(float(v), 4) for v in L + [0, dh, 0]]
        if F.get("curves"): c["curves"] = F["curves"]
        if F.get("fill"): c["charFill"] = F["fill"]
        fr = F.get("frame")
        if fr and isinstance(c.get("from"), list) and isinstance(c.get("lookAt"), list):
            k = fr["s"]
            for fk, lk in (("from", "lookAt"), ("to", "lookTo")):
                if isinstance(c.get(lk), list): c[lk] = _rot(c.get(fk) or c["from"], c[lk], fr["dx"], fr["dy"])
            for fv in ("fov", "fovTo"):
                if c.get(fv): c[fv] = round(float(np.degrees(2 * np.arctan(np.tan(np.radians(c[fv]) / 2) * k))), 3)
    p.write_text(json.dumps(sc, indent=1), encoding="utf-8"); return n


def fit_curves(o: np.ndarray, r: np.ndarray, k: int = 11) -> dict:
    """Per-channel sRGB curves mapping our quantiles onto the target's (monotone, low dof). BGR uint8 in."""
    q = np.linspace(1, 99, k - 2); out = {}
    for c, ch in ((2, "r"), (1, "g"), (0, "b")):
        xs, ys = np.percentile(o[..., c], q) / 255, np.percentile(r[..., c], q) / 255
        xs = np.maximum.accumulate(xs + np.arange(len(xs)) * 1e-4); ys = np.maximum.accumulate(ys)
        out[ch] = [[0.0, 0.0]] + [[round(float(x), 4), round(float(y), 4)] for x, y in zip(xs, ys)] + [[1.0, 1.0]]
    return out


def apply_curves(o: np.ndarray, cv: dict) -> np.ndarray:
    o2 = o.astype(np.float32) / 255
    for c, ch in ((2, "r"), (1, "g"), (0, "b")):
        k = np.array(cv[ch]); o2[..., c] = np.interp(o2[..., c], k[:, 0], k[:, 1])
    return np.clip(o2 * 255, 0, 255).astype(np.uint8)


def fit_frame(o: np.ndarray, r: np.ndarray):
    """Similarity (zoom + shift) that best lines our frame up with the target, by ECC on grey. Returns (s, tx, ty) px or None."""
    g1, g2 = (cv2.GaussianBlur(cv2.cvtColor(x, cv2.COLOR_BGR2GRAY), (0, 0), 1.5).astype(np.float32) for x in (r, o))
    h, w = g1.shape; best = None
    for s0 in (0.85, 1.0, 1.15):
        W0 = np.array([[s0, 0, (1 - s0) * w / 2], [0, s0, (1 - s0) * h / 2]], np.float32)
        try: _, Wm = cv2.findTransformECC(g1, g2, W0, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 80, 1e-5), None, 5)
        except cv2.error: continue
        sc = float(np.sqrt(abs(np.linalg.det(Wm[:, :2]))))
        if abs(Wm[0, 1]) > 0.05 or abs(sc - 1) > 0.3: continue  # only zoom + shift, no shear or roll
        cx, cy = w / 2, h / 2; tx = Wm[0, 0] * cx + Wm[0, 1] * cy + Wm[0, 2] - cx; ty = Wm[1, 0] * cx + Wm[1, 1] * cy + Wm[1, 2] - cy
        if abs(tx) > w * 0.25 or abs(ty) > h * 0.2: continue
        a = cv2.warpAffine(o, Wm, (w, h), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        from rae import bench
        m = bench.metrics(r, a)["match"]
        if best is None or m > best[0]: best = (m, sc, tx, ty)
    return best


def quick_frames(job: Job, scene: str, tag: str, scale: float, only=None):
    """Render the bench's two scored frames per shot of a built scene; returns [(shot, pos, ref, ours)] at bench size."""
    from rae import bench
    sc = job.scene(scene); t0, fps = float(sc["t0"]), float(sc.get("fps", job.fps))
    shots = sorted({c["ref_shot"] for c in sc["camera"]["shots"] if c.get("ref_shot") and (not only or c["ref_shot"] in only)})
    st, ln = job.meta["shot_starts_s"], job.meta["shot_lengths_s"]
    pts = [(i, p, t) for i in shots for p, t in (("a", st[i - 1] + min(0.05, ln[i - 1] / 3)), ("b", st[i - 1] + ln[i - 1] - min(0.07, ln[i - 1] / 3)))]
    fr = [max(0, round((t - t0) * fps)) for _, _, t in pts]
    od = job.frames / f"fit{scene}_{tag}"
    if od.exists(): shutil.rmtree(od)
    run(["node", ROOT / "12_AUTOMATION/engine/render/render.mjs", "--scene", job.scene_json(scene), "--stills", ",".join(map(str, sorted(set(fr)))),
         "--stills-dir", od, "--scale", str(scale)], cwd=ROOT)
    out = []
    for (i, p, t), f in zip(pts, fr):
        rp = job.frames / f"bench_ref_{t:.3f}.png"
        if not rp.exists(): cv2.imwrite(str(rp), cv2.resize(grab(job.ref, t), bench.SZ))
        out.append((i, p, cv2.imread(str(rp)), cv2.resize(cv2.imread(str(od / f"frame_{f:05d}.png")), bench.SZ)))
    return out


def cmd_fit(job: Job, a) -> None:
    """Auto-fit per-shot grade curves and a small reframe against the target, keep only what the real score confirms."""
    from rae import bench
    old = load_fit(job); prev = {}
    if any(k.startswith(f"{a.scene}:") for k in old):  # score the current fit first: a refit must beat it, not just the bare render
        build(job, a.scene)
        for j, _, r, o in quick_frames(job, a.scene, "prev", a.scale): prev.setdefault(j, []).append(bench.metrics(r, o)["match"])
        prev = {j: float(np.mean(v)) for j, v in prev.items()}
    fit = {k: v for k, v in old.items() if not k.startswith(f"{a.scene}:")}  # base render without this scene's earlier grade/reframe
    STAY = ("cam", "fill")  # hand/search-set staging keys survive a refit; only curves and frame are refit
    fit.update({k: {x: v[x] for x in STAY if x in v} for k, v in old.items() if k.startswith(f"{a.scene}:") and any(x in v for x in STAY)})
    fit_path(job).write_text(json.dumps(fit, indent=1), encoding="utf-8")
    build(job, a.scene)
    sc = job.scene(a.scene)
    base = quick_frames(job, a.scene, "base", a.scale)
    score0 = {}; prop = {}; K = lambda i: f"{a.scene}:{i}"
    for i in sorted({x[0] for x in base}):
        fr = [x for x in base if x[0] == i]
        score0[i] = float(np.mean([bench.metrics(r, o)["match"] for _, _, r, o in fr]))
        R, O = np.vstack([x[2] for x in fr]), np.vstack([x[3] for x in fr])
        cv_ = fit_curves(O, R); P = {"curves": cv_, **{x: fit[K(i)][x] for x in STAY if x in fit.get(K(i), {})}}
        if not a.no_frame:
            fits = [fit_frame(apply_curves(o, cv_), r) for _, _, r, o in fr]
            if all(fits):
                s_, tx, ty = (float(np.mean([f[k] for f in fits])) for k in (1, 2, 3))
                agree = max(abs(fits[0][2] - fits[-1][2]), abs(fits[0][3] - fits[-1][3])) < 25 and abs(fits[0][1] - fits[-1][1]) < 0.1
                if agree:
                    f = focal(float(next(c for c in sc["camera"]["shots"] if c.get("ref_shot") == i).get("fov", 40)), bench.SZ)
                    P["frame"] = {"s": round(s_, 4), "dx": round(float(np.arctan(tx / f)), 5), "dy": round(float(np.arctan(ty / f)), 5)}
        prop[K(i)] = P
    fit.update(prop); fit_path(job).write_text(json.dumps(fit, indent=1), encoding="utf-8")
    inject_fit(job, a.scene)
    after = quick_frames(job, a.scene, "fit", a.scale)
    kept = []; final = {}
    for i in sorted(score0):
        s1 = float(np.mean([bench.metrics(r, o)["match"] for j, _, r, o in after if j == i]))
        verdict = "keep" if s1 > score0[i] + 0.2 else "drop"
        if verdict == "drop":
            # retry curves alone if the reframe was the culprit: decided on the next run; drop both for now
            st = {x: prop[K(i)][x] for x in STAY if x in prop[K(i)]}
            if st: fit[K(i)] = st
            else: fit.pop(K(i), None)
        else: kept.append(i)
        final[i] = s1 if verdict == "keep" else score0[i]
        print(f"shot {i:2d}  {score0[i]:5.1f} -> {s1:5.1f}  {verdict}  {'reframe' if 'frame' in prop[K(i)] else 'curves only'}")
    retry = [i for i in score0 if i not in kept and "frame" in prop[K(i)]]
    if retry:  # the reframe may be what hurt: try the grade curves alone on those shots
        for i in retry: fit[K(i)] = {k: v for k, v in prop[K(i)].items() if k != "frame"}
        fit_path(job).write_text(json.dumps(fit, indent=1), encoding="utf-8"); build(job, a.scene)
        again = quick_frames(job, a.scene, "fit2", a.scale)
        for i in retry:
            s2 = float(np.mean([bench.metrics(r, o)["match"] for j, _, r, o in again if j == i]))
            ok = s2 > score0[i] + 0.2
            if ok: kept.append(i); final[i] = s2
            else: fit[K(i)] = {x: prop[K(i)][x] for x in STAY if x in prop[K(i)]} or None
            if fit.get(K(i)) is None: fit.pop(K(i), None)
            print(f"shot {i:2d}  {score0[i]:5.1f} -> {s2:5.1f}  {'keep' if ok else 'drop'}  curves only (retry)")
    for i in score0:  # the earlier fit wins where it still scores higher
        if prev.get(i, -1) > final[i] + 0.1 and K(i) in old:
            fit[K(i)] = old[K(i)]; final[i] = prev[i]; print(f"shot {i:2d}  earlier fit kept ({prev[i]:.1f})")
    fit_path(job).write_text(json.dumps(fit, indent=1), encoding="utf-8")
    build(job, a.scene)
    print(json.dumps({"scene": a.scene, "before": round(float(np.mean(list(score0.values()))), 2),
                      "after": round(float(np.mean(list(final.values()))), 2), "kept": kept}))


def cmd_camsearch(job: Job, a) -> None:
    """Search camera distance (dolly toward/away from lookAt) and height for one shot by real re-renders; keeps the best."""
    from rae import bench
    i, K = int(a.shot), f"{a.scene}:{a.shot}"
    fit = load_fit(job); orig = json.loads(json.dumps(fit)); keep = {k: v for k, v in fit.get(K, {}).items() if k == "curves"}  # search with the grade, without reframe
    try: _camsearch(job, a, i, K, fit, keep)
    except BaseException:
        fit_path(job).write_text(json.dumps(orig, indent=1), encoding="utf-8"); build(job, a.scene); raise  # never leave a trial camera behind


def _camsearch(job: Job, a, i: int, K: str, fit: dict, keep: dict) -> None:
    from rae import bench
    def score(cam):
        fit[K] = {**keep, **({"cam": cam} if cam else {})}; fit_path(job).write_text(json.dumps(fit, indent=1), encoding="utf-8"); build(job, a.scene)
        fr = quick_frames(job, a.scene, "cs", a.scale, only={i})
        return float(np.mean([bench.metrics(r, o)["match"] for _, _, r, o in fr]))
    best = (score(None), {"k": 1.0, "dh": 0.0}); print(f"shot {i} base {best[0]:.1f}", flush=True)
    def trial(cam):
        nonlocal best
        m = score(cam); print(f"  k {cam['k']:.2f} dh {cam['dh']:+.2f} -> {m:.1f}", flush=True)
        if m > best[0] + 0.2: best = (m, cam)
    for k in (0.8, 0.9, 1.12, 1.25): trial({"k": k, "dh": 0.0})
    for dh in (-0.08, 0.08): trial({"k": best[1]["k"], "dh": dh})
    for k in (best[1]["k"] - 0.05, best[1]["k"] + 0.05): trial({"k": round(k, 3), "dh": best[1]["dh"]})
    cam = best[1] if (best[1]["k"] != 1.0 or best[1]["dh"] != 0.0) else None
    fit[K] = {**keep, **({"cam": cam} if cam else {})}
    if not fit[K]: fit.pop(K)
    fit_path(job).write_text(json.dumps(fit, indent=1), encoding="utf-8"); build(job, a.scene)
    print(json.dumps({"scene": a.scene, "shot": i, "best": round(best[0], 2), "cam": cam}))


def cmd_peek(job: Job, a) -> None:
    """Ref | ours at the scored frames of the last quick render (no render): one sheet per shot."""
    sc = job.scene(a.scene); t0, fps = float(sc["t0"]), float(sc.get("fps", job.fps)); st, ln = job.meta["shot_starts_s"], job.meta["shot_lengths_s"]
    rows = []
    r0, _, r1 = job.scene_shots(a.scene).partition("-")
    for i in (a.shot or range(int(r0), int(r1 or r0) + 1)):
        cols = []
        for t in (st[i-1] + min(0.05, ln[i-1]/3), st[i-1] + ln[i-1] - min(0.07, ln[i-1]/3)):
            f = max(0, round((t - t0) * fps)); o = cv2.imread(str(job.frames / f"quick{a.scene}" / f"frame_{f:05d}.png"))
            if o is None: raise SystemExit(f"no quick frame {f} for {a.scene}: run quick first")
            cols += [cv2.resize(grab(job.ref, t), (270, 480)), cv2.resize(o, (270, 480))]
        rows.append(np.hstack(cols))
    out = job.lab / f"peek_{a.scene}.jpg"; job.lab.mkdir(parents=True, exist_ok=True); cv2.imwrite(str(out), np.vstack(rows)); print(out)


def cmd_assemble(job: Job, a) -> None:
    """Render every listed scene as a clip (fit applied), splice transitions, concat in order -> one ref-aligned video."""
    R = job.renders; names = list(a.scenes); used = []; prev = None
    out = R / f"{a.out}.mp4"
    if out.exists() and not a.force: raise SystemExit(f"would overwrite {out} (use --force)")
    from rae import transitions
    for S in names:
        build(job, S); clip = R / f"asm_{S}.mp4"
        print(f"render {S}", flush=True)
        run(["node", ROOT / "12_AUTOMATION/engine/render/render.mjs", "--scene", job.scene_json(S), "--out", clip, "--scale", str(a.scale)], cwd=ROOT)
        use = transitions.apply_intro(str(prev) if prev else str(clip), str(clip), str(job.scene_json(S)), str(R / f"asm_{S}_i.mp4"))
        used.append(Path(use).resolve()); prev = Path(use)
    lst = R / f"cat_{a.out}.txt"; lst.write_text("".join(f"file '{u.as_posix()}'\n" for u in used), encoding="utf-8")
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-an", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", out])
    print(out)


def cmd_quick(job: Job, a) -> None:
    """Fast score: render ONLY the two frames per shot the bench scores (no clip, no encode), score them. A proxy:
    post transitions (intro/outro blurs, glints) are not applied, so confirm a winner with `pass` once."""
    from rae import bench
    if not a.no_build: build(job, a.scene)
    sc = job.scene(a.scene); t0, fps = float(sc["t0"]), float(sc.get("fps", job.fps))
    shots = sorted({c["ref_shot"] for c in sc["camera"]["shots"] if c.get("ref_shot")}) if not a.shot else list(range(*(lambda r: (r[0], r[1] + 1))(shot_range(a.shot))))
    st, ln = job.meta["shot_starts_s"], job.meta["shot_lengths_s"]
    pts = [(i, tag, t) for i in shots for tag, t in (("a", st[i - 1] + min(0.05, ln[i - 1] / 3)), ("b", st[i - 1] + ln[i - 1] - min(0.07, ln[i - 1] / 3)))]
    fr = [max(0, round((t - t0) * fps)) for _, _, t in pts]
    od = job.frames / f"quick{a.scene}"
    run(["node", ROOT / "12_AUTOMATION/engine/render/render.mjs", "--scene", job.scene_json(a.scene), "--stills", ",".join(map(str, sorted(set(fr)))),
         "--stills-dir", od, "--scale", str(a.scale)], cwd=ROOT)
    rows = []
    for (i, tag, t), f in zip(pts, fr):
        r = cv2.resize(grab(job.ref, t), bench.SZ); o = cv2.resize(cv2.imread(str(od / f"frame_{f:05d}.png")), bench.SZ)
        rows.append({"shot": i, "pos": tag, **bench.metrics(r, o)})
    for x in rows: print(f"shot {x['shot']}{x['pos']}  match {x['match']:5.1f}  ssim {x['ssim']}  dE {x['dE']}  hist {x['hist']}  edge {x['edge']}")
    print(json.dumps({"scene": a.scene, "match": round(float(np.mean([x["match"] for x in rows])), 2)}))


def build(job: Job, scene: str) -> None:
    if (job.dir / "build_scenes.py").exists(): run([sys.executable, "-P", "build_scenes.py", scene], cwd=job.dir)
    if fit_path(job).exists(): inject_fit(job, scene)


# ---------------------------------------------------------------- pass (was runS.sh) ----------------------------------------------------------------
def cmd_pass(job: Job, a) -> None:
    from rae import bench, transitions
    S, N, R = a.scene, a.n, job.renders
    prev = job.render_path(a.prev)
    clip = R / f"{S}_pass{N}.mp4"; spliced = R / f"{S}_pass{N}_i.mp4"
    out = R / (a.out_name or f"{job.prefix}{S}_pass{N}.mp4"); score_dir = R / f"score_{S}{N}"; lst = R / f"cat_{S}_pass{N}.txt"
    if a.norender:
        clip = job.render_path(a.clip) if a.clip else clip
        if not clip.exists(): raise SystemExit(f"--norender needs an existing clip: {clip} missing (pass --clip Y_pass5)")
    writes = ([] if a.norender else [clip]) + [spliced, out, score_dir, lst]
    clash = [str(p) for p in writes if p.exists()]
    if clash and not a.force: raise SystemExit("would overwrite (use a new pass number or --force):\n  " + "\n  ".join(clash))
    if not a.norender:
        if not a.no_build: build(job, S)
        r = run(["node", ROOT / "12_AUTOMATION/engine/render/render.mjs", "--scene", job.scene_json(S), "--out", clip, "--scale", str(a.scale)], cwd=ROOT)
        print((r.stdout.strip().splitlines() or [""])[-1])
    use = transitions.apply_intro(str(prev), str(clip), str(job.scene_json(S)), str(spliced))
    lst.write_text(f"file '{prev.as_posix()}'\nfile '{Path(use).resolve().as_posix()}'\n", encoding="utf-8")
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-an", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", out])
    shots = a.shots or job.scene_shots(S)
    avg = bench.score(str(job.ref), str(out), str(job.meta_path), shots, score_dir)
    print(out); print(json.dumps(avg)); print("\n".join((score_dir / "score.md").read_text(encoding="utf-8").splitlines()[-4:]))


# ---------------------------------------------------------------- sheet (was sheetv.py) ----------------------------------------------------------------
def cmd_sheet(job: Job, a) -> None:
    ours = job.render_path(a.ours); off = resolve_offset(job, a.offset, a.scene); ts = resolve_times(job, a.times, a.shot)
    cols = []
    for t in ts:
        col = np.vstack([grab(job.ref, t), grab(ours, t - off)])[::2, ::2].copy(); label(col, f"{t:.2f} s{job.shot_at(t)}"); cols.append(col)
    out = job.out_path(a.out, f"sheet_{ours.stem}_{ts[0]:.2f}.jpg"); cv2.imwrite(str(out), np.hstack(cols)); print(out)


# ---------------------------------------------------------------- compare (was cmpvid.sh) ----------------------------------------------------------------
def cmd_compare(job: Job, a) -> None:
    ours = job.render_path(a.ours); off = resolve_offset(job, a.offset, a.scene)
    if a.t is not None: t, dur = a.t, a.dur or 2.0
    elif a.shot:
        s0, s1 = shot_range(a.shot); t = job.shot(s0)[0]; dur = a.dur or (job.shot(s1)[1] - t)
    else: raise SystemExit("give --t T [--dur D] or --shot N[-M]")
    out = job.out_path(a.out, f"compare_{ours.stem}_{t:.2f}.mp4")
    if out.exists() and not a.force: raise SystemExit(f"would overwrite {out} (use --out or --force)")
    # drawtext needs a font file but fontconfig is missing on this box, and a drive-letter path has to be escaped inside
    # a filtergraph: run ffmpeg from the fonts folder with a bare font name, and pass the graph as a script file.
    fdir = Path(a.font).parent; font = Path(a.font).name
    dt = f"drawtext=fontfile={font}:x=12:y=12:fontsize=28:fontcolor=yellow:box=1:boxcolor=black@0.45:text"
    graph = (f"[0:v]scale={W}:{H},setsar=1,fps=60,{dt}=REF[a];[1:v]scale={W}:{H},setsar=1,fps=60,{dt}=OURS[b];[a][b]hstack[v]")
    gfile = job.lab / f"_graph_{os.getpid()}.txt"; job.lab.mkdir(parents=True, exist_ok=True); gfile.write_text(graph, encoding="utf-8")
    try:
        run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-t", f"{dur:.3f}", "-i", job.ref, "-ss", f"{max(0.0, t - off):.3f}", "-t", f"{dur:.3f}", "-i", ours,
             "-/filter_complex", gfile, "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-c:a", "aac", out], cwd=fdir)
    finally:
        gfile.unlink(missing_ok=True)
    print(out)


# ---------------------------------------------------------------- regions (was samp.py) ----------------------------------------------------------------
def load_regions(job: Job, spec: str | None, boxes: list[str] | None, shot: int | None) -> dict:
    """--regions: inline JSON {name:[x0,y0,x1,y1]}, a JSON file (flat, or keyed by shot number / preset name), or a key
    in the job's regions.json. With no --regions, the job's regions.json entry for the shot. --box name=x0,y0,x1,y1 adds."""
    regs: dict = {}
    def pick(d: dict):
        if d and all(isinstance(v, list) for v in d.values()): return d
        for k in ([str(shot)] if shot else []) + ["default"]:
            if k in d: return d[k]
        return {}
    jf = job.dir / "regions.json"; jobregs = json.loads(jf.read_text(encoding="utf-8")) if jf.exists() else {}
    if spec:
        s = spec.strip()
        if s.startswith("{"): regs = pick(json.loads(s))
        elif Path(s).exists(): regs = pick(json.loads(Path(s).read_text(encoding="utf-8")))
        elif s in jobregs: regs = jobregs[s]
        else: raise SystemExit(f"--regions {s!r}: not JSON, not a file, not a key of {jf}")
    else: regs = pick(jobregs)
    regs = dict(regs)
    for b in boxes or []:
        n, _, v = b.partition("="); regs[n] = [int(float(x)) for x in v.split(",")]
    regs.setdefault("all", [0, 0, W, H])
    for n, r in regs.items():
        if len(r) != 4 or not (0 <= r[0] < r[2] <= W and 0 <= r[1] < r[3] <= H): raise SystemExit(f"region {n} {r}: want x0,y0,x1,y1 inside {W}x{H}")
    return regs


def region_means(img: np.ndarray, regs: dict) -> dict:
    return {n: img[y0:y1, x0:x1].reshape(-1, 3).astype(np.float64).mean(0)[::-1] for n, (x0, y0, x1, y1) in regs.items()}  # RGB


def cmd_regions(job: Job, a) -> None:
    ours = job.render_path(a.ours); off = resolve_offset(job, a.offset, a.scene); ts = resolve_times(job, a.times, a.shot)
    regs = load_regions(job, a.regions, a.box, int(shot_range(a.shot)[0]) if a.shot else job.shot_at(ts[0]))
    for t in ts:
        mr, mo = region_means(grab(job.ref, t), regs), region_means(grab(ours, t - off), regs)
        print(f"t {t:.3f} (shot {job.shot_at(t)})")
        for n in regs:
            print(f"  {n:11s} ref {hexc(mr[n])}  ours {hexc(mo[n])}  ratio {np.round(mr[n] / np.maximum(mo[n], 1), 2)}")


# ---------------------------------------------------------------- colormatch (new) ----------------------------------------------------------------
LUMA = np.array([0.2126, 0.7152, 0.0722])


def to_lin(x):  # sRGB 0..1 -> linear
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def to_srgb(x):
    x = np.clip(x, 0, 1); return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def aces(v):  # the RRT+ODT fit the ACES_FILMIC tonemap uses (per channel; its gamut matrices are ignored)
    return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081)


def aces_inv(y):
    y = np.clip(y, 0, 0.995)
    A, B, C = 1 - 0.983729 * y, 0.0245786 - 0.4329510 * y, -(0.000090537 + 0.238081 * y)
    return np.maximum((-B + np.sqrt(B * B - 4 * A * C)) / (2 * A), 0)


def simulate(bgr: np.ndarray, exposure: float = 1.0, tint=(1, 1, 1)) -> np.ndarray:
    """Approximate the engine re-rendered with exposure x`exposure` (before the tonemap) and tint x`tint` (after it).
    Post-tonemap saturation / contrast / vignette are held fixed, so this is a forecast, not a render."""
    rgb = bgr[..., ::-1].astype(np.float64) / 255
    lin = to_lin(rgb)
    if exposure != 1.0: lin = aces(aces_inv(lin) * exposure)
    lin = lin * np.asarray(tint, float)
    return (to_srgb(lin)[..., ::-1] * 255 + 0.5).astype(np.uint8)


def lin_means(img: np.ndarray, regs: dict) -> dict:
    lin = to_lin(img[..., ::-1].astype(np.float64) / 255)
    return {n: lin[y0:y1, x0:x1].reshape(-1, 3).mean(0) for n, (x0, y0, x1, y1) in regs.items()}


def warmth(v) -> str:
    return "warmer" if v[0] - v[2] > 0 else "cooler"


def cmd_colormatch(job: Job, a) -> None:
    from rae import bench
    ours_p = job.render_path(a.ours); off = resolve_offset(job, a.offset, a.scene); ts = resolve_times(job, a.times, a.shot)
    shot = int(shot_range(a.shot)[0]) if a.shot else job.shot_at(ts[0])
    regs = load_regions(job, a.regions, a.box, shot); fit = a.fit
    if fit not in regs: raise SystemExit(f"--fit {fit}: no such region ({', '.join(regs)})")
    refs, ours = [grab(job.ref, t) for t in ts], [grab(ours_p, t - off) for t in ts]
    mean = lambda imgs: {n: np.mean([lin_means(i, regs)[n] for i in imgs], 0) for n in regs}
    mr, mo = mean(refs), mean(ours)
    lum = lambda v: float(LUMA @ v)

    # exposure: the multiplier whose forecast matches the fit region's mean linear luminance (bisection in log space)
    target = lum(mr[fit]); x0, y0, x1, y1 = regs[fit]
    small = [cv2.resize(o[y0:y1, x0:x1], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA) for o in ours]   # the fit runs on half-size crops
    def fit_lum(e): return np.mean([lum(lin_means(simulate(o, e), {fit: [0, 0, o.shape[1], o.shape[0]]})[fit]) for o in small])
    lo, hi = math.log(0.25), math.log(4.0)
    for _ in range(22):
        mid = (lo + hi) / 2
        if fit_lum(math.exp(mid)) < target: lo = mid
        else: hi = mid
    expo = math.exp((lo + hi) / 2)
    exposed = [simulate(o, expo) for o in ours]; me = mean(exposed)
    tint = mr[fit] / np.maximum(me[fit], 1e-6); tint = tint / lum(tint)   # chroma only: luminance stays with exposure

    # report
    print(f"ref {job.ref.name} vs {ours_p.name} at {', '.join(f'{t:.2f}' for t in ts)} (shot {shot}); fit region '{fit}'")
    print(f"{'region':11s} {'ref':8s} {'ours':8s}  lum ratio  rgb ratio (linear)")
    g = mr[fit] / np.maximum(mo[fit], 1e-6); gl = lum(mr[fit]) / max(lum(mo[fit]), 1e-6); gc = np.log(g) - np.log(gl)
    sm = lambda imgs: {n: np.mean([region_means(i, regs)[n] for i in imgs], 0) for n in regs}   # plain sRGB means, as `regions` prints
    hr, ho = sm(refs), sm(ours)
    for n in regs:
        r = mr[n] / np.maximum(mo[n], 1e-6); rl = lum(mr[n]) / max(lum(mo[n]), 1e-6)
        print(f"{n:11s} {hexc(hr[n])} {hexc(ho[n])}  {rl:9.2f}  {np.round(r, 2)}")
    print()
    print(f"suggest: exposure x{expo:.3f}   tint x[{tint[0]:.3f}, {tint[1]:.3f}, {tint[2]:.3f}]   (multiply into the current grade)")
    sc = job.scene(a.scene) if a.scene else None
    if sc is None:   # find the scene that covers the first time, for absolute values
        for p in sorted(job.scenes.glob("*.json")):
            d = json.loads(p.read_text(encoding="utf-8"))
            if "t0" in d and d["t0"] <= ts[0] < d["t0"] + d.get("duration", 0): sc = d; break
    if sc is not None:
        gr = sc.get("grade", {}); ce = gr.get("exposure"); ct = np.asarray(gr.get("tint", [1, 1, 1]), float)
        new = {"exposure": round(ce * expo, 3) if ce is not None else f"<base> x{expo:.3f}", "tint": [round(float(x), 3) for x in ct * tint]}
        print(f"  scene {sc.get('id')}: grade now {json.dumps({k: gr[k] for k in ('exposure', 'tint') if k in gr})} -> \"grade\": {json.dumps(new)}")

    # warnings: a region off in a different direction than the global means fix it locally (material / light), not the grade
    print()
    warned = False; m_both = mean([simulate(o, expo, tint) for o in ours])
    for n in regs:
        if n == fit: continue
        r = mr[n] / np.maximum(mo[n], 1e-6); rl = lum(mr[n]) / max(lum(mo[n]), 1e-6); rc = np.log(r) - np.log(rl)
        if abs(math.log(rl)) > math.log(1.08) and (math.log(rl) * math.log(gl) < 0 or abs(math.log(gl)) < math.log(1.03)):
            print(f"  WARN {n}: wants {'brighter' if rl > 1 else 'darker'} x{rl:.2f} while the frame wants x{gl:.2f} -> change {n}'s material/light, not the exposure"); warned = True
        if np.linalg.norm(rc) > 0.06 and (np.dot(rc, gc) < 0 or np.linalg.norm(gc) < 0.03):
            print(f"  WARN {n}: wants {warmth(rc)} ({np.round(np.exp(rc), 2)}) while the frame wants {warmth(gc) if np.linalg.norm(gc) >= 0.03 else 'no tint'} -> recolour {n} locally, not the tint"); warned = True
        after = mr[n] / np.maximum(m_both[n], 1e-6)
        if np.abs(np.log(after)).max() > np.abs(np.log(r)).max() + 0.05:
            print(f"  WARN {n}: the suggested grade pushes it further off ({np.round(r, 2)} -> {np.round(after, 2)})"); warned = True
    if not warned: print("  no region fights the global correction")

    # forecast the scorer on each option (the tint lesson: a warm tint once cut dE but cost more hist than it gained)
    print("\nforecast (rae.bench metrics on the simulated frames, mean over times):")
    opts = {"current": (1.0, (1, 1, 1)), "exposure": (expo, (1, 1, 1)), "tint": (1.0, tint), "both": (expo, tint)}
    best, res = None, {}
    for k, (e, ti) in opts.items():
        ms = [bench.metrics(cv2.resize(r, bench.SZ, interpolation=cv2.INTER_AREA), cv2.resize(simulate(o, e, ti) if k != "current" else o, bench.SZ, interpolation=cv2.INTER_AREA)) for r, o in zip(refs, ours)]
        m = {q: round(float(np.mean([x[q] for x in ms])), 3) for q in ("ssim", "dE", "hist", "edge", "match")}; res[k] = m
        print(f"  {k:9s} match {m['match']:6.2f}   ssim {m['ssim']:.3f}  dE {m['dE']:5.1f}  hist {m['hist']:.3f}  edge {m['edge']:.3f}")
        if best is None or m["match"] > res[best]["match"]: best = k
    if res["tint"]["hist"] < res["current"]["hist"] - 0.02 and res["tint"]["dE"] < res["current"]["dE"]:
        print("  note: the tint lowers dE but costs hist - prefer fixing the regions flagged above")
    print(f"  best forecast: {best}" + ("" if best != "current" else " (leave the grade alone)"))


# ---------------------------------------------------------------- camsolve (new + generalised solvecam.py) ----------------------------------------------------------------
def focal(fov: float, size) -> float:
    return (size[1] / 2) / math.tan(math.radians(fov) / 2)


def pitch_word(p_deg: float) -> str:
    return "level" if abs(p_deg) < 0.05 else f"{abs(p_deg):.2f} deg {'UP' if p_deg > 0 else 'DOWN'}"


def cam_snippet(frm, look, fov) -> dict:
    return {"kind": "static", "from": [round(float(v), 3) for v in frm], "lookAt": [round(float(v), 3) for v in look], "fov": fov}


def solve_points(spec: dict, fov: float, size) -> None:
    """World points with known pixels -> camera position, yaw (+ = right) and pitch (+ = up). Same model as solvecam.py."""
    from scipy.optimize import least_squares
    F = focal(fov, size); cx, cy = size[0] / 2, size[1] / 2
    def proj(p, c):
        d = np.asarray(p, float) - c[:3]; cyw, syw = math.cos(c[3]), math.sin(c[3])
        x = cyw * d[0] - syw * (-d[2]); z = syw * d[0] + cyw * (-d[2])
        cp, sp = math.cos(c[4]), math.sin(c[4]); y = cp * d[1] - sp * z; zz = sp * d[1] + cp * z
        return np.array([cx + F * x / zz, cy - F * y / zz]), zz
    pts, dist = spec["pts"], spec.get("dist")
    def res(c):
        r = []
        for w, s in pts: q, _ = proj(w, c); r += list((q - s) / 10)
        if dist: _, zz = proj(dist[0], c); r.append((zz - dist[1]) * 20)
        return r
    x0 = spec.get("x0", [0, 0.8, 2.5, 0, 0]); x0 = list(x0[:3]) + [math.radians(x0[3]), math.radians(x0[4])] if spec.get("x0_deg") else x0
    sol = least_squares(res, x0); c = sol.x
    look = [c[0] + math.sin(c[3]) * math.cos(c[4]) * 3, c[1] + math.sin(c[4]) * 3, c[2] - math.cos(c[3]) * math.cos(c[4]) * 3]
    yd = math.degrees(c[3]); yw = "none" if abs(yd) < 0.05 else ("right" if yd > 0 else "left")
    print(f"from {np.round(c[:3], 3).tolist()}  yaw {yd:.2f} ({yw})  pitch {pitch_word(math.degrees(c[4]))}  "
          f"horizon y {cy + F * math.tan(c[4]):.0f}  cost {sol.cost:.3f}")
    for w, s in pts:
        q, zz = proj(w, c); print(f"  {w} -> px {np.round(q, 1).tolist()} (want {s}, off {np.hypot(*(q - s)):.1f} px, depth {zz:.2f} m)")
    print(json.dumps({"camera": cam_snippet(c[:3], look, fov)}))


def solve_character(a, fov: float, size) -> None:
    """A character standing facing the lens. Unknowns: horizontal distance D (lens -> the character's face plane, which
    is where the character's `at` goes unless --face-offset), lens height h, pitch p (+ = up) and, unless --scale is
    given, the character's scale. Observations (px, 540x960): head-block width, eye y, feet y, horizon y, and objects
    `H:Y[:DZ]` = a level edge H m high seen at screen y, DZ m nearer the lens than the character (default 0)."""
    from scipy.optimize import least_squares
    F = focal(fov, size); cy = size[1] / 2
    objs = []
    for o in a.obj or []:
        parts = [float(x) for x in o.split(":")]; objs.append((parts[0], parts[1], parts[2] if len(parts) > 2 else 0.0))
    free_s = a.scale is None
    def unpack(v): return (v[0], v[1], v[2], v[3] if free_s else a.scale)
    def depth_y(d, Y, h, p):  # camera depth and screen y of a point d m away (horizontal), Y m high
        dy = Y - h; z = d * math.cos(p) + dy * math.sin(p); v = -d * math.sin(p) + dy * math.cos(p); return z, cy - F * v / z
    names = []
    def res(v):
        D, h, p, s = unpack(v); r = []; names.clear()
        Wh, E = a.head_w * s, a.eye_h * s; fo = a.face_offset * s
        if a.head_px:
            z, _ = depth_y(D, E, h, p); r.append((F * Wh / z - a.head_px) * a.w_head); names.append("head width")
        if a.eye_y is not None: r.append(depth_y(D, E, h, p)[1] - a.eye_y); names.append("eye y")
        if a.feet_y is not None: r.append(depth_y(D + fo, 0.0, h, p)[1] - a.feet_y); names.append("feet y")
        if a.horizon_y is not None: r.append(cy + F * math.tan(p) - a.horizon_y); names.append("horizon y")
        for Hh, Y, dz in objs: r.append(depth_y(D + fo - dz, Hh, h, p)[1] - Y); names.append(f"obj {Hh}m@{Y:.0f}")
        return r
    s0 = a.scale or 1.0; D0 = F * a.head_w * s0 / a.head_px if a.head_px else 3.0
    x0 = [D0, max(0.3, a.eye_h * s0), 0.0] + ([s0] if free_s else [])
    n_obs = len(res(x0)); n_unk = len(x0)
    lb = [0.1, -5.0, -math.radians(80)] + ([0.1] if free_s else []); ub = [500.0, 200.0, math.radians(80)] + ([10.0] if free_s else [])
    sol = least_squares(res, x0, bounds=(lb, ub))
    D, h, p, s = unpack(sol.x); r = res(sol.x)
    pd = math.degrees(p); hy = cy + F * math.tan(p)
    print(f"scale {s:.3f}{' (solved)' if free_s else ''}   distance {D:.3f} m (lens -> face plane{'' if not a.face_offset else f'; -> character origin {D + a.face_offset * s:.3f}'})")
    print(f"lens height {h:.3f} m   pitch {pitch_word(pd)}   horizon y {hy:.0f}   eye height {a.eye_h * s:.3f} m   head block {a.head_w * s:.3f} m")
    if n_obs < n_unk: print(f"  UNDERDETERMINED: {n_obs} observations for {n_unk} unknowns - add --horizon-y, --feet-y or a second --obj (e.g. the far and near edge of a worktop)")
    for nm, e in zip(names, r): print(f"  {nm:14s} residual {e:+.1f} px")
    if n_obs > n_unk and max(abs(e) for e in r) > 6: print("  note: residuals over 6 px - the observations disagree (check the head-width constant or the horizon)")
    cx_char, cz_char = a.char_at
    lat = (a.face_x - size[0] / 2) / F * depth_y(D, a.eye_h * s, h, p)[0] if a.face_x is not None else 0.0   # + = character right of the axis
    cam_x = cx_char - lat; cam_z = cz_char + D + a.face_offset * s
    frm = [cam_x, h, cam_z]; look = [cam_x, h + (cam_z - cz_char) * math.tan(p), cz_char]
    print(json.dumps({"camera": cam_snippet(frm, look, fov), "character": {"at": [round(cx_char, 3), 0.0, round(cz_char, 3)], "scale": round(s, 3)}}))


def solve_horizon(a, fov: float, size) -> None:
    """Two image points on one receding level line. With their x and the line's direction (yaw, + = receding to the
    right; 0 = straight away from the lens) the vanishing point gives the horizon. With the line's height and the two
    points' horizontal distances it also gives lens height and pitch."""
    from scipy.optimize import least_squares
    F = focal(fov, size); cx, cy = size[0] / 2, size[1] / 2
    (x1, y1), (x2, y2) = a.p1, a.p2; hy = None
    if a.d1 is None or a.height is None:
        if abs(x2 - x1) < 1e-6: raise SystemExit("the two points share an x: give --height with --d1/--d2 instead")
        p = 0.0
        for _ in range(4):   # the vanishing point's x depends weakly on pitch
            vx = cx + F * math.tan(math.radians(a.yaw)) / math.cos(p); hy = y1 + (y2 - y1) * (vx - x1) / (x2 - x1); p = math.atan((hy - cy) / F)
        print(f"vanishing point x {vx:.0f} -> horizon y {hy:.0f}   pitch {pitch_word(math.degrees(p))}")
    if a.height is not None and a.d1 is not None and a.d2 is not None:
        def res(v):
            h, p = v; out = []
            for d, y in ((a.d1, y1), (a.d2, y2)):
                dy = a.height - h; z = d * math.cos(p) + dy * math.sin(p); vv = -d * math.sin(p) + dy * math.cos(p); out.append(cy - F * vv / z - y)
            if hy is not None: out.append(cy + F * math.tan(p) - hy)
            return out
        sol = least_squares(res, [a.height + 1.0, 0.0]); h, p = sol.x
        print(f"lens height {h:.3f} m   pitch {pitch_word(math.degrees(p))}   horizon y {cy + F * math.tan(p):.0f}   residuals {np.round(res(sol.x), 1).tolist()} px")
    elif a.height is not None and a.d1 is not None and hy is not None:
        p = math.atan((hy - cy) / F); el = math.atan((cy - y1) / F) + p; h = a.height - a.d1 * math.tan(el)
        print(f"lens height {h:.3f} m (from p1 at {a.d1} m)")


def cmd_camsolve(job: Job, a) -> None:
    size = tuple(int(v) for v in a.size.lower().split("x"))
    if a.mode == "points":
        spec = json.loads(Path(a.file).read_text(encoding="utf-8")) if a.file else json.loads(a.json)
        solve_points(spec, a.fov, size)
    elif a.mode == "char":
        if not a.head_px and a.scale is None: raise SystemExit("character mode needs --head-px or --scale")
        solve_character(a, a.fov, size)
    else: solve_horizon(a, a.fov, size)


# ---------------------------------------------------------------- CLI ----------------------------------------------------------------
def xy(s: str): return tuple(float(v) for v in s.split(","))


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(prog="python -m rae.shotlab", description=__doc__.split("\n")[0])
    ap.add_argument("--job", default="BENCH_022"); ap.add_argument("--priority", choices=["low", "normal"], default="low", help="low = idle class, like start /low")
    sub = ap.add_subparsers(dest="cmd", required=True)
    def common(p, times=True, ours=True, offset=True):
        p.add_argument("--job", default=argparse.SUPPRESS)
        if ours: p.add_argument("ours", help="our video: a path, or a file name in the job's renders folder")
        if times: p.add_argument("--times", help="reference seconds, comma separated"); p.add_argument("--shot", help="shot N or N-M (times default to its start/middle/end)")
        if offset: p.add_argument("--offset", type=float, help="ours time = ref time - offset (0 for a cumulative render)"); p.add_argument("--scene", help="offset = this scene's t0 (for a single-scene clip)")

    p = sub.add_parser("stills", help="build + render stills of a scene, sheet ref (top) vs ours (bottom)  [renders!]")
    p.add_argument("--job", default=argparse.SUPPRESS); p.add_argument("scene"); p.add_argument("--times"); p.add_argument("--shot"); p.add_argument("--tag", default="cmp")
    p.add_argument("--no-build", action="store_true"); p.add_argument("--scale", type=float, default=0.5)

    p = sub.add_parser("pass", help="build + render a pass, transitions, splice after PREV, score  [renders unless --norender]")
    p.add_argument("--job", default=argparse.SUPPRESS); p.add_argument("scene"); p.add_argument("n", help="pass number"); p.add_argument("--prev", required=True, help="cumulative render to splice after, e.g. ABCDX_pass6")
    p.add_argument("--shots", help="shots to score (default: the scene's ref_shot range)"); p.add_argument("--norender", action="store_true"); p.add_argument("--clip", help="with --norender: reuse this scene clip, e.g. Y_pass5")
    p.add_argument("--out-name"); p.add_argument("--no-build", action="store_true"); p.add_argument("--scale", type=float, default=0.5); p.add_argument("--force", action="store_true")

    p = sub.add_parser("peek", help="ref|ours sheet at the scored frames of the last quick render")
    p.add_argument("scene"); p.add_argument("--shot", type=int, nargs="*")
    p = sub.add_parser("assemble", help="render all listed scenes as clips, splice, concat  [renders full clips]")
    p.add_argument("scenes", help="scene letters in order, e.g. ABCDEFGHIJKLMNOPQRSTUVWXY"); p.add_argument("--out", required=True); p.add_argument("--force", action="store_true"); p.add_argument("--scale", type=float, default=0.5)
    p = sub.add_parser("camsearch", help="search camera distance + height for one shot by re-renders  [renders ~9x2 stills]")
    p.add_argument("scene"); p.add_argument("--shot", required=True); p.add_argument("--scale", type=float, default=0.5)
    p = sub.add_parser("fit", help="auto-fit per-shot grade curves + reframe, keep what the real score confirms  [renders 2x2 stills/shot]")
    p.add_argument("scene"); p.add_argument("--no-frame", action="store_true"); p.add_argument("--scale", type=float, default=0.5)
    p = sub.add_parser("quick", help="fast score: render only the scored frames, score them  [renders 2 stills/shot]")
    p.add_argument("scene"); p.add_argument("--shot"); p.add_argument("--no-build", action="store_true"); p.add_argument("--scale", type=float, default=0.5)
    p = sub.add_parser("sheet", help="ref (top) vs a rendered video (bottom) at times -> jpg"); common(p); p.add_argument("--out")
    p = sub.add_parser("compare", help="side-by-side ref | ours video with ref audio"); common(p, times=False)
    p.add_argument("--t", type=float); p.add_argument("--dur", type=float); p.add_argument("--shot"); p.add_argument("--out"); p.add_argument("--force", action="store_true")
    p.add_argument("--font", default="C:/Windows/Fonts/arial.ttf")
    for name, hlp in (("regions", "region mean colours ref vs ours and ratios"), ("colormatch", "suggest exposure + tint, flag regions to fix locally")):
        p = sub.add_parser(name, help=hlp); common(p)
        p.add_argument("--regions", help="inline JSON, a JSON file, or a preset key in <job>/regions.json (default: the shot's entry)")
        p.add_argument("--box", action="append", help="extra region name=x0,y0,x1,y1 (540x960)")
        if name == "colormatch": p.add_argument("--fit", default="all", help="region the exposure/tint are fitted to (default all)")

    p = sub.add_parser("camsolve", help="camera solves: points | char | horizon"); p.add_argument("--job", default=argparse.SUPPRESS)
    p.add_argument("mode", choices=["points", "char", "horizon"]); p.add_argument("--fov", type=float, default=40.0, help="vertical fov, deg"); p.add_argument("--size", default=f"{W}x{H}")
    p.add_argument("--json", help="points: {\"pts\": [[[x,y,z],[u,v]], ...], \"dist\": [[x,y,z], metres], \"x0\": [x,y,z,yaw,pitch]}"); p.add_argument("--file")
    p.add_argument("--head-px", type=float, help="head-block width in px"); p.add_argument("--eye-y", type=float); p.add_argument("--feet-y", type=float); p.add_argument("--horizon-y", type=float)
    p.add_argument("--scale", type=float, help="character scale (solved if omitted)"); p.add_argument("--obj", action="append", help="level edge H:Y[:DZ] (m, px, m nearer the lens)")
    p.add_argument("--head-w", type=float, default=0.268, help="head-block width per unit scale, m"); p.add_argument("--eye-h", type=float, default=1.19, help="eye height per unit scale, m (adult)")
    p.add_argument("--face-offset", type=float, default=0.0, help="face plane in front of the character origin, m per unit scale")
    p.add_argument("--face-x", type=float, help="face centre x px -> lateral placement"); p.add_argument("--char-at", type=xy, default=(0.0, 0.0), help="character x,z in the world (default 0,0)")
    p.add_argument("--w-head", type=float, default=1.0, help="weight of the head-width residual")
    p.add_argument("--p1", type=xy, help="horizon: x,y of the first point"); p.add_argument("--p2", type=xy); p.add_argument("--yaw", type=float, default=0.0)
    p.add_argument("--height", type=float, help="horizon: the level line's height, m"); p.add_argument("--d1", type=float); p.add_argument("--d2", type=float)

    a = ap.parse_args(argv)
    if a.priority == "low": lower_priority()
    if a.cmd == "camsolve" and a.mode == "horizon" and not (a.p1 and a.p2): raise SystemExit("horizon needs --p1 x,y and --p2 x,y")
    job = Job(a.job)
    {"stills": cmd_stills, "quick": cmd_quick, "fit": cmd_fit, "camsearch": cmd_camsearch, "assemble": cmd_assemble, "peek": cmd_peek, "pass": cmd_pass, "sheet": cmd_sheet, "compare": cmd_compare, "regions": cmd_regions,
     "colormatch": cmd_colormatch, "camsolve": cmd_camsolve}[a.cmd](job, a)


if __name__ == "__main__":
    main()
