# ROBLOX_ANIMATION_ENGINE — how to use it

This engine turns code into original, blocky-style animated story shorts in 9:16. There is no Blender and there are no hand-made assets: characters, worlds, animation, camera, captions, voice timing, music and QC are all generated.

## Make a video
1. **Story.** Follow `03_SKILLS/roblox_story_writer/SKILL.md`. The output goes in `08_PRODUCTION/production_jobs/VIDEO_###/concepts.md` and `script.md`. Run the originality check, then get the owner's approval.
2. **Spec.** Turn the script into `production.json`. The schema is `03_SKILLS/_shared/PRODUCTION_SPEC.md`, and `VIDEO_001` is a worked example.
3. **Preview** (half resolution, about 0.16 s per frame):
   ```powershell
   cd C:\Users\Sameer\Downloads\ROBLOX_ANIMATION_ENGINE\12_AUTOMATION\python
   $env:PYTHONPATH='.'; python -P -m rae.produce VIDEO_001 --preview
   ```
   This writes `09_RENDERING/intermediate_renders/VIDEO_001/preview.mp4` along with `quality_report_preview.md`, `qc_preview.json` and a contact sheet.
4. **QA loop.** Follow `03_SKILLS/visual_quality_auditor/SKILL.md`. To re-render one scene only, add `--skip-compile --scenes S2`.
5. **Final** (1080×1920, CRF 16):
   ```powershell
   python -P -m rae.produce VIDEO_001 --skip-compile
   ```
   The package lands in `11_FINAL_OUTPUT/videos/VIDEO_001_<slug>/`. Any previous version is archived first.

## Voices
Put `ELEVENLABS_API_KEY=...` in `00_PROJECT_CONTROL/.secrets.env`, or set it as an environment variable, and add a `voice_id` to each profile in `07_AUDIO_LIBRARY/voice_profiles/`. Without a key, the engine falls back to Windows SAPI placeholder voices, and every report labels them as placeholder.

## Debug a single frame
```powershell
node 12_AUTOMATION\engine\render\render.mjs --scene 08_PRODUCTION\production_jobs\VIDEO_001\scenes\S1.json --stills 0,45,90 --stills-dir C:\temp\stills --scale 0.5
```

## Architecture
See `CODE_FIRST_ARCHITECTURE_REPORT.md` in the root. In short:
- Python (`rae`) handles orchestration, voice, lip sync, sound, QC and packaging.
- Three.js runs in headless Chrome and renders each frame.
- FFmpeg handles encoding and loudness.

## Module map
| Path | Role |
|---|---|
| `engine/src/engine.js` | scene assembly, the render loop, the post stack (N8AO, DOF, bloom, ACES, grade, SMAA), and path-tracer mode |
| `engine/src/characters/` | `CharacterGenerator` (rig, body, hair, outfit), `FaceRig` (painted face, expressions, visemes), `Crowd` |
| `engine/src/world/` | `WorldBuilder` (templates, lighting, anchors, extras) and `props` |
| `engine/src/animation/AnimationDirector.js` | paths, walks, clips, auto-talk and listening, gaze, face, scale (shrink) |
| `engine/src/camera/CameraDirector.js` | shots, per-shot frame lock, occlusion dodge, auto-fit, DOF |
| `engine/src/overlay/Captions.js` | caption styles and overlays |
| `python/rae/compiler.py` | production.json → audio and timed scene specs |
| `python/rae/voice.py`, `lipsync.py` | ElevenLabs / SAPI, word alignment, visemes |
| `python/rae/sound.py` | SFX, music bed, ambience, mix, loudness |
| `python/rae/qc.py` | automated checks against the reference baselines |
| `python/rae/produce.py`, `package.py` | render, assemble, deliver (storyboard, manifests, report) |
