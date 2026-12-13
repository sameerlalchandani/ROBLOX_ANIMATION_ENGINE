---
name: final-video-producer
description: FINAL_VIDEO_PRODUCER. Renders the full-resolution final, builds the delivery package (video, story-specific thumbnail, script, storyboard PDF, transcript, SRT/VTT, metadata, manifests, quality report, project files) in 11_FINAL_OUTPUT/videos/VIDEO_###_<slug>/, and archives versions. Use when a preview has passed QA and the video is ready to finish.
---

# FINAL_VIDEO_PRODUCER

## Purpose
Turn an approved, QA-passed preview into a complete, self-describing delivery folder that anyone can pick up later.

## Inputs
- A job folder that passed preview QA (scorecard ≥ 90, no blocking failures).
- The `thumbnail` and `metadata` blocks in production.json.

## Outputs (in `11_FINAL_OUTPUT/videos/VIDEO_###_<slug>/`)
```
final_video.mp4        1080×1920, 30 fps, H.264 CRF 16, AAC 192k, -14 LUFS
thumbnail.png/.jpg     story-specific frame + headline (not a generic template)
script.md              approved script
storyboard.pdf         one panel per shot: first frame + beat text + shot preset
transcript.txt         timed lines with speaker
captions.srt/.vtt      caption chunks as shown on screen
metadata.json          title, description, id, date, duration, resolution, fps, aspect, language, characters,
                       story summary, keywords, hashtags, caption text, thumbnail, final video, voice engines, loudness
video_report.md        what was made, how, QA result, known limits
character_manifest.json  environment_manifest.json  audio_manifest.json  scene_manifest.json  production_settings.json
quality_report.md      final QC
project_files/         production.json, timeline.json, captions.json, scenes/*.json (re-renderable)
```

## Workflow
1. Confirm the gate: the latest scorecard is ≥ 90, there are no blocking failures, and the owner approved the script. If voices are placeholder, the owner must have explicitly accepted that.
2. Fill `metadata` in production.json: description (2–3 lines, no spoilers of the twist), 8–12 keywords and 3–6 hashtags. Fill `thumbnail`:
   - `t` is the hook or reveal frame: a big readable face with a strong expression
   - `text` is 2–4 words, with one highlighted word
3. Run `python -P -m rae.produce VIDEO_### --skip-compile` from `12_AUTOMATION/python` with `PYTHONPATH=.`. It renders the final, mixes, muxes, runs QC and writes the whole package.
4. Open the thumbnail at 25% size: are the face and words readable? If not, change `t` or the text and re-run the thumbnail only: `python -P -c "from rae.produce import thumbnail; …"`.
5. Check the package against the list above. Every file must exist and be non-empty.
6. Archive: copy the previous version of the folder to `11_FINAL_OUTPUT/archive/VIDEO_###_v#/` before overwriting.
7. Update the progress tracker and report to the director: the path, runtime, score and any limits.

## Quality requirements
- The final passes QC with 0 blocking and 0 major issues. Loudness is -14 ±1 LUFS.
- The thumbnail is story-specific, mobile-readable and shows a character's face.
- Metadata is complete. `voice_engines` is accurate, and placeholder voices are disclosed.
- `project_files/` re-renders the identical video: run a spot check on one scene.

## Error handling
- **The final differs from the preview** (a new QC issue): do not ship it. Hand it back to the auditor with the frame evidence.
- **Disk is low:** delete only intermediate renders in `09_RENDERING/intermediate_renders/VIDEO_###` after the final passes. Never delete project files or finals without asking.
- **Missing file in the package:** fix the generator in `rae/produce.py`. Do not hand-copy a one-off.

## Dependencies
- `rae/produce.py` (render, assembly, package), `rae/qc.py` and `rae/sound.py`.
- PIL (thumbnail, storyboard PDF) and FFmpeg.
