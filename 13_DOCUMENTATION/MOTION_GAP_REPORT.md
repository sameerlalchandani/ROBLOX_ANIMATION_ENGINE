# Character motion: reference vs ours (14 Dec 2026)

**Sources.** The reference is REF_022 from the channel. It is 60 fps, and frames were sampled every 2 to 6 frames. I looked at:
- walks: shots #10, #18, #39 and #40
- close dialogue: #41 and #32
- held idles: #5 and #50

Ours is the Lost Homework v4 preview, at the same moments: the teacher's line in S1, Mom's lines in S3, Mom leaving and entering, and Kabir's "Okay, Mom". Nothing was rendered for this report; every frame comes from video that already existed. The strips are in `motion_evidence/` (walk.jpg, talk.jpg, idle.jpg, walk_ref_zoom.jpg, walk_ref2.jpg).

**Limits.**
- The reference rarely shows a full-body walk up close. Most walks are waist-up or far away, so the leg findings rest on #10, #18 and #40.
- Our numbers come from the engine code, which is exact.
- The reference numbers are read from frames: angles to about ±3°, timing to about 1/20 s.

## The core difference

The reference moves **pose to pose**: a character snaps into a readable pose, holds it dead still, then snaps to the next. Life comes from the camera move and the face swaps. **Ours runs several always-on sine and noise layers at once**: idle sway, a speaking head sway, head beats on words, listener nods, gaze tracking and eye jitter. Each layer is small. Stacked, they read as a head that never stops wobbling and a body that never settles. That is the "weird" feeling.

## Gap by gap

### 1. Head shaking

| | Reference | Ours (code values) |
|---|---|---|
| Standing idle | Head locked to the body. #32 and #50 show no visible head motion over 0.4–0.75 s; #5 Kevin is still for 2.5 s | Noise drift on three axes at all times: pitch ±2.5°, yaw ±4°, roll ±2° (`idle` layer) |
| While speaking | #41 Kevin: head still for 1.8 s; only the face decal changes (shocked → angry) | Idle drift **plus** a speaking yaw sway of ±5° (period 3.7 s) **plus** a pitch bob of up to 4.8° on every stressed word (long words count) |
| While listening | Holds one reaction face; almost no nodding (ANIMATION_FINDINGS §3) | Idle drift **plus** an automatic nod pulse of 7° every ~3 s **plus** a roll sway of ±4° |
| Looking at someone | A deliberate head turn that snaps and holds | The head re-aims at the other person's **eyes every frame**, so it copies their sway and walk bob (wobble passed from one character to another) |
| Nod clip | (rare) a short dip down | `nod` is a full sine: the head swings **up** 10° and down 10° at 1.4 Hz for the whole clip |
| Eyes | Fixed or snapped | Noise jitter on gaze, ±0.08 |

**Worst case:** a listener whose partner is talking gets idle drift, a ±4° roll sway, nod pulses, and head tracking that copies the speaker's own ±5° sway and bobs, all at once.

### 2. Walks

| | Reference | Ours |
|---|---|---|
| Speed | Constant pace from the first step (#10: steady across 2.4 s) | One ease-in, ease-out curve over the whole walk, so speed and swing size keep changing. A short walk (Mom leaving: 1.3 m in 1.9 s) is all ramp and never reaches a steady step |
| Upper body | Rigid. #10 walks the whole shot holding a pose (hands clasped); torso and head don't twist or bob | Chest twist ±6°, hip twist ±5°, hip roll ±2°, head counter-turn ±3°, 3.5 cm bob, 15–33° elbow bend |
| Arms | Hang straight and swing a little (#18), or hold the current pose | Swing ±26° with bending elbows; always swinging unless holding a prop |
| Legs | Stiff, near-straight swing, Roblox style | 28° thigh swing with up to 45° knee bend: a human walk on a toy body |
| Start and stop | Snaps to walking, snaps to standing | Swing grows from zero, then an extra 0.45 s turn-in-place after arriving |

### 3. Hands

| | Reference | Ours (after the 14 Dec fix) |
|---|---|---|
| Talking | One gesture per idea: #41 brings a hand up into frame and **holds** it for the rest of the line. Pose-to-pose | Up to 3 strokes per line: rise 0.28 s, hold 0.15–0.55 s, drop 0.45 s. Better than the old pump, but still an up-down bounce on each stressed word |
| Clips | Snap in (0.15–0.2 s, small overshoot), hold, release | Most clips ease in over 0.28 s and out over 0.35 s with a cubic curve, which reads soft and floaty. Some clips oscillate inside: `laugh` bounces at 2.5 Hz, `nod` and `shake_head` are sines |
| Between beats | Held pose | Returns to rest after every clip, even when the next beat wants a similar pose |

### 4. Idle body

| | Reference | Ours |
|---|---|---|
| Standing still | Still, or breathing at most | Constant noise weight shift: hip roll ±2.2°, hip twist ±3°, knees trading 0–6°, chest roll ±1.2° |

## The fix: a Roblox motion style built into the library

Every fix goes into the engine and library as a default, so a one-prompt story gets it without anyone asking.

### A. New motion style preset (library file `05_WORLD_LIBRARY/motion_styles.json`)
A style holds every amplitude and timing in one place instead of numbers scattered through the code. The cast library points each archetype at a style (default `roblox`); a story can override it per character.
```
"roblox": {
  "idle":   {"head": [0, 0, 0], "sway": 0, "breath": 0.6},                   // degrees of noise; breath = chest pitch only
  "speak":  {"headSway": 0, "beatPitch": 0, "pose": "one_per_line", "snapIn": 0.16, "release": 0.25},
  "listen": {"nods": false, "roll": 0, "hold_reaction": true},
  "gaze":   {"lock": "on_key", "turnTime": 0.18, "eyeJitter": 0},
  "walk":   {"profile": "constant", "accel": 0.15, "legSwing": 32, "knee": 6, "armSwing": 30, "elbow": 4, "chestYaw": 0, "hipYaw": 0, "hipRoll": 0, "bob": 0.012, "headYaw": 0, "arrivalTurn": 0.15},
  "clips":  {"in": [0.16, "outBack 1.4"], "out": [0.22, "inOutCubic"], "hold": true}
},
"natural": { ...today's values, kept for comparison and for non-Roblox looks... }
```
Today's numbers live on as `natural`, so nothing is lost and the regression gate can compare the two.

### B. Engine changes (AnimationDirector), all driven by the style
1. **Head locked by default.** Idle head noise, the speaking sway and the per-word bob are set to 0 under `roblox`. The head moves only for a deliberate look, a reaction pose, or a clip.
2. **Gaze locks on its key.** The look-at point is computed once when the gaze key starts, and again only when the target moves more than 0.3 m. Then the head turns over 0.18 s and **holds**. This kills the passed-on wobble.
3. **Listeners hold.** No automatic nods or roll. A listener holds the reaction face the moment gives them. `nod` and `shake_head` become one-shot gestures: a dip down and back, a single left-right-centre. No continuous sine.
4. **One talk pose per line.** Pick the line's main stressed word, snap into the pose 0.16 s before it (outBack overshoot), hold it to the end of the line, and release 0.25 s after. Shape by punctuation as now: "?" open palms, "!" a firm forward hand, "." one forearm forward. Lines under 0.9 s or with an arm clip playing: hands stay down.
5. **Constant-speed walk.** The path eases only in the first and last 0.15 s and runs at a steady speed in between, so swing size stays constant. Stiff legs (knee ≤ 6°), straight arms (elbow ≤ 4°), no chest or hip twist, no hip roll, no head counter-turn, 1.2 cm bob. Arrival turn 0.15 s. Walks that carry an acting pose (the #10 clasped-hands walk) keep the upper-body pose and swing only the legs: a new `walk_hold` flag on the beat.
6. **Snappy clips.** Default clip entry is 0.16 s with an outBack (1.4) overshoot; exit is 0.22 s. The pose holds while the clip runs. `laugh` becomes a held laugh pose plus a small 4 Hz shoulder shake of ±2° on the chest only. No bouncing head.
7. **Pose carry-over.** If the next beat's clip uses the same arms within 0.4 s, blend straight to it without dropping to rest.
8. **Idle = breathing only.** Chest pitch ±0.6°. No hip, knee or roll noise. `performance.still` becomes the default for Roblox characters.

### C. Moments library (`rae/moments.py`) defaults
- Every moment declares its **held pose** (e.g. scold = hands on hips, then point and hold; ask = open palms and hold) instead of stacking two clips plus auto layers.
- Listener roles get a **reaction expression** and no clip (drop the default `nod` on `talk`).
- Enter and leave walks use `profile: constant` and a minimum walking distance of 1.5 m. Shorter moves cut instead of walking: a cut-jump, or `slide` between framings.

### D. A motion gate that runs without rendering (new `render/motioncheck.mjs`)
It drives the AnimationDirector through a scene at 30 fps with no pixels drawn and reads joint angles. It blocks when:
- the head changes direction (yaw or pitch reverses) more than 1.5 times a second while the character is not in a clip (**wobble**)
- the head's angular speed is above 8°/s with no gaze key, clip or cut to explain it
- the arms reverse direction more than 2 times a second outside a clip (**pumping**)
- walking speed changes by more than 15% between 0.3 s into the walk and 0.3 s before its end (**not constant**)
- a walk is shorter than 1.0 m (**should be a cut**)

It runs in `rae.story make` right after the cameras, costs a few seconds per scene, and prints lines starting "BLOCK motion", which the make log counts like the other gates.

### E. Proof and protection
- The regression gate's baseline will show the reference suite CHANGED (intended). Eye-check the side-by-side, then take a new baseline.
- The spec benchmark gets two assertions: no head wobble (motion gate clean), and a constant-speed walk.
- TRAINING_LOG and SKILL.md get one rule per item above, for example "the head is locked unless a look, reaction or clip moves it".

### Order of work (smallest risk first)
1. motion_styles.json + head lock + idle (1–2, 8): removes most of the shaking
2. Gaze lock + listener hold + one-shot nod and shake (2–3)
3. Constant walk + Roblox walk numbers (5)
4. One pose per line + snappy clips + carry-over (4, 6, 7)
5. motioncheck.mjs, then wire it into make and the spec benchmark
6. One render of Lost Homework, eye review against these strips, new regression baseline

## Status (15 Dec): built
- **Library:** `05_WORLD_LIBRARY/motion/motion_styles.json` has `roblox` (the story default via `rae.story` → production `motion_style`) and `natural`, which is empty and so keeps the engine's built-in MOTION_NATURAL values. The compiler injects `spec.motion`. Legacy jobs and the regression suite carry no style, so they keep natural values and render unchanged.
- **Engine (AnimationDirector):** every item in B is done:
  - B1–B3, B5, B6, B8 as written
  - B4 talk pose: on the first stressed word, not the main one, so the pose holds through most of the line
  - B7 carry-over: done as arms holding during walks (`clipHoldsArms`); a direct blend from clip to clip is not done
- **Story builder:** walk time comes from distance at 1.4 m/s. Walks under 1.0 m become a cut. The `talk` moment has no listener nod.
- **Gate:** `render/motioncheck.mjs`, run by make; it adds three spec-benchmark checks. Calibration numbers are in TRAINING_LOG 278.
- **Proof (15 Dec):**
  - Lost Homework make: 14.5 min re-run, 0 blocking on every gate in all three scenes, including motion.
  - Frame strips show locked heads, a stiff steady exit walk, and held talk poses.
  - Regression check: 30/30 identical. Legacy scenes keep natural values, so no new baseline was needed.
  - The spec benchmark (with the three new motion checks) has not been re-run yet.
  - Side fix: classroom ceiling #f6f4ee → #ddd6c4. The scold low angle had washed out (TRAINING_LOG 279).
