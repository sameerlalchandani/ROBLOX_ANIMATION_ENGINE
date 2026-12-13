"""Measure when REF_022's on-screen caption actually changes word, and pin each transcript word to that time.
Writes ref_caption_times.json: [{w, s_transcript, s_screen}]. Whisper word starts drift -0.1..+0.2 s from what the
reel shows; a frame-matched benchmark must use the screen times.   python -P measure_captions.py"""
import json, subprocess
from pathlib import Path
import numpy as np
HERE = Path(__file__).parent; ROOT = HERE.parents[2]
R = ROOT / "01_REFERENCE_LIBRARY/original_videos/REF_022_DgmsU9LoIkv.mp4"
W, H = 270, 480
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(R), "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
n = len(raw) // (W * H); fr = np.frombuffer(raw[: n * W * H], np.uint8).reshape(n, H, W)
fps = float(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", str(R)], capture_output=True, text=True).stdout.strip().split("/")[0]) / float(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", str(R)], capture_output=True, text=True).stdout.strip().split("/")[1])
band = fr[:, int(H * 0.73): int(H * 0.83), 30:240] > 235
ch = []
for i in range(1, n):
    a, b = band[i - 1], band[i]; u = (a ^ b).sum(); s = max(1, a.sum() + b.sum())
    if u / s > 0.5 and b.sum() > 30: ch.append(i / fps)
clusters, last = [], -1.0   # a word's pop-in animation fires several changes in a row: keep the first
for t in ch:
    if t - last > 0.1: clusters.append(t)
    last = t
tr = json.loads((ROOT / "01_REFERENCE_LIBRARY/transcripts/REF_022.json").read_text(encoding="utf-8"))
words = [w for s in tr["segments"] for w in s["words"]]
# monotonic DP alignment words <-> caption changes (two words can share a transcript start; greedy slips)
NW, NC = len(words), len(clusters); INF = 1e9
def mcost(i, k):
    d = clusters[k] - words[i]["s"]
    return abs(d - 0.05) if -0.32 < d < 0.35 else INF
SW, SC = 0.35, 0.12   # skip a word (caption merged / missed) / skip a change (pop-in flicker)
D = np.full((NW + 1, NC + 1), INF); D[0, :] = np.arange(NC + 1) * SC; D[:, 0] = np.arange(NW + 1) * SW
B = np.zeros((NW + 1, NC + 1), np.int8)
for i in range(1, NW + 1):
    for k in range(1, NC + 1):
        opts = (D[i - 1, k - 1] + mcost(i - 1, k - 1), D[i - 1, k] + SW, D[i, k - 1] + SC)
        b = int(np.argmin(opts)); D[i, k] = opts[b]; B[i, k] = b
i, k, pin = NW, NC, {}
while i > 0 and k > 0:
    b = B[i, k]
    if b == 0: pin[i - 1] = clusters[k - 1]; i -= 1; k -= 1
    elif b == 1: i -= 1
    else: k -= 1
out = [{"w": w["w"].strip(), "s_transcript": w["s"], "s_screen": (round(pin[n_], 3) if n_ in pin else None)} for n_, w in enumerate(words)]
# unpinned words: transcript start shifted by the mean offset of the nearest pinned neighbours (kept after the previous word)
for n_, o in enumerate(out):
    if o["s_screen"] is None:
        nb = [x for x in out[max(0, n_ - 3): n_ + 4] if x["s_screen"] is not None]
        off = float(np.mean([x["s_screen"] - x["s_transcript"] for x in nb])) if nb else 0.0
        prev = out[n_ - 1]["s_screen"] if n_ else 0.0
        o["s_screen"] = round(max(o["s_transcript"] + off, (prev or 0) + 0.05), 3); o["interp"] = True
(HERE / "ref_caption_times.json").write_text(json.dumps(out, indent=0), encoding="utf-8")
hit = sum(1 for o in out if o["s_screen"] is not None)
print(f"{n} frames @ {fps:.2f}fps, {len(clusters)} caption changes, {hit}/{len(out)} words pinned")
print([(o["w"], o["s_transcript"], o["s_screen"]) for o in out[:30]])
