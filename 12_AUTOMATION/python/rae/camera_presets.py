"""Cinematic camera presets. Each preset turns a story intent (subject, emotion, shot size) into an engine shot.

Offsets in {"rel": "CHAR.part", "offset": [x, y, z]} are in the character's local frame: +z is where the character
faces, +x is the character's left, +y up. That keeps framing correct wherever the character stands or turns.
Reference-derived defaults (see 02_RESEARCH/camera_analysis): portrait 9:16, mostly frontal/near-frontal framing,
frequent close-ups, slow push-ins on emotional lines, cuts every ~1.5-3 s on caption phrases, minimal roll.
"""
from __future__ import annotations


def _rel(char, part, off, unit=None):
    """Offsets in metres, or in 'head' widths / 'body' heights so framing holds for kids and adults alike."""
    d = {"rel": f"{char}.{part}", "offset": [round(v, 4) for v in off]}
    if unit: d["unit"] = unit
    return d


H = 1.94  # adult character height in metres: legacy metre defaults below are divided by it to become 'body' units


def establishing(anchor="street_center", height=6.5, dist=16, side=0.0, push=0.18, fov=40, look_offset=(0, 2.5, -8), **_):
    return {"kind": "dolly", "from": {"anchor": anchor, "offset": [side, height, dist]},
            "to": {"anchor": anchor, "offset": [side * 0.9, height * (1 - push * 0.5), dist * (1 - push)]},
            "lookAt": {"anchor": anchor, "offset": list(look_offset)}, "fov": fov, "dof": {"enabled": False}, "handheld": 0.1}


def street_axis(anchor="street_center", x_from=-30, x_to=-24, height=5.0, look_ahead=40, fov=46, **_):
    """Camera on the road looking down the street (vanishing-point symmetry the references use often)."""
    return {"kind": "dolly", "from": {"anchor": anchor, "offset": [x_from, height, 0]}, "to": {"anchor": anchor, "offset": [x_to, height, 0]},
            "lookAt": {"anchor": anchor, "offset": [x_from + look_ahead, 1.0, 0]}, "fov": fov, "dof": {"enabled": False}, "handheld": 0.15}


def wide(subject, dist=5.2, height=0.35, side=0.8, fov=36, push=0.12, **_):
    return {"kind": "dolly", "from": _rel(subject, "chest", [(side) / H, (height) / H, (dist) / H], "body"), "to": _rel(subject, "chest", [(side * 0.85) / H, (height) / H, (dist * (1 - push)) / H], "body"),
            "lookAt": _rel(subject, "chest", [(0) / H, (0.05) / H, (0) / H], "body"), "fov": fov, "dof": {"fstop": 5.6}}


def full_body(subject, dist=3.6, height=0.1, side=0.4, fov=34, push=0.1, **_):
    return {"kind": "dolly", "from": _rel(subject, "hips", [(side) / H, (height + 0.2) / H, (dist) / H], "body"), "to": _rel(subject, "hips", [(side * 0.8) / H, (height + 0.2) / H, (dist * (1 - push)) / H], "body"),
            "lookAt": _rel(subject, "hips", [(0) / H, (0.25) / H, (0) / H], "body"), "fov": fov, "dof": {"fstop": 4}}


def medium(subject, dist=2.6, side=0.25, height=0.05, fov=32, push=0.1, **_):
    """Waist up with headroom (head top ~10% below frame top)."""
    return {"kind": "dolly", "from": _rel(subject, "chest", [(side) / H, (height + 0.28) / H, (dist) / H], "body"), "to": _rel(subject, "chest", [(side * 0.8) / H, (height + 0.25) / H, (dist * (1 - push)) / H], "body"),
            "lookAt": _rel(subject, "chest", [(0) / H, (0.3) / H, (0) / H], "body"), "fov": fov, "dof": {"fstop": 2.8}}


def close_up(subject, dist=6.0, side=0.35, height=0.05, fov=30, push=0.12, **_):
    """Head and shoulders; head ~55% of frame width (portrait). Units: head widths."""
    return {"kind": "dolly", "from": _rel(subject, "head", [side, height, dist], "head"), "to": _rel(subject, "head", [side * 0.7, height, dist * (1 - push)], "head"),
            "lookAt": _rel(subject, "head", [0, -0.12, 0], "head"), "fov": fov, "dof": {"fstop": 2.0}}


def extreme_close(subject, dist=4.0, fov=28, push=0.08, **_):
    return {"kind": "dolly", "from": _rel(subject, "eyes", [0.05, 0, dist], "head"), "to": _rel(subject, "eyes", [0.05, 0, dist * (1 - push)], "head"),
            "lookAt": _rel(subject, "eyes", [0, -0.05, 0], "head"), "fov": fov, "dof": {"fstop": 1.8}}


def snap_zoom(subject, fov=34, fov_to=22, dist=6.0, **_):
    """Fast punch-in for comedic/shock reactions (head ~48% -> ~75% of width)."""
    return {"kind": "dolly", "from": _rel(subject, "head", [0.15, 0, dist], "head"), "to": _rel(subject, "head", [0.15, 0, dist * 0.92], "head"),
            "lookAt": _rel(subject, "head", [0, -0.05, 0], "head"), "fov": fov, "fovTo": fov_to, "ease": "outQuint", "dof": {"fstop": 2.0}, "shake": 0.4}


def low_angle(subject, dist=2.4, fov=34, **_):
    return {"kind": "dolly", "from": _rel(subject, "hips", [(0.3) / H, (-0.55) / H, (dist) / H], "body"), "to": _rel(subject, "hips", [(0.25) / H, (-0.55) / H, (dist * 0.9) / H], "body"),
            "lookAt": _rel(subject, "head", [(0) / H, (0.1) / H, (0) / H], "body"), "fov": fov, "dof": {"fstop": 3.5}}


def high_angle(subject, dist=2.8, height=2.4, fov=34, **_):
    return {"kind": "dolly", "from": _rel(subject, "head", [(0.2) / H, (height) / H, (dist) / H], "body"), "to": _rel(subject, "head", [(0.15) / H, (height * 0.9) / H, (dist * 0.9) / H], "body"),
            "lookAt": _rel(subject, "chest", [(0) / H, (0) / H, (0) / H], "body"), "fov": fov, "dof": {"fstop": 4}}


def over_shoulder(subject, listener, fov=30, **_):
    """Over `listener`'s shoulder onto `subject`. Positions are taken from the listener's frame (behind them)."""
    return {"kind": "dolly", "from": _rel(listener, "head", [-0.45, 0.08, -0.9]), "to": _rel(listener, "head", [-0.4, 0.06, -0.78]),
            "lookAt": _rel(subject, "head", [0, -0.03, 0]), "fov": fov, "dof": {"focus": f"{subject}.head", "fstop": 2.2}}


def two_shot(a, b, dist=4.0, height=0.25, side=0.0, fov=34, push=0.1, **_):
    return {"kind": "dolly", "from": {"between": [f"{a}.chest", f"{b}.chest"], "offset": [side, height, dist]},
            "to": {"between": [f"{a}.chest", f"{b}.chest"], "offset": [side, height, dist * (1 - push)]},
            "lookAt": {"between": [f"{a}.chest", f"{b}.chest"], "offset": [0, 0.15, 0]}, "fov": fov, "dof": {"fstop": 5}, "fit": [a, b]}


def orbit(subject, radius=2.4, angle_from=-25, angle_to=25, height=0.2, fov=34, **_):
    return {"kind": "orbit", "center": f"{subject}.chest", "lookAt": f"{subject}.chest", "radius": radius,
            "angleFrom": angle_from, "angleTo": angle_to, "height": height, "fov": fov, "dof": {"fstop": 3.2}}


def tracking(subject, dist=3.2, side=1.2, height=0.5, fov=36, **_):
    """Follows a walking character from slightly ahead and to the side (world-space offset keeps the move smooth)."""
    return {"kind": "dolly", "from": {"rel": f"{subject}.chest", "offset": [side, height, dist], "frame": "char"},
            "to": {"rel": f"{subject}.chest", "offset": [side, height, dist], "frame": "char"},
            "lookAt": f"{subject}.chest", "fov": fov, "dof": {"fstop": 4}}


def insert(anchor, offset=(0, 1.0, 2.0), look=(0, 0.6, 0), fov=30, **_):
    return {"kind": "dolly", "from": {"anchor": anchor, "offset": list(offset)}, "to": {"anchor": anchor, "offset": [offset[0], offset[1], offset[2] * 0.85]},
            "lookAt": {"anchor": anchor, "offset": list(look)}, "fov": fov, "dof": {"fstop": 2.4}}


def group(subjects, dist=6.0, height=0.8, fov=38, **_):
    return {"kind": "dolly", "from": {"between": [f"{s}.chest" for s in subjects], "offset": [0, height, dist]},
            "to": {"between": [f"{s}.chest" for s in subjects], "offset": [0, height * 0.9, dist * 0.9]},
            "lookAt": {"between": [f"{s}.chest" for s in subjects], "offset": [0, 0.1, 0]}, "fov": fov, "dof": {"fstop": 5.6}, "fit": list(subjects)}


PRESETS = {k: v for k, v in globals().items() if callable(v) and not k.startswith("_")}


def make(preset: str, **kw) -> dict:
    if preset not in PRESETS:
        raise ValueError(f"Unknown camera preset '{preset}'. Options: {sorted(PRESETS)}")
    absolute = kw.pop("abs", False)
    lock = kw.pop("lock", None)
    cam = PRESETS[preset](**kw)
    if absolute:  # frame at adult size even if the character is shrunk (the size gag must read)
        for k in ("from", "to", "lookAt"):
            if isinstance(cam.get(k), dict) and "rel" in cam[k]: cam[k]["abs"] = True
    if lock is not None: cam["lockFrame"] = bool(lock)
    return cam
