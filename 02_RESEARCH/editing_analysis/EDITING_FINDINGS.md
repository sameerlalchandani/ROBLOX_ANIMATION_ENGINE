# Editing Findings: Roblox-style story reels (20 references)

Scope: shot length, pacing curve, transitions, cut and narration sync, holds and silence, frame rate.
Evidence: `video_metadata/REF_XXX.json` (shot starts and lengths, 802 detected shots), `REF_XXX_motion.npy` (frame difference and histogram distance at every frame), word-timed transcripts (19 of 20; REF_022 has none), the 20 shots sheets, the 20 timeline sheets, and full-rate frame strips decoded around about 15 transitions.
Confidence tags: **observed** (measured or seen), **inferred**, **uncertain**.

## 0. Cut-detector reliability (read first)

- **Over-splitting (observed).** Lighting flicker, lightning, siren light, battery colour flicker and fog brightness pulses create false cuts: REF_002 #20-23, REF_003 #2/#10/#16, REF_007 #43-53 (one tracking shot split into 11), REF_016 #46/#48, REF_017 #14/#30. I flagged 34 shots as detector splits in `shot_log.csv`. Merging them gives **768 shots** instead of 798 real ones (802 minus 4 end-of-file artifacts of 1 to 2 frames).
- **Under-splitting (observed).** Soft transitions, quick dissolves and cuts inside fast camera moves are sometimes missed (for example a missed cut inside REF_016 shot 35). The clearest case is **REF_021**: its timeline sheet shows roughly 35 to 40 distinct setups but the detector found only 21 (mean 5.6 s), because REF_021 moves between setups with pans, tilts and quick dissolves. REF_012 shot 9 also contains an internal setup change. REF_021's statistics are therefore an upper bound on shot length. (observed on the timeline sheet)
- **Net effect.** The numbers below are good to about ±5% overall. Per-video numbers for REF_007 (over-split) and REF_021 (under-split) are the least reliable.

## 1. Shot-length statistics

**All videos (observed; 798 detected shots excluding 1 to 2 frame end artifacts):**

| Metric | Raw detector | After merging flagged splits (768) |
|---|---|---|
| Median | **1.59 s** | **1.65 s** |
| P25 / P75 | 0.83 / 2.27 s | 0.90 / 2.33 s |
| P10 / P90 | 0.42 / 3.33 s | n/a |
| Mean | 1.82 s | 1.89 s |
| Min / Max | 0.08 / 12.6 s | n/a |
| Share under 0.5 s | 12.7% | 9.6% |
| Distribution | under 1 s 30%; 1-2 s 35%; 2-3 s 23%; 3-5 s 9%; 5 s and over 4% | n/a |

**Per video (observed; raw detector; "merged" applies split correction):**

| Ref | fps | Dur (s) | Shots | Median | P25 | P75 | Min | Max | Mean | Merged median | Shots/10 s by fifths of the video (1st→5th) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| REF_001 | 30 | 43.2 | 23 | 1.67 | 0.87 | 2.33 | 0.20 | 5.90 | 1.88 | 1.83 | 3.5 / 2.3 / 6.9 / 9.3 / 3.5 |
| REF_002 | 30 | 42.3 | 28 | 1.67 | 1.12 | 2.14 | 0.17 | 2.63 | 1.51 | 1.77 | 4.7 / 4.7 / 4.7 / 13.0 / 4.7 |
| REF_003 | 30 | 72.0 | 44 | 1.73 | 1.13 | 2.11 | 0.17 | 3.70 | 1.64 | 1.83 | 6.2 / 7.6 / 6.2 / 4.9 / 5.6 |
| REF_004 | 60 | 96.2 | 32 | 2.84 | 2.20 | 4.53 | 0.08 | 5.07 | 3.01 | 2.85 | 3.6 / 3.6 / 2.6 / 2.6 / 3.6 |
| REF_005 | 30 | 72.7 | 25 | 2.60 | 2.23 | 2.83 | 1.57 | 6.27 | 2.91 | 2.60 | 2.7 / 4.1 / 3.4 / 3.4 / 2.7 |
| REF_006 | 30 | 50.9 | 34 | 1.58 | 0.77 | 1.88 | 0.17 | 3.47 | 1.50 | 1.58 | 9.8 / 4.9 / 4.9 / 7.9 / 4.9 |
| REF_007 | 60 | 88.3 | 61 | 1.52 | 0.73 | 1.75 | 0.08 | 5.30 | 1.45 | 1.65 | 6.2 / 6.2 / 7.9 / 9.6 / 4.0 |
| REF_008 | 60 | 62.5 | 31 | 1.93 | 1.21 | 2.33 | 0.70 | 5.47 | 2.02 | 1.93 | 7.2 / 4.0 / 4.0 / 3.2 / 6.4 |
| REF_009 | 30 | 75.6 | 30 | 2.03 | 1.57 | 3.03 | 0.27 | 6.97 | 2.52 | 2.03 | 2.0 / 2.6 / 4.6 / 4.6 / 5.3 |
| REF_010 | 30 | 86.2 | 44 | 1.75 | 0.47 | 2.72 | 0.27 | 8.40 | 1.96 | 1.75 | 2.9 / 4.6 / 4.6 / 3.5 / 9.9 |
| REF_011 | 60 | 91.2 | 72 | 1.17 | 0.77 | 1.75 | 0.08 | 3.42 | 1.27 | 1.17 | 5.5 / 10.4 / 7.7 / 8.2 / 7.1 |
| REF_012 | 60 | 83.7 | 37 | 2.17 | 1.45 | 2.95 | 0.08 | 6.10 | 2.26 | 2.17 | 4.2 / 4.2 / 4.2 / 3.0 / 6.0 |
| REF_013 | 60 | 78.1 | 40 | 1.87 | 1.09 | 2.46 | 0.67 | 4.73 | 1.95 | 1.87 | 4.5 / 4.5 / 4.5 / 6.4 / 5.1 |
| REF_015 | 30 | 80.2 | 54 | 1.32 | 0.77 | 1.92 | 0.30 | 5.13 | 1.48 | 1.32 | 4.4 / 6.9 / 6.9 / 8.1 / 6.9 |
| REF_016 | 30 | 75.7 | 58 | 1.28 | 0.81 | 1.67 | 0.20 | 2.80 | 1.31 | 1.33 | 7.3 / 6.6 / 9.2 / 9.2 / 5.3 |
| REF_017 | 30 | 60.1 | 50 | 0.95 | 0.52 | 1.78 | 0.17 | 3.33 | 1.20 | 1.03 | 4.2 / 11.6 / 11.6 / 5.8 / 7.5 |
| REF_018 | 27.96 | 33.3 | 28 | 1.20 | 0.53 | 1.57 | 0.22 | 2.61 | 1.19 | 1.20 | 6.0 / 9.0 / 13.5 / 4.5 / 7.5 |
| REF_020 | 25 | 49.2 | 22 | 2.10 | 0.97 | 3.33 | 0.12 | 6.16 | 2.24 | 2.10 | 5.1 / 4.1 / 3.0 / 4.1 / 5.1 |
| REF_021 | 30 | 118.4 | 21 | 4.20* | 2.67 | 10.0 | 1.67 | 12.63 | 5.64 | 4.20* | 2.1 / 1.3 / 0.8 / 1.7 / 2.5 |
| REF_022 | 60 | 88.8 | 64 | 1.11 | 0.66 | 1.90 | 0.15 | 4.38 | 1.39 | 1.11 | 6.2 / 6.2 / 7.3 / 5.6 / 10.7 |

\* REF_021 is under-detected (§0). Its true median is probably about 2.5 to 3 s. (inferred from the timeline sheet)

**Three pacing families (observed):**
- **Fast comedic / rule-montage** (REF_006, 011, 015-018, 022): median 1.0 to 1.3 s, 30 to 50% of shots under 1 s.
- **Standard story** (REF_001-003, 007, 008, 010, 013, 020): median 1.5 to 2.1 s.
- **Cinematic / emotional / horror** (REF_004, 005, 009, 012, 021): median 2.0 to 4.2 s, with long holds of 5 to 8 s on establishing shots and emotional beats.

**Reproduce.** Use a per-video `pace` preset: `fast` (target median 1.15 s, clamp 0.4 to 3.0 s), `standard` (1.65 s, 0.6 to 4 s), `cinematic` (2.6 s, 1.2 to 7 s). Draw shot lengths from a log-normal around the target (σ ≈ 0.5 in log space). This matches the P25/P75 spread, which is about 0.55x to 1.4x of the median. (inferred)

## 2. Pacing curve across a video

**Visible.** Averaged over the 20 videos, cuts per 10 s by fifths of runtime are **4.9 → 5.5 → 5.9 → 5.9 → 5.7** (observed). The pattern is:
- **The opening fifth is the slowest on average**, but opening rule montages are fast inside it (REF_006 9.8, REF_008 7.2, REF_016 7.3). The hook is a fast "rule demo" montage of 3 to 6 shots of 0.9 to 2 s each, after which the protagonist's introduction slows down. (observed)
- **The cut rate peaks in the second half in 12 of 20 videos.** In 7 the densest fifth is the 3rd or 4th (REF_001 9.3, REF_002 13.0, REF_007 9.6, REF_013 6.4, REF_015 8.1, REF_018 13.5, plus REF_016 and REF_017 tied); in 5 it is the last fifth. The peak comes from flash shots under 0.4 s, glitch inserts and same-framing time-lapse bursts. The remaining 8 peak in the opening rule montage (REF_006, 008) or are flat (REF_004, 005, 020). (observed)
- **Horror and part-2 stories peak at the very end**: REF_010 9.9 (blink-cut sequence), REF_022 10.7 (split-screen sync plus black beat), REF_009 5.3. (observed)
- **The ending holds, but not always.** The last real shot (ignoring black end cards) is longer than the video's median in 11 of 20 videos, with the strongest holds in REF_005 (6.3 s), REF_015 (5.1 s), REF_020 (3.5 s), REF_001 (3.5 s) and REF_007 (3.3 s). Twist or cliffhanger endings end short instead (REF_009/010 0.8 to 0.9 s on the scare, REF_011 0.95 s), sometimes followed by a 1 to 1.3 s black card (REF_008, 018). (observed)

**Why it works.** A fast hook buys the first 3 s, a mid-video climax burst renews attention around 55 to 75%, and a long final hold lets the punchline or twist land and loops cleanly into a replay. (inferred)

**Reproduce.** Multiply shot length by an envelope over normalised time u: `0–0.15: ×0.75` (rule montage), `0.15–0.5: ×1.1`, `0.5–0.8: ×0.8`, climax beat: ×0.25 to 0.4 bursts, `last shot: ×2.0 (min 1.5 s) for emotional endings, ×0.5 plus optional black card for twist endings`. (inferred)

## 3. Transitions

**Classification of the 782 internal cuts by motion signature (observed):** a cut whose neighbouring frames (±2) are all below histogram distance 0.2 counts as a clean single-frame cut. **650 of 782 (83%) are clean hard cuts.** The other 132 are flicker or flash events, VFX, or soft transitions. Visual checks of full-rate strips:

| Transition | Where seen | Mechanics (observed) | Frequency |
|---|---|---|---|
| **Hard cut** | everywhere | single-frame change; no colour dip | ~83%+ of cuts |
| **White flash** | REF_017 51.23 s (climax) | goes to near-white in 1 frame, holds white ~7 frames (0.23 s at 30 fps), returns blown-out and blooms down over ~0.3 s | about 1 per video in climax videos (REF_017, REF_006 #26 portal flash, REF_011 #38 lightning) |
| **Black beat / black frame** | REF_022 #63 (0.15 s before the payoff), REF_010 #37-43 (blink cuts), REF_008 #32, REF_018 #28, REF_020 #22 (end cards) | a full black frame used as a beat: either a "blink" (0.25 to 0.45 s black alternating with a POV shot) or an end card | 5 videos |
| **Quick cross-dissolve** | REF_022 12.70→12.77 s (street → door, ~4 frames at 60 fps), REF_022 45.27→45.47 s (defocus dissolve into flashback, ~0.2 s) | short dissolve, sometimes with blur; used for time or place jumps | 2 to 3 per video in REF_022; rare elsewhere |
| **Thought-bubble / imagination wipe** | REF_012 75.2 s (#31-33) | cloud-shaped vignette mask expands over ~0.1 s from the character into a full-frame "imagination" shot with a white cloud border, then dissolves back | 1 use |
| **Glitch cut** | REF_001 28.2-28.9 s (chest screen green → red with scanline noise) | hard cuts between near-identical inserts whose screen texture glitches; 0.2 s shots | climax beat in REF_001/002 |
| **Time-lapse step cuts (same framing)** | REF_003 #9-16, REF_004 #3-5, REF_006 #4-10, REF_010 #30-35, REF_011 #15-20, #32-35, REF_016 #23-25, REF_022 #25-30, REF_020 #19-21 | identical camera; only time of day, weather or a prop changes; steps of 0.08 to 0.6 s | 9 of 20 videos |
| **Split screen** | REF_012 #2 (2-up vertical comparison), REF_022 #59/#62 (4-up grid, sync action) | hard cut into a layout; panels separated by a thin dark gutter | 2 videos |
| **Foreground wipe** | REF_016 #35 (giant shoe passes the lens) | an object fills the frame and the cut hides under it | rare |
| **Whip / blur move** | REF_022 #3 (motion-blurred street), REF_021 (pans between houses carrying price tags) | fast camera move with motion blur bridging two setups | 2 videos |

No fades from or to black at the start or end (narration starts at 0.00 s in all 19 transcribed videos), no slide or zoom transitions, and no star wipes. (observed)

**Reproduce.** Default to hard cuts (≥83%). Implement as compositor ops: `flashWhite(in 1f, hold 0.2 s, bloom-out 0.3 s)`, `blackBeat(0.15–0.45 s)`, `dissolve(0.07–0.2 s, optional blur ramp)`, `bubbleWipe(mask radius tween 0.1 s)`, `splitScreen(2 or 4, gutter 6 px)`, plus a "same-framing state-step" helper that re-renders one camera with a changed scene state. (inferred)

## 4. Cuts versus narration

**Narration is continuous (observed).** Speech starts at **0.00 s** in 19/19 transcribed videos (no intro silence). Speech rate is **3.0 to 4.0 words/s (median 3.24)**. Pauses of 0.6 s or more are rare: 0 to 4 per video, mostly 0.6 to 0.9 s. The longest are 1.5 to 2.6 s in REF_013 and REF_016, at punchlines. Trailing tail after the last word: 0.05 to 0.6 s in most videos; 1.2 to 4.0 s in REF_007, 016, 018, 020, 021, which end on a held image or music.

**Cuts are not locked to word onsets (observed).** 56% of cuts fall within 0.1 s of a word start versus 58% for random times. At 3.2 words/s, almost every instant is near a word. The median signed offset to the nearest word start is +0.007 s (IQR −0.07 to +0.09 s). Only **36% of cuts land in a pause** of 0.15 s or more. Most cuts fall mid-phrase.

**Words per shot (observed):** median 3 to 9 words per shot depending on pace (fast videos 3 to 4; cinematic 7 to 9; REF_021 17).

**Reading (inferred).** Cuts follow **meaning, not prosody**. A new shot starts when the narration names a new subject or object ("a big stone" → insert of the stone; "the mailman" → mailman; "CHEST" → chest insert). The picture is effectively a literal illustration of the noun phrase being spoken, and the cut lands within roughly one word of that noun.

**Reproduce.** In the shot planner, segment narration by **semantic anchors** (nouns, named characters, actions, numbers) rather than sentence boundaries. Place the cut 0 to 0.15 s **before** the anchor word's onset. Enforce min and max shot length from the pace preset, so merge adjacent anchors if the shot would be shorter than the minimum. (inferred)

### 4b. Cuts versus caption phrases

Captions were detected on every 4 fps frame (see TYPOGRAPHY_FINDINGS.md for the method).

- **Phrases per shot (observed).**
  - Phrase styles (001-017): median about 2.2 caption phrases per shot, which is about **0.45 cuts per phrase**.
  - Per video: 001 2.8, 002 2.0, 003 1.9, 004 3.7, 005 4.0, 006 1.9, 007 1.8, 008 3.3, 009 3.1, 010 2.4, 011 1.6, 012 2.8, 013 2.3, 015 2.2, 016 1.9, 017 1.5.
  - One-word style: 5.6 (018), 9.6 (020) and 7.2 (022) captions per shot.
- **Alignment is weak (observed).**
  - 20-39% of cuts coincide, within 2 frames, with a caption change. The random baseline at these caption rates is 16-25%.
  - Seen from the caption side, only 6-20% of caption changes fall on a cut.
  - Captions roll straight through cuts. The caption track follows the voice and the picture track follows meaning (§4).
- **Reproduce (inferred).**
  - Build the caption track from word timings only, and never snap phrases to cuts.
  - Do not snap cuts to phrase boundaries either. Use the semantic-anchor rule in §4. The small excess over random comes from anchors that happen to start a phrase.

## 5. Holds and silence

- **Long holds** (5 s or more) occur on: cold-open establishing or slow-push shots (REF_001 #4 5.9 s, REF_009 #7 7.0 s, REF_004), emotional beats (REF_005 #24/#25 6.3 s), dread in horror (REF_010 8.4 s), and final shots. (observed)
- **Comedic hold.** After a gag, the frame holds on a blank or awkward reaction CU for 1.5 to 2.5 s while narration continues (REF_013 #30-31, REF_018 #23-24). (observed)
- **True silence is almost absent**: the narration runs throughout. "Silence" is created visually with **empty frames**: a fog-white "NOTHING" frame (REF_007 #31), an empty stage (REF_020 #5), black blink frames (REF_010). (observed)
- **End hold without caption.** REF_007's last shot has no caption and holds a smile for 3.3 s with a crane-out. REF_020 and REF_022 end on a held wide. (observed)

**Reproduce.** Do not insert audio silence. Express "pause" with a held shot of ≥2x the median length plus a slow push or crane, and let narration continue. (inferred)

## 6. Repetition as an editing device

- **Time-lapse repetition** (same frame, state changes; see §3): 9 of 20 videos, usually 3 to 8 steps of 0.1 to 0.6 s, landing on the phrase "every single day", "a year later" or "the next morning". (observed)
- **A/B alternation**: cutting back and forth between two fixed set-ups with the same framing (REF_010 #10-13 fake-dad CU ↔ protagonist CU; REF_018 #13-18 drop → reaction ×3; REF_016 #37-41 window → house → protagonist ×2). Each repetition is the same length or shorter. (observed)
- **Recap openings**: part-2/3/4 episodes open with a fast recap of the previous episode's key shots, re-cut at shorter lengths: REF_016 shots 1-22 average about 1.0 s versus 1.6 s in the original episode; REF_010 reuses the REF_009 opening verbatim. (observed)
- **Bookends**: the final shot repeats the opening framing with a changed state (REF_021 #1 vs #21; REF_006 store → home). (observed)

## 7. Frame rate and technical

- Container rates: **30 fps ×11, 60 fps ×7, 25 fps ×1, 27.96 fps ×1** (observed).
- Three 60 fps files (REF_004, 012, 013) carry 30 fps content with every frame doubled. REF_007, 008 and 022 look like genuine 60 fps renders (see ANIMATION_FINDINGS.md §8). (inferred)
- Loudness: integrated about −14 LUFS (REF_001: −14.2 LUFS, LRA 2.7 LU, TP −0.9 dBFS). Typical of platform-normalised reels. (observed, REF_001 only checked; metadata available for all)

**Reproduce.** Render at 30 fps, encode H.264 1080x1920, cut on exact frame boundaries; −14 LUFS master.

## 8. Edit grammar summary (engine rules)

1. Hook: a 3 to 6 shot "rule montage" in the first 6 to 10 s, each shot 0.9 to 2 s, all illustrating the world rule.
2. Protagonist introduced by about 5 to 12 s with a CU or full shot, longer than the montage shots.
3. Cut on semantic anchors, 0 to 0.15 s before the anchor word.
4. Shot length from the pace preset with the envelope from §2.
5. Climax: a burst of 3 to 8 shots under 0.5 s (glitch inserts, flash, time-lapse steps), optionally a white flash.
6. Ending: for emotional or warm endings, hold ≥2x median (3.3 to 6.3 s in the references), optional bookend framing or crane-out. For twist or scare endings, cut out early on the reveal (0.8 to 1 s) and optionally add a 1 s black card. No fade out.
7. Hard cuts by default. Dissolves only for time or place jumps and flashbacks (≤0.2 s).
