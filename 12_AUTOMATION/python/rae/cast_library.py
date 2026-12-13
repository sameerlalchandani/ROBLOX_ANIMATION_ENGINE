"""Cast library: ready characters for any story, built from the trained BENCH_022 cast (classic face, sculpted hair,
sculpted C-claw hands). Every archetype is cast-gated before it enters the library.

    python -m rae.cast_library            # writes 04_CHARACTER_LIBRARY/cast/<ID>.json + index.json + a gate scene
    node render/castcheck.mjs --scenes ../../04_CHARACTER_LIBRARY/cast/_gate_scene.json --out ../../04_CHARACTER_LIBRARY/cast/check

Use in a production: `make("MOM", "PRIYA", skin="#b9805a", top="#2a7a5a")` gives a recoloured copy with a new id.
`stage.scale` is the performance scale that keeps kids, teens and adults at the right heights next to each other.
"""
from __future__ import annotations
import json
from copy import deepcopy

from .paths import ROOT

BENCH = json.loads((ROOT / "08_PRODUCTION/benchmark_jobs/BENCH_022/cast.json").read_text(encoding="utf8"))
OUT = ROOT / "04_CHARACTER_LIBRARY" / "cast"

SKIN = {"fair": "#f0c8a0", "light": "#e0aa7a", "wheat": "#d09a68", "tan": "#c08654", "brown": "#9a6a44", "deep": "#6e4630"}
ADULT_SLIM = {"torsoW": 0.44, "torsoD": 0.26, "armW": 0.17, "legW": 0.2, "legUp": 0.27, "legLo": 0.25, "armUp": 0.3, "armLo": 0.26}
ADULT_MAN = {"torsoW": 0.55, "torsoD": 0.299, "armW": 0.196, "legW": 0.26, "legUp": 0.27, "legLo": 0.25, "armUp": 0.3, "armLo": 0.26}
ADULT_HEAVY = {"torsoW": 0.7, "torsoD": 0.42, "armW": 0.22, "legW": 0.3, "legUp": 0.26, "legLo": 0.24, "armUp": 0.3, "armLo": 0.26}
TEEN = {"legUp": 0.36, "legLo": 0.33, "torsoH": 0.66, "bigHead": 0.86}


def _base(bench, body_dims=None, build=None):
    c = deepcopy(BENCH[bench]); c.pop("hands", None); c.pop("motion", None)
    if build: c["body"]["build"] = build
    if body_dims is not None: c["body"]["dims"] = dict(body_dims)
    return c


def _arch(id_, name, bench, *, skin, hair, top, bottom, shoes="#3a2a20", dims=None, build=None, face=None, fh=None, acc=None, scale=1.2, posture=0.0, energy=1.0, tags=()):
    c = _base(bench, dims, build)
    c.update({"id": id_, "name": name, "skin": SKIN.get(skin, skin), "hair": hair, "facialHair": fh,
              "outfit": {"top": top, "bottom": bottom, "shoes": {"color": shoes}},
              "face": {"style": "classic", "browColor": hair.get("color", "#2a1c14") if hair.get("style") != "bald" else "#2a1c14", **(face or {})},
              "accessories": acc or None, "motion": {"energy": energy, "posture": posture}, "stage": {"scale": scale}, "tags": list(tags)})
    return c


GREY = "#c9c4bd"
ARCHETYPES = {a["id"]: a for a in [
    _arch("BOY", "boy, ~10", "KIDDAY", skin="tan", scale=0.92, energy=1.15, tags=["kid", "hero"],
          hair={"style": "messy", "color": "#3b2a1f", "sweep": 0.45, "fringeLen": 0.55, "fringeN": 6, "fringeW": 0.6},
          top={"color": "#e8b030", "sleeves": "short"}, bottom={"color": "#3a5a8a", "style": "shorts"}, shoes="#d8403a"),
    _arch("GIRL", "girl, ~10", "KIDDAY", skin="light", scale=0.92, energy=1.15, tags=["kid", "hero"], face={"lashes": True},
          hair={"style": "ponytail", "color": "#4a2c1c"}, top={"color": "#e05a8a", "sleeves": "short"}, bottom={"color": "#f2ead8", "style": "skirt"}, shoes="#f2f2f2"),
    _arch("SCHOOLKID", "schoolkid with backpack, ~10", "KIDDAY", skin="brown", scale=0.92, energy=1.1, tags=["kid", "school"],
          hair={"style": "crop", "color": "#1a1210"}, top={"color": "#f4f4f2", "style": "collar", "inner": "#2a4a8a", "sleeves": "short"},
          bottom={"color": "#2a3a5a", "style": "shorts"}, shoes="#1a1a1a", acc=[{"type": "backpack", "color": "#c8402a"}]),
    _arch("TEEN_BOY", "teen boy, ~15", "KIDDAY", skin="wheat", dims=TEEN, scale=0.98, tags=["teen"],
          hair={"style": "messy", "color": "#2a1c14", "sweep": 0.6, "fringeLen": 0.45}, top={"color": "#3a6a4a", "style": "hoodie", "sleeves": "long"},
          bottom={"color": "#2a2e3a", "style": "pants"}, shoes="#f2f2f2"),
    _arch("TEEN_GIRL", "teen girl, ~15", "KIDDAY", skin="tan", dims=TEEN, scale=0.98, tags=["teen"], face={"lashes": True},
          hair={"style": "long", "color": "#1e1410", "part": "center"}, top={"color": "#7a5ac8", "sleeves": "short"}, bottom={"color": "#3a4a6a", "style": "pants"}, shoes="#f2f2f2"),
    _arch("BULLY", "bully / rival, ~15", "KIDDAY", skin="light", dims={**TEEN, "torsoW": 0.64, "armW": 0.29}, scale=1.02, tags=["teen", "villain"],
          hair={"style": "crop", "color": "#141010"}, top={"color": "#2a2a2e", "style": "hoodie", "sleeves": "long"}, bottom={"color": "#4a4e5a", "style": "pants"}, shoes="#c82a2a"),
    _arch("MOM", "mom, 30s", "MOMDAY", skin="wheat", dims=ADULT_SLIM, tags=["adult", "parent"], face={"lashes": True},
          hair={"style": "long", "color": "#5a3220", "part": "center"}, top={"color": "#2a7a8a", "sleeves": "long"}, bottom={"color": "#2a2e3a", "style": "pants"}),
    _arch("DAD", "dad, 30s", "DADDAY", skin="tan", dims=ADULT_MAN, tags=["adult", "parent"], fh={"style": "beard", "color": "#2a1c14"},
          hair={"style": "messy", "color": "#2a1c14", "volume": 0.8, "fringeLen": 0.35, "sweep": 0.25},
          top={"color": "#8a9884", "pattern": "plaid", "patternColor": "#46523f", "sleeves": "long"}, bottom={"color": "#3a3e4a", "style": "pants"}),
    _arch("GRANDMA", "grandma, 70s", "MOMDAY", skin="light", dims=ADULT_SLIM, scale=1.12, posture=0.25, energy=0.7, tags=["adult", "elder"],
          hair={"style": "bun", "color": GREY, "low": True}, top={"color": "#b05a6a", "style": "cardigan", "sleeves": "long"},
          bottom={"color": "#5a4a6a", "style": "skirt"}, acc=[{"type": "glasses", "color": "#6a4a2a"}]),
    _arch("GRANDPA", "grandpa, 70s", "DADDAY", skin="brown", dims=ADULT_MAN, scale=1.12, posture=0.3, energy=0.7, tags=["adult", "elder"],
          hair={"style": "bald"}, fh={"style": "mustache", "color": GREY}, face={"browColor": GREY},
          top={"color": "#c8b88a", "style": "cardigan", "sleeves": "long"}, bottom={"color": "#6a5a4a", "style": "pants"}, acc=[{"type": "glasses", "color": "#2a2a2a"}]),
    _arch("TEACHER", "teacher, 40s", "MOMDAY", skin="tan", dims=ADULT_SLIM, tags=["adult", "school"], face={"lashes": True},
          hair={"style": "bob", "color": "#2a1c14"}, top={"color": "#f2ead8", "style": "collar", "inner": "#c8402a", "sleeves": "long"},
          bottom={"color": "#3a4a6a", "style": "skirt"}, acc=[{"type": "glasses", "color": "#8a2a2a"}]),
    _arch("SHOPKEEPER", "shopkeeper, 50s", "DADDAY", skin="wheat", dims=ADULT_HEAVY, tags=["adult", "town"], fh={"style": "mustache", "color": "#1a120c"},
          hair={"style": "crop", "color": "#2a1c14"}, top={"color": "#c84a2a", "pattern": "stripes", "patternColor": "#f2ead8", "sleeves": "short"},
          bottom={"color": "#5a4a3a", "style": "pants"}),
    _arch("POLICE", "police officer", "DADDAY", skin="brown", dims={**ADULT_MAN, "torsoW": 0.6}, tags=["adult", "town", "uniform"], fh={"style": "mustache", "color": "#1a120c"},
          hair={"style": "crop", "color": "#141010"}, top={"color": "#2a3a5a", "style": "collar", "inner": "#9ab0d0", "sleeves": "long"},
          bottom={"color": "#22304a", "style": "pants"}, shoes="#141414", acc=[{"type": "cap", "color": "#1e2a44", "badge": "#e8c040"}, {"type": "watch"}]),
    _arch("DOCTOR", "doctor", "MOMDAY", skin="fair", dims=ADULT_SLIM, tags=["adult", "town", "uniform"], face={"lashes": True},
          hair={"style": "ponytail", "color": "#3a2418"}, top={"color": "#f6f6f4", "style": "collar", "inner": "#4aa0b8", "sleeves": "long"},
          bottom={"color": "#4aa0b8", "style": "pants"}, shoes="#f2f2f2", acc=[{"type": "necklace", "color": "#4a4a4a"}]),
    _arch("BIG_MAN", "big man (worker, uncle, bodyguard)", "DADDAY", skin="deep", dims=ADULT_HEAVY, scale=1.25, tags=["adult", "town"], fh={"style": "beard", "color": "#141010"},
          hair={"style": "crop", "color": "#141010"}, top={"color": "#3a6a3a", "sleeves": "short"}, bottom={"color": "#3a3a3a", "style": "pants"}),
]}


def make(arch: str, id_: str, name: str | None = None, skin: str | None = None, top: str | None = None, bottom: str | None = None, hair: str | None = None, **over) -> dict:
    """A production copy of an archetype: new id, optional recolours, dict overrides merged one level deep."""
    if arch not in ARCHETYPES: raise KeyError(f"unknown archetype {arch!r}; have {sorted(ARCHETYPES)}")
    c = deepcopy(ARCHETYPES[arch]); c["id"] = id_
    if name: c["name"] = name
    if skin: c["skin"] = SKIN.get(skin, skin)
    if top: c["outfit"]["top"]["color"] = top
    if bottom: c["outfit"]["bottom"]["color"] = bottom
    if hair: c["hair"]["color"] = hair
    for k, v in over.items():
        if isinstance(v, dict) and isinstance(c.get(k), dict): c[k].update(v)
        else: c[k] = v
    return c


def write():
    OUT.mkdir(parents=True, exist_ok=True)
    for k, c in ARCHETYPES.items(): (OUT / f"{k}.json").write_text(json.dumps(c, indent=1), encoding="utf8")
    (OUT / "index.json").write_text(json.dumps({k: {"name": c["name"], "tags": c["tags"], "scale": c["stage"]["scale"]} for k, c in ARCHETYPES.items()}, indent=1), encoding="utf8")
    (OUT / "_gate_scene.json").write_text(json.dumps({"id": "CAST_LIBRARY", "characters": list(ARCHETYPES.values())}), encoding="utf8")
    print(f"{len(ARCHETYPES)} archetypes -> {OUT}")


if __name__ == "__main__":
    write()
