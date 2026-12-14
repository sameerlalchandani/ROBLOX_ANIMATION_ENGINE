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

## Story craft, living sets, camera moves, publishing kit (14 Dec)

**Write the story to pass the craft gate** (`python -m rae.storycraft <story>`; `rae.story make` runs it first and refuses a flat story):
- Header: `logline`, `hook_question` (also the cover question), `thumbnail_text` (2-4 words), `twist {mechanism, assumption, truth}`; mechanisms are listed in `rae/storycraft.py`.
- Beat 1 is tagged `hook`: open on the conflict or the question, spoken, under 3 s. Never open on an establishing shot.
- Plant at least one `clue` before the `reveal`, something the viewer sees but reads wrongly (an `insert` on a prop, a `look_at` glance, a line). The truth must recolour it.
- At least one `complication` between hook and reveal: stakes rise or the easy answer fails.
- The reveal lands after 40% of the runtime; follow it with a `payoff` or `sting`.
- Narration is at most 40% of beats; 18-62 s total; no empty clickbait.
- A good shape for 30-45 s: open on the accusation in the present, flash back to plant the clue, come back to the present, then complication, reveal and sting.

**Props and clues:** scene `props: [{prop, name, on: [x, z] | mark, rx, ry, show_at, hide_at}]` are dropped onto whatever furniture is under them. `hide_at`/`show_at` is a beat number in the scene: the object vanishes or appears on that cut. Use the `insert` moment (`prop: name`) for a close-up on it (or on the empty spot); use `look_at: name` on any beat for a glance at it.

**Camera moves:** moments now carry varied moves:
- establish: arc
- think: truck
- look: reveal past foreground furniture
- celebrate: 360 spin
- emotional beats: push

Each move is checked along its whole path (walls, people, clutter); if the set can't fit it, it falls back spin → arc → truck → static before the shot size widens. Two cuts in a row never repeat a move.

**Living sets:**
- Windows show drifting clouds and passing birds, curtains sway.
- Clocks tick, and ceiling fans turn.
- Sets with `life` (classroom, office, shop, hospital) add background extras in a back corner who chat or idle, placed on free floor at least 1.8 m from the cast. Turn them off per scene with `"life": false`.

**Publishing kit** (made automatically after the preview, never posted): in `09_RENDERING/intermediate_renders/<ID>/publish/`:
- a full-resolution cover of the most charged face before the reveal, with the headline inside the area every crop keeps
- the 3:4 and 1:1 crops, plus a crop check sheet
- YouTube Shorts and Instagram Reels titles and captions that tease the question, never the twist

Crop sizes and hashtag counts are working assumptions, marked in the file.

## Hands, light events, cloth, ideas, release gate (14 Dec, second pass)

**Talking hands.** Hands rest by default. While someone speaks, the engine picks up to three stressed words, at least 1 s apart and counted back from the end of the line, and lands one short stroke on each: rise, hold, back to rest. The line's punctuation sets the shape: "?" opens both palms, "!" is a firm beat, anything else is one forearm forward. Lines under 0.9 s, and lines where an arm clip is already playing (point, give, hands on hips), get no strokes; the head does the beats. Never add `gesture_talk` to a speaker as an action. That clip is for background chatter, and even there it now strokes about once every 1.7 s with a rest in between.

**Light events.** A set with `roomLight` (bedroom_night has one) can be switched from a story beat with `"light": "on"` or `"off"`, plus `"light_at": seconds`. The beat's first person flicks a wall switch to the side and the room light follows 0.3 s later. Use it to motivate a brightness change, e.g. a parent walks in and turns the light on, then leaves (`"moment": "leave", "to": "door"`) and turns it off. A character who leaves is gone from the next cut.

**Brightness gate.** Each shot gets only hard limits: a dark void, a burnt-out face, or far too bright with no face in frame. The mood band is judged on the scene average. A cut that jumps more than 2.6x in brightness is blocked unless a light was switched between the two shots. Fix a dark side of the set with light, never by loosening the band.

**Cloth.** Plain shirts, pants and sleeves carry printed soft folds (Roblox template style, within ±7%). `"flat": true` on an outfit part turns them off.

**Ideas.** `python -m rae.ideas` ranks premises the engine can shoot today (sets, cast, props and twist all checked). `python -m rae.ideas skeleton <id>` writes a tagged outline; storycraft blocks every TODO line until it is written.

**Make.** `python -m rae.story make <story> [--profile preview|production|ultra] [--fresh]`. Unchanged scenes reuse their cameras, gates and renders, so a re-run after a crash resumes where it stopped. Each job writes cost.json: time per stage, reused scenes, and paid voice characters.

**Release gate.** Before shipping an engine change, run `python -m rae.regress check`, which compares the reference suite with the baseline and writes 10_QUALITY_CONTROL/regression/REPORT.md. Also run `python -m rae.regress spec`, which asserts each spec feature on the benchmark story. After accepting intended changes, run `python -m rae.regress baseline` again.

## Actions, doors, sound, series, story gates, audit, plain switch (15 Dec)

**New moments** (all in `rae/moments.py`; the story builder does the staging):
- `turn` (`to`: a person, prop or mark; optional `facing`): a quick turn on the spot.
- `stop` (`to` + `halt` 0-1, default 0.65): walks toward the mark, stops short and settles.
- `pick_up` / `put_down` (`prop`: a scene prop's name, `low: true` for the floor): the actor steps up to it (cut-jump under 1 m, else a walk), faces it, bends, and the scene prop vanishes or reappears the frame the hand closes or opens. Carrying between beats is tracked. The shots are an insert on the prop, then a medium once they turn back to the room. Never film the reach from the front: the back is to the lens.
- `open_door` / `close_door`: the set's door swings. `enter` / `leave` with `"door": true`: in through the open door on the cut, or out through it (switch by the door first when the beat has `light`, then open the door if it is shut, then two steps into the doorway).
- Only bedroom_day and bedroom_night have a door so far (right wall, `door` mark in front of it). Other sets raise an error if a beat asks for one.

**Sound is automatic** (`rae/foley.py`, `<job>/sound_plan.json`):
- switch clicks, door creaks and latches, rustles on pick-up and put-down, light footsteps on walks, a whoosh for each passing car
- a set bed: night crickets, room tone, classroom murmur, street rumble, waves, birds
- The story's own `"sound"` entries are added on top; `"sound": {"auto_foley": false}` turns it off.

**Sets:** city_street_day sends toy cars along the road both ways. Forest, beach and street have one wind (`world.wind {dir, strength}`), so every tree, palm and umbrella leans the same way.

**Gates before render:** the craft gate now also runs the dialogue reviewer (`rae.dialogue`) and the clarity check (`rae.clarity`). Read their notes. A note doesn't block, but it is usually right.

**Library test vs story:** `--library-test` runs a test file without the craft gate. Library tests live in `08_PRODUCTION/library_tests/` and are never posted.

**Readability sheet:** after a render, `python -m rae.clarity --sheet <JOB>` writes `<job>/clarity_sheet.jpg`, one frame per beat with its line. It is the fast eye review.

**Series:** `python -m rae.series check|make 08_PRODUCTION/series/<name>.series.json`. See the story writer skill for the rules. Parts get "PART n" and "PART n+1 NEXT" labels automatically.

**Audit:** run `python -m rae.audit` after any library change. It rewrites `13_DOCUMENTATION/LIBRARY_AUDIT.md`, and a FAIL means something in the library is broken.

**Plain switch:** `--plain` or `"enhancements": false` turns off every enhancement listed in `rae/enhancements.py`: Roblox motion, camera variety, background life, wind and traffic, set doors, auto foley. Use it to check whether an enhancement caused a problem. New enhancements must be registered there with a check at their site.
