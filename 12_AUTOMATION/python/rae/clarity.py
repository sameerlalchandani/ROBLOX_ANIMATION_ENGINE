"""Story-clarity check (15 Dec, spec 16): does the story read, not just do the pictures pass.

    python -m rae.clarity 08_PRODUCTION/stories/<name>.story.json            # story-level rules
    python -m rae.clarity --sheet STORY_T1                                    # + the readability sheet of a rendered job

Story rules (before any render; the craft gate runs them):
  BLOCK  someone speaks after they left the scene (nobody on screen to say it);
  BLOCK  an insert or a pick up names a prop the scene does not have;
  BLOCK  a prop is put down by someone who never picked it up or was given it... and nobody else could have it;
  BLOCK  the reveal beat has nothing to land on (no line, no insert, no item);
  note   a jump in time or place (narration with "last night", "yesterday", "earlier", "later", "next") and the story
         goes back to an earlier set without a cue on the return beat (narration, an establish, or a time word);
  note   the twist's key object (the truth's nouns) is never on screen or said before the reveal;
  note   a line reads faster than captions can be read (over 3.2 words a second at the estimated length);
  note   the reveal is filmed wide (a reveal needs a face: medium or close).
Readability sheet (after a render): one frame from the middle of every beat with its line or narration under it, tiled
into <job>/clarity_sheet.jpg, so the story can be read at a glance by a person (the eye review) or a vision model.
"""
from __future__ import annotations
import json, re, subprocess, sys
from pathlib import Path

TIME_WORDS = re.compile(r"\b(last night|yesterday|earlier|that morning|that night|later|next (?:day|morning)|the next|by morning|back in|meanwhile|now)\b", re.I)
WPS_MAX = 3.2
STOP = {"the", "a", "an", "to", "of", "and", "is", "it", "was", "his", "her", "he", "she", "i", "you", "in", "on", "my", "that", "because", "so",
        "be", "for", "at", "him", "too", "not", "show", "took", "read", "proud", "someone", "had"}


def check(st: dict) -> dict:
    from .storycraft import est_dur
    blocks, notes = [], []
    beats = [(sc, i, b) for sc in st["scenes"] for i, b in enumerate(sc["beats"])]
    tags = [b.get("tag") for _, _, b in beats]; rv = tags.index("reveal") if "reveal" in tags else None
    # who is on screen, prop continuity
    for sc in st["scenes"]:
        props = {p.get("name", p["prop"]) for p in sc.get("props", [])}; gone = set(); held = {}
        for i, b in enumerate(sc["beats"]):
            tag = f"{sc['id']} beat {i + 1}"; who = b.get("who", [])
            if who and who[0] in gone and b.get("moment") != "enter": blocks.append(f"{tag}: {who[0]} left the scene earlier and is not back")
            if b.get("moment") == "enter": gone.discard(who[0])
            if b.get("moment") in ("insert", "pick_up", "put_down") and b.get("prop") and b["prop"] not in props:
                blocks.append(f"{tag}: no prop named {b['prop']!r} in {sc['id']} (have {sorted(props) or 'none'})")
            if b.get("moment") == "pick_up": held[b.get("prop")] = who[0]
            if b.get("moment") == "put_down" and b.get("prop") in held and held[b["prop"]] != who[0]:
                blocks.append(f"{tag}: {who[0]} puts down {b['prop']} but {held[b['prop']]} picked it up")
            if b.get("moment") == "leave": gone.add(who[0])
    if rv is not None:
        sc, i, b = beats[rv]
        if not (b.get("line") or b.get("prop") or b.get("item") or b.get("narration")): blocks.append(f"the reveal ({sc['id']} beat {i + 1}) has nothing to land on: give it a line, an insert or an item")
        shot = b.get("shot"); shots = shot if isinstance(shot, list) else [shot] if shot else []
        if any((s.get("auto", s) or {}).get("size") in ("wide", "full") for s in shots): notes.append(f"the reveal ({sc['id']} beat {i + 1}) is filmed wide: a reveal needs a face (medium or close)")
        truth = {w for w in re.findall(r"[a-z]+", (st.get("twist") or {}).get("truth", "").lower()) if w not in STOP and len(w) > 3}
        before = " ".join((x.get("line") or x.get("narration") or "") + " " + (x.get("prop") or "") + " " + (x.get("item") or "") + " " + " ".join(x.get("who", []) + [st["cast"].get(w, {}).get("arch", "") for w in x.get("who", [])]) for _, _, x in beats[:rv]).lower()
        props_seen = " ".join(p.get("name", "") + " " + p["prop"] for s in st["scenes"] for p in s.get("props", [])).lower()
        if truth and not any(w in before or w in props_seen for w in truth): notes.append(f"nothing from the twist ({', '.join(sorted(truth)[:5])}) is seen or said before the reveal: plant it")
    # time and place: a jump away, then a return to an earlier set with no cue
    sets_seen, jumped = [], False
    for k, sc in enumerate(st["scenes"]):
        b0 = sc["beats"][0]; text = (b0.get("narration") or "") + " " + (b0.get("line") or "")
        cue = b0.get("moment") == "establish" or bool(b0.get("narration")) or bool(TIME_WORDS.search(text))
        if k and sc["set"] in sets_seen and sc["set"] != st["scenes"][k - 1]["set"] and jumped and not cue:
            notes.append(f"{sc['id']} goes back to {sc['set']} after a jump in time with no cue: open on a narration ('Back in class...') or an establish")
        if any(TIME_WORDS.search(x.get("narration") or "") for x in sc["beats"]): jumped = True
        sets_seen.append(sc["set"])
    # caption reading speed
    for sc, i, b in beats:
        t = b.get("line") or b.get("narration")
        if t:
            w = len(t.split()); d = est_dur(b)
            if w / max(d - 0.45, 0.5) > WPS_MAX: notes.append(f"{sc['id']} beat {i + 1}: {w} words in ~{d} s reads too fast for captions")
    return {"ok": not blocks, "blocks": blocks, "notes": notes}


def sheet(job: str, cols: int = 4, width: int = 270) -> Path:
    """Readability sheet of a rendered job: a frame from the middle of every beat with its text, tiled."""
    from PIL import Image, ImageDraw, ImageFont
    from .paths import PRODUCTION, RENDERING, OUTPUT
    jd = PRODUCTION / "production_jobs" / job; tl = json.loads((jd / "timeline.json").read_text(encoding="utf-8"))
    vids = [*(RENDERING / "intermediate_renders" / job).glob("preview.mp4"), *OUTPUT.glob(f"{job}_*/final_video.mp4")]
    if not vids: raise FileNotFoundError(f"{job}: no rendered video yet")
    vid = max(vids, key=lambda p: p.stat().st_mtime); tmp = jd / "clarity"; tmp.mkdir(exist_ok=True)
    tiles = []
    try: font = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 15)
    except OSError: font = ImageFont.load_default()
    for k, b in enumerate(tl["beats"]):
        t = (b["start"] + b["end"]) / 2; f = tmp / f"{k:02d}.jpg"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", str(vid), "-frames:v", "1", "-vf", f"scale={width}:-2", str(f)], check=True)
        im = Image.open(f).convert("RGB"); h = im.height
        card = Image.new("RGB", (width, h + 74), "#16181c"); card.paste(im, (0, 0)); d = ImageDraw.Draw(card)
        who = b.get("speaker") or ("NARRATOR" if b.get("text") else "")
        txt = f"{b['id']} {b.get('tag') or ''}\n{who}: {b.get('text') or '(no line)'}" if who else f"{b['id']} {b.get('tag') or ''}\n(no line)"
        lines, cur = [], ""
        for wd in txt.replace("\n", " \n ").split(" "):
            if wd == "\n": lines.append(cur); cur = ""; continue
            if d.textlength(cur + " " + wd, font=font) > width - 12: lines.append(cur); cur = wd
            else: cur = (cur + " " + wd).strip()
        lines.append(cur)
        d.multiline_text((6, h + 4), "\n".join(lines[:4]), font=font, fill="#f4f1ea", spacing=2)
        tiles.append(card)
    rows = (len(tiles) + cols - 1) // cols; th = max(c.height for c in tiles)
    out = Image.new("RGB", (cols * width, rows * th), "#0c0d10")
    for k, c in enumerate(tiles): out.paste(c, ((k % cols) * width, (k // cols) * th))
    dst = jd / "clarity_sheet.jpg"; out.save(dst, quality=88); return dst


def report(r: dict) -> str:
    return "\n".join([f"clarity: {'PASS' if r['ok'] else 'BLOCK'}"] + [f"  BLOCK {m}" for m in r["blocks"]] + [f"  note  {m}" for m in r["notes"]])


if __name__ == "__main__":
    if sys.argv[1] == "--sheet": print(sheet(sys.argv[2]))
    else:
        r = check(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))); print(report(r)); sys.exit(0 if r["ok"] else 1)
