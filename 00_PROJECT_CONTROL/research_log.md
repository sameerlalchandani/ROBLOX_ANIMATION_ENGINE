# Research log

## Sources
- 22 reels from the reference channel. 20 were downloaded and analysed. REF_014 and REF_019 are age-restricted; downloading them would need login cookies, which we do not use. The full list is in `01_REFERENCE_LIBRARY/video_metadata/source_urls.txt`.

## Coverage (honest)
| Analysis | Coverage | Where |
|---|---|---|
| Inventory, shots, loudness | 20/20 videos. 60,814 frames decoded. 802 shots detected (histogram cut detector). | `reference_analysis/` |
| Transcripts | 20/20, faster-whisper small.en with word timestamps. Lyrics and sung parts are less reliable. | `transcripts/` |
| Characters, environment, lighting | All 20 shot sheets. 80 cut frames viewed at half resolution. 2 full frames plus 5 face crops at native resolution. Brightness statistics on about 6,300 frames. Proportions come from one frame (±10%). | `02_RESEARCH/character_analysis`, `environment_analysis`, `visual_language` |
| Story and audio | All 20 transcripts. Beats hand-tagged. 4 of 20 contact sheets checked against the beats. Music level estimated from speech gaps, not from separated stems; Demucs weights are not installed. | `storytelling_analysis`, `audio_analysis`, `scene_breakdowns/` |
| Camera, editing, animation, typography | 802 shots logged (camera move, size, angle); full-rate strips around about 15 transitions; captions masked on about 59,000 frames; 40 frames measured at 1:1 for stroke and shadow. Lens is inferred, not measured. | `camera_analysis`, `editing_analysis`, `animation_analysis`, `typography_analysis` |

## Key measured facts (used by the engine)
- Loudness is -14.1 to -14.5 LUFS on every video. Median runtime is 75.6 s (IQR 60–86 s).
- Narration runs at 3.79 words/s while speaking. The median sentence is 6 words. The voice starts by frame 4. The first sentence is about 10 words and ends at about 3.1 s.
- Twist position: comedy and horror median about 90%, heartfelt about 62%. Direct speech is a median 3% of words.
- Music is a continuous bed about 8 dB under the voice, with no measurable ducking. SFX run at most 2.7 per 10 s.
- Characters: head : torso : legs ≈ 1 : 1.9 : 1.95. Faces are flat decals with black oval eyes and one highlight. No neck. Warm skin.
- Day scenes: mean luminance 0.50–0.60. Shadows are tinted blue. Sky runs from #3F9DED to #86C7EA.
- Captions: three styles. The main one is uppercase bold grotesk, a thin outline with a soft shadow, median 3 words, and a karaoke cursor in lemon yellow #f3ff1a. The earlier "16% stroke, static keyword" note was wrong and is superseded (decision 21).
