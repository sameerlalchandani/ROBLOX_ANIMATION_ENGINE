---
name: cinematic-camera-director
description: CINEMATIC_CAMERA_DIRECTOR. Chooses shot size, angle, movement, depth of field and cut points for every beat of a 9:16 animated short using the engine's camera presets, matching the measured pacing of the references (median shot ~1.6 s). Use when writing shot/shots on beats or fixing framing, pacing or camera problems.
---

# CINEMATIC_CAMERA_DIRECTOR

## Purpose
Make every second watchable on a phone. Cut on meaning, frame faces big, and keep the camera alive but never distracting.

## Inputs
- The beat list with text and intent, and blocking from the Animation Director.
- Bible §Camera and §Editing: shot-size mix, median shot length, movement types, DOF by shot size, how cuts align with caption phrases.
- The preset list in `12_AUTOMATION/python/rae/camera_presets.py`.

## Outputs
- `shot` or `shots` on every beat in production.json.

## Language (from the references)
- **Portrait framing.** Subjects stay centred or near the centre. Faces sit in the upper-middle third, leaving room for captions at about 78% of frame height. Never frame a face over the caption band.
- **Shot mix** for a dialogue-heavy short:
  - close-ups and medium close-ups about 50%
  - medium and full shots about 30%
  - wide and establishing shots about 20%
  Open on the world (`street_axis` or `establishing`) because the rule needs a picture.
- **Cut on the caption phrase.** A new idea gets a new shot. Long sentences get 2–3 cuts with `shots` + `at_word`. The target median shot is 1.2–2.2 s.
- **Movement:**
  - a slow push-in (the default `push` on presets) on most shots
  - `snap_zoom` for comedic or shock reactions
  - `orbit` for reveals and big moments
  - `tracking` for walks
  - a static `insert` for objects (signs, money, phone screens)
- **DOF tracks shot size:**
  - close-ups f/1.8–2.2 with strong background blur (15–30 px)
  - mediums f/2.8–4
  - wides with no DOF
  The presets already do this.
- **Angles:** use `low_angle` for power, threat or a triumphant reveal, and `high_angle` for small, defeated or overwhelmed characters.
- **The 180° rule:** in a two-person exchange, keep the camera on one side, so `side` values in one scene share a sign. Over-the-shoulder shots alternate.

## Preset cheat sheet
| Intent | Preset | Notes |
|---|---|---|
| State the town rule | `street_axis`, `establishing` | 2–3 s max |
| Introduce a character | `full_body` → `medium` | full body once, then closer |
| A line of dialogue | `medium` or `close_up` on the speaker | the speaker's close-up on the emotional word |
| Reaction | `close_up`, `snap_zoom` on the listener | cut 0.1–0.2 s after the trigger word |
| Two-person exchange | `two_shot`, then alternating `over_shoulder` | re-establish after 4–5 singles |
| Object or detail | `insert` | 0.8–1.4 s |
| Crowd or "everyone in town" | `group`, `establishing` | |
| Big reveal | `orbit` or `low_angle` | the one hero move per video |

## Workflow
1. Read the beat and write the shot intent in words ("Ruth's smug face as she names the price").
2. Pick a preset and add overrides only when needed (`dist`, `side`, `height`, `fov`).
3. Split beats longer than 2.5 s with `shots` at word boundaries, giving each sub-shot a different size or subject.
4. After the preview:
   - check `qc_preview.json`: `shot_median_s` and unplanned cuts
   - look at the contact sheet: faces clear of the caption band, no clipping through geometry, no empty frames

## Template
```json
"shots": [
  { "preset": "medium", "subject": "CHAR_002" },
  { "preset": "close_up", "subject": "CHAR_001", "at_word": 4 },
  { "preset": "snap_zoom", "subject": "CHAR_002", "at_word": 7 }
]
```

## Quality requirements
- Every shot frames its subject's face fully, unless a back or silhouette shot is deliberate.
- No camera inside or through geometry: check fences, walls and hair.
- No two consecutive shots with the same preset and subject; that is a jump cut.
- Median shot length is 1.2–2.2 s. Shots over 4 s carry movement (push, orbit or tracking).

## Error handling
- **Camera clips a wall or prop:** reduce `dist`, change `side`, or raise `height`.
- **Subject off-centre after a turn:** presets are relative to the character's facing. Check that `face_target` was set before this beat.
- **Caption covers the mouth in a close-up:** raise the camera aim with `height` or move the subject up using `lookAt` overrides. Do not move the captions; the caption band is fixed style.

## Dependencies
- `rae/camera_presets.py` and `engine/src/camera/CameraDirector.js`.
- Bible §Camera and §Editing.
- The Animation Director's blocking.
