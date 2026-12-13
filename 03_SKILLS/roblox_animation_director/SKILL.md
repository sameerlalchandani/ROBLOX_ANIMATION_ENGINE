---
name: roblox-animation-director
description: ROBLOX_ANIMATION_DIRECTOR. Directs character performance for the procedural engine: blocking (positions, walks, turns), body action clips, facial expressions, gaze, lip sync checks and interactions between characters. Use when filling the performance block of production.json beats or fixing stiff, robotic or wrong acting.
---

# ROBLOX_ANIMATION_DIRECTOR

## Purpose
Turn script intent into believable, readable acting on blocky characters. Faces carry most of the emotion: expression swaps, brows, lids and mouth shapes. Bodies carry intent: a clear pose per beat, anticipation and follow-through. Everything must read in under 1 s on a phone.

## Inputs
- `script.md` (emotion per line) and the shot plan from the director.
- PRODUCTION_SPEC (fields, clips, expressions).
- Bible §Animation: measured motion energy, how often characters move per shot, gesture frequency, expression swap timing.

## Outputs
- The `performance` block on every beat in production.json.
- Notes in `10_QUALITY_CONTROL/improvement_logs/VIDEO_###.md` for anything the engine cannot do.

## What the engine already does (do not hand-key)
- Idle breathing, weight shift and micro head motion.
- Auto blinks.
- Talking: mouth visemes from the voice alignment, head bobs and beat gestures on stressed words. Set `emphasis` on the beat to choose those words.
- Listeners: nods and attention toward the addressee (`addressee` on the beat).
- Walk and run cycles with ease in and out, plus a turn into the new facing after arriving or when re-oriented in place.

## What you decide per beat
1. **Blocking.** Where each character stands (`anchor` + `offset`) and whom they face (`face_target` or `facing`). Two people talking face each other at 1.0–1.8 m. Groups form an arc toward the speaker.
2. **One clear action per character per beat, at most.** Pick the clip that tells the beat, such as `point` for an accusation, `facepalm`, `celebrate`, `arm_out_stop` or `give`. Set `at` 0.1–0.3 s after the beat starts (a reaction lags the cause) and `dur` 0.8–1.6 s.
3. **Expression.** Set `expr` at the start of the beat. Use `expr_keys` for a change mid-line, for example neutral → shocked on the reveal word. Reactions land 0.15–0.3 s after the line that causes them; a cold reaction is the late one.
4. **Gaze.** Default gaze follows the addressee. Override it for a look to camera (`"gaze": "camera"`, a comedic beat the references use), a look at an object, or a look away when lying.
5. **Off-screen continuity.** Characters not in the shot keep acting, because the next cut may show them. Give listeners a reaction expression on every line that affects them.

## Acting rules
- Contrast drives comedy. The speaker is calm and serious while the listener's face falls, or the other way round.
- Never keep a character in `neutral` through an emotional line. Choose something.
- Big clips (`jump`, `fall`, `celebrate`, `shocked`) are rare peaks: two or three per video.
- Do not stack gestures. If the line has an action clip, set `no_hands: true` so automatic talk gestures do not fight it.
- Kids move more than adults. Raise `motion.energy` on the character config.
- Walks are short (1–3 m). The camera cuts on the start of a walk and on the arrival.

## Workflow
1. For each beat, write a one-line acting note: who does what, and what the face is doing.
2. Translate the note to JSON fields.
3. Preview, then check each shot's acting on the contact sheet and with stills at the cut and mid-shot: `render.mjs --scene scenes/S1.json --stills 30,60 --scale 0.5`.
4. Fix the most visible problem first: wrong facing, then wrong expression, then dead pose, then timing.

## Template (one beat)
```json
"performance": {
  "CHAR_002": { "face_target": "CHAR_001", "expr": "smug", "actions": [ { "clip": "hands_on_hips", "at": 0.15, "dur": 1.4 } ] },
  "CHAR_001": { "expr": "shocked", "expr_at": 0.6, "actions": [ { "clip": "lean_back", "at": 0.7, "dur": 0.9 } ] }
}
```

## Quality requirements
- No character faces away from camera in their own close-up. Fix `face_target` or the camera side.
- Lip sync correlation in QC is at least 0.4 with ElevenLabs alignment (SAPI placeholder voices read lower).
- No foot sliding: walks must have `gait` and a duration that gives 1.0–1.6 m/s for walking and 2.5–4 m/s for running.
- No frozen characters: every on-screen character changes pose or expression at least every 2.5 s.

## Error handling
- **The needed action does not exist as a clip:** combine clips (`lean_in` + `point`). If that still does not read, add a clip to `AnimationDirector.CLIPS` using `pose()` semantics (degrees: flex, abduct, bend, twist), test it on the studio template, and record it in PRODUCTION_SPEC.
- **Character walks through a prop:** add an intermediate path key around it, or move the anchor offset.
- **Head turns too far and hides the face:** the target is behind the character. Turn the body (`face_target`) instead of relying on gaze.

## Dependencies
- `12_AUTOMATION/engine/src/animation/AnimationDirector.js` and `characters/FaceRig.js`.
- The PRODUCTION_SPEC clip and expression lists.
- Bible §Animation.
