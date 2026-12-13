---
name: roblox-video-director
description: ROBLOX_VIDEO_DIRECTOR. Coordinates a complete original Roblox-inspired short (9:16, 45–90 s): runs the other nine Skills in order, turns an approved script into production.json, drives preview → QA → final, and keeps project control files current. Use when starting, resuming or finishing any VIDEO_### production.
---

# ROBLOX_VIDEO_DIRECTOR

## Purpose
Own one video from idea to archived final. Every other Skill is a department; this one is the director and producer. It decides order, resolves conflicts between departments, and refuses to ship anything that fails QA.

## Inputs
- An owner brief (topic, tone, length), or nothing, in which case the Story Writer pitches.
- `REFERENCE_PRODUCTION_BIBLE.md` (root): the house style. Read the summary table first.
- `03_SKILLS/_shared/PRODUCTION_SPEC.md`: the schema and naming. Required.
- The character library (`04_CHARACTER_LIBRARY/original_characters`), voice profiles and world templates.

## Outputs
- `08_PRODUCTION/production_jobs/VIDEO_###/` containing `script.md`, `production.json`, compiled `timeline.json`, `scenes/`, `audio/` and `mix.wav`.
- The final package in `11_FINAL_OUTPUT/videos/VIDEO_###_<slug>/` (see FINAL_VIDEO_PRODUCER).
- Updated `00_PROJECT_CONTROL/progress_tracker.md`, `decisions.md` and `10_QUALITY_CONTROL/improvement_logs/VIDEO_###.md`.

## Workflow
1. **Pitch.** Call ROBLOX_STORY_WRITER for 3 concepts, its scoring and a recommendation.
2. **Script.** The Story Writer drafts a full script on the recommended (or owner-chosen) concept.
3. **Approval gate.** Present the concepts, recommendation, full script, cast, scene breakdown, estimated duration and emotional arc. Stop until the owner approves. Ask for the ElevenLabs key and voice choices here if they are not configured. Quote the character count from `rae.voice.estimate_cost_chars`.
4. **Cast.** ROBLOX_CHARACTER_CREATOR reuses library characters where they fit and creates new `CHAR_###` configs only when the story needs them. It renders a turnaround for every new character.
5. **Worlds.** ROBLOX_WORLD_BUILDER starts every scene from a calibrated look (`"world": {"look": ...}`, see ROBLOX_SHOT_MATCHER), sets the seed, and names the anchors the beats use. A bare template without a look needs a reason in `decisions.md`.
6. **Shot plan.** Convert each script line into beats:
   - one narration sentence or one dialogue line per beat
   - 2–4 caption chunks per beat
   - cut inside long beats (`shots` + `at_word`) so the median shot length lands at about 1.6 s, the reference median
   CINEMATIC_CAMERA_DIRECTOR picks the presets; ROBLOX_ANIMATION_DIRECTOR fills `performance`.
7. **Sound plan.** ELEVENLABS_AUDIO_DIRECTOR sets voices, the SFX list, music mood and ambience.
8. **Preview.** Run `python -P -m rae.produce VIDEO_### --preview` from `12_AUTOMATION/python` with `PYTHONPATH=.`. This renders at half resolution in about 0.16 s per frame.
9. **QA loop.** First, physical QA (ROBLOX_SHOT_MATCHER step 6: held props on bones, nothing through solids, feet down) must be clean for every scene. Then VISUAL_QUALITY_AUDITOR reviews the preview contact sheet and frames, plus `qc_preview.json`.
   - Fix by editing production.json or engine code, never by hand-patching compiled files.
   - Re-render only the affected scenes with `--scenes S2`.
   - Log every iteration.
   - Repeat until there are no blocking issues, no major issues, and a scorecard of 90 or more.
10. **Final.** Run `python -P -m rae.produce VIDEO_### --skip-compile` for full resolution. QC runs again on the final.
11. **Package.** FINAL_VIDEO_PRODUCER builds the package. Update the progress tracker and report to the owner in a few lines.

## Rules
- Story first. A beautiful render of a weak script is a failure. Never skip the approval gate.
- One continuous world per scene. Characters keep their positions, and cuts are cuts inside one space.
- Every shot has a job: show the world rule, the reaction, the reveal, or the payoff. Cut any shot that has none.
- Preview first, always. A final render costs about 4.7 minutes per 30 s.
- Never silently accept a QC warning. Either fix it or record why it is acceptable in `decisions.md`.

## Quality requirements
- Runtime is within ±15% of the target in the approved script.
- Shot-length median is 1.2–2.2 s, with no shot over 4.5 s unless it is a deliberate hold.
- Loudness is -14 ±1 LUFS, true peak ≤ -1 dBTP.
- The VISUAL_QUALITY_AUDITOR scorecard is ≥ 90/100 (the production-ready bar), with no category under 60% of its weight and zero blocking failures.

## Error handling
| Problem | Action |
|---|---|
| `compile` raises "character X has no position" | Place X in the first beat of that scene with `anchor` or `at`. |
| `render failed` | Read `09_RENDERING/render_logs/VIDEO_###_preview.log`. A JS error names the module. Fix and rerun that scene only. |
| ElevenLabs 401/429 | Stop. Report to the owner. Do not fall back silently for a final. A preview may use SAPI, labelled placeholder. |
| QC "unplanned cut" | A shot boundary is not on a beat or `at_word` cut. Check the `shots` timing, or a camera jumping through geometry. |
| Owner rejects the script | Return to step 2 with their notes. Never start rendering on a rejected script. |

## Example (abridged)
Owner: "Something about a town where kids pay rent." The director:
1. gets 3 pitches;
2. recommends "Allowance Tax";
3. presents the script and stops for approval;
4. once approved, writes production.json with 3 scenes and 24 beats, previews it, runs 3 QA passes (camera clipped a fence, a caption covered a face, music too loud), and delivers the final at 61 s.

## Template: shot-plan table (fill before writing JSON)
| Beat | Speaker | Text | Purpose | Shot preset | Cut at word | Who acts | Expression | SFX |
|---|---|---|---|---|---|---|---|---|

## Dependencies
- The other ten Skills (ROBLOX_SHOT_MATCHER holds the shot method, rules and kit).
- Python package `rae` in `12_AUTOMATION/python`.
- The Node engine in `12_AUTOMATION/engine`.
- Chrome, FFmpeg, faster-whisper; an ElevenLabs key for finals.

## Fast path: prompt to preview in ~30 minutes (13 Dec)
For any new story, write a story file and let the library do the rest. Do not hand-place cameras or build worlds.
1. Read the prompt. Pick sets from `rae.sets list` (shop, hospital, office, forest, beach, city street, bedroom day/night, classroom, plus the calibrated looks), the cast from `rae.cast_library` archetypes (recolour per character), and one moment per beat from `rae.moments` (talk, ask, argue, scold, comfort, hug, cry, laugh, shock, scared, think, sad, celebrate, wave, give, high_five, phone, fall, nod, refuse, look, establish, say, enter, run_away).
2. Write `08_PRODUCTION/stories/<name>.story.json` (format in `rae/story.py`): one line or narration per beat, 45-90 s total, a hook in the first beat.
3. `python -m rae.story make <story file>`: builds the job, compiles voices and captions, finds every camera (autoframe), runs the shot gate, renders the preview. Read `<job>/gate_notes.json`; fix by changing the story (staging, moment, size), never by hand-editing scenes.
4. Placeholder voices are free (local). ElevenLabs only after Sameer approves (voice_id in a profile).
A set or moment that fails twice in real stories gets fixed in the library, logged in TRAINING_LOG.
