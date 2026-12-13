"""Story planner: a short story file -> a finished preview video, using only the library.

    python -m rae.story make  08_PRODUCTION/stories/<name>.story.json      # build + compile + auto cameras + gates + render
    python -m rae.story build 08_PRODUCTION/stories/<name>.story.json      # production job only (no render)

Story file (Claude writes it from the user's prompt; everything in it comes from the library):
{
  "id": "VIDEO_003", "title": "...", "slug": "bedtime-secret",
  "cast": {"RIYA": {"arch": "GIRL", "skin": "wheat", "top": "#e05a8a"}, "MOM": {"arch": "MOM"}},   # rae.cast_library archetypes
  "narrator": "VOICE_NARRATOR_THEO",                                                                 # optional
  "scenes": [
    {"id": "S1", "set": "bedroom_night",                    # rae.sets (05_WORLD_LIBRARY/scene_templates/sets.json)
     "mood": "cozy",                                        # optional override (moods.json)
     "place": {"RIYA": "bed_side", "MOM": "door"},          # set marks (or [x, y, z])
     "beats": [
       {"moment": "establish", "who": ["RIYA"], "narration": "Riya never slept before midnight."},
       {"moment": "enter", "who": ["MOM"], "to": "center"},
       {"moment": "scold", "who": ["MOM", "RIYA"], "line": "Lights off. Now.", "emotion": "stern"},
       {"moment": "refuse", "who": ["RIYA", "MOM"], "line": "Five more minutes!"}]}]
}
A beat = one moment (rae.moments) + optionally one spoken line (by who[0]) or one narration line. Optional per beat:
"dur" (no-line beats), "shot" (an auto intent or list of them, replaces the moment's shots), "expr" (face override).

Voices: the voice profiles in 07_AUDIO_LIBRARY. Without a configured ElevenLabs voice id they fall back to the free
local placeholder voice; nothing paid runs unless a profile carries a voice_id (ask Sameer before adding one).
"""
from __future__ import annotations
import json, math, subprocess, sys, time
from pathlib import Path

from .paths import ROOT, ENGINE, PRODUCTION
from . import cast_library as CL, sets as SETS, moments as MO

VOICE_BY_ARCH = {"BOY": "VOICE_THEO", "SCHOOLKID": "VOICE_THEO", "GIRL": "VOICE_MAYA", "TEEN_BOY": "VOICE_JAX", "BULLY": "VOICE_JAX", "TEEN_GIRL": "VOICE_MAYA",
                 "MOM": "VOICE_RUTH", "TEACHER": "VOICE_RUTH", "GRANDMA": "VOICE_RUTH", "DOCTOR": "VOICE_RUTH", "SHOPKEEPER": "VOICE_DEV",
                 "DAD": "VOICE_DEV", "GRANDPA": "VOICE_MAYOR", "POLICE": "VOICE_DEV", "BIG_MAN": "VOICE_MAYOR"}
SOLO = {"celebrate", "cry", "think", "scared", "shock", "sad", "phone", "look", "fall", "laugh", "establish"}
OFFSTAGE = [0, 0, -40]  # behind every set's backdrop until an entrance beat
BEAT_DUR = {"enter": 2.6, "run_away": 2.2, "establish": 2.2, "fall": 2.0, "celebrate": 2.0, "hug": 2.2}


def _facing(p, q, open_side=50):
    """Face from p toward q, but never more than `open_side` degrees off the camera side (+Z): sculpted hair hides a profile."""
    f = math.degrees(math.atan2(q[0] - p[0], q[2] - p[2]))
    return round(math.copysign(min(abs(f) * 0.5, open_side), f), 1)


def build(story_file: Path) -> Path:
    st = json.loads(Path(story_file).read_text(encoding="utf-8"))
    vid = st["id"]; jd = PRODUCTION / "production_jobs" / vid; (jd / "cast").mkdir(parents=True, exist_ok=True)
    # cast: library archetypes, recoloured per story
    cast, voices = {}, {}
    for cid, c in st["cast"].items():
        arch = c["arch"]; over = {k: v for k, v in c.items() if k not in ("arch", "voice", "skin", "top", "bottom", "hair", "name")}
        ch = CL.make(arch, cid, name=c.get("name"), skin=c.get("skin"), top=c.get("top"), bottom=c.get("bottom"), hair=c.get("hair"), **over)
        (jd / "cast" / f"{cid}.json").write_text(json.dumps(ch, indent=1), encoding="utf-8")
        cast[cid] = ch; voices[cid] = c.get("voice") or VOICE_BY_ARCH.get(arch, "VOICE_DEV")
    if st.get("narrator", "VOICE_NARRATOR_THEO"): voices["NARRATOR"] = st.get("narrator", "VOICE_NARRATOR_THEO")
    scenes, beats = {}, []
    for sc in st["scenes"]:
        sid = sc["id"]; S = SETS.load()[sc["set"]]
        world, grade, mood = SETS.world(sc["set"])
        if sc.get("mood"):
            moods = json.loads(SETS.MOODS_FILE.read_text(encoding="utf8")); mood = sc["mood"]; grade = {**grade, **moods[mood].get("grade", {})}
        scenes[sid] = {"world": world, "grade": {**grade, **sc.get("grade", {})}, "mood": mood}
        marks = S["marks"]; free = [m for m in marks.values()]
        mark = lambda m: (marks[m]["at"] if isinstance(m, str) else m)
        BIG = {"celebrate", "wave", "argue", "fall", "scared", "shock"}  # moments that swing the actor's arms wide (hug/high five meet a partner)
        roomy = {b["who"][0] for b in sc["beats"] if b.get("moment") in BIG and b.get("who")}
        # where each person wants to be: an entrance's destination, else their placed mark, else the next unused set mark
        want = {}
        for b in sc["beats"]:
            if b.get("moment") == "enter" and b.get("to") and b["who"][0] not in want: want[b["who"][0]] = mark(b["to"])
        for cid, m in (sc.get("place") or {}).items(): want.setdefault(cid, mark(m))
        for b in sc["beats"]:
            for cid in b.get("who", []):
                if cid not in want:
                    taken = [tuple(p) for p in want.values()]
                    want[cid] = next((m["at"] for m in free if tuple(m["at"]) not in taken), [len(want) * 1.6 - 0.8, 0, 0.3])
        pairs = {tuple(b["who"][:2]) for b in sc["beats"] if len(b.get("who", [])) > 1}
        spots = SETS.place_joint(sc["set"], want, roomy, pairs)  # the whole cast placed together (rules in sets.place_joint)
        pos = {c: list(p) for c, p in spots.items()}
        entering = {}
        # an entrance walks toward the camera side (+Z), never away from it, and around people; when the set allows only a
        # walk away from the camera they pop in on their spot instead
        for j, b in enumerate(sc["beats"]):
            if b.get("moment") == "enter" and b.get("to"):
                c0 = b["who"][0]; dest = spots[c0]; b["_dest"] = dest
                others = [q for o, q in spots.items() if o != c0]
                st0 = SETS.entrance(sc["set"], dest, others)
                if st0 is None: b["_no_walk"] = True; st0 = dest
                pos[c0] = st0; entering[c0] = list(st0)
        first = True; done_enter = set()
        for k, b in enumerate(sc["beats"]):
            who = b.get("who") or list(pos)[:1]
            m = MO.build(b.get("moment", "say"), who, alt=k, **({"size": b["size"]} if b.get("size") else {}), **({"item": b["item"]} if b.get("item") else {}))
            perf = m["performance"]
            for cid in who: perf.setdefault(cid, {})
            if first:  # everyone in the scene gets a mark, a facing and their stage scale on the scene's first beat
                for cid, p in pos.items():
                    others = [q for o, q in pos.items() if o != cid and o not in entering]
                    off = cid in entering and not (b.get("moment") == "enter" and who[0] == cid)
                    perf.setdefault(cid, {}).update({"at": OFFSTAGE if off else p, "facing": _facing(p, others[0]) if others else 0, "scale": cast[cid]["stage"]["scale"]})
                first = False
            if b.get("moment") == "enter" and who[0] in entering and k > 0:  # pops in on this beat's cut at the entrance spot
                perf[who[0]].update({"appear": True, "at": entering[who[0]]})
            # a solo moment plays to the camera side, a little toward the nearest person (facing them puts them in the shot)
            if len(who) == 1 and b.get("moment") in SOLO:
                near = min((q for o, q in pos.items() if o != who[0] and o not in entering or o in done_enter), key=lambda q: math.hypot(q[0] - pos[who[0]][0], q[2] - pos[who[0]][2]), default=None)
                perf[who[0]].setdefault("facing", round(_facing(pos[who[0]], near) * 0.3, 1) if near else 0)
            if b.get("moment") == "enter": done_enter.add(who[0])
            # dialogue turns: the two people in the beat face each other (opened toward the camera side)
            if len(who) >= 2 and b.get("moment") not in MO.MOVES:
                a_, b_ = who[0], who[1]
                perf[a_].setdefault("facing", _facing(pos[a_], pos[b_])); perf[b_].setdefault("facing", _facing(pos[b_], pos[a_]))
            if b.get("_no_walk"): perf[who[0]].setdefault("actions", []).append({"clip": "wave", "at": 0.3, "dur": 1.2}); perf[who[0]]["facing"] = _facing(pos[who[0]], next((q for o, q in pos.items() if o != who[0]), [0, 0, 5]))
            if b.get("moment") in MO.MOVES and not b.get("_no_walk"):
                c0 = who[0]; dest = mark(b["to"]) if b.get("to") else [pos[c0][0] + 4, pos[c0][1], pos[c0][2] - 4]
                if b.get("to"): dest = b.get("_dest") or SETS.snap(sc["set"], dest, [q for o, q in pos.items() if o != c0], gap=1.5, roomy=c0 in roomy)  # arrivals stop 1.5 m short (swinging arms); a run off-set keeps its exit point
                d = BEAT_DUR.get(b["moment"], 2.0)
                face_to = next((pos[o] for o in pos if o != c0), None)
                perf[c0]["walk_to"] = {"at": list(dest), "dur": round(d * (0.6 if b["moment"] == "enter" else 0.8), 2), "gait": MO.MOVES[b["moment"]], **({"facing": _facing(dest, face_to)} if face_to else {})}  # an entrance arrives with 40% left to turn and read
                pos[c0] = list(dest)
            if b.get("expr"): perf[who[0]]["expr"] = b["expr"]
            beat = {"id": f"{sid}_{k + 1:02d}", "scene": sid, "performance": perf}
            shots = b.get("shot") or m["shots"]; shots = shots if isinstance(shots, list) else [shots]
            beat["shots"] = [s if "auto" in s else {"auto": s} for s in shots]
            if b.get("line"): beat["line"] = {"speaker": who[0], "text": b["line"], **({"emotion": b["emotion"]} if b.get("emotion") else {})}; beat["min_dur"] = BEAT_DUR.get(b.get("moment"), 1.6); beat["addressee"] = who[1] if len(who) > 1 else None
            elif b.get("narration"): beat["narration"] = b["narration"]; beat["min_dur"] = BEAT_DUR.get(b.get("moment"), 1.6)
            else: beat["dur"] = b.get("dur", BEAT_DUR.get(b.get("moment"), 1.8))
            for key in ("highlight", "emphasis"):
                if b.get(key): beat[key] = b[key]
            beats.append(beat)
    prod = {"id": vid, "title": st.get("title", vid), "slug": st.get("slug", vid.lower()), "fps": 30, "width": 1080, "height": 1920,
            "cast": list(cast), "voices": voices, "scenes": scenes, "beats": beats, "lead_in": 0.1, "tail": 0.4,
            "sound": st.get("sound", {}), "metadata": st.get("metadata", {"description": st.get("title", "")}), "story_file": str(story_file)}
    (jd / "production.json").write_text(json.dumps(prod, indent=1), encoding="utf-8")
    return jd


def _node(args, log):
    t = time.time(); p = subprocess.run(["node", *args], cwd=ENGINE, capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = p.stdout + p.stderr; log.write(out); log.flush(); return p.returncode, out, round(time.time() - t, 1)


def make(story_file: Path, render: bool = True) -> dict:
    """The whole chain. Every stage is timed into <job>/make_log.txt; a crash stops it, gate notes do not."""
    from . import compiler, produce
    T0 = time.time(); jd = build(story_file); log = open(jd / "make_log.txt", "w", encoding="utf-8")
    stamp = lambda s: (print(f"[{time.time() - T0:6.0f}s] {s}", flush=True), log.write(f"[{time.time() - T0:6.0f}s] {s}\n"), log.flush())
    stamp(f"built job {jd.name}")
    tl = compiler.compile_job(jd); stamp(f"compiled: {len(tl['scenes'])} scenes, {tl['total_duration']} s")
    notes = {}
    for sc in tl["scenes"]:
        rc, out, dt = _node(["render/autoframe.mjs", "--scene", sc["file"]], log)
        if rc == 2: raise RuntimeError(f"autoframe crashed on {sc['scene']}:\n{out[-1500:]}")
        probs = [l for l in out.splitlines() if l.startswith(("FAIL", "WIDER"))]
        rc2, out2, dt2 = _node(["render/shotcheck.mjs", "--scene", sc["file"], "--look"], log)
        blocks = [l for l in out2.splitlines() if l.startswith("BLOCK")]
        notes[sc["scene"]] = {"camera": probs, "gate": blocks}
        stamp(f"{sc['scene']}: cameras {dt}s ({len(probs)} widened/failed), gate {dt2}s ({len(blocks)} blocking)")
    (jd / "gate_notes.json").write_text(json.dumps(notes, indent=1), encoding="utf-8")
    if render:
        r = subprocess.run([sys.executable, "-m", "rae.produce", jd.name, "--preview", "--skip-compile"], cwd=ROOT / "12_AUTOMATION" / "python", capture_output=True, text=True, encoding="utf-8", errors="replace")
        log.write(r.stdout + r.stderr)
        if r.returncode: raise RuntimeError(f"produce failed:\n{r.stderr[-2000:]}")
        stamp("rendered preview")
    stamp("done"); log.close()
    return {"job": str(jd), "minutes": round((time.time() - T0) / 60, 1), "notes": notes}


if __name__ == "__main__":
    cmd, f = sys.argv[1], Path(sys.argv[2])
    if cmd == "build": print(build(f))
    elif cmd == "make": print(json.dumps(make(f, render="--no-render" not in sys.argv), indent=1))
