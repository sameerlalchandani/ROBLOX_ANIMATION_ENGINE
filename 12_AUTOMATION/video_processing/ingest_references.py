"""Reference ingestion: inventory, shot detection, frames, contact sheets, audio, transcripts.

Usage: python -I ingest_references.py <ROOT> [--skip-transcribe]
Outputs go under <ROOT>/01_REFERENCE_LIBRARY. Idempotent: skips work already done.
"""
import json, os, re, subprocess, sys, glob, math, csv
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(sys.argv[1])
LIB = ROOT / "01_REFERENCE_LIBRARY"
VIDS = sorted((LIB / "original_videos").glob("REF_*.mp4"))
SKIP_TX = "--skip-transcribe" in sys.argv
SAMPLE_FPS = 4  # temporal sampling for frame library
CUT_THRESH = 0.42  # histogram-distance threshold for hard cuts


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")


def probe(path):
    out = run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)])
    d = json.loads(out.stdout)
    v = next(s for s in d["streams"] if s["codec_type"] == "video")
    a = next((s for s in d["streams"] if s["codec_type"] == "audio"), None)
    num, den = map(int, v["avg_frame_rate"].split("/"))
    fps = num / den if den else 0
    dur = float(d["format"]["duration"])
    return {
        "duration_s": round(dur, 3), "width": v["width"], "height": v["height"],
        "fps": round(fps, 3), "codec": v["codec_name"], "pix_fmt": v.get("pix_fmt"),
        "frames": int(v.get("nb_frames") or round(dur * fps)),
        "size_mb": round(int(d["format"]["size"]) / 1e6, 2),
        "bitrate_kbps": round(int(d["format"].get("bit_rate", 0)) / 1000),
        "audio": bool(a), "audio_codec": a and a["codec_name"],
        "audio_sr": a and int(a["sample_rate"]), "audio_channels": a and a.get("channels"),
        "aspect": f"{v['width']}:{v['height']}",
        "orientation": "portrait" if v["height"] > v["width"] else "landscape",
    }


def detect_shots(path):
    """Full-frame pass: HSV histogram distance + mean abs diff per frame. Returns cuts and per-frame motion."""
    cap = cv2.VideoCapture(str(path))
    prev_h, prev_small, idx = None, None, 0
    cuts, motion, dists = [0], [], []
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        small = cv2.resize(fr, (90, 160))
        hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
        h = cv2.calcHist([hsv], [0, 1, 2], None, [16, 8, 8], [0, 180, 0, 256, 0, 256])
        cv2.normalize(h, h)
        if prev_h is not None:
            dist = cv2.compareHist(prev_h, h, cv2.HISTCMP_BHATTACHARYYA)
            mad = float(np.mean(cv2.absdiff(small, prev_small)))
            dists.append(dist); motion.append(mad)
            if dist > CUT_THRESH and idx - cuts[-1] > 4:
                cuts.append(idx)
        else:
            dists.append(0.0); motion.append(0.0)
        prev_h, prev_small = h, small
        idx += 1
    cap.release()
    return cuts, motion, dists, idx


def extract_frames(path, out_dir, fps, cuts, vfps):
    out_dir.mkdir(parents=True, exist_ok=True)
    if not any(out_dir.glob("s_*.jpg")):
        run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", f"fps={fps},scale=540:-2", "-q:v", "3",
             str(out_dir / "s_%05d.jpg")])
    # dense frames around each cut (-3..+3 frames) at full res
    cut_dir = out_dir / "cuts"; cut_dir.mkdir(exist_ok=True)
    if not any(cut_dir.glob("*.jpg")):
        cap = cv2.VideoCapture(str(path))
        want = sorted({f for c in cuts[1:] for f in range(max(0, c - 3), c + 4)})
        wi, i = 0, 0
        while wi < len(want):
            ok, fr = cap.read()
            if not ok:
                break
            if i == want[wi]:
                cv2.imwrite(str(cut_dir / f"f{i:05d}_t{i / vfps:07.3f}.jpg"), fr, [cv2.IMWRITE_JPEG_QUALITY, 88])
                wi += 1
            i += 1
        cap.release()


def font(sz):
    for f in ["C:/Windows/Fonts/consola.ttf", "C:/Windows/Fonts/arial.ttf"]:
        if os.path.exists(f):
            return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


def contact_sheet(frame_dir, out, ref_id, step_s=1.0, cols=8):
    files = sorted(frame_dir.glob("s_*.jpg"))
    stride = max(1, int(SAMPLE_FPS * step_s))
    picks = files[::stride]
    if not picks:
        return
    tw = 200; th = int(tw * 16 / 9)
    rows = math.ceil(len(picks) / cols)
    sheet = Image.new("RGB", (cols * tw, rows * (th + 18) + 30), (16, 16, 16))
    d = ImageDraw.Draw(sheet); f = font(13)
    d.text((6, 6), f"{ref_id}  every {step_s}s", fill=(240, 240, 240), font=font(16))
    for k, p in enumerate(picks):
        n = int(p.stem.split("_")[1]) - 1
        t = n / SAMPLE_FPS
        im = Image.open(p).resize((tw, th))
        x, y = (k % cols) * tw, 30 + (k // cols) * (th + 18)
        sheet.paste(im, (x, y))
        d.text((x + 4, y + th + 2), f"t={t:06.2f}s", fill=(200, 200, 200), font=f)
    sheet.save(out, quality=85)


def cut_sheet(path, cuts, vfps, out, ref_id, cols=6):
    """First frame of every shot, labelled with shot number, frame and timestamp."""
    cap = cv2.VideoCapture(str(path))
    tw = 220; th = int(tw * 16 / 9)
    rows = math.ceil(len(cuts) / cols)
    sheet = Image.new("RGB", (cols * tw, rows * (th + 18) + 30), (16, 16, 16))
    d = ImageDraw.Draw(sheet); f = font(13)
    d.text((6, 6), f"{ref_id}  shot starts ({len(cuts)} shots)", fill=(240, 240, 240), font=font(16))
    for k, c in enumerate(cuts):
        cap.set(cv2.CAP_PROP_POS_FRAMES, min(c + 2, c + 2))
        ok, fr = cap.read()
        if not ok:
            continue
        im = Image.fromarray(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)).resize((tw, th))
        x, y = (k % cols) * tw, 30 + (k // cols) * (th + 18)
        sheet.paste(im, (x, y))
        d.text((x + 4, y + th + 2), f"#{k + 1} f{c} {c / vfps:.2f}s", fill=(200, 200, 200), font=f)
    cap.release()
    sheet.save(out, quality=85)


def loudness(path):
    r = run(["ffmpeg", "-nostats", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"])
    txt = r.stderr
    def grab(pat):
        m = re.findall(pat, txt)
        return float(m[-1]) if m else None
    return {"integrated_lufs": grab(r"I:\s+(-?[\d.]+) LUFS"), "lra_lu": grab(r"LRA:\s+(-?[\d.]+) LU"),
            "true_peak_dbfs": grab(r"Peak:\s+(-?[\d.]+) dBFS")}


def main():
    cat = []
    meta_dir = LIB / "video_metadata"; meta_dir.mkdir(exist_ok=True)
    for path in VIDS:
        ref_id = "_".join(path.stem.split("_")[:2]); code = path.stem.split("_", 2)[2]
        mfile = meta_dir / f"{ref_id}.json"
        if mfile.exists():
            m = json.loads(mfile.read_text(encoding="utf-8"))
        else:
            print("probe+shots", ref_id, flush=True)
            m = {"ref_id": ref_id, "shortcode": code, "filename": path.name, **probe(path)}
            cuts, motion, dists, nfr = detect_shots(path)
            m["decoded_frames"] = nfr
            m["shot_starts_frames"] = cuts
            m["shot_starts_s"] = [round(c / m["fps"], 3) for c in cuts]
            bounds = cuts + [nfr]
            m["shot_lengths_s"] = [round((bounds[i + 1] - bounds[i]) / m["fps"], 3) for i in range(len(cuts))]
            m["shot_count"] = len(cuts)
            m["avg_shot_s"] = round(m["duration_s"] / len(cuts), 3)
            m["motion_mean_abs_diff"] = round(float(np.mean(motion)), 3)
            m["integrity_ok"] = abs(nfr - m["frames"]) <= 3
            m.update(loudness(path))
            np.save(meta_dir / f"{ref_id}_motion.npy", np.array([motion, dists]))
            info = LIB / "video_metadata" / "info_json" / f"{path.stem}.info.json"
            if info.exists():
                i = json.loads(info.read_text(encoding="utf-8"))
                m.update({"caption": i.get("description"), "likes": i.get("like_count"),
                          "comments": i.get("comment_count"), "upload_date": i.get("upload_date"),
                          "url": f"https://www.instagram.com/reel/{code}/"})
            mfile.write_text(json.dumps(m, indent=2, ensure_ascii=False), encoding="utf-8")
        cat.append(m)

        fdir = LIB / "extracted_frames" / ref_id
        extract_frames(path, fdir, SAMPLE_FPS, m["shot_starts_frames"], m["fps"])
        cs = LIB / "contact_sheets" / f"{ref_id}_timeline.jpg"
        if not cs.exists():
            contact_sheet(fdir, cs, ref_id)
        ss = LIB / "contact_sheets" / f"{ref_id}_shots.jpg"
        if not ss.exists():
            cut_sheet(path, m["shot_starts_frames"], m["fps"], ss, ref_id)

        wav = LIB / "extracted_audio" / f"{ref_id}.wav"
        if m["audio"] and not wav.exists():
            run(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", "16000", str(wav)])
            run(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-c:a", "copy",
                 str(LIB / "extracted_audio" / f"{ref_id}.m4a")])

    # catalogue
    keys = ["ref_id", "shortcode", "upload_date", "duration_s", "width", "height", "fps", "frames", "codec",
            "size_mb", "audio", "audio_sr", "shot_count", "avg_shot_s", "integrated_lufs", "true_peak_dbfs",
            "likes", "comments", "integrity_ok", "caption"]
    with open(meta_dir / "master_catalogue.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=keys, extrasaction="ignore"); w.writeheader(); w.writerows(cat)
    (meta_dir / "master_catalogue.json").write_text(json.dumps(cat, indent=2, ensure_ascii=False), encoding="utf-8")
    print("catalogue written", len(cat), flush=True)

    if SKIP_TX:
        return
    from faster_whisper import WhisperModel
    model = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=4)
    tdir = LIB / "transcripts"; tdir.mkdir(exist_ok=True)
    for m in cat:
        out = tdir / f"{m['ref_id']}.json"
        wav = LIB / "extracted_audio" / f"{m['ref_id']}.wav"
        if out.exists() or not wav.exists():
            continue
        print("transcribe", m["ref_id"], flush=True)
        audio = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout, dtype=np.float32).copy()
        segs, info = model.transcribe(audio, word_timestamps=True, vad_filter=True)
        segs = [{"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip(),
                 "words": [{"w": w.word, "s": round(w.start, 2), "e": round(w.end, 2)} for w in (s.words or [])]}
                for s in segs]
        out.write_text(json.dumps({"ref_id": m["ref_id"], "segments": segs}, indent=2, ensure_ascii=False),
                       encoding="utf-8")
        (tdir / f"{m['ref_id']}.txt").write_text(
            "\n".join(f"[{s['start']:06.2f}-{s['end']:06.2f}] {s['text']}" for s in segs), encoding="utf-8")
    print("done", flush=True)


if __name__ == "__main__":
    main()
