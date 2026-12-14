"""Story craft gate (14 Dec): a story must hook, mislead fairly, and pay off before anything is rendered.

    python -m rae.storycraft 08_PRODUCTION/stories/<name>.story.json      # prints the report; exit 1 on a blocking fault

`rae.story make` runs this first and stops on a blocking fault, so a flat story never costs a render.

What a story file must carry (on top of the story.py fields):
  "logline":       one sentence, what happens.
  "hook_question": the question the first seconds plant ("Where did the homework go?"). Used for the thumbnail too.
  "twist": {"mechanism": one of MECHANISMS,
            "assumption": what the viewer is led to believe,
            "truth":      what was really going on (it must recolour the clues)}
  beat "tag" (optional on most beats, required where listed):
     hook (beat 1, required) · clue (>= 1, before the reveal) · misdirect · complication (>= 1 between hook and reveal)
     reveal (exactly 1) · payoff / sting (>= 1 after the reveal)

The rules come from the master spec (sections 4.1-4.7) cut down to what a 25-60 s short can carry:
- the first beat is the hook: conflict or a question, spoken, under 3 s, never an "establish" shot;
- the twist changes the meaning of earlier beats (a clue the viewer saw but read wrongly), it is not a random new fact;
- the reveal lands after at least 40% of the story, and something follows it (a reaction, a sting);
- narration supports, it does not tell the whole story (at most 40% of beats);
- no empty clickbait ("you won't believe...").
"""
from __future__ import annotations
import json, re, sys
from pathlib import Path

MECHANISMS = ["motive reversal", "identity reinterpretation", "cause-effect reversal", "truthful misdirection", "overlooked rule",
              "misunderstood sacrifice", "protective antagonist", "incomplete witness", "changed detail", "unexpected consequence", "mystery opens mystery"]
CONFLICT = {"argue", "scold", "shock", "scared", "sad", "cry", "refuse", "ask", "fall", "run_away"}
CLICKBAIT = re.compile(r"you won'?t believe|wait (for it|till the end)|shocking|gone wrong|must watch|insane", re.I)
WPS = 2.6  # spoken words per second in the placeholder and ElevenLabs voices (measured on STORY_T1: 2.5-2.8)
FIXED = {"enter": 2.6, "run_away": 2.2, "establish": 2.2, "fall": 2.0, "celebrate": 2.0, "hug": 2.2, "insert": 1.8}


def _text(b): return b.get("line") or b.get("narration") or ""


def est_dur(b) -> float:
    w = len(_text(b).split())
    return round(max(FIXED.get(b.get("moment"), 1.6), w / WPS + 0.45) if w else b.get("dur", FIXED.get(b.get("moment"), 1.8)), 2)


def check(st: dict) -> dict:
    beats = [(sc["id"], b) for sc in st["scenes"] for b in sc["beats"]]
    n = len(beats); blocks, notes = [], []
    tags = [b.get("tag") for _, b in beats]
    durs = [est_dur(b) for _, b in beats]; total = round(sum(durs), 1)
    B = lambda m: blocks.append(m)
    todo = [f"{sid} beat {i + 1}" for i, (sid, b) in enumerate(beats) if "TODO" in _text(b)]
    if todo: B(f"unwritten lines (TODO from rae.ideas skeleton): {', '.join(todo)}")
    # story header
    for k in ("logline", "hook_question"):
        if not st.get(k): B(f'missing "{k}"')
    tw = st.get("twist") or {}
    if tw.get("mechanism") not in MECHANISMS: B(f'twist.mechanism must be one of: {", ".join(MECHANISMS)}')
    if not tw.get("assumption") or not tw.get("truth"): B("twist needs both an assumption (what we are led to think) and the truth")
    elif tw["assumption"].strip().lower() == tw["truth"].strip().lower(): B("twist truth repeats the assumption: nothing is reinterpreted")
    # series parts (15 Dec, spec 4.6): "series": {"part": n, "of": N}. A later part may open on one short "recap" beat
    # before its hook; every part but the last ends on an earned "cliffhanger" and need not reveal anything yet.
    ser = st.get("series") or {}; part, of = ser.get("part", 1), ser.get("of", 1)
    h = 1 if part > 1 and tags[0] == "recap" else 0
    if tags[0] == "recap" and part == 1: B("a recap beat in part 1: there is nothing to recap")
    if h and (not beats[0][1].get("narration") or len(_text(beats[0][1]).split()) > 10): B("the recap must be one narration line of 10 words or fewer")
    # hook
    sid0, b0 = beats[h]
    if tags[h] != "hook": B(f'beat {h + 1} must be tagged "hook" (the story opens on its question)')
    if b0.get("moment") == "establish": B(f"beat {h + 1} is an establishing shot: open on the conflict, set the scene after")
    if not _text(b0): B("the hook beat says nothing: a line or narration must plant the question")
    elif durs[h] > 3.2: B(f"hook beat runs {durs[h]} s: get the question out in under 3 s ({len(_text(b0).split())} words)")
    if _text(b0) and not ("?" in _text(b0) or b0.get("moment") in CONFLICT or "!" in _text(b0)): notes.append("hook has no question or conflict in it")
    # reveal, clues, complication, payoff
    rv = [i for i, t in enumerate(tags) if t == "reveal"]
    if part < of:
        if tags[-1] != "cliffhanger": B(f'part {part} of {of} must end on a beat tagged "cliffhanger"')
        else:
            cb = beats[-1][1]; ch_ref = set(cb.get("who", [])) | ({cb["prop"]} if cb.get("prop") else set())
            if not ("?" in _text(cb) or "!" in _text(cb) or cb.get("moment") in CONFLICT | {"insert", "look", "enter"}): B("the cliffhanger must open a question: a line with ? or !, a shock, an insert or an arrival")
            setup = [i for i, (_, b) in enumerate(beats[:-1]) if tags[i] in ("clue", "complication", "misdirect") and ch_ref & (set(b.get("who", [])) | ({b["prop"]} if b.get("prop") else set()))]
            if not setup: B("the cliffhanger is not earned: tag a clue or complication earlier in this part that involves the same person or prop")
    if part < of and len(rv) > 1: B(f'at most one "reveal" in a part (found {len(rv)})')
    elif part < of and not rv: pass  # the reveal belongs to a later part
    elif len(rv) != 1: B(f'exactly one beat must be tagged "reveal" (found {len(rv)})')
    else:
        r = rv[0]
        clues = [i for i, t in enumerate(tags[:r]) if t == "clue"]
        if not clues: B("no clue before the reveal: the twist must be fair (plant what the viewer will reread)")
        for i in clues:
            b = beats[i][1]
            if not (b.get("moment") == "insert" or b.get("look_at") or _text(b)): B(f"clue beat {i + 1} shows nothing: an insert shot, a look_at or a line")
        if not any(t == "complication" or beats[i][1].get("moment") in CONFLICT for i, t in enumerate(tags[1:r], 1)): B("nothing goes wrong between hook and reveal (add a complication: stakes rise or the easy answer fails)")
        if sum(durs[:r]) < 0.4 * total: B(f"reveal comes too early ({round(sum(durs[:r]), 1)} s of {total} s): the viewer has not formed the assumption yet")
        if not any(t in ("payoff", "sting", "cliffhanger") for t in tags[r + 1:]): B("nothing after the reveal: add the reaction (payoff) or a sting")
    # pacing and telling
    if not 18 <= total <= 62: B(f"estimated length {total} s: a short story needs 18-62 s")
    narr = sum(1 for _, b in beats if b.get("narration"))
    if narr > 0.4 * n: B(f"{narr} of {n} beats are narration: show it (lines, inserts, reactions), don't tell it")
    for i, d in enumerate(durs):
        if d > 4.8: notes.append(f"beat {i + 1} runs {d} s: split the line")
    for sc in st["scenes"]:
        if len(sc["beats"]) > 9: notes.append(f"scene {sc['id']} has {len(sc['beats'])} beats: consider a cut")
    for _, b in beats:
        if CLICKBAIT.search(_text(b) + " " + st.get("title", "")): B(f'empty clickbait: "{_text(b) or st.get("title")}"')
    used = {c for _, b in beats for c in b.get("who", [])}
    for c in st["cast"]:
        if c not in used: notes.append(f"{c} is cast but never acts")
    # 15 Dec: the dialogue reviewer (lines vs each speaker's bible page) and the story-clarity rules ride the same gate
    from . import dialogue, clarity, bible
    try: st2 = {**st, "cast": bible.resolve(st["cast"])[0]}
    except KeyError as ex: st2 = st; notes.append(f"bible: {ex}")
    dl, cl = dialogue.review(st2), clarity.check(st)
    blocks += [f"dialogue: {m}" for m in dl["blocks"]] + [f"clarity: {m}" for m in cl["blocks"]]
    notes += [f"dialogue: {m}" for m in dl["notes"]] + [f"clarity: {m}" for m in cl["notes"]]
    return {"ok": not blocks, "blocks": blocks, "notes": notes, "est_seconds": total, "beats": n,
            "beat_times": [{"n": i + 1, "scene": s, "tag": tags[i], "moment": b.get("moment"), "est": durs[i], "text": _text(b)} for i, (s, b) in enumerate(beats)]}


def report(r: dict) -> str:
    out = [f"story craft: {'PASS' if r['ok'] else 'BLOCK'}  ~{r['est_seconds']} s, {r['beats']} beats"]
    out += [f"  BLOCK {m}" for m in r["blocks"]] + [f"  note  {m}" for m in r["notes"]]
    return "\n".join(out)


if __name__ == "__main__":
    r = check(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")))
    print(report(r)); sys.exit(0 if r["ok"] else 1)
