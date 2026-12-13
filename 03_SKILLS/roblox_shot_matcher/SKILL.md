---
name: roblox-shot-matcher
description: ROBLOX_SHOT_MATCHER. The house method for getting a shot to benchmark quality in the code-first Roblox engine. Measure the reference or target frame, solve the camera and scale, build from the calibrated looks and kit, pass physical QA (props in hands, nothing through solids, feet on the floor), match colour, score, iterate and log. Use it for every shot of every production, original or matched, and whenever a render looks off.
---

# ROBLOX_SHOT_MATCHER

## Purpose
The BENCH_022 training (41 shots of REF_022, more than 150 scored passes) produced a method, a kit and a set of rules. This Skill is that method. Follow it and any new shot starts at the quality the benchmark reached, instead of rediscovering it.

Read these before your first shot of a session:
- `references/RULES.md`: the distilled lessons. Each rule is a default.
- `references/KIT.md`: the props, clips, templates, cast options, looks and grade keys that already exist.
- `12_AUTOMATION/python/rae/SHOTLAB.md`: full command usage.
- Full history: `08_PRODUCTION/benchmark_jobs/BENCH_022/TRAINING_LOG.md`.

## When to use
- **Original production (VIDEO_###):** start every scene from a look, use the kit, run QA, and colour-check against the closest benchmark shot. Steps 1, 3, 6 and 7 always apply. Steps 2, 4 and 5 apply when you have a target frame (a sketch, a reference or a benchmark shot).
- **From a written brief (no reference):** follow RULES §11, starting from the village or nearest template. Frame every camera from `--probe` points, not by guessing. Gaps found on the first blind test are in `08_PRODUCTION/production_jobs/VIDEO_002/GAPS.md`.
- **Matching a reference (benchmark jobs):** all steps, every shot.
- **"Something looks wrong":** run steps 6 and 7 first. Most visible errors are physical (a prop not in a hand, something through a wall) or colour.

## Commands
Run these from `12_AUTOMATION/python` with `PYTHONPATH=.` and `python -P -m ...`. Heavy jobs (renders, encodes) run one at a time, low priority. `shotlab` drops itself to idle priority.

| Need | Command |
|---|---|
| Calibrated set-ups | `rae.looks list` / `show NAME` / `build` |
| Camera from a character | `rae.shotlab camsolve char --head-px P --eye-y Y [--feet-y Y] --scale S --horizon-y H [--obj H:Y] [--head-w 0.28]` |
| Camera from known points | `rae.shotlab camsolve points --json '{"pts":[[[x,y,z],[u,v]],...]}'` |
| Horizon from a receding line | `rae.shotlab camsolve horizon --p1 x,y --p2 x,y [--height H --d1 D --d2 D]` |
| Fast score: only the 2 scored frames per shot (renders stills) | `rae.shotlab quick SCENE` |
| Auto-fit grade curves + reframe per shot, kept only if the real score rises | `rae.shotlab fit SCENE` (writes `<job>/fit.json`; every later build applies it) |
| Stills, ref vs ours (renders) | `rae.shotlab stills SCENE --shot N` |
| Sheet from an existing render | `rae.shotlab sheet OURS.mp4 --shot N --scene S` |
| Region colours | `rae.shotlab regions OURS.mp4 --shot N --scene S --regions PRESET` |
| Grade suggestion + score forecast | `rae.shotlab colormatch OURS.mp4 --shot N --scene S` |
| Render + splice + score a pass (renders) | `rae.shotlab pass SCENE N --prev PREV --shots N` |
| Side-by-side video (encodes) | `rae.shotlab compare OURS.mp4 --shot N --scene S` |
| Physical QA (no render, about 2 s) | `node 12_AUTOMATION/engine/render/qa.mjs --scene X.json [--every 4] [--all]`; it also runs automatically inside `rae.produce` before every render |
| Cast gate (before any render of a new or changed cast) | `node 12_AUTOMATION/engine/render/castcheck.mjs --scenes a.json,b.json`. It lints every character (sculpted claw hands, sculpted hair, classic face) and writes `castcheck_sheet.jpg`: one row per character showing head front, 3/4 and back, the hand, and the full body. Read the sheet yourself and fix anything off-model before rendering scenes. A non-zero exit blocks the render. |
| Shot gate (after physics QA, before the full render) | `node 12_AUTOMATION/engine/render/shotcheck.mjs --scene X.json --look [--suggest]`. It checks every shot for a readable face, angle and size, foreground clutter (set or extra people covering more than 20% of the near frame) and exposure: one small still per shot, blocking when more than 6% of pixels have luma at or above 240 (warm skin that only maxes the red channel is not clipping), mean luma above 175 or mean luma below 28; with `spec.mood` set, luma, saturation and warmth must sit inside that mood's REF_022 band (moods.json, widened 15%). It also samples the start, middle and end of each shot for frame coverage above 33%, a subject within 1 m of the lens, and a subject's back filling the frame. `--suggest` searches an eye-level camera that reads the face and prints `from`/`lookAt`/`delta`. Intents (`shot.intent`): back, ots, insert, establish, foreground, silhouette. Fix staging first (turn the actor toward the eye-line), then the camera, then the grade. |
| Auto camera (write shots as intents, before the gates) | `node 12_AUTOMATION/engine/render/autoframe.mjs --scene X.json`. Shots written as `{"start", "end", "auto": {"subject", "size": close/medium/full/wide/two/ots, "with", "move": static/push/pull/follow, "angle": eye/low/high}}` get a concrete camera that reads the face at the start, middle and end, with no clutter or blocking, plus the mood's face key and rim. Shots it cannot solve fall back one size wider and are reported; a FAIL means re-stage the actor. Hand-placed cameras are the exception, not the default. |
| Library (start every production here) | Cast: `rae.cast_library.make("MOM", "PRIYA", skin=..., top=...)` (15 gated archetypes, 04_CHARACTER_LIBRARY/cast). Sets: `rae.sets.world("bedroom_night")` (05_WORLD_LIBRARY/scene_templates/sets.json, each with marks) plus the 17 calibrated looks (looks.json). Moods: day, golden, night, storm, cozy, tense, sad, party (moods.json: grade, face light, measured targets). A new set enters the library only when `python -m rae.sets test <set>` passes autoframe and the shot gate with no hand-placed camera. |
| Render | `node 12_AUTOMATION/engine/render/render.mjs --scene X.json [--stills a,b --stills-dir D] --scale 0.5` |

Rendering costs the owner money and time. Never render to "see what happens". Every render must test one stated change, and always render stills before a clip. When the owner has paused rendering, do steps 1–7 in code only and say what is unverified.

## Workflow (one shot)
1. **Read the target.**
   - Tile the shot at 0.1–0.2 s.
   - Find hidden cuts (frame differences), every camera beat, and every cue time (poses, expressions, lights, props).
   - Write them as a short beat list in the scene's comment block before touching JSON. [RULES §1]
2. **Measure.** At full resolution, in one coordinate system, read:
   - the horizon (a receding level line)
   - head widths (say face or head block)
   - eye, feet and object heights on screen
   - three scale rates if the camera moves (background, foreground, people)
   - region colours (`shotlab regions`)
   Never estimate from a thumbnail. [RULES §1–2]
3. **Choose the look and the kit.**
   - Pick the closest look (`rae.looks list`) and override only what the target contradicts.
   - Reuse props, clips and cast builds from KIT.md.
   - Make a new prop or clip only when nothing fits, and make it general (options, not constants).
   - Use day variants of cast for daylight.
4. **Solve the camera and scale.**
   - `shotlab camsolve` with a horizon or a known object. Use segments for holds then moves.
   - Use `dodge: false` on matched cameras.
   - Scale characters per frame to their measured size. [RULES §2]
5. **Build the scene.**
   - Write it through the job's scene builder (benchmark) or `production.json` (originals).
   - Light per the look; adjust materials and regions before the grade.
   - Facing: 0 faces the camera, + turns toward screen right.
   - Every drifting, sliding or hopping character needs `gait: "slide"`. [RULES §3–6]
6. **Physical QA (blocking).**
   - Every held prop rides a bone through `hold` on the extra. Never place a held prop in world space by eye:
     - `"hold": {"char": "DAD", "bone": "handR", "offset": [0,0,0], "rot": [0,0,0], "twoHanded": true}`
     - `bone` is `handL`, `handR` or any joint (`head` for hats).
     - The prop's `userData.grip` lands in the fist, so `offset` usually stays 0. `rot` is in YXZ degrees.
     - Divide prop size by the holder's scale to keep its world size.
   - Sprays and anything on a prop: `"hold": {"prop": "<named extra>", "socket": "tip"}`.
   - Hoses and cables: `"tether": {"prop": "<nozzle>", "tail": [[x,y,z],...], "sag": 0.3}`.
   - A handheld prop set down on purpose: `"rest": true`.
   - Run `qa.mjs`. It checks:
     - character parts and props penetrating solids (walls, window frames and panes, counters, fences, houses, other characters)
     - held props staying in the hand
     - feet on the floor
   - Fix every finding, or allowlist it with a reason when the contact is intended (a pat on a head, hands on a counter, sitting on a sofa):
     `"qa": {"tolerance": 0.03, "allow": [{"kind": "penetration|prop|hold|feet|*", "a": "CHAR or prop", "part": "...", "b": "other (prefix)", "t": [t0,t1], "why": "required"}]}`
     This goes in the scene spec, a production.json scene, or `QA_ALLOW` in a benchmark's build_scenes.py.
   - `rae.produce` refuses to render a scene with an open blocking finding. Use `--skip-qa` only with the owner's OK.
   - Reports are written to `scenes/qa/<SCENE>.md`.
   - No shot is scored or delivered with an open finding. [RULES §7]
7. **Colour.**
   - `shotlab colormatch` against the target: take its exposure suggestion, apply tint only when its forecast says it pays, and fix flagged regions in materials or lights.
   - Per-shot saturation stays within ±0.05. [RULES §3]
8. **Score and iterate** (when rendering is allowed).
   - Use `shotlab quick`, not full clips: the bench scores two frames per shot, so render only those.
   - Run `shotlab fit` once per scene after blocking. It costs two still renders per shot and gives about +3 per shot for free.
   - Render stills first, and look at a full-size crop of the detail areas.
   - Then run `shotlab pass`.
   - Change one thing per pass, keep the best-scoring pass, and log the alternatives.
   - Stop when the detail crops match and two passes in a row gain less than 0.5.
9. **Promote and log.**
   - Every fix that generalises goes into the engine (a default, an option, a prop, a clip), a look (`rae.looks build` after a benchmark scene improves), or RULES.md/KIT.md.
   - Add a numbered lesson to TRAINING_LOG.md (benchmark) or the video's improvement log (originals).
   - A fix that lives only in one scene's numbers is not training.

## Hard rules
- **Measure, then build.** No camera, scale or colour comes from eyeballing.
- **Physics before score.** Held props in hands, nothing through solids, feet down: all checked by tool, not by eye.
- **Grade last and light.** Materials and regions first.
- **No silent fallbacks in engine code.** Unknown names throw.
- **Engine edits are small exact replacements, verified.** No comments inside the middle of code lines or patched dict literals.
- **Benchmark references are private calibration.** Their stories, characters and designs never go into an original production (PRODUCTION_SPEC hard rule 1). Looks carry light and set geometry, not the reference's story content.
- **Ask the owner before paid calls, publishing or uploads.** Respect any pause on rendering.

## Error handling

| Symptom | Likely cause | Fix |
|---|---|---|
| Characters 1.3–1.5× too big or small | Scale solved from head width alone | Add eye-above-object or a horizon; check face (0.28) versus head block (0.268) |
| Camera tilted the wrong way | Pitch sign from words | Re-derive from `y = cy − f·tan(elev + p)` (+p is down) |
| Character turns its back mid-move | Travel facing | `gait: "slide"` on every moving key |
| Prop floats beside a hand | World-space placement | `hold` on a bone; QA hold check |
| Something shows through a window or wall | Penetration | QA report → move the character, shrink the prop, or re-block |
| Whole frame too blue or too warm | Grade chasing one region | `colormatch`; fix the region locally |
| Faces black indoors at night | One weak fill | Den rig: front 3.2, back 1.2, hemi 1.6, practical 6 |
| Cyan or NaN blobs | Positive saturation without the clamp | Keep `ClampEffect` in the chain |
| DOF does nothing | `fstop` ignored | Set `dof.bokeh` (5 for a close-up) and `range` |

## Dependencies
- The Node engine in `12_AUTOMATION/engine`.
- `rae` in `12_AUTOMATION/python` (`shotlab`, `looks`, `bench`, `transitions`, `qc`).
- ffmpeg, Python with cv2, numpy and scipy.
- Headless Chrome only, for renders.

### Added 11 Dec
| Need | Command |
|---|---|
| See ref vs ours at the scored frames (no render) | `python -m rae.shotlab peek SCENE [--shot N ...]` |
| Solve a hand/limb pose onto reference pixels | `node render/reach.mjs --scene S.json --char ID --action K --part indexR --keys "t:px:py;wristR@t:px:py" --params "flex1:20:120,..."` |
| Camera distance/height search by real re-render | `python -m rae.shotlab camsearch SCENE --shot N` |
| Full ref-aligned pass of many scenes | `python -m rae.shotlab assemble ABC... --out NAME` |
| Lift faces in a dark shot without touching the set | fit.json `"SCENE:shot": {"fill": 0.25}` (engine `shot.charFill`, 0–0.6) |

Order for a weak shot: `quick` → `peek` → fix the biggest geometry error (subject size and position, lens height, held props) → physical QA → `quick` → `fit`. Never tune score-only knobs (camsearch, fill) before the geometry reads right by eye.
