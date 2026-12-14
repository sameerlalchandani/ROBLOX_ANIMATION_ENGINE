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
import json, math, shutil, subprocess, sys, time
from pathlib import Path

from .paths import ROOT, ENGINE, PRODUCTION, RENDERING
from . import cast_library as CL, sets as SETS, moments as MO, enhancements as EN

VOICE_BY_ARCH = {"BOY": "VOICE_THEO", "SCHOOLKID": "VOICE_THEO", "GIRL": "VOICE_MAYA", "TEEN_BOY": "VOICE_JAX", "BULLY": "VOICE_JAX", "TEEN_GIRL": "VOICE_MAYA",
                 "MOM": "VOICE_RUTH", "TEACHER": "VOICE_RUTH", "GRANDMA": "VOICE_RUTH", "DOCTOR": "VOICE_RUTH", "SHOPKEEPER": "VOICE_DEV",
                 "DAD": "VOICE_DEV", "GRANDPA": "VOICE_MAYOR", "POLICE": "VOICE_DEV", "BIG_MAN": "VOICE_MAYOR"}
SOLO = {"celebrate", "cry", "think", "scared", "shock", "sad", "phone", "look", "fall", "laugh", "establish"}
OFFSTAGE = [0, 0, -40]  # behind every set's backdrop until an entrance beat
BEAT_DUR = {"enter": 2.6, "leave": 2.4, "run_away": 2.2, "establish": 2.2, "fall": 2.0, "celebrate": 2.0, "hug": 2.2,
            "pick_up": 1.9, "put_down": 1.9, "open_door": 1.9, "close_door": 1.5, "turn": 1.2, "stop": 2.0}


def _switch_side(b, pf, sw):
    """'L' or 'R': which hand is on the wall switch's side, from where the actor stands and faces at the flick."""
    if not sw or not b.get("_flick_at"): return None
    p, f = b["_flick_at"]; f = math.radians(f); fx, fz = math.sin(f), math.cos(f)
    return "R" if (sw[0] - p[0]) * -fz + (sw[2] - p[2]) * fx > 0 else "L"


def _toward(p, q):
    """Raw facing from p to q (no camera-side limit): reaching for a prop or a door handle means facing it."""
    return round(math.degrees(math.atan2(q[0] - p[0], q[-1] - p[-1])), 1)  # q may be a floor point [x, z]


def _facing(p, q, open_side=50):
    """Face from p toward q, but never more than `open_side` degrees off the camera side (+Z): sculpted hair hides a profile."""
    f = math.degrees(math.atan2(q[0] - p[0], q[2] - p[2]))
    return round(math.copysign(min(abs(f) * 0.5, open_side), f), 1)


def build(story_file: Path) -> Path:
    st = json.loads(Path(story_file).read_text(encoding="utf-8"))
    vid = st["id"]; jd = PRODUCTION / "production_jobs" / vid; (jd / "cast").mkdir(parents=True, exist_ok=True)
    ON = set(EN.active(st))  # 15 Dec: the enhancements switch (rae.enhancements); off = the plain library result
    roblox = "motion_roblox" in ON and st.get("motion_style", "roblox") == "roblox"
    # cast: library archetypes, recoloured per story
    cast, voices = {}, {}
    from . import bible
    bcast, bnotes = bible.resolve(st["cast"])  # 15 Dec: a known character keeps their bible look (costume versions); notes, never silent changes
    for m in bnotes: print(f"bible: {m}", flush=True)
    for cid, c in bcast.items():
        arch = c["arch"]; over = {k: v for k, v in c.items() if k not in ("arch", "voice", "skin", "top", "bottom", "hair", "name", "speech", "personality", "costume")}
        ch = CL.make(arch, cid, name=c.get("name"), skin=c.get("skin"), top=c.get("top"), bottom=c.get("bottom"), hair=c.get("hair"), **over)
        (jd / "cast" / f"{cid}.json").write_text(json.dumps(ch, indent=1), encoding="utf-8")
        cast[cid] = ch; voices[cid] = c.get("voice") or VOICE_BY_ARCH.get(arch, "VOICE_DEV")
    if st.get("narrator", "VOICE_NARRATOR_THEO"): voices["NARRATOR"] = st.get("narrator", "VOICE_NARRATOR_THEO")
    scenes, beats = {}, []
    for sc in st["scenes"]:
        sid = sc["id"]; S = dict(SETS.load()[sc["set"]])
        world, grade, mood = SETS.world(sc["set"])
        if "ambient_world" not in ON: world.pop("wind", None); world.pop("traffic", None)
        if "set_doors" not in ON: world["extras"] = [e for e in world.get("extras", []) if e["prop"] not in ("roomDoor", "wallSwitch")]; S.pop("door", None)
        if sc.get("mood"):
            moods = json.loads(SETS.MOODS_FILE.read_text(encoding="utf8")); mood = sc["mood"]; grade = {**grade, **moods[mood].get("grade", {})}
        scenes[sid] = {"world": world, "grade": {**grade, **sc.get("grade", {})}, "mood": mood, "set": sc["set"]}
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
                if b.get("door") and "set_doors" in ON:  # 15 Dec: in through the set's door (plain mode: a plain entrance), which is already open on the cut
                    if not S.get("door"): raise ValueError(f"{sid}: set {sc['set']} has no door (beat {j + 1})")
                    st0 = list(S["door"]["inside"]); b["_door"] = True
                if st0 is None: b["_no_walk"] = True; st0 = dest
                pos[c0] = st0; entering[c0] = list(st0)
        # story props: scene objects (clues) set down on the furniture under them; show/hide on a beat (1-based in the scene)
        if sc.get("props"):
            scenes[sid]["props"] = [{**{k: v for k, v in pr.items() if k not in ("on", "show_at", "hide_at")}, "at": mark(pr["on"]) if isinstance(pr.get("on"), str) else pr.get("on", pr.get("at")),
                                     **({"show_at": f"{sid}_{pr['show_at']:02d}"} if pr.get("show_at") else {}), **({"hide_at": f"{sid}_{pr['hide_at']:02d}"} if pr.get("hide_at") else {})} for pr in sc["props"]]
        # background life (living sets): the set's extras stand in its life zone, on free floor, well clear of the cast
        if S.get("life") and sc.get("life", True) and "background_life" in ON:
            scenes[sid]["crowds"] = SETS.life_crowd(sc["set"], S["life"], [*spots.values(), *entering.values()], seed=len(beats) + 3)
        first = True; done_enter = set(); gone = set()
        sprops = {p.get("name", p["prop"]): p for p in scenes[sid].get("props", [])}; carrying = set(); door_open = False
        dname = (S.get("door") or {}).get("name", "door")
        for k, b in enumerate(sc["beats"]):
            who = b.get("who") or list(pos)[:1]; mname = b.get("moment", "say"); bid = f"{sid}_{k + 1:02d}"; doors = []
            m = MO.build(mname, who, alt=k, **{x: b[x] for x in ("size", "item", "prop", "low") if b.get(x)})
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
            if b.get("_door"): doors.append({"name": dname, "open": 1, "at": -0.02, "dur": 0.01}); door_open = True
            # 15 Dec actions: turn on the spot, pick up / put down a scene prop, open / close the set's door
            if mname == "turn":
                tgt = b.get("to") or (who[1] if len(who) > 1 else None)
                tp = pos.get(tgt) if isinstance(tgt, str) and tgt in pos else sprops[tgt]["at"] if isinstance(tgt, str) and tgt in sprops else mark(tgt) if tgt else None
                perf[who[0]].update({"facing": b.get("facing", _facing(pos[who[0]], tp) if tp else 0), "turn": b.get("turn_time", 0.3), "turn_at": 0.15})
            if mname in ("pick_up", "put_down"):
                c0 = who[0]; pr = sprops.get(b["prop"])
                if not pr: raise ValueError(f"{bid}: no scene prop named {b['prop']!r} (have {list(sprops)})")
                gap = math.hypot(pr["at"][0] - pos[c0][0], pr["at"][-1] - pos[c0][2]); lead = 0.0
                if gap > 0.8:  # step up to it first: 0.55 m off the prop, from the side they stand on (a cut-jump under 1 m, else a walk)
                    to = [pr["at"][0] + (pos[c0][0] - pr["at"][0]) / gap * 0.55, pos[c0][1], pr["at"][-1] + (pos[c0][2] - pr["at"][-1]) / gap * 0.55]
                    to = SETS.snap(sc["set"], to, [q for o, q in pos.items() if o != c0], gap=1.0); mv = math.hypot(to[0] - pos[c0][0], to[2] - pos[c0][2])
                    if mv >= 1.0: lead = round(mv / 1.4 + 0.2, 2); perf[c0]["walk_to"] = {"at": list(to), "dur": lead - 0.05, "gait": "walk", "facing": _toward(to, pr["at"])}
                    else: perf[c0].update({"at": list(to), "appear": True})  # a cut-jump: held until the cut, then on the spot (no slide)
                    pos[c0] = list(to)
                    for a in perf[c0].get("actions", []): a["at"] = round(a["at"] + lead, 2)
                perf[c0]["facing"] = _toward(pos[c0], pr["at"])
                item = {"prop": pr["prop"], "args": pr.get("args", [{}]), "bone": "handR", "rot": [90, 0, 0]}
                if mname == "pick_up":
                    pr["hide_at"] = bid; pr["hide_off"] = MO.GRAB + lead; perf[c0]["items"] = [{**item, "from": MO.GRAB + lead}]; carrying.add((c0, b["prop"]))
                else:
                    pr["show_at"] = bid; pr["show_off"] = MO.GRAB + lead
                    if (c0, b["prop"]) in carrying: perf[c0]["release"] = [{"prop": pr["prop"], "at": MO.GRAB + lead}]; carrying.discard((c0, b["prop"]))
                    else: perf[c0]["items"] = [{**item, "from": 0, "to": MO.GRAB + lead}]
                if lead: b["_min"] = round(BEAT_DUR[mname] + lead, 2)
                # face the prop, then turn back to the room once the hand is done: the insert covers the reach (the back is to the lens)
                near = min((q for o, q in pos.items() if o != c0 and o not in gone and (o not in entering or o in done_enter)), key=lambda q: math.hypot(q[0] - pos[c0][0], q[2] - pos[c0][2]), default=None)
                perf[c0]["turns"] = [{"facing": _facing(pos[c0], near) if near else 0, "at": round(MO.GRAB + lead + 0.5, 2), "turn": 0.3}]
                if not b.get("shot"):  # back to the lens (prop behind them): insert on the prop, then the actor once turned back; else the actor in profile
                    b["shot"] = [{"auto": {"prop": b["prop"], "size": "insert"}}, {"auto": {"subject": c0, "size": "medium"}, "at": round(MO.GRAB + lead + 0.75, 2)}] if abs(perf[c0]["facing"]) > 110 and mname == "pick_up" \
                        else [{"auto": {"subject": c0, "size": "full" if b.get("low") else "medium", **({"judge": "end"} if mname == "put_down" else {})}}]  # a put-down: others crowd the prop, judge on the turn back
            if mname in ("open_door", "close_door"):
                if not S.get("door"): raise ValueError(f"{bid}: set {sc['set']} has no door")
                perf[who[0]]["facing"] = _toward(pos[who[0]], S["door"]["at"])
                if mname == "open_door": doors.append({"name": dname, "open": 1, "at": MO.DOOR_PULL, "dur": 0.6}); door_open = True
                else: doors.append({"name": dname, "open": 0, "at": 0.45, "dur": 0.45, "ease": "inCubic"}); door_open = False
            if b.get("moment") == "enter": done_enter.add(who[0])
            for g in list(gone): perf.setdefault(g, {}).update({"appear": True, "at": OFFSTAGE}); gone.discard(g)  # out of the set from this cut on
            if b.get("moment") == "leave": gone.add(who[0])
            # dialogue turns: the two people in the beat face each other (opened toward the camera side)
            if len(who) >= 2 and b.get("moment") not in MO.MOVES:
                a_, b_ = who[0], who[1]
                perf[a_].setdefault("facing", _facing(pos[a_], pos[b_])); perf[b_].setdefault("facing", _facing(pos[b_], pos[a_]))
            if b.get("_no_walk"):  # pops in on the mark and waves, already turned to whoever they came to talk to
                nx2 = next((x for x in sc["beats"][k + 1:] if who[0] in x.get("who", []) and len(x.get("who", [])) > 1), None)
                pt2 = next((w for w in nx2["who"] if w != who[0]), None) if nx2 else None
                if not b.get("light"): perf[who[0]].setdefault("actions", []).append({"clip": "wave", "at": 0.3, "dur": 1.2})  # the hand is busy on the switch otherwise
                perf[who[0]]["facing"] = _facing(pos[who[0]], pos.get(pt2) or next((q for o, q in pos.items() if o != who[0]), [0, 0, 5]))
            if b.get("moment") in MO.MOVES and not b.get("_no_walk"):
                c0 = who[0]; dest = mark(b["to"]) if b.get("to") else [pos[c0][0] + 4, pos[c0][1], pos[c0][2] - 4]
                if b.get("to"): dest = b.get("_dest") or SETS.snap(sc["set"], dest, [q for o, q in pos.items() if o != c0], gap=1.5, roomy=c0 in roomy)  # arrivals stop 1.5 m short (swinging arms); a run off-set keeps its exit point
                d = BEAT_DUR.get(b["moment"], 2.0)
                nxt = next((x for x in sc["beats"][k + 1:] if c0 in x.get("who", []) and len(x.get("who", [])) > 1), None)  # who they came to talk to
                partner = next((w for w in nxt["who"] if w != c0), None) if nxt else None
                face_to = pos.get(partner) or next((pos[o] for o in pos if o != c0), None)  # arrive already facing them: no turn-away on the next cut
                wdur = round(d * (0.6 if b["moment"] == "enter" else 0.8), 2)  # an entrance arrives with 40% left to turn and read
                dist = math.hypot(dest[0] - pos[c0][0], dest[2] - pos[c0][2])
                if roblox:  # 15 Dec: a Roblox walk keeps one steady pace (1.4 m/s walk, 3.2 run)
                    wdur = round(min(wdur, max(0.8, dist / (3.2 if MO.MOVES[b["moment"]] == "run" else 1.4) + 0.15)), 2)
                b["_flick_at"] = (pos[c0], math.degrees(math.atan2(dest[0] - pos[c0][0], dest[2] - pos[c0][2]))) if b["moment"] == "enter" else (dest, _facing(dest, face_to) if face_to else 0)
                if b["moment"] == "stop":  # halts part-way, settles (a short lean back), already turned to whoever stopped them
                    h = b.get("halt", 0.65); dest = [pos[c0][i] + (dest[i] - pos[c0][i]) * h for i in range(3)]; dist *= h; wdur = round(max(0.6, wdur * h), 2)
                    perf[c0].setdefault("actions", []).append({"clip": "halt", "at": round(wdur - 0.05, 2), "dur": 0.6})
                if dist < 1.0 and roblox:  # too short to read as a walk (a shuffle): cut-jump onto the mark instead
                    perf[c0].update({"at": list(dest), "appear": True, **({"facing": _facing(dest, face_to)} if face_to else {})})  # appear: no slide to the mark
                else:
                    perf[c0]["walk_to"] = {"at": list(dest), "dur": wdur, "gait": MO.MOVES[b["moment"]], **({"facing": _facing(dest, face_to)} if face_to else {})}
                pos[c0] = list(dest)
                if b["moment"] == "leave" and b.get("door") and "set_doors" in ON:  # 15 Dec: out through the set's door: (switch), open it if shut, step into the doorway
                    if not S.get("door"): raise ValueError(f"{bid}: set {sc['set']} has no door")
                    arrive = (wdur if dist >= 1.0 else 0.0) + 0.05; perf[c0]["walk_to"] = [perf[c0]["walk_to"]] if "walk_to" in perf[c0] else []
                    if b.get("light"): b["light_at"] = arrive; arrive += 0.7  # flick the switch by the door first
                    if not door_open:
                        perf[c0].setdefault("actions", []).append({"clip": "open_door", "at": arrive, "dur": 1.3})
                        doors.append({"name": dname, "open": 1, "at": round(arrive + MO.DOOR_PULL - 0.2, 2), "dur": 0.6}); arrive += 1.05; door_open = True
                    perf[c0]["walk_to"].append({"at": list(S["door"]["inside"]), "dur": 0.7, "delay": round(arrive, 2), "gait": "walk", "exit": True})
                    doors.append({"name": dname, "open": 0, "at": round(arrive + 1.05, 2), "dur": 0.5, "ease": "inCubic"}); door_open = False  # pulled shut behind them, once they are through
                    b.setdefault("dur", round(arrive + 1.0, 2)); b["_min"] = round(arrive + 1.0, 2)
            light = None
            if b.get("light"):  # "on"/"off": who[0] flicks the wall switch, the room light follows 0.35 s into the flick
                lt = b.get("light_at", 0.5); light = {"on": b["light"] == "on", "at": round(lt + 0.3, 2)}
                side = b.get("light_side") or _switch_side(b, perf[who[0]], (S.get("door") or {}).get("switch"))  # 15 Dec: the hand on the switch's side (the other one went through the open door)
                perf[who[0]].setdefault("actions", []).append({"clip": "flick_switch", "at": lt, "dur": 0.6, **({"params": {"side": side}} if side else {})})
            if b.get("expr"): perf[who[0]]["expr"] = b["expr"]
            if b.get("look_at"): perf[who[0]].update({"gaze": b["look_at"], "gaze_at": b.get("look_at_time", 0.3)})  # a glance at a prop: the planted clue
            beat = {"id": bid, "scene": sid, "performance": perf, **({"tag": b["tag"]} if b.get("tag") else {}), **({"light": light} if light else {}), **({"doors": doors} if doors else {})}
            shots = b.get("shot") or m["shots"]; shots = shots if isinstance(shots, list) else [shots]
            beat["shots"] = [s if "auto" in s else {"auto": s} for s in shots]
            md = max(BEAT_DUR.get(b.get("moment"), 1.6), b.get("_min", 0))
            if b.get("line"): beat["line"] = {"speaker": who[0], "text": b["line"], **({"emotion": b["emotion"]} if b.get("emotion") else {})}; beat["min_dur"] = md; beat["addressee"] = who[1] if len(who) > 1 else None
            elif b.get("narration"): beat["narration"] = b["narration"]; beat["min_dur"] = md
            else: beat["dur"] = b.get("dur", BEAT_DUR.get(b.get("moment"), 1.8))
            for key in ("highlight", "emphasis", "overlays"):
                if b.get(key): beat[key] = b[key]
            beats.append(beat)
    prod = {"id": vid, "title": st.get("title", vid), "slug": st.get("slug", vid.lower()), "fps": 30, "width": 1080, "height": 1920, "motion_style": st.get("motion_style", "roblox") if "motion_roblox" in ON else "natural", "enhancements": sorted(ON),
            "cast": list(cast), "voices": voices, "scenes": scenes, "beats": beats, "lead_in": 0.1, "tail": 0.4,
            "sound": st.get("sound", {}), "metadata": st.get("metadata", {"description": st.get("logline", st.get("title", ""))}), "story_file": str(story_file),
            "story": {k: st[k] for k in ("logline", "hook_question", "twist", "thumbnail_text") if k in st}}
    if "camera_variety" in ON: _vary_moves(beats)
    (jd / "production.json").write_text(json.dumps(prod, indent=1), encoding="utf-8")
    return jd


_NEXT_MOVE = {"push": "truck", "truck": "arc", "arc": "push", "static": "truck", None: "truck", "pull": "truck"}


def _vary_moves(beats):
    """Camera variety (14 Dec): two cuts in a row with the same move read as a template. Within a scene, a single-person
    shot that repeats the previous shot's move swaps to the next one (push > truck > arc > push). Follows, reveals,
    spins, inserts, two-shots and over-shoulders keep theirs."""
    prev, scene = "-", None
    for b in beats:
        if b["scene"] != scene: prev, scene = "-", b["scene"]
        for sh in b["shots"]:
            a = sh["auto"]; mv = a.get("move")
            if a.get("prop") or a.get("size") in ("two", "ots") or mv in ("follow", "reveal", "spin") or a.get("judge"): prev = mv or "static"; continue
            if (mv or "static") == prev: a["move"] = _NEXT_MOVE[mv]
            prev = a.get("move") or "static"


def _node(args, log):
    t = time.time(); p = subprocess.run(["node", *args], cwd=ENGINE, capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = p.stdout + p.stderr; log.write(out); log.flush(); return p.returncode, out, round(time.time() - t, 1)


PROFILES = {  # quality profiles (14 Dec, spec section 21): what `make` renders at
    "preview":    {"flags": ["--preview"], "desc": "half-size raster, intermediate folder: for review"},
    "production": {"flags": [], "desc": "full 1080x1920 raster, final output folder with subtitles and thumbnail"},
    "ultra":      {"flags": ["--pt"], "desc": "full size, path-traced: slow, for the posted cut only"},
}


def _stage_key(scene_file: str) -> str:
    """Camera + gate stage fingerprint: the compiled scene, the engine, and the mood bands the gate reads."""
    import hashlib
    from .produce import engine_hash
    moods = (ROOT / "05_WORLD_LIBRARY" / "lighting_presets" / "moods.json").read_bytes()
    return hashlib.sha1(Path(scene_file).read_bytes() + engine_hash().encode() + moods).hexdigest()[:16]


def make(story_file: Path, render: bool = True, profile: str = "preview", fresh: bool = False, craft_gate: bool = True) -> dict:
    """The whole chain. Every stage is timed into <job>/make_log.txt; a crash stops it, gate notes do not.
    Stages are reused when nothing they depend on changed (14 Dec): a scene's cameras + gate are skipped if its compiled
    file, the engine and the mood bands are identical to the last run, and produce skips re-rendering unchanged scenes.
    So a re-run after a crash, or after an edit to one scene, only redoes what changed (resume). fresh=True: redo all."""
    from . import compiler, produce, storycraft
    if profile not in PROFILES: raise ValueError(f"profile must be one of {list(PROFILES)}")
    craft = storycraft.check(json.loads(Path(story_file).read_text(encoding="utf-8")))
    print(storycraft.report(craft), flush=True)
    if not craft["ok"] and craft_gate: raise SystemExit("story craft gate failed: fix the story before rendering (python -m rae.storycraft <story>)")
    T0 = time.time(); jd = build(story_file); log = open(jd / "make_log.txt", "w", encoding="utf-8")
    stamp = lambda s: (print(f"[{time.time() - T0:6.0f}s] {s}", flush=True), log.write(f"[{time.time() - T0:6.0f}s] {s}\n"), log.flush())
    stamp(f"built job {jd.name} (profile {profile})")
    cost = {"profile": profile, "stages_s": {}, "reused_scenes": []}
    t = time.time(); tl = compiler.compile_job(jd); cost["stages_s"]["compile"] = round(time.time() - t, 1)
    stamp(f"compiled: {len(tl['scenes'])} scenes, {tl['total_duration']} s")
    notes = {}; cache = jd / "cache"; cache.mkdir(exist_ok=True)
    for sc in tl["scenes"]:
        key = _stage_key(sc["file"]); kf, of, nf = cache / f"{sc['scene']}.key", cache / f"{sc['scene']}.out.json", cache / f"{sc['scene']}.notes.json"
        if not fresh and kf.exists() and kf.read_text() == key and of.exists() and nf.exists():
            shutil.copy(of, sc["file"]); notes[sc["scene"]] = json.loads(nf.read_text(encoding="utf-8")); cost["reused_scenes"].append(sc["scene"])
            stamp(f"{sc['scene']}: unchanged since last run, cameras + gate reused"); continue
        rc, out, dt = _node(["render/autoframe.mjs", "--scene", sc["file"]], log)
        if rc == 2: raise RuntimeError(f"autoframe crashed on {sc['scene']}:\n{out[-1500:]}")
        probs = [l for l in out.splitlines() if l.startswith(("FAIL", "WIDER"))]
        rc2, out2, dt2 = _node(["render/shotcheck.mjs", "--scene", sc["file"], "--look"], log)
        if rc2 == 2: raise RuntimeError(f"shot gate crashed on {sc['scene']}:\n{out2[-1500:]}")
        blocks = [l.strip() for l in out2.splitlines() if "BLOCK" in l]  # framing blocks, per-shot exposure and the scene-level look line
        rc3, out3, dt3 = _node(["render/motioncheck.mjs", "--scene", sc["file"]], log)  # 15 Dec: head wobble, arm pumping, walk pace
        if rc3 == 2: raise RuntimeError(f"motion gate crashed on {sc['scene']}:\n{out3[-1500:]}")
        mblocks = [l.strip() for l in out3.splitlines() if l.startswith("BLOCK motion")]
        notes[sc["scene"]] = {"camera": probs, "gate": blocks, "motion": mblocks}
        cost["stages_s"][f"{sc['scene']}_cameras"] = dt; cost["stages_s"][f"{sc['scene']}_gate"] = dt2; cost["stages_s"][f"{sc['scene']}_motion"] = dt3
        shutil.copy(sc["file"], of); nf.write_text(json.dumps(notes[sc["scene"]]), encoding="utf-8"); kf.write_text(key)
        stamp(f"{sc['scene']}: cameras {dt}s ({len(probs)} widened/failed), gate {dt2}s ({len(blocks)} blocking), motion {dt3}s ({len(mblocks)} blocking)")
    (jd / "gate_notes.json").write_text(json.dumps(notes, indent=1), encoding="utf-8")
    if render:
        t = time.time()
        r = subprocess.run([sys.executable, "-m", "rae.produce", jd.name, "--skip-compile", *PROFILES[profile]["flags"]], cwd=ROOT / "12_AUTOMATION" / "python", capture_output=True, text=True, encoding="utf-8", errors="replace")
        log.write(r.stdout + r.stderr); cost["stages_s"]["render_mix_qc"] = round(time.time() - t, 1)
        if r.returncode: raise RuntimeError(f"produce failed:\n{r.stderr[-2000:]}")
        rs = RENDERING / ("intermediate_renders" if profile == "preview" else "scene_renders") / jd.name / "render_stats.json"
        if rs.exists():
            st = json.loads(rs.read_text(encoding="utf-8")); cost["frames_rendered"] = sum(v.get("frames", 0) for v in st["rendered"].values()); cost["renders_reused"] = st["reused"]
        stamp(f"rendered {profile}")
        try:  # publishing kit: full-res cover, crop check, per-platform titles and captions (never posts anything)
            from . import publish
            t = time.time(); stamp(f"publish kit: {publish.run(jd.name)}"); cost["stages_s"]["publish"] = round(time.time() - t, 1)
        except Exception as ex: stamp(f"publish kit FAILED: {ex}")
    # cost report (spec section I): time per stage, reuse, and paid voice characters (cached lines are never billed twice)
    vl = [b for b in tl["beats"] if b.get("text")]
    cost["voice"] = {"elevenlabs_chars": sum(len(b["text"]) for b in vl if b.get("voice_engine") == "elevenlabs"),
                     "placeholder_lines": sum(1 for b in vl if b.get("voice_engine") != "elevenlabs")}
    cost["total_min"] = round((time.time() - T0) / 60, 1)
    (jd / "cost.json").write_text(json.dumps(cost, indent=1), encoding="utf-8")
    stamp(f"cost: {cost['total_min']} min, {len(cost['reused_scenes'])} scene(s) reused, ElevenLabs chars {cost['voice']['elevenlabs_chars']}, placeholder voice lines {cost['voice']['placeholder_lines']}")
    if craft_gate:  # 15 Dec: record the cast in the character bible (new pages, appearances); library tests never write pages
        from . import bible
        stamp(f"bible: {', '.join(bible.sync(json.loads(Path(story_file).read_text(encoding='utf-8')), json.loads((jd / 'production.json').read_text(encoding='utf-8'))['voices']))}")
    stamp("done"); log.close()
    return {"job": str(jd), "minutes": cost["total_min"], "notes": notes, "cost": cost}


if __name__ == "__main__":
    cmd, f = sys.argv[1], Path(sys.argv[2])
    if cmd == "build": print(build(f))
    elif cmd == "make":  # [--profile preview|production|ultra] [--fresh] [--no-render] [--plain] [--library-test]
        if "--plain" in sys.argv: import os; os.environ["RAE_PLAIN"] = "1"  # every enhancement off (rae.enhancements)
        pr = sys.argv[sys.argv.index("--profile") + 1] if "--profile" in sys.argv else "preview"
        print(json.dumps(make(f, render="--no-render" not in sys.argv, profile=pr, fresh="--fresh" in sys.argv, craft_gate="--library-test" not in sys.argv), indent=1))  # --library-test: a test file, not a story (craft gate reports only)
