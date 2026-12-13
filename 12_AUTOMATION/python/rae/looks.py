"""Look library: the calibrated set-ups from the benchmark, reusable in any production.

A *look* is a world template plus its measured lighting (sun, hemi, fills, sky) and grade, taken from a benchmark
scene that was matched against the reference frame by frame. Using a look is how a new video starts at the quality
the benchmark reached instead of at the engine's bare defaults.

    python -P -m rae.looks build            # re-extract every look from the benchmark scenes -> looks.json
    python -P -m rae.looks list             # names, what each is for, the camera it was calibrated with
    python -P -m rae.looks show day_kitchen # full JSON of one look

In production.json a scene opts in with `"world": {"look": "day_kitchen", ...overrides}`. Overrides win key by key.
`"dressing": true` also brings the benchmark's set dressing (its extras); otherwise only the room/yard, light and
grade come across. The scene's own `grade` is layered over the look's grade.
"""
from __future__ import annotations
import json, sys
from copy import deepcopy
from pathlib import Path
from .paths import PRODUCTION, WORLDS

LOOKS_FILE = WORLDS / "lighting_presets" / "looks.json"

# name -> (job, scene letter, what it is for). Scene letters are the benchmark's matched scenes; see TRAINING_LOG.md.
SOURCES = {
    "night_lane":         ("BENCH_022", "A", "Moonlit storybook lane: navy sky, photo moon, lantern lamps, gable houses facing the camera."),
    "night_porch":        ("BENCH_022", "B", "Low shallow front porch at night, warm hall light through an open blue door. Close-ups on hands and knobs."),
    "night_street_push":  ("BENCH_022", "C", "Night street at road level with a long push toward the end house."),
    "night_playground":   ("BENCH_022", "E", "Night playground: red slide, street lamps behind, open-air exposure 1.2."),
    "night_backyard":     ("BENCH_022", "F", "Moonlit backyard with a red doghouse, tan fence, round bushes."),
    "night_house_front":  ("BENCH_022", "H", "Frontal house facade at night from the street, dim curtained windows."),
    "storm_lane":         ("BENCH_022", "J", "Storm: cloud deck, rain, lightning flashes, wet road sheen, neutral grey hemi."),
    "storm_flood_low":    ("BENCH_022", "L", "Low lens over a flooded road with a real mirror reflection."),
    "night_window_house": ("BENCH_022", "M", "A character framed in a lit window of a house at night."),
    "autumn_street":      ("BENCH_022", "O", "Sunset autumn street with maple trees and leaf litter; strong frontal fill."),
    "night_kitchen":      ("BENCH_022", "Q", "Night kitchen: teal units, moon window, downlights hung low, milky corner haze."),
    "night_party_window": ("BENCH_022", "S", "Over-the-shoulder at a lit window at night: plum sheer, silhouettes, disco spots."),
    "night_den_tv":       ("BENCH_022", "U", "Dark living room lit by a TV: cool front fill, plum back fill, one warm practical."),
    "day_kitchen":        ("BENCH_022", "V", "Bright day kitchen: open window wall onto the yard, waterfall island, warm tint."),
    "sunny_garden":       ("BENCH_022", "W", "Sunny back garden, low lens, sun behind the house, warm front fill against blue shade."),
    "sunny_street_yard":  ("BENCH_022", "X", "Front yard to the street on a sunny day: short picket fence, toy houses, clouds."),
    "sunny_closeup":      ("BENCH_022", "Y", "Sunny-yard close-up: back-lit face in soft shade, creamy bokeh (dof bokeh 5)."),
}


def _scene(job: str, letter: str) -> dict:
    p = PRODUCTION / "benchmark_jobs" / job / "scenes" / f"{letter}.json"
    if not p.exists(): raise FileNotFoundError(f"{p} missing: run that job's build_scenes.py {letter} first")
    return json.loads(p.read_text(encoding="utf8"))


GRID = [i / 10 for i in range(11)]


def _look_curves(job: str, letter: str) -> dict | None:
    """The look's trained grade: per channel, the median over the scene's shots of their fitted curves (shotlab fit),
    sampled on an 11-knot grid. Originals have no target to fit against, so this is how the fitted grade travels."""
    fp = PRODUCTION / "benchmark_jobs" / job / "fit.json"
    if not fp.exists(): return None
    fits = [v["curves"] for k, v in json.loads(fp.read_text(encoding="utf8")).items() if k.split(":")[0] == letter and v.get("curves")]
    if not fits: return None
    def ev(knots, x):
        for (x0, y0), (x1, y1) in zip(knots, knots[1:]):
            if x <= x1: return y0 if x1 == x0 else y0 + (y1 - y0) * (x - x0) / (x1 - x0)
        return knots[-1][1]
    med = lambda v: sorted(v)[len(v) // 2] if len(v) % 2 else (sorted(v)[len(v) // 2 - 1] + sorted(v)[len(v) // 2]) / 2
    return {ch: [[x, round(med([ev(f[ch], x) for f in fits]), 4)] for x in GRID] for ch in "rgb"}


def build() -> dict:
    out = {}
    for name, (job, letter, desc) in SOURCES.items():
        sc = _scene(job, letter)
        world = deepcopy(sc["world"])
        # held and tethered props belong to the benchmark's cast, so they never travel with a look's dressing
        dressing = [e for e in world.pop("extras", []) if "hold" not in e and "tether" not in e]
        shots = sc["camera"].get("shots") or [sc["camera"]]
        cam = {k: shots[0].get(k) for k in ("kind", "from", "lookAt", "to", "fov", "dof") if shots[0].get(k) is not None}
        out[name] = {"desc": desc, "source": f"{job}/{letter}", "world": world, "dressing": dressing,
                     "grade": {**sc.get("grade", {}), **({"curves": lc} if (lc := _look_curves(job, letter)) else {})}, "camera_ref": cam,
                     "cast_ref": [c.get("id") for c in sc.get("characters", [])]}
    LOOKS_FILE.parent.mkdir(parents=True, exist_ok=True)
    LOOKS_FILE.write_text(json.dumps(out, indent=1), encoding="utf8")
    return out


def load() -> dict:
    if not LOOKS_FILE.exists(): raise FileNotFoundError(f"{LOOKS_FILE} missing: run `python -P -m rae.looks build`")
    return json.loads(LOOKS_FILE.read_text(encoding="utf8"))


def resolve(world: dict, grade: dict | None = None) -> tuple[dict, dict]:
    """Expand `world.look` into a full engine world spec and grade. Worlds without a look pass through unchanged."""
    grade = dict(grade or {})
    if "look" not in world: return world, grade
    looks = load(); name = world["look"]
    if name not in looks: raise KeyError(f"unknown look {name!r}; have {sorted(looks)}")
    L = looks[name]
    w = deepcopy(L["world"])
    extras = deepcopy(L["dressing"]) if world.get("dressing") else []
    for k, v in world.items():
        if k in ("look", "dressing"): continue
        if k == "extras": extras += deepcopy(v); continue
        w[k] = deepcopy(v)
    if extras: w["extras"] = extras
    return w, {**L["grade"], **grade}


def main(argv: list[str]) -> None:
    cmd = argv[0] if argv else "list"
    if cmd == "build":
        out = build(); print(f"{len(out)} looks -> {LOOKS_FILE}")
    elif cmd == "list":
        for n, L in load().items():
            c = L["camera_ref"]; print(f"{n:20s} {L['world'].get('template'):10s} {L['world'].get('lighting','-'):6s} cam {c.get('from')} fov {c.get('fov')}  {L['desc']}")
    elif cmd == "show":
        print(json.dumps(load()[argv[1]], indent=1))
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
