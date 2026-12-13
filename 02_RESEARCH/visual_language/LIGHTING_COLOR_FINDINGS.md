# Lighting, Materials, Colour and Depth Findings: REF_001–REF_022

Measured hex values with source frames: `measured_palette.json` (same folder). Confidence tags: **[observed]**, **[inferred]**, **[uncertain]**. Parameter suggestions target our stack: Three.js r187, MeshPhysicalMaterial, N8AO, bloom, DOF, ACES.

---

## 1. Whole-video tone statistics (measured)

**Method:** every 4 fps sample (6,300 frames at 540 px), cropped to rows 4–62% to exclude watermark and captions.
- **L** = CIE L*/100
- **S** = mean HSV saturation
- **night** = fraction of samples with mean L < 0.25

| Video | mean L | p5 | p50 | p95 | mean S | S p90 | RMS contrast | night frac | Character |
|---|---|---|---|---|---|---|---|---|---|
| REF_001 | 0.33 | 0.05 | 0.29 | 0.74 | **0.55** | 0.71 | 0.225 | 0.24 | neon interiors |
| REF_002 | 0.33 | 0.06 | 0.31 | 0.73 | 0.47 | 0.67 | 0.217 | 0.36 | mixed |
| REF_003 | 0.34 | 0.08 | 0.34 | 0.59 | **0.33** | 0.57 | 0.169 | 0.34 | overcast/fog |
| REF_004 | 0.25 | 0.05 | 0.22 | 0.58 | 0.38 | 0.54 | 0.171 | 0.46 | dusk/night B+ |
| REF_005 | 0.31 | 0.09 | 0.27 | 0.67 | 0.52 | 0.65 | 0.184 | 0.43 | dusk + night |
| REF_006 | 0.49 | 0.12 | 0.51 | 0.82 | 0.39 | 0.54 | 0.226 | 0.01 | day |
| REF_007 | 0.43 | 0.11 | 0.44 | 0.77 | 0.41 | 0.68 | 0.220 | 0.23 | day/night/fog |
| REF_008 | 0.54 | 0.09 | 0.58 | 0.87 | 0.49 | 0.65 | **0.253** | 0.00 | bright day |
| REF_009 | **0.21** | **0.01** | 0.18 | 0.50 | 0.44 | 0.53 | 0.169 | **0.85** | horror night |
| REF_010 | 0.23 | 0.03 | 0.20 | 0.54 | 0.40 | 0.53 | 0.172 | 0.67 | horror night |
| REF_011 | 0.50 | 0.20 | 0.51 | 0.77 | 0.51 | 0.69 | 0.183 | 0.04 | day + storm |
| REF_012 | 0.53 | 0.12 | 0.55 | 0.85 | 0.41 | 0.59 | 0.239 | 0.01 | golden day |
| REF_013 | 0.55 | 0.16 | 0.58 | 0.85 | 0.42 | 0.57 | 0.221 | 0.00 | golden/sunset |
| REF_015 | **0.60** | 0.19 | 0.64 | **0.88** | 0.32 | 0.52 | 0.224 | 0.00 | day + snow |
| REF_016 | 0.58 | 0.16 | 0.63 | 0.86 | 0.34 | 0.52 | 0.223 | 0.00 | snow |
| REF_017 | 0.53 | 0.19 | 0.54 | 0.84 | 0.38 | 0.60 | 0.209 | 0.03 | day town |
| REF_018 | 0.49 | 0.12 | 0.51 | 0.80 | 0.45 | 0.56 | 0.229 | 0.11 | day/pastel |
| REF_020 | 0.34 | 0.04 | 0.32 | 0.71 | 0.43 | 0.57 | 0.214 | 0.15 | cozy night |
| REF_021 | 0.50 | 0.16 | 0.51 | 0.79 | 0.35 | 0.51 | 0.192 | 0.13 | pastel day |
| REF_022 | 0.40 | 0.11 | 0.39 | 0.72 | 0.46 | 0.61 | 0.196 | 0.08 | cozy night |

**Targets for QC, observed from the table:**

| Look | mean L* | p5 | p95 | mean S |
|---|---|---|---|---|
| Day | 0.50–0.60 | 0.12–0.20 (**blacks lifted, never crushed**) | 0.84–0.88 | 0.35–0.50 |
| Cozy night | 0.34–0.40 | 0.04–0.11 | 0.71–0.72 | 0.43–0.46 |
| Horror night | 0.21–0.25 | 0.01–0.05 (crushed) | 0.50–0.58 | n/a |

**Use:** add these as automated checks in `10_QUALITY_CONTROL` (compute on our renders with the same crop). This is the most objective "does it match" test available.

---

## 2. Lighting presets (what is visible → how to build it)

### 2.1 Sunny day (REF_006, 008, 011, 017, 021)
- **[observed]** A warm-white sun casts defined but soft-edged shadows. Strong blue sky fill makes the shadows **blue-tinted**: white siding measures `#DADADC` in sun and `#8D9CAE` in cast shadow (REF_021 f1541), a **linear lit:shadow ratio of about 2.1:1**. Faces sit at about 1.0–1.4:1 across the cheeks (REF_008 f172, REF_021). Characters are lit almost flat-frontal and soft.
- **[observed]** The sun is mostly side or three-quarter, 35–55° elevation (diagonal roof-overhang shadows on REF_021 house fronts; long sidewalk shadows in REF_007/008).
- **Three.js:**
  - DirectionalLight `#FFF2DE`, intensity 2.6–3.0
  - HemisphereLight sky `#8CC8F0` / ground `#7A8F5A`, intensity 0.9–1.1
  - `scene.environment` = PMREM of the sky gradient, `environmentIntensity 0.6–0.8` (gives whites the blue lift)
  - Shadows: PCFSoftShadowMap, `mapSize 2048–4096`, `shadow.radius 4–6`, `normalBias 0.02`
  - ACES exposure 1.0–1.1
  - Aim for lit:shadow ≈ 2:1 linear on white walls. If shadows go darker than 2.5:1, raise hemi/env, not ambient.

### 2.2 Golden hour (REF_012, 013, parts of 015/016)
- **[observed]** Low warm sun, colour ≈ `#FFC98A`, from behind or the side. Whites turn cream (white door `#E6C5A8`). Strong **rim light** on hair and shoulders. **High contrast**: yellow siding `#E0AD55` against shade under the step `#6F3C20` is about 7:1 linear. Long shadows and warm bounce.
- **Three.js:**
  - Sun `#FFC98A`, intensity 3.2, elevation 10–20°, placed 120–160° from camera azimuth (back-side)
  - Hemi sky `#A9C4E8` / ground `#B08A5A`, intensity 0.6
  - Add a rim DirectionalLight `#FFD9A0`, intensity 1.5, from behind the subject, characters only (light layers)

### 2.3 Sunset / dusk (REF_005, 013 end, 021, 018 pastel)
- **[observed]** The sky does most of the work: purple → orange gradients (§5). The scene is lit by a low warm key plus a pink/purple fill. Practicals (windows, lamps) start glowing.
- **Three.js:**
  - Sun `#FF9A6A`, intensity 1.6, elevation 3–8°
  - Hemi sky `#9C6AA8` / ground `#4A3550`, intensity 0.7
  - Window emissives on at intensity 1.5

### 2.4 Cozy night (REF_020, 022, 007 night, 016 night)
- **[observed]** Deep navy sky (`#010821`→`#1F355A`) with a bright moon disc `#BCCCE4`. Cool blue ambient. **Warm practicals** as clear accents: lamp heads `#F3AE5D`, lit windows `#B28E5E`–`#F3AE5D`. Streetlamps throw **visible light pools** on the road (REF_007 f1853). The asphalt itself goes saturated navy `#061335`. Mid-tones stay readable (mean L 0.34–0.40).
- **Three.js:**
  - Moon DirectionalLight `#9DB6F0`, intensity 0.5–0.7 from behind/side (rim)
  - Hemi sky `#24406E` / ground `#0A0F1E`, intensity 0.45
  - Streetlamps: SpotLight `#FFC27A`, intensity 30–60, `angle 0.7`, `penumbra 0.8`, `decay 2`, `distance 10` (shadows off except the hero lamp), plus an emissive lamp head (intensity 4–6) for bloom
  - Windows: emissive `#F3AE5D`, intensity 2–3 on a random 40–60% subset
  - Exposure 1.1–1.2

### 2.5 Horror night (REF_009, 010, 003 late)
- **[observed]** Low-key, desaturated blue-grey. Mean L 0.21, with crushed blacks (p5 0.01). One cool key through the window (glass `#4F739C`). A **single warm practical** (bedside spill `#E3BB76`) as the only warm note. Large black negative spaces (closets, doorways, corridors). Threat figures are pure black silhouettes or dark bodies with emissive eyes or teeth.
- **Three.js:**
  - Moon key through the window: SpotLight `#8FA8D8`, intensity 6–10, hard-ish (`penumbra 0.3`)
  - Hemi `#1A2236` / `#050608`, intensity 0.15
  - One PointLight `#FFB866`, intensity 3–5, `distance 4`
  - Grade: saturation × 0.75, lift 0, slight blue toe

### 2.6 Overcast / fog (REF_003, 007, 004)
- **[observed]** REF_003 overcast: sky `#8E8E8D`, ground mist `#9F9F9C`, video saturation 0.33 (lowest in the set), almost shadowless.
- **[observed]** REF_007 fog: fog colour `#DFDFE1`. A near house wall reads `#ABADB4` and a house about two lots further reads `#DDD7CE`, i.e. almost fully fogged.
- **[inferred]** 50% fog at ≈ 1 lot (about 12 m) and over 90% by about 3 lots (about 35 m).
- **Three.js:**
  - `FogExp2('#DFDFE1', 0.055)` per metre
  - No sun shadows. Hemi only, intensity 1.2, sky `#E6E6EA` / ground `#8A8A8A`
  - Characters within 4 m stay crisp
  - Overcast variant: fog `#8E8E8D`, density 0.02, plus a low ground-mist billboard layer

### 2.7 Specials
- **Neon interior (REF_001, 005 arcade, 006 lab):** purple/blue ambient plus emissive screens, LED strips and rings driving bloom. Saturation up to 0.55 mean, the highest in the set.
- **Danger red flood (REF_002 f876, REF_004 f694, REF_017 alarm):** the whole frame is pushed to a red key with a red sky or walls. Implement as a red SpotLight plus a grade with a multiply of about `#FF6A5A`.
- **Flashback B&W (REF_017 f925):** full desaturation on the rendered frame.
- **Storm (REF_011, 022):** sky `#323A53`/`#1F3972`, wet road `#464565` with puddle reflections, lightning = a 2–3 frame white flash plus a bolt mesh.
- **Snow (REF_015, 016):** snow `#A9A6BE` in shade, i.e. **snow is blue-lavender, not white**, except where sunlit. Pink dusk sky `#EAC2D5`.

---

## 3. Shadows and ambient occlusion

- **[observed]** Strong **contact shadows and AO** under every prop and character and in room corners, especially in Tier B interiors (REF_008 library, REF_012 living room). Sun shadow penumbra is soft but the shape stays readable.
- **[observed]** Tier A (REF_001–003, 006) has harder, more game-like shadows and weaker AO.
- **Three.js (N8AO):**
  - `aoRadius ≈ 0.6 × character height` (about 1.2 m at R6 scale)
  - `distanceFalloff 1.0`, `intensity 2.5–3.5`
  - `color` = a dark warm tone (`#2A1A14`) for interiors and dark blue (`#141C2E`) for exteriors, so AO doesn't go grey
  - Keep `halfRes false` for close-ups (AO halos on faces read as dirt)

---

## 4. Bloom, emissives and glow

- **[observed]** Bloom applies **only to emissive sources**: lamps, screens, moon, neon, fireflies, police lights, spotlight cones, sparkles. It never applies to sunlit white walls; white siding and snow do not bloom.
- **[observed]** The halo is **tight**. A streetlamp core `#F9F5EC` falls back to the sky colour `#40291F` within about 80 px at 1080 width (REF_018 f511), i.e. about 7% of frame width.
- **[observed]** The moon has a soft halo about 1.5–2× its disc radius (REF_020, 022).
- **Three.js (UnrealBloomPass or pmndrs Bloom):**
  - `threshold 0.9` (on HDR before tone mapping), `strength 0.45–0.6`, `radius 0.3–0.4`. pmndrs equivalent: `luminanceThreshold 0.9`, `intensity 0.8`, `mipmapBlur`.
  - Drive bloom with emissiveIntensity 3–8 on lamp heads and screens.
  - Never let albedo whites exceed the threshold: keep the sun such that white siding renders at L* ≈ 0.86 (`#DADADC`).

---

## 5. Sky and atmosphere colours (measured, top → horizon)

| Preset | Top | Horizon | Source |
|---|---|---|---|
| Clear day | `#3F9DED` | `#86C7EA` | REF_021 f53 |
| Clear day (alt) | `#38AAF2` | n/a | REF_008 f1388 |
| Sunset | `#743761` | `#E79472` | REF_021 f3099 |
| Sunset (alt) | `#AB6193` | `#EF8169` | REF_013 f3763 |
| Dusk purple | `#4E207C` | `#C44661` | REF_005 f224 |
| Pastel pink | `#E1B7B8` | `#EAAF8F` | REF_018 f535 |
| Night cozy | `#010821` | `#1F355A` | REF_020 f370 |
| Night cozy (alt) | `#00011F` | `#142B5D` | REF_007 f1853 |
| Night soft | `#1D2646` | n/a | REF_022 f2270 |
| Night horror | `#080E1E` | n/a | REF_009 f307 |
| Overcast | `#8E8E8D` | n/a | REF_003 f61 |
| Fog | `#DFDFE1` | n/a | REF_007 f3763 |
| Storm | `#323A53` | n/a | REF_022 f1885 |

**[observed]** Day skies are **very saturated** (HSL S 0.8–0.88). The horizon lightens by about +0.13 L and drops in saturation. Gradients run over the top 30–35% of a portrait frame.

**[inferred]** Daytime aerial perspective: distant houses lift toward the horizon colour by about 20–35% at the far end of the street. Use `Fog(horizonColour, near 60 m, far 400 m)` on exteriors (Fog, not FogExp2), keeping characters out of range.

---

## 6. Depth of field (measured relative sharpness)

**Method:** Laplacian variance of the subject region vs the background region on full-res frames. Higher means sharper.

| Shot | Subject | Background | Reading |
|---|---|---|---|
| REF_021 f1541, medium full-body | 142.6 | wall 5.2 | **strong** bg defocus even at medium shot |
| REF_018 f275, medium | 103.6 | shops 14.4 | strong |
| REF_013 f2404, close-up | (flat face) | 1.7 | **very strong** |
| REF_005 f506, interior | n/a | **foreground** shoulder 2.5 | foreground also defocused |
| REF_008 f1388, wide field | 19.4 | far 99.3 | **no DOF on wides** |
| REF_017 f1017, aerial crowd | 30.1 | 38.7 | no DOF |
| REF_016 f2078, wide snow | 941.8 | 29.7 | mild |

**[observed, estimated by eye]** Background blur radius at 1080 px width:
- close-ups (CU): **15–30 px**
- medium shots (MS): **4–8 px**
- wide shots (WS) and aerials: **0–2 px**
- foreground frame elements: **20–40 px**

This is the main "premium" cue separating Tier B from Tier A.

**Three.js:** physically driven CoC from the camera's focal length and f-stop, focused on the speaking character's eyes.
- CU: f/1.8–2.8 equivalent (pmndrs `DepthOfFieldEffect bokehScale 4–6`)
- MS: f/4 (`bokehScale 2`)
- WS: off

**Engine rule:** `dof.enabled = shotSize <= MS`.

---

## 7. Materials (the "plastic" question)

- **[observed]** Tier B surfaces are **satin, not glossy**. Character plastic shows a broad soft highlight. The only sharp speculars are on brass knobs, car paint and chrome, glass, wet puddles and the glossy office floor (REF_002 reflections).
- **[observed]** Our PoC (`technical_benchmarks/poc_raster/trio.jpg`) shows hot specular spots on hair and heads that read as glossy toy plastic. That is shinier than the references.

| Surface | roughness | clearcoat | other |
|---|---|---|---|
| Skin / head plastic | 0.5 | 0.1–0.15 (roughness 0.4) | n/a |
| Clothing | 0.8 | n/a | sheen 0.3 |
| Hair | 0.38 | n/a | sheen 0.6 |
| Painted wood / siding | 0.7 | n/a | n/a |
| Brass | 0.25 | n/a | metalness 1 |
| Car paint | 0.3 | 1.0 | n/a |
| Floors: wood | 0.45 | n/a | n/a |
| Floors: glossy tile | 0.15 | n/a | SSR optional |

- Avoid `specularIntensity` above 0.5 on character materials.

---

## 8. Colour grading and tone mapping

- **[observed]** Split toning: light is warm, shadows are cool.
  - Day: shadows blue `#8D9CAE` against neutral/warm lit areas.
  - Night: navy ambient against amber practicals.
  - Golden hour: everything warm, shadows brown-orange.
- **[observed]** Day saturation stays high (mean 0.35–0.51), and **blacks stay lifted** (p5 ≥ 0.12 in day videos).
- **[inferred]** ACES Filmic desaturates and darkens saturated toy colours (blue skies, teal jackets, grass `#409708`–`#7DBA12`) and shifts bright blues toward cyan. Two options:
  - (a) Switch to `THREE.NeutralToneMapping` (Khronos PBR Neutral, r162+). It keeps albedo hues closer to authored values; recommended for toy colours.
  - (b) Keep ACES and add a grade pass: saturation × 1.15, contrast × 1.05, toe lift so day p5 ≈ 0.12.
- Recommended: A/B both against the measured palette (§5 and the JSON) and pick whichever puts sky top within ΔE < 8 of `#3F9DED` with white siding at `#DADADC`.
- Optional per-preset LUT (3D LUT pass) for the danger-red and B&W-flashback grades.

---

## 9. Gap list vs our engine (lighting, colour, depth)

1. **Tone mapping:** ACES alone likely undersaturates toy colours and crushes day blacks. Test NeutralToneMapping or a saturation/toe grade, using the §1 QC targets.
2. **No lighting presets** for golden hour, sunset, cozy night, horror night, fog, storm, snow. Build them as named presets (light rigs + sky + fog + grade) on each template.
3. **Fill colour:** shadows must go **blue** in day (sky env lighting). Our PoC shadows look neutral grey.
4. **Specular too hot** on character plastic. Raise roughness to about 0.5 and lower specular and clearcoat.
5. **DOF strength by shot size** is not enforced. References use very shallow DOF on CU/MS and none on WS.
6. **Bloom discipline:** emissive-only with a tight radius. Needs emissive practicals (lamp heads, windows, screens) in every night set.
7. **Practicals and light pools:** streetlamp SpotLight pools on asphalt and window spill are missing.
8. **Atmosphere:** no distance haze on day exteriors and no fog presets.
9. **AO colour:** tint AO warm (interiors) or blue (exteriors) instead of grey.

## 10. Coverage

- **Tone stats:** all 20 videos, every 4 fps sample (6,300 frames).
- **Hex palette:** 75 patches from 25 full-resolution cut frames, each patch checked on a swatch sheet with its sample box drawn.
- **DOF readings:** 12 full-resolution frames.
- **Lighting readings:** based on the 4 cut frames per video (80, viewed at about half resolution) plus all 20 shot sheets.
- **Uncertainty:** sun directions and intensities are inferred from shadows and are approximate. Hex values are post-compression, post-grade display values (sRGB) and include whatever grading the creator applied.
