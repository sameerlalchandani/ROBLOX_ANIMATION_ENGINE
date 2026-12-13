# Shared Production Spec (every Skill reads this)

This is the one contract between the Skills and the code. If a Skill and this file disagree, this file wins; fix the Skill.

## Naming

| Thing | Pattern | Example | Lives in |
|---|---|---|---|
| Video | `VIDEO_###` | `VIDEO_001` | `08_PRODUCTION/production_jobs/VIDEO_001/` |
| Character | `CHAR_###` | `CHAR_001` | `04_CHARACTER_LIBRARY/original_characters/CHAR_001.json` |
| Voice profile | `VOICE_<NAME>` | `VOICE_THEO` | `07_AUDIO_LIBRARY/voice_profiles/VOICE_THEO.json` |
| Scene (one continuous 3D world inside a video) | `S#` | `S1` | `production.json > scenes` |
| Beat (one narration phrase or one dialogue line) | `B##` | `B07` | `production.json > beats` |
| World template | snake_case | `suburb_street`, `living_room`, `studio` | `12_AUTOMATION/engine/src/world/WorldBuilder.js` |
| Anchor (named spot in a template) | snake_case | `hero_porch`, `street_center`, `mark-3` | same |

Speaker `NARRATOR` is reserved for the first-person storyteller voice.

## Pipeline

```
script.md (STORY_WRITER) ─► production.json (VIDEO_DIRECTOR + CAMERA + ANIMATION + WORLD)
  python -P -m rae.produce VIDEO_### --preview      (cwd 12_AUTOMATION/python, PYTHONPATH=.)
     compile: voice per beat → durations → scenes/S#.json + timeline.json + captions.json
     render : node engine/render/render.mjs per scene (headless Chrome, raster)
     mix    : rae.sound (voice + SFX + ducked music + ambience → -14 LUFS / -1 dBTP)
     QC     : rae.qc → quality_report_<tag>.md + qc_<tag>.json + contact sheet
  python -P -m rae.produce VIDEO_### --skip-compile   (final 1080×1920, after preview passes)
```

Beat durations always come from the generated audio, never from text estimates.

## production.json

```jsonc
{
  "id": "VIDEO_001", "slug": "lemonade_tax", "title": "…", "fps": 30, "width": 1080, "height": 1920,
  "lead_in": 0.15, "tail": 0.6,
  "cast": ["CHAR_001", "CHAR_002"],                       // every on-screen character
  "voices": { "NARRATOR": "VOICE_NARRATOR_THEO", "CHAR_001": "VOICE_THEO", "CHAR_002": "VOICE_RUTH" },
  "scenes": {
    "S1": { "world": { "look": "sunny_street_yard", "seed": 7 },   // calibrated look (rae.looks); or a bare "template" + options

            "grade": { "saturation": 0.3 }, "base_expression": { "CHAR_002": "happy" } }
  },
  "beats": [
    {
      "id": "B01", "scene": "S1",
      "narration": "In this town, …",                     // OR "line": { "speaker": "CHAR_002", "text": "…", "emotion": "happy" }
      "highlight": ["town"],                              // caption keyword(s) in yellow
      "emphasis": ["never"],                              // words that get head-bob/gesture stress
      "shot": { "preset": "street_axis" },                // OR "shots": [ {preset…}, {preset…, "at_word": 4} ] to cut inside the beat
      "performance": {
        "CHAR_002": {
          "anchor": "hero_yard", "offset": [1, 0, 0], "facing": 0,   // place (first beat of a scene: required)
          "face_target": "CHAR_001",                                  // turn to someone in place
          "walk_to": { "anchor": "hero_gate", "dur": 1.6, "delay": 0.2, "gait": "walk|run" },
          "expr": "joy", "expr_at": 0.0, "intensity": 1.0,
          "expr_keys": [ { "at": 1.2, "expr": "shocked" } ],
          "actions": [ { "clip": "wave", "at": 0.1, "dur": 1.2, "params": {} } ],
          "gaze": "CHAR_001.head", "sit": false
        }
      },
      "overlays": [ { "type": "flash|fade|vignette|label", "at": 0, "dur": 0.2, "text": "…" } ],
      "addressee": "CHAR_001", "gesture_intensity": 0.8, "no_hands": false,
      "hold": 0.18, "min_dur": 1.0, "caption_style": "story_pop"
    }
  ],
  "sound": { "music": true, "music_mood": "warm|curious|sad|tense", "bpm": 96, "music_gain": 1.0, "voice_gain": 1.0,
             "sfx": [ { "name": "whoosh|pop|ding|thud|knock|riser|footstep|sting|cash", "beat": "B04", "t": 0.0, "gain": 0.6 } ],
             "ambience": [ { "start": 0, "end": 20, "kind": "suburb_day|night|interior", "gain": 1.0 } ] },
  "thumbnail": { "t": 1.0, "text": "TEN DOLLARS?", "highlight": ["TEN"], "y": 0.12 },
  "metadata": { "description": "…", "tags": ["…"] }
}
```

Characters keep their position between beats of the same scene. Only the first beat that shows a character in a scene must place them.

### Looks (`rae/looks.py`, `05_WORLD_LIBRARY/lighting_presets/looks.json`)
`"world": {"look": NAME, ...overrides}` expands to the benchmark-calibrated template, lights and grade. Overrides win per key. `"dressing": true` also brings that set's extras. The scene `grade` layers over the look's grade. List with `python -P -m rae.looks list`.

### Held props
Every prop a character holds or wears is an extra with `hold` (bone-attached). Never world-placed by eye. See ROBLOX_SHOT_MATCHER.

### Camera presets (`rae/camera_presets.py`)
`establishing, street_axis, wide, full_body, medium, close_up, extreme_close, snap_zoom, low_angle, high_angle, over_shoulder(subject, listener), two_shot(a, b), orbit, tracking, insert(anchor), group(subjects)`.
Close shots are sized in head widths and wide shots in body heights, so the same preset frames a kid and an adult the same way. Every preset takes keyword overrides (`dist`, `side`, `height`, `fov`, `push`).

### Action clips (`AnimationDirector.CLIPS`)
`wave, point, point_self, shrug, cross_arms, hands_on_hips, facepalm, head_in_hands, hands_up, celebrate, jump, shocked, nod, shake_head, lean_in, lean_back, thinking, look_around, sad_slump, cry, laugh, angry_fists, stomp, hold_object, give, phone, knock, bow, fall, gesture_talk, open_palms, scratch_head, arm_out_stop`.
Talking gestures, head bobs on stressed words, listener nods, blinks and idle sway are automatic. Do not hand-key them.

### Expressions (`FaceRig.EXPRESSIONS`)
`neutral, happy, joy, laugh, sad, crying, angry, furious, surprised, shocked, scared, confused, thinking, nervous, embarrassed, smug, excited, disgusted, determined, sleepy, suspicious`.

## Status files every Skill updates
- `00_PROJECT_CONTROL/progress_tracker.md`: one line per finished step.
- `00_PROJECT_CONTROL/decisions.md`: every non-obvious choice, with the reason.
- `10_QUALITY_CONTROL/improvement_logs/VIDEO_###.md`: every QA iteration, with the problem found, the fix and the result.

## Hard rules (all Skills)
1. Original stories and characters only. The references are studied for principles; never reuse their plots, lines, names or designs.
2. No API keys in files, logs or chat. ElevenLabs reads `ELEVENLABS_API_KEY` from the environment or `00_PROJECT_CONTROL/.secrets.env`.
3. Ask the owner before paid calls beyond the approved budget, publishing, uploads or anything irreversible.
4. No full production before the owner approves the script.
5. Report coverage and limits honestly. A placeholder voice is labelled placeholder everywhere it appears.
