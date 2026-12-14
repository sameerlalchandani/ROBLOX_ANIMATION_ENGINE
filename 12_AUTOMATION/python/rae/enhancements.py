"""Enhancements switch (15 Dec, spec A-L): every behaviour added on top of the original library, by name, with one
flag that turns them all off and gives back the plain library result.

    python -m rae.story make <story> --plain           # every enhancement off for this run
    story file: "enhancements": false                  # the same, kept with the story
    story file: "enhancements": {"auto_foley": false}  # only the named ones off
    python -m rae.enhancements                         # list them

The switch only touches output choices. Safety gates (story craft, dialogue, clarity, shot, look, motion, regression)
stay on: they block faults, they do not change a passing video.
"""
from __future__ import annotations
import os

REGISTRY = {
    "motion_roblox":   ("14-15 Dec", "Roblox motion style (locked head, held talk pose, steady walk pace, cut-jumps under 1 m); off = natural motion and the old walk timing", "rae.story, rae.compiler"),
    "camera_variety":  ("14 Dec", "no two cuts in a row with the same camera move", "rae.story._vary_moves"),
    "background_life": ("14 Dec", "extras living in the set's life zone", "rae.story"),
    "ambient_world":   ("15 Dec", "one wind across trees and umbrellas, traffic on street sets", "rae.story -> world.wind / world.traffic"),
    "set_doors":       ("15 Dec", "working doors and wall switches in the bedroom sets (door entrances and exits need it)", "rae.story"),
    "auto_foley":      ("15 Dec", "switch clicks, doors, rustles, footsteps, car passes and set ambience in the mix", "rae.produce -> rae.foley"),
}


def active(st: dict) -> list[str]:
    """Names switched on for a story (or a production.json, which carries the resolved list)."""
    if isinstance(st.get("enhancements"), list): return list(st["enhancements"])
    if os.environ.get("RAE_PLAIN") == "1" or st.get("enhancements") is False: return []
    off = {k for k, v in (st.get("enhancements") or {}).items() if v is False} if isinstance(st.get("enhancements"), dict) else set()
    unknown = off - set(REGISTRY)
    if unknown: raise KeyError(f"unknown enhancement(s) {sorted(unknown)}; have {sorted(REGISTRY)}")
    return [k for k in REGISTRY if k not in off]


if __name__ == "__main__":
    for k, (when, what, where) in REGISTRY.items(): print(f"{k:16s} {when:10s} {what}  [{where}]")
