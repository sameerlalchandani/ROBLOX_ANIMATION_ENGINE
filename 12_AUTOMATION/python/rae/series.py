"""Multi-part stories (15 Dec, spec 4.6): one arc told over several shorts, each ending on an earned cliffhanger.

    python -m rae.series check 08_PRODUCTION/series/<name>.series.json
    python -m rae.series make  08_PRODUCTION/series/<name>.series.json [--profile preview] [--no-render] [--part 2]

Series file:
{
  "id": "SERIES_LUNCH", "title": "The Lunchbox Thief", "slug": "lunchbox-thief",
  "arc": "one sentence: the question the whole series answers",
  "twist": {...},                       # the series twist (rae.storycraft fields); a part may carry its own instead
  "cast": {...},                        # shared cast: every part uses these ids and looks (parts may add people)
  "parts": ["parts/part1.story.json", "parts/part2.story.json"]   # story files, relative to the series file
}
What make adds to each part (written to 08_PRODUCTION/series/<id>/part<n>.story.json, then rae.story make):
- id <SERIES>_P<n>, title "<title> (Part n/N)", slug "<slug>-part-n", the shared cast and twist where the part has none;
- "series": {"part": n, "of": N}: the craft gate then asks every part but the last for a cliffhanger set up inside the
  part, lets a later part open on one short "recap" beat, and wants the reveal only once the arc can pay it off;
- a label on the first beat ("PART n") and, on every part but the last, an end card on the cliffhanger ("PART n+1 NEXT").
check adds the cross-part rules: same people keep the same archetype, each cliffhanger's question is picked up by the
next part's recap or hook, and the series twist is revealed exactly once, in the last part.
"""
from __future__ import annotations
import json, re, sys
from pathlib import Path

from .paths import PRODUCTION

STOP = {"the", "a", "an", "to", "of", "and", "is", "it", "was", "his", "her", "he", "she", "i", "you", "in", "on", "my", "that", "so", "be", "for", "at", "who", "what", "where"}


def _words(s): return {w for w in re.findall(r"[a-z]+", (s or "").lower()) if w not in STOP and len(w) > 2}


def _txt(b): return b.get("line") or b.get("narration") or ""


def parts(series_file: Path) -> tuple[dict, list[dict]]:
    """The series and its parts, each resolved with the series fields."""
    sf = Path(series_file); se = json.loads(sf.read_text(encoding="utf-8")); N = len(se["parts"]); out = []
    if N < 2: raise ValueError("a series needs at least two parts")
    for n, rel in enumerate(se["parts"], 1):
        st = json.loads((sf.parent / rel).read_text(encoding="utf-8"))
        st = {**st, "id": f"{se['id']}_P{n}", "title": f"{se['title']} (Part {n}/{N})", "slug": f"{se.get('slug', se['id'].lower())}-part-{n}",
              "series": {"id": se["id"], "part": n, "of": N},
              "cast": {**{c: v for c, v in se.get("cast", {}).items() if any(c in b.get("who", []) for sc in st["scenes"] for b in sc["beats"])}, **st.get("cast", {})}}
        if "twist" not in st and se.get("twist"): st["twist"] = se["twist"]
        for k in ("logline", "hook_question"): st.setdefault(k, se.get("arc", ""))
        b0 = st["scenes"][0]["beats"][0]; bl = st["scenes"][-1]["beats"][-1]
        b0.setdefault("overlays", []).append({"type": "label", "text": f"PART {n}", "x": 0.5, "y": 0.12, "size": 0.045, "at": 0.1, "dur": 1.6})
        if n < N: bl.setdefault("overlays", []).append({"type": "label", "text": f"PART {n + 1} NEXT", "x": 0.5, "y": 0.86, "size": 0.05, "at": 0.4, "bg": "rgba(216,74,58,0.95)"})
        out.append(st)
    return se, out


def check(series_file: Path) -> dict:
    from . import storycraft
    se, ps = parts(series_file); res = {"ok": True, "parts": [], "blocks": [], "notes": []}
    for st in ps:
        r = storycraft.check(st); res["parts"].append({"id": st["id"], **{k: r[k] for k in ("ok", "blocks", "notes", "est_seconds")}})
        res["ok"] &= r["ok"]
    arch = {}
    for st in ps:
        for c, v in st["cast"].items():
            if arch.setdefault(c, v["arch"]) != v["arch"]: res["blocks"].append(f"{c} is a {arch[c]} in one part and a {v['arch']} in {st['id']}")
    for a, b in zip(ps, ps[1:]):
        cl = [x for sc in a["scenes"] for x in sc["beats"]][-1]; bb = [x for sc in b["scenes"] for x in sc["beats"]]
        pick = " ".join(_txt(x) for x in bb[:2]) + " " + " ".join(w for x in bb[:2] for w in x.get("who", []))
        if not (_words(_txt(cl)) | set(map(str.lower, cl.get("who", [])))) & (_words(pick) | set(map(str.lower, pick.split()))):
            res["notes"].append(f"{b['id']} does not pick up {a['id']}'s cliffhanger in its recap or hook")
    reveals = [st["id"] for st in ps for sc in st["scenes"] for x in sc["beats"] if x.get("tag") == "reveal"]
    if not reveals or reveals[-1] != ps[-1]["id"]: res["blocks"].append("the series twist must be revealed in the last part")
    res["ok"] &= not res["blocks"]
    return res


def make(series_file: Path, profile: str = "preview", render: bool = True, only: int | None = None) -> list[dict]:
    from . import story
    se, ps = parts(series_file); r = check(series_file)
    if not r["ok"]: raise SystemExit("series check failed: " + json.dumps(r, indent=1))
    d = PRODUCTION / "series" / se["id"]; d.mkdir(parents=True, exist_ok=True); out = []
    for n, st in enumerate(ps, 1):
        if only and n != only: continue
        f = d / f"part{n}.story.json"; f.write_text(json.dumps(st, indent=1), encoding="utf-8")
        out.append(story.make(f, render=render, profile=profile))
    return out


if __name__ == "__main__":
    cmd, f = sys.argv[1], Path(sys.argv[2])
    if cmd == "check":
        r = check(f); print(f"series: {'PASS' if r['ok'] else 'BLOCK'}")
        for p in r["parts"]: print(f"  {p['id']}: {'PASS' if p['ok'] else 'BLOCK'} ~{p['est_seconds']} s", *[f"\n    BLOCK {m}" for m in p["blocks"]], *[f"\n    note  {m}" for m in p["notes"]])
        for m in r["blocks"]: print("  BLOCK", m)
        for m in r["notes"]: print("  note ", m)
        sys.exit(0 if r["ok"] else 1)
    if cmd == "make":
        pr = sys.argv[sys.argv.index("--profile") + 1] if "--profile" in sys.argv else "preview"
        part = int(sys.argv[sys.argv.index("--part") + 1]) if "--part" in sys.argv else None
        print(json.dumps(make(f, profile=pr, render="--no-render" not in sys.argv, only=part), indent=1, default=str))
