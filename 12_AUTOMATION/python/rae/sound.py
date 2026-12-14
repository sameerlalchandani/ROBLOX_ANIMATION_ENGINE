"""Procedural sound design: SFX and a music bed synthesized in code (no third-party samples, no licensing risk),
plus the final mix: dialogue + ducked music + SFX + ambience, loudness-normalised to the reference level
(measured -14 LUFS integrated across the reference set) with a -1 dBTP ceiling.
"""
from __future__ import annotations
import json, subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

SR = 48000


def _env(n, a=0.005, r=0.2, sr=SR):
    t = np.arange(n) / sr
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / max(r, 1e-4))
    return e


def _lp(x, cutoff, sr=SR):
    # one-pole low-pass, vectorised enough for short SFX
    a = np.exp(-2 * np.pi * cutoff / sr); y = np.zeros_like(x); acc = 0.0
    for i in range(len(x)): acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y


def sfx(name: str, seed: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    if name == "whoosh":
        n = int(0.45 * SR); t = np.arange(n) / SR
        noise = rng.standard_normal(n)
        sweep = np.interp(t, [0, 0.25, 0.45], [400, 3500, 900])
        y = np.zeros(n); acc = 0
        for i in range(n):
            a = np.exp(-2 * np.pi * sweep[i] / SR); acc = (1 - a) * noise[i] + a * acc; y[i] = acc
        return y * np.sin(np.pi * t / 0.45) ** 2 * 1.6
    if name == "pop":
        n = int(0.12 * SR); t = np.arange(n) / SR
        f = 900 * np.exp(-t * 30) + 300
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(n, 0.002, 0.035) * 0.8
    if name == "ding":
        n = int(1.2 * SR); t = np.arange(n) / SR
        return (np.sin(2 * np.pi * 1568 * t) + 0.5 * np.sin(2 * np.pi * 3136 * t) + 0.25 * np.sin(2 * np.pi * 2349 * t)) * _env(n, 0.002, 0.35) * 0.35
    if name == "thud":
        n = int(0.4 * SR); t = np.arange(n) / SR
        f = 120 * np.exp(-t * 8) + 45
        return (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * _lp(rng.standard_normal(n), 400)) * _env(n, 0.003, 0.12)
    if name == "knock":
        out = np.zeros(int(0.7 * SR))
        for k in range(3):
            n = int(0.08 * SR); t = np.arange(n) / SR
            hit = (np.sin(2 * np.pi * 180 * t) + 0.6 * _lp(rng.standard_normal(n), 1500)) * _env(n, 0.001, 0.02)
            s = int(k * 0.2 * SR); out[s:s + n] += hit
        return out * 0.9
    if name == "riser":
        n = int(1.5 * SR); t = np.arange(n) / SR
        f = 200 * (2 ** (t / 1.5 * 3))
        tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + 0.2 * _lp(rng.standard_normal(n), 2500)
        return tone * (t / 1.5) ** 2
    if name == "footstep":
        n = int(0.12 * SR)
        return _lp(rng.standard_normal(n), 900) * _env(n, 0.002, 0.03) * 0.7
    if name == "sting":  # comedic/sad sting: descending trombone-ish
        n = int(1.4 * SR); t = np.arange(n) / SR
        f = np.where(t < 1.0, 233 * 2 ** (-np.floor(t / 0.33) / 12), 196 * (1 + 0.02 * np.sin(2 * np.pi * 6 * t)))
        ph = 2 * np.pi * np.cumsum(f) / SR
        return (np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)) * _env(n, 0.02, 0.9) * 0.25
    # 15 Dec (auto foley): cause-and-effect sounds
    if name == "click":  # light switch rocker: a tight plastic tick with a little body
        n = int(0.06 * SR); t = np.arange(n) / SR
        return (0.7 * _lp(rng.standard_normal(n), 4000) + 0.5 * np.sin(2 * np.pi * 2100 * t)) * _env(n, 0.0005, 0.008) * 0.9
    if name == "rustle":  # paper / cloth handled: band-limited noise in two soft swells
        n = int(0.35 * SR); t = np.arange(n) / SR
        y = _lp(rng.standard_normal(n), 3200) - _lp(rng.standard_normal(n), 700)
        return y * (np.sin(np.pi * np.clip(t / 0.18, 0, 1)) * 0.6 + np.sin(np.pi * np.clip((t - 0.12) / 0.23, 0, 1)) * 0.4) * 0.6
    if name in ("door_open", "door_close"):  # latch click + a short wooden creak (open) or a soft thud (close)
        n = int(0.7 * SR); t = np.arange(n) / SR; out = np.zeros(n)
        lat = int(0.04 * SR); out[:lat] += sfx("click", seed)[:lat] * 0.9
        if name == "door_open":
            f = 180 + 60 * np.sin(2 * np.pi * 1.6 * t) + 40 * rng.standard_normal(n).cumsum() / np.sqrt(np.arange(1, n + 1))
            creak = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.25 + 0.75 * np.sin(2 * np.pi * np.cumsum(f) / SR)
            out += _lp(creak, 1800) * np.sin(np.pi * np.clip((t - 0.05) / 0.55, 0, 1)) ** 2 * 0.28
        else:
            s = int(0.02 * SR); m = n - s; tt = np.arange(m) / SR
            out[s:] += (np.sin(2 * np.pi * (90 + 70 * np.exp(-tt * 25)) * tt) + 0.4 * _lp(rng.standard_normal(m), 600)) * _env(m, 0.002, 0.09) * 0.8
        return out
    if name == "car_pass":  # a toy car going by behind: a noise swell with a falling engine tone (doppler)
        n = int(1.3 * SR); t = np.arange(n) / SR; sw = np.exp(-((t - 0.6) / 0.28) ** 2)
        f = 110 * np.where(t < 0.6, 1.06, 0.94) * (1 + 0.02 * np.sin(2 * np.pi * 30 * t))
        return (_lp(rng.standard_normal(n), 900) * 0.7 + 0.35 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * sw * 0.8
    if name == "cash":
        return np.concatenate([sfx("ding", seed) [: int(0.3 * SR)] * 0.8, sfx("pop", seed + 1)])
    raise ValueError(f"unknown sfx {name}")


CHORDS = {
    "warm": [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],          # Am F C G
    "curious": [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 48, 52]],       # Dm Bb C Am
    "sad": [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50]],           # Am F C G (low)
    "tense": [[45, 48, 52], [46, 49, 53], [45, 48, 52], [44, 47, 51]],
}


def music_bed(duration: float, mood: str = "curious", bpm: int = 92, seed: int = 3) -> np.ndarray:
    """Soft pluck + pad loop: a light bed under narration, like the low, unobtrusive beds in the references."""
    rng = np.random.default_rng(seed)
    n = int(duration * SR); out = np.zeros(n)
    beat = 60 / bpm; bar = beat * 4
    chords = CHORDS.get(mood, CHORDS["curious"])
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    for bi in range(int(duration / bar) + 1):
        ch = chords[bi % len(chords)]; t0 = bi * bar
        # pad
        s = int(t0 * SR); ln = int(bar * SR); t = np.arange(ln) / SR
        pad = sum(np.sin(2 * np.pi * hz(m) * t + rng.random()) + 0.3 * np.sin(2 * np.pi * hz(m) * 2.003 * t) for m in ch)
        pad *= np.minimum(1, t / 0.4) * np.minimum(1, (bar - t) / 0.4) * 0.05
        e = min(n, s + ln); out[s:e] += pad[: e - s]
        # pluck arpeggio on eighths
        for k in range(8):
            m = ch[(k * 2 + bi) % 3] + 12 * (1 if k % 4 == 3 else 0) + 12
            ps = int((t0 + k * beat / 2) * SR); pl = int(0.5 * SR); tt = np.arange(pl) / SR
            pk = (np.sin(2 * np.pi * hz(m) * tt) + 0.35 * np.sin(4 * np.pi * hz(m) * tt)) * np.exp(-tt * 7) * 0.07
            e = min(n, ps + pl)
            if ps < n: out[ps:e] += pk[: e - ps]
        # soft kick + shaker for gentle pulse
        for k in range(4):
            ks = int((t0 + k * beat) * SR); kl = int(0.15 * SR); tt = np.arange(kl) / SR
            kick = np.sin(2 * np.pi * (55 + 60 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 18) * (0.18 if k % 2 == 0 else 0.08)
            e = min(n, ks + kl)
            if ks < n: out[ks:e] += kick[: e - ks]
    fade = int(1.0 * SR); out[-fade:] *= np.linspace(1, 0, fade); out[: int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    return out


def ambience(duration: float, kind: str = "suburb_day", seed: int = 5) -> np.ndarray:
    rng = np.random.default_rng(seed); n = int(duration * SR)
    base = _lp(rng.standard_normal(n), 300) * 0.04
    if kind in ("suburb_day", "park"):
        for _ in range(int(duration / 2.5)):  # distant birds
            s = rng.integers(0, max(1, n - SR)); ln = int(0.18 * SR); t = np.arange(ln) / SR
            f = rng.uniform(2500, 4200) * (1 + 0.15 * np.sin(2 * np.pi * rng.uniform(15, 30) * t))
            base[s:s + ln] += np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(ln, 0.01, 0.06) * 0.03
    if kind == "room":  # quiet room tone: the noise floor only, a little warmer
        base = _lp(rng.standard_normal(n), 180) * 0.035
    if kind == "classroom":  # distant murmur: voice-band noise that swells and dips like a hall of quiet talk
        mur = _lp(rng.standard_normal(n), 900) - _lp(rng.standard_normal(n), 250)
        t = np.arange(n) / SR; mod = 0.6 + 0.4 * np.sin(2 * np.pi * 0.23 * t + 1.0) * np.sin(2 * np.pi * 0.07 * t)
        base = base * 0.6 + mur * mod * 0.03
    if kind == "street":  # low traffic rumble and the odd far horn
        base = _lp(rng.standard_normal(n), 220) * 0.07
        for _ in range(int(duration / 9)):
            s = rng.integers(0, max(1, n - SR)); ln = int(0.35 * SR); t = np.arange(ln) / SR
            base[s:s + ln] += (np.sin(2 * np.pi * 415 * t) + np.sin(2 * np.pi * 523 * t)) * _env(ln, 0.02, 0.15) * 0.008
    if kind == "beach":  # waves: slow swells of broadband wash
        t = np.arange(n) / SR; wash = _lp(rng.standard_normal(n), 1400)
        base = base + wash * (0.5 + 0.5 * np.sin(2 * np.pi * t / 6.5 - 1.2)) ** 3 * 0.09
    if kind == "night":
        for _ in range(int(duration * 3)):  # crickets
            s = rng.integers(0, max(1, n - SR)); ln = int(0.05 * SR); t = np.arange(ln) / SR
            base[s:s + ln] += np.sin(2 * np.pi * 4800 * t) * np.sin(2 * np.pi * 60 * t) ** 2 * 0.015
    return base


def mix(job_dir: Path, timeline: dict, plan: dict, out_wav: Path) -> dict:
    """Build stems, duck music under speech with a sidechain compressor, normalise to -14 LUFS / -1 dBTP."""
    total = timeline["total_duration"]; n = int(total * SR)
    stems = job_dir / "stems"; stems.mkdir(exist_ok=True)
    vo = np.zeros(n)
    for b in timeline["beats"]:
        if b.get("wav"):
            x, sr = sf.read(b["wav"]); x = x if x.ndim == 1 else x.mean(1)
            s = int(b["start"] * SR); e = min(n, s + len(x)); vo[s:e] += x[: e - s] * plan.get("voice_gain", 1.0)
    fx = np.zeros(n)
    beat_start = {b["id"]: b["start"] for b in timeline["beats"]}
    beat_words = {b["id"]: b.get("words") or [] for b in timeline["beats"]}
    for ev in plan.get("sfx", []):
        x = sfx(ev["name"], ev.get("seed", 0)) * ev.get("gain", 0.6)
        if ev.get("beat") and ev.get("at_word") is not None and beat_words[ev["beat"]]:
            t0 = beat_start[ev["beat"]] + beat_words[ev["beat"]][min(ev["at_word"], len(beat_words[ev["beat"]]) - 1)]["s"] + ev.get("t", 0.0)
        else:
            t0 = beat_start[ev["beat"]] + ev.get("t", 0.0) if ev.get("beat") else ev["t"]  # beat-relative or absolute
        s = max(0, int(t0 * SR)); e = min(n, s + len(x)); fx[s:e] += x[: e - s]
    mus = music_bed(total, plan.get("music_mood", "curious"), plan.get("bpm", 92)) if plan.get("music", True) else np.zeros(n)
    # reference mix: continuous bed ~8 dB under the voice (measured), light 2-3 dB duck only as a safety margin
    sp = np.abs(vo) > 1e-3
    if sp.any() and np.any(mus):
        vr = np.sqrt(np.mean(vo[sp] ** 2)); mr = np.sqrt(np.mean(mus ** 2)) + 1e-9
        mus = mus * (vr * 10 ** (plan.get("bed_db", -8.0) / 20) / mr) * plan.get("music_gain", 1.0)
    amb = np.zeros(n)
    for seg in plan.get("ambience", []):
        s = int(seg["start"] * SR); e = min(n, int(seg["end"] * SR)); amb[s:e] += ambience((e - s) / SR + 0.01, seg.get("kind", "suburb_day"))[: e - s] * seg.get("gain", 1.0)
    for name, arr in [("vo", vo), ("sfx", fx), ("music", mus), ("amb", amb)]:
        sf.write(stems / f"{name}.wav", arr.astype(np.float32), SR)
    fc = ("[2:a][0:a]sidechaincompress=threshold=0.05:ratio=1.8:attack=20:release=400[mduck];"
          "[0:a][1:a][mduck][3:a]amix=inputs=4:normalize=0[out]")
    pre = stems / "premix.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(stems / "vo.wav"), "-i", str(stems / "sfx.wav"), "-i", str(stems / "music.wav"), "-i", str(stems / "amb.wav"),
                    "-filter_complex", fc, "-map", "[out]", "-ac", "2", str(pre)], check=True)
    # two-pass loudnorm (single pass undershoots on short clips): measure, then apply linear gain + true-peak limit
    import json as _j, re as _re
    r = subprocess.run(["ffmpeg", "-nostats", "-i", str(pre), "-af", "loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace")
    m = _j.loads(_re.findall(r"\{[^{}]*\}", r.stderr)[-1])
    af = (f"loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
          f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,aresample=48000")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(pre), "-af", af, "-ar", "48000", "-ac", "2", str(out_wav)], check=True)
    lo = loudness(out_wav)
    if lo.get("integrated_lufs") is not None and abs(lo["integrated_lufs"] + 14) > 0.6:  # linear mode refused (peaks): gain + limiter fallback
        g = -14 - lo["integrated_lufs"]; tmp = out_wav.with_suffix(".tmp.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out_wav), "-af", f"volume={g:.2f}dB,alimiter=limit=0.85:level=false", str(tmp)], check=True)
        tmp.replace(out_wav); lo = loudness(out_wav)
    return lo


def loudness(path: Path) -> dict:
    r = subprocess.run(["ffmpeg", "-nostats", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace")
    import re
    g = lambda p: (lambda m: float(m[-1]) if m else None)(re.findall(p, r.stderr))
    return {"integrated_lufs": g(r"I:\s+(-?[\d.]+) LUFS"), "true_peak_dbfs": g(r"Peak:\s+(-?[\d.]+) dBFS"), "lra": g(r"LRA:\s+(-?[\d.]+) LU")}
