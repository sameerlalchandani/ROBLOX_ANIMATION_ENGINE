"""Delivery package extras: storyboard PDF, manifests, video report, version archive.

Called by rae.produce for final renders. Everything is generated from production.json / timeline.json / the rendered
video, so the package always describes exactly what was rendered.
"""
from __future__ import annotations
import json, shutil, subprocess
from datetime import datetime
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from .paths import ROOT, ENGINE, OUTPUT

FONT = "C:/Windows/Fonts/segoeui.ttf"
FONT_B = "C:/Windows/Fonts/seguibl.ttf"


def archive_previous(out_dir: Path):
    """Keep version history: move an existing package to 11_FINAL_OUTPUT/archive/<name>_v#/ before overwriting."""
    if not (out_dir / "final_video.mp4").exists(): return None
    arch = OUTPUT.parent / "archive"; arch.mkdir(parents=True, exist_ok=True)
    v = 1
    while (arch / f"{out_dir.name}_v{v}").exists(): v += 1
    dst = arch / f"{out_dir.name}_v{v}"
    shutil.copytree(out_dir, dst)
    return dst


def _frame(video: Path, t: float, out: Path):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(video), "-frames:v", "1", "-vf", "scale=360:-1", str(out)], check=True)


def storyboard(prod: dict, tl: dict, video: Path, out_pdf: Path):
    """One panel per shot (first frame + 0.15 s), beat text and shot preset; 6 panels per A4-ish page."""
    beats = {b["id"]: b for b in prod["beats"]}
    panels = []
    tmp = out_pdf.parent / "_sb"; tmp.mkdir(exist_ok=True)
    for b in tl["beats"]:
        src = beats[b["id"]]; shot_specs = src.get("shots") or [src.get("shot", {})]
        cuts = b.get("cuts") or [b["start"]]
        for k, t in enumerate(cuts):
            f = tmp / f"{b['id']}_{k}.jpg"; _frame(video, max(0.0, t + 0.15), f)
            preset = (shot_specs[k] if k < len(shot_specs) else {}).get("preset", "custom")
            who = b.get("speaker", "")
            panels.append((f, f"{b['id']}  {t:5.2f}s  {preset}", f"{who}: {b.get('text', '')}" if k == 0 and b.get("text") else ""))
    W, H = 1240, 1754; pw, ph = 360, 640; cols = 3
    fb = ImageFont.truetype(FONT_B, 22); fr = ImageFont.truetype(FONT, 18); ft = ImageFont.truetype(FONT_B, 34)
    pages = []
    for i in range(0, len(panels), 6):
        pg = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(pg)
        d.text((40, 30), f"{prod['id']} — {prod['title']}   storyboard p{i // 6 + 1}", font=ft, fill="#111")
        for j, (f, head, line) in enumerate(panels[i:i + 6]):
            x = 40 + (j % cols) * (pw + 30); y = 100 + (j // cols) * (ph + 170)
            pg.paste(Image.open(f).convert("RGB").resize((pw, ph)), (x, y))
            d.rectangle([x, y, x + pw, y + ph], outline="#222", width=2)
            d.text((x, y + ph + 8), head, font=fb, fill="#111")
            words, cur, yy = line.split(), "", y + ph + 40
            for w in words:
                if d.textlength(cur + " " + w, font=fr) > pw and cur: d.text((x, yy), cur, font=fr, fill="#333"); yy += 24; cur = w
                else: cur = (cur + " " + w).strip()
            if cur: d.text((x, yy), cur, font=fr, fill="#333")
        pages.append(pg)
    if pages: pages[0].save(out_pdf, save_all=True, append_images=pages[1:], resolution=150)
    shutil.rmtree(tmp, ignore_errors=True)
    return len(panels)


def manifests(prod: dict, tl: dict, jd: Path, out_dir: Path, render_stats: dict, mode: str):
    from .compiler import load_character, load_voice
    chars = []
    for cid in prod["cast"]:
        c = load_character(cid); v = prod["voices"].get(cid)
        chars.append({"id": cid, "name": c.get("name"), "role": c.get("role"), "voice_profile": v,
                      "config": f"04_CHARACTER_LIBRARY/original_characters/{cid}.json"})
    nar = prod["voices"].get("NARRATOR")
    (out_dir / "character_manifest.json").write_text(json.dumps({"characters": chars, "narrator_voice": nar}, indent=2), encoding="utf-8")
    env = {sid: {"world": s["world"], "grade": s.get("grade", {})} for sid, s in prod["scenes"].items()}
    (out_dir / "environment_manifest.json").write_text(json.dumps({"scenes": env}, indent=2), encoding="utf-8")
    scenes = []
    for sc in tl["scenes"]:
        bs = [{"id": b["id"], "start": b["start"], "end": b["end"], "speaker": b.get("speaker"), "text": b.get("text"), "cuts": b.get("cuts")} for b in tl["beats"] if b["scene"] == sc["scene"]]
        scenes.append({**{k: sc[k] for k in ("scene", "start", "end", "duration")}, "beats": bs})
    (out_dir / "scene_manifest.json").write_text(json.dumps({"total_duration": tl["total_duration"], "scenes": scenes}, indent=2), encoding="utf-8")
    pkg = json.loads((ENGINE / "package.json").read_text(encoding="utf-8"))
    settings = {"fps": tl["fps"], "resolution": [prod.get("width", 1080), prod.get("height", 1920)], "render_mode": mode,
                "encoder": {"video": "libx264 CRF16 preset slow, yuv420p", "audio": "AAC 192k, -14 LUFS / -1 dBTP (two-pass loudnorm)"},
                "engine_dependencies": pkg.get("dependencies", {}), "render_stats": render_stats,
                "voice_engines": sorted({b.get("voice_engine") for b in tl["beats"] if b.get("voice_engine")}),
                "generated": datetime.now().isoformat(timespec="seconds")}
    (out_dir / "production_settings.json").write_text(json.dumps(settings, indent=2), encoding="utf-8")


def video_report(prod: dict, tl: dict, out_dir: Path, qc_report: dict, loud: dict, render_stats: dict):
    s = qc_report.get("summary", {})
    engines = sorted({b.get("voice_engine") for b in tl["beats"] if b.get("voice_engine")})
    placeholder = any(e != "elevenlabs" for e in engines)
    total_render = sum(v.get("wall_s", 0) for v in render_stats.values())
    md = [f"# {prod['id']} — {prod['title']}", "",
          f"Duration {tl['total_duration']:.1f} s · {prod.get('width', 1080)}×{prod.get('height', 1920)} · {tl['fps']} fps · {len(tl['beats'])} beats · "
          f"{sum(len(b.get('cuts') or [1]) for b in tl['beats'])} shots · {len(tl['scenes'])} scenes", "",
          "## Story", prod.get("metadata", {}).get("summary", prod.get("metadata", {}).get("description", "")), "",
          "## How it was made",
          "Code-first: procedural characters/worlds (Three.js, headless Chrome raster), voice per beat with timed visemes, procedural SFX/music, "
          "FFmpeg assembly, automated QC. No external art assets.", "",
          f"- Voice engine(s): {', '.join(engines)}" + ("  ⚠ placeholder voices (Windows SAPI) — not final quality" if placeholder else ""),
          f"- Render wall time: {total_render:.0f} s", f"- Loudness: {loud}", "",
          "## QC summary", "```", json.dumps(s, indent=1), "```",
          f"Blocking: {s.get('blocking')} · Issues: {s.get('issues')} — details in quality_report.md", "",
          "## Known limits", "- See CODE_FIRST_ARCHITECTURE_REPORT.md §Limitations."]
    (out_dir / "video_report.md").write_text("\n".join(md), encoding="utf-8")
