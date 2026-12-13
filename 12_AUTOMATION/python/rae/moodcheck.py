"""Mood calibration: render a set under each mood (rae.sets preview "set:mood") and measure the frames against the mood's
REF_022 band (mean luma, mean HSV saturation, warmth = mean R - mean B, on 90x160 thumbnails, as shotcheck --look does).

    python -m rae.moodcheck classroom_day:golden bedroom_night:tense ...   -> table + a contact sheet per run
"""
from __future__ import annotations
import json, subprocess, sys
from pathlib import Path
from PIL import Image
import numpy as np

from .paths import ROOT, ENGINE
from . import sets as SETS

PREV = SETS.TESTS / "preview"


def measure(png: Path) -> dict:
    im = Image.open(png).convert("RGB").resize((90, 160)); a = np.asarray(im).astype(float)
    hsv = np.asarray(im.convert("HSV")).astype(float)
    luma = (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]).mean()
    return {"luma": round(luma, 1), "sat": round(hsv[..., 1].mean(), 1), "warmth": round((a[..., 0] - a[..., 2]).mean(), 1)}


def run(names: list[str]) -> list[dict]:
    moods = json.loads(SETS.MOODS_FILE.read_text(encoding="utf8")); rows = []
    for n in names:
        sc = SETS.preview_scene(n); f = PREV / f"{n.replace(':', '__')}.json"; f.write_text(json.dumps(sc, indent=1), encoding="utf8")
        d = PREV / f.stem
        subprocess.run(["node", "render/render.mjs", "--scene", str(f), "--stills", "15,45,75", "--stills-dir", str(d), "--scale", "0.35"], cwd=ENGINE, capture_output=True, timeout=600)
        ms = [measure(p) for p in sorted(d.glob("frame_*.png"))]
        avg = {k: round(sum(m[k] for m in ms) / len(ms), 1) for k in ms[0]}
        t = moods[sc["mood"]]["targets"]; ok = all(t[k][0] * (0.85 if k != "warmth" else 1) - (15 if k == "warmth" else 0) <= avg[k] <= t[k][1] * (1.15 if k != "warmth" else 1) + (15 if k == "warmth" else 0) for k in t)
        rows.append({"run": n, **avg, "band": t, "ok": ok}); print(f"{'ok ' if ok else 'OUT'} {n:28s} luma {avg['luma']:6} sat {avg['sat']:6} warm {avg['warmth']:6}   band {t}", flush=True)
    return rows


if __name__ == "__main__":
    run(sys.argv[1:])
