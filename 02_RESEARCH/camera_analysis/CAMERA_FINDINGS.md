# Camera Findings: Roblox-style story reels (20 references, 802 shots)

## Data and method

Sources (in the reference library):
- 20 references: REF_001 to REF_022, without 014 and 019.
- Per-shot data: contact sheets, 4 fps frames, cut frames and shot metadata.

Shot log:
- `shot_log.csv` in this folder has 802 rows, one per detected shot.
- 799 were classified by eye from the contact sheets.
- 3 are end-of-file artifacts or black frames of 0.03-0.05 s.

Movement measurement:
- Movement was measured per shot with ORB features plus RANSAC similarity on 540 px frames.
- The caption band (y 0.60-0.86) and the watermark were masked out.
- First-to-last registration was used where possible, with chained frame-to-frame registration as a fallback.

Known limits:
- The cut detector split about 34 shots in two and under-detected REF_021: it found 21 shots where there are about 35-40 real set-ups.
- Numbers below are on detected shots. See EDITING_FINDINGS §0.

Confidence tags:
- [observed] means measured or directly seen.
- [inferred] means a reasoned conclusion from what was observed.
- [uncertain] means a best guess.

---

## 1. Shot-size distribution

What is visible:
- The films are built on wides and full shots, cut against tight close-ups and object inserts.
- Medium shots are less common than in live-action dialogue scenes. [observed]

| Size | Share (799 shots) |
|---|---|
| Wide | 17.5% |
| Full (head-to-toe) | 15.9% |
| Close-up (face) | 12.6% |
| Insert (object or hand) | 11.5% |
| Medium (waist up) | 10.8% |
| Establishing | 7.6% |
| Two-shot | 6.9% |
| Group | 6.9% |
| Over-the-shoulder | 5.4% |
| Extreme close-up | 2.3% |
| POV | 1.5% |
| Medium close-up | 1.1% |

Grouped:
- Wide plus establishing: 25%.
- Full: 16%.
- Close-up family (ECU, CU, MCU): 16%.
- Two-shot or group: 14%.
- Insert: 11.5%.
- Medium: 11%.
- OTS or POV: 7%.

Per video, grouped, in % of shots [observed]:

| Ref | ECU/CU | MED | FULL | WIDE/EST | 2S/GRP | OTS/POV | INSERT |
|---|---|---|---|---|---|---|---|
| 001 | 22 | 13 | 9 | 17 | 4 | 17 | 17 |
| 002 | 25 | 7 | 39 | 11 | 0 | 7 | 11 |
| 003 | 16 | 11 | 18 | 34 | 11 | 7 | 2 |
| 004 | 9 | 22 | 16 | 25 | 9 | 12 | 6 |
| 005 | 12 | 0 | 12 | 12 | 28 | 8 | 28 |
| 006 | 9 | 3 | 38 | 15 | 18 | 6 | 12 |
| 007 | 21 | 3 | 13 | 13 | 41* | 5 | 3 |
| 008 | 22 | 9 | 19 | 22 | 16 | 9 | 3 |
| 009 | 20 | 7 | 17 | 33 | 0 | 17 | 7 |
| 010 | 23 | 18 | 5 | 23 | 2 | 20 | 9 |
| 011 | 10 | 15 | 8 | 35 | 15 | 4 | 12 |
| 012 | 24 | 11 | 11 | 19 | 16 | 8 | 11 |
| 013 | 28 | 5 | 15 | 22 | 18 | 2 | 10 |
| 015 | 24 | 13 | 13 | 28 | 6 | 2 | 15 |
| 016 | 16 | 10 | 14 | 29 | 14 | 3 | 14 |
| 017 | 12 | 16 | 2 | 42 | 14 | 0 | 14 |
| 018 | 14 | 18 | 29 | 14 | 7 | 4 | 14 |
| 020 | 0 | 18 | 32 | 18 | 5 | 18 | 9 |
| 021 | 0 | 10 | 19 | 33 | 29 | 5 | 5 |
| 022 | 8 | 6 | 20 | 30 | 9 | 3 | 23 |

\* REF_007 is inflated by 11 detector splits of one group shot.

Why it works [inferred]:
- Blocky characters have very little facial detail. Painted faces read only in a CU, and body language reads only in a full shot.
- The middle ground (medium shots) carries the least information per frame for this kind of character, so it is under-used.
- Wides carry the "world rule" premise these stories run on ("In this town, ...").
- Inserts carry the nouns the narrator names.

How to reproduce:
- Shot planner default weights: wide/establishing 0.25, full 0.16, CU/ECU 0.16, two-shot/group 0.14, insert 0.12, medium 0.11, OTS/POV 0.07.
- Bias per beat type:
  - "world rule" beats lean to wide or establishing
  - "named object" beats lean to insert
  - "emotion" beats lean to CU
  - "dialogue" beats lean to OTS or two-shot

---

## 2. Angle and composition

Angle counts out of 799 shots [observed]:
- Eye-level: 599 (75%).
- Low angle: 86 (10.8%). Used for power, threat, monuments and kids looking up.
- High, aerial or top-down: 60 (7.5%). Used for maps, plans, the scale of crowds and endings.
- Dutch tilt: essentially never.

Orientation [observed]:
- Frontal: 449 (56%).
- Three-quarter: 154 (19%).
- Explicitly symmetric or one-point perspective: 160 (20%). Streets, corridors, houses dead-centre.
- Rear: 25.
- OTS: 42.

Why it works [inferred]:
- A 9:16 frame is narrow, so a centred, frontal subject fills it best and survives the platform UI on both sides.
- Frontal faces show both painted eyes and the mouth decal. A three-quarter view of a cylinder or box head loses half the face.
- Symmetric one-point streets give instant depth in a toy-like world that has little texture.

Framing rules [observed from the sheets]:
- Subjects are centred horizontally (x ≈ 0.5 ± 0.05). Two-shots put the subjects at about x 0.3 and 0.7.
- In CUs the eyes sit at about 0.33-0.45 H. Headroom is tight; the top of the hair or hat is often cropped in CU and ECU.
- In full shots the feet sit at about 0.70-0.80 H, so the caption (y ≈ 0.78) lands on the legs or floor and never on the face.
- The band from 0.60 to 0.86 H is reserved for the caption. Nothing story-critical is put there. This was observed on every sheet.
- The top-left corner holds the creator's semi-transparent watermark. Keep our own frame clear there or put our mark there.

How to reproduce, as CameraDirector framing presets in vertical frame fractions:

| Preset | Subject height in frame | Eye line y | Feet y | Vertical fov |
|---|---|---|---|---|
| ECU | face fills 0.45-0.6 H | 0.42 | n/a | 18-22° |
| CU | head plus shoulders, head about 0.35 H | 0.38 | n/a | 22-30° |
| MED | waist up | 0.30 | n/a | 30-35° |
| FULL | whole body about 0.55-0.65 H | 0.20-0.25 | 0.75 | 35-40° |
| WIDE | body about 0.2-0.35 H | free | 0.70-0.80 | 45-50° |
| EST | building or street fills the frame, one-point | horizon 0.40-0.50 | n/a | 50-60° |

The fov column is [inferred]. It was judged from perspective convergence and background compression, not measured.

---

## 3. Lens and depth of field

Lens [inferred]:
- CUs show compressed backgrounds: blurred blobs at low magnification, no visible convergence, which reads as about 22-30° vertical fov.
- Wides and aerials show strong convergence (45-55°).
- Wide-angle close-ups (big nose, distorted head) never appear.
- Focal length changes with shot size, like a real long lens on CUs.

Depth of field:
- [observed] Shallow depth of field appears on CUs and inserts in the higher-end refs: 004, 005, 008, 012-017, 020-022.
- [observed] On those shots the background is a soft bokeh blur of roughly 1-2% of frame width. The subject plane is sharp.
- [observed] Wides are deep focus.
- [observed] The cheaper refs (001-003, 006, 009-011) are deep focus on every shot.
- [inferred] REF_022 45.3 s uses a focus or defocus ramp as part of a dissolve.

How to reproduce:
- fov by size: ECU 20°, CU 26°, MED 33°, FULL 38°, WIDE 48°, EST 55°.
- DOF on for CU, ECU and insert only. Set the focus at the eyes or the object.
- Our fstop equivalent should give a background circle of confusion of about 1.5% of W in CUs. Wides and fulls stay sharp.
- Inserts use tele plus shallow DOF (fov 18-24°), so the background melts and the noun is isolated.

---

## 4. Camera movement

Measurement:
- Per shot, ORB plus RANSAC similarity registration was run between the first and last usable 4 fps frame ("direct", 349 shots).
- Where direct failed, the frame-to-frame registrations were chained with outlier steps rejected ("chain", 293 shots).
- Shots under about 0.66 s have fewer than 2 usable frames and were not measured.
- Direct values are reliable. Chain values give the right direction but often over-read the magnitude on long or subject-heavy shots. These 29 shots are tagged "magnitude over-read" in the log.
- 8 shots were checked frame by frame and overridden in the log ("validated visually").

### 4a. How often the camera moves [observed]

| Movement | Shots | % of 802 |
|---|---|---|
| Static (measured, incl. 1 validated) | 311 | 38.8 |
| Too short to measure (under ~0.66 s; effectively static) | 108 | 13.5 |
| Unmeasured (full-frame change, darkness, VFX) | 48 | 6.0 |
| Push-in (≥3% scale) | 137 | 17.1 |
| Slow push-in (1.2-3%) | 46 | 5.7 |
| Pull-out (≥3%) plus crane-out | 30 | 3.7 |
| Slow pull-out | 16 | 2.0 |
| Pan or lateral track | 39 | 4.9 |
| Handheld or shake (jitter, no net move) | 35 | 4.4 |
| Tilt or crane | 15 | 1.9 |
| Slight drift (2-5%) | 12 | 1.5 |
| Snap zoom or whip | 2 | 0.2 |
| End-of-file artifact | 3 | 0.4 |

Of the 643 measurable shots:
- 48% are locked off and 52% move.
- The push-in family is 183 shots, or 28% of measured shots. It outnumbers pull-outs about 4:1, and pans and tilts together about 3.4:1.
- Roll or dutch moves were never detected.

Share of shots that move, by size [observed]:

| Size | Moving |
|---|---|
| ECU | 94% |
| OTS | 61% |
| Two-shot | 51% |
| CU | 48% |
| Full | 47% |
| MCU | 44% |
| Wide | 43% |
| Establishing | 42% |
| Insert | 40% |
| POV | 36% |
| Medium | 33% |
| Group | 27% |

Per video, the most push-heavy are REF_004 (14 of 32 shots push), REF_009 (13/30), REF_022 (15/65) and REF_021 (10/21). The most locked-off are REF_011 (33 static of 72), REF_017 and REF_015. REF_020 and REF_021 move on most shots. [observed]

### 4b. Move magnitudes (direct registrations only, reliable) [observed]

| Move | n | Median total | P10-P90 | Median shot length | Rate |
|---|---|---|---|---|---|
| Push-in | 48 | +7.0% scale | +3.8% to +16% | 2.1 s | about 3.5%/s |
| Slow push-in | 20 | +1.7% | +1.2% to +2.4% | 1.3 s | about 1.5%/s |
| Pull-out | 7 | -10% | -7% to -29% | 2.0 s | about -4%/s |
| Slow pull-out | 10 | -1.9% | -1.4% to -2.4% | 1.5 s | about -1.4%/s |
| Lateral pan or track | 9 | 9-28% of frame width | - | 0.8-2.1 s | 0.1-0.16 W/s |
| Handheld | 18 | net about 0; per-step jitter over 0.6% of frame | - | 1.7 s | - |

Notes:
- Push-ins are centred: median lateral drift during a push is 0.1-0.2% of the frame. The camera moves straight down the lens axis toward the subject; it does not drift sideways. [observed]
- Large outliers are scripted set-pieces:
  - REF_004 #1: a 4-5x continuous approach, fast start then ease-out.
  - REF_007 #61: a crane-out from CU to aerial over about 1.5 s.
  - REF_018 #4: a tilt up from giant legs to the face (ty about 36% of frame over 2.2 s).
  - REF_020 #4: a truck right of about 28% W across a stage over 2.7 s.
- Handheld or shake is concentrated in REF_007 (8), REF_012 (5) and REF_013 (5). It is used on chases, panic and scares, never on calm dialogue. [observed on sheets, inferred as intent]

### 4c. Motivated moves (what triggers a move) [inferred from sheet notes plus the log]

- Push-in means attention or emphasis: on a realisation, a threat, the start of a rule, or a punchline set-up. It is the default "alive" camera for faces, which is why 94% of ECUs move.
- Pull-out or crane-out means reveal or ending: showing what the character is in (a crowd, an empty stage, the town) or leaving the story.
- Tilt means vertical reveal: from feet to giant, or from a door to a sign.
- Lateral track or pan means following a walker, or presenting a row (houses, price tags, a stage).
- Handheld means panic, a chase or a jump-scare.
- Static means dialogue, gags and inserts that must read instantly. Comedy relies on a locked frame so the face swap or action is the only change.

### 4d. How to reproduce in CameraDirector

- Default per shot:
  - 45-50% static.
  - 28% push-in: scale 1.05-1.16 (median 1.07) over the full shot, easeInOutSine. Implement as a dolly toward the lookAt target. Distance d → d / scale, so for a 7% push move from d to 0.935 d. Or narrow the fov by the same factor.
  - 6% slow push (1.015-1.025).
  - 6% pull-out (0.85-0.93).
  - 5% lateral track (0.1-0.16 frame widths per second, matched to walker speed).
  - 4% handheld (amplitude about 0.6% of frame per step, 4-8 Hz noise, no net drift).
  - 2% tilt.
- Bias by size: ECU→push 90%; CU/OTS/two-shot→push 50%; medium/group→static 70%; inserts→static 60%, else a slow push.
- Moves span the whole shot. Never start static and then move (no move-after-hold seen). Ease-in-out for pushes; cubic-out for long approach dollies and crane-outs.
- A dolly is preferred to a fov zoom for pushes over 10% (parallax is visible in REF_004 #1). For pushes under 5%, the two are indistinguishable at this size, so a fov change is fine.
- Snap zoom: 15-40% in 0.1-0.25 s with expo-out. Rare (0.2%), so keep it for one comic beat per video at most.

---

## 5. Opening patterns

First shot of each video [observed]:
- Establishing: 9/20 (002, 004, 005, 006, 007, 009, 010, 017, 020).
- Wide: 2 (008, 018).
- ECU face: 4 (012, 013, 015, 016). All are series episodes that open on a recap.
- CU: 1 (001).
- Group: 1 (011).
- Full: 2 (003, 021).
- Insert: 1 (022).

Every captioned video starts narration at 0.00 s with a world-rule line ("In this town/world..."). The first shot illustrates the place, not yet the protagonist.

Typical first 3-6 shots: a "rule montage" of 0.9-2 s shots showing the rule in action on several anonymous residents. Then the protagonist is introduced with a longer full or CU shot by about 5-12 s. [observed]

The opener often moves [observed, frame-checked]:
- REF_004 #1 is one continuous dolly from a wide of the house to the figure on the porch. Scale grows about 4-5x over 3.9 s, fast at the start and easing out.
- REF_006 #1 is a slow push of about 12-15% over 3.1 s.
- REF_020 #1 is a push of 1.5% in 0.7 s.

Why it works [inferred]:
- The first frame must state "where" and "what is weird here" in under 1 s.
- An establishing shot with a slow push reads as "story starts", the way a film opens, and the motion holds the eye during the first caption.

How to reproduce:
- Shot 1 is an establishing or wide shot, eye-level or slightly low, symmetric.
- Use a push-in over the shot length (3-4 s): either a gentle 1.1-1.15x ease-in-out, or a long dolly of 3-5x from the location to the first character with an ease-out (cubic-out).
- Follow with 3-5 montage shots (wide, full, insert), then the protagonist full or CU.

---

## 6. Ending patterns

Last-shot sizes [observed]:
- CU or ECU: 5.
- Full: 5.
- Medium: 3.
- Wide or establishing: 3.
- POV: 1.
- OTS: 1.
- Group: 1.

Ending devices [observed]:
- Crane-out or pull-up reveal: REF_007's last shot goes from CU to aerial over about 1.5 s, then holds 3.3 s without a caption.
- Bookend: the final framing repeats shot 1 with a changed state (REF_021 #1 vs #21; REF_006 store to home).
- Twist stinger: the last shot is a short reveal CU or insert of 0.8-1 s (004, 009, 010, 013).
- Black end card of about 1 s: 008, 018, 020.
- Empty-street hold after a black beat: REF_022 #63 to #64.
- CTA line in the caption track ("follow for part 2"): REF_009.

How to reproduce:
- Warm or emotional endings: hold ≥2x the median shot length with a crane-up or pull-out of 1.3-2x over 1.5-3 s, or a bookend of the opening camera with the scene state changed.
- Twist endings: cut to a tight reveal CU for 0.8-1.0 s, then hard cut out or to 1 s of black.

---

## 7. Shot relations (how consecutive shots connect)

Size transitions across 798 pairs [observed]:
- Same size as the previous shot: 25.8%.
- WIDE→WIDE: 8%.
- CU→WIDE: 4.2%.
- WIDE→CU: 3.3%.
- Jumps straight between CU and wide are as common as gentle steps. The editors do not follow a strict wide→medium→close ladder.

Recurring relations [observed]:
1. Line then reaction. After a character's action or line, cut to a listener or reaction CU for 0.5-1.5 s, often with a face swap (see ANIMATION_FINDINGS).
2. Noun then insert. The narrator names an object, and the next shot is an insert of it (padlock, chest, phone, sign). Inserts are 11.5% of all shots.
3. Axial punch-in. Same camera axis, 1.2-1.4x tighter, on an emphasis word: REF_004 #10→#11, REF_009 #12→#13, REF_013 #28→#29, REF_007 #32→#33.
4. A/B alternation. Two fixed set-ups cut back and forth with identical framing each time (REF_010 #10-13, REF_018 #13-18, REF_016 #37-41).
5. Same-framing state steps (time-lapse). The camera is locked and the scene state changes; 3-8 steps of 0.1-0.6 s. Seen in 9/20 refs (REF_022 #25-30 dawn/day/dusk/night; REF_022 #1→#2 lamp off/on).
6. OTS then reverse. Dialogue mostly uses OTS from the listener plus frontal CU of the speaker; reverse angles respect the 180° line in the cases checked (REF_021 #13→#14, REF_022 #6→#7). [observed on a sample, not exhaustively]
7. Split screens for simultaneity: 2-up (REF_012 #2), 4-up (REF_022 #59, #62).
8. POV with a mask: binocular POV with a black double-circle vignette (REF_013 #8); keyhole and phone-screen POVs.

How to reproduce:
- Shot-planner relation rules: after a line, 40-60% chance of a reaction CU.
- On a named noun, insert at fov 20° with DOF.
- On an emphasis word, axial punch-in of 1.3x scale (a new shot with the same camera axis and fov / 1.3).
- Repeated beats reuse the exact camera of the previous instance.

---

## 8. Engine gaps (camera)

1. fov per shot-size preset. Currently fov is free per shot; add size→fov defaults (§3).
2. A framing solver that places the eye line and feet line at the target y fractions and keeps faces out of the caption band (0.60-0.86 H).
3. OTS and POV presets that auto-place the camera behind a listener's shoulder, including over-the-shoulder blur on the foreground shoulder.
4. Axial punch-in helper: same axis, scale 1.2-1.4x, as a new shot.
5. Locked-camera state-step (time-lapse) helper: one camera re-rendered across N scene states and lighting presets.
6. Split-screen compositor: 2-up and 4-up, gutter about 6 px.
7. POV masks: binocular, keyhole and phone-screen vignettes.
8. Motion blur for whip pans and fast tracking (REF_022 #3, REF_021 pans). There is currently no per-object or camera motion blur.
9. A snap-zoom move type: fov or dolly change of 15-40% in 0.1-0.25 s with an expo-out curve.
10. Crane path primitive: CU to aerial with combined pull-back plus rise plus downward tilt, which today needs separate from/to values plus lookAt tuning.
11. Focus pull and rack focus over time (fstop and focus distance animated), plus a defocus dissolve.
12. Opening presets: a "gentle establishing push" (1.1-1.15x, ease-in-out) and a "long approach dolly" (3-5x, location to character, cubic-out), both over 3-4 s.
13. A push-in default on ECU and CU shots, since 94% of ECUs and about half of CUs move (§4). Today a shot is static unless a move is authored.
