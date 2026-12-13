"""Project paths, resolved from this file's location so the engine works wherever the project folder lives."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
CONTROL = ROOT / "00_PROJECT_CONTROL"
REFS = ROOT / "01_REFERENCE_LIBRARY"
RESEARCH = ROOT / "02_RESEARCH"
CHARACTERS = ROOT / "04_CHARACTER_LIBRARY" / "original_characters"
WORLDS = ROOT / "05_WORLD_LIBRARY"
AUDIO_LIB = ROOT / "07_AUDIO_LIBRARY"
VOICES = AUDIO_LIB / "voice_profiles"
PRODUCTION = ROOT / "08_PRODUCTION"
RENDERING = ROOT / "09_RENDERING"
QC = ROOT / "10_QUALITY_CONTROL"
OUTPUT = ROOT / "11_FINAL_OUTPUT" / "videos"
ENGINE = ROOT / "12_AUTOMATION" / "engine"
