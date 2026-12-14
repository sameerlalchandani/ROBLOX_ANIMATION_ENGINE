"""Publishing kit (14 Dec): cover image, crop checks and per-platform titles and captions for a made story.

    python -m rae.publish STORY_T1            # writes <render dir>/publish/: covers, crop sheet, metadata, publish.md

Cover: a full-resolution still (rendered, not grabbed from the half-size preview) of the story's most charged face
before the reveal (a shock or scared beat, else the hook), with the story's thumbnail_text. It never shows the twist.

Crops. Platforms show a 9:16 cover cut down in some places (profile grids, feeds). Those numbers are NOT verified from
official docs here; they are working assumptions kept in CROPS so they are easy to correct:
  - Instagram profile grid: centre 3:4 cut (1080x1440)   [assumed, 2025 grid change]
  - square previews (some feeds, shares): centre 1:1     [assumed]
  - YouTube Shorts: full 9:16, bottom ~20% under the title/buttons overlay [assumed]
Everything that must read (headline, the face) is kept inside the intersection of all crops: the centre square,
above the bottom overlay. The crop sheet shows every cut side by side so a human can confirm at a glance.
"""
from __future__ import annotations
import json, re, subprocess, sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from .paths import PRODUCTION, ENGINE, RENDERING

W, H = 1080, 1920
CROPS = {  # name: (x0, y0, x1, y1) in the 1080x1920 cover. Assumptions, see the module doc.
    "grid_3x4": (0, 240, 1080, 1680),
    "square_1x1": (0, 420, 1080, 1500),
    "shorts_ui_free": (0, 0, 1080, 1536),
}
SAFE = (60, 420, 1020, 1500)  # where text and the face must sit: inside every crop, clear of the edges
FONT = "C:/Windows/Fonts/seguibl.ttf"
MAX_TAGS = 5  # hashtags per post: a handful of specific tags (also keeps clear of any platform cap)


def _job(vid): return PRODUCTION / "production_jobs" / vid


HANDS_ON_FACE = {"shocked", "cry", "facepalm", "thinking", "phone"}  # clips that put a hand over the face: never the cover
COVER_EXPR = ["scared", "shocked", "sad", "worried", "surprised", "confused"]


def pick_cover_beat(prod: dict, tl: dict) -> dict:
    """The cover is a worried or shocked face before the reveal (never the twist), with no hand across it.
    Preference: the most charged expression (COVER_EXPR order), then the latest such beat; fallback: the hook."""
    by_id = {b["id"]: b for b in prod["beats"]}
    rv = next((b["start"] for b in tl["beats"] if by_id[b["id"]].get("tag") == "reveal"), 1e9)
    best, rank = None, 99
    for b in [b for b in tl["beats"] if b["start"] < rv]:
        pb = by_id[b["id"]]; lead = next(iter(pb["performance"]), None); p = pb["performance"].get(lead, {})
        if not lead or any(a.get("clip") in HANDS_ON_FACE for a in p.get("actions", [])) or any("prop" in (s.get("auto") or {}) for s in pb["shots"]): continue
        r = COVER_EXPR.index(p["expr"]) if p.get("expr") in COVER_EXPR else 99
        if r <= rank and r < 99: best, rank = b, r
    return best or next((b for b in tl["beats"] if by_id[b["id"]].get("tag") == "hook"), tl["beats"][0])


def render_still(tl: dict, t: float, out_png: Path) -> Path:
    sc = next(s for s in tl["scenes"] if s["start"] <= t < s["start"] + s["duration"] + 1e-6)
    frame = int(round((t - sc["start"]) * tl["fps"]))
    d = out_png.parent / "_still"; d.mkdir(parents=True, exist_ok=True)
    for f in d.glob("*.png"): f.unlink()
    spec = json.loads(Path(sc["file"]).read_text(encoding="utf-8")); spec["captions"] = []; spec["overlays"] = []  # the cover carries only its headline
    clean = out_png.parent / "_cover_scene.json"; clean.write_text(json.dumps(spec), encoding="utf-8")
    p = subprocess.run(["node", "render/render.mjs", "--scene", str(clean), "--stills", str(frame), "--stills-dir", str(d), "--scale", "1"], cwd=ENGINE, capture_output=True, text=True, encoding="utf-8", errors="replace")
    pngs = sorted(d.glob("*.png"))
    if p.returncode or not pngs: raise RuntimeError(f"cover still failed:\n{p.stderr[-1200:]}")
    Image.open(pngs[0]).convert("RGB").resize((W, H), Image.LANCZOS).save(out_png); return out_png


def headline(im: Image.Image, text: str) -> dict:
    """Big outlined words in the lower half of the safe square (the face sits in the upper half). Returns the text box."""
    d = ImageDraw.Draw(im); x0, y0, x1, y1 = SAFE; words = text.upper().split()
    for size in range(150, 60, -6):
        font = ImageFont.truetype(FONT, size); lines, cur = [], []
        for w in words:
            if cur and d.textlength(" ".join(cur + [w]), font=font) > (x1 - x0): lines.append(cur); cur = []
            cur.append(w)
        lines.append(cur); lh = int(size * 1.08)
        if len(lines) <= 2 and lh * len(lines) <= (y1 - y0) * 0.36: break
    top = y1 - 40 - lh * len(lines); box = [x1, top, x0, top + lh * len(lines)]
    for i, line in enumerate(lines):
        s = " ".join(line); lw = d.textlength(s, font=font); x = (W - lw) / 2; y = top + i * lh
        d.text((x, y), s, font=font, fill="#ffe234", stroke_width=max(6, size // 12), stroke_fill="#111111")
        box = [min(box[0], x), box[1], max(box[2], x + lw), box[3]]
    return {"box": [int(v) for v in box], "size": size}


def crop_sheet(cover: Image.Image, out: Path):
    tiles = [("9:16 full", cover)] + [(k, cover.crop(v)) for k, v in CROPS.items() if k != "shorts_ui_free"]
    th = 640; ims = [(n, im.resize((int(im.width * th / im.height), th))) for n, im in tiles]
    sheet = Image.new("RGB", (sum(i.width for _, i in ims) + 40 * (len(ims) + 1), th + 110), "#1b1b22"); d = ImageDraw.Draw(sheet)
    f = ImageFont.truetype(FONT, 30); x = 40
    for n, im in ims:
        sheet.paste(im, (x, 70)); d.text((x, 22), n, font=f, fill="#ffffff"); x += im.width + 40
    # the full cover with every crop outlined, and the bottom UI band
    full = ims[0][1]; k = th / H; d2 = ImageDraw.Draw(sheet)
    for name, (a, b, c, e) in CROPS.items():
        col = {"grid_3x4": "#33d17a", "square_1x1": "#3c9cff", "shorts_ui_free": "#ff5a5a"}[name]
        d2.rectangle([40 + a * k, 70 + b * k, 40 + c * k, 70 + e * k], outline=col, width=3)
    sheet.save(out, quality=90)


def _clean(t): return re.sub(r"\s+", " ", t).strip()


def metadata(prod: dict, st: dict) -> dict:
    """Titles and captions per platform, written from the story. Teases the question, never the twist."""
    title, q = prod["title"], (prod.get("story") or {}).get("hook_question") or st.get("hook_question", "")
    tags_by_id = {b["id"]: b.get("tag") for b in prod["beats"]}
    rv = next((i for i, b in enumerate(prod["beats"]) if b.get("tag") == "reveal"), len(prod["beats"]))
    tease = [_clean(b.get("narration") or "") for b in prod["beats"][:rv] if b.get("narration") and b.get("tag") in ("hook", "complication")][:3]  # the stakes, not the scene-setting
    base = [h.lstrip("#").lower() for h in (prod.get("metadata", {}).get("hashtags") or [])]
    tags = list(dict.fromkeys(base))[:MAX_TAGS]
    yt_tags = list(dict.fromkeys(["shorts", *tags]))[:MAX_TAGS]
    yt_title = f"{q} | {title}" if q and len(q) + len(title) + 3 <= 100 else (q or title)[:100]
    yt_desc = " ".join([*tease, q]).strip() + "\n\n" + " ".join(f"#{t}" for t in yt_tags)
    ig_caption = " ".join([*tease, q]).strip() + " Guess before the end. Who was it?\n\n" + " ".join(f"#{t}" for t in tags)
    return {"youtube_shorts": {"title": yt_title, "description": yt_desc, "hashtags": yt_tags},
            "instagram_reels": {"caption": ig_caption, "hashtags": tags, "cover_text": st.get("thumbnail_text") or q},
            "_notes": "Hashtag count and crop sizes are working assumptions, not verified platform specs. Nothing here is posted automatically."}


def run(vid: str, video: Path | None = None) -> Path:
    jd = _job(vid); prod = json.loads((jd / "production.json").read_text(encoding="utf-8")); tl = json.loads((jd / "timeline.json").read_text(encoding="utf-8"))
    st = json.loads(Path(prod["story_file"]).read_text(encoding="utf-8")) if prod.get("story_file") else {}
    out = RENDERING / "intermediate_renders" / vid / "publish"; out.mkdir(parents=True, exist_ok=True)
    b = pick_cover_beat(prod, tl); t = b["start"] + (b["end"] - b["start"]) * 0.6
    raw = render_still(tl, t, out / "_cover_raw.png")
    im = Image.open(raw).convert("RGB"); hb = headline(im, st.get("thumbnail_text") or (prod.get("story") or {}).get("hook_question") or prod["title"])
    im.save(out / "cover_9x16.jpg", quality=93)
    for k, v in CROPS.items():
        if k != "shorts_ui_free": im.crop(v).save(out / f"cover_{k}.jpg", quality=90)
    crop_sheet(im, out / "crop_check.jpg")
    x0, y0, x1, y1 = SAFE; bx = hb["box"]
    qa = {"cover_beat": b["id"], "t": round(t, 2), "headline_box": bx, "headline_in_safe_area": bx[0] >= x0 and bx[2] <= x1 and bx[1] >= y0 and bx[3] <= y1}
    md = metadata(prod, st); md["cover_qa"] = qa
    (out / "metadata.json").write_text(json.dumps(md, indent=2, ensure_ascii=False), encoding="utf-8")
    (out / "publish.md").write_text(
        f"# {prod['title']}\n\n## YouTube Shorts\n**Title:** {md['youtube_shorts']['title']}\n\n{md['youtube_shorts']['description']}\n\n"
        f"## Instagram Reels\n{md['instagram_reels']['caption']}\n\nCover: cover_9x16.jpg (crop check: crop_check.jpg)\n\n_{md['_notes']}_\n", encoding="utf-8")
    raw.unlink(missing_ok=True)
    if not qa["headline_in_safe_area"]: raise RuntimeError(f"cover headline leaves the safe area: {qa}")
    return out


if __name__ == "__main__":
    print(run(sys.argv[1]))
