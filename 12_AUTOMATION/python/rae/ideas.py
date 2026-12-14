"""Story idea finder (14 Dec, master spec section 3): original concepts that the engine can actually shoot.

    python -m rae.ideas                      # rank every premise, write 08_PRODUCTION/ideas/ideas.md + ideas.json
    python -m rae.ideas --theme school       # only premises tagged with that theme
    python -m rae.ideas skeleton report_card # write 08_PRODUCTION/stories/<id>.story.json: header + tagged beat outline, lines "TODO"

A premise is a concept record: logline, hook question, twist (mechanism, what the viewer assumes, the truth), the roles,
the sets, the clue prop and a three-scene plan (hook in the present, the clue in a flashback, the reveal back in the present).
Every premise is checked against what exists: sets in sets.json, archetypes in cast_library, props in the engine,
moments in rae.moments, and the twist mechanism in rae.storycraft. Ranking rewards a conflict hook, a planted clue,
an emotional payoff and novelty against stories already written (same mechanism or same set pair costs points).
The skeleton is filled in by the writer (Claude, in the one-prompt flow); storycraft blocks any "TODO" left in it.
"""
from __future__ import annotations
import json, re, sys
from pathlib import Path

from .paths import ROOT
from . import storycraft, moments as MO, cast_library as CL

SETS_FILE = ROOT / "05_WORLD_LIBRARY" / "scene_templates" / "sets.json"
STORIES = ROOT / "08_PRODUCTION" / "stories"
OUT = ROOT / "08_PRODUCTION" / "ideas"
ENGINE_SRC = ROOT / "12_AUTOMATION" / "engine" / "src" / "world"

# roles: accuser (opens the conflict), suspect (the hero we follow), holder (knows the truth), extra (optional third)
PREMISES = [
    {"id": "lost_homework", "theme": ["school", "family"], "title": "The Lost Homework",
     "logline": "A boy's finished homework vanishes overnight; his mom walks into class holding it, because she took it to show off his essay about her.",
     "hook_question": "Where did his homework go?", "thumbnail": "WHO TOOK IT?",
     "twist": ["motive reversal", "He lost it, or someone took it to get him in trouble.", "Mom took it because his essay was about her and she was too proud not to show it."],
     "roles": {"accuser": "TEACHER", "suspect": "BOY", "holder": "MOM"}, "sets": ["classroom_day", "bedroom_night", "classroom_day"], "prop": "notebook", "payoff": "pride"},
    {"id": "report_card", "theme": ["school", "family"], "title": "The Hidden Report Card",
     "logline": "A girl hides her report card and Mom assumes she failed; it is a top score she was saving as a birthday present for Mom.",
     "hook_question": "What is she hiding from Mom?", "thumbnail": "SHE HID IT",
     "twist": ["motive reversal", "She failed and is hiding it.", "She came first and wanted to give it to Mom on her birthday."],
     "roles": {"accuser": "MOM", "suspect": "GIRL", "holder": "TEACHER"}, "sets": ["bedroom_day", "classroom_day", "bedroom_day"], "prop": "notebook", "payoff": "pride"},
    {"id": "hospital_night", "theme": ["school", "family"], "title": "The Sleepy Student",
     "logline": "A boy falls asleep in a test and the teacher calls him lazy; he spent the night at the hospital holding his grandpa's hand.",
     "hook_question": "Why did he sleep through the test?", "thumbnail": "SLEEPING IN CLASS?",
     "twist": ["misunderstood sacrifice", "He stayed up gaming.", "He stayed at the hospital all night so Grandpa would not be alone."],
     "roles": {"accuser": "TEACHER", "suspect": "BOY", "holder": "GRANDPA"}, "sets": ["classroom_day", "hospital_day", "classroom_day"], "prop": "notebook", "payoff": "tears"},
    {"id": "late_dad", "theme": ["family"], "title": "Dad Is Late Again",
     "logline": "Dad misses bedtime every night and his son thinks he does not care; he has been working late to buy the gamepad the boy wanted.",
     "hook_question": "Why is Dad never home?", "thumbnail": "WHERE IS DAD?",
     "twist": ["misunderstood sacrifice", "Dad cares more about work.", "Dad took extra shifts to buy the present his son asked for."],
     "roles": {"accuser": "BOY", "suspect": "DAD", "holder": "MOM"}, "sets": ["bedroom_night", "office_day", "bedroom_night"], "prop": "gamepad", "payoff": "hug"},
    {"id": "bully_lunch", "theme": ["school", "friendship"], "title": "The Lunch Thief",
     "logline": "A bully takes a kid's lunch every day; the kid follows him and sees he gives it to his little sister because there is no food at home.",
     "hook_question": "Why does he steal the same lunch every day?", "thumbnail": "HE TOOK IT AGAIN",
     "twist": ["identity reinterpretation", "He is just mean.", "He feeds his little sister with it; the bully is the hungry one."],
     "roles": {"accuser": "BOY", "suspect": "BULLY", "holder": "SCHOOLKID"}, "sets": ["classroom_day", "city_street_day", "classroom_day"], "prop": "groceryBag", "payoff": "friendship"},
    {"id": "police_run", "theme": ["street"], "title": "Running Boy",
     "logline": "A police officer chases a boy running from a shop with a bag; he was running to return the extra change the shopkeeper gave him by mistake.",
     "hook_question": "Why is he running from the shop?", "thumbnail": "STOP RIGHT THERE!",
     "twist": ["truthful misdirection", "He stole from the shop.", "He was rushing back the money the shopkeeper overpaid him."],
     "roles": {"accuser": "POLICE", "suspect": "BOY", "holder": "SHOPKEEPER"}, "sets": ["city_street_day", "shop_day", "city_street_day"], "prop": "groceryBag", "payoff": "pride"},
    {"id": "grandma_night", "theme": ["family"], "title": "Grandma's Secret",
     "logline": "Grandma sneaks out every evening and the family fears the worst; she has been going to class to learn to read her grandson's letters.",
     "hook_question": "Where does Grandma go every night?", "thumbnail": "GRANDMA LEFT AGAIN",
     "twist": ["identity reinterpretation", "Grandma is ill and hiding it.", "Grandma is learning to read so she can read his letters herself."],
     "roles": {"accuser": "MOM", "suspect": "GRANDMA", "holder": "TEACHER"}, "sets": ["bedroom_day", "classroom_day", "bedroom_day"], "prop": "note", "payoff": "tears"},
    {"id": "copied_test", "theme": ["school"], "title": "Who Copied?",
     "logline": "The teacher catches two identical tests and blames the quiet girl; the names were swapped and she was the one copied.",
     "hook_question": "Who really copied the test?", "thumbnail": "CAUGHT CHEATING?",
     "twist": ["changed detail", "The quiet girl copied.", "Her name was written on his paper: she wrote the original."],
     "roles": {"accuser": "TEACHER", "suspect": "GIRL", "holder": "SCHOOLKID"}, "sets": ["classroom_day", "classroom_day", "classroom_day"], "prop": "notebook", "payoff": "justice"},
    {"id": "sandcastle", "theme": ["friendship", "outdoor"], "title": "The Sandcastle Wrecker",
     "logline": "Someone keeps knocking down a girl's sandcastle and she blames her brother; he was moving it away from the tide that was about to wash it away.",
     "hook_question": "Who keeps wrecking her sandcastle?", "thumbnail": "WHO DID THIS?",
     "twist": ["cause-effect reversal", "Her brother wrecks it to annoy her.", "He was saving it from the tide, one tower at a time."],
     "roles": {"accuser": "GIRL", "suspect": "BOY", "holder": "DAD"}, "sets": ["beach_day", "beach_day", "beach_day"], "prop": "sandcastle", "payoff": "hug"},
    {"id": "doctor_mask", "theme": ["family"], "title": "The Doctor's Visit",
     "logline": "A boy refuses to visit his sick mom at the hospital and everyone calls him heartless; he was saving his pocket money in the shop to buy her favourite fruit.",
     "hook_question": "Why won't he visit his mom?", "thumbnail": "HE REFUSED",
     "twist": ["misunderstood sacrifice", "He does not care about his mom.", "He worked at the shop all week to bring her the fruit she loves."],
     "roles": {"accuser": "DOCTOR", "suspect": "BOY", "holder": "SHOPKEEPER"}, "sets": ["hospital_day", "shop_day", "hospital_day"], "prop": "groceryBag", "payoff": "tears"},
    {"id": "forest_map", "theme": ["outdoor", "family"], "title": "Grandpa's Map",
     "logline": "Two kids get lost following a strange map in the forest; it was drawn by their grandpa as a boy, and it leads them to the tent where he waits.",
     "hook_question": "Who drew the map?", "thumbnail": "LOST IN THE FOREST",
     "twist": ["mystery opens mystery", "A stranger is luring them.", "Grandpa drew it fifty years ago and planned the whole trip."],
     "roles": {"accuser": "GIRL", "suspect": "BOY", "holder": "GRANDPA"}, "sets": ["forest_day", "bedroom_day", "forest_day"], "prop": "note", "payoff": "hug"},
    {"id": "office_cake", "theme": ["family", "work"], "title": "Mom's Bad Day",
     "logline": "Mom's boss yells at her for leaving early every Friday; the boss later learns she leaves to pick up the boss's own lost son from school.",
     "hook_question": "Why does she leave early every Friday?", "thumbnail": "YOU'RE FIRED?",
     "twist": ["protective antagonist", "She is lazy.", "She has been picking up the boss's son, who waits alone every Friday."],
     "roles": {"accuser": "BIG_MAN", "suspect": "MOM", "holder": "SCHOOLKID"}, "sets": ["office_day", "classroom_day", "office_day"], "prop": "note", "payoff": "justice"},
]


def _props() -> set[str]:
    names = set()
    for f in ENGINE_SRC.glob("*.js"):
        names |= set(re.findall(r"^export function (\w+)", f.read_text(encoding="utf-8"), re.M))
    return names


def feasible(p: dict, sets: dict, props: set[str]) -> list[str]:
    """What stops this premise being shot today (empty = ready)."""
    bad = [f"no set {s}" for s in p["sets"] if s not in sets]
    bad += [f"no archetype {a}" for a in p["roles"].values() if a not in CL.ARCHETYPES]
    if p.get("prop") and p["prop"] not in props: bad.append(f"no prop {p['prop']}")
    if p["twist"][0] not in storycraft.MECHANISMS: bad.append(f"unknown twist mechanism {p['twist'][0]}")
    return bad


def _written() -> list[dict]:
    out = []
    for f in STORIES.glob("*.story.json"):
        try: st = json.loads(f.read_text(encoding="utf-8"))
        except Exception: continue
        out.append({"mech": (st.get("twist") or {}).get("mechanism"), "sets": {s.get("set") for s in st.get("scenes", [])}, "title": st.get("title")})
    return out


HOOK_WORDS = re.compile(r"\b(why|who|where|what|how)\b", re.I)
PAYOFF = {"tears": 3, "hug": 2, "pride": 3, "justice": 2, "friendship": 2}


def score(p: dict, done: list[dict]) -> tuple[float, list[str]]:
    why, s = [], 0.0
    if HOOK_WORDS.search(p["hook_question"]): s += 2; why.append("question hook")
    if p.get("prop"): s += 2; why.append(f"clue prop: {p['prop']}")
    s += PAYOFF.get(p["payoff"], 1); why.append(f"payoff: {p['payoff']}")
    if len(set(p["sets"])) >= 2: s += 1; why.append("two places (present + flashback)")
    for d in done:
        if d["title"] == p["title"]: s -= 10; why.append("already written")
        elif d["mech"] == p["twist"][0]: s -= 1.5; why.append(f"same twist as {d['title']}")
        if d["sets"] and d["sets"] == set(p["sets"]): s -= 1; why.append(f"same sets as {d['title']}")
    return round(s, 1), why


def find(theme: str | None = None) -> list[dict]:
    sets = {k: v for k, v in json.loads(SETS_FILE.read_text(encoding="utf-8")).items() if not k.startswith("_")}
    props, done = _props(), _written(); rows = []
    for p in PREMISES:
        if theme and theme not in p["theme"]: continue
        sc, why = score(p, done); bad = feasible(p, sets, props)
        rows.append({**p, "score": sc if not bad else -99, "why": why, "blocked": bad})
    rows.sort(key=lambda r: -r["score"])
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "ideas.json").write_text(json.dumps(rows, indent=1), encoding="utf-8")
    md = ["# Story ideas (ranked)", "", "Concept records the engine can shoot today. `python -m rae.ideas skeleton <id>` writes the story outline.", ""]
    for r in rows:
        md += [f"## {r['title']}  (`{r['id']}`, score {r['score']})", f"**Hook:** {r['hook_question']}  ", f"**Logline:** {r['logline']}  ",
               f"**Twist ({r['twist'][0]}):** viewers think *{r['twist'][1]}* Truth: {r['twist'][2]}  ",
               f"**Sets:** {' → '.join(r['sets'])} · **Clue:** {r.get('prop')} · **Cast:** {', '.join(f'{k}={v}' for k, v in r['roles'].items())}  ",
               f"**Why:** {'; '.join(r['why'])}" + (f"  \n**Blocked:** {'; '.join(r['blocked'])}" if r["blocked"] else ""), ""]
    (OUT / "ideas.md").write_text("\n".join(md), encoding="utf-8")
    return rows


def skeleton(pid: str) -> Path:
    """story.json outline for a premise: header filled, beats tagged, every line "TODO" (storycraft blocks until written)."""
    p = next((x for x in PREMISES if x["id"] == pid), None)
    if not p: raise KeyError(f"no premise {pid!r}; have {[x['id'] for x in PREMISES]}")
    R = {k: k.upper() for k in p["roles"]}; A, S, H = R["accuser"], R["suspect"], R["holder"]
    prop = p.get("prop"); s1, s2, s3 = p["sets"]
    T = "TODO"
    scenes = [
        {"id": "S1", "set": s1, "beats": [
            {"tag": "hook", "moment": "ask", "who": [A, S], "line": T},
            {"tag": "complication", "moment": "scared", "who": [S], "narration": T}]},
        {"id": "S2", "set": s2, **({"props": [{"prop": prop, "name": "clue", "on": [0.5, -1.1], "hide_at": 5}]} if prop else {}), "beats": [
            {"moment": "establish", "who": [S], "narration": T},
            *([{"tag": "clue", "moment": "insert", "who": [S], "prop": "clue", "narration": T}] if prop else []),
            {"tag": "clue", "moment": "say", "who": [H, S], "line": T, **({"look_at": "clue", "look_at_time": 0.5} if prop else {})},
            {"tag": "complication", "moment": "shock", "who": [S], "line": T}]},
        {"id": "S3", "set": s3, "beats": [
            {"tag": "complication", "moment": "scold", "who": [A, S], "line": T},
            {"moment": "enter", "who": [H], "to": "center"},
            {"tag": "misdirect", "moment": "say", "who": [H, A], "line": T},
            {"tag": "reveal", "moment": "say", "who": [A, H], "line": T, "expr": "surprised"},
            {"tag": "payoff", "moment": "laugh", "who": [H, A], "line": T},
            {"tag": "sting", "moment": "shock", "who": [S], "line": T}]}]
    st = {"id": f"STORY_{pid.upper()}", "title": p["title"], "slug": pid.replace("_", "-"), "logline": p["logline"], "hook_question": p["hook_question"],
          "thumbnail_text": p["thumbnail"], "twist": dict(zip(("mechanism", "assumption", "truth"), p["twist"])),
          "metadata": {"hashtags": ["roblox", "robloxanimation", "robloxstory", *p["theme"]]},
          "cast": {R[k]: {"arch": v} for k, v in p["roles"].items()}, "scenes": scenes,
          "_note": "Outline from rae.ideas. Write every TODO line, rename the cast, place people with scene 'place' if needed, then: python -m rae.storycraft <this file>"}
    f = STORIES / f"{pid}.story.json"
    if f.exists(): raise FileExistsError(f"{f} exists: not overwriting a written story")
    f.write_text(json.dumps(st, indent=1, ensure_ascii=False), encoding="utf-8")
    return f


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["skeleton"]: print(skeleton(a[1]))
    else:
        th = a[a.index("--theme") + 1] if "--theme" in a else None
        for r in find(th): print(f"{r['score']:6} {r['id']:16s} {r['hook_question']}" + (f"   BLOCKED: {'; '.join(r['blocked'])}" if r["blocked"] else ""))
