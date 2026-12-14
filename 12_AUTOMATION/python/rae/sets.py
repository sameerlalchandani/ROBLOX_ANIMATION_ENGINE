"""Set library: ready worlds (05_WORLD_LIBRARY/scene_templates/sets.json) and the test that gates them.

    python -m rae.sets list
    python -m rae.sets test bedroom_day [BOY MOM]   # writes 08_PRODUCTION/library_tests/sets/<set>.json (intent-only shots)

Then, from 12_AUTOMATION/engine:
    node render/autoframe.mjs --scene <that json>             # cameras found automatically
    node render/shotcheck.mjs --scene <that json> --look      # faces, clutter, exposure against the set's mood
A set enters the library only when its test scene passes both with no hand-placed camera.
"""
from __future__ import annotations
import json, math, sys
from pathlib import Path
from copy import deepcopy

from .paths import ROOT, WORLDS
from . import cast_library as CL

SETS_FILE = WORLDS / "scene_templates" / "sets.json"
MOODS_FILE = WORLDS / "lighting_presets" / "moods.json"
TESTS = ROOT / "08_PRODUCTION" / "library_tests" / "sets"


def load() -> dict:
    return {k: v for k, v in json.loads(SETS_FILE.read_text(encoding="utf8")).items() if not k.startswith("_")}


def world(name: str) -> tuple[dict, dict, str]:
    """(world spec, grade, mood) for a set: the set's grade layered over its mood's grade."""
    sets = load()
    if name not in sets: raise KeyError(f"unknown set {name!r}; have {sorted(sets)}")
    st = sets[name]; moods = json.loads(MOODS_FILE.read_text(encoding="utf8"))
    return deepcopy(st["world"]), {**moods[st["mood"]].get("grade", {}), **st.get("grade", {})}, st["mood"]


def test_scene(name: str, a: str = "BOY", b: str = "MOM") -> dict:
    """Two library characters on the set's first two marks, facing each other, talking; six intent-only shots."""
    st = load()[name]; w, g, mood = world(name)
    marks = list(st["marks"].values())
    m1, m2 = marks[0], marks[1] if len(marks) > 1 else {"at": [marks[0]["at"][0] + 1.2, 0, marks[0]["at"][2]], "facing": 0}
    A, B = CL.make(a, a), CL.make(b, b)
    # talk staging (RULES: dialogue opens toward the lens): face each other, but never more than 50 degrees off the open side
    # of the set (+Z), or the sculpted hair hides the face from every camera on that side
    def toward(p, q): f = math.degrees(math.atan2(q[0] - p[0], q[2] - p[2])); return round(math.copysign(min(abs(f) * 0.5, 50), f), 1)
    m1 = {**m1, "facing": toward(m1["at"], m2["at"])}; m2 = {**m2, "facing": toward(m2["at"], m1["at"])}
    perf = {
        a: {"scale": A["stage"]["scale"], "path": [{"t": 0, "at": m1["at"], "facing": m1["facing"]}], "face": [{"t": 0, "expr": "happy"}, {"t": 4, "expr": "surprised"}],
            "gaze": [{"t": 0.3, "target": b}], "actions": [{"clip": "gesture_talk", "start": 0.5, "end": 3.0}]},
        b: {"scale": B["stage"]["scale"], "path": [{"t": 0, "at": m2["at"], "facing": m2["facing"]}], "face": [{"t": 0, "expr": "smile"}, {"t": 5, "expr": "joy"}],
            "gaze": [{"t": 0.3, "target": a}], "actions": [{"clip": "open_palms", "start": 3.2, "end": 5.5}]},
    }
    shot = lambda s, e, **k: {"start": s, "end": e, "auto": k}
    shots = [shot(0, 1.5, subject=a, size="wide"), shot(1.5, 3, subject=a, size="medium", move="push"), shot(3, 4.5, subject=b, size="close", move="push"),
             shot(4.5, 6, subject=a, size="two", **{"with": b}), shot(6, 7.5, subject=b, size="ots", **{"with": a}), shot(7.5, 9, subject=a, size="close", angle="low")]
    return {"id": f"SETTEST_{name}", "fps": 30, "width": 1080, "height": 1920, "duration": 9.0, "mood": mood, "world": w, "grade": g,
            "characters": [A, B], "performance": perf, "camera": {"shots": shots}}


def preview_scene(name: str) -> dict:
    """Set look-test: the test cast on its marks, three fixed cameras (front wide, three-quarter, reverse), 3 s. Stills only.
    "set:mood" previews the set under another mood (its grade over the set's, its face light, its exposure band)."""
    name, _, mood = name.partition(":")
    sc = test_scene(name); w = sc["world"]
    if mood:
        moods = json.loads(MOODS_FILE.read_text(encoding="utf8")); sc["mood"] = mood; sc["grade"] = {**sc["grade"], **moods[mood].get("grade", {})}
        for k, v in moods[mood].get("world", {}).items(): w[k] = v
        sc["id"] += "_" + mood
    zmax = (w.get("backZ", -3) + w.get("depth", 8) - 0.6) if w.get("template") == "den" else 6.5
    z = min(5.5, zmax); y0 = sc["characters"] and 0
    sc["duration"] = 3.0
    sc["camera"] = {"shots": [
        {"start": 0, "end": 1, "kind": "static", "from": [0, 1.7, z], "lookAt": [0, 0.9, -1.0], "fov": 46},
        {"start": 1, "end": 2, "kind": "static", "from": [z * 0.55, 1.3, z * 0.7], "lookAt": [0, 0.8, -0.5], "fov": 42},
        {"start": 2, "end": 3, "kind": "static", "from": [-z * 0.5, 1.5, z * 0.6], "lookAt": [0.3, 0.9, -1.5], "fov": 46}]}
    for pf in sc["performance"].values(): pf["actions"] = []
    return sc


FREE_FILE = WORLDS / "scene_templates" / "free_floor.json"


def free_floor(names: list[str] | None = None, r: float = 0.42, tag: str = "") -> dict:
    """Compute (node render/freefloor.mjs) and store the standable floor grid of each set."""
    import subprocess, tempfile
    from .paths import ENGINE
    have = json.loads(FREE_FILE.read_text(encoding="utf8")) if FREE_FILE.exists() else {}
    for n in names or list(load()):
        w, _, _ = world(n); tf = Path(tempfile.gettempdir()) / f"ff_{n}.json"; tf.write_text(json.dumps(w), encoding="utf8")
        p = subprocess.run(["node", "render/freefloor.mjs", "--world", str(tf), "--r", str(r)], cwd=ENGINE, capture_output=True, text=True, timeout=300)
        line = [l for l in p.stdout.splitlines() if l.startswith('{"free"')]
        if not line: raise RuntimeError(f"freefloor failed on {n}: {p.stderr[-800:]}")
        have[n + tag] = json.loads(line[-1])["free"]; print(f"{n + tag:22s} {len(have[n + tag])} free points")
    FREE_FILE.write_text(json.dumps(have), encoding="utf8"); return have


def seg_clear(a, b, others, r: float = 1.0) -> bool:
    """True when the straight walk a->b passes at least r from every standing person (floor plane)."""
    ax, az, bx, bz = a[0], a[2], b[0], b[2]; dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz or 1e-9
    for o in others:
        t = max(0.0, min(1.0, ((o[0] - ax) * dx + (o[2] - az) * dz) / L2)); px, pz = ax + t * dx, az + t * dz
        if (o[0] - px) ** 2 + (o[2] - pz) ** 2 < r * r: return False
    return True


def entrance(name: str, dest, others, min_len: float = 1.8, max_len: float = 3.5):
    """Where an entrance starts: standable, behind the destination (it walks toward the camera side), 1.8-3.5 m away,
    and a straight walk that never brushes past anyone. Closest to 'behind and to one side' wins."""
    pts = json.loads(FREE_FILE.read_text(encoding="utf8")).get(name) if FREE_FILE.exists() else None
    if not pts: return [dest[0] + 1.6, dest[1], dest[2] - 2.2]
    d = lambda q: math.hypot(q[0] - dest[0], q[2] - dest[2])
    front = lambda q, o: abs(q[0] - o[0]) < 1.1 and abs(q[2] - o[2]) > 0.3  # nobody lined up in depth: one hides the other  # never start (pop in) between someone and the camera
    ok = [q for q in pts if min_len <= d(q) <= max_len and seg_clear(q, dest, others) and all(math.hypot(q[0] - o[0], q[2] - o[2]) > 1.0 and not front(q, o) for o in others)]
    if not ok: return None
    # prefer coming from behind (more -Z) and a diagonal over a straight line of sight
    best = min(ok, key=lambda q: (q[2] - dest[2]) * 1.0 + abs(abs(q[0] - dest[0]) - 1.2) * 0.6)
    return None if best[2] > dest[2] + 0.3 else list(best)  # only a walk away from the camera is possible: no walk (None)


def life_crowd(name: str, life: dict, avoid, seed: int = 3) -> list[dict]:
    """Background extras for a living set (14 Dec). life = {count, zone: [x0, x1, z0, z1], kidRatio, do: chat|idle|browse}.
    Spots: free floor inside the zone, 1.8 m from every cast spot or entrance, 1.1-1.8 m from each other; chatting pairs
    face each other (opened toward the camera side). Actions repeat for a minute, staggered, so they never move in step."""
    fm = json.loads(FREE_FILE.read_text(encoding="utf8")) if FREE_FILE.exists() else {}
    x0, x1, z0, z1 = life["zone"]; d = lambda a, b: math.hypot(a[0] - b[0], a[2] - b[2])
    pts = [q for q in fm.get(name, []) if x0 <= q[0] <= x1 and z0 <= q[2] <= z1 and all(d(q, o) >= 1.8 for o in avoid)]
    pts.sort(key=lambda q: (q[2], abs(q[0] - (x0 + x1) / 2)))  # deepest in the room first: background, not foreground
    out = []
    for q in pts:
        if len(out) == life.get("count", 1): break
        if all(1.1 <= d(q, o) for o in out) and (not out or d(q, out[0]) <= 1.8): out.append(q)
    if not out: return []
    n = len(out)
    if life.get("do") == "chat" and n > 1:
        f = [math.degrees(math.atan2(out[1 - i][0] - out[i][0], out[1 - i][2] - out[i][2])) for i in range(2)] + [0] * (n - 2)
        facings = [round(math.copysign(min(abs(a), 70), a) * 0.85, 1) for a in f]
    else: facings = [round((-1) ** i * 25, 1) for i in range(n)]
    do = life.get("do", "idle") if not (life.get("do") == "chat" and n < 2) else "idle"  # nobody to chat with: they idle
    clips = {"chat": ["gesture_talk", "nod", "laugh", "gesture_talk"], "idle": ["look_around", "nod"], "browse": ["look_around", "thinking"]}[do]
    acts = [{"clip": clips[i % len(clips)], "start": round(0.4 + i * 2.6, 2), "end": round(0.4 + i * 2.6 + 1.6, 2)} for i in range(24)]
    return [{"count": n, "seed": seed, "points": out, "facings": facings, "kidRatio": life.get("kidRatio", 0.5), "actions": acts, "stagger": 0.8, "actionShare": 1.0,
             **({"kidHeight": [0.9, 0.98]} if life.get("kidRatio", 0) >= 1 else {})}]


def place_joint(name: str, want: dict, roomy=(), pairs=(), k: int = 36) -> dict:
    """Stand the whole cast at once. want {id: [x,y,z]} (their marks); pairs = people who talk to each other.
    Hard: standable (roomy map for big arm moves), 1.4 m apart, nobody lined up in depth (|dx| < 1.1 with |dz| > 0.3).
    Soft: near their marks; talking pairs 1.5-2.4 m apart. Exhaustive over each person's k nearest points (3 people: ~47k)."""
    import itertools
    fm = json.loads(FREE_FILE.read_text(encoding="utf8")) if FREE_FILE.exists() else {}
    ids = list(want); d = lambda a, b: math.hypot(a[0] - b[0], a[2] - b[2])
    cand = {}
    for c in ids:
        pts = (fm.get(name + "@roomy") if c in roomy else None) or fm.get(name) or [want[c]]
        cand[c] = sorted(pts, key=lambda q: d(q, want[c]))[:k if len(ids) <= 3 else 14]
    pairset = {frozenset(p) for p in pairs}
    best, bs = None, 1e9
    for combo in itertools.product(*(cand[c] for c in ids)):
        sc = sum(d(q, want[c]) for c, q in zip(ids, combo))
        if sc >= bs: continue
        ok = True
        for (i, a), (j, b) in itertools.combinations(enumerate(combo), 2):
            dd = d(a, b)
            if dd < 1.4 or (abs(a[0] - b[0]) < 1.1 and abs(a[2] - b[2]) > 0.3): ok = False; break
            if frozenset((ids[i], ids[j])) in pairset and dd > 2.4: sc += (dd - 2.4) * 3
        if ok and sc < bs: best, bs = combo, sc
    if best is None:  # nothing satisfies the hard rules: fall back to one at a time
        out = {}
        for c in ids: out[c] = snap(name, want[c], list(out.values()))
        return out
    return {c: list(q) for c, q in zip(ids, best)}


def snap(name: str, p, others=(), gap: float = 1.25, roomy: bool = False, near=None, near_max: float = 2.3):
    """Nearest standable point to p in a set, at least `gap` from every point in others (falls back to p if no map)."""
    if not FREE_FILE.exists(): return list(p)
    fm = json.loads(FREE_FILE.read_text(encoding="utf8")); pts = (fm.get(name + "@roomy") if roomy else None) or fm.get(name)  # roomy: 0.75 m clear, for big arm moves
    if not pts: return list(p)
    d2 = lambda a, b: (a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2
    # never stand between someone and the camera side (+Z): no point within 1.1 m sideways and in front of a person
    front = lambda q, o: abs(q[0] - o[0]) < 1.1 and abs(q[2] - o[2]) > 0.3  # nobody lined up in depth: one hides the other
    sp = lambda q: all(d2(q, o) >= gap * gap for o in others); nf = lambda q: all(not front(q, o) for o in others)
    nr = lambda q: near is None or d2(q, near) <= near_max * near_max  # a partner they are about to talk to stays within reach
    nr2 = lambda q: near is None or d2(q, near) <= (near_max + 1.0) ** 2
    # never line people up in depth (one hides the other) before giving up reach; reach relaxes by 1 m first
    ok = [q for q in pts if sp(q) and nf(q) and nr(q)] or [q for q in pts if sp(q) and nf(q) and nr2(q)] or [q for q in pts if sp(q) and nf(q)] or [q for q in pts if sp(q)] or pts
    return list(min(ok, key=lambda q: d2(q, p)))


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "list"
    if cmd == "list":
        for k, v in load().items(): print(f"{k:16s} {v['mood']:7s} {v['desc']}")
    elif cmd == "free":
        free_floor(sys.argv[2:] or None); free_floor(sys.argv[2:] or None, r=0.75, tag="@roomy")
    elif cmd == "preview":
        for name in sys.argv[2:]:
            out = TESTS / "preview" / f"{name.replace(':', '__')}.json"; out.parent.mkdir(parents=True, exist_ok=True); out.write_text(json.dumps(preview_scene(name), indent=1), encoding="utf8"); print(out)
    elif cmd == "test":
        name = sys.argv[2]; who = sys.argv[3:5] or ["BOY", "MOM"]
        sc = test_scene(name, *who); TESTS.mkdir(parents=True, exist_ok=True)
        out = TESTS / f"{name}.json"; out.write_text(json.dumps(sc, indent=1), encoding="utf8"); print(out)
