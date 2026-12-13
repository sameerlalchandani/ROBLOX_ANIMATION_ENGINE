# Typography Findings: Caption System of the 20 Reference Reels

Scope: all 20 references (REF_001 to REF_022, no 014 or 019), 1080x1920. REF_021 has no captions at all; its only text is world-anchored price tags.
Method:
- A text mask (white pixels with min channel >215 and low saturation, or yellow pixels with R>190, G>150, B<110, each next to dark outline pixels) was run on every 4 fps frame inside the band y 0.50 to 0.90. That gives about 59,000 frames.
- Per-frame XOR of the mask gives caption change events. Row profiles give line count, cap height and y centre. Bbox width over time gives the entrance animation.
- Word timings from the transcripts give words per caption and the active-word rule.
- Colours are the median of the fill pixels in the core of the glyphs, after h264 compression.
- Stroke and shadow widths come from 1:1 crops of about 40 frames on light and mid backgrounds.

Confidence tags:
- [observed] means measured directly.
- [inferred] means derived from measurements plus reasoning.
- [uncertain] means a best guess.

Font names are always [uncertain]. The video only shows rendered pixels, so we can match a family's shape but cannot identify the exact font.

---

## 1. There are three caption styles, not one

| Style | Refs | Case | Words on screen | Highlight | Entrance |
|---|---|---|---|---|---|
| A, phrase karaoke, upright caps | 001-010 (A' variant: 011) | UPPERCASE | 1-4 (median 3) | active word in lemon yellow | none (hard swap) |
| B, phrase karaoke, italic lowercase | 012, 013, 015, 016, 017 | lowercase | 1-4 (median 3) | active word yellow (gold in 012) | none (hard swap) |
| C, one word at a time | 018, 020, 022 | lowercase | exactly 1 | none (all white) | elastic pop |
| none | 021 | - | - | - | - |

What is visible: in a given video, every spoken word appears on screen in sync with the voice, in the lower-middle of the frame. Caption coverage is 92-100% of runtime in 001-017. [observed]

How it works:
- Styles A and B are the same mechanism: the transcript is chunked into short phrases and the currently spoken word turns yellow.
- Style C shows one word per caption and lets motion carry the emphasis instead of colour. [observed]

Why it works:
- Viewers watch reels muted or half-attending. A 3-word chunk can be read in one fixation, about 250 ms, so the eye returns to the picture before the next swap.
- The moving yellow word acts as a reading pointer. It ties the caption to the voice and keeps the eye from drifting off the frame.
- Style C trades readability of phrases for kinetic energy. Its rate is about 5 events per second, so each word lands like a beat. [inferred]

How to reproduce:
- Add a `style` field to caption presets, with values `phraseKaraoke` and `singleWordPop`.
- Our current preset is closest to style C in weight and stroke, and to A and B in highlighting. Neither matches exactly. See section 11.

---

## 2. Position and size

| Measure | Style A | Style A' (011) | Style B | Style C | Confidence |
|---|---|---|---|---|---|
| Cap height (A) or x-height (B, C) in px at 1920 h | 60-61 px (REF_008: 54) | 54 px cap | x-height 42-43, ascender 56-57 | x-height 40-45 (REF_020: 51) | observed |
| As a fraction of frame height | 0.031-0.032 | 0.028 | x-height 0.022 | x-height 0.021-0.027 | observed |
| Implied font size (px) | about 84 (cap height ≈ 0.72 em) | about 75 | about 80 (x-height ≈ 0.53 em) | about 80-85 | inferred |
| Vertical centre (fraction of H) | 0.776-0.780 (001, 002, 005: 0.722-0.729) | 0.78 | 0.78 | 0.779 | observed |
| Horizontal | centred on x = 0.5; line width 30-75% of W | centred | centred | centred | observed |
| Two-line pitch | 77 px (1.28 x cap height) | 89 px | rarely two lines | never | observed |
| Share of two-line captions | 4-25% per video | about 15% | under 5% | 0% | observed |
| Max line width before wrap | about 0.80 W | about 0.80 W | about 0.80 W | n/a | inferred |

Why y ≈ 0.78:
- In a 9:16 frame the face sits at 0.33-0.45 H (see CAMERA_FINDINGS).
- y 0.78 sits on the subject's torso or in the foreground, never on the eyes.
- It stays above the bottom 0.12-0.15 H that the platform UI covers (caption bar, buttons).
- The three refs that sit at 0.72 are all early in the creator's catalogue. This suggests the position was later moved down for a cleaner face area. [inferred]

How to reproduce:
- `baselineY` should be the text block centre at 0.775 H, not the baseline. The current engine value of 0.78 used as a baseline sits about 0.02 H too low for a 3-word block.
- Font size: about 84 px for an uppercase grotesk, or about 80 px for lowercase rounded.
- Wrap at 0.80 W. Two-line leading should be 1.28 x cap height, about 1.15 em.

---

## 3. Colour

| Element | Hex (median, compressed video) | Refs | Confidence |
|---|---|---|---|
| Base fill | #fcf9fc to #ffffff (pure white after compression) | all | observed |
| Highlight, style A | #f3ff1a (range #f3ff12 to #f6ff12; REF_006 #f5ff0d) | 001-010 | observed |
| Highlight, style A' | #f1e310 (warmer yellow) | 011 | observed |
| Highlight, style B | #f4ff0b to #f6ff0b; REF_012 is golden #eccb17 | 012-017 | observed |
| Stroke and shadow | near-black #0a0a0a to #161616 | all | observed |
| Style C | white only, no highlight | 018, 020, 022 | observed |

Notes:
- The highlight is a green-leaning lemon yellow (G channel 255 > R 243). Our current #f8ec0b is warmer and orange-leaning; it matches only the REF_011 variant. [observed]
- No caption ever uses a third colour, such as red for danger words or green for money. The palette is strictly two colours. [observed]

---

## 4. Stroke and shadow

Style A (001-010) [observed, measured at 1:1 on light ground, e.g. REF_006 1.0 s]:
- Thin dark outline of 2-3 px, about 3-4% of font size.
- A soft dark drop shadow behind it: offset about 0-2 px down, blur about 6-10 px, alpha about 0.5-0.6.
- On a bright floor the letters stay readable because of the soft halo, not because of the outline.

Style A' (011) [observed]:
- Chunky black stroke of about 5 px.
- A hard drop shadow (no blur), offset 5-6 px down-right, solid black.

Style B (012-017) [observed]:
- Black stroke 6-7 px, about 8% of font size, joined round.
- A hard shadow 4-5 px straight down with little blur, so the stroke looks thicker at the bottom.

Style C (018, 020, 022) [observed]:
- Black stroke 7-8 px, about 9-10% of font size.
- A soft drop shadow: blur about 10-12 px, offset about 3-4 px down, alpha about 0.6.

How to reproduce on the canvas:
- Draw the shadow pass first. Set `ctx.shadowColor` = rgba(0,0,0,a), `shadowBlur`, `shadowOffsetY`, and fill the text plus a stroke.
- Then draw `strokeText` with `lineJoin = 'round'` and `lineWidth` = 2 x the desired outer stroke (a canvas stroke is centred on the outline).
- Then draw `fillText`.
- Per style, as (outer stroke % of font size, shadow blur px, shadow offset px, shadow alpha):
  - A: (3.5%, 8, 1, 0.55)
  - A': (6%, 0, (5, 5), 1.0)
  - B: (8%, 1, 4, 0.9)
  - C: (9.5%, 11, 3, 0.6)
- Our current 16% of size (16% lineWidth, so 8% outer) is right for B and C but far too heavy for A.

---

## 5. Words per caption and phrase duration

| Measure | Styles A/B (001-017) | Style C (018, 020, 022) | Confidence |
|---|---|---|---|
| Words per caption, median | 3 | 1 | observed (transcript alignment) |
| Distribution | 1: ~12%, 2: ~22%, 3: ~40%, 4: ~20%, 5+: ~6% | 1: 100% | observed |
| Caption on-screen time, median | 0.63-0.82 s (P25 0.40-0.67, P75 0.84-1.00) | 0.17-0.20 s | observed |
| Gap between captions | 0 frames (back-to-back) | about 1-2 frames blank | observed |
| Speech rate | 3.0-4.0 words/s (median 3.24) | same | observed |

Chunking rule (inferred from transcript alignment):
- Break at punctuation and clause boundaries first.
- Otherwise break at 3 words.
- Never leave a 1-word orphan, except for emphatic single words (names, numbers, "BUT", "NEVER").
- Numbers and short function words stay attached to their noun ("GTA 6 NEVER", where "6" is not split from "GTA").

How to reproduce: chunk to max 4 words, target 3, and max 0.8 W wide. The phrase ends at the last word's end time. The next phrase starts at its first word's start time. Fill silence by holding the previous phrase until the next one starts, unless the gap is longer than 0.6 s.

---

## 6. Highlight rule: active-word karaoke

What is visible: in A and B, one word of the phrase is yellow, and the yellow moves left to right word by word. [observed]
- Frame-stepped in REF_001: "IN" yellow at 0.00 s, "THIS" at 0.18 s, "WORLD" at 0.34 s.
- Each step coincides with the transcript word onset, with a lead of 0 to 0.1 s.
- Checked the same way in REF_006, REF_012 and REF_016 (see "except **me** I" in REF_016 at 3.5 s).

What it is not:
- It is not a semantic keyword highlight. Function words ("THIS", "THE") also turn yellow when spoken.
- Words that have already been spoken return to white, so it is not a progressive fill. [observed]

Why it works: the eye tracks one moving coloured element in an otherwise static block. This gives lip-sync-like voice anchoring at no animation cost. [inferred]

How to reproduce:
- `highlight = 'activeWord'`.
- For each word w in the phrase, colour is highlight when `t ∈ [w.start - 0.05, nextWord.start - 0.05)`, otherwise white.
- No transition: hard colour swap, no scale change on the active word (measured bbox width change under 1%). [observed]
- Keep the engine's current manual `highlightWords` as a separate mode for semantic emphasis. The references do not use it, but it costs nothing to keep.

---

## 7. Entrance and exit animation

Styles A, A' and B: no entrance [observed].
- Bbox width is constant from the first frame the caption appears.
- No fade, no slide, no scale.
- Phrase swaps are hard cuts on a frame boundary. Exit is also instant.

Style C: elastic pop [observed, from frame-stepped bbox width at native fps].
- Frames analysed: REF_018 frames 72-80 and REF_022 frames 175-190.
- Scale path: 0.40 at frame 0, then 1.27-1.35 peak at about 0.05 s, then 0.88 at about 0.10 s, then 1.05 at about 0.15 s, then 1.00 by about 0.20-0.25 s.
- Across all style C events: pop max median 1.19-1.32, pop min 0.74-0.86. A clear overshoot appears on 54-67% of words; the rest are short words where the 4 fps sampling missed the peak.
- Exit: instant, followed by 1-2 blank frames before the next word.
- No rotation and no y offset. The anchor is the centre of the word.

How to reproduce style C:
- Use a damped spring on scale: from 0.4 to 1.0, stiffness about 600, damping ratio about 0.35, which settles in about 0.22 s.
- Or use keyframes: [0: 0.40, 0.05 s: 1.30, 0.10 s: 0.88, 0.15 s: 1.05, 0.22 s: 1.00].
- Alpha goes from 0 to 1 within the first 0.03 s.
- Our current pop (0.82 to 1.0 over 0.12 s with no overshoot) is too timid for C and should not be applied at all for A and B.

---

## 8. Captions versus cuts

Measured on every caption change event and every cut in 001-017 [observed]:
- About 2.2 caption phrases per shot (median; per-video 1.5-4.0), which is about 0.45 cuts per phrase. Style C runs 5.6-9.6 words per shot.
- Only 20-39% of cuts coincide (within 2 frames) with a caption change. The random baseline for these caption rates is 16-25%, so alignment is only slight.
- Captions run continuously across cuts. Caption timing is driven by the voice and the cut is driven by the picture. The two layers are independent.
- Captions are never repositioned per shot. y is constant for the whole video, even when a face would be lower in frame. Instead, framing keeps faces above about 0.6 H. [observed]
- The caption is never hidden for a shot, except on black end cards (008, 018, 020) and title or transition frames. [observed]

How to reproduce: schedule captions from the transcript only. Do not snap them to cuts. The camera director is responsible for keeping faces above y 0.62.

---

## 9. Other on-screen text

| Type | Where | Look | Confidence |
|---|---|---|---|
| Creator watermark | all refs, top-left at about (0.03 W, 0.02 H), about 40 px tall, semi-transparent white | creator's own mark: do not reproduce; use our own or none | observed |
| World price tags | REF_021 | black rounded rect, about 85% opacity, white regular sans, anchored to a building in screen space (moves with the camera) | observed |
| Game HUD props | REF_008 health bars, REF_002 battery icons, REF_001 glowing counters, REF_003 floating numbers | diegetic Roblox-like UI billboards in 3D space | observed |
| Signs and props | ON AIR, BUY, GAME ZONE, "NO STORKING", a misspelt alarm sign | textures on world geometry, often a joke beat with an insert shot | observed |
| CTA | REF_009 end: a "follow for part" phrase in the normal caption style | same as captions, no special design | observed |
| Scratched or handwritten text | REF_010 "DON'T SLEEP" | texture in world, shown as an insert | observed |
| Titles or lower thirds | none in any ref | - | observed |

---

## 10. Font identification (all [uncertain])

- Style A: a geometric grotesk at ExtraBold or Black weight. It has a wide "G", a flat-sided "A", square-ish counters and a tall cap height. The closest open fonts are Montserrat ExtraBold or Black, or Poppins ExtraBold.
- Style A': chunkier and slightly condensed. Possibly Luckiest Guy-like or Montserrat Black with a heavier stroke.
- Style B: an ExtraBold Italic with a single-storey "a", round dots and a true italic. Montserrat ExtraBold Italic or Poppins ExtraBold Italic match the shapes.
- Style C: a rounded geometric Bold. It has a double-storey "e", a round "m" and a tall x-height. The closest are Poppins Bold or SemiBold, or Nunito Black.

Segoe UI Black (our current font) is narrower with humanist forms. It reads as Windows UI rather than as a reel caption. Use a bundled open font (OFL) so renders are identical on every machine.

---

## 11. Engine gaps (typography)

1. Caption mode switch: `phraseKaraoke` versus `singleWordPop`. Currently there is only manual highlighting plus one pop.
2. Active-word highlight driven by word timestamps (karaoke). Currently highlighted words are static per phrase.
3. Automatic chunker from word-timed transcript: target 3 words, max 4, max 0.8 W, punctuation-first.
4. Per-style stroke width. The current 16% lineWidth is fixed. A needs about 7% lineWidth (3.5% outer); B needs 16%; C needs 19%.
5. Shadow pass with blur and offset, both soft (A, C) and hard (A', B). Currently none.
6. Highlight colour default #f3ff1a (lemon). Keep #f8ec0b only as an A' variant.
7. Entrance per style: none for A and B; elastic overshoot for C (0.4 → 1.3 → 0.88 → 1.05 → 1.0 in 0.22 s). The current 0.82→1/0.12 s matches neither.
8. Position as block centre at 0.775 H, plus two-line leading of 1.15 em. Currently the value is a baseline at 0.78.
9. Italic and lowercase transform per preset (style B).
10. Bundle OFL fonts (Montserrat ExtraBold/Black plus Italic, Poppins Bold) instead of a system font.
11. World-anchored label component, such as a price-tag billboard (rounded rect plus text) that follows a 3D anchor. Not part of the caption canvas.
12. Optional custom watermark slot in the top-left. Never use the creator's mark.
