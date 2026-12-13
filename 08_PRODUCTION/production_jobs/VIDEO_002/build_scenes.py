"""VIDEO_002 "Kaveri Valley" (blind test: original story, no reference video).

Built with the ROBLOX_SHOT_MATCHER skill: every set starts from a calibrated look, every character from the trained
BENCH_022 cast, every held prop rides a bone, physical QA gates every scene.

    python build_scenes.py            # writes scenes/S1..S5 json
    python build_scenes.py S3         # one scene

Shot list (30 fps, 9:16):
  S1 golden morning   1a wide track: Arjun + Bholu run through the square (villagers, potter, chickens)
                      1b medium track, closer   1c medium: Meera at the laundry line smiles as they pass
  S2 the storm        2a low wide up at storm clouds over the village, laundry whipping   2b villagers scramble
                      2c interior: Meera lights the brass lamp   2d close: Meera's worried eyes through rain-streaked glass
  S3 the downpour     3a handheld: Arjun slips down the river bank   3b huddled under the roots, Bholu barks, lightning
  S4 the village      4a Meera leads the villagers with lantern and torches   4b over her shoulder: the lantern finds them
                      4c close: mother and son embrace, Bholu presses in
  S5 after the rain   5a porch: towel round Arjun, Bholu shakes, laughter   5b crane up: the village, river, rainbow
"""
from __future__ import annotations
import json, sys
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "12_AUTOMATION" / "python"))
from rae import looks  # noqa: E402

JOB = Path(__file__).resolve().parent
BENCH = json.loads((ROOT / "08_PRODUCTION/benchmark_jobs/BENCH_022/cast.json").read_text(encoding="utf8"))
FPS = 30
LANE_KEYS = ["length", "roadWidth", "sidewalk", "yard", "firstHouse", "lampInset", "lampFirst", "lampSpacing", "lampsOn", "houseGap", "houseFacing",
             "houseTurn", "endHouse", "lampYaw", "lampStagger", "lampLight", "lampReach", "lampLast", "roadColor", "roadRoughness", "roadClearcoat",
             "walkColor", "anim", "timelapse", "house", "doorToRoad", "fenceColor", "grassColor", "houseAt", "houseYaw", "houseScale", "lawn",
             "doghouse", "fences", "bushes", "stones", "shadowCenter"]


def world(look: str, **over):
    """A calibrated look with the village template swapped in; lane/yard-only keys dropped; overrides win."""
    w, g = looks.resolve({"look": look, "template": "village"}, {})
    for k in LANE_KEYS: w.pop(k, None)
    w.pop("extras", None)
    w.update(over)
    return w, g


# ---------------- cast: copies of the trained BENCH_022 cast, recoloured ----------------
def from_bench(base, id_, name, **kw):
    c = deepcopy(BENCH[base]); c["id"] = id_; c["name"] = name
    for k, v in kw.items():
        if isinstance(v, dict) and isinstance(c.get(k), dict): c[k].update(v)
        else: c[k] = v
    return c


ARJUN = from_bench("KIDDAY", "ARJUN", "Arjun, ~10 (mustard tee, brown shorts, sandals)", skin="#c98a5a",
                   hair={"style": "messy", "color": "#3b2a1f", "sweep": 0.45, "fringeLen": 0.55, "fringeN": 6, "fringeW": 0.6},
                   outfit={"top": {"color": "#d8a630", "sleeves": "short"}, "bottom": {"color": "#7a5232", "style": "shorts"}, "shoes": {"color": "#6a4428"}},
                   face={"style": "classic", "browColor": "#1e1410"})
ARJUN_WET = from_bench("KIDDAY", "ARJUN", "Arjun soaked (S3-S4)", skin="#b87d52",
                       hair={"style": "messy", "color": "#271b14", "sweep": 0.1, "fringeLen": 0.75, "fringeN": 7, "fringeW": 0.7},
                       outfit={"top": {"color": "#a8801e", "sleeves": "short"}, "bottom": {"color": "#5a3a22", "style": "shorts"}, "shoes": {"color": "#6a4428"}},
                       face={"style": "classic", "browColor": "#1e1410"})
MEERA = from_bench("MOMDAY", "MEERA", "Meera, late 30s (indigo sari, woven border, low bun)", skin="#b9805a",
                   hair={"style": "bun", "color": "#3a281d", "low": True, "strands": True},
                   outfit={"top": {"color": "#2a3a7a", "style": "sari", "accent": "#d8a632", "inner": "#3a4a8c", "pallu": "#2a3a7a", "sleeves": "short"},
                           "bottom": {"color": "#2a3a7a", "style": "sari", "border": "#d8a632"}, "shoes": {"color": "#5a3a24"}},
                   face={"style": "classic", "browColor": "#16100c"})
SKINS = ["#c08654", "#a8703f", "#8d5a3b", "#b9805a", "#9a6a44", "#7a4e32"]


def villager(i, kind):
    if kind == "man":
        return from_bench("DADDAY", f"V{i}", f"villager {i}", skin=SKINS[i % 6], facialHair={"style": "mustache" if i % 2 else "beard", "color": "#1a120c"},
                          hair={"style": "crop" if i % 4 == 1 else "messy", "color": "#30221a", "volume": 0.8, "fringeLen": 0.35, "sweep": 0.25, "seed": i},
                          outfit={"top": {"color": ["#f2ead8", "#c84a2a", "#3a7a5a", "#e8c070"][i % 4], "sleeves": "long", "pattern": None},
                                  "bottom": {"color": ["#f2ead8", "#6a5a4a", "#e8e0cc"][i % 3], "style": "pants"}, "shoes": {"color": "#5a3a24"}})
    return from_bench("MOMDAY", f"V{i}", f"villager {i}", skin=SKINS[i % 6], hair={"style": "bun", "color": "#2e2019", "low": True},
                      outfit={"top": {"color": ["#c8283a", "#2a8a5a", "#e8902a", "#7a2a8a"][i % 4], "style": "sari", "accent": "#e8c040", "inner": "#f2d070"},
                              "bottom": {"color": ["#c8283a", "#2a8a5a", "#e8902a", "#7a2a8a"][i % 4], "style": "sari", "border": "#e8c040"}, "shoes": {"color": "#5a3a24"}})


V = {i: villager(i, k) for i, k in [(1, "man"), (2, "woman"), (3, "man"), (4, "woman"), (5, "man"), (6, "woman"), (7, "man")]}
V[5]["name"] = "the blacksmith"; V[5]["body"]["dims"]["torsoW"] = 0.62; V[5]["outfit"]["top"] = {"color": "#3a3632", "sleeves": "short"}
BHOLU = {"scale": 0.85, "color": "#c88a3e", "earColor": "#9a6428", "muzzle": "#e8c898", "collar": "#c0282a", "paw": "FL", "lid": 0.2}
BHOLU_WET = {**BHOLU, "color": "#8a5a28", "earColor": "#6a4018", "wet": True}

# hero cottage (template default list index 3, x = 12): veranda deck centre z -2.65 at y 0.35; laundry line at x 16.1 along Z
HERO_X = 12.0
COTTAGES = [{"x": -26}, {"x": -19.5}, {"x": 4.5, "wall": "#e2b27a"}, {"x": HERO_X, "hero": True, "wall": "#d9a06a", "shutter": "#2f7f8a", "width": 4.4},
            {"x": 19.5, "wall": "#cfa070", "roof": "#a84a2a"}, {"x": 26.5, "wall": "#e6c08a"}]


def shot(start, end, frm, look_at, fov=40, to=None, look_to=None, ease="inOutSine", handheld=0, dof=None, **kw):
    s = {"start": round(start, 3), "end": round(end, 3), "kind": "dolly" if to else "static", "from": frm, "lookAt": look_at, "fov": fov,
         "ease": ease, "handheld": handheld, "dodge": False, "dof": dof or {"enabled": False}}
    if to: s["to"] = to
    if look_to: s["lookAtTo"] = look_to
    s.update(kw); return s


SCALE = {"ARJUN": 0.92}


def scene(sid, dur, w, g, chars, perf, shots, grade=None, qa=None):
    for cid, p in perf.items(): p.setdefault("scale", SCALE.get(cid, 1.2))  # classic_child and classic_adult stand the same height
    sc = {"id": f"VIDEO_002_{sid}", "fps": FPS, "width": 1080, "height": 1920, "duration": round(dur, 3), "world": w, "grade": {**g, **(grade or {})},
          "characters": chars, "performance": perf, "camera": {"shots": shots}}
    if qa: sc["qa"] = qa
    return sc


def dog(name, path, opts=BHOLU, **kw):
    return {"prop": "dog", "name": name, "args": [opts], "at": path[0]["at"], "path": path, **kw}


# ======================= S1: golden morning (10.5 s) =======================
def S1():
    w, g = world("autumn_street", seed=11, cottages=COTTAGES, glow=False, chickens=6, keepClear=[[-22, 2.2, 2, 12]],
                 sky=["#3f7fd8", "#9cc4ee", "#ffd8a0"], fog=["#f2d6a8", 70, 320], sunDir=[-0.62, 0.36, 0.6], sunIntensity=2.6, sunShadow=True,
                 hemi=["#d6e4f4", "#6a5a3a", 0.9], fills=[{"color": "#ffe8cc", "intensity": 0.9, "dir": [0.4, 0.5, 1.0]}],
                 laundry={"wind": [[0, 0.12]], "cloths": ["#d8402a", "#f4e4c4", "#2a6ab0", "#e8b82a", "#3a9a5a"]})
    w["extras"] = [
        {"prop": "stick", "name": "stick", "hold": {"char": "ARJUN", "bone": "handR", "rot": [70, 0, 0]}},
        dog("bholu", [{"t": 0, "at": [-15.4, 0, -0.5], "facing": 90}, {"t": 4.5, "at": [-2.3, 0, -0.5], "facing": 90}, {"t": 7.0, "at": [4.9, 0, -0.5], "facing": 90},
                      {"t": 10.5, "at": [14.9, 0, -0.5], "facing": 90}], stride=0.6),
        {"prop": "dustMotes", "args": [{"area": [10, 3.5, 5], "count": 500}], "at": [-6.5, 0, -2.5]},
        {"prop": "dustMotes", "args": [{"area": [6, 3, 4], "count": 300, "seed": 4}], "at": [13.5, 0, -1.0]},
        {"prop": "basket", "name": "bk2", "args": [{"seed": 2}], "hold": {"char": "V2", "bone": "head", "offset": [0, 0.35, 0]}},
        {"prop": "basket", "name": "bk4", "args": [{"seed": 4}], "hold": {"char": "V4", "bone": "head", "offset": [0, 0.35, 0]}},
        {"prop": "basket", "name": "bk6", "args": [{"seed": 6, "veg": ["#5aa040", "#e8c83a"]}], "hold": {"char": "V6", "bone": "head", "offset": [0, 0.35, 0]}},
    ]
    chars = [ARJUN, MEERA, V[1], V[2], V[3], V[4], V[6], V[7]]
    run = [{"t": 0, "at": [-16, 0, 0.0], "facing": 90}, {"t": 4.5, "at": [-3, 0, 0.0], "facing": 90, "gait": "run", "ease": "linear"},
           {"t": 7.0, "at": [4.2, 0, 0.0], "facing": 90, "gait": "run", "ease": "linear"}, {"t": 10.5, "at": [14.2, 0, 0.1], "facing": 90, "gait": "run", "ease": "linear"}]
    perf = {
        "ARJUN": {"path": run, "face": [{"t": 0, "expr": "laugh"}, {"t": 3, "expr": "joy"}, {"t": 7.5, "expr": "laugh"}],
                  "actions": [{"clip": "reach_up", "start": 1.2, "end": 3.2, "in": 0.25, "out": 0.3, "params": {"flexR": 150, "flexL": 20, "bendR": 30, "bendL": 60, "look": -5}}],
                  "gaze": [{"t": 0, "target": [0, 1, 0.55]}, {"t": 7.6, "target": "MEERA.head"}]},
        "MEERA": {"path": [{"t": 0, "at": [15.3, 0, -2.0], "facing": 95}, {"t": 7.6, "at": [15.3, 0, -2.0], "facing": 95}, {"t": 8.3, "at": [15.3, 0, -2.0], "facing": -35, "turn": 0.5}],
                  "still": True, "actions": [{"clip": "reach_up", "start": 0, "end": 8.0, "out": 0.4, "params": {"flex": 150, "bend": 35, "look": -10}}, {"clip": "wave", "start": 8.4, "end": 10.5, "in": 0.3, "params": {"side": "R"}}],
                  "face": [{"t": 0, "expr": "smile"}, {"t": 8.2, "expr": "joy"}], "gaze": [{"t": 0, "target": [16.1, 1.6, -2.0]}, {"t": 7.7, "target": "ARJUN.head"}]},
        "V1": {"path": [{"t": 0, "at": [-5.6, 0, -2.2], "facing": 90}], "still": True, "actions": [{"clip": "sit_down", "start": -1, "end": 99, "params": {"flex": 120, "knee": 120, "drop": 0.42}},
               {"clip": "reach_down", "start": -1, "end": 99, "params": {"side": "R", "flex": 70, "bend": 40}}], "face": [{"t": 0, "expr": "smile"}], "gaze": [{"t": 0, "target": [-4.8, 0.3, -2.2]}, {"t": 2.6, "target": "ARJUN.head"}]},
        "V2": {"path": [{"t": 0, "at": [-6.5, 0, -1.3], "facing": -90}, {"t": 10.5, "at": [-14, 0, -1.3], "facing": -90, "gait": "walk"}], "actions": [{"clip": "reach_up", "start": -1, "end": 99, "params": {"flexR": 165, "flexL": 0, "bendR": 70, "look": 0}}], "face": [{"t": 0, "expr": "smile"}]},
        "V4": {"path": [{"t": 0, "at": [-1.0, 0, -1.1], "facing": -90}, {"t": 10.5, "at": [-8.5, 0, -1.1], "facing": -90, "gait": "walk"}], "actions": [{"clip": "reach_up", "start": -1, "end": 99, "params": {"flexL": 165, "flexR": 0, "bendL": 70, "look": 0}}], "face": [{"t": 0, "expr": "smile"}]},
        "V6": {"path": [{"t": 0, "at": [-12.5, 0, 1.75], "facing": 90}, {"t": 10.5, "at": [-5.5, 0, 1.75], "facing": 90, "gait": "walk"}], "actions": [{"clip": "reach_up", "start": -1, "end": 99, "params": {"flexR": 165, "flexL": 0, "bendR": 70, "look": 0}}], "face": [{"t": 0, "expr": "smile"}]},
        "V3": {"path": [{"t": 0, "at": [-11.2, 0, -3.5], "facing": 0}], "still": True, "actions": [{"clip": "gesture_talk", "start": 0, "end": 10.5}], "face": [{"t": 0, "expr": "smile"}], "gaze": [{"t": 0, "target": "V6.head"}]},
        "V7": {"path": [{"t": 0, "at": [-2.4, 0, -3.5], "facing": 0}], "still": True, "actions": [{"clip": "hold_object", "start": -1, "end": 99}], "face": [{"t": 0, "expr": "smile"}], "gaze": [{"t": 0, "target": "ARJUN.head"}]},
    }
    shots = [
        shot(0, 4.5, [-15.4, 2.3, 9.0], [-13.6, 0.9, 0], fov=52, to=[-3.4, 2.0, 7.8], look_to=[-1.8, 0.9, 0], ease="linear"),
        shot(4.5, 7.0, [-3.0, 0.95, 3.5], [-2.4, 0.85, 0], fov=40, to=[4.2, 0.95, 3.5], look_to=[4.8, 0.85, 0], ease="linear"),
        shot(7.0, 10.5, [12.4, 1.35, 3.4], [15.3, 1.25, -1.8], fov=40, to=[12.9, 1.35, 3.0], look_to=[15.3, 1.3, -1.8], dof={"enabled": True, "focus": [15.5, 1.3, -2.0], "range": 2.5, "bokeh": 2.5}, faceKey={"char": "MEERA", "intensity": 4}),
    ]
    return scene("S1", 10.5, w, g, chars, perf, shots, grade={"saturation": 0.12, "tint": [1.05, 1.0, 0.92]})


# ======================= S2: the storm gathers (5.5 s, outdoors) =======================
STORM = dict(seed=11, cottages=COTTAGES, glow=True, chickens=0, river={"muddy": True, "flow": 1.2},
             fog=["#26304c", 40, 170], sky=["#0b1124", "#18223e", "#334064"], hillColors=["#4a6a3a", "#55764a", "#405e34", "#5a7a48"], farColor="#4a5a52")


def storm_extras(deck_drift=(0, 6), t1=10):
    return [{"prop": "cloudDeck", "name": "deck", "args": [{"w": 220, "h": 90, "seed": 7, "dark": "#141824", "mid": "#262a3c", "light": "#4a4a66", "topShade": 0.5}], "at": [0, 32, -95]},
            {"prop": "lightningBolt", "args": [3, 60, 0.5], "at": [-30, 70, -120], "when": [0, 0]}]


def S2():
    w, g = world("storm_lane", **STORM, laundry={"wind": [[0, 0.45], [1.2, 1.0], [5.5, 1.0]], "cloths": ["#d8402a", "#f4e4c4", "#2a6ab0", "#e8b82a", "#3a9a5a"]},
                 grass={"wind": [[0, 0.5], [1, 1.0]], "color": "#5a7a3a"}, stallCover=3.4,
                 rain={"count": 1800, "area": [26, 18, 25], "speed": 14, "length": 0.6, "wind": 0.35, "color": "#a8badf", "opacity": 0.07},
                 flashes=[{"t": 2.35, "dur": 0.32, "rise": 0.2, "gain": 2.4}, {"t": 4.6, "dur": 0.25, "gain": 1.6}])
    w["extras"] = storm_extras()
    w["extras"][1]["when"] = [2.3, 2.6]
    w["extras"] += [{"prop": "clayPot", "name": "pot2", "hold": {"char": "V2", "bone": "handR", "rot": [0, 0, 0]}},
                    {"prop": "clayPot", "name": "pot4", "hold": {"char": "V4", "bone": "handL"}}]
    w["anim"] = [{"name": "deck", "keys": [{"t": 0, "x": -4, "y": 2, "ease": "linear"}, {"t": 5.5, "x": 9, "y": -4, "ease": "linear"}]}]
    chars = [V[1], V[2], V[3], V[4], V[7]]
    perf = {
        "V3": {"path": [{"t": 0, "at": [-11.2, 0, -3.6], "facing": 0}, {"t": 3.2, "at": [-11.2, 0, -3.6], "facing": 0}, {"t": 3.6, "at": [-11.2, 0, -3.55], "facing": 0}],
               "actions": [{"clip": "reach_up", "start": 3.1, "end": 4.2, "in": 0.2, "params": {"flex": 140, "bend": 30, "look": -20}}, {"clip": "push_out", "start": 4.2, "end": 5.5, "in": 0.2}],
               "face": [{"t": 0, "expr": "scared"}], "gaze": [{"t": 0, "target": [-11.2, 2.2, -2.4]}]},
        "V2": {"path": [{"t": 0, "at": [-7.4, 0, -1.2], "facing": 0}, {"t": 3.3, "at": [-7.4, 0, -1.2], "facing": 0}, {"t": 3.8, "at": [-6.8, 0, -0.6], "facing": 60, "gait": "run"}, {"t": 5.5, "at": [-3.9, 0, -0.5], "facing": 90, "gait": "run"}],
               "actions": [{"clip": "hold_object", "start": -1, "end": 99, "params": {"side": "R", "flex": 35, "bend": 60}}], "face": [{"t": 0, "expr": "scared"}], "gaze": [{"t": 0, "target": [-7, 8, -40]}, {"t": 3.4, "target": [-2, 1.2, 1]}]},
        "V4": {"path": [{"t": 0, "at": [-5.6, 0, 1.3], "facing": 160}, {"t": 3.25, "at": [-5.6, 0, 1.3], "facing": 160}, {"t": 5.5, "at": [-12.5, 0, 1.3], "facing": -90, "gait": "run", "ease": "linear"}],
               "actions": [{"clip": "hold_object", "start": -1, "end": 99, "params": {"side": "L", "flex": 35, "bend": 60}}], "face": [{"t": 0, "expr": "shocked"}], "gaze": [{"t": 0, "target": [-6, 9, -40]}]},
        "V1": {"path": [{"t": 0, "at": [-5.6, 0, -2.2], "facing": 90}, {"t": 3.3, "at": [-5.6, 0, -2.2], "facing": 90}, {"t": 3.6, "at": [-5.6, 0, -1.2], "facing": 20, "gait": "slide"}, {"t": 5.5, "at": [-2.7, 0, -0.5], "facing": 80, "gait": "run"}],
               "actions": [{"clip": "sit_down", "start": -1, "end": 3.35, "out": 0.25, "params": {"flex": 120, "knee": 120, "drop": 0.42}}], "face": [{"t": 0, "expr": "scared"}], "gaze": [{"t": 0, "target": [-6, 9, -40]}]},
        "V7": {"path": [{"t": 0, "at": [-2.4, 0, -3.5], "facing": 0}, {"t": 3.6, "at": [-2.4, 0, -3.5], "facing": 0}, {"t": 5.5, "at": [3.0, 0, -1.2], "facing": 90, "gait": "run"}],
               "actions": [{"clip": "point_up", "start": 0.4, "end": 3.0, "in": 0.2, "out": 0.2}], "face": [{"t": 0, "expr": "shocked"}], "gaze": [{"t": 0, "target": [-4, 10, -40]}]},
    }
    shots = [
        shot(0, 3.0, [17.4, 0.4, 1.4], [15.4, 3.6, -12], fov=58, to=[17.2, 0.42, 1.1], look_to=[15.2, 4.8, -12], handheld=0.25),
        shot(3.0, 5.5, [0.3, 1.35, -1.7], [-4.4, 1.15, -1.0], fov=50, to=[0.6, 1.3, -1.75], handheld=0.3, faceKey={"intensity": 5, "color": "#c8d4ff"},  # shotcheck --suggest: ahead of the run, faces toward lens
              grade={"exposure": 2.0, "saturation": -0.2, "tint": [0.94, 0.97, 1.06]}, rim=10),
    ]
    return scene("S2", 5.5, w, g, chars, perf, shots, grade={"saturation": -0.12, "exposure": 2.0, "contrast": 0.16, "vignette": 0.38, "tint": [0.96, 0.98, 1.05]})


# ======================= S2i: inside the cottage (5.0 s) =======================
ROOM = [100.0, 0, 0.0]


def S2i():
    w, g = world("storm_lane", **{**STORM, "river": False, "cottages": []}, laundry=False, square=False, trees=False,
                 flashes=[{"t": 3.4, "dur": 0.3, "rise": 0.2, "gain": 1.8}], sunIntensity=0.35, hemi=["#5a6478", "#2a2420", 0.45],
                 fills=[{"color": "#9aa8c8", "intensity": 0.35, "dir": [0.1, 0.4, -1.0]}])
    w.pop("rain", None)
    rx, ry, rz = ROOM
    w["hemi"] = ["#4a5468", "#2a2420", 0.7]
    w["spots"] = [{"from": [rx + 0.9, 1.9, rz - 3.4], "to": [rx + 0.9, 1.6, rz - 1.5], "color": "#aab8dc", "intensity": 7, "angle": 0.35, "penumbra": 0.9, "when": [2.5, 99]},
                  {"from": [rx - 0.4, 1.0, rz - 0.6], "to": [rx + 0.9, 1.65, rz - 1.5], "color": "#ffb060", "intensity": 2.5, "angle": 0.6, "penumbra": 1.0, "when": [2.5, 99]},
                  {"from": [rx + 0.9, 1.75, rz - 2.3], "to": [rx - 0.6, 0.95, rz - 0.8], "color": "#8fa2d8", "intensity": 5, "angle": 0.5, "penumbra": 1.0, "when": [0, 2.5]}]  # storm light through the window before the diya is lit: dim, never black
    w["extras"] = [
        {"prop": "cottageRoom", "args": [{"width": 4, "depth": 4, "height": 2.5, "winX": 0.9, "winY": 1.62, "winW": 0.8, "winH": 0.7, "bars": False}], "at": ROOM},
        {"prop": "stool", "args": [{"h": 0.55}], "at": [rx - 0.75, 0, rz - 0.9]},
        {"prop": "oilLamp", "args": [{"litAt": 0.3, "intensity": 3.5, "reach": 6}], "at": [rx - 0.75, 0.57, rz - 0.9], "name": "lamp"},
        {"prop": "rainGlass", "args": [{"w": 0.8, "h": 0.7, "frame": False, "seed": 3, "opacity": 0.6, "dropSize": 0.8}], "at": [rx + 0.9, 1.62, rz - 2.36], "ry": 180},
        {"prop": "lightningBolt", "args": [5, 50, 0.4], "at": [rx + 4, 40, rz - 70], "when": [3.35, 3.6]},
    ]
    chars = [MEERA]
    perf = {"MEERA": {"path": [{"t": 0, "at": [rx - 0.2, 0, rz - 0.6], "facing": -110}, {"t": 2.0, "at": [rx - 0.2, 0, rz - 0.6], "facing": -110},
                               {"t": 2.6, "at": [rx + 0.9, 0, rz - 1.55], "facing": 180, "gait": "slide"}],
                      "still": True,
                      "actions": [{"clip": "bend_over", "start": 0, "end": 1.9, "out": 0.3, "params": {"lean": 14}}, {"clip": "reach_down", "start": 0, "end": 1.9, "out": 0.3, "params": {"side": "R", "flex": 60, "bend": 25}},
                                  {"clip": "hands_clasped", "start": 2.6, "end": 5.0, "in": 0.3}],
                      "face": [{"t": 0, "expr": "nervous"}, {"t": 2.6, "expr": "scared", "params": {"smile": -0.4}}],
                      "gaze": [{"t": 0, "target": [rx - 0.72, 0.62, rz - 0.9]}, {"t": 1.2, "target": "camera"}, {"t": 2.4, "target": [rx + 0.9, 1.5, rz - 8]}, {"t": 3.6, "target": [rx + 1.6, 1.4, rz - 8]}, {"t": 4.3, "target": [rx + 0.3, 1.5, rz - 8]}]}}
    shots = [
        shot(0, 2.5, [rx - 2.1, 0.86, rz - 1.27], [rx - 0.61, 0.88, rz - 0.69], fov=46, to=[rx - 2.0, 0.86, rz - 1.15], dof={"enabled": True, "focus": [rx - 0.61, 0.88, rz - 0.69], "range": 1.2, "bokeh": 3}, grade={"exposure": 0.85}, faceKey={"char": "MEERA", "intensity": 3}),  # shotcheck --suggest: low on her face as she lights the diya
        shot(2.5, 5.0, [rx + 0.9, 1.66, rz - 3.3], [rx + 0.9, 1.62, rz - 1.5], fov=30, to=[rx + 0.9, 1.66, rz - 3.1], dof={"enabled": True, "focus": [rx + 0.9, 1.66, rz - 1.55], "range": 0.5, "bokeh": 4}),
    ]
    return scene("S2i", 5.0, w, g, chars, perf, shots, grade={"saturation": -0.05, "exposure": 1.4, "tint": [1.02, 0.98, 1.0]}, qa={"allow": [
        {"kind": "penetration", "a": "MEERA", "part": "fingersR", "b": "stool", "t": [0, 2], "why": "her hand rests on the stool as she lights the lamp"},
        {"kind": "penetration", "a": "MEERA", "part": "wristR", "b": "stool", "t": [0, 2], "why": "her hand rests on the stool as she lights the lamp"}]})


# ======================= S3 + S4: the river bank in the downpour =======================
BANK = 57.0     # bank centre x; top at y 1.4 from z 2 to z 6, slope to the ground at z 8.2, river from z 8.6
TOP = 1.4
TREE = [61.45, 0, 8.2]
KID = [61.2, 0, 9.15]   # Arjun huddles here, back to the trunk, facing the river side
DOGAT = [60.15, 0, 8.6]


def bank_world(flashes):
    w, g = world("storm_lane", **{**STORM, "glow": False, "cottages": [], "river": {"z": 13.3, "width": 5, "muddy": True, "flow": 2.2}, "fog": ["#1e2742", 30, 140]}, laundry=False, square=False, bridge=False, wet=True, sunIntensity=0.5, hemi=["#4a5e96", "#1e1c24", 0.7],
                 fills=[{"color": "#7088d6", "intensity": 0.6, "dir": [-0.3, 0.5, 1.0]}],
                 rain={"count": 3200, "area": [22, 16, 22], "speed": 18, "length": 0.5, "wind": 0.25, "color": "#a8badf", "opacity": 0.075},
                 flashes=flashes)
    w["extras"] = storm_extras() + [
        {"prop": "earthBank", "args": [{"length": 34, "height": TOP, "run": 2.2, "top": 4, "wet": True}], "at": [BANK, 0, 6.0]},
        {"prop": "banyanTree", "args": [61, 0.75, {"roots": True, "rootArc": [3.6, 5.9], "aerial": 0, "lean": [1.6, 1.6], "leaves": ["#2f5a2a", "#36622e", "#2a5026"]}], "at": TREE},
        {"prop": "tallGrass", "args": [{"area": [30, 1.0], "count": 220, "wind": [[0, 0.8]], "color": "#4a6a30", "height": 0.8}], "at": [BANK, TOP, 2.4]},
        {"prop": "puddle", "args": [5, 0.9], "at": [62.8, 0.01, 9.2]},
    ]
    w["extras"][1]["when"] = [-1, -1]
    return w, g


def bolt(t, at=(70, 60, -60), seed=3):
    return {"prop": "lightningBolt", "args": [seed, 55, 0.5], "at": list(at), "when": [t - 0.02, t + 0.25]}


def S3():
    w, g = bank_world([{"t": 1.6, "dur": 0.3, "rise": 0.2, "gain": 2.6}, {"t": 4.4, "dur": 0.35, "rise": 0.2, "gain": 2.8}, {"t": 6.7, "dur": 0.25, "gain": 2.0}])
    w["extras"] += [bolt(1.6, (64, 60, -50)), bolt(4.4, (48, 62, -45), 7), bolt(6.7, (75, 58, -60), 9),
                    {"prop": "slab", "args": [0.09, 0.025, 0.2, "#6a4428"], "at": [59.3, 1.16, 6.4], "rx": 32, "when": [1.85, 99], "name": "sandal"},
                    dog("bholu", [{"t": 0, "at": [53.4, TOP, 4.2], "facing": 85}, {"t": 1.5, "at": [56.9, TOP, 4.7], "facing": 80}, {"t": 2.2, "at": [58.3, TOP, 5.4], "facing": 50},
                                  {"t": 2.4, "at": [58.6, TOP, 5.95], "facing": 35}, {"t": 2.6, "at": [58.95, 1.0, 6.65], "facing": 30}, {"t": 3.0, "at": [59.6, 0.15, 7.9], "facing": 25}, {"t": 3.5, "at": DOGAT, "facing": -165}, {"t": 8, "at": DOGAT, "facing": -165}], opts=BHOLU_WET, stride=0.6)]
    bark = [{"t": 0, "rx": 0}] + [k for i in range(14) for k in ({"t": 3.4 + i * 0.32, "rx": -18}, {"t": 3.4 + i * 0.32 + 0.12, "rx": 6})] + [{"t": 8, "rx": 0}]
    w["anim"] = [{"name": "deck", "keys": [{"t": 0, "x": 0, "ease": "linear"}, {"t": 8, "x": 8, "ease": "linear"}]}, {"name": "dog_neck", "keys": bark}]
    chars = [ARJUN_WET]
    perf = {"ARJUN": {"path": [{"t": 0, "at": [54.8, TOP, 4.4], "facing": 85}, {"t": 1.5, "at": [58.3, TOP, 5.3], "facing": 75, "gait": "run", "ease": "linear"},
                               {"t": 1.85, "at": [59.1, 1.25, 6.3], "facing": 55, "gait": "slide"}, {"t": 2.6, "at": [60.3, 0.12, 8.0], "facing": 35, "gait": "slide", "ease": "inQuad"},
                               {"t": 3.0, "at": [60.6, 0, 8.75], "facing": 30, "gait": "slide"}, {"t": 4.1, "at": KID, "facing": -150, "gait": "slide", "ease": "inOutSine"}],  # scrambles round to face the bank (matches S4)
                      "still": True,
                      "actions": [{"clip": "fall", "start": 1.6, "end": 3.2, "in": 0.1, "out": 0.3}, {"clip": "sit_down", "start": 3.2, "end": 8, "in": 0.4, "params": {"flex": 120, "knee": 125, "drop": 0.42}}, {"clip": "hold_object", "start": 3.4, "end": 8, "in": 0.4, "params": {"side": "L", "flex": 25, "bend": 70}}, {"clip": "hold_object", "start": 3.4, "end": 8, "in": 0.4, "params": {"side": "R", "flex": 25, "bend": 70}}],  # forearms folded in, hugging himself
                      "face": [{"t": 0, "expr": "scared"}, {"t": 1.6, "expr": "shocked"}, {"t": 3.0, "expr": "crying"}],
                      "gaze": [{"t": 0, "target": [62, 1.2, 6]}, {"t": 3.6, "target": [59, 2.2, 5.5]}, {"t": 5.6, "target": "bholu"}, {"t": 6.4, "target": [59, 2.2, 5.5]}]}}
    shots = [
        shot(0, 2.7, [63.54, 2.45, 6.46], {"rel": "ARJUN.hips"}, fov=50, to=[62.74, 2.35, 6.06], handheld=0.8, ease="linear", faceKey={"intensity": 9, "color": "#c8d4ff"}, rim=12),  # shotcheck --suggest: run toward the lens, face readable
        shot(2.7, 3.3, [62.3, 0.95, 11.4], [60.85, 0.45, 8.9], fov=48, to=[62.15, 0.9, 11.2], handheld=0.7, grade={"exposure": 2.4}, faceKey={"intensity": 7, "color": "#c8d4ff"}, rim=6, intent="action"),  # river side: his face as he tumbles down toward the water
        shot(3.3, 8.0, [60.15, 1.38, 7.4], [61.27, 0.6, 9.27], fov=54, to=[60.45, 1.2, 7.9], handheld=0.5, dof={"enabled": True, "focus": [61.2, 0.75, 9.2], "range": 1.2, "bokeh": 2.5}, faceKey={"intensity": 7, "color": "#c8d4ff"}, rim=12),  # shotcheck --suggest: on his face as he huddles, looking up the bank
    ]
    return scene("S3", 8.0, w, g, chars, perf, shots, grade={"saturation": -0.12, "exposure": 2.0, "contrast": 0.16, "vignette": 0.38, "tint": [0.96, 0.98, 1.05]}, qa={"allow": [
        {"kind": "feet", "a": "ARJUN", "t": [1.6, 3.2], "why": "he slips and tumbles down the muddy bank"},
        {"kind": "prop", "a": "bholu", "b": "earthBank", "t": [2.2, 3.3], "why": "the dog scrambles down the slope; its level body dips into the incline"},
        {"kind": "penetration", "a": "ARJUN", "b": "earthBank", "t": [1.6, 3.1], "why": "his body slides on the mud of the bank as he tumbles"},
        {"kind": "penetration", "a": "ARJUN", "b": "banyanTree", "t": [2.8, 3.6], "why": "he scrambles back against the roots"},
        {"kind": "prop", "a": "earthBank", "b": "banyanTree", "why": "the tree grows out of the foot of the bank"},
        {"kind": "penetration", "a": "ARJUN", "b": "sandal", "t": [1.8, 2.4], "why": "his foot leaves the sandal behind as he slips"},
        {"kind": "penetration", "a": "ARJUN", "b": "banyanTree", "part": "elbowR", "t": [3.6, 3.9], "why": "one-frame 3 cm elbow brush on the trunk as he scrambles round to face the bank"}]})


def S4():
    w, g = bank_world([{"t": 2.2, "dur": 0.3, "gain": 2.0}, {"t": 7.6, "dur": 0.3, "gain": 1.7}])
    w["spots"] = [{"from": [59.5, 2.9, 6.0], "to": [61.1, 0.4, 9.2], "color": "#ffb45a", "intensity": 12, "angle": 0.45, "penumbra": 0.8, "shadow": True, "when": [3.0, 6.0]},
                  {"from": [60.2, 0.5, 9.9], "to": [61.1, 1.0, 9.2], "color": "#ffb060", "intensity": 8, "angle": 0.9, "penumbra": 1.0, "when": [6.0, 99]}]
    w["extras"] += [bolt(2.2, (40, 60, -50), 11),
                    {"prop": "slab", "args": [0.09, 0.025, 0.2, "#6a4428"], "at": [59.3, 1.16, 6.4], "rx": 32},
                    {"prop": "drape", "args": [{"w": 0.36, "d": 0.22, "len": 0.36, "color": "#3a3040", "border": "#8a5a3a"}], "name": "shawl", "hold": {"char": "MEERA", "bone": "chest", "offset": [0, 0.5, 0]}},
                    {"prop": "stormLantern", "name": "lantern", "args": [{"intensity": 9, "reach": 10}], "when": [-1, 6.0], "hold": {"char": "MEERA", "bone": "handR", "rot": [180, 0, 0]}},
                    {"prop": "stormLantern", "name": "lanternDown", "args": [{"intensity": 7, "reach": 8}], "when": [6.0, 99], "rest": True, "at": [60.2, 0, 9.45]},
                    {"prop": "bambooTorch", "name": "torch1", "args": [{"seed": 1}], "hold": {"char": "V1", "bone": "handR", "rot": [180, 0, 0]}},
                    {"prop": "bambooTorch", "name": "torch3", "args": [{"seed": 3}], "hold": {"char": "V3", "bone": "handL", "rot": [180, 0, 0]}},
                    {"prop": "ropeCoil", "name": "rope", "hold": {"char": "V5", "bone": "handL"}},
                    dog("bholu", [{"t": 0, "at": DOGAT, "facing": -165}, {"t": 5.98, "at": DOGAT, "facing": -165}, {"t": 6.0, "at": [61.95, 0, 9.25], "facing": -70}], opts=BHOLU_WET, stride=0.6)]
    bark = [{"t": 0, "rx": 0}] + [k for i in range(16) for k in ({"t": i * 0.34, "rx": -18}, {"t": i * 0.34 + 0.12, "rx": 6})] + [{"t": 5.6, "rx": 0}, {"t": 6.2, "rx": 20}, {"t": 10, "rx": 20}]
    tail = [{"t": 0, "rz": 0}] + [{"t": 6.0 + i * 0.15, "rz": 30 * (1 if i % 2 else -1)} for i in range(26)]
    w["anim"] = [{"name": "deck", "keys": [{"t": 0, "x": 8, "ease": "linear"}, {"t": 10, "x": 16, "ease": "linear"}]}, {"name": "dog_neck", "keys": bark}, {"name": "dog_tail", "keys": tail}]
    chars = [ARJUN_WET, MEERA, V[1], V[3], V[5]]
    up = {"clip": "reach_up", "start": -1, "end": 99, "params": {"flexR": 150, "flexL": 25, "bendR": 25, "bendL": 50, "look": -2}}
    perf = {
        "MEERA": {"path": [{"t": 0, "at": [49.5, TOP, 4.2], "facing": 92}, {"t": 2.9, "at": [56.4, TOP, 4.6], "facing": 92, "gait": "run", "ease": "linear"},
                           {"t": 3.0, "at": [59.2, TOP, 5.6], "facing": 30}, {"t": 6.0, "at": [59.2, TOP, 5.6], "facing": 30},
                           {"t": 6.02, "at": [60.95, 0, 9.75], "facing": 160}],
                  "still": True,
                  "actions": [dict(up, end=6.0, params={"flexR": 70, "flexL": 25, "bendR": 15, "bendL": 50, "abduct": 25, "look": 5}), {"clip": "kneel", "start": 6.0, "end": 10, "params": {"side": "R", "drop": 0.3, "lean": 8}},
                              {"clip": "hug_post", "start": 6.0, "end": 10, "params": {"side": "R", "flexNear": 52, "flexFar": 50, "bendNear": 70, "bendFar": 60, "abFar": -40}}],
                  "face": [{"t": 0, "expr": "scared"}, {"t": 3.6, "expr": "shocked"}, {"t": 6.0, "expr": "crying", "params": {"smile": 0.3}}],
                  "gaze": [{"t": 0, "target": [60, 1.0, 7.5]}, {"t": 3.0, "target": "ARJUN.head"}, {"t": 6.0, "target": "ARJUN.head"}]},
        "ARJUN": {"path": [{"t": 0, "at": KID, "facing": -150}, {"t": 6.0, "at": KID, "facing": -150}, {"t": 6.02, "at": [61.15, 0, 9.25], "facing": 8}],
                  "still": True,
                  "actions": [{"clip": "sit_down", "start": -1, "end": 6.0, "params": {"flex": 120, "knee": 125, "drop": 0.42}}, {"clip": "carry_front", "start": -1, "end": 3.2, "out": 0.3, "params": {"flex": 55, "bend": 75, "abduct": -18}},
                              {"clip": "reach_up", "start": 3.4, "end": 6.0, "in": 0.3, "params": {"flex": 70, "bend": 30, "look": -25}},
                              {"clip": "hug_post", "start": 6.0, "end": 10, "params": {"side": "L", "flexNear": 38, "flexFar": 60, "bendNear": 45, "bendFar": 55}}],
                  "face": [{"t": 0, "expr": "crying"}, {"t": 3.4, "expr": "surprised"}, {"t": 6.0, "expr": "crying", "params": {"smile": 0.4}}],
                  "gaze": [{"t": 0, "target": [56, 2.2, 4.5]}, {"t": 3.2, "target": "MEERA.head"}, {"t": 6.0, "target": "camera", "dur": 0.12}]},
        "V5": {"still": True, "path": [{"t": 0, "at": [48.3, TOP, 3.3], "facing": 92}, {"t": 2.9, "at": [55.0, TOP, 3.5], "facing": 92, "gait": "run", "ease": "linear"}, {"t": 6.0, "at": [56.4, TOP, 4.1], "facing": 60, "gait": "walk"},
                        {"t": 6.02, "at": [59.0, TOP, 5.2], "facing": 40}],
               "actions": [{"clip": "hold_object", "start": -1, "end": 99, "params": {"side": "L", "flex": 30, "bend": 50}}], "face": [{"t": 0, "expr": "determined"}], "gaze": [{"t": 0, "target": [60, 0.5, 8]}]},
        "V1": {"path": [{"t": 0, "at": [47.2, TOP, 4.9], "facing": 92}, {"t": 2.9, "at": [54.0, TOP, 5.1], "facing": 92, "gait": "run", "ease": "linear"}, {"t": 6.0, "at": [55.5, TOP, 5.2], "facing": 70, "gait": "walk"},
                        {"t": 6.02, "at": [61.3, TOP, 5.5], "facing": 10}],
               "actions": [dict(up, params={"flexR": 140, "flexL": 10, "bendR": 30, "bendL": 20, "look": -2})], "face": [{"t": 0, "expr": "determined"}], "gaze": [{"t": 0, "target": [60, 0.5, 8]}]},
        "V3": {"path": [{"t": 0, "at": [46.2, TOP, 3.9], "facing": 92}, {"t": 2.9, "at": [53.0, TOP, 4.0], "facing": 92, "gait": "run", "ease": "linear"}, {"t": 6.0, "at": [54.6, TOP, 4.2], "facing": 70, "gait": "walk"},
                        {"t": 6.02, "at": [62.6, TOP, 5.2], "facing": -20}],
               "actions": [dict(up, params={"flexL": 140, "flexR": 10, "bendL": 30, "bendR": 20, "look": -2})], "face": [{"t": 0, "expr": "determined"}], "gaze": [{"t": 0, "target": [60, 0.5, 8]}]},
    }
    shots = [
        shot(0, 3.0, [55.0, 2.2, 6.5], [50.0, 2.1, 4.3], fov=48, to=[58.6, 2.1, 6.3], look_to=[55.0, 2.0, 4.4], handheld=0.4, ease="linear", rim=12),
        shot(3.0, 6.0, [59.58, 2.58, 6.27], [61.31, 0.53, 9.35], fov=42, to=[59.66, 2.52, 6.45], look_to=[61.31, 0.53, 9.35], handheld=0.25, dof={"enabled": True, "focus": [61.3, 0.7, 9.3], "range": 1.8, "bokeh": 2}, grade={"exposure": 0.85, "saturation": -0.1, "contrast": 0.08}, rim=12),  # shotcheck --suggest: just past Meera, down her eye-line to Arjun
        shot(6.0, 10.0, [62.6, 1.6, 11.4], [61.15, 0.95, 9.3], fov=36, to=[62.5, 1.55, 11.2], dof={"enabled": True, "focus": [61.15, 1.0, 9.3], "range": 0.9, "bokeh": 4}, faceKey={"char": "ARJUN", "intensity": 8}, rim=12, intent="ots"),
    ]
    return scene("S4", 10.0, w, g, chars, perf, shots, grade={"saturation": -0.08, "exposure": 1.8, "contrast": 0.16, "vignette": 0.36, "tint": [1.0, 0.98, 1.03]}, qa={"tolerance": 0.04, "allow": [
        {"kind": "prop", "a": "lantern", "b": "MEERA", "t": [0, 6.0], "why": "the lantern hangs from her raised hand beside her shoulder"},
        {"kind": "prop", "a": "earthBank", "b": "banyanTree", "why": "the tree grows out of the foot of the bank"},
        {"kind": "penetration", "a": "MEERA", "b": "ARJUN", "t": [6.0, 10], "why": "mother and son embrace"},
        {"kind": "penetration", "a": "ARJUN", "b": "MEERA", "t": [6.0, 10], "why": "mother and son embrace"},
        {"kind": "prop", "a": "bholu", "b": "MEERA", "t": [6.0, 10], "why": "Bholu presses against their legs"},
        {"kind": "prop", "a": "bholu", "b": "ARJUN", "t": [6.0, 10], "why": "Bholu presses against their legs"},
        {"kind": "prop", "a": "shawl", "b": "ARJUN", "t": [6.0, 10], "why": "the embrace pulls him into her shawl"},
        {"kind": "prop", "a": "shawl", "b": "MEERA", "why": "a worn shawl lies on her shoulders under the head and against her arms"}]})


# ======================= S5: after the rain (10 s) =======================
def S5():
    w, g = world("sunny_street_yard", seed=11, cottages=COTTAGES, glow=False, chickens=4, wet=True, river={"flow": 0.6, "color": "#5a9ab0"},
                 laundry={"wind": [[0, 0.1]], "cloths": ["#d8402a", "#f4e4c4", "#2a6ab0", "#e8b82a", "#3a9a5a"]},
                 sky=["#1a62d0", "#4f9ae8", "#a8d4f4"], fog=["#cfe4f4", 90, 360], sunDir=[-0.45, 0.62, 0.55], sunIntensity=2.8,
                 hemi=["#cfe2f8", "#5a6a4a", 1.0], fills=[{"color": "#fff4e6", "intensity": 0.7, "dir": [0.3, 0.4, 1.0]}])
    w["extras"] = [
        {"prop": "rainbow", "args": [{"radius": 60, "width": 5, "opacity": 0.45}], "at": [-4, -30, -110]},
        {"prop": "drape", "args": [{"w": 0.46, "d": 0.24, "len": 0.32, "color": "#f2ecdc", "border": "#c84a2a", "thick": 0.04}], "name": "towel", "when": [0.75, 99],
         "hold": {"char": "ARJUN", "bone": "chest", "offset": [0, 0.48, 0]}},
        {"prop": "broom", "name": "broom", "hold": {"char": "V2", "bone": "handR", "rot": [-20, 0, 0]}},
        {"prop": "kulhad", "name": "tea7", "hold": {"char": "V7", "bone": "handR"}},
        {"prop": "kulhad", "name": "tea3", "hold": {"char": "V3", "bone": "handL"}},
        dog("bholu", [{"t": 0, "at": [13.25, 0, -0.75], "facing": -60}], stride=0.6),
    ] + [{"prop": "puddle", "args": [k, 1.1], "at": [x, 0.015, z]} for k, (x, z) in enumerate([(9.4, 0.4), (14.6, -0.3), (5.5, 0.6), (18.5, 0.2), (1.0, -0.5), (-4, 0.5), (24, -0.4)])]
    shake = [{"t": 0, "rz": 0}, {"t": 1.9, "rz": 0}] + [{"t": 2.0 + i * 0.07, "rz": 22 * (1 if i % 2 else -1)} for i in range(16)] + [{"t": 3.2, "rz": 0}]
    w["anim"] = [{"name": "dog_root", "keys": shake}, {"name": "dog_tail", "keys": [{"t": 0, "rz": 0}] + [{"t": 3.3 + i * 0.16, "rz": 28 * (1 if i % 2 else -1)} for i in range(40)]}]
    chars = [ARJUN, MEERA, V[2], V[3], V[7]]
    perf = {
        "ARJUN": {"path": [{"t": 0, "at": [12.15, 0, -0.95], "facing": 5}], "still": True,
                  "actions": [{"clip": "hands_clasped", "start": 0, "end": 3.1, "params": {"flex": 30}}, {"clip": "laugh", "start": 3.1, "end": 10, "in": 0.2}],
                  "face": [{"t": 0, "expr": "smile"}, {"t": 2.0, "expr": "surprised"}, {"t": 3.0, "expr": "laugh"}], "gaze": [{"t": 0, "target": "camera"}, {"t": 1.9, "target": "bholu"}]},
        "MEERA": {"path": [{"t": 0, "at": [11.9, 0.35, -1.85], "facing": 8}], "still": True,
                  "actions": [{"clip": "push_out", "start": 0.3, "end": 2.6, "in": 0.35, "out": 0.4, "params": {"flex": 62, "bend": 42}}, {"clip": "laugh", "start": 3.1, "end": 10, "in": 0.25}],
                  "face": [{"t": 0, "expr": "smile"}, {"t": 3.0, "expr": "laugh"}], "gaze": [{"t": 0, "target": "ARJUN.head"}, {"t": 2.0, "target": "bholu"}]},
        "V2": {"path": [{"t": 0, "at": [4.6, 0.35, -2.5], "facing": 30}, {"t": 10, "at": [5.4, 0.35, -2.4], "facing": 60, "gait": "slide"}], "still": True,
               "actions": [{"clip": "bend_over", "start": -1, "end": 99, "params": {"lean": 35}}, {"clip": "hold_object", "start": -1, "end": 99, "params": {"side": "R", "flex": 40, "bend": 30}}], "face": [{"t": 0, "expr": "smile"}]},
        "V7": {"path": [{"t": 0, "at": [18.9, 0.35, -2.45], "facing": -40}], "still": True, "actions": [{"clip": "hold_object", "start": -1, "end": 99, "params": {"side": "R", "flex": 60, "bend": 95}}],
               "face": [{"t": 0, "expr": "smile"}], "gaze": [{"t": 0, "target": "V3.head"}]},
        "V3": {"path": [{"t": 0, "at": [17.6, 0, -0.7], "facing": 50}], "still": True, "actions": [{"clip": "hold_object", "start": -1, "end": 99, "params": {"side": "L", "flex": 60, "bend": 95}}],
               "face": [{"t": 0, "expr": "laugh"}], "gaze": [{"t": 0, "target": "V7.head"}]},
    }
    shots = [
        shot(0, 4.5, [12.4, 1.35, 3.1], [12.4, 1.25, -1.3], fov=44, to=[12.4, 1.33, 2.8], dof={"enabled": True, "focus": [12.2, 1.0, -1.2], "range": 2.0, "bokeh": 2.5}),
        shot(4.5, 10.0, [12.4, 1.33, 2.8], [12.4, 1.25, -1.3], fov=44, to=[10.0, 14.0, 26.0], look_to=[8.0, 1.0, -12.0], fovTo=48, ease="inOutSine"),
    ]
    return scene("S5", 10.0, w, g, chars, perf, shots, grade={"saturation": 0.14, "exposure": 1.0, "contrast": 0.06}, qa={"allow": [
        {"kind": "penetration", "a": "MEERA", "b": "ARJUN", "t": [0, 3.2], "why": "she wraps the towel round his shoulders"},
        {"kind": "penetration", "a": "MEERA", "b": "cottage", "part": "head", "why": "the back of her sculpted bun brushes the door lintel behind her; hidden by her own head from the front camera"},
        {"kind": "prop", "a": "towel", "b": "MEERA", "t": [0, 3.2], "why": "her hands on the towel"},
        {"kind": "prop", "a": "towel", "b": "ARJUN", "why": "a worn towel lies on his shoulders under the head and against his arms"}]})


SCENES = {"S1": S1, "S2": S2, "S2i": S2i, "S3": S3, "S4": S4, "S5": S5}

if __name__ == "__main__":
    want = sys.argv[1:] or list(SCENES)
    (JOB / "scenes").mkdir(exist_ok=True)
    for k in want:
        sc = SCENES[k]()
        (JOB / "scenes" / f"{k}.json").write_text(json.dumps(sc, indent=1), encoding="utf8")
        print(k, "->", f"scenes/{k}.json", f"{sc['duration']}s", len(sc["camera"]["shots"]), "shots")
