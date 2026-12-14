"""Lip-sync: turns word (or character) timings into a viseme track the engine's FaceRig understands.

Viseme set (matches engine/src/characters/FaceRig.js VISEMES): rest, M (b/m/p), A (open), E (wide), I (narrow-wide),
O (round), U (pucker), F (f/v), L (l/th/t/d/n tongue), S (s/z/ch/j teeth).

Source timing priority: ElevenLabs character alignment (exact) > Whisper word timestamps (distributed by letters).
English grapheme-to-viseme rules are approximate but readable at Roblox-face fidelity; digraphs handled first.
"""
from __future__ import annotations
import re

DIGRAPHS = [
    ("tion", ["S", "U", "L"]), ("ough", ["O"]), ("igh", ["A", "I"]), ("ch", ["S"]), ("sh", ["S"]), ("th", ["L"]),
    ("ph", ["F"]), ("wh", ["U"]), ("ee", ["I"]), ("ea", ["I"]), ("oo", ["U"]), ("ou", ["A", "U"]), ("ow", ["A", "U"]),
    ("ai", ["E"]), ("ay", ["E"]), ("oi", ["O", "I"]), ("oy", ["O", "I"]), ("qu", ["U"]), ("ck", ["E"]), ("ng", ["E"]),
]
LETTER = {
    "a": "A", "e": "E", "i": "I", "o": "O", "u": "U", "y": "I",
    "b": "M", "m": "M", "p": "M", "f": "F", "v": "F", "w": "U", "r": "O",
    "l": "L", "t": "L", "d": "L", "n": "L", "s": "S", "z": "S", "c": "S", "j": "S", "g": "E", "k": "E", "q": "U",
    "x": "S", "h": None,
}


def word_to_visemes(word: str) -> list[str]:
    w = re.sub(r"[^a-z']", "", word.lower())
    out, i = [], 0
    while i < len(w):
        for dg, vs in DIGRAPHS:
            if w.startswith(dg, i):
                out.extend(vs); i += len(dg); break
        else:
            v = LETTER.get(w[i])
            if v: out.append(v)
            i += 1
    # collapse repeats so the mouth doesn't flutter on double letters
    collapsed = []
    for v in out:
        if not collapsed or collapsed[-1] != v: collapsed.append(v)
    return collapsed or ["rest"]


def from_words(words: list[dict], min_hold: float = 0.055) -> list[dict]:
    """words: [{w, s, e}] in seconds -> [{t, v}] viseme keys with rests in gaps longer than 0.12s."""
    keys: list[dict] = []
    prev_end = None
    for wd in words:
        s, e = float(wd["s"]), float(wd["e"])
        if prev_end is not None and s - prev_end > 0.12:
            keys.append({"t": round(prev_end + 0.02, 3), "v": "rest"})
        vs = word_to_visemes(wd["w"])
        span = max(e - s, min_hold * len(vs))
        step = span / len(vs)
        for k, v in enumerate(vs):
            keys.append({"t": round(s + k * step, 3), "v": v})
        prev_end = s + span
    if prev_end is not None:
        keys.append({"t": round(prev_end + 0.02, 3), "v": "rest"})
    return _thin(keys, min_hold)


def from_char_alignment(chars: list[str], starts: list[float], ends: list[float], min_hold: float = 0.05) -> list[dict]:
    """ElevenLabs /with-timestamps alignment -> viseme keys (exact per-character timing)."""
    words, cur, cs, ce = [], "", None, None
    for ch, s, e in zip(chars, starts, ends):
        if ch.strip() and ch not in ",.!?;:\"":
            if cs is None: cs = s
            cur += ch; ce = e
        else:
            if cur: words.append({"w": cur, "s": cs, "e": ce})
            cur, cs, ce = "", None, None
    if cur: words.append({"w": cur, "s": cs, "e": ce})
    return from_words(words, min_hold), words


def _thin(keys: list[dict], min_hold: float) -> list[dict]:
    out = []
    for k in keys:
        if out and k["t"] - out[-1]["t"] < min_hold:
            # keep the more open shape when two land too close together (reads better on screen)
            rank = {"A": 5, "O": 4, "E": 3, "I": 2, "U": 2, "L": 1, "S": 1, "F": 1, "M": 0, "rest": 0}
            if rank.get(k["v"], 0) > rank.get(out[-1]["v"], 0): out[-1]["v"] = k["v"]
            continue
        out.append(k)
    return out


def stress_words(words: list[dict], emphasis: list[str] | None = None) -> list[dict]:
    """Mark words that should get a head-bob beat: explicit emphasis, long words, or words before punctuation."""
    emph = {e.lower().strip(".,!?") for e in (emphasis or [])}
    out = []
    for wd in words:
        w = wd["w"].lower().strip(".,!?\"'")
        out.append({**wd, "stress": w in emph or len(w) >= 6 or wd["w"].rstrip("\"'").endswith(("!", "?"))})  # the word that carries ! or ? lands the line
    return out


def align_script_words(text: str, words: list[dict]) -> list[dict]:
    """Return the SCRIPT's tokens carrying timings from recognised/aligned words.

    Captions must show what was written, never what an ASR heard ("Theo" -> "Feel", "ten dollars" -> "$10").
    Matched tokens copy timing; mismatched runs share the time span of the recognised run they replace.
    """
    import difflib, re
    toks = text.split()
    if not words: return []
    norm = lambda s: re.sub(r"[^\w']", "", s.lower())
    a = [norm(t) for t in toks]; b = [norm(w["w"]) for w in words]
    out = [None] * len(toks)
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            for k in range(i2 - i1): out[i1 + k] = {"w": toks[i1 + k], "s": words[j1 + k]["s"], "e": words[j1 + k]["e"]}
        elif i2 > i1:
            if j2 > j1: s0, e0 = words[j1]["s"], words[j2 - 1]["e"]
            else:
                s0 = words[j1 - 1]["e"] if j1 > 0 else words[0]["s"]
                e0 = words[j1]["s"] if j1 < len(words) else words[-1]["e"]
                if e0 - s0 < 0.08 * (i2 - i1): e0 = s0 + 0.08 * (i2 - i1)
            n = i2 - i1; step = (e0 - s0) / n
            for k in range(n): out[i1 + k] = {"w": toks[i1 + k], "s": round(s0 + k * step, 3), "e": round(s0 + (k + 1) * step, 3)}
    return [o for o in out if o]
