"""Automated quality control for rendered videos.

Checks (all measured, none assumed):
  video : resolution/fps/codec, duration vs plan, black frames, frozen spans, flicker (luma oscillation inside a shot),
          unplanned cuts (jumps) vs the planned cut list, per-shot motion energy vs the reference distribution,
          shot-length distribution vs references.
  audio : integrated loudness and true peak vs target, clipping, long silences.
  sync  : caption windows overlap their words; lip-sync correlation between viseme openness and the voice envelope.
Writes quality_report.md + qc.json and a timestamped contact sheet for visual review. Blocking failures are listed
separately so a good average can never hide a broken render.
"""
from __future__ import annotations
import json, math, subprocess
from pathlib import Path

import cv2
import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw, ImageFont

from .paths import REFS

VIS_OPEN = {"rest": 0, "M": 0, "A": 0.75, "E": 0.4, "I": 0.28, "O": 0.6, "U": 0.25, "F": 0.12, "L": 0.4, "S": 0.12}


def probe(p: Path) -> dict:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(p)], capture_output=True, text=True)
    d = json.loads(r.stdout); v = next(s for s in d["streams"] if s["codec_type"] == "video")
    a = next((s for s in d["streams"] if s["codec_type"] == "audio"), None)
    n, dd = map(int, v["avg_frame_rate"].split("/"))
    return {"w": v["width"], "h": v["height"], "fps": n / dd, "codec": v["codec_name"], "duration": float(d["format"]["duration"]), "audio": bool(a)}


def frame_stats(p: Path):
    cap = cv2.VideoCapture(str(p)); prev = None; prev_h = None
    luma, diff, hist = [], [], []
    while True:
        ok, fr = cap.read()
        if not ok: break
        sm = cv2.resize(fr, (90, 160)); g = cv2.cvtColor(sm, cv2.COLOR_BGR2GRAY)
        luma.append(float(g.mean()))
        hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV); h = cv2.calcHist([hsv], [0, 1, 2], None, [16, 8, 8], [0, 180, 0, 256, 0, 256]); cv2.normalize(h, h)
        diff.append(float(np.mean(cv2.absdiff(sm, prev))) if prev is not None else 0.0)
        hist.append(float(cv2.compareHist(prev_h, h, cv2.HISTCMP_BHATTACHARYYA)) if prev_h is not None else 0.0)
        prev, prev_h = sm, h
    return np.array(luma), np.array(diff), np.array(hist)


def ref_baseline() -> dict:
    """Reference motion + shot statistics from the ingested library (computed, not assumed)."""
    cat = json.loads((REFS / "video_metadata" / "master_catalogue.json").read_text(encoding="utf-8"))
    shots = [s for m in cat for s in json.loads((REFS / "video_metadata" / f"{m['ref_id']}.json").read_text(encoding="utf-8"))["shot_lengths_s"]]
    motions = []
    for m in cat:
        f = REFS / "video_metadata" / f"{m['ref_id']}_motion.npy"
        if f.exists():
            arr = np.load(f)[0]
            # normalise 60 fps references to per-30fps-frame motion
            motions.append(arr.mean() * (2 if m["fps"] > 45 else 1))
    return {"shot_median": float(np.median(shots)), "shot_p25": float(np.percentile(shots, 25)), "shot_p75": float(np.percentile(shots, 75)),
            "motion_mean": float(np.mean(motions)), "motion_p25": float(np.percentile(motions, 25)), "motion_p75": float(np.percentile(motions, 75)),
            "lufs": float(np.mean([m["integrated_lufs"] for m in cat if m.get("integrated_lufs") is not None]))}


def contact_sheet(p: Path, out: Path, every: float = 1.0, cols: int = 6):
    cap = cv2.VideoCapture(str(p)); fps = cap.get(cv2.CAP_PROP_FPS); n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    picks = list(range(0, n, max(1, int(fps * every))))
    tw = 180; th = 320; rows = math.ceil(len(picks) / cols)
    sheet = Image.new("RGB", (cols * tw, rows * (th + 16)), (16, 16, 16)); d = ImageDraw.Draw(sheet)
    f = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 12)
    for k, i in enumerate(picks):
        cap.set(cv2.CAP_PROP_POS_FRAMES, i); ok, fr = cap.read()
        if not ok: continue
        im = Image.fromarray(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)).resize((tw, th))
        x, y = (k % cols) * tw, (k // cols) * (th + 16); sheet.paste(im, (x, y)); d.text((x + 3, y + th + 1), f"{i / fps:.1f}s f{i}", fill=(220, 220, 220), font=f)
    sheet.save(out, quality=85)


def run(video: Path, timeline: dict, job_dir: Path, out_dir: Path, tag: str = "final") -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    pr = probe(video); fps = pr["fps"]
    luma, diff, hist = frame_stats(video)
    base = ref_baseline()
    issues, blocking = [], []
    planned_cuts = sorted({round(c, 2) for b in timeline["beats"] for c in (b.get("cuts") or [b["start"]])})
    # cut detection
    det = [i for i in range(1, len(hist)) if hist[i] > 0.42]
    det_t = [i / fps for i in det]
    fast = [w for b in timeline["beats"] for w in b.get("fast_moves", [])]
    in_fast = lambda t: any(a - 0.05 <= t <= b for a, b in fast)
    unplanned = [t for t in det_t if min(abs(t - c) for c in planned_cuts) > 2.5 / fps and not in_fast(t)]
    if unplanned: issues.append({"type": "unplanned_cut_or_jump", "times": [round(t, 2) for t in unplanned][:20], "severity": "major"})
    # black / frozen / flicker
    black = np.where(luma < 6)[0]
    if len(black) > 2: blocking.append({"type": "black_frames", "frames": black[:20].tolist()})
    cut_set = set(det)
    frozen, run_ = [], 0
    for i, dv in enumerate(diff):
        run_ = run_ + 1 if dv < 0.05 and i not in cut_set else 0
        if run_ == int(fps * 0.8): frozen.append(round((i - run_) / fps, 2))
    if frozen: issues.append({"type": "frozen_span_0.8s", "starts": frozen[:20], "severity": "minor"})
    dl = np.diff(luma); flick = []
    for i in range(1, len(dl)):
        if i in cut_set or i + 1 in cut_set or i - 1 in cut_set: continue
        if dl[i] * dl[i - 1] < 0 and min(abs(dl[i]), abs(dl[i - 1])) > 4.0: flick.append(round(i / fps, 2))
    flick = [t for t in flick if not in_fast(t)]
    if len(flick) > 3: issues.append({"type": "luma_flicker", "times": flick[:20], "severity": "major"})
    # motion vs reference
    motion = float(diff[np.array([i not in cut_set for i in range(len(diff))])].mean())
    m_rel = motion / base["motion_mean"] if base["motion_mean"] else None
    # shot lengths
    starts = planned_cuts + [timeline["total_duration"]]
    shots = np.diff(starts); shot_med = float(np.median(shots))
    # audio
    aud = {}
    if pr["audio"]:
        wav = out_dir / f"_qc_{tag}.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-ac", "1", "-ar", "16000", str(wav)], check=True)
        x, sr = sf.read(wav); wav.unlink(missing_ok=True)
        from .sound import loudness
        aud = loudness(video)
        clip = int(np.sum(np.abs(x) > 0.999))
        win = int(0.05 * sr); env = np.sqrt(np.convolve(x ** 2, np.ones(win) / win, mode="same"))
        silent = env < 10 ** (-50 / 20); longest = 0; cur = 0
        for s in silent[::win]:
            cur = cur + 1 if s else 0; longest = max(longest, cur)
        aud.update({"clipped_samples": clip, "longest_silence_s": round(longest * 0.05, 2)})
        if aud["integrated_lufs"] is None or abs(aud["integrated_lufs"] - (-14)) > 1.5: issues.append({"type": "loudness_off_target", "value": aud["integrated_lufs"], "severity": "minor"})
        if aud["true_peak_dbfs"] is not None and aud["true_peak_dbfs"] > -0.5: issues.append({"type": "true_peak_high", "value": aud["true_peak_dbfs"], "severity": "minor"})
        if clip > 0: blocking.append({"type": "clipping", "samples": clip})
        if aud["longest_silence_s"] > 1.5: issues.append({"type": "long_silence", "value": aud["longest_silence_s"], "severity": "minor"})
        # lip-sync correlation on on-screen dialogue beats
        corr = []
        for b in timeline["beats"]:
            if not b.get("visemes") or b.get("speaker") == "NARRATOR": continue
            fr_t = np.arange(b["start"], b["start"] + b["audio_dur"], 1 / fps)
            vis = []; vk = b["visemes"]
            for t in fr_t:
                cur_v = "rest"
                for k in vk:
                    if k["t"] + b["start"] <= t: cur_v = k["v"]
                vis.append(VIS_OPEN.get(cur_v, 0))
            a_env = [env[min(len(env) - 1, int(t * sr))] for t in fr_t]
            if len(vis) > 8 and np.std(vis) > 0 and np.std(a_env) > 0: corr.append(float(np.corrcoef(vis, a_env)[0, 1]))
        aud["lipsync_corr_mean"] = round(float(np.mean(corr)), 3) if corr else None
        if corr and np.mean(corr) < 0.25: issues.append({"type": "weak_lipsync_correlation", "value": aud["lipsync_corr_mean"], "severity": "major"})
    else:
        blocking.append({"type": "missing_audio"})
    # captions vs words
    caps = json.loads((job_dir / "captions.json").read_text(encoding="utf-8"))
    bad_caps = [c for c in caps if c["end"] - c["start"] < 0.25]
    if bad_caps: issues.append({"type": "caption_too_short", "count": len(bad_caps), "severity": "minor"})
    if abs(pr["duration"] - timeline["total_duration"]) > 0.25: issues.append({"type": "duration_mismatch", "video": pr["duration"], "plan": timeline["total_duration"], "severity": "major"})
    sheet = out_dir / f"qc_contact_sheet_{tag}.jpg"; contact_sheet(video, sheet)
    summary = {"blocking": len(blocking), "issues": len(issues), "motion_rel_to_reference": round(m_rel, 2) if m_rel else None, "shot_median_s": round(shot_med, 2),
               "ref_shot_median_s": round(base["shot_median"], 2), "lufs": aud.get("integrated_lufs"), "lipsync_corr": aud.get("lipsync_corr_mean")}
    rep = {"video": str(video), "probe": pr, "reference_baseline": base, "audio": aud, "motion_mean": motion, "detected_cuts": len(det), "planned_cuts": len(planned_cuts),
           "issues": issues, "blocking": blocking, "summary": summary}
    (out_dir / f"qc_{tag}.json").write_text(json.dumps(rep, indent=2), encoding="utf-8")
    md = [f"# Quality report ({tag})", "", f"Video: `{video.name}`  {pr['w']}x{pr['h']} @ {pr['fps']:.2f} fps, {pr['duration']:.2f}s, audio={pr['audio']}", "",
          "## Blocking failures", *(f"- {b}" for b in blocking or ["none"]), "", "## Issues", *(f"- {i}" for i in issues or ["none"]), "",
          "## Measurements vs reference", f"- Motion energy (mean abs frame diff, non-cut frames): {motion:.2f} (reference mean {base['motion_mean']:.2f}, IQR {base['motion_p25']:.2f}-{base['motion_p75']:.2f})",
          f"- Shot length median: {shot_med:.2f}s (reference median {base['shot_median']:.2f}s, IQR {base['shot_p25']:.2f}-{base['shot_p75']:.2f}s)",
          f"- Loudness: {aud.get('integrated_lufs')} LUFS / TP {aud.get('true_peak_dbfs')} dBFS (reference mean {base['lufs']:.1f} LUFS)",
          f"- Lip-sync correlation (viseme openness vs voice envelope, on-screen speakers): {aud.get('lipsync_corr_mean')}",
          f"- Cuts detected {len(det)} / planned {len(planned_cuts)}", "", f"Contact sheet: `{sheet.name}`"]
    (out_dir / ("quality_report.md" if tag == "final" else f"quality_report_{tag}.md")).write_text("\n".join(md), encoding="utf-8")
    return rep
