"""Shot transitions applied when a scene clip is spliced after the previous one.

REF_022 shots 33-35 are joined by blurred cross-dissolves: the outgoing shot blurs up over its last ~0.12 s,
its last frame fades out over ~0.1 s while the incoming shot starts heavily blurred and sharpens over ~0.2 s.
Scene JSON carries either side:
  "intro": {"kind": "blurDissolve", "mix": 0.1, "blur": 0.2, "sigma": 22}   (dissolve from PREV's last frame)
  "intro": {"kind": "whip", "mix": 0.05, "blur": 0.12, "length": 90}         (a whip pan's horizontal smear)
  "outro": {"kind": "blurOut", "blur": 0.12, "sigma": 20}                      (this clip's own tail blurs up)
  "glints": [{"t0": 0.3, "t1": 0.6, "x": 395, "y": 400, "r": 70}]             (a lens catching the light: REF_022 shot 36)
Seconds; sigma / x / y / r in px at 540 wide, scaled to the clip. Only the affected frames are rewritten.

usage: python -m rae.transitions PREV.mp4 SCENE.mp4 SCENE.json OUT.mp4   -> prints the clip to splice
"""
import json, subprocess, sys, tempfile, os
import cv2
import numpy as np


def _read(path):
    cap = cv2.VideoCapture(path); fps = cap.get(cv2.CAP_PROP_FPS); fr = []
    while True:
        ok, f = cap.read()
        if not ok: break
        fr.append(f)
    cap.release()
    if not fr: raise ValueError(f"no frames in {path}")
    return fr, fps


def _last(path):
    cap = cv2.VideoCapture(path); n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)); f = None
    cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, n - 3))
    while True:
        ok, g = cap.read()
        if not ok: break
        f = g
    cap.release()
    if f is None: raise ValueError(f"no frames in {path}")
    return f


def _blur(img, s):
    return cv2.GaussianBlur(img, (0, 0), s) if s > 0.3 else img


def _glint(img, x, y, r, a):
    """Additive white flare: a hard-edged lens fill (the glass whiting out) plus a soft halo, strength a in 0..1."""
    h, w = img.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); d = np.sqrt((xx - x) ** 2 + (yy - y) ** 2) / max(r, 1.0)
    core = np.clip((1.05 - d) / 0.12, 0, 1); halo = np.exp(-(d ** 2) / 1.8) * 0.45
    add = (np.maximum(core, halo) * a * 255.0)[..., None]
    return np.clip(img.astype(np.float32) + add, 0, 255).astype(np.uint8)


def process(clip, out, intro=None, outro=None, prev=None, glints=None):
    frames, fps = _read(clip); h, w = frames[0].shape[:2]; k = w / 540.0; n = len(frames)
    for gl in glints or []:
        i0, i1 = int(gl["t0"] * fps), min(n - 1, int(round(gl["t1"] * fps)))
        for i in range(i0, i1 + 1):
            a = np.sin(np.pi * (i - i0) / max(1, i1 - i0)) ** 0.7  # swells in and out
            frames[i] = _glint(frames[i], gl["x"] * k, gl["y"] * k, gl["r"] * k, a * gl.get("gain", 1.0))
    if intro and intro.get("kind") == "whip":
        # REF_022 shot 35: a whip pan lands the shot; horizontal smear (length px at 540 wide) decaying over `blur` s, plus a short dissolve
        mix, blur, L = intro.get("mix", 0.05), intro.get("blur", 0.12), intro.get("length", 90) * k
        tail = _last(prev); tail = cv2.resize(tail, (w, h)) if tail.shape[:2] != (h, w) else tail
        for i in range(min(n, int(round(max(mix, blur) * fps)) + 1)):
            t = i / fps; ln = int(L * max(0.0, 1 - t / blur) ** 1.5) if blur > 0 else 0
            img = cv2.blur(frames[i], (ln, 1)) if ln > 1 else frames[i]; a = max(0.0, 1 - t / mix) if mix > 0 else 0
            if a > 0: img = cv2.addWeighted(cv2.blur(tail, (max(ln, 2), 1)), a * 0.8, img, 1 - a * 0.8, 0)
            frames[i] = img
        intro = None
    if intro:
        if intro.get("kind") != "blurDissolve": raise ValueError(f"unknown intro kind {intro.get('kind')!r}")
        mix, blur, sig = intro.get("mix", 0.1), intro.get("blur", 0.2), intro.get("sigma", 22.0) * k
        tail = _last(prev); tail = cv2.resize(tail, (w, h)) if tail.shape[:2] != (h, w) else tail
        for i in range(min(n, int(round(max(mix, blur) * fps)) + 1)):
            t = i / fps; s = sig * max(0.0, 1 - t / blur) ** 1.5 if blur > 0 else 0
            img = _blur(frames[i], s); a = max(0.0, 1 - t / mix) if mix > 0 else 0
            if a > 0: img = cv2.addWeighted(_blur(tail, max(s, 0.3) + 6 * k * (1 - a)), a * 0.85, img, 1 - a * 0.85, 0)
            frames[i] = img
    if outro:
        if outro.get("kind") != "blurOut": raise ValueError(f"unknown outro kind {outro.get('kind')!r}")
        blur, sig = outro.get("blur", 0.12), outro.get("sigma", 20.0) * k
        m = int(round(blur * fps))
        for j in range(1, m + 1):
            i = n - j
            if i < 0: break
            frames[i] = _blur(frames[i], sig * (1 - (j - 1) / m) ** 1.5)
    tmp = tempfile.mkdtemp()
    for i, f in enumerate(frames): cv2.imwrite(os.path.join(tmp, f"f{i:05d}.png"), f)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(fps), "-i", os.path.join(tmp, "f%05d.png"), "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", out], check=True)
    for f in os.listdir(tmp): os.remove(os.path.join(tmp, f))
    os.rmdir(tmp)


def apply_intro(prev, clip, scene_json, out):
    """Returns the clip to splice: OUT if the scene has an intro, outro or glints, else CLIP unchanged."""
    spec = json.load(open(scene_json, encoding="utf8"))
    if not spec.get("intro") and not spec.get("outro") and not spec.get("glints"): return clip
    process(clip, out, spec.get("intro"), spec.get("outro"), prev, spec.get("glints"))
    return out


if __name__ == "__main__":
    print(apply_intro(*sys.argv[1:5]))
