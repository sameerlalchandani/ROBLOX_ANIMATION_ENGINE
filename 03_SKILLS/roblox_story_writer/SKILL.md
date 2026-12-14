---
name: roblox-story-writer
description: ROBLOX_STORY_WRITER. Writes original first-person "In this town…" style short-form animated stories for 9:16 video, 45–90 s. Pitches several concepts, scores them, recommends one, then writes a full animation-ready script with narration, dialogue, beats and visual notes. Use for any new story, rewrite or script revision.
---

# ROBLOX_STORY_WRITER

## Purpose
Produce original scripts that hold attention second by second, built on the storytelling principles measured in the reference set (see `REFERENCE_PRODUCTION_BIBLE.md` §Story and §Audio). Do not use their content.

## Inputs
- A brief or theme (optional), target runtime (default 60 s), and the cast available in `04_CHARACTER_LIBRARY`.
- Bible §Story: hook timing, the world-rule structure, beat timing, twist position, narrator speech rate.

## Outputs
- `08_PRODUCTION/production_jobs/VIDEO_###/concepts.md`: 3 concepts, each scored.
- `08_PRODUCTION/production_jobs/VIDEO_###/script.md`: the approved full script (template below).

## The form that works (principles, not content)
These numbers were measured on the 20 references (`02_RESEARCH/storytelling_analysis/STORY_FINDINGS.md`).
1. **The world rule comes in the first sentence.** The voice starts on frame 1. The first sentence is about 10 words, ends by about 3 s, and states one universal, visual rule of the town; 18 of 20 references open with "In this town…". The consequence sentence lands by about 5.5 s.
2. **World first, then "I".** The narrator's own stake ("my uncle…", "I…") arrives at about 8–10 s, after the rule and its consequence.
3. **About 8 beats of about 9 s each.** Each beat is a new picture that makes the rule cost more, never a restatement. The mid-story turn sits at about 57% of runtime.
4. **The twist comes late.**
   - Comedy, horror, and "a gift that costs someone else" stories land the final twist at 84–97% of runtime (median 90%), then end about 0.3 s after the last word.
   - Heartfelt stories pivot at about 62% and spend the rest on the payoff.
   - Either way, plant it early and pay it off at the twist.
5. **A button ending.** The last line reframes everything, lands a comic sting, or sets up a cliffhanger for Part 2. Do not end on a moral lecture; a heartfelt story may close on one short warm line.
6. **Narration drives the story.** Median direct speech is 3% of words (max 17%), and 7 of 20 references have none. Use dialogue only for 1–3 punch moments, where the character's own words are funnier or sharper than narration would be.
7. **One deliberate pause** of 0.6–2.6 s, right before the reveal or punch line, once per video. Mark it `[PAUSE]` in the script.
8. **The naive kid narrator is the comic engine.** The narrator reports absurd adult behaviour with total sincerity. Keep it all-ages: no innuendo. That is a brand decision for the owner.

## Writing rules
- Sentences are short: the reference median is 6 words, 45% are 5 words or fewer, and the maximum is about 14. One idea per sentence. Each sentence becomes one beat and one or two cuts.
- Concrete nouns and numbers ("$20", "three days", "the blue house") beat abstractions.
- Every sentence names or implies a picture. If you cannot say what the camera shows, rewrite it.
- No generic AI phrasing: no "little did they know", "in a world where", "and that's when everything changed", "a lesson they'd never forget", no rhetorical triads.
- Humour comes from characters taking an absurd rule completely seriously.
- Dialogue lines are 2–9 words and sound spoken. Use contractions and interruptions.
- Characters must want something specific, and the conflict must be understandable without explanation.
- Keep it all-ages: no gore, slurs or real brands. Do not mention Roblox or any real platform inside the story.
- Never reuse a plot, rule, character name or line from the reference transcripts. Use `scripts/originality_check.py` (below) before presenting.

## Workflow
1. Write 3 different concepts. For each, give:
   - the world rule (one line)
   - the narrator's stake
   - the 3 escalations
   - the turn
   - the ending
   - the key visual
2. Score each concept from 1 to 5 on: hook strength, visual potential, emotional range, twist quality, originality, and producibility (the templates and clips we have). Then recommend one. Producibility matters: a story needing a new template costs a day.
3. Write the full script on the template. Budget words as runtime × 3.25: about 150, 195 and 245 words for 45, 60 and 75 s. The narrator speaks at about 3.8 words/s, with about 0.29 s between sentences. The reference runtime median is 75 s (IQR 60–86).
4. Run the originality check. Read the script aloud (mentally) for rhythm. Cut every line that does not move the story.
5. Present the result for owner approval through the Video Director.

## Script template (`script.md`)
```
# VIDEO_### — <Title>
Runtime target: 60 s | Est.: 58 s | Cast: CHAR_001 (narrator, Theo), CHAR_002 (Ruth) | Scenes: S1 street day, S2 kitchen

## Emotional arc
curious → amused → worried → shocked → triumphant

## Script
| # | Scene | Speaker | Line | Visual (what we see) | Emotion | Highlight |
|---|---|---|---|---|---|---|
| 1 | S1 | NARRATOR | In this town, every grandma runs a business. | street axis; grandmas at stalls | curious | business |
| 2 | S1 | CHAR_002 | Lemonade, one dollar, sweetheart! | medium on Ruth, waving | joy | dollar |
…
## Plants and payoffs
- Plant (line 4): …  → Payoff (line 17): …
```

## Quality checklist (all must pass)
- [ ] The rule is stated by about 3 s (first sentence about 10 words) and is visible on screen.
- [ ] The narrator's personal stake arrives by about 10 s.
- [ ] About 8 beats, each with a new picture.
- [ ] The twist lands at 84–97% (comedy or horror) or pivots at about 62% (heartfelt), and was planted.
- [ ] Direct speech is 15% of words or less, with one `[PAUSE]` marked before the reveal.
- [ ] The ending is a button or cliffhanger, not a moral.
- [ ] No line over 16 words, and no line without a visual.
- [ ] The originality check is clean.
- [ ] Estimated runtime is within ±10% of the target.

## Error handling
- **Concept needs a missing template or clip:** flag it in the score, and either propose a producible variant or ask the director to schedule the World Builder.
- **Script runs long:** cut lines (escalation 2 is usually the weakest) instead of speeding up the voice.
- **Originality check fails:** rewrite the flagged lines.

## originality_check
`python -P 03_SKILLS/roblox_story_writer/scripts/originality_check.py <script.md>` compares every line against all reference transcripts. It flags any shared 5-word sequence and any line with word-level similarity of 0.7 or more (lines of 5+ words).

## Dependencies
- Bible §Story and §Audio.
- `01_REFERENCE_LIBRARY/transcripts` (for the originality check only).
- PRODUCTION_SPEC naming.

## Character bible, dialogue, clarity, series (15 Dec)

**Character bible** (`04_CHARACTER_LIBRARY/bible/`):
- Every character who has been in a made story has a page: personality, speech (max words a line, vocabulary, tics), voice profile, costume versions and appearances.
- Reuse the same cast id (KABIR, MOM) to bring a character back. Their look comes from the bible, and `"costume": "<version>"` picks a version.
- Recolouring a known character without a costume version gives a note.
- Write lines in the speaker's voice: within their max words, kid vocabulary for kids, no slang for adults.
- Voice ids stay empty: Sameer picks voices.

**Dialogue reviewer** (`python -m rae.dialogue <story>`). These block:
- a line over 16 words
- a repeated line
- a line before the reveal that says the twist
- narration that repeats a line

These are notes:
- a feeling stated outright ("I'm so sad")
- exposition ("as you know")
- a line over the speaker's max
- out-of-character words
- saying the listener's name in most lines
- three talking beats with no action
- an unanswered question

**Clarity check** (`python -m rae.clarity <story>`). These block:
- a speaker who already left
- a missing prop
- a put-down by the wrong person
- a reveal with nothing to land on

These are notes:
- a return from a flashback with no cue (open the return scene on narration such as "Back in class..." or an establish)
- a twist object never planted
- a line too fast for captions
- a wide reveal

**Series** (`08_PRODUCTION/series/<name>.series.json` plus one story file per part). See `lunchbox_thief`.
- Shared `cast` and `twist` go in the series file. Every part but the last ends on a beat tagged `cliffhanger`.
- The cliffhanger must be earned: a clue, complication or misdirect earlier in that part involves the same person or prop. It must open a question: a line with ? or !, a shock, an insert or an arrival.
- Parts 2 and later may open on one `recap` narration of 10 words or fewer, then the `hook`.
- The series twist is revealed once, in the last part. Each part still runs 18-62 s.
- The next part should pick up the cliffhanger's question in its recap or hook.
