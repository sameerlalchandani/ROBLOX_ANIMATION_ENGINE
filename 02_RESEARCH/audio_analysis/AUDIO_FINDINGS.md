# Audio Findings: reference set REF_001–REF_022 (20 videos)

Scope: speech rate, pauses, speech coverage, the music bed and its level under the voice, sound effects, loudness, voice character, and concrete targets for our mixer. Principles and numbers only. **Do not reuse any reference audio, music, voice or the recurring comic sting.** Per-video numbers are in `audio_metrics.csv` (same folder).

Tags: **[measured]** computed from audio, word timestamps or the catalogue. **[observed]** seen in spectrograms or transcripts. **[inferred]** follows from the measurements. **[uncertain]** weak evidence.

## Method

- **Inputs:** 16 kHz mono WAV per video (`extracted_audio/`), faster-whisper word timestamps, and catalogue loudness (integrated LUFS, LRA and true peak, measured earlier on the original 44.1 kHz stereo).
- **Speech mask:** the union of word intervals. Tokens of the recurring comic vocal sting (transcribed as hush, huss, push, puss or wuss) are tracked separately and excluded from narration counts.
- **Gap mask (music/SFX only):** frames at least 0.15 s from any word, in runs of at least 0.2 s. These gaps are short: 0.2–6.4 s per video, about 1.2 s typical. Bed numbers rest on that thin sample. See Coverage.
- **Levels:** K-weighted (BS.1770 filters re-derived for 16 kHz), 25 ms frames at a 10 ms hop, using medians to resist SFX spikes. Bands: <150 Hz, 150–300 Hz, 300–1 kHz, 1–3.4 kHz and 3.4–7.9 kHz. As a sanity check, whole-file K-level on the mono 16 kHz WAV is about −17.5, against catalogue −14.2 LUFS on stereo. The roughly 3 dB offset is the expected stereo-sum term, so relative numbers are valid.
- **Pitch:** librosa.pyin (80–700 Hz) on the first 12 s of narration after a 90 Hz high-pass. The music bed adds octave errors, so per-video **medians and IQRs** are reliable but p10 and p90 are not.
- **SFX candidates:** onset-strength peaks above mean + 3σ that are more than 80 ms from any word start. Also checked: whether these land on shot cuts more often than chance.
- **Spot checks:** four spectrograms were inspected by eye (REF_003 0–20 s, REF_013 15–35 s, REF_018 20–33 s, REF_021 55–85 s).

---

## 1. Headline numbers (n = 20)

| Metric | Median | IQR (p25–p75) | Range | Tag |
|---|---|---|---|---|
| Integrated loudness (catalogue) | −14.15 LUFS | −14.2 to −14.1 | −14.5 to −14.1 | [measured] |
| True peak (catalogue) | −0.4 dBTP | −0.7 to −0.2 | −1.0 to +0.3 | [measured] |
| Loudness range (catalogue) | 3.1 LU | 2.2–3.7 | 1.5–4.8 | [measured] |
| Speech rate while talking | 3.79 wps | 3.67–3.87 | 3.49–4.08 | [measured] |
| Gross speech rate | 3.23 wps | 3.15–3.51 | 2.92–3.71 | [measured] |
| Sentence-end pause (ASR word gaps) | 0.29 s | 0.27–0.30 (per-video medians) | 0.24–0.36; p90 0.40 | [measured] |
| Sentence-end pause (energy below bed + 4 dB) | 0.15 s | 0.13–0.18 | 0.05–0.32 | [measured] |
| Comma pause (ASR) | 0.21 s | 0.19–0.23 | 0.11–0.31 | [measured] |
| Pauses ≥0.6 s per video | 1 | 0–2 | 0–4 (each 0.6–2.6 s long) | [measured] |
| Speech coverage, raw word time | 77.7% | 75.4–81.5% | 68.2–91.2% | [measured] |
| Speech coverage, gaps <0.3 s bridged | 88.1% | 84.6–90.6% | 78.7–96.4% | [measured] |
| Voice onset after frame 0 | 0.085 s | 0.08–0.10 | 0.07–0.13 | [measured] |
| Silence after the last word | 0.31 s | 0.20–0.57 | 0.05–4.0 | [measured] |
| Gap level below speech level (K-weighted, full band) | 6.1 dB | 3.3–7.2 | −6.4 to 11.7 (n = 19) | [measured] |
| Gap level below speech, 1–3.4 kHz band | 7.5 dB | 3.9–11.3 | −13.3 to 14.2 | [measured] |
| Gap level below speech, <150 Hz | 1.6 dB | −1.6 to 7.2 | −7 to 28.9 | [measured] |
| Long clean music-only gaps (≥0.8 s) vs speech | −6.9, −8.6 (REF_007), −8.2, −9.3 (REF_016) | n/a | n/a | [measured] |
| Low-band "duck" (bed level in gaps minus during speech) | −1.1 dB | −3.9 to +0.8 | −21 to +5.5 | [measured] |
| Off-word transients per 10 s (SFX upper bound) | 2.7 | 2.4–3.1 | 1.5–4.8 | [measured, uncertain meaning] |
| Narrator f0, per-video median | 218 Hz | 200–233 Hz | 147–288 Hz | [measured] |
| Narrator f0, within-video IQR (typical) | 170–282 Hz (about 9 semitones) | n/a | n/a | [measured] |
| Music bed tempo estimate | 120 BPM | 115–128 | 102–143 | [uncertain] |

---

## 2. Speech rate and pauses

**[measured]** Narration runs at **3.8 words per second while talking** (about 227 wpm). Including pauses it is **3.2–3.3 wps**. The spread across videos is narrow (IQR 0.2 wps), so the creator holds one pace whatever the genre. Horror and heartfelt are not slower. REF_003 (horror) is among the fastest at 4.06.

**[measured] Pauses are short and uniform.** Whisper word gaps at full stops have a median of 0.29 s (p90 0.40 s), and at commas 0.21 s. The energy-based measure, which counts only time where the voice band falls to bed level, gives about 0.15 s. So of the roughly 0.3 s between sentences, only about half is true voice silence. The rest is word onset and offset [inferred]. Whisper tends to shorten gaps, so 0.3 s is the safer target than 0.15 s.

**[measured] Long pauses are rare and purposeful.** There is a median of 1 pause of 0.6 s or more per video (max 4). They last 0.6–2.6 s and sit right before a reveal or punch line, or hold a comic sting (examples in `STORY_FINDINGS.md` §8). The music bed never stops during them.

**[measured] Speech coverage is high.** Words cover 78% of runtime (88% when gaps under 0.3 s are bridged). The only real non-speech stretches are the sting moments and some end tails (REF_007 4.0 s, REF_016 3.6 s).

---

## 3. Music bed

**[observed]** The spectrograms show a **continuous music bed under all narration**. It has sustained tonal partials (horizontal lines in the 64–1000 Hz range) and, in REF_003, a sustained sub-bass drone at about 40 Hz plus a tone around 100 Hz. The bed changes under the story: REF_003 drops its bass layer around 7–10 s and again around 14 s.

**[measured]** In every video the low band (<150 Hz) stays within 12 dB of its median in 92–100% of 1 s windows. **No video has a near-silence of 0.25 s or more** (full band 25 dB below speech level). There is **no dead air** anywhere in the set.

**Level under voice [measured, with caveats]:**
- In the short gaps between phrases, the overall K-weighted level is a median **6 dB below** the level during speech. Those gaps still hold voice reverb tails, breaths and any SFX, so 6 dB understates how far the bed sits below the voice.
- In the few **clean, long music-only gaps** (REF_007, REF_016; 1.4–4 s), the bed sits **7–9 dB below** speech level. That is the best single estimate of a plain bed under the voice. **Voice-to-music ratio is about +7 to +9 dB, K-weighted.** [inferred]
- By band, the bed is **bass-weighted**. Below 150 Hz the gap level is only about 1.6 dB under speech frames (the sub-bass comes from the music, not the voice). At 300–1000 Hz it is 5.3 dB under, and at 1–3.4 kHz 7.5 dB under (IQR 3.9–11.3). The voice owns the presence band and the music owns the lows. [measured]

**Ducking [measured]:** below 150 Hz, where the young voice contributes little, the bed is just as loud during speech as in gaps (median −1.1 dB difference, IQR −3.9 to +0.8). **There is no measurable sidechain duck.** Either the bed is mixed statically under the voice, or any duck is too slow to recover inside the roughly 0.3 s gaps [inferred]. The large negative outliers (REF_015 −21 dB, REF_005 −12 dB, REF_001 −9 dB) come from fewer than 0.5 s of gap sample landing on bed changes. They are not a duck. [uncertain]

**Swells [measured]:** where the narration stops for a deliberate beat, the level often **comes up**:
- Sting or held moments in REF_013 sit 1.4–1.5 dB below speech.
- End tails: REF_021 0.8 dB below, REF_016 1.0 dB below, REF_020 2.9 dB below.
- REF_018's final cliff sits **5.7 dB above** speech. The spectrogram shows a broadband crowd-gasp-like burst plus a low hit at about 31 s, then a cut.

Pattern: bed at about −8 dB under the voice, filling up to about −3 to 0 dB in deliberate pauses and end buttons, with a louder hit only on the final cliff. [inferred]

**Tempo [uncertain]:** beat tracking reads 102–143 BPM (median 120). Ambient pads with weak percussion make this unreliable.

---

## 4. Sound effects

**[measured]** Candidate transients not on word starts run at **2.7 per 10 s** (IQR 2.4–3.1). This is an **upper bound**, because music hits are counted too. Horror and short comedy are highest (REF_009 4.2, REF_018 4.8, REF_012 3.7). Heartfelt is lowest (REF_005 1.5, REF_007 1.8).

**[measured] SFX are not tied to cuts.** 12.5% of candidate transients fall within ±0.12 s of a shot cut, against about 13.5% expected by chance. **The references do not put a whoosh on every cut.** Sound follows story events, not edits. [inferred]

**[observed] Story-literal SFX.** Transcripts narrate sounds that the visuals show (knock ×3, a creaking door, a phone buzz, thunder, sirens, a whistle). The narration often names the sound right before or as it plays.

**[measured] Recurring comic vocal sting.** It appears in 7/20 videos (REF_007, 011, 012, 015, 016, 021, 022), and REF_013's untranscribed 2.3–2.6 s gaps probably hold it too [uncertain].
- 1.2–4.0 s of sting per video, in 2–20 bursts.
- Played at about voice level (−5.5 to +3.8 dB relative to speech, median about −0.4 dB).
- Pitched well above the narrator (f0 about 350–530 Hz against about 220 Hz).
- It works as a **channel-signature audio motif**: the same sound marks the same implied off-screen event in every video and in the hashtags. We should build **our own** recurring motif. This one must not be reused.

---

## 5. Loudness

**[measured]** All 20 videos are mastered to **−14.1 to −14.5 LUFS integrated** (the streaming norm). True peaks are −1.0 to +0.3 dBTP, and 4 videos peak at 0.0 dBTP or above (REF_011, REF_018, REF_020 at 0.0; REF_021 at +0.3). These are slightly hot and probably limiter overs after encoding [inferred]. **LRA is 1.5–4.8 LU (median 3.1):** a dense, heavily compressed, phone-speaker mix.

**[measured]** On the mono 16 kHz WAV, the median speech-frame K-level (about −17.0) is about 0.5 dB above whole-file integrated (about −17.5). **The voice defines program loudness.** The bed and SFX sit under it except at stings and the final hit.

---

## 6. Voice character

**[measured]** Narrator f0 is about **218 Hz** (median of per-video medians; IQR 200–233 Hz). Within a video the IQR runs about 170–282 Hz, roughly 9 semitones, which means animated, sing-song delivery. For reference: adult male speech is typically about 85–155 Hz, adult female about 165–255 Hz and children about 250–400 Hz. The set is consistent with a **young, light, boyish narrator** [inferred]. Gender and source (human or synthetic) cannot be determined from pitch alone [uncertain].

**[measured]** The two horror parts (REF_009/010) sit about 6 semitones lower (147–153 Hz). That is either a different voice or a deliberately lower, darker read for horror [uncertain]. REF_011 is the highest at 288 Hz.

**[uncertain]** A doorway line from a character in REF_009 measured about 375 Hz against about 150 Hz for that video's narration. That suggests a processed or whispered character voice for dialogue, but it is a single 2.3 s sample.

**[observed]** Delivery is deadpan and fast, with clipped fragments. Onomatopoeia is spoken by the narrator ("knock, knock, knock").

---

## 7. Mixer targets for our engine

These are derived from the measurements above. Where the references give no clear answer, the target is a conservative pick and is tagged [inferred].

| Parameter | Target | Basis |
|---|---|---|
| Master loudness | **−14 LUFS integrated** (±0.5) | Refs −14.1 to −14.5 [measured] |
| True peak | **≤ −1.0 dBTP** | Refs reach +0.3. We stay safe for re-encode [inferred] |
| Loudness range | **2–4 LU** | Refs median 3.1 [measured] |
| Voice | Program loudness reference; compress so short-term voice varies ≤3 LU | Speech frames ≈ integrated level [measured] |
| Voice onset | **0.00–0.10 s** (frame 1–3) | Refs 0.07–0.13 s [measured] |
| Speech rate | **3.8 wps while talking; 3.25 wps gross** (TTS rate setting about 225 wpm) | [measured] |
| Sentence pause | **0.30 s** (range 0.25–0.35) | ASR 0.29 median, p90 0.40 [measured] |
| Comma pause | **0.20 s** (0.15–0.25) | ASR 0.21 [measured] |
| Dramatic pause | **0.6–1.5 s, 1–2 per video**, placed right before the reveal or punch line, never silent (bed or sting fills it) | Median 1, max 4, 0.6–2.6 s [measured] |
| Speech coverage | **75–85% words; ≥85% bridged** | 77.7% / 88.1% [measured] |
| Music bed | Continuous from 0.0 s to the end; no silent gaps ≥0.25 s | No drop-outs in 20/20 [measured] |
| Bed level under voice | **−8 dB K-weighted** relative to voice (range −6 to −10) | Clean long gaps −7 to −9 dB [measured] |
| Bed EQ | Keep lows full; **2–4 dB dip at 1–4 kHz** under the voice | Bed 7.5 dB below voice in 1–3.4 kHz, only 1.6 dB below <150 Hz [measured] |
| Duck depth | **2–3 dB sidechain**, attack 10–20 ms, release 250–400 ms (or static bed) | Refs show no measurable duck (−1.1 dB median) [measured]; a light duck protects TTS intelligibility [inferred] |
| Bed swell in deliberate pauses / end button | Rise to **−3 to 0 dB** relative to voice | REF_013/016/020/021 tails and holds [measured] |
| Final cliff hit | Up to **+3 to +5 dB** over voice for ≤1 s (limiter-guarded), then cut | REF_018 +5.7 dB [measured, n = 1] |
| Story SFX density | **2 per 10 s** default; heartfelt 1–2; horror or short comedy 3–4 | 2.7/10 s upper bound; 1.5–4.8 range [measured, uncertain] |
| SFX placement | On narrated actions and on-screen events, **not on every cut** | 12.5% on-cut vs 13.5% chance [measured] |
| Signature sting (our own) | 1–3 uses per video, ≤4 s total, about 0 dB relative to voice, pitched above the narrator | Comic sting in 7/20 [measured]; content must be original |
| Tail after last word | **0.3–0.5 s**, or a 1–4 s music button | Median 0.31 s [measured] |
| Narrator voice | Young or light timbre, f0 about **200–240 Hz**, about 9 semitones of within-line movement; lower read (about 150 Hz) for horror | [measured / inferred] |

---

## 8. Per-video audio metrics

ASR = whisper word-gap measure. Energy = time the 300–3400 Hz band falls to the bed level. "Gap below speech" = how much quieter the speech-free frames are than speech frames (a positive number means quieter). Long-gap level is listed only where gaps of 0.8 s or more exist. Low-band duck = bed level in gaps minus during speech (negative = louder during speech). REF_002 has no qualifying gaps.

| Ref | wps | Sent pause med s (ASR) | Sent pause p90 s | Sent pause med s (energy) | Comma pause s | Pauses ≥0.6 s | Coverage raw % | Coverage bridged % | LUFS | LRA | TP dBFS | Gap below speech dB (K) | Gap below speech 1–3.4 kHz dB | Gap below speech <150 Hz dB | Low-band duck dB | Long-gap level rel. speech dB | Off-word transients /10 s | f0 med Hz | f0 Q1 | f0 Q3 | Meme-sting s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| REF_001 | 3.73 | 0.24 | 0.34 | 0.18 | 0.2 | 0 | 88.8 | 96.1 | -14.2 | 2.7 | -0.9 | 11.7 | 14.2 | 10.1 | -8.9 |  | 2.55 | 226 | 184 | 291 | 0 |
| REF_002 | 3.63 | 0.27 | 0.34 | 0.05 | 0.22 | 0 | 91.2 | 96.4 | -14.1 | 2.5 | -0.8 | None | None | None | None |  | 3.07 | 214 | 171 | 263 | 0 |
| REF_003 | 4.06 | 0.34 | 0.5 | 0.32 | 0.23 | 3 | 69.4 | 78.7 | -14.3 | 2.9 | -0.2 | 6.3 | 12.2 | 1.6 | -1.2 |  | 2.64 | 186 | 148 | 241 | 0 |
| REF_004 | 3.82 | 0.28 | 0.42 | 0.13 | 0.31 | 4 | 74.0 | 82.3 | -14.2 | 3.7 | -0.6 | 3.3 | 4.7 | -2.6 | 4.4 |  | 2.6 | 201 | 144 | 285 | 0 |
| REF_005 | 3.98 | 0.32 | 0.38 | 0.24 | 0.21 | 0 | 81.5 | 89.8 | -14.1 | 3.3 | -0.4 | 6.4 | 14.2 | 16.8 | -12.1 |  | 1.51 | 206 | 166 | 248 | 0 |
| REF_006 | 3.67 | 0.36 | 0.5 | 0.14 | 0.18 | 1 | 77.9 | 84.4 | -14.1 | 1.5 | -1.0 | 3.0 | 3.9 | 7.2 | 4.4 |  | 3.14 | 248 | 206 | 296 | 0 |
| REF_007 | 3.49 | 0.27 | 0.36 | 0.16 | 0.16 | 1 | 76.2 | 87.4 | -14.1 | 4.4 | -0.4 | 8.1 | 9.2 | 4.5 | -1.0 | -6.9;-8.6 | 1.81 | 226 | 189 | 282 | 3.97 |
| REF_008 | 3.85 | 0.28 | 0.42 | 0.15 | 0.22 | 1 | 79.3 | 89.7 | -14.2 | 3.5 | -0.8 | 5.8 | 8.5 | 9.7 | -2.7 |  | 2.4 | 232 | 169 | 287 | 0 |
| REF_009 | 3.81 | 0.32 | 0.42 | 0.2 | 0.26 | 2 | 75.4 | 84.6 | -14.5 | 4.8 | -0.5 | 2.3 | 1.8 | -1.4 | 2.5 |  | 4.23 | 153 | 126 | 200 | 0 |
| REF_010 | 3.71 | 0.32 | 0.42 | 0.2 | 0.24 | 0 | 74.6 | 85.3 | -14.4 | 4.1 | -0.4 | 8.6 | 13.9 | 5.3 | -0.6 |  | 2.32 | 147 | 121 | 183 | 0 |
| REF_011 | 3.56 | 0.3 | 0.42 | 0.13 | 0.28 | 2 | 75.9 | 86.1 | -14.2 | 3.9 | -0.0 | 7.1 | 10.2 | -0.2 | -2.3 |  | 3.51 | 288 | 281 | 360 | 2.69 |
| REF_012 | 3.69 | 0.28 | 0.34 | 0.12 | 0.2 | 1 | 81.8 | 91.0 | -14.1 | 2.2 | -0.2 | 8.1 | 9.8 | 7.0 | 0.8 |  | 3.7 | 236 | 182 | 307 | 1.65 |
| REF_013 | 3.5 | 0.3 | 0.44 | 0.13 | 0.26 | 3 | 77.4 | 85.0 | -14.1 | 2.4 | -0.3 | 3.9 | 3.1 | 2.1 | -1.1 | -1.4;-1.5 | 2.3 | 250 | 209 | 355 | 0 |
| REF_015 | 3.61 | 0.3 | 0.4 | 0.14 | 0.19 | 0 | 78.3 | 89.3 | -14.2 | 2.2 | -0.6 | 6.1 | 5.8 | 28.9 | -21.0 |  | 2.37 | 200 | 179 | 272 | 3.21 |
| REF_016 | 3.88 | 0.28 | 0.38 | 0.31 | 0.22 | 3 | 68.2 | 80.4 | -14.1 | 3.3 | -0.4 | 5.1 | 4.9 | -3.2 | 5.5 | -8.2;-9.3;-1.0 | 2.77 | 205 | 170 | 271 | 1.2 |
| REF_017 | 3.77 | 0.3 | 0.42 | 0.13 | 0.22 | 2 | 74.7 | 83.4 | -14.1 | 4.1 | -0.7 | -0.1 | -3.7 | -1.6 | 0.2 |  | 2.49 | 246 | 157 | 361 | 0 |
| REF_018 | 3.94 | 0.24 | 0.4 | 0.12 | 0.11 | 0 | 78.9 | 90.6 | -14.1 | 1.5 | -0.0 | -6.4 | -13.3 | -0.8 | -8.6 | 5.7 | 4.8 | 233 | 182 | 303 | 0 |
| REF_020 | 3.8 | 0.3 | 0.36 | 0.15 | 0.19 | 0 | 77.4 | 88.8 | -14.2 | 2.0 | 0.0 | 6.6 | 7.5 | -7.0 | 0.4 | -2.9 | 3.05 | 198 | 148 | 252 | 0 |
| REF_021 | 4.08 | 0.24 | 0.34 | 0.14 | 0.17 | 2 | 82.5 | 92.8 | -14.2 | 3.5 | 0.3 | 4.2 | 4.3 | 1.2 | -1.3 | -0.8 | 2.7 | 199 | 170 | 238 | 3.15 |
| REF_022 | 3.87 | 0.26 | 0.36 | 0.15 | 0.21 | 1 | 82.0 | 94.4 | -14.1 | 2.2 | -0.7 | 7.2 | 11.3 | -6.0 | -3.9 |  | 3.49 | 221 | 166 | 282 | 2.41 |

---

## Coverage (honest)

- **Videos:** 20 of 22. REF_014 and REF_019 are missing (age-restricted).
- **Audio source:** the 16 kHz mono WAV, so nothing above 8 kHz was analysed and the stereo image is lost. Catalogue LUFS, TP and LRA come from the original stereo and are reliable.
- **No source separation.** Demucs is installed but has **no model weights cached**, and downloading them was out of scope for this pass. Music-under-voice levels are therefore inferred from speech-free gaps that total only 0.2–6.4 s per video. They are contaminated by reverb tails, breaths and SFX, and depend on whisper word boundaries (±0.1 s). The clean-gap estimate (bed about −8 dB) rests on 2 videos (REF_007, REF_016). **The most valuable next step is a Demucs vocals/accompaniment split**, which would measure the bed under the voice directly. Fetching the weights needs the user's OK.
- **Ducking:** "no measurable duck" is limited by the short gaps. A duck with a release under about 150 ms, or one applied only above 150 Hz, would not show up in this test.
- **SFX:** onset-based candidates cannot separate SFX from music hits, so the 2.7/10 s figure is an upper bound. No per-event SFX labelling was done. Only 4 spectrograms were checked by eye.
- **Pitch:** pyin on a music-mixed signal. Medians and IQRs are usable; tails are not. 12 s per video were sampled, and dialogue lines were sampled only once (REF_009).
- **Tempo:** unreliable on ambient beds. Treat it as a rough figure only.
- **Not analysed:** music genre and instrumentation, key and mode against story mood, reverb and room character on the voice, and whether the voice is synthetic.
