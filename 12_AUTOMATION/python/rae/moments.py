"""Staged moments: ready acting beats (body clip + face + gaze + the shots that sell it).

A moment fills one compiler beat (production.json "beats" item): its `performance` (compiler keys: expr, expr_keys,
actions, gaze, walk_to, face_target) and its `shots` (auto-camera intents, resolved later by autoframe). Timing is
beat-relative; `at_word` keys follow the spoken line when there is one.

    from rae import moments as MO
    beat = MO.build("argue", who=["MOM", "BOY"], line=True)   # -> {"performance": {...}, "shots": [...]}

Rules learned in BENCH_022 / VIDEO_002 that every moment obeys:
- the speaker (who[0]) owns the frame: close or over-the-shoulder on them, the listener's reaction gets its own cut;
- body clips start 0.15-0.3 s into the beat (anticipation reads), faces change on the first stressed word;
- never two big body clips on one person in one beat; listeners keep a small reaction (nod, shake_head, lean);
- head-down acting (sad_slump, cry) plays at partial weight and is never shot from a high angle: from above only hair reads.
"""
from __future__ import annotations

A = lambda clip, at=0.2, dur=None, **params: {"clip": clip, "at": at, **({"dur": dur} if dur else {}), **({"params": params} if params else {})}
SHOT = lambda subject, size, at=None, **k: {"auto": {"subject": subject, "size": size, **k}, **({"at": at} if at is not None else {})}


def _two(who):
    if len(who) < 2: raise ValueError("this moment needs two people: who=[speaker, listener]")
    return who[0], who[1]


# each returns (performance, shots); s = the speaker / subject, o = the other person, alt = beat parity for variety
def talk(who, alt=0, **_):
    s, o = _two(who)
    perf = {s: {"gaze": o, "actions": [A("gesture_talk", 0.15)], "expr": "happy"}, o: {"gaze": s, "actions": [A("nod", 0.6, 0.8)]}}
    return perf, [SHOT(s, "ots", **{"with": o})] if alt % 2 == 0 else [SHOT(s, "medium", move="push")]


def ask(who, alt=0, **_):
    s, o = _two(who)
    perf = {s: {"gaze": o, "actions": [A("open_palms", 0.2)], "expr": "confused"}, o: {"gaze": s, "expr": "thinking"}}
    return perf, [SHOT(s, "close", move="push")]


def argue(who, alt=0, **_):
    s, o = _two(who)
    perf = {s: {"gaze": o, "actions": [A("angry_fists", 0.2) if alt % 2 == 0 else A("stomp", 0.15)], "expr": "angry", "expr_keys": [{"expr": "furious", "at_word": 2}]},
            o: {"gaze": s, "expr": "grumpy", "actions": [A("cross_arms", 0.3)]}}
    return perf, [SHOT(s, "close", move="push", angle="low"), SHOT(o, "ots", at=None, **{"with": s})] if alt % 2 else [SHOT(s, "ots", **{"with": o})]


def scold(who, **_):
    s, o = _two(who)  # s = the adult
    perf = {s: {"gaze": o, "actions": [A("hands_on_hips", 0.1, 1.2), A("point", 1.3)], "expr": "angry"},
            o: {"gaze": s, "expr": "sad", "actions": [{**A("sad_slump", 0.4), "weight": 0.45}]}}  # a half slump: the face stays readable
    return perf, [SHOT(s, "medium", angle="low", move="push"), SHOT(o, "close")]  # never a high angle on a bowed head (only hair reads)


def comfort(who, **_):
    s, o = _two(who)
    perf = {s: {"gaze": o, "actions": [A("pat_head", 0.3)], "expr": "smile"}, o: {"gaze": s, "expr_keys": [{"expr": "sad", "at": 0}, {"expr": "smile", "at": 1.2}]}}
    return perf, [SHOT(s, "two", **{"with": o})]


def hug(who, **_):
    s, o = _two(who)
    perf = {s: {"gaze": o, "actions": [A("hug", 0.25)], "expr": "joy"}, o: {"gaze": s, "actions": [A("hug", 0.35)], "expr": "joy"}}
    return perf, [SHOT(s, "two", **{"with": o})]


def cry(who, **_):
    s = who[0]
    return {s: {"actions": [{**A("cry", 0.2), "weight": 0.6}], "expr": "crying"}}, [SHOT(s, "close", move="push")]


def laugh(who, **_):
    perf = {c: {"actions": [A("laugh", 0.15 + 0.1 * i)], "expr": "laugh"} for i, c in enumerate(who)}
    return perf, [SHOT(who[0], "two", **{"with": who[1]})] if len(who) > 1 else [SHOT(who[0], "medium")]


def shock(who, **_):
    s = who[0]
    perf = {s: {"actions": [A("shocked", 0.1)], "expr": "shocked"}}
    for o in who[1:]: perf[o] = {"expr": "surprised", "gaze": s}
    return perf, [SHOT(s, "close", move="push", intent_hint="action")]


def scared(who, **_):
    s = who[0]
    return {s: {"actions": [A("hands_up", 0.15)], "expr": "scared"}}, [SHOT(s, "medium", angle="high", move="pull")]


def think(who, **_):
    s = who[0]
    return {s: {"actions": [A("thinking", 0.2)], "expr": "thinking"}}, [SHOT(s, "medium", move="push")]


def sad(who, **_):
    s = who[0]
    return {s: {"actions": [{**A("sad_slump", 0.2), "weight": 0.5}], "expr": "sad"}}, [SHOT(s, "medium", move="push")]


def celebrate(who, **_):
    perf = {c: {"actions": [A("celebrate", 0.15 + 0.1 * i)], "expr": "excited"} for i, c in enumerate(who)}
    return perf, [SHOT(who[0], "full", angle="low")]


def wave(who, **_):
    s = who[0]; perf = {s: {"actions": [A("wave", 0.2)], "expr": "happy"}}
    if len(who) > 1: perf[s]["gaze"] = who[1]
    return perf, [SHOT(s, "medium")]


def give(who, item=None, **_):
    """Hand something over: the item rides the giver's fist, then the taker's from the hand-over (1.1 s) to the end of the scene."""
    s, o = _two(who)
    perf = {s: {"gaze": o, "actions": [A("give", 0.2)], "expr": "smile"}, o: {"gaze": s, "expr_keys": [{"expr": "surprised", "at": 0.3}, {"expr": "joy", "at": 1.0}]}}
    if item:
        perf[s]["items"] = [{"prop": item, "bone": "handR", "from": 0, "to": 1.1}]
        perf[o]["items"] = [{"prop": item, "bone": "handL", "from": 1.1}]
    return perf, [SHOT(s, "two", **{"with": o}), SHOT(o, "medium", at=1.15)]


def high_five(who, **_):
    s, o = _two(who)
    return {s: {"gaze": o, "actions": [A("high_five", 0.2)], "expr": "excited"}, o: {"gaze": s, "actions": [A("high_five", 0.2, side="L")], "expr": "excited"}}, [SHOT(s, "two", **{"with": o})]


def phone(who, **_):
    s = who[0]
    return {s: {"actions": [A("phone", 0.1)], "expr": "neutral"}}, [SHOT(s, "medium", move="push")]


def fall(who, **_):
    s = who[0]
    return {s: {"actions": [A("fall", 0.2)], "expr": "shocked"}}, [SHOT(s, "full", intent_hint="action")]


def nod(who, **_):
    s = who[0]; perf = {s: {"actions": [A("nod", 0.2)], "expr": "smile"}}
    if len(who) > 1: perf[s]["gaze"] = who[1]
    return perf, [SHOT(s, "close")]


def refuse(who, **_):
    s = who[0]; perf = {s: {"actions": [A("shake_head", 0.2), A("cross_arms", 0.9)], "expr": "grumpy"}}
    if len(who) > 1: perf[s]["gaze"] = who[1]
    return perf, [SHOT(s, "medium", move="push")]


def look(who, **_):
    s = who[0]
    return {s: {"actions": [A("look_around", 0.1)], "expr": "suspicious"}}, [SHOT(s, "medium")]


def establish(who, **_):
    s = who[0]
    return {}, [SHOT(s, "wide")]


def say(who, size="medium", **_):
    """Plain line with no big body acting: the talk gesture only, the size the story asks for."""
    s = who[0]; perf = {s: {"actions": [A("gesture_talk", 0.15)]}}
    if len(who) > 1: perf[s]["gaze"] = who[1]; perf[who[1]] = {"gaze": s}
    return perf, [SHOT(s, size, move="push")]


# movement moments: the story builder fills in the destination (walk_to) from a set mark
def enter(who, **_):
    s = who[0]
    return {s: {"expr": "happy"}}, [SHOT(s, "full", judge="end")]  # static: they walk into the frame toward the lens, read on arrival


def run_away(who, **_):
    s = who[0]
    return {s: {"expr": "scared"}}, [SHOT(s, "full", move="follow")]


MOMENTS = {f.__name__: f for f in [talk, ask, argue, scold, comfort, hug, cry, laugh, shock, scared, think, sad, celebrate, wave, give, high_five,
                                   phone, fall, nod, refuse, look, establish, say, enter, run_away]}
MOVES = {"enter": "walk", "run_away": "run"}


def build(name: str, who: list[str], alt: int = 0, **kw) -> dict:
    if name not in MOMENTS: raise KeyError(f"unknown moment {name!r}; have {sorted(MOMENTS)}")
    perf, shots = MOMENTS[name](who, alt=alt, **kw)
    for sh in shots:
        h = sh["auto"].pop("intent_hint", None)
        if h: sh["intent"] = h
    return {"performance": perf, "shots": shots}


if __name__ == "__main__":
    for k, f in MOMENTS.items(): print(f"{k:11s} {(f.__doc__ or '').strip().splitlines()[0] if f.__doc__ else ''}")
