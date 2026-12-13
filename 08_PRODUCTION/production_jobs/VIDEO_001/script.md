# VIDEO_001 — Best Singer in Town

Runtime target: 50 s | Estimate: 48–52 s (143 words at 3.25 wps, plus one reveal pause and reaction holds) | Words of direct speech: 19 (13%)

Cast:
- CHAR_001 Theo (kid narrator)
- CHAR_003 Dev (dad, "tallest man in town")
- CHAR_002 Ruth (grandma)
- CHAR_005 Mayor Bramble (knee-high)
- generated townsfolk

Scenes:
- S1 street, day
- S2 living room, evening
- S3 talent show stage (studio with crowd rows)

## Emotional arc
curious (the rule) → amused (the mayor) → proud (honest dad) → confident (Theo believes) → dread (silence) → shock (the box) → bittersweet laugh (the button)

## Script
| # | Scene | Speaker | Line | Visual (what we see) | Emotion | Highlight |
|---|---|---|---|---|---|---|
| 1 | S1 | NARRATOR | In this town, every time you tell a lie, you shrink one inch. | street axis, then a townsperson mid-sentence going *pop*, one inch shorter | curious | shrink |
| 2 | S1 | NARRATOR | Most grown-ups are about this tall. | group of chest-high adults next to kids their size | amused | tall |
| 3 | S1 | NARRATOR | Our mayor is this tall. | snap zoom down to the knee-high mayor, waving | amused | mayor |
| 4 | S1 | CHAR_005 | I have never told a lie in my life! | low close-up on the mayor, beaming; *pop*, he shrinks | smug → shocked | never |
| 5 | S1 | NARRATOR | My dad is the tallest man in town. | low angle on Dev at the porch, towering (waist up: feet never shown) | proud | tallest |
| 6 | S1 | NARRATOR | He has never told a single lie. | Theo looks up at Dev, Dev nods solemnly | proud | never |
| 7 | S2 | NARRATOR | Not about the bills. Not about the cookie jar. | living room: Dev on the sofa, crumbs; Theo side-eyes | amused | cookie |
| 8 | S2 | NARRATOR | Not even about Grandma's fish pudding. | Ruth presents a wobbling dish, proud | amused | pudding |
| 9 | S2 | NARRATOR | He told her it tasted like a wet sock. | Ruth's face falls to furious; Dev shrugs, honest | comic | sock |
| 10 | S2 | NARRATOR | So when Dad says something nice, you know it's true. | Theo, hopeful, close | sincere | true |
| 11 | S2 | NARRATOR | Every night, I sing him my song. | Theo sings, arms up, eyes shut; Ruth covers her ears behind | joy | sing |
| 12 | S2 | CHAR_003 | Best singer in town, buddy. | Dev on the sofa (waist up), warm smile, a thumbs-up gesture | warm | best |
| 13 | S2 | NARRATOR | Dad doesn't lie. So I must be incredible. | Theo beaming, sparkle eyes | confident | incredible |
| 14 | S3 | NARRATOR | Tonight, I sang at the town talent show. | stage, Theo at the mark, crowd rows facing him | excited | talent |
| 15 | S3 | NARRATOR | The whole town came. Total silence. | wide over the crowd: stone faces, one cough | dread | silence |
| 16 | S3 | NARRATOR | Even the mayor said it was wonderful. | the mayor in the front row claps; *pop*, he shrinks again | comic | wonderful |
| 17 | S3 | NARRATOR | I looked down at Dad. [PAUSE] | Theo's face turns; hold on Dev's smiling face in the crowd | uneasy | Dad |
| 18 | S3 | NARRATOR | He was standing on a box. | the camera tilts from Dev's face down to an old wooden crate under his feet | shock | box |
| 19 | S3 | NARRATOR | A very, very old box. | insert on the crate: worn, dented, "8 YRS" scratched on it | shock | old |
| 20 | S3 | CHAR_003 | Best singer in town, buddy. | Dev, sweating, thumbs-up; *pop*, he shrinks one more inch. Cut to Theo's flat stare. End. | bittersweet | best |

## Plants and payoffs
- Plant (lines 5–6, 12): Dev is always framed waist-up and "never lies". Payoff (lines 18–19): we finally see his feet, on the box.
- Plant (line 4): the shrink *pop* is the rule's sound. Payoff (lines 16, 20): the same pop exposes the lie with no words needed.
- Plant (line 11): Ruth covers her ears. Payoff (line 15): the silence; the audience already knew.

## Production notes
- The voice starts on frame 1. Line 1 is 13 words, slightly over the reference median of 10, but it states the rule and its mechanic in one go.
- The shrink is a 0.25 s scale step with a pop SFX and a tiny camera bump. It is the video's recurring audio-visual sting, and ours alone.
- Dev's box is hidden in S1 and S2 by framing (waist up, low angles, the sofa). This is checked in QA: no S1 or S2 shot may show Dev's feet.
- New engine bits needed:
  - timed character scale ("shrink")
  - `crate` and `dish` props
  - a crowd height range
  - a thumbs-up clip
  - a stage set on the studio template
