"""Voice generation with exact timing.

Primary: ElevenLabs text-to-speech `/with-timestamps` (returns audio + per-character alignment -> exact lip sync).
Fallback (previews only, clearly labelled): Windows SAPI voice + faster-whisper word timestamps.

Secrets: the key is read from the ELEVENLABS_API_KEY environment variable (or 00_PROJECT_CONTROL/.secrets.env, which
is git-ignored and never logged). Every request is cached by a hash of (text, voice, model, settings) so re-renders
never pay twice. `estimate_cost_chars()` lets the director confirm spend before any call.
"""
from __future__ import annotations
import base64, hashlib, json, os, subprocess, tempfile
from pathlib import Path

from . import lipsync
from .paths import CONTROL, AUDIO_LIB

CACHE = AUDIO_LIB / "generated_dialogue" / "_cache"
API = "https://api.elevenlabs.io/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128"


def _key() -> str | None:
    k = os.environ.get("ELEVENLABS_API_KEY")
    if k: return k.strip()
    f = CONTROL / ".secrets.env"
    if f.exists():
        for line in f.read_text(encoding="utf-8").splitlines():
            if line.startswith("ELEVENLABS_API_KEY="): return line.split("=", 1)[1].strip()
    return None


def available() -> dict:
    return {"elevenlabs": bool(_key()), "sapi": os.name == "nt"}


def estimate_cost_chars(lines: list[dict]) -> int:
    """Characters that would be billed (cached lines excluded)."""
    total = 0
    for ln in lines:
        if not _cache_path(ln["text"], ln["voice"]).with_suffix(".json").exists(): total += len(ln["text"])
    return total


def _cache_path(text: str, voice: dict) -> Path:
    h = hashlib.sha1(json.dumps([text, voice], sort_keys=True).encode()).hexdigest()[:16]
    CACHE.mkdir(parents=True, exist_ok=True)
    return CACHE / h


def synthesize(text: str, voice: dict, out_wav: Path, allow_fallback: bool = True) -> dict:
    """Returns {wav, duration, words:[{w,s,e}], visemes:[{t,v}], engine}. Writes a 48 kHz mono wav."""
    cp = _cache_path(text, voice)
    meta_f = cp.with_suffix(".json")
    if meta_f.exists():
        meta = json.loads(meta_f.read_text(encoding="utf-8"))
        _convert(cp.with_suffix(meta["ext"]), out_wav, voice)
        meta["wav"] = str(out_wav); meta["duration"] = _duration(out_wav)
        return meta
    key = _key()
    if key and voice.get("provider", "elevenlabs") == "elevenlabs" and voice.get("voice_id"):
        meta = _eleven(text, voice, key, cp)
    elif allow_fallback:
        meta = _sapi(text, voice, cp)
    else:
        raise RuntimeError("ElevenLabs key not configured and fallback disabled")
    meta_f.write_text(json.dumps(meta, indent=1), encoding="utf-8")
    _convert(cp.with_suffix(meta["ext"]), out_wav, voice)
    meta["wav"] = str(out_wav); meta["duration"] = _duration(out_wav)
    return meta


def _eleven(text: str, voice: dict, key: str, cp: Path) -> dict:
    import requests
    body = {
        "text": text,
        "model_id": voice.get("model", "eleven_multilingual_v2"),
        "voice_settings": {
            "stability": voice.get("stability", 0.42), "similarity_boost": voice.get("similarity", 0.8),
            "style": voice.get("style", 0.35), "use_speaker_boost": True, "speed": voice.get("speed", 1.0),
        },
    }
    if voice.get("previous_text"): body["previous_text"] = voice["previous_text"]
    r = requests.post(API.format(voice=voice["voice_id"]), headers={"xi-api-key": key, "Content-Type": "application/json"}, json=body, timeout=120)
    if r.status_code != 200:
        raise RuntimeError(f"ElevenLabs error {r.status_code}: {r.text[:300]}")
    d = r.json()
    cp.with_suffix(".mp3").write_bytes(base64.b64decode(d["audio_base64"]))
    al = d.get("alignment") or d.get("normalized_alignment")
    vis, words = lipsync.from_char_alignment(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"])
    return {"engine": "elevenlabs", "ext": ".mp3", "words": words, "visemes": vis, "text": text}


def _sapi(text: str, voice: dict, cp: Path) -> dict:
    """Placeholder voice for previews: Windows SAPI, timed with faster-whisper."""
    wav = cp.with_suffix(".sapi.wav")
    rate = int(voice.get("sapi_rate", 1)); name = voice.get("sapi_voice", "")
    ps = (
        "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        + (f"$s.SelectVoice('{name}'); " if name else "")
        + f"$s.Rate = {rate}; $s.SetOutputToWaveFile('{wav}'); $s.Speak([Console]::In.ReadToEnd()); $s.Dispose()"
    )
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], input=text, text=True, check=True, capture_output=True)
    words = whisper_words(wav)
    return {"engine": "sapi_placeholder", "ext": ".sapi.wav", "words": words, "visemes": lipsync.from_words(words), "text": text}


def load16k(path) -> "np.ndarray":
    """Decode to 16 kHz mono float32 via ffmpeg (faster-whisper's own decoder is incompatible with the installed PyAV)."""
    import numpy as np
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).copy()


_whisper = None
def whisper_words(wav: Path) -> list[dict]:
    global _whisper
    from faster_whisper import WhisperModel
    if _whisper is None: _whisper = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=4)
    segs, _ = _whisper.transcribe(load16k(wav), word_timestamps=True, vad_filter=False)
    return [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in (s.words or [])]


def _convert(src: Path, dst: Path, voice: dict):
    """48 kHz mono wav; optional pitch shift for character voices on the placeholder engine."""
    dst.parent.mkdir(parents=True, exist_ok=True)
    af = ["aresample=48000"]
    if voice.get("pitch") and voice.get("provider") != "elevenlabs" and not _key():
        p = float(voice["pitch"])
        af = [f"asetrate=48000*{p}", "aresample=48000", f"atempo={1 / p:.4f}"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", ",".join(af), "-ac", "1", "-ar", "48000", str(dst)], check=True)


def _duration(wav: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(wav)], capture_output=True, text=True)
    return float(r.stdout.strip() or 0)
