"""Reference-match benchmark: score our render against a reference reel, shot by shot, and build a side-by-side.

    python -P -m rae.bench score  --ref REF.mp4 --ours OURS.mp4 --meta REF.json [--shots 1-11] --out DIR
    python -P -m rae.bench compare --ref REF.mp4 --ours OURS.mp4 --out compare.mp4 [--to 17.15]

Metrics per shot, at the shot's start and end frames (scored at 270x480):
  ssim   structural similarity of greyscale (layout, silhouettes)       1.0 = identical
  dE     mean CIE Lab colour distance (grade, palette)                    0 = identical
  hist   luminance histogram correlation (exposure, contrast)             1.0 = identical
  edge   Dice overlap of Canny edge maps, 3 px tolerance (placement)      1.0 = identical
  match  0-100 composite: 40*ssim + 25*max(0,1-dE/40) + 15*hist + 20*edge
"""
from __future__ import annotations
import argparse, json, subprocess
from pathlib import Path
import cv2
import numpy as np

SZ = (270, 480)


def frame_at(video: str, t: float) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(0.0, t):.3f}", "-i", video, "-frames:v", "1",
                          "-vf", f"scale={SZ[0]}:{SZ[1]}", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], capture_output=True, check=True).stdout
    if len(raw) < SZ[0] * SZ[1] * 3: raise RuntimeError(f"no frame at {t:.3f}s in {video}")
    return np.frombuffer(raw[: SZ[0] * SZ[1] * 3], np.uint8).reshape(SZ[1], SZ[0], 3)


def ssim(a: np.ndarray, b: np.ndarray) -> float:
    a = a.astype(np.float64); b = b.astype(np.float64)
    C1, C2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    g = lambda x: cv2.GaussianBlur(x, (11, 11), 1.5)
    ma, mb = g(a), g(b); va, vb, cov = g(a * a) - ma * ma, g(b * b) - mb * mb, g(a * b) - ma * mb
    return float((((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2))).mean())


def metrics(r: np.ndarray, o: np.ndarray) -> dict:
    gr, go = cv2.cvtColor(r, cv2.COLOR_BGR2GRAY), cv2.cvtColor(o, cv2.COLOR_BGR2GRAY)
    s = ssim(gr, go)
    lr, lo = cv2.cvtColor(r, cv2.COLOR_BGR2LAB).astype(np.float32), cv2.cvtColor(o, cv2.COLOR_BGR2LAB).astype(np.float32)
    lr[..., 0] *= 100 / 255; lo[..., 0] *= 100 / 255; lr[..., 1:] -= 128; lo[..., 1:] -= 128
    dE = float(np.sqrt(((lr - lo) ** 2).sum(-1)).mean())
    hr, ho = (cv2.calcHist([g], [0], None, [32], [0, 256]) for g in (gr, go))
    h = float(cv2.compareHist(hr, ho, cv2.HISTCMP_CORREL))
    er, eo = cv2.Canny(gr, 60, 140) > 0, cv2.Canny(go, 60, 140) > 0
    k = np.ones((7, 7), np.uint8)
    hit_r = (er & (cv2.dilate(eo.astype(np.uint8), k) > 0)).sum(); hit_o = (eo & (cv2.dilate(er.astype(np.uint8), k) > 0)).sum()
    e = float((hit_r + hit_o) / max(1, er.sum() + eo.sum()))
    m = 40 * max(0, s) + 25 * max(0, 1 - dE / 40) + 15 * max(0, h) + 20 * e
    return {"ssim": round(s, 3), "dE": round(dE, 1), "hist": round(h, 3), "edge": round(e, 3), "match": round(m, 1)}


def parse_range(r: str | None, n: int) -> list[int]:
    if not r: return list(range(1, n + 1))
    a, _, b = r.partition("-"); return list(range(int(a), int(b or a) + 1))


def score(ref: str, ours: str, meta: str, shots: str | None, out: Path) -> dict:
    d = json.loads(Path(meta).read_text(encoding="utf-8"))
    st, ln = d["shot_starts_s"], d["shot_lengths_s"]
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    for i in parse_range(shots, len(st)):
        s, l = st[i - 1], ln[i - 1]
        for tag, t in (("a", s + min(0.05, l / 3)), ("b", s + l - min(0.07, l / 3))):
            r, o = frame_at(ref, t), frame_at(ours, t)
            m = metrics(r, o); rows.append({"shot": i, "pos": tag, "t": round(t, 3), **m})
            cv2.imwrite(str(out / f"shot{i:02d}{tag}.jpg"), np.hstack([r, o]))
    avg = {k: round(float(np.mean([x[k] for x in rows])), 3) for k in ("ssim", "dE", "hist", "edge", "match")}
    lines = ["| shot | pos | t | ssim | dE | hist | edge | match |", "|---|---|---|---|---|---|---|---|"]
    lines += [f"| {x['shot']} | {x['pos']} | {x['t']} | {x['ssim']} | {x['dE']} | {x['hist']} | {x['edge']} | {x['match']} |" for x in rows]
    lines.append(f"| **mean** | | | {avg['ssim']} | {avg['dE']} | {avg['hist']} | {avg['edge']} | **{avg['match']}** |")
    (out / "score.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    (out / "score.json").write_text(json.dumps({"rows": rows, "mean": avg}, indent=1), encoding="utf-8")
    return avg


FONT = r"fontfile='C\:/Windows/Fonts/arialbd.ttf':" if Path("C:/Windows/Fonts/arialbd.ttf").exists() else ""  # drawtext crashes without fontconfig on Windows


def compare(ref: str, ours: str, out: str, to: float | None) -> None:
    dur = ["-t", f"{to:.3f}"] if to else []
    subprocess.run(["ffmpeg", "-v", "error", "-y", *dur, "-i", ref, *dur, "-i", ours, "-filter_complex",
                    "[0:v]scale=540:960,fps=30,drawtext="+FONT+"text='REFERENCE':x=12:y=12:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.5[a];"
                    "[1:v]scale=540:960,fps=30,drawtext="+FONT+"text='OURS':x=12:y=12:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.5[b];[a][b]hstack=2[v]",
                    "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-crf", "22", "-preset", "veryfast", "-c:a", "aac", "-shortest", out], check=True)


def pairs(ref: str, stills_dir: str, t0: float, fps: float, out: str, h: int = 640) -> None:
    """Sheet of reference (top) vs our stills (bottom) for every frame_NNNNN.png in stills_dir (scene-local frames)."""
    cols = []
    for f in sorted(Path(stills_dir).glob("frame_*.png")):
        n = int(f.stem.split("_")[1]); t = t0 + n / fps
        r = frame_at(ref, t); o = cv2.resize(cv2.imread(str(f)), SZ)
        col = np.vstack([r, o]); cv2.putText(col, f"{t:.2f}s", (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        cols.append(col)
    sheet = np.hstack(cols); k = h * 2 / sheet.shape[0]
    cv2.imwrite(out, cv2.resize(sheet, (int(sheet.shape[1] * k), h * 2)))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("cmd", choices=["score", "compare", "pairs"]); ap.add_argument("--stills"); ap.add_argument("--t0", type=float, default=0.0); ap.add_argument("--fps", type=float, default=60)
    ap.add_argument("--ref", required=True); ap.add_argument("--ours"); ap.add_argument("--meta"); ap.add_argument("--shots")
    ap.add_argument("--out", required=True); ap.add_argument("--to", type=float)
    a = ap.parse_args()
    if a.cmd == "score": print(json.dumps(score(a.ref, a.ours, a.meta, a.shots, Path(a.out))))
    elif a.cmd == "pairs": pairs(a.ref, a.stills, a.t0, a.fps, a.out)
    else: compare(a.ref, a.ours, a.out, a.to)
