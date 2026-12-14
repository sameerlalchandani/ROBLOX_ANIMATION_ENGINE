"""Library audit (15 Dec, spec A-L): every library item, whether it loads, whether anything uses it, what covers it.

    python -m rae.audit            # writes 13_DOCUMENTATION/LIBRARY_AUDIT.md; exit 1 when a check fails

Libraries: sets, moods, cast archetypes (+ bible traits), moments, engine clips, props, motion styles, sound effects,
ambience beds, voice profiles, enhancements. Checks (FAIL = broken, the rest is information):
- every set: its mood exists, every prop in it exists in the engine, it has a free-floor map, every mark stands on free
  floor (within 0.6 m of a free point), a door set's door is a named roomDoor;
- every moment builds with a stand-in cast and every clip it plays exists in the engine;
- every archetype has bible traits and a voice profile file; every motion style names only real motion groups;
- every sound the auto foley schedules exists; every enhancement is registered once.
Usage = which stories, series parts and library tests use the item; coverage = the regression scenes (rae.regress)
whose specs contain it, so a change to an uncovered item is a change nothing re-checks.
"""
from __future__ import annotations
import json, math, re, sys
from collections import defaultdict
from pathlib import Path

from .paths import ROOT, ENGINE, PRODUCTION

DOC = ROOT / "13_DOCUMENTATION" / "LIBRARY_AUDIT.md"
GROUPS = {"idle", "speak", "listen", "gaze", "walk", "clips"}


def _engine_names():
    src = (ENGINE / "src" / "animation" / "AnimationDirector.js").read_text(encoding="utf-8")
    body = src[src.index("export const CLIPS = {"):src.index("export const MOTION_NATURAL")]
    clips = set(re.findall(r"^\s{2}([a-z_]+):\s*\(", body, re.M))
    props = set()
    for f in (ENGINE / "src" / "world").glob("*.js"): props |= set(re.findall(r"^export function ([A-Za-z0-9_]+)\(", f.read_text(encoding="utf-8"), re.M))
    return clips, props


def _story_files():
    fs = [*(PRODUCTION / "stories").glob("*.story.json"), *(PRODUCTION / "library_tests").glob("*.story.json"), *(PRODUCTION / "series").rglob("part*.story.json")]
    return [f for f in fs if "SERIES_" not in str(f.parent.name)]


def run() -> dict:
    from . import sets as SETS, moments as MO, cast_library as CL, sound, foley, enhancements as EN
    clips, props = _engine_names()
    fails, info = [], []
    use = defaultdict(set)
    for f in _story_files():
        st = json.loads(f.read_text(encoding="utf-8")); tag = f.stem.replace(".story", "")
        for c in st.get("cast", {}).values(): use[("arch", c["arch"])].add(tag)
        for sc in st["scenes"]:
            use[("set", sc["set"])].add(tag)
            for b in sc["beats"]: use[("moment", b.get("moment", "say"))].add(tag)
    for f in (PRODUCTION / "series").glob("*.series.json"):
        for c in json.loads(f.read_text(encoding="utf-8")).get("cast", {}).values(): use[("arch", c["arch"])].add(f.stem)
    # coverage: the regression scenes
    cov = defaultdict(set)
    for f in [*(PRODUCTION / "benchmark_jobs" / "BENCH_022" / "scenes").glob("*.json"), *(PRODUCTION / "production_jobs" / "VIDEO_002" / "scenes").glob("*.json")]:
        try: s = json.loads(f.read_text(encoding="utf-8"))
        except Exception: continue
        txt = json.dumps(s)
        for c in clips:
            if f'"clip": "{c}"' in txt: cov[("clip", c)].add(f.stem)
        for p in props:
            if f'"prop": "{p}"' in txt: cov[("prop", p)].add(f.stem)
    rows = {}
    # sets
    S = SETS.load(); moods = json.loads(SETS.MOODS_FILE.read_text(encoding="utf8")); free = json.loads(SETS.FREE_FILE.read_text(encoding="utf8")) if SETS.FREE_FILE.exists() else {}
    srows = []
    for name, st in S.items():
        if name.startswith("_"): continue
        bad = []
        if st["mood"] not in moods: bad.append(f"mood {st['mood']} missing")
        for ex in st["world"].get("extras", []):
            if ex["prop"] not in props: bad.append(f"prop {ex['prop']} missing")
        pts = free.get(name, [])
        if not pts: bad.append("no free-floor map (python -c \"from rae import sets; sets.free_floor(['%s'])\")" % name)
        warn = []
        if pts:
            x0, x1, z0, z1 = min(q[0] for q in pts), max(q[0] for q in pts), min(q[2] for q in pts), max(q[2] for q in pts)
            for m, v in st["marks"].items():
                x, y, z = v["at"]
                if y > 0.2 or not (x0 - 0.5 <= x <= x1 + 0.5 and z0 - 0.5 <= z <= z1 + 0.5): continue  # a seat / raised mark, or beyond the mapped floor
                dmin = min(math.hypot(x - q[0], z - q[2]) for q in pts)
                if dmin > 0.6: warn.append(f"mark {m} is {dmin:.1f} m from standable floor (the cast is snapped off it)")
        info += [f"set {name}: {w}" for w in warn]
        if st.get("door") and not any(e.get("name") == st["door"]["name"] and e["prop"] == "roomDoor" for e in st["world"].get("extras", [])): bad.append("door has no named roomDoor")
        fails += [f"set {name}: {b}" for b in bad]
        extra = ", ".join(k for k in ("door", "life") if st.get(k)) + ("" if not st["world"].get("wind") else ", wind") + ("" if not st["world"].get("traffic") else ", traffic")
        srows.append(f"| {name} | {st['mood']} | {len(st['marks'])} | {extra or '-'} | {', '.join(sorted(use[('set', name)])) or '-'} | {'FAIL: ' + '; '.join(bad) if bad else ('warn: ' + '; '.join(warn)) if warn else 'ok'} |")
    rows["Sets"] = ["| set | mood | marks | extras | used by | check |", "|---|---|---|---|---|---|", *srows]
    # moments
    mrows = []
    for name, fn in MO.MOMENTS.items():
        bad = []
        try:
            kw = {"prop": "x"} if name in ("insert", "pick_up", "put_down") else {}
            m = MO.build(name, ["A", "B"], **kw)
            for p in m["performance"].values():
                for a in p.get("actions", []):
                    if a["clip"] not in clips: bad.append(f"clip {a['clip']} missing")
        except Exception as ex: bad.append(f"does not build: {ex}")
        fails += [f"moment {name}: {b}" for b in bad]
        doc = (fn.__doc__ or "").strip().splitlines()[0] if fn.__doc__ else ""
        mrows.append(f"| {name} | {doc[:80] or '-'} | {', '.join(sorted(use[('moment', name)])) or '-'} | {'FAIL: ' + '; '.join(bad) if bad else 'ok'} |")
    rows["Moments"] = ["| moment | what | used by | check |", "|---|---|---|---|", *mrows]
    # archetypes
    traits = json.loads((ROOT / "04_CHARACTER_LIBRARY" / "bible" / "archetype_traits.json").read_text(encoding="utf-8"))
    from .story import VOICE_BY_ARCH
    vdir = ROOT / "07_AUDIO_LIBRARY"; vfiles = {p.stem for p in vdir.rglob("VOICE_*.json")}
    arows = []
    for k in CL.ARCHETYPES:
        bad = []
        if k not in traits: bad.append("no bible traits")
        vp = VOICE_BY_ARCH.get(k, "VOICE_DEV")
        if vp not in vfiles: bad.append(f"voice profile {vp} missing")
        fails += [f"archetype {k}: {b}" for b in bad]
        arows.append(f"| {k} | {vp} | {', '.join(traits.get(k, {}).get('personality', []))} | {', '.join(sorted(use[('arch', k)])) or '-'} | {'FAIL: ' + '; '.join(bad) if bad else 'ok'} |")
    rows["Cast archetypes"] = ["| archetype | voice profile | personality | used by | check |", "|---|---|---|---|---|", *arows]
    # motion styles
    ms = json.loads((ROOT / "05_WORLD_LIBRARY" / "motion" / "motion_styles.json").read_text(encoding="utf-8"))
    mr = []
    for k, v in ms.items():
        if k.startswith("_"): continue
        bad = [f"unknown group {g}" for g in v if not g.startswith("_") and g not in GROUPS]
        fails += [f"motion style {k}: {b}" for b in bad]; mr.append(f"| {k} | {', '.join(g for g in v if not g.startswith('_')) or '(engine natural values)'} | {'FAIL: ' + '; '.join(bad) if bad else 'ok'} |")
    rows["Motion styles"] = ["| style | groups set | check |", "|---|---|---|", *mr]
    # sounds
    sfx_names = set(re.findall(r'name (?:==|in) \(?"([a-z_]+)"', (Path(sound.__file__)).read_text(encoding="utf-8")))
    sfx_names |= {n for grp in re.findall(r'name in \(([^)]*)\)', Path(sound.__file__).read_text(encoding="utf-8")) for n in re.findall(r'"([a-z_]+)"', grp)}
    need = set(foley.GAIN)
    fails += [f"foley sound {n} not in rae.sound" for n in need - sfx_names]
    amb = set(re.findall(r'kind (?:==|in) \(?"([a-z_]+)"', Path(sound.__file__).read_text(encoding="utf-8"))) | {"suburb_day", "park"}
    fails += [f"set ambience {k} not in rae.sound" for k in set(foley.AMBIENCE.values()) - amb]
    rows["Sound"] = [f"- Effects ({len(sfx_names)}): {', '.join(sorted(sfx_names))}", f"- Ambience beds: {', '.join(sorted(amb))}",
                     f"- Auto foley schedules: {', '.join(sorted(need))}; set beds: " + ", ".join(f"{s} = {k}" for s, k in foley.AMBIENCE.items())]
    # engine clips and props: usage by library code + regression coverage
    lib_txt = " ".join(Path(f).read_text(encoding="utf-8") for f in [MO.__file__, Path(MO.__file__).parent / "story.py"])
    sets_txt = SETS.SETS_FILE.read_text(encoding="utf8") if hasattr(SETS, "SETS_FILE") else json.dumps(S)
    uncl = sorted(c for c in clips if f'"{c}"' not in lib_txt and not cov[("clip", c)])
    rows["Engine clips"] = [f"{len(clips)} clips. Played by a moment or the story builder: {len([c for c in clips if f'\"{c}\"' in lib_txt])}. In a regression scene: {len([c for c in clips if cov[('clip', c)]])}.",
                            f"Not used by the story library and not covered by regression (hand-built benchmark jobs only, or new): {', '.join(uncl) or 'none'}."]
    in_sets = {p for p in props if f'"{p}"' in sets_txt}
    rows["Props"] = [f"{len(props)} engine builders (props and set templates). Used by a set preset: {len(in_sets)}. In a regression scene: {len([p for p in props if cov[('prop', p)]])}.",
                     f"Set-preset props with no regression coverage (a change to them is caught only by the set's own test render): {', '.join(sorted(p for p in in_sets if not cov[('prop', p)])) or 'none'}."]
    rows["Enhancements"] = [f"- {k} ({w}): {d}" for k, (w, d, _) in EN.REGISTRY.items()] + ["", "One flag turns them all off: `--plain` or `\"enhancements\": false` (rae.enhancements)."]
    return {"ok": not fails, "fails": fails, "warnings": info, "rows": rows}


def write(r: dict) -> Path:
    out = ["# Library audit", "", "Generated by `python -m rae.audit`. Do not edit by hand: fix the library, then re-run.", "",
           f"**Result: {'PASS' if r['ok'] else 'FAIL'}**" + ("" if r["ok"] else f" ({len(r['fails'])} failures)"), ""]
    if r["fails"]: out += ["## Failures", "", *[f"- {f}" for f in r["fails"]], ""]
    if r.get("warnings"): out += ["## Warnings (work, but worth a look)", "", *[f"- {w}" for w in r["warnings"]], ""]
    for k, v in r["rows"].items(): out += [f"## {k}", "", *v, ""]
    DOC.write_text("\n".join(out), encoding="utf-8"); return DOC


if __name__ == "__main__":
    r = run(); print(write(r)); print("PASS" if r["ok"] else "FAIL"); [print(" -", f) for f in r["fails"]]; sys.exit(0 if r["ok"] else 1)
