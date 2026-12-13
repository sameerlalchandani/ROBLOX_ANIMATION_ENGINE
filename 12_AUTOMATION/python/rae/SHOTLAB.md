# rae.shotlab: the shot-by-shot recreate loop

One tool for recreating a reference reel shot by shot: stills, passes, sheets, compare videos, colour checks and camera solves.

Run it from `12_AUTOMATION/python`:

```
PYTHONPATH=. python -P -m rae.shotlab [--job BENCH_022] [--priority low|normal] <cmd> ...
```

## What it reads from the job

`--job` defaults to `BENCH_022`. Everything else comes from the job:

- **Job folder:** `08_PRODUCTION/benchmark_jobs/<JOB>`. It holds `build_scenes.py`, `scenes/<S>.json`, `ref_frames/full` and `regions.json`.
- **Reference:** `REF_<nnn>` is taken from the job name. To override it, put `{"ref": "REF_nnn", "prefix": "ABCD"}` in `<job>/shotlab.json`.
- **Metadata:** `01_REFERENCE_LIBRARY/video_metadata/REF_nnn.json` gives the video file, fps, `shot_starts_s` and `shot_lengths_s`.
- **Renders:** `09_RENDERING/intermediate_renders/<JOB>`. Video arguments can be a bare name, such as `ABCDY_pass5`.
- **Outputs:** `shotlab` and `compare` write to `<renders>/shotlab/` unless `--out` is an absolute path.

## Conventions

- **Pixels** are always in the 540x960 half-res frame. Shots are 1-based, as in the metadata and `rae.bench`.
- **Times** are reference seconds. `--shot N` (or `N-M`) can replace `--times`. It expands to the shot's start + 0.05, its middle, and its end - 0.07.
- **Our clip's timeline:**
  - A cumulative render such as `ABCDY_pass5.mp4` shares the reference timeline. This is the default (offset 0).
  - A single-scene clip such as `Y_pass5.mp4` starts at the scene's t0. Pass `--scene Y` (or `--offset 62.067`), and ours = t − offset.
- **Priority:** the process drops to idle priority (`start /low`), and ffmpeg and node inherit it. Use `--priority normal` to skip that.
- **Overwrites:** `pass` and `compare` refuse to overwrite existing outputs unless you pass `--force`.

## Commands

### stills: render stills of a scene and sheet them against the reference (renders!)
```
python -P -m rae.shotlab stills SCENE (--times t1,t2,... | --shot N) [--tag cmp] [--no-build] [--scale 0.5]
python -P -m rae.shotlab stills Y --times 62.12,63.1,63.8
```
Steps:
1. Runs `build_scenes.py SCENE`.
2. Takes T0 and fps from the built `scenes/SCENE.json`.
3. Renders the frames round((t − t0)·fps) into `ref_frames/full/ours<SCENE>/`.
4. Caches reference stills as `ref<SCENE>_<frame>.png`.

Output: `ref_frames/full/<tag>_<SCENE>.jpg`, with the reference on top and ours below.

### pass: build, render, transitions, splice and score (renders unless --norender)
```
python -P -m rae.shotlab pass SCENE N --prev PREV [--shots 41|40-41] [--norender [--clip CLIP]] [--out-name F] [--no-build] [--force]
python -P -m rae.shotlab pass Y 6 --prev ABCDX_pass6
python -P -m rae.shotlab pass Y 90 --prev ABCDX_pass6 --norender --clip Y_pass5     # re-splice + re-score an existing clip
```
Steps:
1. Renders `<S>_pass<N>.mp4`.
2. Runs `rae.transitions` (scene intro/outro/glints) and writes `<S>_pass<N>_i.mp4` if the scene has any.
3. Concats after PREV and writes `<prefix><S>_pass<N>.mp4`. The list file is `cat_<S>_pass<N>.txt`.
4. Scores into `score_<S><N>/`.

`--shots` defaults to the scene's camera `ref_shot` range. The command stops before it would overwrite any of those files.

### sheet: reference vs a rendered video at chosen times
```
python -P -m rae.shotlab sheet OURS (--times ... | --shot N) [--scene S | --offset X] [--out F.jpg]
python -P -m rae.shotlab sheet ABCDY_pass5 --times 62.12,63.1
python -P -m rae.shotlab sheet Y_pass5 --scene Y --shot 41
```

### compare: side-by-side video, reference | ours, with the reference audio
```
python -P -m rae.shotlab compare OURS (--t T [--dur 2] | --shot N[-M]) [--scene S | --offset X] [--out F.mp4] [--force] [--font C:/Windows/Fonts/arial.ttf]
python -P -m rae.shotlab compare ABCDY_pass5 --t 62.07 --dur 2 --out compare_Y5_62.mp4
```
drawtext needs a font file, and fontconfig is missing on this machine. The command works around this:
- ffmpeg runs from the font's folder with a bare font name.
- The filtergraph goes in a script file (`-/filter_complex`), so no shell quoting touches it.

### regions: region mean colours, reference vs ours
```
python -P -m rae.shotlab regions OURS (--times ... | --shot N) [--scene S | --offset X] [--regions JSON|FILE|PRESET] [--box name=x0,y0,x1,y1 ...]
python -P -m rae.shotlab regions ABCDY_pass5 --times 62.12
python -P -m rae.shotlab regions ABCDY_pass5 --times 62.12 --regions '{"lamp":[300,100,360,180]}'
```
Where regions come from:
- With no `--regions`, the tool uses the entry in `<job>/regions.json` for the shot (given by `--shot`, or the shot that contains the first time).
- `--regions` takes inline JSON, a JSON file (flat, or keyed by shot or preset name), or a preset key from `regions.json`.
- `--box` adds one region.
- `all` is always included.

### colormatch: suggest an exposure and tint, and flag regions to fix locally
```
python -P -m rae.shotlab colormatch OURS (--times ... | --shot N) [--scene S | --offset X] [--regions ...] [--box ...] [--fit all]
python -P -m rae.shotlab colormatch ABCDY_pass5 --times 62.12
```
What it does:
1. **Ratios:** prints each region's linear-light luminance ratio and RGB ratio, reference / ours.
2. **Exposure:** fits a multiplier on the `--fit` region. The fit inverts the ACES filmic curve, scales, and re-applies it, because exposure acts before the tonemap.
3. **Tint:** fits an RGB tint that changes chroma only (luminance-normalised), because tint acts after the tonemap.
4. **New grade:** prints the scene's new absolute `"grade"` values. It finds the scene that covers the time.
5. **Warnings:** flags any region that:
   - wants brighter or darker in the opposite direction from the frame,
   - wants warmer or cooler against the global tint,
   - or would be pushed further off by the suggested grade.

   A flagged region needs its material or light fixed locally, not the grade.
6. **Forecast:** runs `rae.bench` metrics on simulated frames for four options: current, exposure only, tint only, and both. It names the best option and says when a tint lowers dE but costs hist. This is lesson 171: a global warm tint cut dE but dropped hist.

The forecast holds saturation, contrast and vignette fixed. Treat it as a guide, then confirm with a pass.

### camsolve: camera solves. fov 40 vertical and a 540x960 frame by default (`--fov`, `--size`)

Pitch: + = up. The horizon sits below the frame centre when the lens tilts up. The word UP or DOWN is derived from the sign, never typed in (lesson 143).

**points:** world points with known pixels give from, lookAt, yaw and pitch. This is the old `solvecam.py` JSON:
```
python -P -m rae.shotlab camsolve points --json '{"pts": [[[0.2,1.547,0],[373,365]], [[0.5,0.89,0.16],[482,599]], ...], "dist": [[0,1.5,0], 3.8]}'
python -P -m rae.shotlab camsolve points --file pts.json
```

**char:** a character facing the lens. Inputs:
- the head-block width in px,
- eye y and/or feet y,
- optionally its scale,
- a horizon y and/or level edges `--obj H:Y[:DZ]` (H m high, seen at screen y, DZ m nearer the lens than the character).

It solves distance, lens height, pitch and, if missing, the scale. Then it prints a camera plus character JSON snippet.

Constants, all overridable:
- `--head-w 0.268` m of head block per unit scale
- `--eye-h 1.19` m of eye height per unit scale (adults)
- `--face-offset 0`: the distance is measured to the face plane, which is where `at` goes

`--face-x` places the character sideways. The tool warns when the solve is underdetermined, and prints each observation's residual.
```
# shot 39: Dad's face 115 px, eyes y 310, feet y 835, scale 1.15, horizon from the fence line ~585
python -P -m rae.shotlab camsolve char --head-px 115 --eye-y 310 --feet-y 835 --scale 1.15 --horizon-y 585
#   -> distance 3.456 m, lens 0.641 m, pitched 4.55 deg UP   (build_scenes used 3.53 / 0.67 / 4.55)
# shot 38: Mom's face 125 px, eyes y 365, island back edge (0.89 m) at y 590, horizon y 343, scale solved
python -P -m rae.shotlab camsolve char --head-px 125 --eye-y 365 --obj 0.89:590 --horizon-y 343 --head-w 0.28
#   -> scale 1.311, 3.887 m, lens 1.624 m, 5.93 deg DOWN   (build_scenes: 1.3 / 3.84 / 1.61 / 5.93; that solve used 0.28 m head width)
```

**horizon:** two points on one receding level line.
- The vanishing point comes from their x values and the line's yaw (+ = recedes to the right, 0 = straight away). It gives the horizon y.
- With the line's height and the points' horizontal distances, the tool also solves lens height and pitch.
```
python -P -m rae.shotlab camsolve horizon --p1 20,455 --p2 230,560 --yaw 0
python -P -m rae.shotlab camsolve horizon --p1 0,590 --p2 0,684 --height 0.89 --d1 3.84 --d2 2.74   # worktop back/front edge
#   -> lens 1.595 m, 5.63 deg DOWN, horizon y 350
```
