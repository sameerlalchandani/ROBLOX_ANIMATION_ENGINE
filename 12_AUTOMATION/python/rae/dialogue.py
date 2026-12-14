"""Dialogue reviewer (15 Dec, spec 5.2): reads every spoken line against the story and each speaker's bible page.

    python -m rae.dialogue 08_PRODUCTION/stories/<name>.story.json

The story craft gate (rae.storycraft) runs it, so a make sees its findings. Blocks are only the faults that break a
short; the rest are notes for the writer.

Blocks
- a line over 16 words (no short holds it; split it or cut it);
- the same line said twice;
- a line before the reveal that says the twist's truth (it gives the ending away);
- narration that repeats a spoken line (telling what we just heard).
Notes
- on-the-nose feeling ("I am so sad", "I feel..."): play it in the face and body instead;
- exposition ("as you know", "remember when", "like I told you");
- a line longer than the speaker's bible max_words;
- vocabulary out of character (a kid saying "therefore", an adult saying "bro") unless it is one of their tics;
- a speaker who says the listener's name in most of their lines;
- three spoken beats in a row with no action (talking heads);
- a question nobody answers.
"""
from __future__ import annotations
import json, re, sys
from pathlib import Path

ON_THE_NOSE = re.compile(r"\bI(?:'m| am)(?: so| really| very)? (?:sad|angry|happy|scared|upset|worried|nervous|excited|jealous|hurt|proud|confused)\b|\bI (?:feel|felt)\b|\bI'm feeling\b", re.I)
EXPOSITION = re.compile(r"\bas you know\b|\bremember when\b|\blike I (?:told|said)\b|\bas I (?:said|mentioned)\b|\byou know that\b", re.I)
ADULT_WORDS = {"therefore", "however", "indeed", "frankly", "regarding", "furthermore", "nevertheless", "consequently", "appreciate", "apparently", "essentially"}
KID_SLANG = {"bro", "lol", "sus", "bruh", "cringe", "lit", "noob", "yeet", "omg"}
ACTION = {"argue", "scold", "comfort", "hug", "cry", "laugh", "shock", "scared", "celebrate", "wave", "give", "high_five", "fall", "nod", "refuse",
          "pick_up", "put_down", "open_door", "close_door", "enter", "leave", "run_away", "stop", "turn", "insert"}
STOP = {"the", "a", "an", "to", "of", "and", "is", "it", "was", "his", "her", "he", "she", "i", "you", "in", "on", "my", "that", "because", "so", "be", "for", "at", "him"}


def _words(s): return re.findall(r"[a-z']+", s.lower())


def _content(s): return {w for w in _words(s) if w not in STOP and len(w) > 2}


def review(st: dict, speech: dict | None = None) -> dict:
    """speech {cast id: bible speech dict}; default = each cast entry's own "speech" (rae.bible.resolve fills it)."""
    speech = speech or {c: v.get("speech", {}) for c, v in st["cast"].items()}
    beats = [b for sc in st["scenes"] for b in sc["beats"]]
    tags = [b.get("tag") for b in beats]; rv = tags.index("reveal") if "reveal" in tags else len(beats)
    blocks, notes = [], []
    lines = [(i, b) for i, b in enumerate(beats) if b.get("line")]
    truth = _content((st.get("twist") or {}).get("truth", ""))
    seen = {}
    for i, b in lines:
        who = b["who"][0]; t = b["line"]; n = len(_words(t)); sp = speech.get(who, {}); tag = f"beat {i + 1} ({who}): \"{t}\""
        if n > 16: blocks.append(f"{tag} is {n} words: split or cut it")
        elif sp.get("max_words") and n > sp["max_words"]: notes.append(f"{tag} runs {n} words; {who} talks in up to {sp['max_words']}")
        key = " ".join(_words(t))
        if key in seen and "todo" not in key: blocks.append(f"{tag} repeats beat {seen[key] + 1} word for word")
        seen[key] = i
        if i < rv and truth and len(truth & _content(t)) >= max(3, 0.6 * len(truth)): blocks.append(f"{tag} says the twist before the reveal")
        if ON_THE_NOSE.search(t): notes.append(f"{tag} names the feeling: play it in the face and body instead")
        if EXPOSITION.search(t): notes.append(f"{tag} is exposition: show it, or cut the reminder")
        tics = {w.lower().strip("!?.,") for w in sp.get("tics", [])}
        ws = set(_words(t)) - tics
        if sp.get("vocabulary") == "kid" and ws & ADULT_WORDS: notes.append(f"{tag} uses adult words ({', '.join(sorted(ws & ADULT_WORDS))}) for a kid")
        if sp.get("vocabulary") == "adult" and ws & KID_SLANG: notes.append(f"{tag} uses kid slang ({', '.join(sorted(ws & KID_SLANG))}) for an adult")
    for b in beats:
        if b.get("narration"):
            nc = _content(b["narration"])
            for i, l in lines:
                lc = _content(l["line"])
                if lc and nc and len(nc & lc) >= 0.7 * min(len(nc), len(lc)) and len(nc & lc) >= 2: blocks.append(f"narration \"{b['narration']}\" repeats beat {i + 1}'s line")
    # name overuse: the listener's name in most of a speaker's lines
    by = {}
    for i, b in lines:
        if len(b["who"]) > 1: by.setdefault(b["who"][0], []).append((b["line"], b["who"][1]))
    for who, ls in by.items():
        named = sum(1 for t, o in ls if re.search(rf"(?<!my )\b{re.escape(o.replace('_', ' ').split()[-1].lower())}\b", t.lower()))
        if len(ls) >= 2 and named / len(ls) > 0.5: notes.append(f"{who} says the listener's name in {named} of {len(ls)} lines: real people rarely do")
    # talking heads and unanswered questions
    run = 0
    for i, b in enumerate(beats):
        run = run + 1 if b.get("line") and b.get("moment", "say") not in ACTION else 0
        if run == 3: notes.append(f"beats {i - 1}-{i + 1}: three lines with no action (talking heads): give one a move or a reaction")
        if b.get("line", "").rstrip().endswith("?") and len(b.get("who", [])) > 1 and i + 1 < len(beats):
            nx = beats[i + 1]
            if b["who"][1] not in nx.get("who", []) and not nx.get("narration") and nx.get("tag") != "hook" and i != 0:
                notes.append(f"beat {i + 1}'s question to {b['who'][1]} gets no answer or reaction from them")
    return {"ok": not blocks, "blocks": blocks, "notes": notes, "lines": len(lines)}


if __name__ == "__main__":
    from . import bible
    st = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")); st["cast"], bn = bible.resolve(st["cast"])
    r = review(st)
    print(f"dialogue: {'PASS' if r['ok'] else 'BLOCK'}  {r['lines']} lines")
    for m in bn: print("  bible ", m)
    for m in r["blocks"]: print("  BLOCK", m)
    for m in r["notes"]: print("  note ", m)
    sys.exit(0 if r["ok"] else 1)
