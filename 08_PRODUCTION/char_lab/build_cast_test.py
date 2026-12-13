"""Toy-character lab: one studio scene with close-ups, hands, bent limbs and full bodies, to judge the cast up close.
Run: python build_cast_test.py  ->  scenes/cast_test.json (render stills 15,45,75,...: one per shot, 1 s each)."""
import json, sys, importlib.util
from pathlib import Path
HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location("v2", HERE.parent / "production_jobs/VIDEO_002/build_scenes.py")
v2 = importlib.util.module_from_spec(spec); sys.argv = ["x", "--no-build"]; spec.loader.exec_module(v2)
KID = json.load(open(HERE.parent / "benchmark_jobs/BENCH_022/cast.json"))["KID"]

def rel(cid, part, off): return {"rel": f"{cid}.{part}", "offset": off, "frame": "world"}
def shot(i, cid, part, dist, fov, hands=None, side=0.0, up=0.0):
    s = {"start": i, "end": i + 1, "kind": "static", "from": rel(cid, part, [side, up, dist]), "lookAt": rel(cid, part, [0, 0, 0]), "fov": fov, "handheld": 0, "dof": {"enabled": False}}
    if hands: s["hands"] = hands
    return s

chars = [v2.ARJUN, v2.MEERA, KID]
perf = {
    "ARJUN": {"scale": 0.92, "path": [{"t": 0, "at": [-1.4, 0, 0], "facing": 0}], "face": [{"t": 0, "expr": "surprised", "intensity": 0.8}], "noAutoListen": True,
              "actions": [{"clip": "point_up", "start": 0, "end": 12, "params": {"side": "R"}}]},
    "MEERA": {"scale": 1.2, "path": [{"t": 0, "at": [0, 0, -0.3], "facing": 0}], "face": [{"t": 0, "expr": "smile"}], "noAutoListen": True,
              "actions": [{"clip": "cross_arms", "start": 0, "end": 12}]},
    "KID": {"scale": 0.92, "path": [{"t": 0, "at": [1.4, 0, 0], "facing": -20}], "face": [{"t": 0, "expr": "happy"}], "noAutoListen": True,
            "actions": [{"clip": "wave", "start": 0, "end": 5.9, "params": {"side": "R"}}, {"clip": "push_out", "start": 6, "end": 9, "params": {"flex": 88, "bend": 4, "abduct": 0}}]},
}
shots = [
    shot(0, "ARJUN", "head", 1.1, 28),
    shot(1, "ARJUN", "chest", 2.6, 34),
    shot(2, "MEERA", "head", 1.3, 28),
    shot(3, "MEERA", "chest", 1.6, 34, hands="claw", side=0.6),
    shot(4, "ARJUN", "handR", 0.55, 30, hands="claw", side=0.25),
    shot(5, "KID", "chest", 2.4, 34, side=-0.5),
    shot(6, "KID", "handR", 0.12, 34, hands="claw", side=-0.85, up=0.05),
    {"start": 7, "end": 8, "kind": "static", "from": [0, 1.3, 5.2], "lookAt": [0, 0.9, 0], "fov": 34, "handheld": 0, "dof": {"enabled": False}},
    shot(8, "ARJUN", "head", 0.8, 30, side=0.85, up=0.15),
    shot(9, "ARJUN", "head", -1.1, 30, side=-0.3, up=0.2),
    shot(10, "MEERA", "head", 0.6, 30, side=-1.0, up=0.1),
    shot(11, "MEERA", "head", -1.2, 30, side=0.4, up=0.25),
]
scene = {"id": "cast_test", "fps": 30, "width": 1080, "height": 1920, "duration": 12, "world": {"template": "studio", "lighting": "interior"},
         "grade": {}, "characters": chars, "performance": perf, "camera": {"shots": shots}}
(HERE / "scenes").mkdir(exist_ok=True)
json.dump(scene, open(HERE / "scenes/cast_test.json", "w"), indent=1)
print("ok")
