# Master spec vs our engine (14 Dec 2026)

Source: `Downloads/premium_cinematic_storytelling_skill_master_prompt (1).md` (2,039 lines, 26 sections).
Status: **Have** = built and used in STORY_T1 · **Partial** = exists but thin or not wired into the one-prompt path · **Missing** = not built.

| # | Spec area | Status | What we have | Gap |
|---|---|---|---|---|
| A–L | Keep the asset library + script-to-asset mapper intact; additive changes only | **Have** | Library folders (04/05/07), `sets.json`, `moments.py`, `cast_library`, story → job mapping. Every fix so far was additive and logged. | No formal "Library and Mapper Regression Report"; no switch that turns all enhancements off to restore old behaviour. |
| I | Credit/cost awareness, caching | **Partial** | Voice requests cached by hash; cost estimate in `voice.py`; BVH speeds up cameras; previews at low scale. | Cached stages are not reused across a make (every make re-runs cameras + gates); no cost report per video. |
| 0.2 | Never fake completion | **Have** (as practice) | TRAINING_LOG records what was verified. | — |
| 3 | Story discovery (research or original ideas) | **Missing** | Stories are written by hand (Claude writes `story.json`). | No idea finder, no concept record. |
| 4 | Story intelligence: hook, suspense ladder, twist with planted clues | **Missing** | Nothing checks a story's structure. The Lost Homework has no hook or twist. | Biggest gap for retention. Needs a story template plus a review checklist (hook in first 2 s, assumption → reveal, clue planted earlier). |
| 5 | Scriptwriting format, dialogue, pacing | **Partial** | `story.json` beats: moment, who, line, caption; beat durations; captions burned in. | No pacing rules by beat type, no dialogue quality pass. |
| 6 | ElevenLabs voice director, tags, audition | **Partial** | `voice.py` calls ElevenLabs with timestamps, caches, falls back to free SAPI; key read from `.secrets.env`; lip-sync from word timings. | Every voice profile has no voice_id (so SAPI only); no voice audition, no expression tags. **Paid: you handle voices.** |
| 7 | Character bible and continuity | **Have** | Cast library, per-job cast copies, fixed looks per character. | No written bible per character (personality, voice, wardrobe rules). |
| 8 | Premium materials, skin, hair, clothing | **Partial** | Material kinds (paint, plastic, rock…) with roughness; sculpted hair; AO, bloom, depth of field, tone mapping. | No normal maps or texture detail; skin and cloth look flat up close. |
| 9 | Rigging and performance animation | **Partial** | AnimationDirector clips (walk, run, give, hug, wave, sad slump…), FaceRig expressions, lip-sync. | Acting is clip-based; no audio-driven emphasis (gestures on stressed words); limited idle life. |
| 10 | Living worlds: birds, clouds, wind, pedestrians, cause and effect | **Partial** | Village/street worlds have clouds, wind on laundry and grass, crowds, self-animating props (flames). | The story sets (bedroom, classroom, shop, office…) are completely still: no curtains, no birds outside the window, no background people. |
| 11 | 3D camera: dolly, truck, pedestal, orbit, 360, shake, parallax reveal | **Partial** | Shots: static, dolly/push, orbit, follow, crane, impact shake, handheld drift; auto camera picks and checks every shot (no clipping, faces readable, inside rooms). | Auto camera only chooses static / push / follow; no truck, pedestal, 360 orbit or foreground-parallax reveal in the one-prompt path. |
| 12 | Lighting events (lamp switches on) | **Partial** | Street lamps on a timer, timed spot lights, face key light, night shadow spot. | No "lamp switched on by a character" moment; no indoor practical lights that change the room. |
| 13 | Environment and asset library | **Have** | 9 sets (bedroom day/night, classroom, shop, hospital, office, forest, beach, city street) plus village; free-floor maps. | More sets as stories need them. |
| 14 | Lighting, shadows, rendering | **Have** | Shadow maps, AO, bloom, DOF, colour grade per mood, optional path tracer. | Mood bands built but not tuned (moodcheck never run). |
| 15 | Post-production and export | **Have** | Concat, sound mix, captions, 9:16 export. | — |
| 16 | Visual QC engine | **Have** | Physics QA (penetration, floating), shot gate (faces readable, clutter, cover, camera outside room), contact sheets. | QC passes but does not judge story clarity; eye review is still needed. |
| 17 | Thumbnail engine with platform crops | **Partial** | `produce.thumbnail`: hook frame plus headline, final render only. | No safe-area previews for Shorts / Reels / grid crop; not in preview runs. |
| 18 | Titles, descriptions, captions, hashtags | **Partial** | `produce` writes metadata json (title, description, hashtags) from the job. | Nothing writes them per platform; they must be given in the story. |
| 19 | End-to-end orchestration | **Have** | `rae.story make`: prompt → story.json → build → compile → cameras → gates → render → mix, about 10 min. | — |
| 20 | Edge cases and failure handling | **Partial** | Fallbacks (SAPI voice, cutaway shots, pop-in entrances); clear QA errors. | No resume from a failed stage inside `make`. |
| 21 | Preview / production / ultra profiles | **Partial** | `--preview` (0.35 scale) and full; `--pt` path tracer. | Not named profiles; no ultra settings. |
| 22 | Benchmark scene and acceptance tests | **Partial** | REF_022 benchmark and TRAINING_LOG (259 lessons). | No benchmark that covers the spec's list (lamp event, 360 orbit, birds, interior to exterior). |
| 23 | Docs and developer experience | **Have** | SKILL.md, TRAINING_LOG, this map. | — |
| 26 | Release gate: prove the old system is intact | **Missing** | — | Needs the regression report run before any big upgrade ships. |

## What matters most for "one prompt → postable video"

1. **Story intelligence (3, 4, 5).** The video now looks clean, but the story has no hook and no twist, which decides whether anyone keeps watching. Highest value, zero render cost.
2. **Living sets (10).** Still rooms read as fake. Curtains, a fan, birds or traffic past the window, one background person in the classroom.
3. **Camera variety (11).** Add truck, slow orbit and foreground-parallax reveal to the auto camera's choices, still behind the same safety checks.
4. **Thumbnail and platform metadata (17, 18).** Small work and needed to post.
5. **Voices (6).** You handle these; the pipeline is ready once voice IDs exist.
6. Later: materials (8), lamp events (12), the regression gate (26), named profiles (21).

## Where the spec conflicts with how we work

- It wants everything built at once. Your rule is one perfect video first, so these get done in the order above, each proven on a real story.
- It assumes ElevenLabs is wired up. It is paid, so it needs your approval and your voice choices.
- "Premium realistic materials" has to stay inside the Roblox look; it can't drift toward realism.

## Status after the 14 Dec build passes

| # | Area | Now |
|---|---|---|
| 3 | Story discovery | **Have**: `rae.ideas` ranks original premises the library can shoot and writes outlines |
| 4 | Story intelligence | **Have**: `rae.storycraft` gate (hook, clue, complication, reveal timing, payoff, no TODO, no clickbait) |
| 5 | Script pacing | Partial: beat lengths come from speech; no dialogue-quality pass beyond the craft gate |
| 6 | Voices | Waiting on Sameer (paid, his choice of voices) |
| 8 | Materials | **Have** within the Roblox look: weave bump plus printed cloth folds |
| 9 | Performance | **Have**: hand strokes on stressed words, resting hands, head beats; still clip-based acting |
| 10 | Living worlds | **Have**: windows (sky, birds, curtains), clock, fan, background people in story sets |
| 11 | Camera | **Have**: arc, truck, 360 spin, parallax reveal, inserts, all behind the safety checks |
| 12 | Lighting events | **Have**: room light switched by a character (`"light"` beats) |
| 14 | Mood tuning | **Have**: scene-level bands, per-shot hard limits, cut-jump check |
| 17–18 | Thumbnail, platform copy | **Have**: `rae.publish` cover, crops, Shorts and Reels copy |
| 20 | Resume | **Have**: unchanged stages reused, so a re-run resumes |
| 21 | Profiles | **Have**: preview, production, ultra |
| 22 | Spec benchmark | **Have**: `rae.regress spec` |
| 26 | Release gate | **Have**: `rae.regress baseline/check` with REPORT.md |
| I | Cost report | **Have**: cost.json per job |

Not built: a switch that turns every enhancement off (YAGNI while the regression gate exists); a dialogue-quality reviewer.

## Still open from the master spec (14 Dec, after a section-by-section re-read)

1. **§6 Voices.** ElevenLabs voice selection, audition and expression tags. Sameer's call (paid).
2. **§9 Performance animation.** Pose-to-pose Roblox motion (see MOTION_GAP_REPORT.md). Also missing states: stop, turn, pick up and put down, open and close a door, and hand-to-prop contact for anything beyond holding.
3. **§4.6 Multi-part stories.** Series arcs and earned cliffhangers. Nothing built.
4. **§5.2 Dialogue quality.** No reviewer for on-the-nose lines or voice consistency beyond the craft gate.
5. **§7 Character bible.** A written per-character record (personality, speech style, voice ID, costume versions). Today only the look is fixed.
6. **§10.4–10.5 Cause and effect, ambient scheduler.** The light switch has no click sound. No consistent wind direction across props. No passing vehicles in the story sets. The background event scheduler covers crowds only.
7. **§16 Story-clarity QC.** The gates check pictures, not whether the story reads. The eye review is still manual.
8. **§A–L Library audit and an "enhancements off" switch.** The regression gate covers safety. A formal library audit document and a one-flag rollback are not built.

## Status of the open list (15 Dec, built)

1. **§6 Voices:** still Sameer's call. Bible pages carry an empty voice id per character, ready for it.
2. **§9 Performance animation:** done.
   - Roblox motion style (14-15 Dec).
   - Action states: turn, stop, pick up and put down, open and close a door, door entrances and exits.
   - Hand-to-prop contact is exact to the frame for pick up, put down and give.
3. **§4.6 Multi-part stories:** done.
   - `rae.series` (check/make), with cliffhanger, recap and last-part reveal rules in the craft gate.
   - Example: `08_PRODUCTION/series/lunchbox_thief`.
4. **§5.2 Dialogue quality:** done. `rae.dialogue` checks lines against each speaker's bible page and runs inside the craft gate.
5. **§7 Character bible:** done. `04_CHARACTER_LIBRARY/bible/` holds a page per character plus `CHARACTER_BIBLE.md`; stories read looks from it and record appearances.
6. **§10.4-10.5 Cause and effect, ambient scheduler:** done.
   - `rae.foley` gives switch clicks, doors, rustles, footsteps, car passes and set beds.
   - Wind blows one direction (`world.wind`) and the street set has traffic (`world.traffic`).
7. **§16 Story-clarity QC:** done.
   - `rae.clarity` story rules run in the craft gate.
   - `--sheet` makes the readability sheet for the eye review.
8. **§A-L Library audit and enhancements off:** done.
   - `rae.audit` writes `LIBRARY_AUDIT.md`.
   - `rae.enhancements` provides `--plain` / `"enhancements": false`.
