"""Auto foley (15 Dec, spec 10.4-10.5): the sound plan a story gets without anyone writing it.

Reads the compiled scenes and turns what happens on screen into sound, so cause and effect is heard:
- a light switch flicked (world.roomLightCues) -> a click just before the light changes;
- a door swinging (world.tracks "<door>.open") -> a creak and latch opening, a thud and latch closing;
- a prop picked up or put down (pick_up / put_down clips) -> a soft rustle as the hand closes or opens;
- walks (character path legs) -> light footsteps, quicker for a run; nothing for people walking in from offstage;
- ambient traffic (toy cars on a keyed path) -> a whoosh timed to each car crossing the frame;
- each set's ambience bed (night crickets, room tone, classroom murmur, street rumble, waves, birds), per scene.

    from rae import foley
    plan = foley.merge(foley.plan(prod, timeline), prod.get("sound", {}))   # the story's own plan always wins

A story turns it off with "sound": {"auto_foley": false}; the enhancements-off switch (rae.plain) does the same.
"""
from __future__ import annotations
import json, math
from pathlib import Path

AMBIENCE = {"bedroom_night": "night", "bedroom_day": "room", "classroom_day": "classroom", "shop_day": "room", "hospital_day": "room",
            "office_day": "room", "forest_day": "park", "beach_day": "beach", "city_street_day": "street"}
STEP = {"walk": 0.5, "run": 0.32}
GAIN = {"click": 0.55, "door_open": 0.5, "door_close": 0.55, "rustle": 0.35, "footstep": 0.16, "car_pass": 0.35}
OFFSTAGE_Z = -20  # entrances pop in from z -40: no steps for that hop


def _legs(path):
    """Moving legs of a character path: (t0, t1, gait, start, end)."""
    for a, b in zip(path, path[1:]):
        if "at" not in a or "at" not in b or b["t"] - a["t"] < 0.2: continue
        d = math.hypot(b["at"][0] - a["at"][0], b["at"][2] - a["at"][2])
        if d < (0.15 if b.get("exit") else 0.3) or min(a["at"][2], b["at"][2]) < OFFSTAGE_Z: continue
        yield a["t"], b["t"], b.get("gait", "walk"), a["at"], b["at"]


def scene_events(spec: dict, t0: float) -> list[dict]:
    """Sound events for one compiled scene, in video time (scene start t0)."""
    ev, w = [], spec.get("world", {})
    add = lambda name, t, **k: ev.append({"name": name, "t": round(t0 + t, 3), "gain": GAIN.get(name, 0.5), **k})
    for t, _on in w.get("roomLightCues", []): add("click", max(0, t - 0.06))
    for key, ks in (w.get("tracks") or {}).items():
        if not key.endswith(".open"): continue
        for (ta, va, *_), (tb, vb, *_) in zip(ks, ks[1:]):
            if vb > va + 0.2: add("door_open", ta)  # a snap open (a door entrance, cut on the open) creaks too
            elif vb < va - 0.2 and tb - ta > 0.05: add("door_close", tb - 0.12)
    for cid, P in spec.get("performance", {}).items():
        for a in P.get("actions", []):
            if a["clip"] in ("pick_up", "put_down"): add("rustle", a["start"] + 0.45 * (a["end"] - a["start"]))
        k = 0
        for ta, tb, gait, *_ in _legs(P.get("path", [])):
            s = STEP.get(gait, 0.5); t = ta + 0.12
            while t < tb - 0.05: add("footstep", t, seed=k, gain=GAIN["footstep"] * (1.2 if gait == "run" else 1)); t += s; k += 1
    for ex in w.get("extras", []):
        if ex.get("prop") != "toyCar" or len(ex.get("path", [])) < 2: continue
        a, b = ex["path"][0], ex["path"][-1]; x0, x1 = a["at"][0], b["at"][0]
        if x0 == x1: continue
        u = (0 - x0) / (x1 - x0)
        if 0 <= u <= 1:
            tc = a["t"] + u * (b["t"] - a["t"]) - 0.55  # the whoosh peaks as the car crosses the middle of the frame
            if 0 <= tc < spec["duration"]: add("car_pass", tc, seed=len(ev), gain=GAIN["car_pass"] * (1.0 if abs(a["at"][2]) < 5 else 0.7))
    return ev


def plan(prod: dict, timeline: dict) -> dict:
    """Auto sound plan for a compiled job: sfx events (absolute seconds) and one ambience segment per scene."""
    sfx, amb = [], []
    for sc in timeline["scenes"]:
        spec = json.loads(Path(sc["file"]).read_text(encoding="utf-8"))
        sfx += scene_events(spec, sc["start"])
        kind = AMBIENCE.get(prod["scenes"].get(sc["scene"], {}).get("set", ""))
        if kind: amb.append({"start": sc["start"], "end": sc["end"], "kind": kind, "gain": 1.0})
    return {"sfx": sorted(sfx, key=lambda e: e["t"]), "ambience": amb}


def merge(auto: dict, story: dict) -> dict:
    """The story's own sound plan wins: its sfx are added to the auto ones; its ambience, if any, replaces the auto beds."""
    if story.get("auto_foley", True) is False: return dict(story)
    out = {**auto, **{k: v for k, v in story.items() if k not in ("sfx", "ambience")}}
    out["sfx"] = auto.get("sfx", []) + story.get("sfx", [])
    out["ambience"] = story["ambience"] if story.get("ambience") else auto.get("ambience", [])
    return out


if __name__ == "__main__":
    import sys
    from .paths import PRODUCTION
    jd = PRODUCTION / "production_jobs" / sys.argv[1]
    p = plan(json.loads((jd / "production.json").read_text(encoding="utf-8")), json.loads((jd / "timeline.json").read_text(encoding="utf-8")))
    from collections import Counter
    print(Counter(e["name"] for e in p["sfx"]), [(a["kind"], round(a["end"] - a["start"], 1)) for a in p["ambience"]])
