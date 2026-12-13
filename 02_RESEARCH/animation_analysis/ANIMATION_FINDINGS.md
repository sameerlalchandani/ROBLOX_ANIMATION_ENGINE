# Animation Findings: Roblox-style story reels (20 references)

Scope: body animation, gesture, facial performance, listener behaviour, camera-versus-character motion, frame cadence.
Evidence: 4 fps samples (`extracted_frames/REF_XXX/s_*.jpg`) inspected as strips for roughly 30 shots across 12 videos (REF_001, 004, 005, 007, 008, 011, 012, 013, 016, 018, 020, 022), the 802-shot contact sheets, the motion arrays (`REF_XXX_motion.npy`) and frame-difference statistics decoded from the original videos.
Confidence tags: **observed** (seen directly in frames or measured), **inferred** (a reasoned reading of what is visible), **uncertain**.

Coverage: the frame-by-frame judgement covers about 4% of shots, chosen to span dialogue, reactions, walks, montages and VFX beats. The numeric motion statistics cover all 20 videos. 4 fps sampling cannot resolve anticipation or overshoot under 250 ms, so those points are marked inferred unless a full-rate strip was checked.

---

## 1. Overall animation feel

**Visible.** Bodies are mostly posed rather than continuously animated. Characters sit in a held pose (arms raised, hands on face, arms crossed, pointing) for 0.5 to 2 s, then snap to the next pose. Faces are painted 2D decals that swap instantly. Nothing deforms: blocky limbs rotate rigidly at the shoulder and hip, as in Roblox R6 rigs. (observed)

**How it works.** Each shot carries one readable acting idea that matches the caption phrase on screen: "LAUGHING" shows a laugh face, "WUSS WUSS" shows a panicked pose with hands at the mouth (REF_007 #37). The pose does the storytelling and motion between poses is secondary. (observed)

**Why it works.** At 1.2 to 2.3 s per shot and 3.2 words/s of narration, the viewer gets about one glance per shot. A strong silhouette plus a face read faster than nuanced motion, and the rigid Roblox look makes snappy pose-to-pose feel native instead of cheap. (inferred)

**Reproduce.** Treat each shot as 1 to 2 key poses with fast transitions:
- pose-to-pose transition time 0.12 to 0.25 s with ease-out (cubic or back-out with about 8% overshoot)
- hold each key pose 0.5 to 1.5 s with breathing and idle sway layered on top
- per shot, set one `actingIntent` such as laugh, shock, plead, point or celebrate that drives both the body clip and the face. (inferred)

## 2. Body animation inventory (what appears and how often)

From the 799 contact-sheet first frames plus the sampled strips (observed unless noted):

| Category | Typical examples | Notes |
|---|---|---|
| Idle / neutral standing | rule-demo montages (REF_002 #2-5, REF_008 #2-9, REF_018 #2-3) | Facing camera, arms slightly out, often holding a prop (phone, coffee, pizza). Idle is very subtle. Most "life" comes from the camera push and face swaps. |
| Talk gesture | REF_001 #6 (both arms pumping at the mic), REF_011 #52 (arm sweep / point) | Arms alternate up and down every 0.25 to 0.5 s while speaking (4 fps strip: arm positions change on nearly every sample). Large amplitude: the upper arm goes from 0 to 90 degrees or more. |
| Walk | REF_018 #5, REF_022 #10, REF_006 #33, REF_007 #18-22 | Plain Roblox walk with rigid leg swing and a small bob. Usually straight toward or away from a static or slowly tracking camera, on a one-point-perspective street. |
| Run | REF_001 #18, REF_003 #19, REF_016 #33 | Seen from behind or 3/4. Arms pump. Short shots (1 to 2 s). |
| Big emotion poses | shock (hands on cheeks, REF_006 #21), celebrate (arms up, REF_001 #10), plead (hands clasped, REF_007 #38, REF_022 #10), facepalm / cover face (REF_015 #46), head-scratch (REF_003 #17), hand-on-chin "thinking" (REF_013 #21, REF_022 #36), crying (REF_005 #20), pointing (REF_007 #11) | Poses are exaggerated and readable at thumbnail size. The hands are always away from the torso so the silhouette reads. |
| Sitting | bed, couch, gaming chair, bin lid, bench | Very common in emotional beats (REF_005, REF_009/010, REF_016 #31). The character barely moves and the face carries the beat. |
| Physical gags | trophy melts, grandpa hammering, giant squashes a man (REF_018 #19), officer kicks door (REF_016 #49-50) | Gag actions are short (0.5 to 1 s) and land on the caption keyword. |
| VFX-driven "action" | beams from the head (REF_017), dissolve into wireframe (REF_011 #40), glowing eyes (REF_004 #32, REF_017 #42) | The body is held still. The effect does the motion. |

**Reproduce.** The engine's roughly 35 action clips (wave, point, shrug, facepalm, shocked, celebrate...) cover most of this. Missing or worth adding: **plead / hands-clasped**, **hands-on-cheeks scream**, **hand-on-chin think**, **head-scratch**, **cover-face / hide**, **cry (shoulders shake)**, **sit-slump**, **chin-in-hands bored sit** (REF_016 #31), **kick**, **lift object overhead**, **peek from behind cover** (REF_004 #16), **squash-from-above gag**. (inferred from frequency on the sheets)

## 3. Talking characters: do they move while talking?

**Visible.**
- **On-screen speakers in dialogue moments move a lot.** REF_001 #6: arms alternate on every 4 fps sample, the head tilts, and the mouth decal alternates open and closed about every 0.25 s. REF_011 #52: an arm-sweep gesture held about 1 s, then returned. (observed)
- **Most shots are narrated (voice-over), not lip-synced.** The narrator is usually the protagonist speaking in past tense ("I ran to...", "my dad is..."). On-screen characters do not lip-sync the narration. They act out the described beat with a held expression. Only a minority of shots, mostly quoted dialogue such as "ARE YOU OKAY" (REF_008 #21) and "YOU CAN'T LOSE" (REF_011 #52), show mouth flaps. (observed for the sampled shots; inferred for the full set)
- **Mouth animation, where present, is a decal swap at about 4 to 8 Hz**, alternating 2 to 3 mouth shapes (closed, open, wide). There are no phoneme-accurate visemes. (observed at 4 fps; rate inferred)

**Why it works.** Voice-over narration means the picture never has to sync to speech, so shots can cut freely mid-sentence. When a character does "speak", big body gestures sell it better than lip accuracy at phone size. (inferred)

**Reproduce.**
- Default every shot to **narration mode**: no viseme track, expression held, optional "reaction acting".
- Turn on `lipFlap` only for quoted lines. Swap mouth shapes at 6 Hz, gated by audio amplitude (open when the narration RMS is above threshold). This beats precise visemes for this style.
- Talk gesture for on-screen speakers: alternate arm beats every 0.3 to 0.5 s with amplitude about 60 to 100 degrees of shoulder pitch, plus head tilts of plus or minus 8 degrees. The current "automatic talk gestures" should be roughly 2x larger and faster than a naturalistic default. (inferred)

## 4. Listener behaviour

**Visible.**
- Listeners hold a **single reaction face** for the whole shot: frown, blank stare, sweat drop or wide eyes (REF_008 #22-#26, REF_013 #30-31, REF_010 #11/#13). Almost no nodding was seen. (observed)
- Reactions are shown as **separate close-ups cut in after the line**, not as background behaviour in the two-shot (REF_008 #21 → #22 → #23 → #25: speaker OTS → listener CU → other CU). (observed)
- In crowd shots, background characters bob, laugh or point in loose unison (REF_007 #11, #13 laughing kids). Group reactions are a shared pose with small offsets. (observed)

**Why it works.** A cut-in reaction CU gives the joke or emotional beat its own 1 to 2 s instead of competing for attention in a wide frame. (inferred)

**Reproduce.** Listener nods are optional. Priority is a **reaction-shot generator**: after a line that changes someone's state, insert a 1.0 to 1.8 s CU of the listener with a held expression, plus an accent such as a sweat drop, blush or tear decal. Crowd reaction: shared clip, random phase offset 0 to 0.3 s and amplitude jitter of plus or minus 15%. (inferred)

## 5. Facial expression switching

**Visible.**
- Expressions are **instant swaps, with no blending**. REF_001 #5: yelling face to grin between consecutive 4 fps samples, held about 2 s. REF_007 #11: laugh to smirk-and-point within one sample. REF_018 #23→#24: frown to relieved in the same framing, separated by a cut. (observed)
- An expression typically holds **1 to 3 s**. A shot usually carries 1 face, sometimes 2 (a beat change mid-shot). (observed)
- Accent decals reinforce the face: **sweat drops** (REF_008 #4, REF_009 #24, REF_017 #26), **tears / tear streams** (REF_005 #20, REF_008 #25, REF_006 #29), **blush** (REF_013 #25), **steam from head** (REF_013 #22), **sparkle on head** (REF_017 #27), **red face** (rage, REF_016 #52). (observed)
- Two face-art registers coexist: classic flat Roblox faces (REF_001-003, 006, 007, 011, 018) and **richer 3D-ish faces with eyebrows, eyelids and big glossy eyes** (REF_004, 008-010, 012-017, 020-022). The richer ones show brow shapes such as worried, angry or raised, which carry most of the acting. (observed)

**Reproduce.**
- Expression change = **hard swap on a frame**, optionally with a 2-frame squash on the head (scale Y 0.95 to 1.0) to sell the switch. No crossfade. (inferred)
- Add an **accent-decal layer** (sweat, tears, blush, steam, sparkle, anger vein) driven by `actingIntent`.
- Make brow shape a separate decal channel from eyes and mouth so worried, angry and raised can combine with any mouth. (inferred)

## 6. Anticipation and overshoot

**Visible.** With 4 fps samples, most pose changes complete between two samples (under 250 ms). In full-rate strips, physical gags show quick accelerations, for example the officer kick in REF_016 #49-50 and the giant shoe stomp with snow burst in REF_016 #35. Explicit wind-up poses are rare and short. (observed / inferred)

**How it appears to work.** The style uses **snap with slight settle**: a fast move into the pose and a small overshoot that settles within about 0.1 s. The clearest case of overshoot in the material is the caption pop in the single-word caption style (see TYPOGRAPHY_FINDINGS.md), not body motion. (inferred)

**Reproduce.** Use back-out easing (`c1 = 1.2` to `1.7`) on gesture entries of 0.15 to 0.2 s. Anticipation only for gags such as a jump, kick or throw: a 0.1 to 0.15 s counter-move at 20 to 30% amplitude. Do not apply anticipation to talk gestures. (inferred)

## 7. Camera motion versus character motion

**Numbers (observed, from the motion arrays and the full-video camera registration).**
- Mean absolute frame difference (0 to 255, 90x160 grey) **inside shots: 1.5 to 6.6 per frame** (per-video means 38 to 99 thousandths of a Bhattacharyya histogram distance). **At cuts: median 44 to 77.** A cut is therefore 10 to 40 times the in-shot motion. In-shot motion is low.
- Median per-frame difference across all frames: 0.04 to 4.3, depending on video. The cinematic, slower videos (REF_004, 012, 013) are the lowest. REF_020 (25 fps, many dance and VFX shots) is the highest.
- Camera classification across 802 shots (see CAMERA_FINDINGS.md): of the 643 measurable shots, 52% have a camera move. The dominant move is a centred push-in: 28% of measured shots, with a median of +7% scale over 2.1 s. 94% of ECUs move, against 33% of mediums. Character motion carries the action in locked-off shots, and the camera adds "aliveness" on faces.

**Reading (inferred).** In a typical shot, **most of the pixel change comes from the camera (a slow push) and from VFX or lighting (flicker, glows)**, not from body motion. Characters move noticeably in perhaps 30 to 40% of shots (walks, gestures, gags). In the remainder they hold a pose while the camera drifts in. This is the main efficiency trick: a static pose plus a moving camera reads as "alive".

**Reproduce.** Every non-insert shot should carry at least one of: (a) camera push of 3 to 10% scale over the shot, (b) a pose change, (c) a face swap. Never a fully frozen frame unless it is an intentional comedic hold (see Editing). (inferred)

## 8. Frame cadence (visible frame-rate differences)

From duplicate-frame analysis of the decoded videos (frame-to-frame mean difference under 0.1 grey levels counted as a repeat; this also counts genuinely still holds, so treat these numbers as upper bounds on duplication):

| Container fps | Videos | Repeated-frame share | Reading |
|---|---|---|---|
| 60 | REF_004, 012, 013 | 51 to 57% (even and odd frames equally) | **30 fps content in a 60 fps container**: every frame doubled. (inferred) |
| 60 | REF_011 | 42% | Mostly 30 fps content with some real 60 fps segments. (uncertain) |
| 60 | REF_007, 008, 022 | 21 to 27% | Genuine 60 fps renders; repeats are still holds. (inferred) |
| 30 | REF_001-003, 005, 006, 009, 010, 015-017, 021 | 7 to 26% | Mostly native 30 fps. Higher values in REF_003 (dark, static) come from holds. |
| 27.96 | REF_018 | 13% | Odd rate: probably re-encoded from a 30 fps source. (uncertain) |
| 25 | REF_020 | 2% | Native 25 fps. |

**Why it matters.** Motion smoothness is not a style signature here. 30 fps is sufficient and common. **Render at 30 fps** (cheaper) and export at 30 or 60. Do not try to imitate 12 or 15 fps "on twos" animation; it is not present. (inferred)

## 9. Body-language and staging rules to encode

1. **Face the camera.** 449 of 799 first frames read as frontal (56%), 154 as 3/4 (19%). Characters address the lens even in "dialogue". (observed)
2. **Hands out, silhouette clear.** Every emotional pose puts the hands at the head or out to the sides. (observed)
3. **Props in hand** explain the character instantly: coffee, phone, pizza, juice box, hammer, flashlight, walkie-talkie. (observed)
4. **State overlays act too.** Health bars, batteries, counters, price tags and glowing numbers change colour or value as the "reaction" (REF_001, 002, 008, 021). The character can stay still while the overlay animates (bar drains, number glitches to 0). (observed)
5. **Repetition gag.** The same pose or framing repeated with one variable changed: time of day, body size, prop (REF_006 #4-10, REF_018 #13-18, REF_012 #10-12). (observed)

## 10. Gap analysis for our engine

| Need (from references) | Engine today | Gap / action |
|---|---|---|
| Pose-to-pose with held key poses, back-out snaps | ~35 action clips plus walk and idle | Add a **pose-hold mode**: blend into a clip's apex pose in 0.15 s, hold, then release. Many clips should end on a hold, not loop. |
| Big talk gestures for on-screen speakers | Automatic talk gestures | Raise amplitude 1.5 to 2x and beat rate to 2 to 3 Hz. Allow "presenter" arms that alternate. |
| Narration-mode default (no lip-sync) | Visemes on painted face | Add `speechMode: narration \| lipflap \| visemes`. Default narration. Lipflap = amplitude-gated 6 Hz swap of 3 mouths. |
| Instant expression swaps plus accent decals | Painted-face expressions | Add an accent-decal layer (sweat, tears, blush, steam, sparkle, anger) and a separate brow channel. Keep swaps instant. |
| Listener reaction CUs | Listener nods | Add a **reaction-insert generator** in the shot planner (cut to the listener CU after a state-changing line). Nods are low value. |
| Crowd reactions in sync | Not described | Shared clip with phase jitter 0 to 0.3 s for groups of 3 to 20 extras. |
| Gags: kick, squash, lift overhead, melt, foreground wipe | Partly | Add 6 to 8 gag clips and a "foreground pass" helper (object crosses the lens). |
| Overlay acting (bars, counters, tags animate) | Not described | Add world-anchored UI widgets with value tweens and glitch / flash states (see TYPOGRAPHY_FINDINGS.md §8). |
| Frame cadence | Three.js real time | Render offline at a fixed 30 fps. No need for 60. |
