"""Release gate (14 Dec, master spec sections 22 + 26): prove an upgrade did not break what already worked, and prove the
spec features work end to end.

    python -m rae.regress baseline     # render the reference suite now and keep it as the known-good look
    python -m rae.regress check        # render it again, compare frame by frame, write the regression report; exit 1 on a break
    python -m rae.regress spec         # build the spec benchmark story (cameras + gates, no full render) and assert every feature

Reference suite = the scenes that taught the engine: every BENCH_022 recreation scene (A-Y) and the VIDEO_002 village
scenes. Two stills per scene (30% and 70% of its length) at 0.3 scale. A scene that no longer renders is a BREAK; a frame
whose mean difference from the baseline is over CHANGED is listed as CHANGED with a side-by-side, for an eye to judge
(an intended improvement, such as calmer talk gestures, changes frames too). The report lands in
10_QUALITY_CONTROL/regression/REPORT.md. Run baseline again once the changes are accepted.
"""
from __future__ import annotations
import json, shutil, subprocess, sys, time
from pathlib import Path
import numpy as np
from PIL import Image

from .paths import ROOT, ENGINE, PRODUCTION

REG = ROOT / "10_QUALITY_CONTROL" / "regression"
CHANGED = 6.0  # mean absolute difference (0-255) on 90x160 thumbnails; render noise sits under 1.5
SUITE = sorted((PRODUCTION / "benchmark_jobs" / "BENCH_022" / "scenes").glob("[A-Z].json")) + sorted((PRODUCTION / "production_jobs" / "VIDEO_002" / "scenes").glob("S[0-9].json"))


def _stills(scene: Path, out: Path) -> list[Path]:
    d = json.loads(scene.read_text(encoding="utf-8")).get("duration", 3); fps = 30
    fr = [max(1, int(d * u * fps)) for u in (0.3, 0.7)]
    err = ""
    for attempt in (1, 2):  # headless Chrome can hang or drop its frame once (BENCH_022_I, 14 Dec: 900 s hang, then 17 s): retry once
        shutil.rmtree(out, ignore_errors=True)
        try:
            p = subprocess.run(["node", "render/render.mjs", "--scene", str(scene), "--stills", ",".join(map(str, fr)), "--stills-dir", str(out), "--scale", "0.3"],
                               cwd=ENGINE, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
            got = sorted(out.glob("frame_*.png"))
            if not p.returncode and len(got) >= 2: return got
            err = (p.stderr or p.stdout)[-600:]
        except subprocess.TimeoutExpired: err = "render hung for 300 s"
    raise RuntimeError(err)


def _name(scene: Path) -> str: return f"{scene.parent.parent.name}_{scene.stem}"


def baseline() -> None:
    for sc in SUITE:
        t = time.time(); _stills(sc, REG / "baseline" / _name(sc)); print(f"baseline {_name(sc)} ({time.time() - t:.0f}s)", flush=True)
    (REG / "baseline" / "taken.txt").write_text(time.strftime("%Y-%m-%d %H:%M"), encoding="utf-8")


def _thumb(p: Path) -> np.ndarray: return np.asarray(Image.open(p).convert("RGB").resize((90, 160))).astype(float)


def check() -> int:
    if not (REG / "baseline").exists(): raise SystemExit("no baseline: run python -m rae.regress baseline first")
    rows, pairs = [], []
    only = set(sys.argv[2:])  # python -m rae.regress check BENCH_022_I ...: re-check just these
    for sc in [x for x in SUITE if not only or _name(x) in only]:
        n = _name(sc); b = sorted((REG / "baseline" / n).glob("frame_*.png"))
        if not b: rows.append((n, "NEW", "-")); continue
        try: c = _stills(sc, REG / "current" / n)
        except Exception as ex: rows.append((n, "BREAK", str(ex).splitlines()[-1][:120])); continue
        diffs = [float(np.abs(_thumb(x) - _thumb(y)).mean()) for x, y in zip(b, c)]; m = max(diffs)
        st = "CHANGED" if m > CHANGED else "same"; rows.append((n, st, f"{m:.1f}"))
        if st == "CHANGED": pairs.append((n, b[diffs.index(m)], c[diffs.index(m)]))
        print(f"{st:8s} {n} {m:.1f}", flush=True)
    if pairs:  # side-by-side sheet: baseline left, now right
        ims = [(Image.open(x).convert("RGB"), Image.open(y).convert("RGB")) for _, x, y in pairs]; w, h = 160, 284
        sheet = Image.new("RGB", (w * 2 * min(4, len(ims)), h * ((len(ims) + 3) // 4)), "white")
        for i, (x, y) in enumerate(ims): sheet.paste(x.resize((w, h)), ((i % 4) * w * 2, (i // 4) * h)); sheet.paste(y.resize((w, h)), ((i % 4) * w * 2 + w, (i // 4) * h))
        sheet.save(REG / "changed_pairs.jpg", quality=85)
    breaks = [r for r in rows if r[1] == "BREAK"]
    md = ["# Library and engine regression report", "", f"Baseline taken {(REG / 'baseline' / 'taken.txt').read_text() if (REG / 'baseline' / 'taken.txt').exists() else '?'}; checked {time.strftime('%Y-%m-%d %H:%M')}.",
          f"{len(rows)} reference scenes: {sum(r[1] == 'same' for r in rows)} same, {sum(r[1] == 'CHANGED' for r in rows)} changed, {len(breaks)} broken.", "",
          "| scene | result | max diff |", "|---|---|---|", *[f"| {a} | {b} | {c} |" for a, b, c in rows], "",
          "CHANGED frames are in changed_pairs.jpg (baseline left, now right): judge them by eye. BREAK = the scene no longer renders."]
    (REG / "REPORT.md").write_text("\n".join(md), encoding="utf-8")
    print(f"report: {REG / 'REPORT.md'}")
    return 1 if breaks else 0


# ---- spec benchmark: one short story that must exercise every spec feature the engine claims ----
SPEC_STORY = PRODUCTION / "stories" / "spec_benchmark.story.json"
ACTIONS_TEST = PRODUCTION / "library_tests" / "actions_test.story.json"  # 15 Dec: action states, doors, traffic, foley


def spec() -> int:
    from . import story
    r = story.make(SPEC_STORY, render=False, profile="preview")
    jd = Path(r["job"]); S = {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in sorted((jd / "scenes").glob("S[0-9].json"))}
    shots = [(k, x) for k, s in S.items() for x in s["camera"]["shots"]]
    def has(pred): return any(pred(k, x) for k, x in shots)
    checks = {
        "lamp event (room light switched by a character)": any(s["world"].get("roomLightCues") for s in S.values()),
        "living window (sky, birds, curtains)": any(e.get("prop") == "wallWindow" and (e.get("args") or [{}])[0].get("life", True) for s in S.values() for e in s["world"].get("extras", [])),
        "background people (crowd life)": any(s.get("crowds") for s in S.values()),
        "360 orbit around the hero": has(lambda k, x: x.get("kind") == "orbit" and abs(x.get("angleTo", 0) - x.get("angleFrom", 0)) >= 300),
        "arc / truck move": has(lambda k, x: x.get("kind") == "orbit" and abs(x.get("angleTo", 0) - x.get("angleFrom", 0)) < 90) or has(lambda k, x: x.get("kind") == "dolly" and x.get("to") and x["to"][1] == x["from"][1]),
        "prop insert close-up": has(lambda k, x: x.get("intent") == "insert"),
        "interior to exterior": any(s["world"].get("template") in ("den", "classroom", "bedroom") for s in S.values()) and any(s["world"].get("template") in ("city_street", "village", "forest", "beach") for s in S.values()),
        "hands rest between talk strokes (no looping talk clip on the cast)": not any(a["clip"] == "gesture_talk" for s in S.values() for c, p in s["performance"].items() if not c.startswith("CROWD") for a in p.get("actions", [])),
        "roblox motion style (head locked, pose-to-pose)": all(s.get("motion", {}).get("style") == "roblox" for s in S.values()),
        "no head wobble or arm pumping (motion gate)": not any("wobble" in l or "drifting" in l or "pumping" in l for v in r["notes"].values() for l in v.get("motion", [])),
        "steady walk pace, no shuffles (motion gate)": not any("pace" in l or "cut onto the mark" in l for v in r["notes"].values() for l in v.get("motion", [])),
    }
    # 15 Dec: the action states, doors, traffic and wind, auto foley and the story gates, from the action library test
    from . import foley, dialogue, clarity, bible
    ra = story.make(ACTIONS_TEST, render=False, profile="preview", craft_gate=False); ja = Path(ra["job"])
    A = {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in sorted((ja / "scenes").glob("S[0-9].json"))}
    acts = [a["clip"] for s in A.values() for p in s["performance"].values() for a in p.get("actions", [])]
    keys = [k for s in A.values() for p in s["performance"].values() for k in p.get("path", [])]
    door = [k for s in A.values() for k in (s["world"].get("tracks") or {}).get("door.open", [])]
    fp = foley.plan(json.loads((ja / "production.json").read_text(encoding="utf-8")), json.loads((ja / "timeline.json").read_text(encoding="utf-8")))
    names = {e["name"] for e in fp["sfx"]}; sst = json.loads(SPEC_STORY.read_text(encoding="utf-8")); sst2 = {**sst, "cast": bible.resolve(sst["cast"])[0]}
    checks.update({
        "turn on the spot": any(k.get("turn") for k in keys),
        "stop short (halt settle)": "halt" in acts,
        "pick up and put down a prop": "pick_up" in acts and "put_down" in acts and any(e.get("hold") and e["when"][1] < 9999 for s in A.values() for e in s["world"].get("extras", [])),
        "open and close a door": "open_door" in acts and "close_door" in acts and any(v[1] == 0 for v in door[1:]) and any(v[1] == 1 for v in door),
        "door entrance and exit": any(k.get("exit") for k in keys),
        "ambient traffic and one wind": any(e.get("prop") == "toyCar" for s in A.values() for e in s["world"].get("extras", [])) and any(s["world"].get("wind") for s in A.values()),
        "auto foley (switch, door, rustle, steps, cars, set beds)": {"click", "door_open", "door_close", "rustle", "footstep", "car_pass"} <= names and len(fp["ambience"]) == len(A),
        "action test clean on the motion gate": not any(v.get("motion") for v in ra["notes"].values()),
        "dialogue reviewer and clarity check pass the spec story": dialogue.review(sst2)["ok"] and clarity.check(sst)["ok"],
    })
    gate = sum(len(v["gate"]) for v in r["notes"].values())
    md = ["# Spec benchmark", "", f"Story: {SPEC_STORY.name} -> job {jd.name}, {r['minutes']} min (cameras + gates, no render).", "",
          "| feature | result |", "|---|---|", *[f"| {k} | {'PASS' if v else 'FAIL'} |" for k, v in checks.items()], "",
          f"Gate notes: {gate} blocking line(s); motion gate: {sum(len(v.get('motion', [])) for v in r['notes'].values())}; widened/failed cameras: {sum(len(v['camera']) for v in r['notes'].values())}."]
    REG.mkdir(parents=True, exist_ok=True); (REG / "SPEC_BENCHMARK.md").write_text("\n".join(md), encoding="utf-8")
    for k, v in checks.items(): print(f"{'PASS' if v else 'FAIL'}  {k}")
    return 0 if all(checks.values()) else 1


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "check"
    if cmd == "baseline": baseline()
    elif cmd == "spec": sys.exit(spec())
    else: sys.exit(check())
