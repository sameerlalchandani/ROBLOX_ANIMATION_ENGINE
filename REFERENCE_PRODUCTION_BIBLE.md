# Reference Production Bible

What the reference channel does, measured from 20 of its 22 reels, translated into rules this engine follows. Every number here comes from `02_RESEARCH/*_FINDINGS.md`, which hold the evidence, the per-video tables and the confidence tags. This file is the rulebook; the findings files are the proof. Never copy the channel's characters, stories, lines, names or art: these rules describe craft, not content.

## 1. Format
- 9:16, 1080×1920, 30 fps, H.264. Master at −14 LUFS (all references measure −14.1 to −14.5).
- Runtime median 75.6 s (IQR 60–86 s). Shorter is fine when the story is done; never pad.
- No intro, no logo, no fade-in. The voice starts on frame 1. No fade-out either.

## 2. Story
- One premise per video, built on a strange rule or a single comic flaw ("in this town…", "my dad can't…").
- Hook: the first sentence is about 10 words, ends by about 3.1 s, and states the rule. The consequence lands by 5.5 s, and the first-person "I" arrives by about 10 s.
- About 8 beats of about 9 s each. The mid turn sits at about 57% of runtime.
- The twist lands late: median 90% of runtime for comedy and horror, about 62% for heartfelt stories (which then need room to resolve).
- Told mostly as first-person past-tense narration. Direct speech is a median 3% of words; quoted lines are short and punchy.
- Sentences are short: median 6 words. Speaking rate is 3.79 words/s while talking (3.23 gross). Word budget = runtime × 3.25.
- One deliberate pause, 0.6–2.6 s, right before the reveal or punchline. Otherwise the narration is continuous.
- Endings: warm stories hold the last image; twist and scare stories cut out early on the reveal.
- Originality gate: `roblox_story_writer/scripts/originality_check.py` must pass against every reference transcript.

## 3. Characters
- Blocky R6-like rig. Head : torso : legs ≈ 1 : 1.9 : 1.95. No neck. Box limbs and box hands; no fingers except in close-up inserts.
- Flat decal face: black oval eyes with a single white highlight, about 0.12 head-width wide and 0.26 apart; thin brows; a line mouth; no nose, no ears.
- Skin in the warm range #F0BE7A to #CB9B6C. Hair as sculpted locks, not a smooth cap.
- Two face registers exist: classic flat faces and richer faces with brows and lids. The engine uses classic by default, with brows carrying the acting.
- Silhouettes read at thumbnail size: one prop in hand explains a character instantly.

## 4. Acting and animation
- Pose-to-pose. Move into a key pose in 0.12–0.25 s with a back-out ease (about 8% overshoot), hold it 0.5–1.5 s, and layer breathing on top.
- Each shot carries one acting intent that matches the caption on screen (laugh, shock, plead, point, celebrate).
- Expressions swap instantly (engine default 0.05 s). No slow cross-fades. Accent decals sell the emotion: sweat, tears, blush, sparkle.
- On-screen speakers gesture big: arm beats every 0.3–0.5 s, 60–100° of shoulder pitch. Narration does not lip-sync anyone; only quoted lines move a mouth.
- Listeners hold a single reaction face. Reactions get their own cut-in close-up of 1.0–1.8 s after a line that changes someone's state; nodding is optional.
- Crowds react in loose unison: a shared clip with 0–0.3 s phase jitter.
- Anticipation only on physical gags (jump, kick, throw): a 0.1–0.15 s counter-move.
- Most of the "life" in a shot comes from the camera. Every non-insert shot needs at least one of: a camera push of 3–10%, a pose change, or a face swap.

## 5. Environment, lighting and colour
- Bright, saturated, toy-like worlds: suburb streets, living rooms, bedrooms, kitchens, schools, stages.
- Day scenes sit at mean luminance 0.50–0.60. Sky runs from #3F9DED to #86C7EA; shadows are tinted blue, never grey-black.
- Warm interiors, cool nights, and a moody palette only for horror. See `LIGHTING_COLOR_FINDINGS.md` and `measured_palette.json`.
- One-point-perspective streets for walks; set dressing that tells the story (signs, labels, props).

## 6. Camera
- Shot sizes: wide/establishing 25%, full 16%, CU/ECU 16%, two-shot/group 14%, insert 11.5%, medium 11%, OTS/POV 7%.
- 75% of shots are at eye level and 56% are frontal; 20% are symmetric one-point compositions. Subjects are centred.
- Eyes sit at 0.33–0.45 of frame height. Nothing important goes in the caption band (0.60–0.86 H).
- Field of view tightens with shot size: about 20° ECU, 26° CU, 33° medium, 38° full, 48° wide, 55° establishing. Shallow depth of field only on CUs and inserts.
- Of measurable shots, 48% are locked off and 52% move. Push-ins dominate (28%): median +7% scale over the shot (P10–P90 3.8–16%), centred. Pull-outs are a quarter as common; pans 5%, handheld 4%, tilts 2%, never roll.
- Movement depends on size: 94% of ECUs move, about half of CUs, OTS and two-shots, a third of mediums, a quarter of groups. Moves run the whole shot.
- Openers: establishing or wide in 11 of 20, then a 3–5 shot "world rule" montage; the protagonist by 5–12 s.
- Recurring patterns: reaction CU after a line, insert when the narrator names an object, a 1.2–1.4× punch-in on the same axis, A/B cutting between two fixed set-ups, locked-camera time-lapse steps, and bookend endings that repeat the first framing.
- Size gags are framed at adult scale (`abs`), and any shot containing a shrink locks its frame so the change reads.

## 7. Editing
- Shot median 1.59 s (1.65 s after merging false splits). P25/P75 0.83/2.27 s.
- Pace presets: `fast` (median 1.15 s, 0.4–3.0 s), `standard` (1.65 s, 0.6–4 s), `cinematic` (2.6 s, 1.2–7 s).
- Envelope over runtime: a fast hook montage (×0.75), a calmer setup (×1.1), a denser second half (×0.8) with a climax burst of shots under 0.5 s, then the ending.
- Cut on meaning, not on pauses: place the cut 0–0.15 s before the word that names the new subject.
- About 83% of cuts are hard cuts. Special transitions, sparingly: a white flash at the climax, a black beat before a payoff, a quick dissolve (≤0.2 s) for time jumps, same-framing time-lapse steps for "every day".
- Silence is shown, not heard: hold an empty or awkward frame while the narration continues.
- Warm endings hold the last shot at least 2× the median; twist endings cut out at 0.8–1 s, optionally onto a 1 s black card.

## 8. Captions and typography
- Default style A (the channel's main look): UPPERCASE bold grotesk, white, thin dark outline (about 3.5% of font size) with a soft shadow, block centred at 0.775 H, wrap at 0.8 W.
- 1–4 words per caption (median 3), on screen 0.63–0.82 s each, back to back with no gaps. Break at punctuation first, never orphan a word unless it is emphatic.
- Karaoke cursor: the word being spoken turns lemon yellow (#f3ff1a) at its onset and back to white after. No scale change, no entrance animation; captions swap hard.
- Alternatives: style B (lowercase ExtraBold italic, about 8% stroke, hard 4–5 px shadow) and style C (one word at a time, all white, elastic pop 0.4 → 1.3 → 0.88 → 1.05 → 1.0 over 0.22 s), available as `single_pop`.
- Captions run on their own track: only 20–39% of cuts coincide with a caption change.
- Overlays act too: health bars, counters and price tags change value or colour as a reaction.

## 9. Audio
- The narrator voice is bright and close (narrator f0 about 218 Hz), dry, mixed on top.
- The music bed is continuous, about 8 dB under the voice, with no audible ducking.
- At most 2.7 SFX per 10 s, placed on actions (pops, whooshes, impacts), not on every cut.
- A recurring vocal sting is part of the channel's identity (7 of 20 videos); we make our own, never theirs.
- Voices: ElevenLabs in production; SAPI placeholders only for animatics, labelled as such.

## 10. Quality gate
Score every final on the 100-point card in `03_SKILLS/visual_quality_auditor/SKILL.md`: character 12, animation 12, facial 8, environment 12, lighting 8, cinematography 12, story 12, audio 8, typography 6, editing 10. A video ships at ≥ 90 with no blocking failure (wrong loudness, an unplanned cut, the back of a head in a talk shot, a cropped head in a close-up, a caption mismatch, a broken lip-sync on a quoted line).
