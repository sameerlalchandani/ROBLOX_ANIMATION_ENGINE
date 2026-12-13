# Code-First Architecture Report

Status: decided and in production use (7 Dec 2026). All numbers below were measured on this machine. Nothing was taken from marketing claims.

## Machine

| Item | Value |
|---|---|
| OS | Windows 11 Home 10.0.26340 |
| CPU | AMD Ryzen 5 5600H (6C/12T) |
| GPU | NVIDIA GeForce RTX 3050 Laptop (Chrome picks it via ANGLE D3D11 with `--force_high_performance_gpu`), AMD Radeon iGPU |
| RAM / free disk | 15.4 GB / ~50 GB |
| Runtimes | Python 3.13.5, Node 22.23.2, npm 10.9.8, Chrome (installed), FFmpeg 9.0.2 |
| Python libs | numpy 2.4, opencv 5.0, pillow 12.1, scipy 1.17, librosa 1.0, soundfile 0.14, faster-whisper 1.2.1, torch 2.15 (CPU) |
| JS libs | three 0.187, postprocessing 6.39, n8ao 2.1, three-gpu-pathtracer 0.0.30, three-mesh-bvh 0.10, puppeteer-core 26 |
| Not installed | Blender (excluded by owner decision), Roblox Studio, Babylon.js |

## Options evaluated

| Option | Verdict | Evidence |
|---|---|---|
| **A. Python procedural 3D + rendering** (pyrender/moderngl/Open3D) | Rejected | No maintained Python renderer here offers PBR, soft shadows, SSAO, bloom, DOF and environment lighting together without writing a renderer from scratch. Python stays in charge of orchestration, analysis, audio and QC. |
| **B. Three.js (JS) in headless Chrome, WebGL raster + post stack** | **Chosen (production renderer)** | Built and tested: full POC scene (2 characters, porch street world, 3 camera setups, dialogue timing, captions) renders 1080×1920 at **0.315 s/frame** (180 frames in 56.7 s), 540×960 preview at **0.155 s/frame**. Random-access deterministic frames, any shot can be re-rendered alone. |
| **B'. Three.js + GPU path tracer** (three-gpu-pathtracer 0.0.30, WebGPU) | Kept as optional "hero" mode | Built and tested on the same scene: 64 spp at 1080×1920 takes **~10 s render + BVH/compile** (16–20 s wall for first frame), ~32× slower than raster. Softer bounce light, but darker, grainier faces at 64 spp and no denoiser installed. Raster is closer to the reference's bright, clean look. Use for thumbnails/stills. |
| **C. Babylon.js** | Not built | Comparable capability to Three.js (PBR, SSAO2, DOF, glow). No advantage that justifies a second engine. Three.js already passes the quality bar, and its ecosystem (n8ao, postprocessing, path tracer) is larger. |
| **D. Roblox Studio + Lua** | Rejected | Not installed. Automating Studio rendering headlessly to video is not supported. Using Roblox assets would also tie output to Roblox IP, against the "original assets" rule. |
| **E. Other real-time engines** (Godot, Unity, Unreal) | Rejected | Higher quality ceiling (Unreal), but heavy installs, licence terms, and scene authoring that is editor-centric rather than code-first. The measured Three.js result already reaches the target look at 0.3 s/frame. |
| **F. Hybrid** | Chosen shape | Python orchestrates (story → audio → timing → scene specs → render → mix → QC). TypeScript-style ES modules in Three.js build and render every frame. FFmpeg encodes, assembles and normalises loudness. |
| Blender | Excluded | The owner ruled it out (6 Dec 2026). The tests above show it isn't needed for the target look. |

## Chosen stack

```
production.json (story beats, shots, performance)        <- Skills: story writer, director, camera, animation
        │  python -m rae.produce VIDEO_ID
        ▼
rae.compiler ── rae.voice (ElevenLabs /with-timestamps | SAPI placeholder + Whisper timing)
        │        rae.lipsync (char/word timing -> visemes)
        ▼
scenes/<S>.json (fully resolved: world, characters, performance tracks, shots, captions, overlays)
        │  node engine/render/render.mjs  (headless Chrome, RTX 3050)
        ▼
engine/src: WorldBuilder · CharacterGenerator + FaceRig · AnimationDirector · CameraDirector · Captions
            raster: WebGL2 → N8AO → DOF → Bloom → ACES → saturation/contrast → vignette → SMAA
        │  PNG frames piped to FFmpeg (x264 CRF16 final / CRF23 preview)
        ▼
rae.sound (procedural SFX/music/ambience, ducked mix, loudnorm -14 LUFS / -1 dBTP) → mux → rae.qc → outputs
```

## Why this architecture meets the brief

- **Everything is code.** Characters, rigs, faces, props, houses, streets, sky, lights, animation, cameras and captions are generated from JSON specs. There are no hand-made assets.
- **Continuity.** One 3D world per scene. Characters keep positions across beats, so cuts are cuts inside one space, not stitched images.
- **Deterministic random access.** Any frame `i` is a pure function of the spec, so the QA loop can re-render a single shot or frame.
- **Speed.** Full-resolution raster: about 4.7 min of render time per 30 s of video. Previews are half that.

## Limitations (measured or known)

1. PCF soft shadows were removed in three r187, so the renderer uses PCF with a 4096 map fitted to the shot each frame. Shadow edges are slightly harder than the reference's.
2. The path tracer has no installed denoiser (`oidn-webgpu` isn't installed; it would be a new download, so I'll ask first).
3. Faces are 2D-painted decals on rigid heads, driven per frame (the reference uses the same family of look). No mesh blendshapes.
4. Voice: ElevenLabs needs the owner's key. Until it's set, the pipeline uses Windows SAPI voices, labelled placeholder in metadata and reports.
5. Music and SFX are synthesised in code (no licensing risk). Quality is serviceable rather than produced-track level. An ElevenLabs Music/SFX API hook can replace the bed once a key is present.

## Benchmark artefacts

`02_RESEARCH/technical_benchmarks/`: `poc_scene.json`, `poc_raster_full.mp4`, `poc_raster_preview.mp4`, `poc_raster/` and `poc_pt/` stills, `raster_vs_pt.jpg`, `poc_motion_strip.jpg`.
