"""Hair lab: one head per sculpted style in a row (front close-up, 3/4, back), to judge hair up close.
Run: python build_hair_test.py -> scenes/hair_test.json; stills 15,45,... one per shot (1 s each)."""
import json, sys, copy, importlib.util
from pathlib import Path
HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location("v2", HERE.parent / "production_jobs/VIDEO_002/build_scenes.py")
v2 = importlib.util.module_from_spec(spec); sys.argv = ["x", "--no-build"]; spec.loader.exec_module(v2)
STYLES = [("H1", {"style": "crop", "color": "#30221a"}), ("H2", {"style": "bowl", "color": "#b5521e"}), ("H3", {"style": "long", "color": "#3a281d"}),
          ("H4", {"style": "bob", "color": "#5a3a22"}), ("H5", {"style": "ponytail", "color": "#2a1d15"})]
chars, perf, shots = [], {}, []
def rel(cid, part, off): return {"rel": f"{cid}.{part}", "offset": off, "frame": "world"}
for i, (cid, hair) in enumerate(STYLES):
    c = copy.deepcopy(v2.ARJUN); c["id"] = cid; c["name"] = cid; c["hair"] = hair; chars.append(c)
    perf[cid] = {"path": [{"t": 0, "at": [i * 2.0, 0, 0], "facing": 0}], "face": [{"t": 0, "expr": "smile"}], "noAutoListen": True}
    for k, off in enumerate([[0, 0.05, 1.2], [0.95, 0.15, 0.75], [-0.4, 0.25, -1.2]]):
        t = i * 3 + k
        shots.append({"start": t, "end": t + 1, "kind": "static", "from": rel(cid, "head", off), "lookAt": rel(cid, "head", [0, 0, 0]), "fov": 30, "handheld": 0, "dof": {"enabled": False}})
scene = {"id": "hair_test", "fps": 30, "width": 1080, "height": 1920, "duration": len(shots), "world": {"template": "studio", "lighting": "interior"},
         "grade": {}, "characters": chars, "performance": perf, "camera": {"shots": shots}}
json.dump(scene, open(HERE / "scenes/hair_test.json", "w"), indent=1); print("ok", len(shots))
