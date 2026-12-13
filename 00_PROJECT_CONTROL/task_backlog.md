# Task backlog (priority order)

1. **Owner:** approve the VIDEO_001 script, or ask for changes.
2. **Owner:** provide the ElevenLabs key in `00_PROJECT_CONTROL/.secrets.env` as `ELEVENLABS_API_KEY=...`, and choose voices for the narrator (Theo), Dev and the Mayor. Generating VIDEO_001's voices needs about 700 characters.
3. Write `REFERENCE_PRODUCTION_BIBLE.md` once the camera, editing, animation and typography findings are complete.
4. Run the VIDEO_001 QA loop: scorecard, fix, re-render, until it scores ≥ 90 with no blocking issues; then make the final.
5. Engine gaps from the research, in value order:
   - bedroom and kitchen templates
   - cloud geometry (cotton and voxel styles), a moon glow, and cozy-night and horror lighting presets
   - 256 px textured clothing with baked seams
   - a close-up hand insert (4-finger mitten)
   - body variants: giant, muscle, monster
   - a foreground-framing layer, with DOF tied to shot size (partly done in presets)
6. Optional: download Demucs weights so the reference music level can be measured more precisely (needs the owner's OK).
7. Optional: an OIDN denoiser for path-traced hero stills (needs the owner's OK).
