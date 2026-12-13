"""BENCH_022 (private benchmark): build scene specs on REF_022's exact timeline.

Each scene covers a run of reference shots [t0, t1). Camera shots use the reference's cut times, so frame N of
our render lines up with frame N of the reference. Captions are REF_022's own words, one at a time (style C).
    python -P build_scenes.py [A B C ...]
"""
import json, sys
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[2]
META = json.loads((ROOT / "01_REFERENCE_LIBRARY/video_metadata/REF_022.json").read_text(encoding="utf-8"))
TR = json.loads((ROOT / "01_REFERENCE_LIBRARY/transcripts/REF_022.json").read_text(encoding="utf-8"))
CAST = json.loads((HERE / "cast.json").read_text(encoding="utf-8"))
ST, LN = META["shot_starts_s"], META["shot_lengths_s"]
FPS = 60

def shot_t(n):  # 1-based reference shot -> (start, end)
    return ST[n - 1], ST[n - 1] + LN[n - 1]

WORDS = [w for s in TR["segments"] for w in s["words"]]
# caption timing = when REF_022 actually shows each word on screen (measure_captions.py), not whisper's word start
_SCR = json.loads((HERE / "ref_caption_times.json").read_text(encoding="utf-8"))
assert len(_SCR) == len(WORDS), "ref_caption_times.json out of date: rerun measure_captions.py"
WORDS = [{**w, "s": c["s_screen"]} for w, c in zip(WORDS, _SCR)]

def captions(t0, t1):
    out = []
    for i, w in enumerate(WORDS):
        if not (t0 - 0.01 <= w["s"] < t1): continue
        nxt = WORDS[i + 1]["s"] if i + 1 < len(WORDS) else w["e"] + 0.3
        txt = w["w"].strip().strip(",.!?").lower()
        if txt: out.append({"start": round(w["s"] - t0, 3), "end": round(min(nxt, t1) - t0, 3), "text": txt, "style": "single_pop"})  # the reel swaps words with no gap
    return out

def screen_dir(cam, target, vfov, px, py, W=1080, H=1920):
    """World direction through screen pixel (px, py) for a camera at `cam` looking at `target` (for moon placement)."""
    import math
    f = [t - c for t, c in zip(target, cam)]; n = math.sqrt(sum(x * x for x in f)); f = [x / n for x in f]
    r = [f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0]; r = [-f[2], 0, f[0]]
    n = math.sqrt(sum(x * x for x in r)); r = [x / n for x in r]
    u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    k = (H / 2) / math.tan(math.radians(vfov) / 2)
    d = [f[a] * k + r[a] * (px - W / 2) + u[a] * (H / 2 - py) for a in range(3)]
    n = math.sqrt(sum(x * x for x in d)); return [round(x / n, 4) for x in d]

def moon_deg(diam_px, vfov, H=1920):
    import math
    return round(2 * math.degrees(math.atan((diam_px / 2) / ((H / 2) / math.tan(math.radians(vfov) / 2)))), 2)

def scene(name, shots, world, chars=(), performance=None, extra=None):
    """CAMS[name][k] is one camera dict for reference shot shots[k], or a list of (end_fraction, dict) segments
    that split that shot into several camera moves (same cut, e.g. hold then whip)."""
    t0, t1 = shot_t(shots[0])[0], shot_t(shots[-1])[1]
    cams = []
    for n, cam in zip(shots, CAMS[name]):
        a, b = shot_t(n)
        segs = cam if isinstance(cam, list) else [(1.0, cam)]
        prev = 0.0
        for frac, c in segs:
            sa, sb = a + (b - a) * prev, a + (b - a) * frac
            cams.append({"start": round(sa - t0, 4), "end": round(sb - t0, 4), "ref_shot": n, **c}); prev = frac
    spec = {"id": f"BENCH_022_{name}", "fps": FPS, "width": 1080, "height": 1920, "duration": round(t1 - t0, 3), "t0": round(t0, 3),
            "world": world, "grade": (extra or {}).get("grade", {}), "characters": [CAST[c] for c in chars],
            "performance": performance or {}, "camera": {"shots": cams}, "captions": captions(t0, t1), "overlays": []}
    for k in ("intro", "outro", "glints", "qa"):  # splice-time transitions, post glints (rae.transitions), physical-QA allowlist (render/qa.mjs)
        if (extra or {}).get(k): spec[k] = extra[k]
    if name in QA_ALLOW and "qa" not in spec: spec["qa"] = {"allow": QA_ALLOW[name]}
    return spec

# ---------------- scene A: shots 1-3 (lamp vs moon, lamp on + whip, push-in up the lane) ----------------
# lane template: road along -Z into the end house (front at z=-1.2); lamps in facing pairs at z = 9, 25, 41 ...
LANE = {"template": "lane", "lighting": "night", "seed": 22, "length": 130, "roadWidth": 4.4, "sidewalk": 1.5, "yard": 4.5, "firstHouse": 1.0,
        "lampInset": 0.95, "lampFirst": 12.3, "lampSpacing": 12.3, "lampsOn": 0.35, "houseGap": 3.5, "houseFacing": "street", "houseTurn": 28, "house": {"pitch": 0.8, "floorHeight": 2.9, "widthRange": [5.0, 5.6], "depth": 6.0},
        "endHouse": {"centerWidth": 3.0, "scale": 1.1}, "lampYaw": {"l2": 18}}
LX, LZ = -(2.2 + 0.95), 36.9          # lamp_l2: the hero lamp of shots 1-2
LANT = [LX, 4.05, LZ]
LOOK1 = [LX, 4.3, LZ]                  # aim above the lantern: REF_022 shot 1 has the lantern below frame centre                  # lantern centre
C1 = [LX + 1.25, 1.5, LZ + 3.6]   # from the road centre, looking up-left: the left row shows low-left behind the lamp (REF_022 shot 1)  #        # on the road, looking up-left past the lamp toward the left-hand houses (they show low-left)        # 4.2 m from the lantern, 40 deg below it: sky fills the frame, only near roofs show low-left
FOV1 = 34
MOONS1 = [{"dir": screen_dir(C1, LOOK1, FOV1, 555, 770), "size": moon_deg(630, FOV1), "glow": 0.5},
          {"dir": screen_dir(C1, LOOK1, FOV1, 700, 1680), "size": moon_deg(95, FOV1)}]
# shot 2 end, measured on REF_022 at 0.997 s with a 40 deg lens (the push keeps a long lens and mostly tilts down):
# lantern 3 m away, 32 deg up and 7 deg left of the street; the street vanishes bottom-right (camera yawed 4 deg left
# of -Z, pitched 19 deg up). The big moon sits right of the lantern, the small one below; they drift there (moonTo).
import math as _m
FOV2 = FOV1   # same lens as shot 1: REF_022 tilts down and creeps in, it does not zoom out
C2END = [LX + 0.36, 2.29, LZ + 3.46]
_yaw, _pit = _m.radians(3.3), _m.radians(16.3)
LOOK2END = [C2END[0] - 10 * _m.sin(_yaw) * _m.cos(_pit), C2END[1] + 10 * _m.sin(_pit), C2END[2] - 10 * _m.cos(_yaw) * _m.cos(_pit)]
_dv = [b - a for a, b in zip(C1, C2END)]; _dn = sum(x * x for x in _dv) ** 0.5
C2FIN = [C2END[0] + 0.15, C2END[1] - 0.15, C2END[2] - 0.6]   # keeps travelling past the lamp
LOOK2FIN = [C2END[0] - 0.6, C2END[1] + 4.2, C2END[2] - 25.0]                                                      # ...and tilts down the street (ref 1.06 s)
MOONS2 = [{"dir": screen_dir(C2END, LOOK2END, FOV2, 700, 480), "size": moon_deg(380, FOV2), "glow": 0.5},
          {"dir": screen_dir(C2END, LOOK2END, FOV2, 688, 1400), "size": moon_deg(90, FOV2)}]
HOLD = {"kind": "static", "from": C1, "lookAt": LOOK1, "fov": FOV1, "handheld": 0, "moon": MOONS1, "dof": {"enabled": False}}
# shot 3, measured from the reference: end-house distance 84 m at 1.5 s, 48 at 1.9, 37 at 2.3, 27 at 2.7 (decelerating dolly)
FOV3, C3END, LOOK3 = 78, [0.0, 1.6, 25.0 - 1.2], [0.0, 1.95, -1.2]
MOON3 = {"dir": screen_dir(C3END, LOOK3, FOV3, 691, 497), "size": moon_deg(94, FOV3)}
CAMS = {
    "A": [
        HOLD,
        # REF_022 shot 2: hold (lamp switches on), then an accelerating push into the lantern that tilts down onto the
        # street right at the cut. 0.905 of the shot = 0.997 s, the measured frame (lantern top-left, moon right of it).
        [(0.62, HOLD),
         (0.905, {"kind": "dolly", "from": C1, "to": C2END, "lookAt": LOOK1, "lookAtTo": LOOK2END,
                  "ease": "inQuad", "fov": FOV1, "fovTo": FOV2, "handheld": 0, "motionBlur": 8, "shutter": 0.5, "moon": MOONS1, "moonTo": MOONS2, "dof": {"enabled": False}}),
         (1.0, {"kind": "dolly", "from": C2END, "to": C2FIN, "lookAt": LOOK2END, "lookAtTo": LOOK2FIN,
                "ease": "linear", "fov": FOV2, "fovTo": 46, "handheld": 0, "motionBlur": 8, "shutter": 0.6, "moon": MOONS2, "dof": {"enabled": False}})],
        # whip settle at constant speed (86 m/s, matching the dolly's start speed), then the decelerating push
        [(0.24, {"kind": "dolly", "from": [-0.9, 2.6, 121 - 1.2], "to": [-0.4, 1.65, 84 - 1.2], "lookAt": [-2.5, 7.3, 100], "lookAtTo": LOOK3,
                 "roll": -10, "rollTo": 0, "ease": "linear", "fov": 70, "fovTo": FOV3, "handheld": 0, "motionBlur": 6, "shutter": 0.6, "moon": MOON3, "dof": {"enabled": False}}),
         (1.0, {"kind": "dolly", "from": [-0.4, 1.65, 84 - 1.2], "to": C3END, "lookAt": LOOK3, "ease": "outQuad",
                "fov": FOV3, "handheld": 0, "motionBlur": 3, "shutter": 0.5, "moon": MOON3, "dof": {"enabled": True, "focus": LOOK3, "bokeh": 1.6}})],
    ],
}

# ---------------- scene B: shots 4-9 (the porch) ----------------
# porch template: siding face = plane z 0, deck top y 0, street toward +Z. Door 0.98 m, hinge at x -0.49 (left from
# the porch), opens inward. Hardware: knob (0.34, 1.0), deadbolt (0.34, 1.25). Scene-local time = REF_022 - 2.867.
PORCH = {"template": "porch", "lighting": "night", "seed": 4, "stars": {"n": 11000, "gain": 3.0}, "sky": ["#060c26", "#122150", "#2c4a92"]}   # shot 6: ~10x the stars of our street sky, bluer low sky
KNOB, BOLT = [0.34, 0.917, 0.0], [0.34, 1.147, 0.0]   # door leaf 2.0 m: hardware scaled by 2.0/2.18
B_TRACKS = {
    # shot 4: closed on the knob close-up, swings in 3.30-3.75 s; shot 7: mom pulls it shut 7.75-8.15 s
    "door.open": [[0, 0], [0.43, 0], [0.9, 0.56, "outCubic"], [4.9, 0.56], [5.3, 0, "inOutSine"]],
    # shot 8: the deadbolt slot turns from horizontal to vertical (8.42-8.85 s) and reads as a keyhole
    "door.bolt": [[0, 0], [5.44, 0], [5.45, 90, "linear"], [5.55, 90], [5.98, 0, "inOutCubic"]],
    "door.keyhole": [[0, 0], [5.9, 0], [5.95, 1, "linear"]],
}
KZ = 0.95   # shots 5/7: measured kid 0.76x our first size vs the door -> he stands nearer the door
KY = 0.012   # kid soles ride 1.2 cm up where his toes reach the 2.5 cm doormat (z 0.21-0.83): on the mat and the deck both within QA tolerance
# shot 4 staging: the door leaf (hinge x -0.49, 56 deg open) sweeps everything within 0.98 m of the hinge, so kid and mom wait
# beyond its reach (deep right in the hall) and walk out parallel to the open leaf, mom ~0.7 m behind with her hands at his back
# shots 5/7: mom stands inside the hall (left arm behind the right jamb, as in REF_022; x picked so her head keeps its screen
# spot) and shuts the door sliding back-right, beyond the leaf's reach, her hand at its free edge
B_PERF = {
    # shot 4 (measured 3.7-4.88 s): pushed out by mom, he only reaches the mat (z ~0.5) by 4.6 s, then looks back up at her
    "KID": {"path": [{"t": 0, "at": [0.6, 0, -0.85], "facing": 0}, {"t": 0.6, "at": [0.6, 0, -0.85], "facing": 0},
                     {"t": 1.2, "at": [0.12, 0.015, -0.2], "gait": "walk", "ease": "inSine"}, {"t": 1.7, "at": [0.0, KY, 0.5], "gait": "walk", "ease": "outSine"}, {"t": 1.75, "at": [0.0, KY, 0.5], "facing": -25, "turn": 0.3},   # body turns off-axis as he looks back up at mom
                     {"t": 2.034, "at": [-0.05, 0, KZ], "facing": 0, "ease": "linear"},
                     {"t": 3.066, "at": [-0.05, 0, KZ], "facing": 0}, {"t": 3.0665, "at": [-0.05, 0, 2.6], "facing": 0, "ease": "linear"},   # shot 6 cheat: stars rig needs him clear of the lintel
                     {"t": 4.582, "at": [-0.05, 0, 2.6], "facing": 0}, {"t": 4.583, "at": [-0.05, KY, KZ], "facing": 0, "ease": "linear"},
                     {"t": 4.8, "at": [-0.05, KY, KZ], "facing": 0}, {"t": 4.83, "at": [-0.05, KY, KZ], "facing": 90, "turn": 0.17},   # measured: profile at 7.85 s, back at 8.0 s
                     {"t": 5.0, "at": [-0.05, KY, KZ], "facing": 180, "turn": 0.15}, {"t": 6.4, "at": [-0.05, KY, KZ], "facing": 180},
                     {"t": 6.42, "at": [-0.02, 0, 0.8], "facing": 0, "turn": 0.01, "ease": "linear"}],
            "gaze": [{"t": 1.75, "target": {"rel": "MOM.head"}, "dur": 0.3}, {"t": 2.034, "target": "camera", "dur": 0.02}, {"t": 3.0, "target": [0.3, 4.0, 12.0], "dur": 0.1}, {"t": 4.55, "target": "camera", "dur": 0.05}, {"t": 4.78, "target": "MOM.head", "dur": 0.12}],
            "face": [{"t": 0, "expr": "smile"}, {"t": 4.58, "expr": "shocked", "dur": 0.1}, {"t": 5.0, "expr": "neutral"}, {"t": 6.43, "expr": "grumpy", "dur": 0.05}],
            "baseExpression": "smile", "scale": 0.79},
    "MOM": {"path": [{"t": 0, "at": [0.93, 0, -1.413], "facing": 0}, {"t": 0.6, "at": [0.93, 0, -1.413], "facing": 0},
                     {"t": 1.2, "at": [0.66, 0, -0.82], "gait": "walk", "ease": "inSine"}, {"t": 1.7, "at": [0.35, 0, -0.45], "gait": "walk", "ease": "outSine"}, {"t": 2.025, "at": [0.35, 0, -0.45], "facing": 0},
                     {"t": 2.033, "at": [0.39, 0, -0.36], "facing": -10, "turn": 0.01, "ease": "linear"},
                     {"t": 4.85, "at": [0.39, 0, -0.36], "facing": -10}, {"t": 5.05, "at": [0.64, 0, -0.78], "facing": -60, "gait": "slide"}, {"t": 5.4, "at": [0.68, 0, -0.8], "facing": -60, "gait": "slide"}],
            "actions": [{"clip": "push_out", "start": 0.3, "end": 1.4, "params": {"flex": 40, "bend": 30}}, {"clip": "point_up", "start": 1.95, "end": 4.9, "params": {"side": "R"}},
                        {"clip": "close_door", "start": 4.85, "end": 5.35, "params": {"side": "R", "flex": 50}}],
            "baseExpression": "smile", "scale": 0.72},   # measured shot 5: her head top only ~60 px above his hair
}
B_GRADE = {"saturation": 0.12, "exposure": 0.3, "contrast": 0.06, "env": 2.2}   # the porch reads golden and contrasty, not pale
D_GRADE = B_GRADE   # env 1.6 tried (pass 12): darker walls cost the wide more than they gained
FOV_KNOB = 30
CAM_KNOB = [KNOB[0] + 0.02, KNOB[1] - 0.03, 2.0]
WIDE = [0.0, 1.0, 6.6]   # measured on a grid: ref door opening 265 px of 540 at the end of the pull-back
MOON6_C, MOON6_L = [-0.02, 1.35, 0.17], [-0.02, 2.35, 7.42]   # ~ the kid-head rig below (head ~1.25 m, kid at z 1.6)
CAMS["B"] = [
    # shot 4: knob close-up holds, then pulls back (decelerating) to the porch wide while the door swings in
    [(0.25, {"kind": "static", "from": CAM_KNOB, "lookAt": [KNOB[0] + 0.02, KNOB[1] - 0.03, 0], "fov": FOV_KNOB, "handheld": 0, "dof": {"enabled": False}}),
     (1.0, {"kind": "dolly", "from": CAM_KNOB, "to": WIDE, "lookAt": [KNOB[0] + 0.02, KNOB[1] - 0.03, 0], "lookAtTo": [0.0, 0.9, 0.0], "ease": "outCubic", "lookEase": "outQuad",
            "fov": FOV_KNOB, "fovTo": 32, "handheld": 0, "dof": {"enabled": False}})],
    # shot 5: medium on the kid, mom behind with her finger up
    {"kind": "static", "from": [0.03, 1.1, 3.43], "lookAt": [0.03, 0.98, 0.2], "fov": 40, "handheld": 0, "dof": {"enabled": True, "focus": {"rel": "KID.head"}, "bokeh": 1.2}},
    # shot 6: behind the kid's head looking up at the stars; slow drift right
    {"kind": "dolly", "from": {"rel": "KID.head", "offset": [0.0, 0.1, -1.25]}, "to": {"rel": "KID.head", "offset": [0.0, 0.1, -1.0]},
     "lookAt": {"rel": "KID.head", "offset": [0.0, 1.1, 6.0]}, "lookAtTo": {"rel": "KID.head", "offset": [0.0, 1.75, 6.0]}, "ease": "outCubic", "fov": 42, "handheld": 0, "hide": ["ground"],   # measured: slow push-in + ~5 deg tilt up, the porch roof edge enters at the top by 6.5 s
    
     "moon": {"dir": screen_dir(MOON6_C, MOON6_L, 42, 760, 220), "size": moon_deg(220, 42), "bright": 3.0, "glow": 0.6}, "dof": {"enabled": False}},
    # shot 7: same medium as 5 (shocked, turns to the door, door shuts)
    {"kind": "static", "from": [0.03, 1.1, 3.43], "lookAt": [0.03, 0.98, 0.2], "fov": 40, "handheld": 0, "dof": {"enabled": True, "focus": {"rel": "KID.head"}, "bokeh": 1.2}},
    # shot 8: deadbolt close-up
    {"kind": "static", "from": [BOLT[0] + 0.02, BOLT[1] - 0.17, 1.67], "lookAt": [BOLT[0] + 0.02, BOLT[1] - 0.17, 0], "fov": FOV_KNOB, "handheld": 0, "dof": {"enabled": False}},
    # shot 9: grumpy kid in front of the closed door
    {"kind": "static", "from": [0.0, 1.3, 3.6], "lookAt": [0.0, 0.95, 0.3], "fov": 40, "handheld": 0, "dof": {"enabled": False}},
]

# ---------------- scene C: shot 10 (pleading kid alone on the road, the whole street out in pyjamas) ----------------
# solved on REF_022 (f = 1319 px on 960): kid 435 px tall at 10.15 s -> 3.9 m away, eye 0.88 m, level; at 12.6 s 210 px
# with feet at y 815 -> 8.2 m back, camera 2.7 m up, pitched 3.9 deg down. Lamps alternate sides ~35 m apart; every door
# stands open and lit; the end house sits ~130 m off at the vanishing point.
KZC = 3 + 4.2 * 30 - 2.1   # 126.9: the kid stands in a gap of the centre dashes, one dash just in front (REF_022)
LANE_C = {**LANE, "length": 160, "roadWidth": 3.8, "lampsOn": -1, "lampYaw": {}, "lampFirst": KZC - 19.0 - 35 * 3, "lampSpacing": 35.0, "lampStagger": -18.0,
          "house": {**LANE["house"], "doorOpen": 0.85, "barge": False, "curtains": True}, "houseTurn": 6, "houseGap": 8.0, "yard": 1.8, "lampLight": 9.0, "lampReach": 16, "doorToRoad": 0.22,
          # moon behind the kid, ~42 deg up: his shadow runs ~1.3 m toward the camera, the road in front goes dark
          "sunDir": [0.05, 0.67, -0.74], "sunIntensity": 0.5, "sunShadow": True, "shadowCenter": [0.0, 0.0, KZC - 6],
          "fills": [{"color": "#ffcf9a", "intensity": 0.9, "dir": [0.15, 0.45, 1.0]}], "roadColor": "#80808e", "sky": ["#1e2a48", "#1c2440", "#2e3a5c"]}
C10A, C10B = [0.0, 0.80, KZC + 3.71], [0.0, 2.5, KZC + 7.63]
L10A, L10B = [0.0, 0.80, KZC - 20.0], [0.0, 2.5 - 27.63 * 0.0682, KZC - 20.0]
MOON10 = {"dir": screen_dir(C10A, L10A, 40, 700, 470), "size": moon_deg(90, 40), "glow": 1.6}
EXTRAS = {  # id: (x, z offset from the kid, facing) -- from REF_022 12.6 s feet positions
    "X1": (-2.2, -3.8, 35), "X2": (2.3, -3.8, -40), "X3": (-2.7, -21.5, 40), "X4": (-3.0, -43.0, 50),
    "X5": (3.0, -21.5, -40), "X6": (3.35, -56.0, -50), "X7": (-3.3, -70.0, 50)}
C_PERF = {"KID": {"path": [{"t": 0, "at": [0.0, 0, KZC], "facing": 0}], "actions": [{"clip": "hands_clasped", "start": -1, "end": 4}],
                  "gaze": [{"t": 0, "target": "camera", "dur": 0.01}], "baseExpression": "smile", "scale": 0.79}}
for cid, (x, dz, f) in EXTRAS.items():
    C_PERF[cid] = {"path": [{"t": 0, "at": [x, 0.18, KZC + dz], "facing": f}], "actions": [{"clip": "cross_arms", "start": -1, "end": 4}],
                   "baseExpression": "neutral", "scale": 0.92}
C_GRADE = {"env": 1.2, "vignette": 0.5}
CAMS["C"] = [{"kind": "dolly", "from": C10A, "to": C10B, "lookAt": L10A, "lookAtTo": L10B, "ease": "inOutSine", "fov": 40, "handheld": 0,
              "moon": MOON10, "dof": {"enabled": False}}]

# ---------------- scene D: shot 11 (a stroller rolls up to the door; cut at 15.15 s to the kid finding the note) ----------------
# REF_022 shot 11 holds an undetected cut at 15.15 s, so the shot runs as two camera segments.
# 11a measured at 12.95 s: blue leaf 594 px wide / 1186 px tall at fov 40 -> 4.4 m out, lens 0.64 m up, level;
# pushes to 3.68 m / 0.54 m by the cut (leaf 702 px). The stroller enters from the right in 3/4 view, turning to face
# us, and stops ~1 m in front of the door by 13.7 s.
D_CUT = (15.15 - 12.767) / 4.383
C11A, C11B = [0.03, 0.64, 4.4], [0.03, 0.54, 3.68]
SZ = 1.05   # stroller stop, metres in front of the door
D_T1, D_T2, D_T3 = 15.15 - 12.767, 15.5 - 12.767, 15.8 - 12.767   # cut, rise start, rise end (scene seconds)
KID_K, KID_KF = [-0.5, 0, 1.2], 50            # 11b: standing left of the stroller, bent over into the basket
BABY_K, BABY_KF = [-0.04, 0, SZ], -30           # after the cut the stroller is angled toward screen left
# 11c: kid/baby head ratio drops from 1.61 (11b) to 1.24 -> he stands up and steps back toward the door
# (fit on renders: head 125/270 px wide at (72, 135) on the 16.4 frame)
KID_S, KID_SF = [-0.52, -0.25, 0.6], 22
KID_C_SCALE = 1.12   # 11c cheat (hidden in the 15.52-15.64 rise): behind the hood his head must read 1.24x the baby's, sunk to keep it at ~1.2 m
KID_D_SCALE = 0.9   # shot 11: kid head 200 px vs baby 124 px at ~equal depth in 11b (0.79 elsewhere)
# 11b, solved from the door (z=0) vs baby head (z~1) parallax across the cut at 15.15: door +92/+16 px, baby +111/+55 px
# on 540x960 -> camera 0.14 m left, 0.29 m up, yawed 1.8 deg left and pitched 3.8 deg down, same distance
C11K, L11K = [-0.11, 0.83, 3.68], [-0.228, 0.583, 0.0]
# 11c, solved (solvecam.py) from baby head (w 0.305 m, bigHead 1.85) + door deadbolt on 540x960: 15.9 baby (432,610) 185 px, 17.08
# (430,640) ~200 px, deadbolt fixed at (385,145) -> near-static camera with a small push
C11M, L11M = [-0.433, 1.285, 3.0], [-0.236, 0.711, 0.062]
C11N, L11N = [-0.398, 1.341, 2.844], [-0.213, 0.719, -0.084]
D_PERF = {
    "BABY": {"hide": [{"name": "note", "start": D_T2}], "path": [{"t": 0.0, "at": [1.75, 0, SZ - 0.3], "facing": -88, "turn": 0.01}, {"t": 0.18, "at": [1.15, 0, SZ - 0.15], "facing": -85, "steer": True, "ease": "linear"},
                      {"t": 0.48, "at": [0.58, 0, SZ - 0.04], "facing": -72, "steer": True, "ease": "linear"}, {"t": 0.63, "at": [0.24, 0, SZ], "facing": -55, "steer": True, "ease": "linear"},
                      {"t": 0.78, "at": [0.08, 0, SZ], "facing": -36, "steer": True, "ease": "linear"}, {"t": 0.93, "at": [0.03, 0, SZ], "facing": -8, "steer": True, "ease": "outSine"},
                      {"t": 1.05, "at": [0.03, 0, SZ], "facing": 0, "steer": True, "ease": "outSine", "turn": 0.01},
                      {"t": D_T1 - 0.01, "at": [0.03, 0, SZ], "facing": 0, "steer": True}, {"t": D_T1, "at": BABY_K, "facing": BABY_KF, "steer": True, "ease": "linear", "turn": 0.01}],
             "actions": [{"clip": "baby_sit", "start": -1, "end": 6}], "baseExpression": "drowsy"},
    # shot 11b/c: hidden cut at 15.15 to the kid kneeling left of the stroller, hand in the basket; at 15.5 he rises
    # with the note in his right hand (screen left) and the camera reframes to a tight medium, then pushes slowly
    "KID": {"path": [{"t": 0, "at": [0.0, 0, -6.0], "facing": 55}, {"t": D_T1 - 0.02, "at": [0.0, 0, -6.0], "facing": 55},
                     {"t": D_T1 - 0.01, "at": KID_K, "facing": KID_KF, "turn": 0.01}, {"t": D_T2 + 0.02, "at": KID_K, "facing": KID_KF},
                     {"t": D_T2 + 0.14, "at": KID_S, "facing": KID_SF, "steer": True, "ease": "inOutSine", "gait": "slide"}],
            "actions": [{"clip": "bend_over", "start": D_T1 - 0.6, "end": D_T2 + 0.12, "out": 0.1, "params": {"lean": 26}},
                        {"clip": "reach_down", "start": D_T1 - 0.6, "end": D_T2 + 0.04, "out": 0.1, "params": {"side": "R", "pitch": 4, "head": 6, "flex": 40, "abduct": -14}},
                        {"clip": "read_note", "start": D_T2 + 0.02, "end": 6, "in": 0.14, "params": {"side": "R", "flex": 18, "abduct": -8, "twist": -34, "bend": 74}}],
            "holds": [{"prop": "note", "side": "R", "start": D_T2, "at": [0.0, -0.11, 0.08], "rot": [90, 0, -15]}],   # held by its bottom edge, standing up
            "baseExpression": "frown", "scale": [{"t": -1, "s": KID_D_SCALE, "dur": 0}, {"t": D_T2 + 0.02, "s": KID_C_SCALE, "dur": 0.12, "ease": "inOutSine"}]},
}
# the stroller prop's wheels reach 3.1 cm below its origin: ride the baby + stroller 3.1 cm up so the wheels sit on the deck (QA)
D_PERF["BABY"]["path"] = [{**k, "at": [k["at"][0], 0.031, k["at"][2]]} for k in D_PERF["BABY"]["path"]]
CAMS["D"] = [[(0.93 / 4.383, {"kind": "static", "from": C11A, "lookAt": [0.03, 0.64, 0.0], "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}}),
              (D_CUT, {"kind": "dolly", "from": C11A, "to": C11B, "lookAt": [0.03, 0.64, 0.0], "lookAtTo": [0.03, 0.54, 0.0], "ease": "linear", "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}}),
              ((15.54 - 12.767) / 4.383, {"kind": "static", "from": C11K, "lookAt": L11K, "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}}),
              ((15.84 - 12.767) / 4.383, {"kind": "dolly", "from": C11K, "to": C11M, "lookAt": L11K, "lookAtTo": L11M, "ease": "inOutSine", "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}}),
              (1.0, {"kind": "dolly", "from": C11M, "to": C11N, "lookAt": L11M, "lookAtTo": L11N, "ease": "linear", "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}})]]

# ---------------- scene E: shot 12 (Kevin brings a pillow and sleeps on the playground slide) ----------------
PLAY = {"template": "playground", "lighting": "night", "seed": 12, "stars": {"n": 9000, "gain": 2.5}, "sky": ["#141a33", "#1c2a4a", "#2c4268"],
        # REF_022 shot 12 slide fitted from 6 landmarks (fitslide.py): shallow 36 deg chute, short run-out, low lip
        "slide": {"angle": 37, "width": 0.78, "lipY": 0.16, "length": 4.2, "wallH": 0.22, "wallT": 0.09, "floorT": 0.06, "lipR": 0.06, "rough": 0.7, "run": 0.35, "bendStep": 0.2, "bendN": 7}, "slideAt": [0, 0, 0.2], "slideYaw": -26,
        "lamps": [[-0.75, 0, -6.0]], "lampScale": 0.85, "treeAt": [-4.6, 0, -19], "treeScale": 0.75, "lampLight": 9, "lampReach": 14, "grassColor": "#6f8a7a", "houseStart": -70, "streetX": -2.3, "pathOff": 1.2, "roadOff": 0.6, "roadW": 2.4, "houseOff": 1.9, "house": {"wall": "#7d8494", "siding": "#7d8494", "widthRange": [4.2, 5.0], "depth": 5, "floorHeight": 2.5}, "houseTurn": 50, "bed": [6, 8], "bedAt": [0.6, 0, -2.0],
        "spots": [{"from": [-2.0, 7.5, -4.5], "to": [0.6, 0.3, -0.8], "intensity": 2.6, "angle": 0.5, "penumbra": 0.7, "color": "#ffd6b0", "shadow": True},
                  {"from": [-2.2, 2.4, 3.4], "to": [0.0, 0.8, 0.3], "intensity": 1.4, "angle": 0.45, "penumbra": 0.9, "color": "#ffd2a8", "when": [-1, 1.05]}],   # off once he lies down: REF_022 the near lip falls dark   # warm front key: REF_022 Kevin's face and stripes read warm, not grey
        "fills": [{"color": "#9fb0e0", "intensity": 0.5, "dir": [0.3, 0.6, 1.0]}]}
C12, L12 = [0.371, 0.895, 3.955], [0.371, 0.859, -2.0]   # solved: camera low by the lip, level, looking straight up the bed
MOON12 = {"dir": screen_dir(C12, L12, 40, 760, 320), "size": moon_deg(120, 40), "glow": 1.2}
# REF_022 shot 12: static until Kevin sits, then a steady straight push-in (lantern tracking: 0.9x distance, no pan) to the cut
C12P, L12P = [C12[0], C12[1], round(C12[2] - 0.85, 3)], [L12[0], L12[1], round(L12[2] - 0.85, 3)]   # lip-depth measure (3.21 -> 2.45 m); the lamp alone says 1.04
CAMS["E"] = [[((18.1 - 17.15) / 2.2, {"kind": "static", "from": C12, "lookAt": L12, "fov": 40, "handheld": 0, "dodge": False, "moon": MOON12, "dof": {"enabled": False}}),
              (1.0, {"kind": "dolly", "from": C12, "to": C12P, "lookAt": L12, "lookAtTo": L12P, "ease": "linear", "fov": 40, "handheld": 0, "dodge": False, "moon": MOON12, "dof": {"enabled": False}})]]
T12 = lambda a: round(a - 17.15, 3)   # absolute ref time -> scene E time
# slide-local -> world for the shot-12 slide (lip at slideAt, yaw -26)
def SL(x, y, z, yaw=-26, at=(0, 0, 0.2)):
    import math; th = math.radians(yaw); return [round(x * math.cos(th) + z * math.sin(th) + at[0], 3), y, round(-x * math.sin(th) + z * math.cos(th) + at[2], 3)]
PLAY["extras"] = [{"prop": "pillow", "at": SL(0, 0.23, -0.22), "ry": -26, "rx": -3, "when": [T12(17.6), 99]},
                  {"prop": "pillow", "name": "carryPillow", "hold": {"char": "KEVIN", "bone": "handR", "offset": [0.308, -0.031, -0.013], "rot": [8.3, -177.8, -177.2], "twoHanded": True}, "when": [-1, T12(17.6)]}]   # carried upright between both fists (REF_022 12a), set down on the slide at 17.6
K_SIT, K_LIE = SL(0, 0, -0.18), SL(0, 0, -0.78)
E_PERF = {"KEVIN": {
    "path": [{"t": -1, "at": [-0.62, 0, 1.0], "facing": 75},     # REF_022: Kevin is already at the left edge at the cut, then steps in
             {"t": T12(17.3), "at": [-0.62, 0, 1.0], "facing": 75},
             {"t": T12(17.46), "at": [-0.3, 0, 0.85], "facing": 70, "ease": "outSine", "turn": 0.15},
             {"t": T12(17.7), "at": [-0.3, 0, 0.85], "facing": 70},
             {"t": T12(17.82), "at": [0.04, 0, 0.62], "facing": 0, "gait": "slide"},
             {"t": T12(17.94), "at": [0.04, 0, 0.62], "facing": 0},
             {"t": T12(18.06), "at": K_SIT, "facing": -12, "gait": "slide"},
             {"t": T12(18.14), "at": K_SIT, "facing": -12},
             {"t": T12(18.3), "at": K_LIE, "facing": -26, "gait": "slide"}],
    "scale": 1.2,
    "actions": [{"clip": "carry_front", "start": -1, "end": T12(17.62), "out": 0.04, "params": {"abduct": -10, "flex": 30}},
                {"clip": "bend_over", "start": T12(17.44), "end": T12(17.72), "in": 0.1, "out": 0.12, "params": {"lean": 34}},
                {"clip": "sit_down", "start": T12(17.91), "end": T12(18.22), "in": 0.1, "out": 0.12, "params": {"drop": 0.12, "back": 0.06, "flex": 80, "knee": 45}},
                {"clip": "lie_back", "start": T12(18.1), "end": 99, "in": 0.12, "params": {"recline": 60, "legFlex": 54, "knee": 16, "arms": 8, "armFlex": 2, "elbow": 10, "offset": [0, -0.18, 0], "head": 14}}],
    "face": [{"t": 0, "expr": "drowsy"}, {"t": T12(17.72), "expr": "yawn", "dur": 0.08}, {"t": T12(18.02), "expr": "drowsy"}, {"t": T12(18.22), "expr": "asleep", "dur": 0.1}],
}}
E_GRADE = {"saturation": -0.05, "exposure": 1.2, "contrast": 0.06}   # playground: open lamplit mulch, not the porch's 0.3 exposure

# ---------------- scene F: shots 13-17 (the dog goes into its doghouse; the padlock; the dog peeks out) ----------------
T13 = lambda a: round(a - 19.35, 3)   # absolute ref time -> scene F time
YARD = {"template": "backyard", "lighting": "night", "seed": 13, "stars": {"n": 9000, "gain": 2.5}, "sky": ["#02041a", "#070d2c", "#141e46"], "lawn": "#6e9448",
        "dhAt": [0, 0, 0], "dhYaw": -25, "houseAt": [-4.35, 0, -15], "houseYaw": 10, "houseScale": 0.62, "house": {"floorHeight": 3.3, "winH": 1.6, "barge": False, "doorShift": 0.32, "curtains": False, "sconce": {"intensity": 3, "reach": 5, "glow": 0.9}}, "bushColor": "#2f6b3a",
        "fenceColor": "#c8a070", "fenceBoards": 12, "lockScale": 1.6, "lockColor": "#c9ccd2", "doghouse": {"width": 0.85, "depth": 1.1, "height": 0.72, "doorW": 0.4, "pitch": 0.8, "doorH": 0.52, "doorX": 0.06, "doorColor": "#8c3b26", "color": "#b2361e", "roof": "#6a4a3c", "lintelOver": 0.07, "plate": [0.18, 0.12]}, "bowlAt": [-1.0, 0, 0.7], "stonesAt": [-4, 0, -3],
        "fences": [{"at": [5.5, 0, -5], "len": 13, "ry": -12}, {"at": [9, 0, 2], "len": 14, "ry": 90}], "bushes": [[-1.3, 0, -5.6], [2.6, 0, -4.9], [6.5, 0, -4.2]],
        "spots": [{"from": [-3.0, 3.0, 5.0], "to": [0.0, 0.6, 0.0], "intensity": 2.2, "angle": 0.35, "penumbra": 0.8, "color": "#ffd2a0", "shadow": True},
                  {"from": [0.5, 2.6, 11.0], "to": [-1.5, 0.5, -4.0], "intensity": 0.8, "angle": 0.5, "penumbra": 1.0, "color": "#ffe2c0"}],   # soft fill from behind camera: the ref yard reads warm and open
        # (shot-17 door key appended below, once DH exists)
        "extras": [{"prop": "dog", "name": "dog", "at": [-0.7, 0, 5.3], "path": [{"t": -1, "at": [-1.16, 0, 5.85], "facing": 168, "scale": 1}, {"t": 1.52, "at": [-0.85, 0, 4.1], "facing": 165}]},
                   {"prop": "bush", "args": [31, 1.7, "#2f6b3a"], "at": [2.2, 0.9, -7.0]}, {"prop": "bush", "args": [32, 1.3, "#2f6b3a"], "at": [-0.4, 0.8, -7.3]},   # tall bushes peeking over the fence
                   {"prop": "gableHouse", "args": [{"seed": 5, "night": True, "wall": "#e6d9bd", "roof": "#4b3a33", "floors": 2, "width": 6, "depth": 5, "floorHeight": 3.3, "winH": 1.6, "barge": False, "curtains": False, "chimney": True, "chimneyX": 0.2}],
                    "at": [-3.89, 0, -4.8], "ry": 38, "scale": 0.47, "when": [round(20.867 - 19.35, 3), round(22.217 - 19.35, 3)]},   # shot 14 only: the ref re-dresses the house square behind the doghouse
                   {"prop": "dogMuzzle", "args": [0.16, 0.13, 0.14], "name": "muzzle", "at": [-0.157, 0.0, 0.479], "ry": -25, "when": [round(22.55 - 19.35, 3), round(23.2 - 19.35, 3)]},   # shot 15: the snout under the lock
                   {"prop": "bush", "args": [21, 0.8, "#2a5a33"], "at": [-1.9, 0, 5.75], "when": [round(23.583 - 19.35, 3), round(24.2 - 19.35, 3)]}]}   # shot 16 only: the dark foreground bush bottom-left
C13, L13 = [-0.9, 0.6, 7.8], [-0.78, 0.3, 0.0]
import math as _m
def DH(x, y, z, yaw=-25):   # doghouse-local -> world (doghouse at the origin)
    th = _m.radians(yaw); return [round(x * _m.cos(th) + z * _m.sin(th), 3), y, round(-x * _m.sin(th) + z * _m.cos(th), 3)]
DOOR_F = 155   # facing straight into the doghouse door
DOG_S = 0.75   # shots 14-17 size cheat (hidden by the cut at 20.867): at 1.0 the dog (0.6 m back, 0.84 m head) cannot pass the 0.4 x 0.52 m door or fit the 0.72 m house
YARD["extras"][0]["path"] = [
    {"t": -1, "at": [-1.16, 0, 5.85], "facing": 168, "scale": 1}, {"t": T13(20.867), "at": [-0.85, 0, 4.1], "facing": 165},
    {"t": T13(20.867) + 0.001, "at": DH(0.08, 0, 1.45), "facing": DOOR_F, "scale": DOG_S}, {"t": T13(21.4), "at": DH(0.08, 0, 1.38), "facing": DOOR_F, "scale": DOG_S},   # waits clear of the outward door swing
    {"t": T13(21.6), "at": DH(0.08, 0, 0.85), "facing": DOOR_F, "scale": DOG_S}, {"t": T13(21.8), "at": DH(0.08, 0, 0.45), "facing": DOOR_F, "scale": DOG_S},
    {"t": T13(21.95), "at": DH(0.08, 0, 0.2), "facing": DOOR_F, "scale": DOG_S},
    {"t": T13(22.1), "at": DH(0.08, 0, 0.05), "facing": DOOR_F, "scale": DOG_S},   # REF_022: still half in the doorway at 21.9, gone by 22.1
    {"t": T13(24.2) - 0.001, "at": DH(0.08, 0, 0.05), "facing": DOOR_F, "scale": DOG_S},
    {"t": T13(24.2), "at": DH(0.14, -0.08, 0.1), "facing": -25, "scale": 0.75}, {"t": T13(24.95), "at": DH(0.14, -0.08, 0.1), "facing": -25, "scale": 0.75},
    {"t": T13(25.1), "at": DH(0.14, -0.08, -0.25), "facing": -25, "scale": 0.75}, {"t": 9, "at": DH(0.14, -0.08, -0.25), "facing": -25, "scale": 0.75}]   # ducks back in as the door shuts (-0.25: the rump stays off the back wall)
YARD["anim"] = [
    {"name": "dh_door", "keys": [{"t": -1, "ry": 0}, {"t": T13(21.25), "ry": 0}, {"t": T13(21.5), "ry": -95}, {"t": T13(21.95), "ry": -90}, {"t": T13(22.15), "ry": 0},
                                 {"t": T13(22.5), "ry": 0}, {"t": T13(22.7), "ry": -9}, {"t": T13(23.05), "ry": -6}, {"t": T13(23.3), "ry": 0},
                                 {"t": T13(24.2) - 0.001, "ry": 0}, {"t": T13(24.2), "ry": -45}, {"t": T13(24.6), "ry": -65}, {"t": T13(24.95), "ry": -62}, {"t": T13(25.12), "ry": 0}]},
    {"name": "dh_lock", "keys": [{"t": -1, "rx": 14}, {"t": T13(22.5), "rx": 14}, {"t": T13(22.72), "rx": -38}, {"t": T13(23.0), "rx": -30}, {"t": T13(23.25), "rx": 20}, {"t": T13(23.45), "rx": 14},   # rests leaning: hangs off the staple, bottom against the door
                                 {"t": T13(24.2) - 0.001, "rx": 14, "s": 1}, {"t": T13(24.2), "rx": 14, "rz": 0, "s": 1}, {"t": T13(24.5), "rx": 14, "rz": 12, "s": 1}, {"t": T13(24.9), "rx": 14, "rz": 8, "s": 1}]},
    {"name": "muzzle", "keys": [{"t": -1, "x": 0, "z": 0}, {"t": T13(22.55), "x": 0, "z": 0}, {"t": T13(22.7), "x": -0.07, "z": 0.15}, {"t": T13(23.0), "x": -0.07, "z": 0.15}, {"t": T13(23.15), "x": 0, "z": 0}]},
    {"name": "dog_neck", "keys": [{"t": -1, "rx": 0}, {"t": T13(21.3), "rx": 0}, {"t": T13(21.6), "rx": 70}, {"t": T13(22.15), "rx": 70}, {"t": T13(22.2), "rx": 0}]},   # head bowed under the lintel
    {"name": "dog_tail", "keys": [{"t": -1, "rx": 0}, {"t": T13(21.3), "rx": 0}, {"t": T13(21.6), "rx": -60}, {"t": T13(22.15), "rx": -60}, {"t": T13(22.2), "rx": 0}]}]   # tail laid back flat under the lintel

YARD["spots"].append({"from": DH(-0.9, 1.7, 2.6), "to": DH(0.12, 0.4, 0.5), "intensity": 0.6, "angle": 0.3, "penumbra": 0.8, "color": "#ffd6ae", "when": [T13(24.2), 99]})   # shot 17: light falls into the doorway so the peeking dog reads
def _cam(frm, look, **k): return {"kind": "static", "from": frm, "lookAt": look, "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}, **k}
C14, L14 = DH(3.24, 1.15, 2.27), DH(-0.5, 0.45, 0.6)
C15, L15 = DH(0.023, 0.25, 1.78), DH(0.023, 0.24, 0.55)
C16, L16 = [-1.5, 1.0, 7.6], [-0.9, 0.77, 0.0]
C17, L17 = DH(0.06, 0.37, 2.33), DH(0.06, 0.36, 0.55)
MOON13 = {"dir": screen_dir(C13, L13, 40, 880, 280), "size": moon_deg(80, 40), "glow": 0.4}
F_GRADE = {"saturation": -0.05, "exposure": 1.0, "vignette": 0.5, "contrast": 0.06}
MOON16 = {"dir": screen_dir(C16, L16, 40, 874, 288), "size": moon_deg(80, 40), "glow": 0.4}
CLOSE_GRADE = {"exposure": 0.8, "saturation": -0.03}   # door close-ups: deeper, richer red than the wide yard
CAMS["F"] = [_cam(C13, L13, moon=MOON13), _cam(C14, L14), _cam(C15, L15), _cam(C16, L16, moon=MOON16), _cam(C17, L17, grade=CLOSE_GRADE)]
F_PERF = {}

# ---------------- scene G: shot 18 (the kid stands in the lane among pyjama kids; the camera pulls straight back) ----------------
# solved on REF_022 (f = 1319 px on 960, kid 1.29 m at scale 0.79): kid 285 px tall at 25.3 s -> 5.97 m, 158 px at 28.3 s
# -> 10.8 m; the crowd recedes by the same 4.8 m, so the kid stands still and the camera dollies back. The road's
# vanishing point sits on the frame centre line (level camera); feet heights give a lens rising 1.63 -> 1.84 m.
C18A, C18B = [0.0, 1.63, KZC + 5.97], [0.0, 1.84, KZC + 10.8]
L18A, L18B = [0.0, 1.63, KZC - 40.0], [0.0, 1.84, KZC - 40.0]
MOON18 = {"dir": screen_dir(C18A, L18A, 40, 660, 528), "size": moon_deg(88, 40), "glow": 1.0}
CROWD18 = {"P1": (-2.22, 12.2), "P2": (-1.59, 14.2), "P3": (-0.97, 17.0), "P4": (1.06, 17.9), "P5": (1.57, 13.6), "P6": (2.18, 11.7)}   # x, metres from the 25.3 s lens
G_PERF = {"KID": {"path": [{"t": 0, "at": [0.0, 0, KZC], "facing": 0}], "gaze": [{"t": 0, "target": "camera", "dur": 0.01}], "baseExpression": "smile", "scale": 0.79, "still": True}}
for cid, (x, d) in CROWD18.items():
    G_PERF[cid] = {"path": [{"t": 0, "at": [x, 0.18 if abs(x) > 1.9 else 0.0, round(C18A[2] - d, 2)], "facing": round(-x * 2)}],
                   "baseExpression": "yawn" if cid == "P1" else "neutral", "scale": 0.79, "still": True}
CAMS["G"] = [{"kind": "dolly", "from": C18A, "to": C18B, "lookAt": L18A, "lookAtTo": L18B, "ease": "linear", "fov": 40, "handheld": 0, "moon": MOON18, "dof": {"enabled": False}}]

def scene_span(name, ta, tb, world, cam, chars=(), performance=None, extra=None, ref_shot=None):
    """A scene covering an arbitrary span of the reference (one side of a hidden cut inside a shot)."""
    spec = {"id": f"BENCH_022_{name}", "fps": FPS, "width": 1080, "height": 1920, "duration": round(tb - ta, 3), "t0": round(ta, 3),
            "world": world, "grade": (extra or {}).get("grade", {}), "characters": [CAST[c] for c in chars],
            "performance": performance or {}, "camera": {"shots": [{"start": 0.0, "end": round(tb - ta, 4), "ref_shot": ref_shot, **cam}]},
            "captions": captions(ta, tb), "overlays": []}
    return spec

# ---------------- scene H: shot 19a (28.333-30.0; hidden cut at 30.0): one house front at night, dust puffs roll in at 29.27 ----------------
# measured on REF_022 28.36 s (540x960): facade 340 px wide centred, base at y 640, peak y 140, level camera ->
# f/d = 56.7 px/m for a 6 m front: fov 40 at 23.3 m, lens 2.82 m up. Door centred under a porch lamp; three windows
# upstairs over two; trees either side; sidewalk band at y 670-720 then the road.
H_T0, H_T1 = 28.333, 30.0
TH = lambda a: round(a - H_T0, 3)
HOUSEF = {"template": "backyard", "lighting": "night", "seed": 19, "stars": {"n": 9000, "gain": 2.5}, "sky": ["#16223f", "#24365e", "#3a5280"], "lawn": "#5d7f55",
          "houseAt": [0, 0, -3.5], "houseYaw": 0, "doghouse": False, "fences": [], "bushes": [], "stones": 0,
          "house": {"width": 6, "depth": 7, "floors": 2, "floorHeight": 2.9, "pitch": 0.68, "wall": "#ece3cf", "winGlow": 0.3, "winColor": "#ffb27a", "roof": "#3d4560", "doorColor": "#2f56a8", "barge": False, "whiteBelt": True,
                    "curtains": True, "windows": [2, 3], "chimney": True, "chimneyX": 0.22, "sconce": {"dx": 0, "y": 2.45, "intensity": 3, "reach": 5, "glow": 0.9}},
          "fills": [{"color": "#b8c4e8", "intensity": 0.3, "dir": [0.3, 0.5, 1.0]}], "spots": [{"from": [7.0, 5.0, 17.0], "to": [2.0, 0.0, 12.0], "intensity": 1.6, "angle": 0.6, "penumbra": 1.0, "color": "#ffb98a"}],
          "street": {"z": 3.2, "walkW": 3.4, "roadW": 14, "roadColor": "#d4c8d8", "walkColor": "#cdb8b0"},
          "extras": [{"prop": "voxelTree", "args": [191, 0.95], "at": [-4.4, 0, -1.2]}, {"prop": "voxelTree", "args": [192, 0.95], "at": [4.4, 0, -1.2]},
                     {"prop": "boxHedge", "args": [1.1, 0.5, 0.6, 31], "at": [-1.7, 0, 0.5]}, {"prop": "boxHedge", "args": [1.1, 0.5, 0.6, 32], "at": [1.7, 0, 0.5]},
                     {"prop": "boxHedge", "args": [0.8, 0.45, 0.6, 33], "at": [-3.4, 0, 0.6]}, {"prop": "boxHedge", "args": [0.8, 0.45, 0.6, 34], "at": [3.4, 0, 0.6]}]}
PUFFS19 = [("pf1", [-2.7, 5.6, 0.2], 0.9), ("pf2", [-1.4, 6.6, 0.2], 0.8), ("pf5", [1.5, 6.5, 0.2], 0.8), ("pf6", [2.8, 5.6, 0.2], 0.9),   # along the roof slopes
           ("pf3", [-3.3, -0.2, 1.0], 0.8), ("pf4", [3.3, -0.2, 1.0], 0.8), ("pf7", [-2.0, -0.2, 1.2], 0.6), ("pf8", [2.0, -0.2, 1.2], 0.6)]   # dust skirt at the base
HOUSEF["anim"] = []
for i, (nm, at, sc) in enumerate(PUFFS19):
    HOUSEF["extras"].append({"prop": "dustPuff", "name": nm, "args": [40 + i, sc, "#8c817d", 0.42], "at": at})
    HOUSEF["anim"].append({"name": nm, "keys": [{"t": -1, "s": 0.01}, {"t": TH(29.12), "s": 0.01}, {"t": TH(29.55), "s": 1.0, "ease": "outQuad"}, {"t": TH(30.0), "s": 1.2, "y": 0.3, "ease": "linear"}]})
C19A, L19A = [0.0, 2.82, 23.3], [0.0, 2.82, 0.0]
MOON19A = {"dir": screen_dir(C19A, L19A, 40, 900, 312), "size": moon_deg(104, 40), "glow": 0.8}
H_GRADE = {"saturation": -0.05, "exposure": 1.0, "vignette": 0.45}

# ---------------- scene I: shot 19b (30.0-31.366): the empty lane from above, dust billowing over the roofs ----------------
# measured on REF_022 30.3 s: road vanishing point (280, 350) -> pitched 5.6 deg down; the nearest facing lamp pair
# 210 px tall (4.05 m lantern on the horizon line) -> 25 m away, lens ~4.1 m up. Lane = scene A's street, all lamps lit.
I_T0, I_T1 = 30.0, 31.366
TI = lambda a: round(a - I_T0, 3)
LANE_I = {**LANE_C, "lampStagger": 0.0, "lampSpacing": 30.0, "extras": [], "anim": []}   # shot 18's street; the ref pairs its lamps here
for i, (x, y, z, sc) in enumerate([(-7.5, 6.0, -12, 3.0), (-7.5, 5.5, -26, 2.8), (-7.5, 5.5, -42, 2.6), (7.5, 6.0, -14, 3.0), (7.5, 5.5, -28, 2.8), (7.5, 5.5, -44, 2.6), (-8.5, 7.0, -4, 3.4), (8.5, 7.0, -5, 3.4)]):
    nm = f"dz{i}"
    LANE_I["extras"].append({"prop": "dustPuff", "name": nm, "args": [60 + i, sc, "#857a7c", 0.4], "at": [x, y, round(KZC - 124.0 + 115.0 + z, 2)]})
    LANE_I["anim"].append({"name": nm, "keys": [{"t": -1, "s": 0.55}, {"t": TI(31.366), "s": 1.0, "y": 0.8, "ease": "linear"}]})
C19B = [0.3, 4.1, KZC - 124.0 + 90.0 + 25.0]
L19B = [0.3, 4.1 - 30 * 0.098, C19B[2] - 30.0]
MOON19B = {"dir": screen_dir(C19B, L19B, 40, 700, 300), "size": moon_deg(90, 40), "glow": 0.8}

# ---------------- scene J: shots 20-21 (31.367-33.216): the storm lane; the kid hugs a lamp post, the street huddles, lightning ----------------
# measured on REF_022 31.4 s (540x960, f 1319): all lantern tops sit on one line at y 373 -> the lens is at lantern-top
# height (4.35 m), pitched 4.8 deg down; road vanishing point x 297 -> yawed 1.2 deg left. Nearest left lamp 217 px
# tall -> 26.4 m; lamps 35 m apart, right row 17 m behind (scene C's street). The kid reads 1.7 m against the lamp:
# the ref draws its kids big here, so they play at scale 1.04. Lightning: full-frame flash 32.42-32.65 with a bolt
# top right of centre, a second bolt 32.8-33.0 without the flash.
J_T0 = 31.367
TJ = lambda a: round(a - J_T0, 3)
JH, JY0, JVX = 4.35, 373.0, 297.0
LZ_J = KZC - 19.0                     # the hugged lamp (left row)
CZ_J = LZ_J + 26.4
def JW(ix, iy):                       # ref pixel on the ground (540x960) -> world [x, z]
    d = JH * 1319 / (iy - JY0); return [round((ix - JVX) * d / 1319, 2), round(CZ_J - d, 2)]
C20 = [0.0, JH, CZ_J]
L20 = [round(-30 * 0.0205, 2), round(JH - 30 * 0.084, 2), CZ_J - 30]
STORM = {**LANE_C, "stars": False, "moon": False, "sky": ["#262c3a", "#384256", "#6d7488"], "fog": ["#626a7e", 60, 190], "roadColor": "#8a8ca0", "roadRoughness": 0.1, "hemi": ["#8a8e9c", "#4a4640", 0.9], "house": {**LANE_C["house"], "walls": ["#ecdcbc", "#e6b0a0", "#ead29c", "#f0e4cc", "#c8d0dc"], "roofs": ["#2c3550", "#363a4c"]}, "fenceColor": "#b9b6b4", "yard": 4.5, "walkColor": "#6c6674", "grassColor": "#3e5230",
         "sunDir": [0.1, 0.8, -0.5], "sunIntensity": 0.8, "sunShadow": False, "fills": [{"color": "#b8b8c4", "intensity": 1.1, "dir": [0.2, 0.6, 1.0]}],
                  "rain": {"count": 2500, "area": [26, 18, 25], "speed": 16, "length": 0.7, "wind": 0.18, "color": "#b8c2d8", "opacity": 0.1},
         "flashes": [{"t": TJ(32.334), "dur": 0.37, "rise": 0.25, "gain": 2.3}, {"t": TJ(32.7), "dur": 0.25, "rise": 0.3, "gain": 1.2}], "extras": [], "anim": []}
for i, (ix, iy, sc) in enumerate([(150, 770, 0.7), (390, 625, 0.6), (465, 830, 0.7), (215, 582, 0.7), (245, 512, 0.6), (375, 522, 0.6), (60, 710, 0.4), (515, 655, 0.4)]):
    x, z = JW(ix, iy); STORM["extras"].append({"prop": "puddle", "args": [70 + i, sc], "at": [x, 0.19 if abs(x) > 2.0 else 0.0, z]})
import random as _r
_g = _r.Random(20)
STORM["extras"].append({"prop": "cloudDeck", "args": [{"w": 64, "h": 34, "seed": 20, "dark": "#262c3a", "mid": "#384256", "light": "#687488", "topShade": 0.2}], "at": [-2.0, 22.5, CZ_J - 112]})
for i in range(0):   # storm deck: dark bellies low, lit grey-blue tops behind, thinning toward the bright horizon
    dz = _g.uniform(60, 120); y = 4.35 + dz * _g.uniform(0.05, 0.4); x = _g.uniform(-0.28, 0.28) * dz
    col = _g.choice(["#1a2134", "#222a40", "#283149"]) if i % 3 else _g.choice(["#3e4b66", "#4a5874", "#56637e"])
    STORM["extras"].append({"prop": "dustPuff", "args": [80 + i, round(_g.uniform(6, 12), 2), col, 0.85, False], "at": [round(x, 2), round(y, 2), round(CZ_J - dz - (8 if i % 3 == 0 else 0), 2)]})
STORM["extras"] += [{"prop": "glowDecal", "args": [5.0, 60, "#7a7e9c", 0.5, False], "at": [0.3, 0, CZ_J - 42]},   # wet sheen: the mid road mirrors the bright fog
                    {"prop": "glowDecal", "args": [10.0, 56, "#dfe6ff", 0.8], "at": [1.0, 0, CZ_J - 33]},   # the bolt's glare down the wet road (REF_022 32.4: road centre goes white)
                    {"prop": "lightningBolt", "args": [91, 7.5, 0.06, "#e8f0ff", 2.6, 0.75], "at": [3.1, 13.9, CZ_J - 50], "when": [TJ(32.334), TJ(32.66)]},   # in front of the cloud deck
                    {"prop": "lightningBolt", "args": [92, 8.3, 0.05], "at": [3.0, 14.7, CZ_J - 50], "when": [TJ(32.72), TJ(33.0)]},
                    # wind-bent voxel trees in the front yards hide the house bases (REF_022 31.4: left 0-110 px, right 440-530 px)
                    {"prop": "voxelTree", "args": [201, 0.95, "#5c6a2e"], "at": [-6.5, 0, CZ_J - 32], "rz": -12}, {"prop": "voxelTree", "args": [202, 1.0, "#4e5e2c"], "at": [-6.9, 0, CZ_J - 74], "rz": -10},
                    {"prop": "voxelTree", "args": [203, 0.95, "#4e6230"], "at": [7.8, 0, CZ_J - 54], "rz": -12}, {"prop": "voxelTree", "args": [204, 0.9, "#4a5a2c"], "at": [6.8, 0, CZ_J - 66], "rz": -10}]
J_PERF = {"KID": {"path": [{"t": 0, "at": [-2.5, 0.18, LZ_J + 0.05], "facing": -100}], "actions": [{"clip": "carry_front", "start": -1, "end": 3, "params": {"flex": 78, "bend": 35, "abduct": -14}}, {"clip": "sit_down", "start": -1, "end": 3, "params": {"drop": 0, "flex": -8, "knee": 0, "back": 0, "lean": 0, "arms": 0}}],
                  "baseExpression": "neutral", "scale": 1.04, "still": True}}
for cid, (ix, iy, f) in {"P1": (115, 520, 30), "P2": (135, 522, 20), "P3": (160, 500, 15), "P4": (178, 503, 10), "P5": (190, 500, -10), "P6": (207, 497, -25)}.items():
    x, z = JW(ix, iy); x = {"P4": -4.3, "P5": -3.25, "P6": -2.95}.get(cid, x)   # QA: P4/P5 stood in the yard fence (x -3.81..-3.72): P4 behind it, P5/P6 on the sidewalk
    J_PERF[cid] = {"path": [{"t": 0, "at": [x, 0.18 if abs(x) < 3.4 else 0.0, z], "facing": f}], "baseExpression": "neutral", "scale": 1.04, "still": True}   # sidewalk (0.18 high) ends at |x| 3.4, the yards are at grass level
J_GRADE = {"env": 1.4, "vignette": 0.4, "exposure": 1.5, "saturation": -0.14}
CAMS["J"] = [_cam(C20, L20), _cam(C20, L20)]

# ---------------- scene K: shot 22 (33.217-35.217): close on the kid hugging the post; Kevin blows past asleep with his pillow ----------------
# measured on REF_022 33.8 s: horizon y 550 (pitched up 3 deg), the lane's end house at x 390 (yawed 4.8 deg left);
# the post 0.23 m left of and 0.25 m in front of the kid, 3.0 m from the lens; the kid's head on the horizon -> lens at
# head height. Kevin crosses left to right ~4.1 m out, 0.8 m above the lens, at ~1.1 m/s, rolling away from us.
K_T0 = 33.217
TK = lambda a: round(a - K_T0, 3)
import math as _m
_ky = _m.radians(4.8)
KF, KR = [-_m.sin(_ky), 0.0, -_m.cos(_ky)], [_m.cos(_ky), 0.0, -_m.sin(_ky)]   # lens forward / right
LAMP_K = [-2.85, 0.18, LZ_J - 70.0]   # two lamps nearer the end house: REF_022 shows it ~40 m off, 180 px wide
C22 = [round(LAMP_K[0] + 0.30 * KR[0] + 3.0 * -KF[0], 3), 1.51, round(LAMP_K[2] + 0.30 * KR[2] + 3.0 * -KF[2], 3)]
L22 = [round(C22[0] + 30 * KF[0], 3), round(C22[1] + 30 * _m.tan(_m.radians(3)), 3), round(C22[2] + 30 * KF[2], 3)]
def KC(fwd, right, up):   # lens-relative -> world
    return [round(C22[0] + fwd * KF[0] + right * KR[0], 3), round(C22[1] + up, 3), round(C22[2] + fwd * KF[2] + right * KR[2], 3)]
STORM_K = {**STORM, "flashes": [], "spots": [], "fog": ["#626a7e", 12, 95], "extras": [{**e, "at": [e["at"][0], e["at"][1], round(e["at"][2] - 70.0, 2)]} for e in STORM["extras"] if (e["prop"] in ("cloudDeck", "puddle") or (e["prop"] == "voxelTree" and e["args"][0] not in (202, 203, 204))) or (e["prop"] == "glowDecal" and e["args"][-1] is False)]}   # the storm street, 70 m nearer the end
for e in STORM_K["extras"]:   # the close-up sees a paler, wind-torn sky (REF_022 33.3-35.2)
    if e["prop"] == "cloudDeck": e["args"] = [{**e["args"][0], "mid": "#4a566e", "light": "#7c8aa2", "dark": "#323a4e", "topShade": 0.1}]
STORM_K.update({"roadWidth": 5.2, "lampInset": 0.3})   # REF_022 33.8: the post stands right at the curb, the wet road fills the lower right
STORM_K["fills"] = [{"color": "#b8b8c4", "intensity": 0.55, "dir": [-0.5, 0.6, 0.6]}]
STORM_K["extras"].append({"prop": "glowDecal", "args": [5.0, 18, "#8a90ac", 0.55, False], "at": [0.6, 0, round(C22[2] - 9.0, 2)]})   # near wet road mirrors the sky
STORM_K["extras"].append({"prop": "pillow", "name": "carryPillow", "hold": {"char": "KEVIN", "bone": "handR", "offset": [0.308, -0.031, -0.013], "rot": [8.3, -177.8, -177.2], "twoHanded": True}})   # same two-fist carry as shot 12 (trees 202-204 shifted 70 m landed inside the end house / off frame: dropped)
_kid = KC(3.25, -0.07, 0); _kid[1] = 0.18
K_PERF = {"KID": {"path": [{"t": 0, "at": _kid, "facing": 5}], "actions": [{"clip": "hug_post", "start": -1, "end": 3, "params": {"side": "R", "flexNear": 70, "abNear": 25, "flexFar": 40, "abFar": -58, "bendFar": 70, "lean": 12}}],
                  "face": [{"t": 0, "expr": "frown", "params": {"lidUpper": 0.9}}, {"t": TK(33.5), "expr": "frown", "dur": 0.12}, {"t": TK(34.2), "expr": "frown", "params": {"gazeX": 0.6, "gazeY": 0.4}, "dur": 0.15}],
                  "scale": 1.04, "still": True},
          "KEVIN": {"path": [{"t": 0, "at": KC(4.1, -1.6, 0.15), "facing": 5}, {"t": TK(33.8), "at": KC(4.1, -0.7, 0.2), "facing": 5, "gait": "slide"},
                             {"t": TK(34.4), "at": KC(4.3, 0.3, 0.05), "facing": -40, "gait": "slide"}, {"t": TK(35.217), "at": KC(4.6, 1.6, 0.2), "facing": -80, "gait": "slide"}],
                    "scale": 1.2,
                    "actions": [{"clip": "carry_front", "start": -1, "end": 9, "params": {"abduct": -10, "flex": 30}}, {"clip": "fly_roll", "start": -1, "end": 9, "params": {"roll": -90, "lift": 0.0}}],
                    "face": [{"t": 0, "expr": "asleep"}]}}
K_GRADE = J_GRADE
CAMS["K"] = [_cam(C22, L22, dof={"enabled": True, "focus": KC(3.25, -0.07, 0.0), "fstop": 2.8, "bokeh": 2.5})]

# ---------------- scene L: shot 23 (35.217-36.334): low over the flooded road, the kid clings to a lamp in front of the house ----------------
# measured on REF_022 35.3 s: lamp 755 px tall (a 3.5 m lamp at the kid's scale) -> 6.1 m; the door (95 px) -> 12.5 m;
# lamp base y 780 and house base y 745 -> lens 0.61 m over the water, pitched up 8.7 deg. The house is shot 19's.
L_T0 = 35.217
TL = lambda a: round(a - L_T0, 3)
C23 = [-1.5, 0.61, 12.5]
L23 = [-1.5, round(0.61 + 30 * _m.tan(_m.radians(8.7)), 3), -17.5]
LAMP_L = [-1.95, 0.15, 6.4]   # QA: 3 cm left so the kid's hair and right thigh clear the post and its base; walkW 3.8 (REF_022 35.3: walk runs ~0.5 m past the base, the front foot hung over the water); fence raised onto the walk
HOUSE_STORM = {**HOUSEF, "stars": False, "moon": False, "sky": STORM["sky"], "fog": ["#626a7e", 25, 140], "rain": {**STORM["rain"], "opacity": 0.14}, "hemi": STORM["hemi"],
               "fills": [{"color": "#ffd9b0", "intensity": 0.3, "dir": [-0.3, 0.5, 1.0]}],
               "street": {**HOUSEF["street"], "walkColor": "#8c8a92", "walkW": 3.8},
               "spots": [{"from": [-1.9, 3.2, 6.6], "to": [-1.2, 1.5, 0.0], "intensity": 0.55, "angle": 0.9, "penumbra": 1.0, "color": "#ffcf9a"}],
               "extras": [e for e in HOUSEF["extras"] if e["prop"] != "dustPuff"] + [
                   {"prop": "streetLamp", "args": [True, 5, 10], "at": LAMP_L, "scale": 0.8},
                   {"prop": "voxelTree", "args": [231, 1.1, "#6e9a5c"], "at": [-4.4, 0, 2.8]},
                   {"prop": "picketFence", "args": [3.0], "at": [-4.4, 0.15, 3.75], "ry": 20},
                   {"prop": "waterMirror", "args": [40, 16, "#a4a8bc"], "at": [0, 0, 14.6]},
                   {"prop": "cloudDeck", "args": [{"w": 120, "h": 60, "seed": 23, "dark": "#343c50", "mid": "#465068", "light": "#6e7a92", "topShade": 0.15}], "at": [-14.0, 20.0, -70.0]}],
               "anim": []}
HOUSE_STORM["house"] = {**HOUSEF["house"], "sconce": False, "width": 5, "windows": [2, 2], "wall": "#c4ac8c", "winGlow": 0.45}   # REF_022 35.3: two windows a floor, peak on the frame top
L_GRADE = {**J_GRADE, "exposure": 1.05}
L_PERF = {"KID": {"path": [{"t": 0, "at": [-1.62, 0.15, 6.36], "facing": -35}],
                  "actions": [{"clip": "hug_post", "start": -1, "end": 3, "params": {"side": "R", "flexNear": 66, "abNear": 10, "bendNear": 62, "flexFar": 58, "abFar": -48, "bendFar": 62, "turn": 10, "lean": 20}}, {"clip": "sit_down", "start": -1, "end": 3, "params": {"drop": 0.2, "flexL": 80, "kneeL": 75, "abductL": 15, "flexR": -30, "kneeR": 83, "abductR": -18, "back": 0, "lean": 4, "arms": 0}}],
                  "face": [{"t": 0, "expr": "smile"}, {"t": TL(35.6), "expr": "neutral", "dur": 0.25}], "scale": 1.04, "still": True}}
CAMS["L"] = [_cam(C23, L23)]

# ---------------- scene M: shot 24 (36.333-37.783): Dad pops up in the window in a party hat and blows a party horn ----------------
# measured on REF_022 37.0 s: frame 425x530 px for a 1.2 x 1.5 m window -> 3.72 m, straight on, level; window centre 55 px
# above the frame centre; the floor belt 370 px below. Empty to 36.55, Dad up by 36.62, horn 36.86-37.4, waves, gone by 37.7.
M_T0 = 36.333
TM = lambda a: round(a - M_T0, 3)
WIN = {"template": "backyard", "lighting": "night", "seed": 24, "stars": False, "moon": False, "sky": STORM["sky"], "lawn": "#4a5a48",
       "houseAt": [0, 0, -40], "doghouse": False, "fences": [], "bushes": [], "stones": 0, "hemi": ["#d8c8b8", "#6a5a50", 0.8],
       "fills": [{"color": "#ffdcb4", "intensity": 1.0, "dir": [-0.3, 0.4, 1.0]}], "sunIntensity": 0.2, "sunShadow": False,
       "rain": {**STORM["rain"], "opacity": 0.06, "count": 1500},
       "spots": [{"from": [0.6, 2.3, 2.6], "to": [0.05, 1.55, -0.55], "intensity": 1.1, "angle": 0.22, "penumbra": 1.0, "color": "#ffe2c0"}],
       "extras": [{"prop": "bigWindow", "args": [{"wall": "#e2cdb6", "frameColor": "#d0c2c0", "curtain": "#e6a2a6", "glow": "#f8d8a0", "glowI": 1.15, "belt": {"y": -1.22, "h": 0.07, "color": "#cdb9b0"}, "ceil": 0.5}], "at": [0, 1.755, 0]}],   # ceil: the party hat's tip went 5 cm through the room ceiling (QA)
       "pointLights": [{"at": [0.0, 2.2, -1.2], "color": "#ffd8a0", "intensity": 3.0, "distance": 4}]}
M_PERF = {"DAD": {"path": [{"t": 0, "at": [0.05, -1.4, -1.9], "facing": 0}, {"t": TM(36.55), "at": [0.05, -1.4, -1.9], "facing": 0},
                           {"t": TM(36.62), "at": [0.05, 0.15, -1.9], "facing": 0, "gait": "slide", "ease": "outBack"},
                           {"t": TM(37.6), "at": [0.05, 0.15, -1.9], "facing": 0}, {"t": TM(37.7), "at": [0.05, -1.4, -1.9], "facing": 0, "gait": "slide"}],
                  "holds": [{"prop": "partyHat", "joint": "head", "start": -1, "end": 9, "at": [0.0, 0.55, 0.0], "rot": [0, 0, -6], "opts": {"height": 0.8, "radius": 0.22}},
                            {"prop": "partyHorn", "joint": "head", "start": TM(36.86), "end": TM(36.97), "at": [0.0, 0.1, 0.2], "rot": [12, 0, 0], "opts": {"length": 0.3, "radius": 0.07}},
                            {"prop": "partyHorn", "joint": "head", "start": TM(36.97), "end": TM(37.4), "at": [0.0, 0.1, 0.2], "rot": [15, 4, 0], "opts": {"length": 3.3, "radius": 0.1}}],   # was [18, 0, 0]: the 3.3 m horn ran THROUGH the vertical mullion and scraped the sill (QA); yaw 4 + pitch 15 clear both
                  "actions": [{"clip": "wave", "start": TM(37.25), "end": TM(37.62), "params": {"side": "R"}}],
                  "face": [{"t": 0, "expr": "joy"}, {"t": TM(36.85), "expr": "neutral", "params": {"lidUpper": 1, "round": 0.8, "open": 0.3}, "dur": 0.06},
                           {"t": TM(37.25), "expr": "joy", "dur": 0.08}], "scale": 0.75, "still": True}}
M_GRADE = {"exposure": 1.0, "saturation": -0.02, "vignette": 0.35}
CAMS["M"] = [_cam([0.0, 1.6, 3.72], [0.0, 1.6, 0.0])]

# ---------------- scene N: shots 25-29 (37.783-40.0): Valentine's camp-out, one locked-off lane view as a time-lapse ----------------
# measured on REF_022 37.85 s (1080x1920, f 2638): near left lamp 403 px base->top at y 1118, right lamp 248 px at y 960
# -> 27.3 m and 44.4 m; their bases solve the horizon at y 708 and the lens 4.24 m up, pitched 5.5 deg down, no yaw
# (vanishing x 541); lamps at +-2.9 m, road ~5 m. The end house sits ~135 m off. Kids sit on pads round a lantern
# and a tray of s'mores in front of an A-frame tent 25 m out. Hearts: garlands under every eave and over the ground
# floor, two heart balloons on each lamp. The sky runs night -> dawn (38.3) -> sun up over the left roofs (38.58),
# arcs to the right and sets (39.2) -> pink dusk -> night (39.65). Kids sit, recline (39.1), lie flat (39.3).
N_T0 = 37.783
TN = lambda a: round(a - N_T0, 3)
NH, NY0, NVX, NF = 4.24, 708.0, 541.0, 2638.0
CZ_N = 135.0
def NW(ix, iy):   # ref pixel on the ground (1080x1920) -> world [x, z]
    d = NH * NF / (iy - NY0); return [round((ix - NVX) * d / NF, 2), round(CZ_N - d, 2)]
C25 = [0.0, NH, CZ_N]
L25 = [0.0, round(NH - 30 * (960 - NY0) / NF, 3), CZ_N - 30]
SD = lambda px, py: screen_dir(C25, L25, 40, px, py)
VAL = {**LANE, "length": 160, "houseGap": 7.0, "houseTurn": 20, "roadWidth": 5.0, "lampInset": 0.38, "lampFirst": 27.7, "lampSpacing": 40.0, "lampStagger": -17.1, "lampsOn": -1, "lampYaw": {},
       "lampLight": 6.0, "lampReach": 14,
       "house": {**LANE["house"], "garland": {"size": 0.5, "spacing": 0.55, "sag": 0.7}, "curtains": True, "walls": ["#f4cc90", "#f0c098", "#f6d49c", "#eab098", "#e8d4a0"], "roofs": ["#1e2438", "#262c44"]},
       "lampBalloons": [{"color": "#d8263a", "size": 0.88, "lift": 1.45, "lean": -0.35}, {"color": "#f08aa8", "size": 0.83, "lift": 1.25, "lean": 0.35}],
       "sunDir": SD(690, 280), "sunIntensity": 0.4, "sunShadow": True, "shadowCenter": [0.0, 0.0, CZ_N - 21],
       "fills": [{"color": "#ffcf9a", "intensity": 0.6, "dir": [0.15, 0.45, 1.0]}], "roadColor": "#ffffff", "roadRoughness": 0.85, "roadClearcoat": 0.0,
       "moon": {"dir": SD(690, 280), "size": moon_deg(80, 40)}, "extras": []}
_tent = NW(541, 1165)
VAL["extras"] += [{"prop": "aTent", "args": [{"w": 2.5, "h": 2.0, "d": 2.2, "color": "#ecc274"}], "at": [0.0, 0.0, round(_tent[1] - 0.1, 2)]},
                  {"prop": "campLantern", "args": [{"scale": 1.6, "intensity": 3.0, "reach": 5, "glowI": 1.1}], "at": [0.0, 0.0, round(NW(541, 1225)[1] + 0.27, 3)]},
                  {"prop": "smoresPile", "args": [{"n": 4, "spacing": 0.24, "size": 0.2, "ember": 0.12, "intensity": 0.9, "cracker": "#9a4a28"}], "at": [0.0, 0.0, NW(545, 1270)[1]]}]
# physical QA: the lantern stands just in front of the two back mats' front corners (it sat on Kevin's mat corner), the s'mores
# diamond is 1.3 m wide (ref ~1.1 m; at 0.32 spacing its right tip lay 19 cm inside P5's mat)
# kids: (cast id, ground pixel of the seat, facing, pad colour, pad yaw)
CAMP = [("KID", (370, 1290), 20, "#2f4fb0", -15), ("CAMPT", (460, 1210), 10, "#5aa04a", 5), ("KEVIN", (620, 1210), -20, "#d8336a", -5), ("P5", (730, 1280), -30, "#c42848", 10)]
LIE_F = {"KID": 135, "CAMPT": 110, "KEVIN": -45, "P5": -70}   # lying: the head lands opposite the facing (REF_022 39.4 s)
# physical QA: knees-up sit with the thighs on the mat top and the soles on it (120/120 put the feet 6 cm into the mat);
# KID and CAMPT sit 5 cm off their pillow rolls (the right fist hung into them). Lying: backs on the mat top (offset -0.3 left
# them 12 cm up), KID and CAMPT recline onto their rolls (shoulders/head rest on the roll), legs flexed to stay level,
# KEVIN's head on his own pillow (REF_022 29b), P5's head lifted clear of the kerb.
N_MAT_DX = {"CAMPT": -0.05}
N_SIT_DX = {"KID": 0.05, "CAMPT": 0.05}
N_LIE = {"KID": {"recline": 73, "legFlex": 21, "head": 25}, "CAMPT": {"recline": 74, "legFlex": 20, "head": 10},
         "KEVIN": {"recline": 88, "legFlex": 20, "head": 45}, "P5": {"recline": 88, "legFlex": 20, "head": 30}}
N_LIE_T = TN(38.983)
N_PERF = {}
for cid, (ix, iy), f, pc, py in CAMP:
    x, z = NW(ix, iy)
    sx = round(x + N_SIT_DX.get(cid, 0.0), 3)
    VAL["extras"].append({"prop": "sleepMat", "args": [pc, {"w": 1.6, "l": 0.95, "pillowColor": pc}], "at": [round(x - 0.2 + N_MAT_DX.get(cid, 0.0), 3), 0.0, z], "ry": py + 90})
    N_PERF[cid] = {"path": [{"t": 0, "at": [sx, 0.08, z], "facing": f}, {"t": N_LIE_T - 0.01, "at": [sx, 0.08, z], "facing": f},
                            {"t": N_LIE_T, "at": [x + 0.1, 0.08, z], "facing": LIE_F[cid], "gait": "slide"}],
                   "actions": [{"clip": "sit_down", "start": -1, "end": N_LIE_T - 0.001, "params": {"drop": 0.425, "flex": 135, "knee": 135, "back": -0.05, "lean": -4, "arms": 8}, "in": 0.001, "out": 0.001},
                               {"clip": "lie_back", "start": N_LIE_T - 0.002, "end": 9, "params": {**N_LIE[cid], "knee": 0, "arms": 6, "offset": [0, -0.39, 0]}, "in": 0.001, "out": 0.001}],
                   "baseExpression": "smile", "scale": 1.15, "still": True}
_kx, _kz = NW(620, 1210)
VAL["extras"] += [{"prop": "pillow", "name": "kevinPillow", "hold": {"char": "KEVIN", "bone": "handR", "offset": [0.257, -0.009, -0.073], "rot": [-45.2, -166.1, -177.3], "twoHanded": True}, "when": [-1, N_LIE_T - 0.001]},
                  {"prop": "pillow", "name": "kevinHeadPillow", "at": [round(_kx + 0.1 - 0.88 * _m.sin(_m.radians(LIE_F["KEVIN"])), 3), 0.07, round(_kz - 0.88 * _m.cos(_m.radians(LIE_F["KEVIN"])), 3)], "ry": -45, "when": [N_LIE_T - 0.001, 99]}]
N_PERF["KEVIN"]["actions"].insert(0, {"clip": "carry_front", "start": -1, "end": N_LIE_T - 0.001, "params": {"flex": 45, "bend": 75, "abduct": -30}, "in": 0.001, "out": 0.001})
_N = lambda t, **k: {"t": TN(t), **k}
NIGHT_HEMI = ["#64749c", "#3d3848", 0.55]
N_TL = {"skyEl": [15, 8, 3], "disc": {"size": 0.9, "glow": 0.35, "color": "#fff6e0"}, "keys": [
    _N(37.7, sky=["#1f2949", "#2c3a5e", "#374a6d"], fog="#2c3a5e", hemi=NIGHT_HEMI, sun={"dir": SD(690, 280), "color": "#aab8e0", "intensity": 0.4}, stars=1, moon=1, disc=0, exposure=1.0, discDir=SD(308, 500)),
    _N(38.22, sky=["#1e2848", "#2c395d", "#3a486d"]),
    _N(38.3, sky=["#4e557e", "#8e748f", "#b78484"], fog="#8e748f", stars=0.5, hemi=["#8a80a0", "#4a4450", 0.75]),
    _N(38.38, sky=["#8884ab", "#c6adb5", "#debda0"], stars=0.1),
    _N(38.45, sky=["#689cce", "#c2c8d9", "#e2d4cd"], fog="#c2c8d9", stars=0, moon=0.6, hemi=["#9aa4c0", "#4a4450", 0.75]),
    _N(38.53, sky=["#5ba3d6", "#b6c9e2", "#d7d6d9"], sun={"dir": SD(690, 280), "intensity": 0.4}, disc=0, moon=0.5),
    _N(38.58, sky=["#67a9db", "#d6d8e5", "#d0d9e0"], sun={"dir": SD(308, 500), "color": "#ffe8cc", "intensity": 1.4}, disc=1, discDir=SD(308, 500), hemi=["#c4d4ee", "#9a8a84", 1.5], exposure=1.0, moon=0.35),
    _N(38.65, sun={"dir": SD(420, 400)}, discDir=SD(420, 400)),
    _N(38.75, sky=["#82b0dc", "#c8d4e4", "#c7d4df"], sun={"dir": SD(492, 328)}, discDir=SD(492, 328), moon=0),
    _N(38.85, sky=["#89b2db", "#bccce1", "#c7d4df"], sun={"dir": SD(700, 220)}, discDir=SD(700, 220)),
    _N(38.95, sky=["#6aacdc", "#a5c6e1", "#c4d3e1"], sun={"dir": SD(768, 180)}, discDir=SD(768, 180)),
    _N(39.05, sky=["#5f9fd1", "#b0bcd6", "#d6cdd3"], sun={"dir": SD(908, 232), "color": "#ffdcb8", "intensity": 1.0}, discDir=SD(908, 232)),
    _N(39.15, sky=["#8aa0c5", "#c1bacb", "#e4cbc6"], sun={"dir": SD(1000, 300), "color": "#ffc89a", "intensity": 0.7}, discDir=SD(1000, 300), disc=1, hemi=["#c8b8c8", "#6a5050", 0.85]),
    _N(39.2, sky=["#aa8da7", "#d7aca9", "#f3c6a3"], fog="#d7aca9", sun={"intensity": 0.25, "color": "#ffb080"}, disc=0.8, discDir=SD(1090, 300), discColor="#ffe0b0", hemi=["#e0a898", "#6a4a4a", 0.75]),
    _N(39.28, disc=0, discDir=SD(1160, 360)),
    _N(39.36, sky=["#ae6768", "#d78a67", "#efab5e"], fog="#d78a67", stars=0),
    _N(39.45, sky=["#a15e66", "#ca7d68", "#e79c5c"], stars=0.3, hemi=["#c88a88", "#4a3034", 0.4]),
    _N(39.52, sky=["#8e5066", "#ba6f67", "#dd8a62"], stars=0.5),
    _N(39.58, sky=["#593458", "#864e64", "#b36461"], fog="#864e64", stars=0.7, hemi=["#8a6a8a", "#3a2a34", 0.35]),
    _N(39.65, sky=["#151e3c", "#23294b", "#323c5e"], fog="#23294b", stars=1, hemi=["#56648c", "#2d2838", 0.35], sun={"dir": SD(690, 280), "color": "#aab8e0", "intensity": 0.3}, exposure=0.85),
]}
VAL["timelapse"] = N_TL
N_GRADE = {"env": 1.2, "vignette": 0.4, "exposure": 1.0}
CAMS["N"] = [_cam(C25, L25, moon={"dir": SD(690, 280), "size": moon_deg(80, 40), "glow": 0.8})] * 5

# ---------------- scene O: shot 30 (40.0-43.8): a maple leaf falls through a sunset sky; tilt down onto the autumn street,
# then truck right along the kids lined up behind their strollers ----------------
# measured on REF_022 41.8 s (1080x1920, f 2638): kids 490 px head-to-feet with feet at y 1450 -> 7.4 m off at scale 1;
# the end houses (8.5 m, 338 px) sit ~66 m off with their bases at y 818 -> lens 1.99 m up, true horizon y 738, pitched
# 4.8 deg down. Lamps at -2.7/-3.1 m, 24 and 42 m out (left) and 28 m (right). Big round crowns (~4.4 m) on both
# verges. Tilt: +26 deg at 40.0 easing to -4.8 by 41.7; truck right ~2.5 m by 43.0, settling. The leaf (0.4 m, 640 px
# wide) falls 1.65 m in front of the lens, in focus, until the rack to the kids at ~40.75.
O_T0 = 40.0
TO = lambda a: round(a - O_T0, 3)
OH, OZ, OF = 1.99, 65.0, 2638.0
OKZ = round(OZ - 7.37, 2)                       # kids' feet line
O_PITCH = [(40.0, 26.0), (40.25, 23.5), (40.5, 18.5), (40.65, 11.0), (40.8, 6.4), (40.95, 3.6), (41.1, 0.8), (41.25, -1.0), (41.4, -2.6), (41.6, -3.7), (41.8, -4.2), (43.8, -4.2)]
O_X = [(40.0, -1.45), (40.65, -0.92), (40.95, -0.61), (41.25, -0.5), (41.4, -0.36), (41.6, -0.11), (41.8, 0.0), (42.3, 0.5), (42.9, 1.01), (43.3, 1.07), (43.8, 1.08)]
def _lerpk(keys, t):
    for (ta, va), (tb, vb) in zip(keys, keys[1:]):
        if ta <= t <= tb: return va + (vb - va) * (t - ta) / (tb - ta)
    return keys[-1][1] if t > keys[-1][0] else keys[0][1]
def ocam(t):
    p = _m.radians(_lerpk(O_PITCH, t)); x = _lerpk(O_X, t)
    pos = [round(x, 3), OH, OZ]; look = [round(x, 3), round(OH + 30 * _m.sin(p), 3), round(OZ - 30 * _m.cos(p), 3)]
    return pos, look, p
def oray(t, px, py, D):   # world point D m along the ray through ref pixel (px, py) at time t
    pos, _, p = ocam(t); f = [0, _m.sin(p), -_m.cos(p)]; u = [0, _m.cos(p), _m.sin(p)]
    d = [f[i] * OF + (1 if i == 0 else 0) * (px - 540) + u[i] * (960 - py) for i in range(3)]; n = _m.sqrt(sum(v * v for v in d))
    return [round(pos[i] + D * d[i] / n, 3) for i in range(3)]
O_CUTS = [40.0, 40.25, 40.5, 40.65, 40.8, 40.95, 41.1, 41.25, 41.4, 41.6, 41.8, 42.3, 42.9, 43.3, 43.8]
LEAF_D = 1.65
_kidsF = [0.0, 1.5, OKZ]
def _seg(ta, tb):
    a, la, _ = ocam(ta); b, lb, _ = ocam(tb)
    foc = oray(ta, 540, 960, LEAF_D) if tb <= 40.65 else _kidsF
    return {"kind": "dolly", "from": a, "to": b, "lookAt": la, "lookAtTo": lb, "ease": "linear", "fov": 40, "handheld": 0, "dodge": False,
            "dof": {"enabled": True, "focus": foc, "fstop": 2.0, "bokeh": 3.0 if tb <= 40.65 else 1.2}}
CAMS["O"] = [[(round((tb - 40.0) / 3.8, 5), _seg(ta, tb)) for ta, tb in zip(O_CUTS, O_CUTS[1:])]]
# the leaf: screen track (1080 px) -> world keys 1.65 m out along each ray, turned to face the lens, swaying
LEAF_TRACK = [(40.0, 545, 690, -6), (40.05, 540, 740, -10), (40.25, 520, 900, 8), (40.45, 480, 1000, -8), (40.6, 420, 1160, 6), (40.75, 420, 1480, -6), (40.9, 380, 1760, 4), (41.05, 360, 2080, 0), (41.12, 360, 3400, 0)]
_lk = []
for t, px, py, rz in LEAF_TRACK:
    w = oray(t, px, py, LEAF_D)   # the track follows the blade centre = the prop origin
    _lk.append({"t": TO(t), "x": w[0], "y": w[1], "z": w[2], "rx": round(_lerpk(O_PITCH, t), 2), "rz": rz, "ease": "linear"})
AUT = {**LANE, "length": 56, "roadWidth": 5.0, "lampInset": 0.3, "lampFirst": 5.0, "lampSpacing": 18.0, "lampStagger": 13.5, "lampsOn": -1, "lampYaw": {},
       "lampLight": 3.0, "lampReach": 10, "lampLast": 45, "endHouse": False, "houseGap": 7.0, "houseTurn": 20, "yard": 4.5,
       "house": {**LANE["house"], "curtains": True, "walls": ["#e8d4a8", "#d8c8b0", "#c8ccd0", "#e0c098", "#d0b8a0"], "roofs": ["#4a5060", "#3e4454"], "winGlow": 0.5},
       "stars": False, "moon": False, "fog": ["#f0b090", 35, 150], "roadColor": "#f6e6e0", "roadRoughness": 0.85, "roadClearcoat": 0.0, "walkColor": "#ecd6cc",
       "sunDir": [-0.4, 0.35, -0.85], "sunIntensity": 1.0, "sunShadow": True, "shadowCenter": [0.0, 0.0, OKZ],
       "fills": [{"color": "#ffe2d0", "intensity": 1.6, "dir": [0.3, 0.5, 1.0]}],
       "timelapse": {"skyEl": [40, 18, 4], "keys": [{"t": -1, "sky": ["#d8bab6", "#eebc9c", "#fca05c"], "fog": "#f2b08c", "hemi": ["#ecd4d4", "#7a6064", 1.2],
                                                    "sun": {"dir": [-0.4, 0.35, -0.85], "color": "#ffd8b8", "intensity": 1.0}, "stars": 0, "moon": 0, "disc": 0, "exposure": 1.0},
                                                   {"t": TO(40.9)}, {"t": TO(41.4), "sky": ["#e2c2bc", "#f6c4a2", "#fca660"]}]},
       "extras": [{"prop": "gableHouse", "args": [{**LANE["house"], "seed": 71, "wall": "#b8c0cc", "roof": "#4a5060", "width": 5.0, "curtains": True}], "at": [-3.9, 0.0, -4.0]},
                  {"prop": "gableHouse", "args": [{**LANE["house"], "seed": 72, "wall": "#e8d4a8", "roof": "#4a5060", "width": 5.0, "curtains": True}], "at": [3.9, 0.0, -4.0]},
                  {"prop": "mapleLeaf", "name": "leaf", "args": [0.4, {"selfLit": 0.15}], "at": [0, 0, 0]},
                  {"prop": "slab", "args": [5.0, 0.15, 3.2, "#e8d2c8"], "at": [0.0, 0.0, OKZ - 0.2]},
                  {"prop": "slab", "args": [40, 0.02, 14, "#94807a", "asphalt"], "at": [0.0, 0.0, OKZ + 8.9]},
                  {"prop": "leafLitter", "args": [10, 1.0, 300, 31, {"size": 0.2, "colors": ["#f08a2a", "#e05a22", "#f6b040", "#e8702a", "#d84a26", "#f8c050"]}], "at": [0.6, 0.02, OKZ + 2.0]},
                  {"prop": "leafLitter", "args": [5, 30, 60, 32, {"size": 0.18}], "at": [0.0, 0.01, 30.0]},
                  {"prop": "leafLitter", "args": [1.4, 30, 25, 33, {"size": 0.16}], "at": [-3.3, 0.19, 30.0]},
                  {"prop": "leafLitter", "args": [1.4, 30, 25, 34, {"size": 0.16}], "at": [3.3, 0.19, 30.0]}],
       "anim": [{"name": "leaf", "keys": _lk}]}
for i, (x, z, col) in enumerate([(-4.65, 46, "#ea8038"), (-4.6, 33, "#de6a44"), (-4.6, 20, "#ea8a30"), (-4.75, 7, "#dc6448"),
                                 (4.6, 47, "#d44a30"), (4.6, 38.5, "#dc6448"), (4.5, 25, "#f0a236"), (4.5, 12, "#de6a44")]):
    AUT["extras"].append({"prop": "autumnTree", "args": [300 + i, 1.0, col], "at": [x, 0.0, z]})
O_LINE = [("P1", -1.34, "yawn"), ("P2", -0.80, "neutral"), ("P3", -0.20, "angry"), ("P4", 0.42, "sleepy"), ("P5", 0.95, "neutral"), ("P6", 1.49, "grumpy")]
O_PERF = {}
for i, (cid, x, ex) in enumerate(O_LINE):
    AUT["extras"].append({"prop": "stroller", "args": [{"scale": 0.56, "note": False, "hood": "#86868c"}], "at": [x, 0.15, round(OKZ + 0.5, 2)], "ry": 180})   # hood toward the lens: the ref shows grey domes
    O_PERF[cid] = {"path": [{"t": 0, "at": [x, 0.15, OKZ], "facing": 0}], "baseExpression": ex, "scale": 0.9, "still": True,
                   "actions": [{"clip": "carry_front", "start": -1, "end": 9, "params": {"flex": 22, "bend": 38, "abduct": -4}}]}
O_PERF["KID"] = {"path": [{"t": 0, "at": [2.02, 0.15, OKZ], "facing": -5}], "baseExpression": "frown", "scale": 0.9, "still": True}
O_GRADE = {"env": 1.0, "vignette": 0.35, "exposure": 1.0, "saturation": 0.05}

# ---------------- scene P: shots 31-32 (43.8-45.35): the gang at the night slide, then a push onto Kevin and his pillow ----------------
# shot 31 camera solved (solve31.py) from Kevin's seat on the run-out (270, 1440), the chute top (720, 650) and Kevin's head
# (5.8 m, 170 px block): the slide is seen nearly head-on from its lip, a little from the left, lens 0.72 m up.
P_T0 = 43.8
TP = lambda a: round(a - P_T0, 3)
def _slide_top(sl):
    import math
    a = math.radians(sl["angle"]); z, y = -sl["run"], sl["lipY"]
    for k in range(1, sl["bendN"] + 1):
        b = a * k / (sl["bendN"] + 1); z -= sl["bendStep"] * math.cos(b); y += sl["bendStep"] * math.sin(b)
    return z - sl["length"] * math.cos(a), y + sl["length"] * math.sin(a)
P_SLIDE = {**PLAY["slide"], "length": 2.9}
PZT, PYT = _slide_top(P_SLIDE)
P_SEAT = SL(0, 0, -0.18); K_F = -5; K_C = 2
C31, L31 = [-0.068, 1.222, 7.046], [0.632, 1.426, 1.09]
def bp31(px, py, D):   # world point D m along the shot-31 ray through ref pixel (px, py)
    d = screen_dir(C31, L31, 40, px, py); return [round(C31[i] + D * d[i], 3) for i in range(3)]
C31P = [round(C31[0] + 0.05, 3), C31[1], round(C31[2] - 0.35, 3)]; L31P = [round(L31[0] + 0.05, 3), L31[1], round(L31[2] - 0.35, 3)]
MOON31 = {"dir": screen_dir(C31, L31, 40, 510, 580), "size": moon_deg(125, 40), "glow": 1.2}
_ld = screen_dir(C31, L31, 40, 40, 960); _lh = (_ld[0] ** 2 + _ld[2] ** 2) ** 0.5
_lampG = [round(C31[0] + 12.5 * _ld[0] / _lh, 3), 0.0, round(C31[2] + 12.5 * _ld[2] / _lh, 3)]
_girl = bp31(600, 1075, 7.1); _gl = bp31(880, 990, 8.2)
PLAYP = {**PLAY, "slide": P_SLIDE, "lamps": [_lampG], "lampScale": 0.85,
         "spots": [{**PLAY["spots"][0]}, {k: v for k, v in PLAY["spots"][1].items() if k != "when"}],
         "fills": [{"color": "#9fb0e0", "intensity": 0.1, "dir": [0.3, 0.6, 1.0]}],
         "extras": [{"prop": "pillow", "name": "kpillow", "args": [{"w": 0.54, "h": 0.15, "d": 0.38, "color": "#ece8e6", "puffy": True}], "hold": {"char": "KEVIN", "bone": "handR", "offset": [0.324, -0.07, 0.22], "rot": [52, -177.7, -178.4], "twoHanded": True}}], "grassColor": "#34444c"}
# physical QA: Kevin's pillow is held between his fists, resting on his knees and leaning 15 deg onto his chest (the held prop
# scales with Kevin's 1.2, so 0.64 x 0.46 x 0.2 m net). The old free-standing one (y 0.23-0.78) sat 15 cm into his knees.
# shot 32: low close-up on Kevin (head 560 px wide at 44.6 -> 1.75 m), pushing to ~1.6 m, the focus slipping off at the cut
KH = [P_SEAT[0], 1.08, P_SEAT[2]]
_kf = (_m.sin(_m.radians(K_C)), _m.cos(_m.radians(K_C)))
C32 = [round(KH[0] + 2.32 * _kf[0], 3), 0.82, round(KH[2] + 2.32 * _kf[1], 3)]; C32P = [round(KH[0] + 2.15 * _kf[0], 3), 0.82, round(KH[2] + 2.15 * _kf[1], 3)]  # head 130/270 px wide at 44.6
L32 = [KH[0], 0.84, KH[2]]
CAMS["P"] = [{"kind": "dolly", "from": C31, "to": C31P, "lookAt": L31, "lookAtTo": L31P, "ease": "linear", "fov": 40, "handheld": 0, "dodge": False, "moon": MOON31,
              "dof": {"enabled": True, "focus": [0.4, 1.0, 0.3], "fstop": 2.8, "bokeh": 0.6}},
             [(0.82, {"kind": "dolly", "from": C32, "to": C32P, "lookAt": L32, "lookAtTo": L32, "ease": "linear", "fov": 40, "handheld": 0, "dodge": False, "moon": MOON31,
                      "dof": {"enabled": True, "focus": KH, "fstop": 2.0, "bokeh": 1.6}}),
              (1.0, {"kind": "dolly", "from": C32P, "to": [C32P[0], C32P[1], round(C32P[2] - 0.05, 3)], "lookAt": L32, "lookAtTo": L32, "ease": "linear", "fov": 40, "handheld": 0, "dodge": False,
                     "moon": MOON31, "dof": {"enabled": True, "focus": [round(KH[0] + 1.2 * _kf[0], 3), KH[1], round(KH[2] + 1.2 * _kf[1], 3)], "fstop": 1.2, "bokeh": 4.0}})]]
P_PERF = {
    "KEVIN": {"path": [{"t": 0, "at": P_SEAT, "facing": K_F}], "scale": 1.2, "still": True,
              "actions": [{"clip": "sit_down", "start": -1, "end": 99, "in": 0.001, "params": {"drop": 0.26, "flex": 90, "knee": 25, "arms": 0}},
                          {"clip": "carry_front", "start": -1, "end": 99, "in": 0.001, "params": {"flex": -2, "bend": 40, "abduct": -8}}],
              "face": [{"t": 0, "expr": "smug"}, {"t": TP(44.517), "expr": "smile"}]},
    "PUFFS": {"path": [{"t": 0, "at": [round(_girl[0] + 0.004, 3), 0.0, round(_girl[2] - 0.076, 3)], "facing": -26}, {"t": TP(44.5), "at": [round(_girl[0] + 0.004, 3), 0.0, round(_girl[2] - 0.076, 3)], "facing": -26}, {"t": TP(44.51), "at": [_girl[0] + 2.5, 0.0, _girl[2] - 3], "facing": -26}], "scale": 1.2, "still": True,
              "actions": [{"clip": "sit_down", "start": -1, "end": 99, "in": 0.001, "params": {"drop": 0.36, "flex": 105, "knee": 105}}],
              "face": [{"t": 0, "expr": "happy"}]},
    "GLASSES": {"path": [{"t": 0, "at": [_gl[0], 0.0, _gl[2]], "facing": -30}], "scale": 1.2, "still": True,
                "face": [{"t": 0, "expr": "smug"}]},
    "KID": {"path": [{"t": 0, "at": SL(0, PYT, PZT - 0.25), "facing": -26}], "scale": 1.22, "still": True,
            "actions": [{"clip": "sit_down", "start": -1, "end": 99, "in": 0.001, "params": {"drop": 0.3, "flex": 85, "knee": 42, "arms": -9}}],
            "face": [{"t": 0, "expr": "neutral"}]},
}
P_GRADE = dict(E_GRADE)
# ---------------- scene Q: shot 33 (45.35-48.633): Dad on a stool raids the cookie jar, Mom steadies it, both end up stuffed ----------------
# measured on REF_022 46.0 s: Dad's feet on the stool y 1215, head top 240 (1.95 m), the back floor line y 860, the
# ceiling line y 380 -> lens 2.0 m up, pitched 8.9 deg up, Dad 5.3 m off, the back wall 16.7 m off (a deep room).
Q_T0 = 45.35
TQ = lambda a: round(a - Q_T0, 3)
QBZ = -6.7
CQ = [0.0, 1.22, 4.71]; LQ = [0.0, round(1.22 - 4.71 * _m.tan(_m.radians(2.3)), 3), 0.0]   # the solve's +8.9 is a DOWN tilt (screen y = 960 - f tan(elev + p))
Q_STOOL = [0.21, 0.0, 0.17]; Q_SH = 0.62
Q_JAR_TOP = [0.62, 1.69, 1.195]
KITCH = {"template": "kitchen", "lighting": "night", "seed": 33, "backZ": QBZ, "depth": 12.0, "width": 5.7, "cx": 0.5, "height": 2.7,
         "winX": -0.82, "winW": 1.3, "winH": 1.25, "winY": 1.66, "fridge": "#6c84a0", "counterEnd": 2.6, "floor": "#5a4436", "wall": "#7a8cac", "ceiling": "#7890c4", "downPower": 1.8, "downDrop": 0.7, "downlights": [[-1.2, -4.5], [1.2, -4.5], [-0.6, -1.5], [-1.6, 1.0]],
         "fills": [{"color": "#e4eaf6", "intensity": 0.8, "dir": [0.2, 0.5, 1.0]}],
         "extras": [{"prop": "shelfUnit", "args": [{"w": 1.8, "h": 1.63, "d": 0.45, "shelves": 5}], "at": [1.04, 0.0, 1.755], "ry": -53},
                    {"prop": "stool", "args": [{"h": Q_SH}], "at": Q_STOOL},
                    {"prop": "roundRug", "args": [1.0, "#3c5cac"], "at": [-0.75, 0.0, 0.35]},
                    {"prop": "cookieJar", "args": [{"radius": 0.14, "height": 0.26}], "at": Q_JAR_TOP, "when": [-1, TQ(46.55)]}]
                   + [{"prop": "cookie", "args": [0.12, 90 + i], "at": [x, 0.018, z], "ry": i * 40, "when": [TQ(47.85 + 0.04 * i), 99]} for i, (x, z) in enumerate([(-0.7, 0.75), (-0.35, 0.95), (-0.05, 0.7), (0.2, 0.9), (0.35, 0.65), (-0.55, 1.1), (0.05, 1.15), (-0.2, 0.55)])]}
# a 1.3 m inCubic push matched the end framing better but scored lower (47.75 vs 48.6): keep 0.6 m linear
CAMS["Q"] = [[(1.0, {"kind": "dolly", "from": CQ, "to": [CQ[0], CQ[1], round(CQ[2] - 0.6, 3)], "lookAt": LQ, "lookAtTo": LQ, "ease": "linear", "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}})]]
Q_PERF = {
    "DAD33": {"path": [{"t": 0, "at": [Q_STOOL[0], Q_SH, Q_STOOL[2]], "facing": 40}, {"t": TQ(46.5), "at": [Q_STOOL[0], Q_SH, Q_STOOL[2]], "facing": 40},
                     {"t": TQ(46.62), "at": [Q_STOOL[0], Q_SH, Q_STOOL[2]], "facing": -5}],
            "still": True,
            "holds": [{"prop": "cookieJar", "opts": {"radius": 0.14, "height": 0.26}, "side": "R", "start": TQ(46.55), "end": TQ(47.05), "at": [0.2, -0.18, 0.1], "rot": [90, 0, 0]},
                      {"prop": "cheekPuff", "opts": {"r": 0.1, "color": "#d6a176"}, "joint": "head", "start": TQ(47.45), "end": 99, "at": [0.15, 0.12, 0.08]},
                      {"prop": "cheekPuff", "opts": {"r": 0.1, "color": "#d6a176"}, "joint": "head", "start": TQ(47.45), "end": 99, "at": [-0.15, 0.12, 0.08]}],
            "actions": [{"clip": "reach_up", "start": -1, "end": TQ(46.5), "in": 0.001, "out": 0.08, "params": {"flexL": 178, "flexR": 35, "bendL": 8, "bendR": 120, "abduct": 12, "look": -14}},
                        {"clip": "carry_front", "start": TQ(46.55), "end": TQ(47.1), "in": 0.06, "out": 0.1, "params": {"flex": 40, "bend": 60}},
                        {"clip": "carry_front", "start": TQ(47.3), "end": 99, "in": 0.1, "params": {"flex": 25, "bend": 40}}],
            "face": [{"t": 0, "expr": "excited"}, {"t": TQ(46.6), "expr": "joy"}, {"t": TQ(47.45), "expr": "asleep"}], "scale": 1.07},
    "MOM33": {"path": [{"t": 0, "at": [-0.52, 0.0, 0.29], "facing": 55}, {"t": TQ(46.7), "at": [-0.52, 0.0, 0.29], "facing": 55}, {"t": TQ(46.9), "at": [-0.5, 0.0, 0.29], "facing": 25}],
            "still": True,
            "holds": [{"prop": "cookieJar", "opts": {"radius": 0.14, "height": 0.26}, "side": "R", "start": TQ(47.05), "end": 99, "at": [0.2, -0.18, 0.1], "rot": [90, 0, 0]},
                      {"prop": "cheekPuff", "opts": {"r": 0.095, "color": "#f1c48f"}, "joint": "head", "start": TQ(47.5), "end": 99, "at": [0.15, 0.12, 0.08]},
                      {"prop": "cheekPuff", "opts": {"r": 0.095, "color": "#f1c48f"}, "joint": "head", "start": TQ(47.5), "end": 99, "at": [-0.15, 0.12, 0.08]}],
            "actions": [{"clip": "sit_down", "start": -1, "end": TQ(46.8), "in": 0.001, "out": 0.15, "params": {"drop": 0.08, "flex": 32, "knee": 30, "lean": 18, "arms": 0}},
                        {"clip": "carry_front", "start": -1, "end": TQ(47.05), "in": 0.001, "out": 0.1, "params": {"flex": 50, "bend": 35}},
                        {"clip": "carry_front", "start": TQ(47.0), "end": 99, "in": 0.1, "params": {"flex": 22, "bend": 55}}],
            "face": [{"t": 0, "expr": "nervous"}, {"t": TQ(46.8), "expr": "scared"}, {"t": TQ(47.1), "expr": "shocked"}, {"t": TQ(47.5), "expr": "asleep"}], "scale": 1.15},
}
Q_GRADE = {"exposure": 1.1, "saturation": 0.05, "contrast": 0.08, "vignette": 0.0, "haze": 0.6, "hazeColor": "#e6ebf4", "hazeCenter": [0.5, 0.5], "hazeRange": [0.6, 0.9], "tint": [0.96, 0.99, 1.05]}

# ---------------- scene R: shot 34 (48.633-49.717): Zoe hops in front of the slide and waves ----------------
# measured on REF_022 49.5 s (1080x1920, gridded): Zoe 1410 px tall (puffs y 230 -> slippers y 1640), torso 400 px wide ->
# 3.2 m off at scale 1.2; houses' base / horizon ~y 940 -> lens 0.85 m up, 0.4 deg DOWN. The slide lip (560 px wide, 0.16 m up at y 1330)
# sits ~4 m out, 4.5 deg left of centre, and the chute climbs to the upper RIGHT: the lens stands ~25 deg to the slide's
# right (+x, slide-local). Opens on the same blurred cross-dissolve as shot 33.
R_T0 = 48.633
TR = lambda a: round(a - R_T0, 3)
def _r_solve():
    b = _m.radians(25); cam = (4.0 * _m.sin(b), 0.2 + 4.0 * _m.cos(b))
    g = (-cam[0], 0.2 - cam[1]); n = _m.hypot(*g); g = (g[0] / n, g[1] / n); r = (-g[1], g[0]); a = _m.radians(4.5)
    f = (_m.cos(a) * g[0] + _m.sin(a) * r[0], _m.cos(a) * g[1] + _m.sin(a) * r[1])
    return cam, f, r
_rc, _rf, _rgt = _r_solve()
CR = SL(_rc[0], 0.85, _rc[1])
R_ZOE = SL(_rc[0] + 3.2 * _rf[0], 0.0, _rc[1] + 3.2 * _rf[1])
LR = [R_ZOE[0], round(0.85 - 3.2 * _m.tan(_m.radians(0.4)), 3), R_ZOE[2]]
R_IN = lambda k, y: [round(R_ZOE[0] + (SL(_rgt[0], 0, _rgt[1])[0] - SL(0, 0, 0)[0]) * k, 3), y, round(R_ZOE[2] + (SL(_rgt[0], 0, _rgt[1])[2] - SL(0, 0, 0)[2]) * k, 3)]
MOONR = {"dir": screen_dir(CR, LR, 40, 500, 380), "size": moon_deg(150, 40), "glow": 1.2}
_ldr = screen_dir(CR, LR, 40, 130, 1090); _lh = (_ldr[0] ** 2 + _ldr[2] ** 2) ** 0.5
_lampR = [round(CR[0] + 8.3 * _ldr[0] / _lh, 3), 0.0, round(CR[2] + 8.3 * _ldr[2] / _lh, 3)]
PLAYR = {**PLAYP, "lamps": [_lampR], "extras": [], "fills": [{"color": "#ffd8b8", "intensity": 0.9, "dir": [0.17, 0.5, 1.0]}],  # ref: Zoe warm-lit lavender, not moon-blue
         "bed": [10, 14], "bedAt": [1.5, 0, 1.5]}
CAMS["R"] = [{"kind": "dolly", "from": CR, "to": CR, "lookAt": LR, "lookAtTo": LR, "ease": "linear", "fov": 40, "handheld": 0, "dodge": False, "moon": MOONR,
              "dof": {"enabled": True, "focus": [R_ZOE[0], 0.8, R_ZOE[2]], "fstop": 2.8, "bokeh": 1.0}}]
R_PERF = {
    "ZOE": {"path": [{"t": 0, "at": R_IN(1.4, 0.25), "facing": 10}, {"t": TR(48.75), "at": R_IN(1.05, 0.22), "facing": 10, "gait": "slide"},
                     {"t": TR(48.86), "at": R_IN(0.45, 0.12), "facing": 10, "gait": "slide"}, {"t": TR(48.98), "at": R_ZOE, "facing": 10, "gait": "slide"}, {"t": 9, "at": R_ZOE, "facing": 10}],
            "scale": 0.93, "still": True,
            "actions": [{"clip": "reach_up", "start": -1, "end": TR(48.98), "in": 0.001, "out": 0.08, "params": {"flex": 120, "abduct": 40, "bend": 30, "look": 0}},
                        {"clip": "wave", "start": TR(48.98), "end": 99, "in": 0.08, "params": {"side": "L"}}],
            "face": [{"t": 0, "expr": "joy"}, {"t": TR(49.0), "expr": "excited"}]},
}
R_GRADE = dict(P_GRADE)

# ---------------- scene S: shot 35 (49.717-53.15): over Zoe's shoulder at the lit window; Dad and Mom dance behind the curtain ----------------
# the shot-24 window wall again (1.2 x 1.5 m, centre 1.755 m). Measured at 540 wide (f 1319): 49.8 s window 350 px wide -> 4.5 m,
# its centre 142 px above frame centre -> lens 1.27 m, level. By 51.7 the window AND Zoe have both grown ~1.45x with no
# parallax: a zoom (fov 40 -> 27.5) from a locked lens, not a push. Zoe's head (0.45 m with
# puffs, 400 px) sits 1.5 m from the lens, 0.22 m left. Voxel hedge tops at ~1.05 m. A silhouette rises at 51.0, disco
# spots (pink/blue/purple) from 51.15, both parents dancing by 51.4, the spots go green ~52.85. Opens on a whip pan.
S_T0 = 49.717
TS = lambda a: round(a - S_T0, 3)
# pass 2 re-measure (inner glass, 49.8): 164 px of 270 -> lens 3.85 m off; Zoe's head 200 px -> 1.8 m off, 0.27 m left of
# axis. The lens HOLDS wide until ~50.95 then snaps in by 51.2 (glass x1.32, Zoe x1.6: a short push plus a zoom).
CS0, CS1 = [0.1, 1.27, 3.85], [0.1, 1.27, 3.6]
S_ZOE = [-0.46, -0.06, 2.35]
_hedge = [(-1.05, 0.95, 1.0), (-0.12, 0.9, 1.08), (0.78, 0.92, 0.98), (1.68, 0.95, 1.04)]
WINS = {**WIN, "rain": None,  # silhouettes stand on a hidden riser (y 0.3) so their heads reach mid-window as in the ref

        "fills": WIN["fills"] + [{"color": "#ffc890", "intensity": 0.7, "dir": [0.1, 0.4, -1.0]}, {"color": "#e0ecd0", "intensity": 0.6, "dir": [0.0, 1.0, 0.3]}],
        "extras": [{**WIN["extras"][0], "args": [{**WIN["extras"][0]["args"][0], "glow": "#f4b070", "glowI": 0.95, "sheer": {"color": "#b06c88", "opacity": 0.24, "glow": 0.2}, "curtain": "#eeaaa4"}]}] + [{"prop": "boxHedge", "args": [w, round(h * 0.92, 3), 0.8, 30 + i, "#6a9a78"], "at": [x, 0.0, 1.0]} for i, (x, w, h) in enumerate(_hedge)]
                  + [{"prop": "discoSpots", "name": "discoA", "args": [{"w": 1.0, "h": 1.3, "seed": 7, "size": 0.85, "n": 110, "blend": "normal", "opacity": 0.9}], "at": [0.0, 1.755, -0.09], "when": [TS(51.0), TS(52.55)]},
                     {"prop": "discoSpots", "name": "discoB", "args": [{"w": 1.0, "h": 1.3, "seed": 9, "colors": ["#4cff7a", "#9aff5a", "#3ad890"], "size": 0.85, "n": 110, "blend": "normal", "opacity": 0.9}], "at": [0.0, 1.755, -0.09], "when": [TS(52.55), 99]}],
        "anim": [{"name": "discoA", "keys": [{"t": TS(51.0), "rz": 0}, {"t": TS(52.55), "rz": 65, "ease": "linear"}]},
                 {"name": "discoB", "keys": [{"t": TS(52.55), "rz": 0}, {"t": TS(53.2), "rz": 28, "ease": "linear"}]}]}
_sf = lambda a: (a - S_T0) / 3.433
_sdof = {"enabled": True, "focus": [0.0, 1.6, 0.0], "fstop": 2.8, "bokeh": 1.2}
_scam = lambda a, b, f0, f1, ease: {"kind": "dolly", "from": a, "to": b, "lookAt": [-0.1, 1.27, 0.0], "lookAtTo": [-0.1, 1.27, 0.0], "ease": ease, "fov": f0, "fovTo": f1, "handheld": 0, "dodge": False, "dof": _sdof}
# timed on a 0.1 s ref strip: hold to 50.45, push in to 51.1, creep tighter to 52.92 (glass x1.46), ease back out a touch
CAMS["S"] = [[(_sf(50.45), _scam(CS0, CS0, 40, 40, "linear")), (_sf(51.1), _scam(CS0, CS1, 40, 32.5, "inOutSine")), (_sf(52.92), _scam(CS1, CS1, 32.5, 28.0, "linear")), (1.0, _scam(CS1, CS1, 28.0, 33.5, "inOutSine"))]]
_sway = lambda x0, z0, t0, t1, amp, per, y=0.3: [{"t": round(t0 + k * per, 3), "at": [round(x0 + (amp if k % 2 else -amp), 3), y, z0], "facing": 0, "gait": "slide"} for k in range(int((t1 - t0) / per) + 1)]
S_PERF = {
    # facing + turns her toward camera-right (3/4 profile at 52.3)
    "ZOE": {"path": [{"t": 0, "at": S_ZOE, "facing": 150}, {"t": TS(50.6), "at": S_ZOE, "facing": 150}, {"t": TS(51.0), "at": S_ZOE, "facing": 95, "gait": "slide"},
                     {"t": TS(51.9), "at": S_ZOE, "facing": 72, "gait": "slide"}, {"t": TS(52.95), "at": S_ZOE, "facing": 45, "gait": "slide"}],
            "scale": 0.93, "still": True,
            "face": [{"t": 0, "expr": "neutral"}, {"t": TS(51.3), "expr": "surprised"}, {"t": TS(52.1), "expr": "shocked"}]},
    "SILDAD": {"path": [{"t": 0, "at": [0.3, -1.6, -1.1], "facing": 0}, {"t": TS(50.75), "at": [0.3, -1.6, -1.1], "facing": 0},
                        {"t": TS(50.85), "at": [0.3, 0.35, -1.1], "facing": 0, "gait": "slide"}] + _sway(0.3, -1.1, TS(50.9), TS(53.2), 0.08, 0.28),
               "scale": 1.25, "still": True,
               "actions": [{"clip": "reach_up", "start": TS(50.85), "end": 99, "in": 0.1, "params": {"flexL": 170, "flexR": 70, "bendR": 80, "abduct": 20}}]},
    "SILMOM": {"path": [{"t": 0, "at": [-0.28, -1.6, -1.45], "facing": 0}, {"t": TS(51.25), "at": [-0.28, -1.6, -1.45], "facing": 0},
                        {"t": TS(51.35), "at": [-0.28, 0.3, -1.45], "facing": 0, "gait": "slide"}] + _sway(-0.28, -1.45, TS(51.4), TS(53.2), 0.07, 0.31),
               "scale": 1.2, "still": True,
               "actions": [{"clip": "wave", "start": TS(51.35), "end": 99, "in": 0.1, "params": {"side": "R"}}]},
}
S_GRADE = {**M_GRADE, "vignette": 0.55, "exposure": 0.95}
# ---------------- scene T: shot 36 (53.15-54.033): extreme close-up, Jack pushes his glasses up; the right lens flares ----------------
# REF_022 53.3 s at 540 wide (f 1319): head 350 px wide, eyes at y 415, chin y 600; moon at (395, 120), ~55 px. Night playground
# behind (trees + roundabout left, the wooden slide tower right), softly out of focus. Locked off. His right hand rises from
# the mouth to the bridge by ~53.55; the right-of-frame lens whites out 53.42-53.75; he squints from ~53.65.
T_T0 = 53.15
TT = lambda a: round(a - T_T0, 3)
# the slide's top platform (rails ~2.3 m) stands 4 m from the lens, 9 deg right of axis -> Jack 2.5 m in front of it, 0.63 m left
_ttop = SL(0, 0, -2.7)
T_JACK = [round(_ttop[0] - 0.63, 3), 0.0, round(_ttop[2] + 2.5, 3)]
CT, LT = [T_JACK[0], 1.46, T_JACK[2] + 1.5], [T_JACK[0], 1.46, T_JACK[2]]
MOONT = {"dir": screen_dir(CT, LT, 40, 790, 240), "size": moon_deg(110, 40), "glow": 1.2}
# the ref background is dim (left #484139, right #5a454a): no lamp in view, no spots on the chute; a soft warm key on his face
PLAYT = {**PLAYP, "slide": {**P_SLIDE, "color": "#5a4a58"}, "extras": [], "lamps": [], "spots": [], "fills": PLAYP["fills"] + [{"color": "#ffb48c", "intensity": 0.75, "dir": [-0.45, 0.45, 1.0]}]}
CAMS["T"] = [{"kind": "static", "from": CT, "lookAt": LT, "fov": 40, "handheld": 0, "dodge": False, "moon": MOONT,
              "dof": {"enabled": True, "focus": [T_JACK[0], 1.46, T_JACK[2] + 0.2], "fstop": 2.0, "bokeh": 1.4}}]
T_PERF = {"JACK36": {"path": [{"t": 0, "at": T_JACK, "facing": 0}], "scale": 1.2, "still": True,
                     "actions": [{"clip": "push_glasses", "start": 0, "end": 9, "in": 0.0, "params": {"side": "R", "rise": 0.095, "flex0": 59.8, "flex1": 87.8, "bend": 30, "swing": -57.3, "turn": 0, "wrist": 0.7}}],
                     "face": [{"t": 0, "expr": "determined", "params": {"mouthSkew": 0.5}},
                              {"t": TT(53.65), "expr": "grumpy", "params": {"lidUpper": 0.42, "smile": 0.15, "mouthSkew": 0.5}, "dur": 0.1}]}}
T_GLINTS = [{"t0": TT(53.42), "t1": TT(53.75), "x": 395, "y": 400, "r": 70}]
T_GRADE = dict(P_GRADE)
# ---------------- scene U: shot 37 (54.033-55.133): Mom and Dad on the sofa, gaming, popcorn on the table ----------------
# REF_022 54.5 s at 540 wide (f 1319): faces at y ~360 -> lens 0.8 m, level; Dad's head 95 px; the coffee table's front edge
# at y 645 -> 2.8 m off; bowl 170 px wide. Mom left (x 150), Dad right (x 395). Pleated grey-blue drapes on a rod (y 145)
# behind the sofa, bookcases both sides, everything below the table edge black. Cool TV light from the front. Locked off.
U_T0 = 54.033
TU = lambda a: round(a - U_T0, 3)
CU = [0.0, 0.8, 4.1]
DEN = {"template": "den", "lighting": "night", "seed": 37, "backZ": -1.25, "width": 5.0, "depth": 7.0, "height": 2.7,
       "wall": "#4a3a4c", "floor": "#2a2220", "ceiling": "#3a2c3a", "lamp": {"at": [1.9, 1.4, -0.6], "color": "#ffb878", "intensity": 6.0, "distance": 4.0},
       "hemi": ["#8a7a9a", "#2a2028", 1.6], "sunIntensity": 0.0, "sunShadow": False,
       "fills": [{"color": "#b8c8ff", "intensity": 3.2, "dir": [0.0, 0.3, 1.0]}, {"color": "#c89ab0", "intensity": 1.2, "dir": [-0.6, 0.6, -0.4]}],
       "extras": [{"prop": "chunkySofa", "args": [{"w": 2.3, "color": "#5c5470", "backH": 0.64}], "at": [0.0, 0.0, -0.2]},
                  {"prop": "drapes", "args": [{"w": 1.35, "h": 1.6, "panels": 2, "color": "#4e4864"}], "at": [0.15, 2.15, -1.12]},
                  {"prop": "bookcase", "args": [{"w": 1.0, "h": 2.05, "seed": 4}], "at": [-1.13, 0.0, -1.05]},
                  {"prop": "bookcase", "args": [{"w": 1.0, "h": 2.05, "seed": 8}], "at": [1.45, 0.0, -1.05]},
                  {"prop": "slab", "args": [1.5, 0.45, 0.62, "#1a1618"], "at": [0.0, 0.0, 1.0]},
                  {"prop": "popcornBowl", "args": [{"radius": 0.2}], "at": [0.0, 0.45, 1.02]},
                  {"prop": "gamepad", "args": [{"size": round(0.2 / 1.15, 3)}], "hold": {"char": "MOM33", "bone": "handR", "twoHanded": True, "rot": [13.4, -160.1, -142.0]}},
                  {"prop": "gamepad", "args": [{"size": round(0.2 / 1.15, 3)}], "hold": {"char": "DAD33", "bone": "handR", "twoHanded": True, "rot": [12.8, -161.1, -141.5]}}]}
# physical pass: the pads were hand-placed ~8 cm in front of the fists; now HELD in the right fist (rot = the wrist frame
# inverted at 0.5 s -> the old 35 deg tilt to the lens), sized by 1/1.15 for the cast scale. Mom and Dad sat 9.5 cm INTO each
# other at the shoulders (QA): each slides 5 cm out along the sofa.
CAMS["U"] = [{"kind": "static", "from": CU, "lookAt": [0.0, 0.8, 0.0], "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}}]
_usit = {"clip": "sit_down", "start": -1, "end": 9, "params": {"flex": 85, "knee": 85, "drop": 0.22}}
U_PERF = {"MOM33": {"path": [{"t": 0, "at": [-0.38, 0.0, 0.2], "facing": 0}], "scale": 1.15, "still": True,
                    "actions": [_usit, {"clip": "hold_gamepad", "start": -1, "end": 9, "params": {"phase": 0.0, "flex": 35, "bend": 85, "swing": -45}}],
                    "face": [{"t": 0, "expr": "determined", "params": {"smile": -0.45}}]},
          "DAD33": {"path": [{"t": 0, "at": [0.41, 0.0, 0.2], "facing": 0}], "scale": 1.15, "still": True,
                    "actions": [_usit, {"clip": "hold_gamepad", "start": -1, "end": 9, "params": {"phase": 1.7, "rate": 17, "flex": 35, "bend": 85, "swing": -45}}],
                    "face": [{"t": 0, "expr": "angry", "params": {"teeth": 1.0, "open": 0.18}}]}}
# pass 2 (warmer plum top, cyan front fill, taller popcorn) scored lower (50.05 vs 52.65): pass 1 values kept
U_GRADE = {"exposure": 1.0, "saturation": 0.0, "vignette": 0.4}
# ---------------- scene V: shot 38 (55.133-57.183): day kitchen; Mom behind the island looks up and beams; the kid comes in left ----------------
# REF_022 55.9 s at 540 wide: Mom's head 140 px wide (eyes y 365), island top front edge y 640, stool seat y 830, a wall of
# white-framed windows (yellow gingham curtains at the sides, a voxel tree outside), mint base units, white worktop.
# The kid steps in from the left edge by 55.4 and stands 3/4 to her. Mom: reading 55.15-55.7, eyes-closed smile 55.9,
# open-palm beam 56.05-56.6, a hand back on the counter by 56.8. Locked off.
V_T0 = 55.133
TV = lambda a: round(a - V_T0, 3)
# solve (pass 4, full-res at 55.9, f 1319): Mom's face 125 px, eyes y 365, 225 px above the island's back edge (y 590), the
# island top 110 px deep (front edge y 700), back worktop y 505, window panes 65 px. Head-to-counter proportions say Mom is
# TALL against the units (eye ~1.75 x worktop height): Mom scale 1.3 at 3.84 m, lens 1.61 m pitched 5.9 deg DOWN (horizon
# y 343), island 0.89 x 1.1 deep, back wall 6.1 m off (2.3 m behind Mom), a 1.85 x 1.5 m window of 6 x 4 lights.
CV = [-0.1, 1.61, 3.84]; LV = [-0.1, round(1.61 - 3.84 * _m.tan(_m.radians(5.93)), 3), 0.0]
KDAY = {"template": "kitchen", "lighting": "day", "seed": 38, "backZ": -2.26, "depth": 6.8, "width": 5.2, "cx": 0.0, "height": 3.3,
        "winX": -0.216, "winW": 1.85, "winH": 1.5, "winY": 2.05, "panesX": 6, "panesY": 4, "pane": False, "fridge": False, "uppers": False,
        "wall": "#f4eee4", "ceiling": "#f6f2ea", "floor": "#d0a474", "cab": "#a8d4b8", "worktop": "#eceae6", "tile": "#f6f6f2",
        "curtain": "#f2d460", "moonLight": 0, "downlights": [], "sunDir": [-0.35, 0.7, -0.6],
        "hemi": ["#fff2e0", "#d8b890", 1.1], "fills": [{"color": "#ffeedc", "intensity": 1.1, "dir": [0.2, 0.5, 1.0]}],
        "extras": [{"prop": "slab", "args": [2.0, 0.08, 1.1, "#eadcd0"], "at": [0.519, 0.81, 0.71]},
                   {"prop": "slab", "args": [0.08, 0.81, 1.1, "#eadcd0"], "at": [-0.441, 0.0, 0.71]},
                   {"prop": "slab", "args": [2.0, 0.81, 0.06, "#a07a58"], "at": [0.519, 0.0, 0.45]},
                   {"prop": "slab", "args": [0.36, 0.012, 0.26, "#f0f0ec"], "at": [0.07, 0.89, 0.42]},
                   {"prop": "stool", "args": [{"h": 0.67, "seat": 0.42, "wood": "#c88a4a"}], "at": [0.0, 0.0, 1.5]},
                   {"prop": "slab", "args": [40.0, 16.0, 0.2, "#f4f6f8"], "at": [0.0, -2.0, -22.0]},
                   {"prop": "voxelTree", "args": [3, 0.62, "#7e9a62"], "at": [-1.49, 0.0, -8.0]},
                   {"prop": "voxelTree", "args": [5, 0.6, "#84a066"], "at": [0.7, 0.0, -8.7]},
                   {"prop": "picketFence", "args": [14], "at": [0.0, 0.0, -5.0]}]}
CAMS["V"] = [{"kind": "static", "from": CV, "lookAt": LV, "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}}]
V_PERF = {"MOMDAY": {"path": [{"t": 0, "at": [0.2, 0.0, 0.0], "facing": 0}], "scale": 1.3, "still": True,
                    "actions": [{"clip": "hold_gamepad", "start": -1, "end": TV(56.11), "out": 0.12, "params": {"flex": 28, "bend": 52, "swing": -20, "mash": 0, "sway": 0, "lean": 4, "look": -8}},
                                {"clip": "open_palms", "start": TV(55.99), "end": TV(56.725), "in": 0.12, "out": 0.15, "params": {"flex": 34}},
                                {"clip": "hold_gamepad", "start": TV(56.575), "end": 9, "in": 0.15, "params": {"flex": 29.5, "bend": 52, "swing": -20, "mash": 0, "sway": 0, "lean": 6, "look": 0}}],
                    "face": [{"t": 0, "expr": "neutral", "params": {"smile": -0.25}}, {"t": TV(55.8), "expr": "happy", "params": {"lidUpper": 0.9}, "dur": 0.1},
                             {"t": TV(56.05), "expr": "joy", "dur": 0.1}]},
          "KIDDAY": {"path": [{"t": 0, "at": [-1.25, 0.0, -0.15], "facing": 80}, {"t": TV(55.42), "at": [-0.58, 0.0, -0.15], "facing": 55}, {"t": 9, "at": [-0.58, 0.0, -0.15], "facing": 55}],
                     "scale": 1.0, "still": True,
                     "face": [{"t": 0, "expr": "neutral", "params": {"smile": -0.3}}, {"t": TV(56.4), "expr": "grumpy", "dur": 0.15}]}}
V_GRADE = {"exposure": 1.0, "saturation": 0.05, "vignette": 0.3, "tint": [1.04, 0.99, 0.9]}
# ---------------- scene W: shot 39 (57.183-59.75): Dad waters the lawn; the kid walks in; Dad ruffles his hair and laughs ----------------
# REF_022 57.4 s at 540 wide (f 1319): Dad's face 115 px, eyes y 310, feet y 835; the white picket fence recedes from
# top y 455 (left) to y 560 near centre, so the horizon sits ~y 585 -> a LOW lens (0.67 m) pitched 4.6 deg up, Dad
# (scale 1.15) 3.53 m off, 0.3 m right. Beige 2-storey house left (corner x 215, eave y 170), another at the right edge,
# voxel trees between, blue sky. Spray gun at the hands (y 545), the spray falls to the grass, a green hose loops off right.
# Kid walks in from the left 57.18-58.0 and stops 3/4 to camera; Dad's right hand on his head 58.7-59.05, then a laugh.
W_T0 = 57.183
TW = lambda a: round(a - W_T0, 3)
CW = [-0.3, 0.67, 3.53]; LW = [-0.3, round(0.67 + 3.53 * _m.tan(_m.radians(4.55)), 3), 0.0]
W_NOZ = [-0.045, 0.77, 0.33]   # the old hand-placed nozzle (pass <= 6): its grip floated ~20 cm below/in front of Dad's fists
# physical pass: the nozzle is HELD (hold, engine), the spray rides its tip, the hose is tethered from the grip to the lawn.
# Rot = Dad's left-wrist frame inverted at 0.5 s, so the barrel keeps the old world aim (down, 22 deg toward the lens).
W_NOZ_S = round(1 / 1.15, 3)   # held props scale with the cast (Dad 1.15): keep the nozzle's world size
W_SPRAY = {"length": 0.62, "spread": 0.1, "n": 40, "dir": [0, -1, 0.35], "opacity": 0.18, "width": 0.003}   # dir is nozzle-local now (= the barrel)
GARDEN = {"template": "backyard", "lighting": "day", "seed": 39, "sky": ["#1a62d0", "#3f8ee6", "#7cb8ee"], "lawn": "#3fae2a", "sunDir": [-0.6, 0.6, -0.25], "fills": [{"color": "#fff2e0", "intensity": 0.8, "dir": [0.3, 0.4, 1.0]}], "doghouse": False, "fences": [], "bushes": [], "stones": 0,
          "houseAt": [-4.78, 0, -9.73], "houseYaw": -70, "houseScale": 1.0,   # gable end turned to camera-left, front-right corner at x 215 (11 m)
          "house": {"seed": 39, "wall": "#d6d3cc", "roof": "#6a5a50", "floors": 2, "width": 6, "depth": 7, "floorHeight": 2.6, "barge": False, "whiteBelt": False, "chimney": False, "curtains": False},
          "extras": [{"prop": "gableHouse", "args": [{"seed": 40, "wall": "#e6e0cc", "roof": "#6a5a50", "floors": 2, "width": 6, "depth": 7, "floorHeight": 2.6, "barge": False, "chimney": False, "curtains": False}], "at": [7.5, 0, -15.47], "ry": -90},
                     {"prop": "voxelTree", "args": [11, 1.1, "#5a8a3c"], "at": [-0.5, 0, -14.0]}, {"prop": "voxelTree", "args": [12, 1.0, "#5e8e40"], "at": [1.0, 0, -18.0]},
                     {"prop": "voxelTree", "args": [13, 1.1, "#5a8a3c"], "at": [2.2, 0, -14.0]},
                     {"prop": "picketFence", "args": [8.9], "at": [-0.84, 0, -6.6], "ry": 88.95, "scale": 1.1},
                                          {"prop": "grassTufts", "args": [[4, 1.6], 7000, 6, "#8ab84a"], "at": [-0.3, 0, 1.5], "scale": 0.6},
                     {"prop": "hoseNozzle", "name": "wNozzle", "args": [{"tilt": 22}], "scale": W_NOZ_S, "hold": {"char": "DADDAY", "bone": "handL", "twoHanded": True, "rot": [9.4, 130.3, 73.3]}},
                     {"prop": "waterSpray", "args": [W_SPRAY], "hold": {"prop": "wNozzle", "socket": "tip"}, "when": [-1, TW(58.62)]},
                     {"prop": "waterSpray", "args": [W_SPRAY], "hold": {"prop": "wNozzle", "socket": "tip"}, "when": [TW(59.08), 99]},
                     {"prop": "hose", "args": [{}], "tether": {"prop": "wNozzle", "tail": [[0.625, 0.025, 0.6], [1.205, 0.025, 0.63], [2.455, 0.025, -0.47]]}}]}
CAMS["W"] = [{"kind": "static", "from": CW, "lookAt": LW, "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}}]   # DOF at f2.8 tried (pass 6): edge score fell, 42.55 -> 42.2
_whold = {"flex": 0, "abduct": 35, "bend": 60, "swing": -95, "mash": 0, "sway": 0, "lean": 0, "look": 0}
W_PERF = {"DADDAY": {"path": [{"t": 0, "at": [0.0, 0.0, 0.0], "facing": 0}], "scale": 1.15, "still": True,
                    "actions": [{"clip": "hold_gamepad", "start": -1, "end": TW(58.65), "out": 0.12, "params": _whold},
                                {"clip": "pat_head", "start": TW(58.6), "end": TW(59.1), "in": 0.1, "out": 0.15, "params": {"side": "R"}},
                                {"clip": "hold_gamepad", "start": TW(59.05), "end": 9, "in": 0.15, "params": {**_whold, "look": -10}}],
                    "face": [{"t": 0, "expr": "smile"}, {"t": TW(58.3), "expr": "happy", "params": {"lidUpper": 0.9}, "dur": 0.1},
                             {"t": TW(58.6), "expr": "smile", "dur": 0.1}, {"t": TW(59.05), "expr": "laugh", "dur": 0.12}]},
          "KIDYARD": {"path": [{"t": 0, "at": [-1.15, 0.0, -0.75], "facing": 35}, {"t": TW(58.0), "at": [-0.73, 0.0, -0.2], "facing": 35, "gait": "walk", "ease": "outSine"},
                              {"t": TW(58.25), "at": [-0.73, 0.0, -0.2], "facing": 25, "turn": 0.25}, {"t": 9, "at": [-0.73, 0.0, -0.2], "facing": 25}],
                     "scale": 0.83,
                     "face": [{"t": 0, "expr": "neutral", "params": {"smile": -0.3}}, {"t": TW(57.9), "expr": "grumpy", "dur": 0.15},
                              {"t": TW(58.7), "expr": "grumpy", "params": {"lidUpper": 0.95}, "dur": 0.08}, {"t": TW(59.1), "expr": "grumpy", "dur": 0.1}]}}
W_GRADE = {"exposure": 0.9, "saturation": 0.15, "contrast": 0.05, "vignette": 0.1, "tint": [1.08, 1.02, 0.9]}
# ---------------- scene X: shot 40 (59.75-62.067): over the street fence; the neighbour walks in with his mug; Dad and he high-five ----------------
# REF_022 60.45 s at 540 wide (f 1319): horizon y 470 (the far alley fence), a short fat-picket fence tips y 610 / base y 840,
# a sidewalk below. Dad's head 70 px, eyes y 425 -> 5.8 m, lens 1.17 m level; the neighbour (bigger, scale 1.2) 4.7 m off,
# eyes y 405; the kid (0.73) 5.6 m off, eyes y 540. Fence 4.17 m off -> 0.71 m tall, pickets 0.155 wide at 0.21 pitch.
# Cream house left (corner x 180), green-sided house right (corner x 365), ~21 m off, trees and a white fence down the alley.
# Static to 60.85, then a push in and down to 61.3 (forward 1.14 m, lens 1.0 m). Arms swing up 60.85-61.25, palms meet 61.3-61.65,
# a starburst flash at the hands 61.55-61.8, sparkles after.
X_T0 = 59.75
TX = lambda a: round(a - X_T0, 3)
# pass 3: three scale rates 60.45 -> 62.0 - houses x1.1, pickets x1.3, people x1.37-1.5 - solve to a 0.91 m dolly at fov 40,
# tilting 1.65 deg down (picket tips hold y 610), while Dad and the neighbour STEP FORWARD to the fence for the high five.
# (pass 2's pure zoom blew the houses up: 42.7 -> 40.9)
CX0, CX1 = [0.0, 1.17, 5.8], [0.0, 1.0, 4.66]; LX0 = [0.0, 1.13, 0.0]; LX1 = [0.0, 0.96, 0.0]   # pass 5: pass 1's push (fwd 1.14, down to 1.0 m) + the step-in
_xf = lambda a: (a - X_T0) / 2.317
_xcam = lambda a, b, la, lb, ease: {"kind": "dolly", "from": a, "to": b, "lookAt": la, "lookAtTo": lb, "ease": ease, "fov": 40, "handheld": 0, "dodge": False, "dof": {"enabled": False}}
# kept (pass 6 = pass 1 + sparkles): the step-in (passes 3-5) reads closer by eye but scored 41.6-42.0 against pass 1's 42.7
CAMS["X"] = [[(_xf(60.85), _xcam(CX0, CX0, LX0, LX0, "linear")), (_xf(61.3), _xcam(CX0, CX1, LX0, LX1, "inOutSine")), (1.0, _xcam(CX1, CX1, LX1, LX1, "linear"))]]
STREETYARD = {"template": "backyard", "lighting": "day", "seed": 40, "sky": ["#1a62d0", "#3f8ee6", "#7cb8ee"], "lawn": "#46b03a",
              "sunDir": [-0.5, 0.7, 0.35], "fills": [{"color": "#fff2e0", "intensity": 0.6, "dir": [0.3, 0.4, 1.0]}], "doghouse": False, "fences": [], "bushes": [], "stones": 0,
              "houseAt": [-3.7, 0, -8.45], "houseYaw": 0, "houseScale": 0.7,   # toy houses close behind the yard (ref side walls recede 70 px)
              "house": {"seed": 41, "wall": "#ece2c6", "roof": "#7a6a5e", "floors": 2, "width": 6, "depth": 7, "floorHeight": 2.6, "barge": False, "whiteBelt": False, "chimney": False, "curtains": False},
              "extras": [{"prop": "gableHouse", "args": [{"seed": 42, "wall": "#a8bc94", "roof": "#7a6a5e", "floors": 2, "width": 6, "depth": 7, "floorHeight": 2.6, "barge": False, "chimney": False, "curtains": False}], "at": [3.4, 0, -7.45], "scale": 0.7},
                         {"prop": "voxelTree", "args": [21, 0.7, "#4a8a3a"], "at": [-0.8, 0, -13.0]}, {"prop": "voxelTree", "args": [22, 0.75, "#4f9040"], "at": [0.9, 0, -15.0]},
                         {"prop": "picketFence", "args": [10.0], "at": [0.0, 0, -40.0], "scale": 1.5},
                         {"prop": "gableHouse", "args": [{"seed": 43, "wall": "#e0c8c0", "roof": "#7a6a5e", "floors": 2, "width": 6, "depth": 7, "floorHeight": 2.6, "barge": False, "chimney": False, "curtains": False}], "at": [-0.5, 0, -60.0], "scale": 0.8},
                         {"prop": "cloud", "args": [3, 2.0], "at": [14.0, 24.0, -70.0]}, {"prop": "cloud", "args": [5, 1.4], "at": [-10.0, 18.0, -70.0]},
                         {"prop": "picketFence", "args": [8.0, {"picketW": 0.155, "height": 0.66, "pitch": 0.21, "tip": 0.55, "color": "#efe4cc"}], "at": [0.0, 0, 1.63]},
                         {"prop": "slab", "args": [12.0, 0.04, 3.0, "#d6d0c8"], "at": [0.0, 0.0, 3.3]},
                         {"prop": "hoseNozzle", "name": "xNozzle", "args": [{"tilt": 70}], "scale": round(1 / 1.15, 3), "hold": {"char": "DADDAY", "bone": "handR", "rot": [6.7, 80.3, 80.7]}},
                         {"prop": "hose", "args": [{}], "tether": {"prop": "xNozzle", "tail": [[-1.05, 0.02, 0.95], [-1.9, 0.02, 0.7], [-3.0, 0.02, 0.2]]}},
                         {"prop": "waterSpray", "args": [{"length": 0.9, "spread": 0.15, "n": 40, "dir": [-0.3, -0.25, 1.0], "opacity": 0.2, "width": 0.004}], "hold": {"prop": "xNozzle", "socket": "tip"}, "when": [-1, TX(60.2)]},
                         {"prop": "mug", "args": [{"radius": round(0.085 / 1.2, 3), "height": round(0.16 / 1.2, 3)}], "hold": {"char": "NEIGHBOR", "bone": "handL", "rot": [-53.0, -27.1, -157.9]}}]}
# physical pass: nozzle + mug are HELD (hold): rot = the wrist frame inverted at 1.0 s so they keep the old world
# orientation (nozzle aimed +x, mug upright); prop sizes divided by the holder's scale; the spray dir is nozzle-local.
# The hose runs off frame LEFT now (it used to cross under the neighbour's feet). The kid stands 0.3 m further back and
# 0.12 m right: Dad's left arm swept up THROUGH his head on the high five (QA, 60.95-61.02).
X_PERF = {"DADDAY": {"path": [{"t": 0, "at": [-0.717, 0.0, 0.0], "facing": 25}, {"t": TX(60.85), "at": [-0.717, 0.0, 0.0], "facing": 25}, {"t": TX(61.25), "at": [-0.53, 0.0, 0.0], "facing": 30, "gait": "slide", "ease": "inOutSine"}], "scale": 1.15, "still": True,
                     "actions": [{"clip": "hold_object", "start": -1, "end": 9, "params": {"side": "R", "flex": 30, "bend": 40, "abduct": 10}},
                                 {"clip": "high_five", "start": TX(60.85), "end": 9, "in": 0.05, "params": {"side": "L", "flex": 165, "abduct": 30, "bend": 20, "rise": 0.2}}],
                     "face": [{"t": 0, "expr": "smile"}, {"t": TX(60.8), "expr": "joy", "dur": 0.1}]},
          "NEIGHBOR": {"path": [{"t": 0, "at": [1.5, 0.0, 1.1], "facing": -80}, {"t": TX(60.2), "at": [0.73, 0.0, 1.1], "facing": -80, "gait": "walk", "ease": "outSine"},
                               {"t": TX(60.35), "at": [0.73, 0.0, 1.1], "facing": -30, "turn": 0.15}, {"t": TX(60.85), "at": [0.73, 0.0, 1.1], "facing": -30},
                               {"t": TX(61.25), "at": [0.49, 0.0, 1.1], "facing": -30, "gait": "slide", "ease": "inOutSine"}, {"t": 9, "at": [0.49, 0.0, 1.1], "facing": -30}],
                       "scale": 1.2, "still": True,
                       "actions": [{"clip": "hold_object", "start": -1, "end": 9, "params": {"side": "L"}},
                                   {"clip": "high_five", "start": TX(60.85), "end": 9, "in": 0.05, "params": {"side": "R", "flex": 165, "abduct": 30, "bend": 20, "rise": 0.2}}],
                       "face": [{"t": 0, "expr": "smile"}, {"t": TX(60.8), "expr": "joy", "dur": 0.1}]},
          "KIDYARD": {"path": [{"t": 0, "at": [0.2, 0.0, -0.1], "facing": 0}], "scale": 0.73, "still": True,
                      "face": [{"t": 0, "expr": "neutral", "params": {"smile": -0.3}}, {"t": TX(60.3), "expr": "surprised", "dur": 0.12}, {"t": TX(61.2), "expr": "grumpy", "dur": 0.15}]}}
X_GRADE = {"exposure": 0.95, "saturation": 0.15, "contrast": 0.05, "vignette": 0.1, "tint": [1.06, 1.01, 0.92]}
X_GLINTS = [{"t0": TX(61.5), "t1": TX(61.85), "x": 250, "y": 290, "r": 90, "gain": 1.0},   # the slap flash, then drifting sparkles (seeded)
            {"t0": TX(61.835), "t1": TX(62.087), "x": 156, "y": 185, "r": 7, "gain": 0.8},
            {"t0": TX(61.886), "t1": TX(62.102), "x": 245, "y": 125, "r": 7, "gain": 0.8},
            {"t0": TX(61.789), "t1": TX(62.02), "x": 154, "y": 330, "r": 6, "gain": 0.8},
            {"t0": TX(61.735), "t1": TX(61.885), "x": 375, "y": 87, "r": 6, "gain": 0.8},
            {"t0": TX(61.918), "t1": TX(62.085), "x": 268, "y": 226, "r": 6, "gain": 0.8},
            {"t0": TX(61.915), "t1": TX(62.137), "x": 407, "y": 109, "r": 8, "gain": 0.8},
            {"t0": TX(61.939), "t1": TX(62.185), "x": 301, "y": 231, "r": 6, "gain": 0.8},
            {"t0": TX(61.904), "t1": TX(62.071), "x": 406, "y": 218, "r": 7, "gain": 0.8},
            {"t0": TX(61.835), "t1": TX(62.103), "x": 247, "y": 311, "r": 8, "gain": 0.8},
            {"t0": TX(61.849), "t1": TX(61.995), "x": 244, "y": 64, "r": 5, "gain": 0.8},
            {"t0": TX(61.837), "t1": TX(62.002), "x": 237, "y": 183, "r": 8, "gain": 0.8},
            {"t0": TX(61.833), "t1": TX(62.024), "x": 309, "y": 292, "r": 7, "gain": 0.8},
            {"t0": TX(61.932), "t1": TX(62.189), "x": 266, "y": 95, "r": 5, "gain": 0.8},
            {"t0": TX(61.921), "t1": TX(62.132), "x": 235, "y": 288, "r": 5, "gain": 0.8}]
# ---------------- scene Y: shot 41 (62.067-63.933): close-up of the kid - shocked, then jealous-angry, a fist comes up ----------------
# REF_022 62.6 s at 540 wide: the kid's face block 290 px, eyes y 425 -> 0.93 m off at his eye height (0.91 m), level. Behind,
# soft: the neighbour (left, red) and Dad (right, eyes y 130, face ~170 px) still in the high five, palms together top-centre,
# blue sky. They read big next to the kid: scale 1.42-1.48 at 2.96 m. Slow push 0.97 -> 0.85 m. Shocked (O mouth) to 62.75,
# angry brows + frown from 62.8; the right fist rises into the lower left at 63.0.
Y_T0 = 62.067
TY = lambda a: round(a - Y_T0, 3)
_yf = lambda a: (a - Y_T0) / 1.867
CY0, CY1 = [0.08, 0.91, 1.17], [0.08, 0.91, 1.05]
CAMS["Y"] = [[(1.0, {"kind": "dolly", "from": CY0, "to": CY1, "lookAt": [0.08, 0.91, 0.0], "lookAtTo": [0.08, 0.91, 0.0], "ease": "linear", "fov": 40, "handheld": 0, "dodge": False,
                     "dof": {"enabled": True, "focus": [0.08, 1.0, 0.38], "range": 0.25, "bokeh": 5.0}})]]   # bokeh drives the blur (fstop is ignored)
YSKY = {"template": "backyard", "lighting": "day", "seed": 41, "sky": ["#1f6ad8", "#4f9ae8", "#94c6f0"], "lawn": "#46b03a",   # kid back-lit: face in soft shade (ref #a58167)
        "sunDir": [0.3, 0.6, -0.7], "fills": [{"color": "#fff2e0", "intensity": 0.5, "dir": [0.3, 0.4, 1.0]}], "doghouse": False, "fences": [], "bushes": [], "stones": 0,
        "houseAt": [0.0, 0, -80.0], "houseScale": 0.01, "extras": []}
_yhf = {"flex": 140, "abduct": 45, "bend": 25, "rise": 0.01}
Y_PERF = {"KIDCU": {"path": [{"t": 0, "at": [0.08, 0.0, 0.2], "facing": 0}], "scale": 0.73, "still": True,
                      "actions": [{"clip": "fist_up", "start": TY(62.82), "end": 9, "in": 0.06, "params": {"side": "R", "rise": 0.2, "flex": 60, "swing": -60, "bend": 120}}],
                      "face": [{"t": 0, "expr": "shocked", "params": {"open": 0.5, "round": 0.2, "teeth": 0.4, "browRaise": 0.6}}, {"t": TY(62.78), "expr": "angry", "params": {"teeth": 0, "open": 0, "smile": -0.6, "lidUpper": 0.15, "browRaise": -0.8}, "dur": 0.1}]},
          "DADDAY": {"path": [{"t": 0, "at": [0.66, 0.0, -1.83], "facing": -20}], "scale": 1.33, "still": True,
                     "actions": [{"clip": "high_five", "start": -1, "end": 9, "params": {"side": "L", **_yhf}}], "face": [{"t": 0, "expr": "joy"}]},
          "NEIGHBOR": {"path": [{"t": 0, "at": [-0.57, 0.0, -1.83], "facing": 20}], "scale": 1.39, "still": True,
                       "actions": [{"clip": "high_five", "start": -1, "end": 9, "params": {"side": "R", **_yhf}}], "face": [{"t": 0, "expr": "joy"}]}}
Y_GRADE = {"exposure": 0.95, "saturation": 0.12, "contrast": 0.05, "vignette": 0.15, "tint": [1.06, 1.01, 0.92]}
# physical-QA allowlist (render/qa.mjs): INTENDED contacts only, each with its reason. Fields: kind (penetration | prop |
# hold | feet), a (character id / prop name), part, b (what it touches; prefix or substring), t [t0, t1] scene s, why.
QA_ALLOW = {
    "M": [{"kind": "prop", "a": "partyHat", "b": "DAD.head", "why": "the open party-hat cone sits down over the head top and hair"},
          {"kind": "prop", "a": "partyHorn", "b": "DAD.head", "why": "the horn's mouthpiece is in his mouth"},
          {"kind": "feet", "a": "DAD", "why": "Dad pops up from below the sill on a slide path; his feet are never visible behind the wall"}],
    "S": [{"kind": "prop", "a": "boxHedge", "b": "boxHedge", "why": "neighbouring hedge blocks grow into each other (one hedge line)"},
          {"kind": "feet", "a": "SIL", "why": "the dancers rise from below the sill and stand on an unseen riser; feet always behind the wall"}],
    "Q": [{"kind": "prop", "a": "cheekPuff", "b": ".head", "why": "puffed cheeks: the spheres are half sunk into the face by design"}],
    "R": [{"kind": "feet", "a": "ZOE", "why": "Zoe hops in (keyed path y arc, 48.63-48.98) and lands in loose mulch (soles ~4 cm in)"}],
    "U": [{"kind": "penetration", "a": "MOM33", "b": "chunkySofa", "why": "sitting: hips and lower back sink into the soft cushions"},
          {"kind": "penetration", "a": "DAD33", "b": "chunkySofa", "why": "sitting: hips and lower back sink into the soft cushions"}],
    "V": [{"kind": "prop", "a": "slab", "b": "slab", "why": "the island's worktop and panels are butt-jointed slabs"}],
    "W": [{"kind": "prop", "a": "fence", "b": "gableHouse", "why": "the far picket fence runs into the house corner (a join, 9 m off)"}],
}
SCENES = {
    "Q": lambda: scene("Q", [33], KITCH, chars=("DAD33", "MOM33"), performance=Q_PERF, extra={"grade": Q_GRADE, "intro": {"kind": "blurDissolve", "mix": 0.1, "blur": 0.2, "sigma": 22}, "outro": {"kind": "blurOut", "blur": 0.08, "sigma": 8}}),
    "R": lambda: scene("R", [34], PLAYR, chars=("ZOE",), performance=R_PERF, extra={"grade": R_GRADE, "intro": {"kind": "blurDissolve", "mix": 0.1, "blur": 0.15, "sigma": 22}}),
    "S": lambda: scene("S", [35], WINS, chars=("ZOE", "SILDAD", "SILMOM"), performance=S_PERF, extra={"grade": S_GRADE, "intro": {"kind": "whip", "mix": 0.05, "blur": 0.12, "length": 90}, "outro": {"kind": "blurOut", "blur": 0.12, "sigma": 14}}),
    "T": lambda: scene("T", [36], PLAYT, chars=("JACK36",), performance=T_PERF, extra={"grade": T_GRADE, "glints": T_GLINTS}),
    "U": lambda: scene("U", [37], DEN, chars=("MOM33", "DAD33"), performance=U_PERF, extra={"grade": U_GRADE}),
    "V": lambda: scene("V", [38], KDAY, chars=("MOMDAY", "KIDDAY"), performance=V_PERF, extra={"grade": V_GRADE}),
    "W": lambda: scene("W", [39], GARDEN, chars=("DADDAY", "KIDYARD"), performance=W_PERF, extra={"grade": W_GRADE}),
    "X": lambda: scene("X", [40], STREETYARD, chars=("DADDAY", "NEIGHBOR", "KIDYARD"), performance=X_PERF, extra={"grade": X_GRADE, "glints": X_GLINTS}),
    "Y": lambda: scene("Y", [41], YSKY, chars=("KIDCU", "DADDAY", "NEIGHBOR"), performance=Y_PERF, extra={"grade": Y_GRADE}),
    "P": lambda: scene("P", [31, 32], PLAYP, chars=("KEVIN", "PUFFS", "GLASSES", "KID"), performance=P_PERF, extra={"grade": P_GRADE}),
    "O": lambda: scene("O", [30], AUT, chars=("P1", "P2", "P3", "P4", "P5", "P6", "KID"), performance=O_PERF, extra={"grade": O_GRADE}),
    "N": lambda: scene("N", [25, 26, 27, 28, 29], VAL, chars=("KID", "CAMPT", "KEVIN", "P5"), performance=N_PERF, extra={"grade": N_GRADE}),
    "A": lambda: scene("A", [1, 2, 3], LANE),
    "B": lambda: scene("B", [4, 5, 6, 7, 8, 9], {**PORCH, "tracks": B_TRACKS}, chars=("KID", "MOM"), performance=B_PERF, extra={"grade": B_GRADE}),
    "C": lambda: scene("C", [10], LANE_C, chars=("KID",) + tuple(EXTRAS), performance=C_PERF, extra={"grade": C_GRADE}),
    "E": lambda: scene("E", [12], PLAY, chars=("KEVIN",), performance=E_PERF, extra={"grade": E_GRADE}),
    "F": lambda: scene("F", [13, 14, 15, 16, 17], YARD, chars=(), performance=F_PERF, extra={"grade": F_GRADE}),
    "H": lambda: scene_span("H", H_T0, H_T1, HOUSEF, {"kind": "static", "from": C19A, "lookAt": L19A, "fov": 40, "handheld": 0, "dodge": False, "moon": MOON19A, "dof": {"enabled": False}}, extra={"grade": H_GRADE}, ref_shot=19),
    "I": lambda: scene_span("I", I_T0, I_T1, LANE_I, {"kind": "static", "from": C19B, "lookAt": L19B, "fov": 40, "handheld": 0, "dodge": False, "moon": MOON19B, "dof": {"enabled": False}}, extra={"grade": H_GRADE}, ref_shot=19),
    "M": lambda: scene("M", [24], WIN, chars=("DAD",), performance=M_PERF, extra={"grade": M_GRADE}),
    "L": lambda: scene("L", [23], HOUSE_STORM, chars=("KID",), performance=L_PERF, extra={"grade": L_GRADE}),
    "K": lambda: scene("K", [22], STORM_K, chars=("KID", "KEVIN"), performance=K_PERF, extra={"grade": K_GRADE}),
    "J": lambda: scene("J", [20, 21], STORM, chars=("KID",) + tuple(f"P{i}" for i in range(1, 7)), performance=J_PERF, extra={"grade": J_GRADE}),
    "G": lambda: scene("G", [18], {**LANE_C, "roadColor": "#8c7c86", "spots": [{"from": [-1.4, 3.2, KZC + 4.5], "to": [0.0, 0.8, KZC], "intensity": 1.2, "angle": 0.3, "penumbra": 0.9, "color": "#ffd9b0"}]}, chars=("KID",) + tuple(CROWD18), performance=G_PERF, extra={"grade": C_GRADE}),
    "D": lambda: scene("D", [11], {**PORCH, "lanternX": -0.82, "pots": [-1], "potX": 0.95, "doorPanel": "tall",
                                       "shadowSpot": {"from": [0.25, 1.7, 3.6], "to": [0.03, 0.62, SZ], "intensity": 0.95, "angle": 0.11, "penumbra": 0.9, "color": "#ffe2c4"},
                                       "spots": [{"from": [-1.3, 1.6, 2.9], "to": [-0.44, 0.95, 0.95], "intensity": 1.0, "angle": 0.35, "penumbra": 0.9, "color": "#ffd9b0", "when": [D_T1, 99]},
                                                 {"from": [0.2, 1.6, 3.0], "to": [0.25, 1.3, 0.0], "intensity": 0.8, "angle": 0.35, "penumbra": 0.9, "color": "#ffc890", "when": [D_T2 + 0.05, 99]}]}, chars=("BABY", "KID"), performance=D_PERF, extra={"grade": D_GRADE}),
}

if __name__ == "__main__":
    out = HERE / "scenes"; out.mkdir(exist_ok=True)
    for name in (sys.argv[1:] or SCENES):
        sp = SCENES[name](); (out / f"{name}.json").write_text(json.dumps(sp, indent=1), encoding="utf-8")
        print(name, sp["t0"], sp["duration"], len(sp["camera"]["shots"]), "shots", len(sp["captions"]), "captions")
