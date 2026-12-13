# Environment report (7 Dec 2026)

| Item | Value | Used for |
|---|---|---|
| OS | Windows 11 Home 10.0.26340 | |
| CPU | AMD Ryzen 5 5600H (6 cores, 12 threads) | Python, FFmpeg, Whisper (CPU int8) |
| GPU | NVIDIA RTX 3050 Laptop, picked by Chrome through ANGLE D3D11 (`--force_high_performance_gpu`) | WebGL raster (0.31 s per 1080×1920 frame), WebGPU path tracer |
| RAM / disk | 15.4 GB / about 50 GB free | |
| Python | 3.13.5. Run with `python -P`; `-I` drops user site-packages, so `cv2` disappears | `rae` package, ingest, QC |
| Python libraries | numpy, opencv, pillow, scipy, librosa, soundfile, faster-whisper 1.2.1, torch (CPU), requests | |
| Node / npm | 22.23.2 / 10.9.8 | engine renderer |
| JS libraries | three 0.187, postprocessing 6.39, n8ao 2.1, three-gpu-pathtracer 0.0.30, three-mesh-bvh 0.10, puppeteer-core 26 | |
| Browser | Installed Chrome, run headless (never Edge, and never visible windows) | rendering |
| FFmpeg | 9.0.2 (gyan.dev full build) | encode, mix, loudness, frame extraction |
| yt-dlp | installed | reference download (done) |
| Not installed (by design) | Blender (ruled out by the owner), Roblox Studio, Demucs weights, an OIDN denoiser | |

## Known quirks
- faster-whisper's own decoder breaks with the installed PyAV (`metadata_errors`), so audio is decoded through FFmpeg into float32 numpy instead (`rae.voice.load16k`).
- three r187 removed `PCFSoftShadowMap`, so the engine uses `PCFShadowMap` with a 4096 map fitted to each shot.
- three-gpu-pathtracer 0.0.30 is WebGPU-only (`WebGPUPathTracer`). Its frames must be read right after the final `renderSample`.
- Heavy jobs run at low priority, one at a time, to keep the machine usable.
