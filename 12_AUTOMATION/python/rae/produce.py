"""Rendering, assembly, subtitles, thumbnail and metadata for a compiled job.

    python -P -m rae.produce <VIDEO_ID> [--preview] [--scenes S1,S2] [--skip-render] [--pt]

Preview renders at half resolution with the raster path (fast iteration); final renders full 1080x1920.
"""
from __future__ import annotations
import argparse, json, shutil, subprocess, sys, time
from datetime import date
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from .paths import PRODUCTION, ENGINE, OUTPUT, RENDERING
from . import compiler, sound, qc, package


def job_dir(vid: str) -> Path:
    return PRODUCTION / "production_jobs" / vid


def physics_qa(scene_file: str) -> None:
    """Physical QA gate (held props in hands, nothing through solids, feet down). Plain Node, no render. Fails fast."""
    p = subprocess.run(["node", str(ENGINE / "render" / "qa.mjs"), "--scene", scene_file], cwd=ENGINE, capture_output=True, text=True, encoding="utf-8", errors="replace")
    blocks = [l for l in p.stdout.splitlines() if l.startswith("BLOCK")]
    if p.returncode != 0:
        raise RuntimeError(f"physical QA failed for {scene_file} ({len(blocks)} blocking):\n" + "\n".join(blocks[:12]) + "\n" + p.stderr[-800:]
                           + "\nFix the blocking, or allowlist an intended contact with a reason (scene qa.allow). Bypass: --skip-qa")


def engine_hash() -> str:
    """Fingerprint of everything that changes a rendered frame besides the scene file: engine source + renderer."""
    import hashlib
    h = hashlib.sha1()
    for f in sorted([*(ENGINE / "src").rglob("*.js"), *(ENGINE / "render").glob("*.mjs")]): h.update(f.name.encode()); h.update(f.read_bytes())
    return h.hexdigest()[:16]


def render_key(scene_file: str, preview: bool, pt: bool, scale) -> str:
    import hashlib
    return hashlib.sha1((Path(scene_file).read_text(encoding="utf-8") + engine_hash() + f"{preview}{pt}{scale}").encode()).hexdigest()[:16]


def render_scene(scene_file: str, out: Path, preview: bool, pt: bool = False, log=None, scale=None) -> dict:
    args = ["node", str(ENGINE / "render" / "render.mjs"), "--scene", scene_file, "--out", str(out), "--mode", "pt" if pt else "raster"]
    if scale: args += ["--scale", str(scale)]
    elif preview: args += ["--scale", "0.5"]
    t0 = time.time()
    for attempt in (1, 2):  # headless Chrome sometimes drops its frame mid-render ("detached Frame"): one clean retry, then fail loudly
        p = subprocess.run(args, cwd=ENGINE, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if p.returncode == 0 or "detached Frame" not in p.stderr + p.stdout: break
        print(f"  browser dropped the frame on {Path(scene_file).name}, retrying once", flush=True)
    if log: log.write_text((log.read_text(encoding="utf-8") if log.exists() else "") + p.stdout[-4000:] + p.stderr[-4000:], encoding="utf-8")
    if p.returncode != 0 or not out.exists():
        raise RuntimeError(f"render failed for {scene_file}:\n{p.stderr[-2000:]}")
    stats = json.loads([l for l in p.stdout.splitlines() if l.startswith("{\"frames\"")][-1])
    stats["wall_s"] = round(time.time() - t0, 1)
    return stats


def srt_time(t: float, sep=",") -> str:
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h:02d}:{m:02d}:{int(s):02d}{sep}{int(round((s - int(s)) * 1000)):03d}"


def write_subs(captions: list[dict], out_dir: Path):
    srt = []; vtt = ["WEBVTT", ""]
    for i, c in enumerate(captions, 1):
        srt += [str(i), f"{srt_time(c['start'])} --> {srt_time(c['end'])}", c["text"], ""]
        vtt += [f"{srt_time(c['start'], '.')} --> {srt_time(c['end'], '.')}", c["text"], ""]
    (out_dir / "captions.srt").write_text("\n".join(srt), encoding="utf-8")
    (out_dir / "captions.vtt").write_text("\n".join(vtt), encoding="utf-8")


def thumbnail(prod: dict, final_mp4: Path, out_dir: Path):
    """Story-specific thumbnail: the frame the script marks as the hook moment, plus a short headline."""
    th = prod.get("thumbnail", {})
    t = th.get("t", 1.0)
    if th.get("beat"):
        tl = json.loads((job_dir(prod["id"]) / "timeline.json").read_text(encoding="utf-8"))
        t = next(b["start"] for b in tl["beats"] if b["id"] == th["beat"]) + th.get("t", 0.5)
    raw = out_dir / "_thumb_raw.png"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", str(final_mp4), "-frames:v", "1", str(raw)], check=True)
    im = Image.open(raw).convert("RGB")
    W, H = im.size
    if th.get("text"):
        d = ImageDraw.Draw(im)
        font = ImageFont.truetype("C:/Windows/Fonts/seguibl.ttf", int(W * 0.105))
        words = th["text"].upper().split(); hl = {w.upper() for w in th.get("highlight", [])}
        lines, cur = [], []
        for w in words:
            test = " ".join(cur + [w])
            if cur and d.textlength(test, font=font) > W * 0.88: lines.append(cur); cur = []
            cur.append(w)
        if cur: lines.append(cur)
        y = int(H * th.get("y", 0.12))
        for line in lines:
            lw = d.textlength(" ".join(line), font=font); x = (W - lw) / 2
            for w in line:
                d.text((x, y), w, font=font, fill="#f8ec0b" if w.strip(".,!?") in hl else "#ffffff", stroke_width=int(W * 0.014), stroke_fill="#000000")
                x += d.textlength(w + " ", font=font)
            y += int(W * 0.12)
    im.save(out_dir / "thumbnail.png"); im.save(out_dir / "thumbnail.jpg", quality=92)
    raw.unlink(missing_ok=True)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("vid"); ap.add_argument("--preview", action="store_true"); ap.add_argument("--scenes"); ap.add_argument("--skip-render", action="store_true")
    ap.add_argument("--pt", action="store_true"); ap.add_argument("--skip-compile", action="store_true"); ap.add_argument("--skip-qa", action="store_true")
    ap.add_argument("--scale", type=float); ap.add_argument("--no-cache", action="store_true")  # a scene whose file and engine are unchanged is not rendered again
    a = ap.parse_args(argv)
    jd = job_dir(a.vid); prod = json.loads((jd / "production.json").read_text(encoding="utf-8"))
    tl = json.loads((jd / "timeline.json").read_text(encoding="utf-8")) if a.skip_compile else compiler.compile_job(jd)
    tag = "preview" if a.preview else "final"
    rdir = RENDERING / ("intermediate_renders" if a.preview else "scene_renders") / a.vid; rdir.mkdir(parents=True, exist_ok=True)
    log = RENDERING / "render_logs" / f"{a.vid}_{tag}.log"
    wanted = set(a.scenes.split(",")) if a.scenes else None
    stats, cached = {}, []
    for sc in tl["scenes"]:
        out = rdir / f"{sc['scene']}.mp4"
        if a.skip_render or (wanted and sc["scene"] not in wanted and out.exists()): continue
        key = render_key(sc["file"], a.preview, a.pt, a.scale); kf = out.with_suffix(".key")
        if not a.no_cache and out.exists() and kf.exists() and kf.read_text() == key:
            cached.append(sc["scene"]); print(f"render {sc['scene']}: unchanged, reused", flush=True); continue
        if not a.skip_qa: physics_qa(sc["file"])
        print(f"render {sc['scene']} ({sc['duration']}s)", flush=True)
        stats[sc["scene"]] = render_scene(sc["file"], out, a.preview, a.pt, log, a.scale)
        kf.write_text(key)
        print("  ", stats[sc["scene"]], flush=True)
    (rdir / "render_stats.json").write_text(json.dumps({"rendered": stats, "reused": cached}, indent=1), encoding="utf-8")
    # concat scenes (identical encode settings -> stream copy)
    lst = rdir / "concat.txt"; lst.write_text("\n".join(f"file '{(rdir / (s['scene'] + '.mp4')).as_posix()}'" for s in tl["scenes"]), encoding="utf-8")
    silent = rdir / "video_silent.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(silent)], check=True)
    mixwav = jd / "mix.wav"
    from . import foley  # 15 Dec: auto foley (switch clicks, doors, steps, traffic, set ambience); the story's own plan wins
    from . import enhancements as EN
    splan = foley.merge(foley.plan(prod, tl), prod.get("sound", {})) if "auto_foley" in EN.active(prod) else prod.get("sound", {})
    (jd / "sound_plan.json").write_text(json.dumps(splan, indent=1), encoding="utf-8")
    loud = sound.mix(jd, tl, splan, mixwav)
    out_dir = OUTPUT / f"{a.vid}_{prod['slug']}" if not a.preview else rdir
    if not a.preview:
        arch = package.archive_previous(out_dir)
        if arch: print("archived previous version ->", arch, flush=True)
    out_dir.mkdir(parents=True, exist_ok=True)
    final = out_dir / ("final_video.mp4" if not a.preview else "preview.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(silent), "-i", str(mixwav), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(final)], check=True)
    print("assembled", final, loud, flush=True)
    captions = json.loads((jd / "captions.json").read_text(encoding="utf-8"))
    report = qc.run(final, tl, jd, out_dir, tag)
    if not a.preview:
        write_subs(captions, out_dir); thumbnail(prod, final, out_dir)
        transcript = "\n".join(f"[{b['start']:.2f}] {b['speaker']}: {b['text']}" for b in tl["beats"] if b.get("text"))
        (out_dir / "transcript.txt").write_text(transcript, encoding="utf-8")
        shutil.copy(jd / "script.md", out_dir / "script.md") if (jd / "script.md").exists() else None
        shutil.copy(jd / "audio_manifest.json", out_dir / "audio_manifest.json")
        md0 = prod.get("metadata", {})
        meta = {**md0, "description": md0.get("description", ""), "story_summary": md0.get("summary", md0.get("description", "")),
                "keywords": md0.get("keywords", md0.get("tags", [])), "hashtags": md0.get("hashtags", []), "video_id": a.vid, "title": prod["title"], "creation_date": date.today().isoformat(), "duration_s": tl["total_duration"],
                "resolution": f"{prod.get('width', 1080)}x{prod.get('height', 1920)}", "fps": tl["fps"], "aspect_ratio": "9:16", "language": prod.get("language", "en"),
                "characters": prod["cast"], "caption_text": " ".join(c["text"] for c in captions), "thumbnail": "thumbnail.jpg", "final_video": "final_video.mp4",
                "loudness": loud, "voice_engines": sorted({b.get("voice_engine") for b in tl["beats"] if b.get("voice_engine")}), "render_stats": stats}
        (out_dir / "metadata.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
        package.manifests(prod, tl, jd, out_dir, stats, "pt" if a.pt else "raster")
        n = package.storyboard(prod, tl, final, out_dir / "storyboard.pdf"); print(f"storyboard: {n} panels", flush=True)
        package.video_report(prod, tl, out_dir, report, loud, stats)
        pf = out_dir / "project_files"; pf.mkdir(exist_ok=True)
        for f in ["production.json", "timeline.json", "captions.json"]: shutil.copy(jd / f, pf / f)
        shutil.copytree(jd / "scenes", pf / "scenes", dirs_exist_ok=True)
    print(json.dumps({"final": str(final), "qc": report.get("summary")}, indent=1))


if __name__ == "__main__":
    main()
