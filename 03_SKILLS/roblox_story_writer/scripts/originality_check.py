"""Originality check: flag script lines that echo the reference transcripts.

    python -P originality_check.py <script.md> [--ngram 5] [--fuzzy 0.7]

Flags (a) any shared word n-gram (default 5 words) and (b) any line (5+ words) whose word-level similarity to a reference line is
>= threshold (default 0.7). Common stock phrases ("in this town") are allowed because they are a format convention, not content.
Exit code 1 if anything is flagged.
"""
import argparse, difflib, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TX = ROOT / "01_REFERENCE_LIBRARY" / "transcripts"
ALLOWED = {"in this town", "in this town every", "in this town the", "in this town if"}


def norm(s):
    return re.sub(r"[^a-z0-9' ]", " ", s.lower()).split()


def ref_lines():
    out = []
    for f in sorted(TX.glob("REF_*.txt")):
        for ln in f.read_text(encoding="utf-8").splitlines():
            t = re.sub(r"^\[[^\]]*\]\s*", "", ln).strip()
            if t: out.append((f.stem, t))
    return out


def script_lines(md: Path):
    lines = []
    for ln in md.read_text(encoding="utf-8").splitlines():
        if ln.startswith("|") and not set(ln) <= set("|-: "):
            cells = [c.strip() for c in ln.strip("|").split("|")]
            if len(cells) >= 4 and cells[0].isdigit(): lines.append(cells[3])
    return lines


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("script"); ap.add_argument("--ngram", type=int, default=5); ap.add_argument("--fuzzy", type=float, default=0.7)
    a = ap.parse_args()
    refs = ref_lines()
    grams = {}
    for vid, t in refs:
        w = norm(t)
        for i in range(len(w) - a.ngram + 1):
            grams.setdefault(" ".join(w[i:i + a.ngram]), vid)
    flagged = 0
    for line in script_lines(Path(a.script)):
        w = norm(line); hits = set()
        for i in range(len(w) - a.ngram + 1):
            g = " ".join(w[i:i + a.ngram])
            if g in grams and not any(g.startswith(x) for x in ALLOWED): hits.add(f"ngram '{g}' ({grams[g]})")
        # word-level similarity (character-level over-flags short lines that only share grammar, e.g. "the whole town ...")
        if len(w) >= 5:
            for vid, t in refs:
                tw = norm(t)
                r = difflib.SequenceMatcher(None, w, tw, autojunk=False).ratio()
                if r >= a.fuzzy: hits.add(f"similar {r:.2f} to {vid}: '{t}'")
        if hits:
            flagged += 1; print(f"FLAG: {line}\n   " + "\n   ".join(sorted(hits)))
    print(f"checked {len(script_lines(Path(a.script)))} lines against {len(refs)} reference lines: {flagged} flagged")
    sys.exit(1 if flagged else 0)


if __name__ == "__main__":
    main()
