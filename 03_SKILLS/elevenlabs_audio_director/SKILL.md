---
name: elevenlabs-audio-director
description: ELEVENLABS_AUDIO_DIRECTOR. Owns every sound in a video: voice profiles and ElevenLabs text-to-speech with timestamps (exact lip sync), caching and cost control, the SAPI placeholder path, procedural sound effects, music bed, ambience, ducking and loudness. Use for voice casting, dialogue generation, sync problems or mix problems.
---

# ELEVENLABS_AUDIO_DIRECTOR

## Purpose
The voice sells the story. This Skill casts voices that match the characters, generates dialogue with exact timing, and mixes it to the reference loudness.

## Inputs
- The cast and script.
- Voice profiles `07_AUDIO_LIBRARY/voice_profiles/VOICE_*.json`.
- Bible §Audio: narrator rate (words/s), pause lengths, music level under voice, SFX density, loudness (≈ -14 LUFS).
- `ELEVENLABS_API_KEY`, from the environment or `00_PROJECT_CONTROL/.secrets.env`. Never echo it, write it to logs, or put it in production.json.

## Outputs
- Voice profiles (one per speaking character plus `NARRATOR`).
- `audio/B##_<speaker>.wav` (48 kHz mono) per beat, written by `rae.compiler` through `rae.voice`.
- The `sound` block in production.json.
- `mix.wav` and stems (`stems/vo|sfx|music|amb.wav`).
- `audio_manifest.json` (which engine made each line).

## Voice profile template
```json
{ "id": "VOICE_RUTH", "character": "CHAR_002", "provider": "elevenlabs", "voice_id": "<from ElevenLabs voice library>",
  "model": "eleven_multilingual_v2", "description": "warm older woman, playful, slightly raspy",
  "stability": 0.42, "similarity": 0.8, "style": 0.35, "speed": 1.0,
  "delivery": "sweet on the surface, steel underneath; lands punchlines dry",
  "sapi_voice": "Microsoft Zira Desktop", "sapi_rate": 0, "pitch": 1.08 }
```

## Workflow
1. **Cast.** For each character, write a 1-line voice description. Choose a `voice_id` from the owner's ElevenLabs library, or ask the owner to pick from 2–3 suggestions. The narrator is the hero kid's first-person voice. In the references it is young and light (f0 about 218 Hz, about 9 semitones of movement within a line), fast (about 3.8 words/s while talking) and sincere. Build our own recurring audio sting; never reuse the references' signature gag.
2. **Cost check.** Before any paid generation, run `rae.voice.estimate_cost_chars(lines)`. Report the characters to be billed; cached lines are free. Get the owner's OK when it exceeds the agreed budget.
3. **Generate.** `rae.compiler` calls `rae.voice.synthesize` per beat:
   - It uses ElevenLabs `/with-timestamps`, so per-character alignment drives the visemes exactly.
   - It passes `previous_text` so delivery flows between consecutive lines.
   - The cache key is a hash of (text, voice settings), so re-renders never pay twice.
4. **Direct the performance through text,** not settings:
   - punctuation for pauses (`,` `…` `—`)
   - CAPS sparingly for a stressed word
   - short sentences
   - an em-dash for interruptions
   If a take reads flat, adjust `style` (0.2–0.6) or `stability` (0.3–0.5) for that voice and re-generate that line only, by deleting its cache entry.
5. **Sound design** in the `sound` block:
   - music mood per video (warm, curious, sad or tense)
   - SFX on reveals, impacts, cuts to money, and doors and knocks; following story actions, not cuts, at most 2.7 per 10 s (heartfelt about 1.5, horror up to about 4.8), never under a punchline word
   - ambience per scene
6. **Mix.** `rae.sound.mix` ducks music under the voice with a sidechain compressor, then does two-pass loudnorm to -14 LUFS / -1 dBTP. Read the returned loudness and fix any gain issue at the stem level.

## Placeholder mode (no key)
Windows SAPI voices plus faster-whisper word timing, pitch-shifted per profile. This is for previews only:
- `voice_engine: "sapi_placeholder"` is written to the timeline, manifest and metadata.
- Captions always show the script text, aligned to the recognised timing.
- Never deliver a final with placeholder voices unless the owner explicitly accepts it.

## Quality requirements
- Integrated loudness is -14 ±1 LUFS, true peak ≤ -1 dBTP, with no clipping.
- The music bed is continuous; the references never drop it. It sits about 8 dB under the voice (`sound.bed_db`, default -8) with only a light 2–3 dB duck, and may swell close to voice level in the deliberate pause and the end button.
- Lip sync: visemes come from ElevenLabs character alignment, and QC lip-sync correlation is at least 0.4.
- No mispronounced names: test names in isolation first. Use phonetic respelling in the script text if needed, and keep the caption text separate.

## Error handling
| Error | Action |
|---|---|
| 401 unauthorised | Key wrong or missing. Stop and ask the owner. Never print the key. |
| 429 / quota | Stop. Report the characters used versus remaining. Do not retry in a loop. |
| A line sounds wrong | Delete only that line's cache entry (`_cache/<hash>.*`) and regenerate. |
| Whisper timing drift (placeholder) | Expected ±50 ms. Do not tune lip sync against placeholder voices. |
| Music masks speech | Lower `music_gain` (0.6–0.8) or switch the mood to a sparser bed. |

## Dependencies
- `rae/voice.py`, `rae/lipsync.py`, `rae/sound.py`.
- FFmpeg; `requests` (ElevenLabs); faster-whisper (placeholder timing).
- Bible §Audio.
