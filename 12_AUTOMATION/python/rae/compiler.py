"""Production compiler: story-level production spec -> timed audio + engine scene specs.

Input  : 08_PRODUCTION/production_jobs/<VIDEO_ID>/production.json (written by the director/story skills)
Output : <job>/audio/*.wav, <job>/timeline.json (absolute timing of every beat),
         <job>/scenes/<SCENE>.json (fully resolved engine specs, one per continuous world),
         <job>/captions.json, <job>/audio_manifest.json

A beat is one shot carrying one narration phrase or one dialogue line. Beat duration comes from the *generated audio*
(never from text estimates), plus a small hold. Characters keep their positions across beats of the same scene, so the
world is continuous and cuts are true cuts within one 3D space.
"""
from __future__ import annotations
import json, re
from copy import deepcopy
from pathlib import Path

from . import voice as V, lipsync, camera_presets as CP, looks as LK
from .paths import CHARACTERS, VOICES, PRODUCTION, WORLDS

STOP = set("a an the and or but in on at to of for is it its was were be been i you he she we they me my your his her our their this that these those with as by so if then than just very not no yes do did does have has had will would can could should into from up out about over".split())


def load_character(cid: str, job_dir: Path | None = None) -> dict:
    f = job_dir / "cast" / f"{cid}.json" if job_dir and (job_dir / "cast" / f"{cid}.json").exists() else CHARACTERS / f"{cid}.json"  # story jobs carry their own cast (rae.story)
    if not f.exists(): raise FileNotFoundError(f"Character config missing: {f}")
    return json.loads(f.read_text(encoding="utf-8"))


def motion_style(name: str) -> dict:
    """A named motion style from the library (05_WORLD_LIBRARY/motion/motion_styles.json): engine overrides by group."""
    lib = json.loads((WORLDS / "motion" / "motion_styles.json").read_text(encoding="utf-8"))
    if name not in lib or name.startswith("_"): raise ValueError(f"unknown motion style '{name}' (have: {[k for k in lib if not k.startswith('_')]})")
    return {k: v for k, v in lib[name].items() if not k.startswith("_")}


def load_voice(vid: str) -> dict:
    f = VOICES / f"{vid}.json"
    if not f.exists(): raise FileNotFoundError(f"Voice profile missing: {f}")
    return json.loads(f.read_text(encoding="utf-8"))


def caption_chunks(words: list[dict], offset: float, highlight: list[str] | None, max_words: int = 3, style: str = "story_pop") -> list[dict]:
    """Group timed words into 1-3 word caption phrases, breaking on punctuation; pick the keyword to highlight."""
    hl = [h.lower() for h in (highlight or [])]
    chunks, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        punct = bool(re.search(r"[,.!?;:]$", w["w"]))
        if len(cur) >= max_words or punct or i == len(words) - 1:
            chunks.append(cur); cur = []
    out = []
    for k, ch in enumerate(chunks):
        text = " ".join(re.sub(r"[\"“”]", "", w["w"]).strip() for w in ch)
        text_clean = re.sub(r"[,.;:]$", "", text)
        start = max(offset, offset + ch[0]["s"] - 0.03)  # never before the beat's cut
        end = offset + (chunks[k + 1][0]["s"] if k + 1 < len(chunks) else ch[-1]["e"] + 0.25) - 0.03
        words_l = [re.sub(r"[^\w']", "", w["w"]).lower() for w in ch]
        pick = [w for w in words_l if w in hl]
        if not pick:
            cands = [w for w in words_l if w not in STOP]
            pick = [max(cands, key=len)] if cands and len(ch) > 1 else []
        out.append({"start": round(start, 3), "end": round(end, 3), "text": text_clean, "highlight": pick, "style": style,
                    "times": [round(offset + w["s"], 3) for w in ch]})  # word onsets drive the karaoke highlight
    return out


def compile_job(job_dir: Path, preview_voice: bool = False) -> dict:
    prod = json.loads((job_dir / "production.json").read_text(encoding="utf-8"))
    fps = prod.get("fps", 30)
    cast = {cid: load_character(cid, job_dir) for cid in prod["cast"]}
    voices = {k: load_voice(v) for k, v in prod["voices"].items()}
    audio_dir = job_dir / "audio"; audio_dir.mkdir(parents=True, exist_ok=True)
    scenes_dir = job_dir / "scenes"; scenes_dir.mkdir(parents=True, exist_ok=True)

    # 1) audio per beat -> durations
    t = prod.get("lead_in", 0.1)  # references: voice starts on frame 1-4
    timeline, captions, audio_manifest = [], [], []
    prev_text = {}
    for b in prod["beats"]:
        line = b.get("line") or ({"speaker": "NARRATOR", "text": b["narration"]} if b.get("narration") else None)
        beat = {"id": b["id"], "scene": b["scene"], "start": round(t, 3)}
        if line:
            vp = dict(voices[line["speaker"]])
            if prev_text.get(line["speaker"]): vp["previous_text"] = prev_text[line["speaker"]]
            vp_key = {k: v for k, v in vp.items() if k != "previous_text"}
            wav = audio_dir / f"{b['id']}_{line['speaker']}.wav"
            meta = V.synthesize(line["text"], vp_key, wav)
            prev_text[line["speaker"]] = line["text"]
            words = lipsync.stress_words(lipsync.align_script_words(line["text"], meta["words"]), b.get("emphasis"))
            dur = meta["duration"]
            beat.update({"speaker": line["speaker"], "text": line["text"], "wav": str(wav), "audio_dur": round(dur, 3), "words": words,
                         "visemes": meta["visemes"] if meta["engine"] == "elevenlabs" else lipsync.from_words(words), "voice_engine": meta["engine"], "emotion": line.get("emotion")})
            captions += caption_chunks(words, t, b.get("highlight"), style=b.get("caption_style", "story_pop" if line["speaker"] == "NARRATOR" else "dialogue"))
            audio_manifest.append({"beat": b["id"], "speaker": line["speaker"], "file": str(wav), "start": round(t, 3), "duration": round(dur, 3), "engine": meta["engine"], "text": line["text"]})
            hold = b.get("hold", 0.27)  # reference sentence gap ~0.29 s
            beat["end"] = round(t + max(dur + hold, b.get("min_dur", 1.0)), 3)
        else:
            beat["end"] = round(t + b.get("dur", 1.5), 3)
        timeline.append(beat); t = beat["end"]
    total = round(t + prod.get("tail", 0.35), 3)  # references end ~0.31 s after the last word

    # 2) group beats by scene and emit engine specs with scene-local time
    scenes = []
    for sid in dict.fromkeys(b["scene"] for b in prod["beats"]):
        beats = [b for b in prod["beats"] if b["scene"] == sid]
        tl = [x for x in timeline if x["scene"] == sid]
        s0, s1 = tl[0]["start"], tl[-1]["end"]
        if sid == prod["beats"][0]["scene"]: s0 = 0.0  # first scene owns the lead-in, so video time == audio time
        if sid == prod["beats"][-1]["scene"]: s1 = total
        sdef = prod["scenes"][sid]
        world, grade = LK.resolve(sdef["world"], sdef.get("grade", prod.get("grade", {})))  # "look": calibrated benchmark set-up
        present = list(dict.fromkeys(c for b in beats for c in b.get("performance", {}).keys()))
        spec = {"id": f"{prod['id']}_{sid}", "fps": fps, "width": prod.get("width", 1080), "height": prod.get("height", 1920),
                "duration": round(s1 - s0, 3), "world": world, "grade": grade,
                "characters": [cast[c] for c in present], "performance": {c: {"path": [], "face": [], "actions": [], "gaze": [], "sit": []} for c in present},
                "dialogue": [], "camera": {"shots": []}, "captions": [], "overlays": [], "crowds": deepcopy(sdef.get("crowds", [])), "qa": deepcopy(sdef.get("qa", {}))}
        if sdef.get("mood"): spec["mood"] = sdef["mood"]  # the shot gate and the auto camera judge exposure and face light by mood
        # motion style (15 Dec): production > scene > character; legacy jobs without one keep the engine's natural values
        ms = sdef.get("motion_style", prod.get("motion_style"))
        if ms: spec["motion"] = {**motion_style(ms), "style": ms}
        for c in present:
            spec["performance"][c]["baseExpression"] = sdef.get("base_expression", {}).get(c, "neutral")
            cms = (cast[c].get("motion") or {}).get("style")
            if cms and cms != ms: spec["performance"][c]["motion"] = motion_style(cms)
        # story props (14 Dec): clues and objects set into the scene, dropped onto whatever is under them; show_at /
        # hide_at name a beat id, so a prop can appear or vanish on that beat's cut ("by morning, it was gone")
        if sdef.get("props"):
            spec["world"] = deepcopy(spec["world"]); bstart = {b["id"]: round(x["start"] - s0, 3) for b, x in zip(beats, tl)}
            for pr in sdef["props"]:
                ex = {k: pr[k] for k in ("prop", "args", "name", "rx", "ry", "rz", "scale") if k in pr}
                ex.update({"at": [pr["at"][0], 0, pr["at"][-1]], "drop": True, "rest": True})  # set down, not handheld
                if pr.get("show_at") or pr.get("hide_at"):
                    # show_off / hide_off (15 Dec, pick up / put down): seconds into that beat, when the hand closes or lets go
                    ex["when"] = [bstart[pr["show_at"]] + pr.get("show_off", 0) if pr.get("show_at") else -1, bstart[pr["hide_at"]] + pr.get("hide_off", -0.01) if pr.get("hide_at") else 9999]
                spec["world"].setdefault("extras", []).append(ex)
        # light events (14 Dec): a beat with "light": {"on": bool, "at": s} switches the set's room light at that moment
        cues = [[round(x["start"] - s0 + b["light"].get("at", 0.4), 3), bool(b["light"]["on"])] for b, x in zip(beats, tl) if b.get("light")]
        if cues:
            if "roomLight" not in spec["world"]: raise ValueError(f"scene {sid}: a beat switches the light but set has no roomLight")
            spec["world"] = deepcopy(spec["world"]); spec["world"]["roomLightCues"] = cues
        for b, x in zip(beats, tl):
            bs, be = x["start"] - s0, x["end"] - s0
            wds = x.get("words") or []
            def when(o, default=0.0, key="at"):
                """Beat-relative seconds for an event: `at_word` (index into the spoken words) wins over `at`."""
                if o.get("at_word") is not None and wds: return wds[min(o["at_word"], len(wds) - 1)]["s"]
                return o.get(key, default)
            # camera: one shot, or several cut inside the beat ("shots": [{preset.., at_word: i | at: s}])
            shot_list = b.get("shots") or [b["shot"]]
            starts = []
            for k, sh in enumerate(shot_list):
                if k == 0: starts.append(bs); continue
                if "at_word" in sh and x.get("words"): starts.append(bs + x["words"][min(sh["at_word"], len(x["words"]) - 1)]["s"] - 0.04)
                else: starts.append(bs + sh.get("at", (be - bs) * k / len(shot_list)))
            for k, sh in enumerate(shot_list):
                sh = deepcopy(sh); sh.pop("at_word", None); sh.pop("at", None); preset = sh.pop("preset", None)
                cam = CP.make(preset, **sh) if preset else sh
                cam.update({"start": round(starts[k], 3), "end": round(starts[k + 1] if k + 1 < len(starts) else be, 3)})
                spec["camera"]["shots"].append(cam)
                x.setdefault("cuts", []).append(round(starts[k] + s0, 3))
                if cam.get("fovTo") or cam.get("shake"):  # deliberate fast move: QC must not call it a jump or flicker
                    x.setdefault("fast_moves", []).append([round(starts[k] + s0, 3), round(starts[k] + s0 + 0.7, 3)])
            # dialogue (on-screen speakers get visemes; narrator lines drive captions only unless narrator_on_screen)
            if x.get("speaker") and x["speaker"] in present:
                spec["dialogue"].append({"speaker": x["speaker"], "addressee": b.get("addressee"), "start": round(bs, 3), "end": round(bs + x["audio_dur"], 3),
                                         "text": x["text"], "words": [{**w, "s": round(w["s"] + bs, 3), "e": round(w["e"] + bs, 3)} for w in x["words"]],
                                         "visemes": [{"t": round(v["t"] + bs, 3), "v": v["v"]} for v in x["visemes"]],
                                         "gesture_intensity": b.get("gesture_intensity", 0.8), "no_hands": b.get("no_hands", False)})
            # performance
            for c, p in b.get("performance", {}).items():
                P = spec["performance"][c]
                if p.get("appear") and P["path"]:  # offstage until this beat: hold there, then pop in on the cut (rae.story entrances)
                    hold = {k: v for k, v in P["path"][-1].items() if k not in ("gait", "ease")}; hold["t"] = round(bs - 0.02, 3); P["path"].append(hold)
                if "at" in p or "anchor" in p:
                    key = {"t": round(bs, 3)}
                    if "anchor" in p: key.update({"anchor": p["anchor"], "offset": p.get("offset", [0, 0, 0])})
                    else: key["at"] = p["at"]
                    if "facing" in p: key["facing"] = p["facing"]
                    if "face_target" in p: key["faceTarget"] = p["face_target"]
                    P["path"].append(key)
                elif ("face_target" in p or "facing" in p) and P["path"]:
                    # re-orient in place: hold the last position, change only where the character faces
                    key = {k: v for k, v in P["path"][-1].items() if k not in ("faceTarget", "facing", "gait", "ease")}
                    key["t"] = round(bs, 3)
                    if "facing" in p: key["facing"] = p["facing"]
                    if "face_target" in p: key["faceTarget"] = p["face_target"]
                    if "turn" in p: key["turn"] = p["turn"]; key["t"] = round(bs + p.get("turn_at", 0.0), 3)  # a visible turn (15 Dec): its own time, from turn_at
                    P["path"].append(key)
                for w in (p["walk_to"] if isinstance(p.get("walk_to"), list) else [p["walk_to"]] if "walk_to" in p else []):  # 15 Dec: several legs (to the door, through it)
                    ws = bs + w.get("delay", 0.0); we = ws + w.get("dur", be - bs)
                    if P["path"]:
                        hold = dict(P["path"][-1]); hold["t"] = round(ws, 3); hold.pop("faceTarget", None); P["path"].append(hold)
                    key = {"t": round(we, 3), "gait": w.get("gait", "walk")}
                    if w.get("ease"): key["ease"] = w["ease"]  # unset: the motion style's walk profile decides (roblox = steady pace)
                    if w.get("exit"): key["exit"] = True  # steps into a doorway (motion gate: a short walk is fine here)
                    if "anchor" in w: key.update({"anchor": w["anchor"], "offset": w.get("offset", [0, 0, 0])})
                    else: key["at"] = w["at"]
                    if "facing" in w: key["facing"] = w["facing"]
                    if "face_target" in w: key["faceTarget"] = w["face_target"]
                    P["path"].append(key)
                for tn in p.get("turns", []):  # 15 Dec: extra turns inside a beat (face the prop, then back to the room)
                    last = max((k for k in P["path"] if k["t"] <= bs + tn["at"] + 1e-6), key=lambda k: k["t"], default=P["path"][-1])
                    key = {k: v for k, v in last.items() if k not in ("faceTarget", "facing", "gait", "ease", "exit", "turn")}
                    key.update({"t": round(bs + tn["at"], 3), "facing": tn["facing"], "turn": tn.get("turn", 0.3)}); P["path"].append(key)
                if "expr" in p:
                    P["face"].append({"t": round(bs + p.get("expr_at", 0.0), 3), "expr": p["expr"], "intensity": p.get("intensity", 1.0), "dur": p.get("expr_dur", 0.22)})
                for e in p.get("expr_keys", []):
                    P["face"].append({"t": round(bs + when(e), 3), "expr": e["expr"], "intensity": e.get("intensity", 1.0), "dur": e.get("dur", 0.22)})
                for a in p.get("actions", []):
                    at0 = when(a); st = bs + at0; en = st + a.get("dur", be - bs - at0)
                    P["actions"].append({"start": round(st, 3), "end": round(en, 3), "clip": a["clip"], "params": a.get("params", {}), "anticipate": a.get("anticipate", False), "weight": a.get("weight", 1.0)})
                if "scale" in p:  # instant set (e.g. a knee-high mayor from his first appearance)
                    P.setdefault("scale", []).append({"t": round(bs + p.get("scale_at", 0.0), 3), "s": p["scale"], "dur": 0})
                if "shrink" in p:  # animated step: {"at": s, "to": scale, "dur": s}
                    sh = p["shrink"]; P.setdefault("scale", []).append({"t": round(bs + when(sh), 3), "s": sh["to"], "dur": sh.get("dur", 0.22)})
                if "gaze" in p:
                    P["gaze"].append({"t": round(bs + p.get("gaze_at", 0.0), 3), "target": p["gaze"]})
                    if "gaze_dur" in p: P["gaze"][-1]["dur"] = p["gaze_dur"]  # unset: the style's turn time
                if p.get("sit"): P["sit"].append({"start": round(bs, 3), "end": round(be, 3)})
                for it in p.get("items", []):  # a hand prop for part of the scene (rae.moments give): held extra, visible from..to
                    spec["world"].setdefault("extras", []).append({"prop": it["prop"], "args": it.get("args", [{}]), "name": f"{it['prop']}_{c}_{len(spec['world'].get('extras', []))}",
                        "hold": {"char": c, "bone": it.get("bone", "handR"), "offset": it.get("offset", [0, 0, 0]), "rot": it.get("rot", [0, 0, 0])},
                        "when": [round(bs + it.get("from", 0), 3), round(bs + it["to"], 3) if it.get("to") is not None else 9999]})
                for rl in p.get("release", []):  # let go of a carried prop (15 Dec put_down): its hand copy ends when the hand opens
                    held = [e for e in spec["world"].get("extras", []) if e.get("hold", {}).get("char") == c and e["prop"] == rl["prop"] and e["when"][1] >= 9999]
                    if not held: raise ValueError(f"{b['id']}: {c} puts down a {rl['prop']} they are not holding")
                    held[-1]["when"][1] = round(bs + rl.get("at", 0), 3)
            # doors (15 Dec): {"name", "open": 0..1, "at", "dur"} keys the named door's swing; the leaf holds between keys
            for dr in b.get("doors", []):
                if dr["name"] not in {e.get("name") for e in spec["world"].get("extras", [])}: raise ValueError(f"{b['id']}: no door named {dr['name']!r} in this set")
                spec["world"] = spec["world"] if "tracks" in spec["world"] else {**deepcopy(spec["world"]), "tracks": {}}
                ks = spec["world"]["tracks"].setdefault(f"{dr['name']}.open", [[0, 0]]); t0 = round(bs + dr.get("at", 0), 3)
                ks += [[t0, ks[-1][1]], [round(t0 + dr.get("dur", 0.6), 3), dr.get("open", 1), dr.get("ease", "outCubic")]]
            for o in b.get("overlays", []):
                spec["overlays"].append({**o, "start": round(bs + o.get("at", 0), 3), "end": round(bs + o.get("at", 0) + o.get("dur", be - bs), 3)})
        # ambient traffic (15 Dec, spec 10.5): a set's "traffic" {z, x: [from, to], every, speed, colors?} sends toy cars along
        # its road behind the action, both ways, on a fixed, seeded rhythm; the foley pass gives each one a whoosh
        tf = spec["world"].get("traffic")
        if tf:
            import random as _r
            rnd = _r.Random(len(sid) * 7 + int(spec["duration"] * 10)); dur = spec["duration"]; t = -rnd.uniform(0, tf.get("every", 4.0))
            spec["world"] = deepcopy(spec["world"]); k = 0
            while t < dur:
                way = 1 if k % 2 == 0 else -1; x0, x1 = tf.get("x", [-30, 30])[::way]; z = tf["z"] + (0 if way > 0 else tf.get("lane_gap", 2.6))
                span = abs(x1 - x0) / tf.get("speed", 7.0)
                spec["world"].setdefault("extras", []).append({"prop": "toyCar", "args": [{"seed": k + 3, **({"color": tf["colors"][k % len(tf["colors"])]} if tf.get("colors") else {})}], "name": f"car_{k}", "stride": 0.55,
                    "path": [{"t": round(t, 3), "at": [x0, tf.get("y", 0), z], "facing": 90 * way}, {"t": round(t + span, 3), "at": [x1, tf.get("y", 0), z], "facing": 90 * way}]})
                t += tf.get("every", 4.0) * rnd.uniform(0.7, 1.3); k += 1
        for c in present:
            P = spec["performance"][c]
            P["path"].sort(key=lambda k: k["t"]); P["face"].sort(key=lambda k: k["t"]); P["gaze"].sort(key=lambda k: k["t"])
            if P.get("scale"): P["scale"].sort(key=lambda k: k["t"])
            if not P["path"]: raise ValueError(f"{sid}: character {c} has no position")
        spec["captions"] = [{**c, "start": round(c["start"] - s0, 3), "end": round(min(c["end"], s1) - s0, 3), "times": [round(x - s0, 3) for x in c.get("times", [])]} for c in captions if s0 - 0.01 <= c["start"] < s1]
        spec["dialogue"].sort(key=lambda d: d["start"])
        # a size change inside a shot: lock the frame (so the shrink reads) and bump the camera on the pop
        pops = sorted(k["t"] for P in spec["performance"].values() for k in P.get("scale", []) if k.get("dur", 0) > 0)
        for cam in spec["camera"]["shots"]:
            inside = [t for t in pops if cam["start"] <= t < cam["end"]]
            if inside:
                cam.setdefault("lockFrame", True); cam["bumps"] = [round(t + 0.05, 3) for t in inside]
        f = scenes_dir / f"{sid}.json"
        f.write_text(json.dumps(spec, indent=1), encoding="utf-8")
        scenes.append({"scene": sid, "file": str(f), "start": s0, "end": s1, "duration": round(s1 - s0, 3)})

    out = {"id": prod["id"], "total_duration": total, "fps": fps, "scenes": scenes, "beats": timeline}
    (job_dir / "timeline.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    (job_dir / "captions.json").write_text(json.dumps(captions, indent=1), encoding="utf-8")
    (job_dir / "audio_manifest.json").write_text(json.dumps(audio_manifest, indent=1), encoding="utf-8")
    return out
