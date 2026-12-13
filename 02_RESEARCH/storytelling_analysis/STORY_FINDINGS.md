# Storytelling Findings: reference set REF_001–REF_022 (20 videos)

Scope: hooks, the world-rule premise, beat timing, escalation, narrator voice, dialogue share, comedy and twist mechanics, series endings, runtime, and a reusable beat template. Everything here is a principle, a structure or a measured number. **Do not reuse any reference story, character, name, joke or line.** Per-video beat sheets are in `01_REFERENCE_LIBRARY/scene_breakdowns/REF_xxx.md`.

Tags: **[measured]** computed from word timestamps or the catalogue. **[observed]** read directly from transcripts or contact sheets. **[inferred]** analyst judgement that follows from the evidence. **[uncertain]** plausible but weakly supported.

Method: faster-whisper word timestamps (REF_xxx.json) feed sentence length, words per second, pauses and coverage. Beats, twist points and dialogue were hand-tagged from the transcripts, and four contact sheets (REF_009, 012, 018, 021) were checked against them. Scripts and raw outputs are in the session scratchpad. The headline numbers are copied into this file and into `02_RESEARCH/audio_analysis/audio_metrics.csv`.

---

## 1. Headline numbers (n = 20)

| Metric | Median | IQR (p25–p75) | Range | Tag |
|---|---|---|---|---|
| Runtime | 75.6 s | 60.1–86.2 s | 33.3–118.4 s | [measured] |
| Narrated words per video | 238 | 189–266 | 119–427 | [measured] |
| Time to first word | 0.0 s (audio onset 0.07–0.13 s) | n/a | REF_021 opens with a 1.6 s sting first | [measured] |
| Words in first sentence | 10 | 8–11 | 6–22 | [measured] |
| First sentence ends | 3.1 s | 2.6–3.6 s | 1.7–5.3 s | [measured] |
| Speaking rate while talking | 3.79 wps (about 227 wpm) | 3.67–3.87 | 3.49–4.08 | [measured] |
| Gross rate (first to last word) | 3.23 wps | 3.15–3.51 | 2.92–3.71 | [measured] |
| Median sentence length | 6 words | 5–7 | 4–19 | [measured] |
| Share of sentences ≤5 words | 45% | 33–56% | 0–74% | [measured] |
| Beats per video | 8 | 7–9 | 6–12 | [inferred tagging] |
| Seconds per beat | 9.4 s | 7.2–10.5 s | 4.2–13.4 s | [inferred tagging] |
| Mid-story turn position | 57% | 47–61% | 37–75% | [inferred tagging] |
| Final twist or punchline position | 87% | 72–91% | 48–97% | [inferred tagging] |
| Direct character dialogue (by words) | 3% | 0–7% | 0–17% | [inferred tagging] |
| Silence after the last word | 0.31 s | 0.20–0.57 s | 0.05–4.0 s | [measured] |

---

## 2. Hook: the first 3 seconds

**[measured]** Narration starts on the first frame in all 20 videos. Whisper puts the first word at 0.00 s. The audio energy onset is 0.07–0.13 s, so speech begins within the first 2–4 frames. There is no title card, no logo and no silent establishing shot. The single exception (REF_021) opens on a 1.6 s comic sound sting and starts the narration at 1.56 s.

**[measured]** The first sentence is short and complete. The median is 10 words and it ends at 3.1 s. In 17 of 20 videos it ends by 4.0 s. The two 42 s third-person videos (REF_001/002) are the outliers: they use a single 20–22 word premise sentence that ends at 5.1–5.3 s.

**How the premise is stated** [observed]:
- **Formula:** `In this [place], [universal rule about everyone].` 18/20 videos open with a place phrase and 2/20 with a world phrase. The rule is in the present simple and is universal ("everyone / every kid / nobody / there is only one rule"). The post caption repeats the same phrase, so the hook works with or without sound. [inferred]
- **Rule shapes (by video):** (a) a visible indicator everyone has (a number, a bar or a meter over people or houses): 5/20; (b) a taboo or prohibition (never do X): 3/20; (c) a universal fact with an exception (everyone does or looks like X): 7/20, which is 4 distinct stories because one is a 4-part series; (d) a supernatural resident with a condition: 3/20; (e) a real-world delay used as a clock: 2/20.
- **Second sentence = the consequence or mechanic**, and it ends by a median 5.5 s (IQR 4.0–6.1 s, max 8.7 s). Examples of the shape: "When it hits zero, ..." and "If ..., it ...". The viewer has the full rule and its stakes before 6–9 s in most videos.
- **The world comes before the narrator.** The first first-person word ("I/my/me") arrives at a median of **10.1 s** (range 3.3–34 s; never in the two third-person videos). The opening sentences are about the world, not the narrator. [measured]

**Engine rule [inferred]:** voice on frame 1. First sentence 8–12 words, at most 3.5 s, states one universal, visual rule. Second sentence gives the consequence within 6 s. The opening shot should **show the rule literally**. The REF_009 contact sheet shows the town, then the door, then the knock, each matching the noun being spoken. REF_021 shows floating numbers over every house.

---

## 3. The recurring world-rule structure

**[observed]** Nearly every video runs the same chain:

1. **Rule** (present tense, universal). Example shape: "In this town, everyone/nobody ..."
2. **Mechanic or consequence** (if/when → then).
3. **World texture:** 2–4 quick examples of how ordinary people live with the rule. This is usually a rule-of-three list and is often where the first jokes go. It takes 3–12 s.
4. **Exception:** the protagonist is the one person the rule treats differently. It is stated outright ("except me / but not me / then there's me" phrasing) in 7 videos, which is 5 distinct stories. It is implicit (a glitched indicator, a different choice, a newcomer, the one on duty tonight) in most of the rest. [observed]
5. **Inciting time marker:** "Then...", "Until...", "One morning...", "Tonight...". A sentence-initial "Then" appears in 18/20 videos (37 times in all). A specific day or time appears in 8/20.
6. **Rule is tested or broken** (escalation).
7. **Reveal:** the rule meant something other than what everyone believed. Phrases like "Turns out" or "It turns out", or "That's when/why", appear in 7/20.
8. **New state:** the rule is rewritten, inherited or circular. The ending often switches back to present tense.

**[inferred tagging, measured times]** The protagonist's inciting event lands at a median of about **33%** of runtime (n = 16 non-recap videos). The range is 10% (REF_007) to 52% (REF_012, REF_018), with 70–75% in the two list-structured comedies (REF_006, REF_022). The section before that is pure world-building, and it carries jokes or dread on its own.

**[observed] Concrete numbers carry the world.** 18/20 transcripts use specific counts or times: "two minutes later", "three times a day", an absurd exact tally in the closing line. Specific numbers make an absurd rule feel like real lore. [inferred]

**[inferred] Why the structure works:** the rule gives the viewer a prediction engine in 5 s, so every later beat is either a confirmation (a joke) or a violation (a twist). The exception clause hands the viewer a protagonist without a separate introduction beat.

---

## 4. Beat timing

**[inferred tagging, measured times]** Videos run a median of 8 beats at about 9 s each (IQR 7–10.5 s). The short 33–50 s videos run 4–6 s per beat. The recap parts (REF_013/015/016) run 11–13 s per beat because the first 40% of each is compressed recap.

| Position | What lands there | Evidence |
|---|---|---|
| 0–7% | Rule sentence | First sentence ends at a median of 3.1 s |
| 7–15% | Consequence / mechanic | Second sentence ends at a median of 5.4 s |
| 15–35% | World texture, gags, protagonist as the exception | Inciting event at a median of ~33% |
| 35–60% | Event + first escalation | Mid-turn at a median of 57% (IQR 47–61%) |
| 60–85% | Second and third escalation; heartfelt pivot | Heartfelt pivots at 48–72% |
| **85–97%** | **Twist / punchline / cliff** | Horror, comedy and ironic twists land at a median of **90%** (REF_001 86, 002 88, 003 85, 004 88, 006 96, 012 97, 013 91, 015 91, 016 88, 017 90, 018 93, 021 84, 022 95) |
| last 0.3 s | Cut | Median tail of 0.31 s after the last word |

**Twist position by mode [inferred tagging]:**
- **Horror, comedy and ironic-deal:** the final reveal is at 84–97% of runtime (n = 13, median 90%). The line before the reveal is usually set up by a short pause (see §8).
- **Heartfelt / underdog** (REF_005, 007, 008, 011, 020): the turn comes earlier, at 48–72% (median 62%). The last 30–40% is payoff, a callback and an explicit moral line.
- **Horror Part 1** (REF_009) twists at 77% and spends the last 20% on a dilemma plus a direct question to the viewer.

---

## 5. Escalation patterns

**[observed]**
- **Rule of three with a twist on the third item.** Lists of three examples appear in almost every world-texture section, and the third item is usually the absurd one. Disaster beats use the same shape: power A fails, power B fails, power C fails.
- **Count escalation.** A number that rises beat by beat: people in the house 1→2→3, participants across the series 2→3→4, knocks at the front then from inside. It suits our engine well because the escalation can be shown with an on-screen indicator. [inferred]
- **Proximity escalation** (horror): far away → in the yard → behind you → inside. This appears in REF_004, REF_009 and REF_010.
- **Doubling:** two versions of a trusted figure who give opposite instructions. This appears in 2 separate horror stories (REF_004 and REF_009), so it is a reusable device. Using it exactly as they did is not.
- **Time compression** for the ironic-deal mode: "a whole year" or "every day for a year" in one sentence, then a sudden crash ("until exactly one year later"). Time-skip lists drive the comedy in REF_006.
- **Scale escalation to the cosmic** (comedy): consequences grow from a room to a town to the sky or the moon. See REF_017.
- **Authority escalation:** parents, then the mayor, then the police. Each new authority raises the stakes one level.

---

## 6. Narrator voice

**[measured / observed]**
- **Person:** 18/20 are first person ("I", a child or teen narrator inside the world). 2/20 (REF_001/002, the earliest uploads) are third person. They have longer sentences (median 16–19 words) and no dialogue. After those two, every later upload is first person [observed]. That points to a format decision. [inferred]
- **Tense:** the rule is in the present simple, the story in the past simple, and the closing line often returns to present or present perfect ("now...", "I've seen..."). 10/20 end in present-tense lines [observed]. The tense shift is the ending signal: the narrator is still living with the consequence.
- **Sentence length:** median 6 words. 45% of sentences are 5 words or fewer. The rhythm is a long setup sentence (12–22 words) followed by 1–3 word punch sentences such as "Not once." or "Two of him." Horror videos are the most clipped (REF_003: median 4 words, 74% of sentences ≤5 words).
- **Rate:** 3.79 words per second while talking (IQR 3.67–3.87), or 3.23 wps from first to last word. That is fast conversational narration (about 225 wpm). Detail is in `AUDIO_FINDINGS.md`.
- **Narrator character:** naive and literal. The narrator reports what they see without understanding what it implies, especially in the comedy videos. The viewer is always one step ahead. Deadpan delivery. Question marks appear in 13/20 transcripts, mostly rhetorical or quoted questions. Only REF_009 asks the viewer directly. [measured count, inferred function]
- **Voice:** a young-sounding, light voice (f0 median about 218 Hz). It is consistent across the set except for the horror pair (about 150 Hz). See the audio findings. [inferred]

---

## 7. Dialogue share

**[inferred word-tagging]** Direct character speech is a small share: **median 3% of words, max 17%**. 7/20 videos have no direct dialogue at all. Dialogue is used only for:
- **Load-bearing lines:** a warning, a request, a plea, or a promise that will be paid off later.
- **Text messages or notes read aloud** (REF_004 builds its whole escalation from texts).
- **Short adult quotes that dismiss the problem** ("he's fine"-type lines), which set up irony.
- **One direct-to-viewer call to action**, used once (REF_009: a question plus "follow for part two").

Everything else is **reported speech in the narrator's voice**. Whether dialogue is voiced by a separate actor could not be confirmed. Pitch on one doorway line in REF_009 measured about 375 Hz against about 150 Hz for the narration, which suggests a processed or whispered character read. [uncertain]

**Engine implication [inferred]:** narration-only pipelines are viable. Budget 0–3 short dialogue lines per video (at most 15% of words) and reserve them for the beat the story turns on.

---

## 8. Comedy and twist mechanics

**[observed]** Grouped by mode:

**Ironic deal ("monkey's paw")** (REF_001, 002, same template twice): the protagonist gets a glitch or gift → exploits it over a compressed year → a sudden crash → finds a loved one paying the cost → a single explanatory reveal sentence. The reveal sits at 86–88% and the video ends on that line. This is the most clearly reusable skeleton in the set.

**Horror** (REF_003, 004, 009, 010): a safe rule → a small wrongness (a missed routine) → a sound or text intrusion → proximity escalation → a trusted voice contradicts → the final reveal that **the threat was already inside, or the narrator inherits the role**. Endings are in present tense with dread still running.

**Heartfelt / underdog** (REF_005, 007, 008, 011): the narrator is mocked or the rule hides something → quiet preparation or empathy → a crisis that makes the rule fail → the narrator is vindicated → **a motif or catchphrase is recontextualised** (a taunt sound becomes thanks, a fake trophy becomes a real one) → an explicit moral line.

**Comedy:**
- **Naive narrator / dramatic irony** (REF_012, 013, 015, 016, 021, 022 and partly 017, 018): the child narrator gives innocent explanations for adult situations. **[observed] These are adult-innuendo jokes.** They are also the highest-liked uploads (REF_021 556k, REF_018 76k, REF_012 74k, REF_013 30k, REF_022 27k likes). Upload order confounds this, because the channel grew over the period [uncertain]. The mechanic itself, where the viewer understands more than the narrator, works without innuendo. Whether to use innuendo is a brand decision for us, not something to copy by default. [inferred]
- **Absurd lists with deadpan punches:** a sentence of setup, then a 1–3 word punch ("Twice."). REF_006 runs about 8 of these in 27 s.
- **Callback button:** the last line returns to an element planted in the first 10 s (a promise, a trophy, a gag character). Seen in REF_006, 011, 020 and 007.
- **Literal-meaning reveal:** a misunderstood word is defined literally at the end, and that recasts every earlier gag (REF_021).
- **Running audio gag:** a recurring comic vocal sting used as the punchline whenever the "implied" event happens. It appears in 7/20 videos, 1.2–4.0 s per video (see the audio findings). **Do not reuse that sound.** The principle is a channel-signature audio motif that pays off a recurring implied event. [inferred]

**Timing devices [measured]:** pauses of 0.6 s or more are rare (median 1 per video, max 4), and they sit right before a reveal or punch line or right after a sting. Examples: 0.98 s before an "except me" line, 1.47 s before a plea, 1.5 s before a count reveal, and 2.3–2.6 s gaps filled with a sting. A long pause is the "here comes the joke" signal.

---

## 9. How parts end (series and cliffhangers)

**[observed]** Two series in the set: REF_009→010 (2 parts) and REF_012→013→015→016 (4 parts). Two standalones also end on an unresolved cut (REF_018, REF_022).

| Ending type | Count | Notes |
|---|---|---|
| Closed twist / reveal line | 5 | REF_001–004, 010. Ends on the twist sentence, tail ≤0.5 s |
| Moral or emotional resolution | 4 | REF_005, 007, 008, 011. Heartfelt mode; explicit lesson sentence |
| Comic punchline or callback button | 7 | REF_006, 013, 015, 017, 020, 021, 022. Usually ≤6 words; can carry a 1–4 s music tail |
| Cliffhanger | 4 | REF_009, 012, 016, 018. Withheld reveal ("what I saw changed everything"-type), a direct question to the viewer, or a "huh?" micro-cliff. REF_018 cuts **hard to black** about 1 s after its last line |

**Cliffhanger anatomy [observed]:** the narrator promises a reveal and the video cuts before it. Or the scene splits two ways (two figures, only one real) and the narrator asks the viewer to choose. Or an ambient change (lights flicker) gets a one-word reaction. Only one video says "follow for part two" outright.

**Recap structure for Part 2+ [measured]:**
- REF_010 replays Part 1's first 10.6 s verbatim, then jumps straight to the cliff scene (new material from about 24 s, 28%).
- REF_013/015/016 compress all earlier parts into 29.6–31.8 s (39–40% of runtime) and replay the previous cliff line word for word. New material starts at about 30 s.
- Every recap restates the rule sentence first. A part never opens without the rule.

For our 45–75 s target, a recap of up to 10 s (at most 15% of runtime) keeps most of the time for new material. [inferred]

---

## 10. Emotional arcs

**[inferred]** Four reusable arc shapes:
1. **Thrill → crash → guilt** (ironic deal).
2. **Mundane → unease → terror → lingering dread** (horror; present-tense ending).
3. **Humiliation → quiet resolve → crisis → vindication → warmth** (underdog).
4. **Innocent curiosity → the viewer gets ahead of the narrator → escalation → button or cliff** (naive comedy).

Each arc has exactly **one emotional reversal of polarity** around 55–65% and one **reframe** at 85–95%.

---

## 11. Runtime distribution

**[measured]** Median 75.6 s. 14 of 20 videos are 60–96 s, 4 are 42–51 s, 1 is 33 s and 1 is 118 s. Runtime depends on mode:
- Ironic deal (third person): 42–43 s, about 150 words.
- Single-gag comedy: 33–60 s.
- Horror, heartfelt and series parts: 62–96 s.
- The 118 s outlier (REF_021) has the most words (427) and the longest held shots (avg 5.6 s, against a set median of 1.74 s).

For a **45–75 s original** at 3.2–3.3 gross wps, the narration budget is about **145–160 words at 45 s, 190–200 at 60 s and 240–250 at 75 s**. [inferred from measured rates]

---

## 12. Reusable beat template (original stories, 45–75 s)

This is a skeleton only, filled with our own worlds, rules and characters. Timings are given for 60 s, with 45 s and 75 s versions. They are derived from the medians above and the 42 s and 72–75 s references. [inferred]

| # | Beat | 45 s | 60 s | 75 s | Words (60 s) | Rules |
|---|---|---|---|---|---|---|
| 1 | **Rule hook**: "In this [place], [universal visible rule]." | 0.0–3.0 | 0.0–3.2 | 0.0–3.5 | 8–12 | Voice on frame 1. Show the rule literally in shot 1. Present tense. |
| 2 | **Consequence / mechanic**: if/when → then | 3.0–6.0 | 3.2–7.0 | 3.5–8.0 | 10–16 | The full rule is clear by 6–8 s. |
| 3 | **World texture**: 2–3 quick examples, the third one absurd or creepy | 6–12 | 7–15 | 8–18 | 20–30 | Use concrete numbers. Each example gets its own shot. Punches of 1–3 words. |
| 4 | **Exception / inciting event**: "Except me" / "Then one morning..." | 12–17 | 15–21 | 18–26 | 15–20 | The protagonist is the one the rule treats differently. Lands at 25–35%. |
| 5 | **Escalation 1** | 17–24 | 21–30 | 26–37 | 25–30 | Count, proximity or authority escalation. |
| 6 | **Mid-turn / polarity flip** (~55%) | 24–29 | 30–36 | 37–45 | 18–22 | The rule is tested or broken; the mood flips. |
| 7 | **Escalation 2–3** (rule-of-three peak) | 29–37 | 36–49 | 45–62 | 35–45 | Shorter sentences (≤5 words) as tension rises. |
| 8 | **Twist / reveal** (85–92%) | 38–41 | 51–55 | 64–69 | 12–18 | 0.6–1.2 s pause before the line. Reframes the rule. Heartfelt mode: put the pivot at 62–70% and use the remaining time for payoff plus a moral. |
| 9 | **Button / cliff** | 41–45 | 55–60 | 69–75 | 5–10 | One line, ≤6 words, present tense or a callback. Cut within 0.3–0.5 s of the last word, or hold a 1–3 s music button. Cliff variant: withhold the reveal and cut to black. |

**Hard constraints for the script generator [inferred from measured]:**
- 3.7–3.9 wps while speaking; total words = runtime × 3.25 (±0.2).
- Median sentence length of 6 words; 40–55% of sentences at 5 words or fewer; at most one sentence over 18 words, and only in beats 1–3.
- Dialogue at most 15% of words; 0–3 lines; only on the turn or the twist.
- 1–2 deliberate pauses of 0.6–1.5 s, each right before a reveal or punch.
- At least one specific number or time in the world texture.
- The last line must callback, invert or inherit the first line's rule.

---

## 13. Per-video metrics

Twist % and mid-turn % are analyst-tagged beats on measured timestamps. Dialogue % = direct character speech words / narrated words. wps (talk) = narrated words / speech time, bridging gaps under 0.3 s. wps (gross) = words / (last word end − first word start). Recap parts (REF_010/013/015/016) inflate s/beat.

| Ref | Dur s | Genre | Series | Narrator | Words | 1st-sent words | 1st-sent end s | Median sent len | % sents ≤5 w | wps (talk) | wps (gross) | Dialogue % | Beats | s/beat | Mid-turn % | Twist % | Tail s | Avg shot s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| REF_001 | 43.2 | ironic-deal | standalone | 3rd, past | 155 | 22 | 5.14 | 19 | 0 | 3.73 | 3.62 | 0.0 | 7 | 6.2 | 61 | 86 | 0.43 | 1.878 |
| REF_002 | 42.3 | ironic-deal | standalone (same template as REF_001) | 3rd, past | 148 | 20 | 5.28 | 16 | 0 | 3.63 | 3.51 | 0.0 | 7 | 6.0 | 60 | 88 | 0.19 | 1.511 |
| REF_003 | 72.0 | horror | standalone | 1st, past -> present | 230 | 11 | 2.9 | 4.0 | 74 | 4.06 | 3.21 | 0.0 | 10 | 7.2 | 65 | 85 | 0.35 | 1.601 |
| REF_004 | 96.2 | horror | standalone | 1st, past -> present | 302 | 11 | 3.18 | 5 | 57 | 3.82 | 3.15 | 16.6 | 8 | 12.0 | 58 | 88 | 0.2 | 3.006 |
| REF_005 | 72.7 | heartfelt | standalone | 1st, past | 260 | 10 | 3.94 | 7.0 | 33 | 3.98 | 3.58 | 3.8 | 8 | 9.1 | 37 | 63 | 0.21 | 2.91 |
| REF_006 | 50.9 | comedy | standalone | 1st, present/past | 158 | 8 | 2.62 | 5.0 | 54 | 3.67 | 3.12 | 4.4 | 6 | 8.5 | 75 | 96 | 0.24 | 1.498 |
| REF_007 | 88.3 | heartfelt | standalone | 1st, past | 246 | 10 | 2.72 | 6.5 | 47 | 3.49 | 2.92 | 4.9 | 9 | 9.8 | 44 | 62 | 4.0 | 1.448 |
| REF_008 | 62.5 | heartfelt | standalone | 1st, past -> present | 216 | 12 | 3.06 | 7.0 | 40 | 3.85 | 3.48 | 6.9 | 8 | 7.8 | 53 | 72 | 0.49 | 1.954 |
| REF_009 | 75.6 | horror | Part 1 of 2 (REF_010) | 1st, past | 244 | 6 | 1.7 | 6 | 43 | 3.81 | 3.24 | 11.9 | 9 | 8.4 | 56 | 77 | 0.27 | 2.522 |
| REF_010 | 86.2 | horror | Part 2 of 2 (recap of REF_009 0-10.6 s verbatim) | 1st, past -> present | 273 | 6 | 1.74 | 4 | 63 | 3.71 | 3.18 | 14.3 | 9 | 9.6 | 59 | 72 | 0.26 | 1.916 |
| REF_011 | 91.2 | heartfelt-comedy | standalone | 1st, past -> present | 266 | 6 | 2.08 | 6.0 | 45 | 3.56 | 2.93 | 6.8 | 9 | 10.1 | 44 | 48 | 0.44 | 1.267 |
| REF_012 | 83.7 | comedy (adult innuendo, naive narrator) | Part 1 of 4 | 1st, past | 272 | 10 | 3.08 | 7 | 26 | 3.69 | 3.27 | 0.0 | 8 | 10.5 | 52 | 97 | 0.57 | 2.262 |
| REF_013 | 78.1 | comedy (adult innuendo, naive narrator) | Part 2 of 4 (recap 0-30.7 s) | 1st, past -> present | 232 | 10 | 3.18 | 6.0 | 44 | 3.5 | 2.97 | 2.6 | 7 | 11.2 | 45 | 91 | 0.1 | 1.952 |
| REF_015 | 80.2 | comedy (adult innuendo, naive narrator) | Part 3 of 4 (recap 0-31.8 s) | 1st, past | 244 | 10 | 3.14 | 6 | 46 | 3.61 | 3.05 | 1.6 | 6 | 13.4 | 59 | 91 | 0.05 | 1.485 |
| REF_016 | 75.7 | comedy (adult innuendo, naive narrator) | Part 4 of 4 (recap 0-29.6 s) | 1st, past -> present | 229 | 10 | 2.88 | 5.0 | 61 | 3.88 | 3.17 | 0.4 | 7 | 10.8 | 72 | 88 | 3.56 | 1.305 |
| REF_017 | 60.1 | comedy (adult innuendo, absurd) | standalone | 1st, past -> present | 189 | 7 | 2.32 | 5.0 | 56 | 3.77 | 3.15 | 5.8 | 9 | 6.7 | 44 | 90 | 0.14 | 1.203 |
| REF_018 | 33.3 | comedy-horror (innuendo) | standalone (cliffhanger, no part label) | 1st, past | 119 | 8 | 2.22 | 5 | 58 | 3.94 | 3.7 | 0.0 | 8 | 4.2 | 70 | 93 | 1.22 | 1.191 |
| REF_020 | 49.2 | comedy-heartfelt | standalone | 1st, past -> present | 166 | 14 | 4.96 | 6 | 44 | 3.8 | 3.47 | 0.0 | 8 | 6.2 | 47 | 62 | 1.44 | 2.238 |
| REF_021 | 118.4 | comedy (adult innuendo, misread word) with literal reveal | standalone | 1st, past | 427 | 12 | 4.0 | 7.0 | 33 | 4.08 | 3.71 | 0.2 | 12 | 9.9 | 48 | 84 | 1.85 | 5.637 |
| REF_022 | 88.8 | comedy (adult innuendo, naive narrator) | standalone (ends on cut-off) | 1st, present -> past | 313 | 11 | 3.62 | 8 | 26 | 3.87 | 3.6 | 7.0 | 8 | 11.1 | 70 | 95 | 0.2 | 1.366 |

---

## Coverage (honest)

- **Videos:** 20 of 22. REF_014 and REF_019 are missing (age-restricted, not downloaded), and they could change the comedy share.
- **Transcripts:** faster-whisper output only. No human check of every word. Word boundaries are accurate to about ±0.1 s, and whisper tends to compress silences, so inter-sentence pauses read short. The 2.3–2.6 s gaps in REF_013 have no transcribed content, probably the comic sting [uncertain]. Some meme-sting tokens were transcribed under different spellings and were excluded from word counts by pattern matching. A few may have slipped through either way.
- **Beat, twist and dialogue tagging:** one analyst, one pass, no second annotator. Twist % is robust to about ±3% in videos where the reveal is a single line. It is softer in heartfelt videos, where "pivot" and "payoff" can be argued.
- **Visual check:** only 4 of 20 contact sheets were viewed (REF_009, 012, 018, 021). Claims about the opening shot showing the rule literally and the hard cut to black rest on those 4. Typography and caption style were noted only in passing (2–3 word highlighted captions in REF_009, single-word captions in REF_018, none in REF_021).
- **Engagement:** likes are given for context only. Upload order and channel growth confound any "what performs" claim, and n = 20 is too small to separate format effects.
- **Not analysed:** on-screen text content, music choice by mood, shot-to-beat alignment beyond the 4 sheets, and audience comments.
