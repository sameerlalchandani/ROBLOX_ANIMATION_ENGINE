# BENCH_022 training log

**Owner's directive (7 Dec 2026):** recreate REF_022 frame by frame and motion by motion, then re-render and improve until it matches. Treat this as the engine's training. Every improvement must become an engine default or a Skill rule, so that any later render starts at the final quality reached here.

**Scope:** this is a private benchmark. REF_022's script, characters and set ideas are the creator's work, used here only to calibrate quality. This copy is never posted or published.

**Why REF_022:** it is the hardest of the 20 references.
- 65 shots, rendered at a true 60 fps.
- A moonlit night street with glowing lamps.
- A storm with rain and lightning.
- Hands on door handles in close-up, with fingers.
- A 4-up split screen and a black beat.
- Day and night interiors.
- A dozen distinct characters.

## How each pass is scored
- **Side-by-side:** `compare.mp4` puts the reference and our render next to each other on the same timeline.
- **Per-shot metrics** on the start and end frames of each shot:
  - SSIM on 135×240 greyscale, for layout and structure
  - mean Lab ΔE, for colour and grade
  - luminance histogram distance, for exposure
  - edge-map overlap, for silhouette placement
- **Eye check** against the 100-point card, with notes per shot.

## Rule for every fix
The fix goes where it generalises: an engine module, a preset, a prop or template, or a Skill. Then it gets a line here under **Lessons → defaults**. Clip-specific values (a door's exact colour, for example) go only into `production.json`.

## Passes
(one entry per render: date, shots covered, scores, what changed, what is still off)

### Section 1, scene A: shots 1–3 (0–2.867 s), 7 Dec
Match is the 0–100 composite from `rae.bench score`, averaged over the first and last frame of each shot.

| pass | what changed | match |
|---|---|---|
| A1 | first build on `suburb_street`: moon and stars culled (far plane 600), royal-blue sky, wide sparse street | not scored |
| A2–A6 | new `lane` template, gable houses, end house, lantern lamp v2, timed push-in measured from the reference | not scored |
| A7 | lantern panes fixed (a comment had swallowed the code), tied-back curtains, moon craters | 44.1 |
| A8–A10 | night sky colour fitted from sampled pixels (three tries: too blue, too grey, close) | 42.3–44.0 |
| A11–A12 | whip easing fixed (`inQuint` did not exist), lantern glow gradient | 42.0 |
| A13 | shot 1 camera made steep (40°) and farther back; end house 1.4× | 54.6 |
| A14 | shot 1 camera too close (3.0 m); end house 1.1× | 52.7 |
| A15 | whip carries into shot 3 looking at the sky; darker night grass | 56.6 |
| A16 | shot 1 back to 4.2 m | **58.3** |
| A17 | Sameer: "look at the moon, the detailing in the house". Full-res crop review. Photo moon, sky refit, smooth walls, rebuilt end house, box hedges | 60.8 |
| A18 | lane houses face down the street (gable fronts to camera), mailboxes, shadowless moonlight, caption times from the reel | 61.0 |
| A19 | whip settle reframed, deeper lantern glow (one pass worse: 60.1) | 60.1 |
| A20 | whip settle pitched up 17°; lantern emissive lowered so ACES keeps it orange | **61.0** |
| A21–A23 | lantern reshaped (taller flared body, cap flush), camera re-aimed, hero lamp yawed to camera, shot 2 re-blocked | 61.5 |
| A24–A26 | shot 2 end solved from the measured frame; moon drifts during the whip (`moonTo`, new engine feature) | 62.3 |
| A27–A28 | photo moon rebuilt (pale crisp maria, soft limb, measured halo profile); lantern v3 proportions; stars resolution-independent; shot 1 camera from the road so the left row shows low-left | **62.5** |
| A29–A31 | shot 2 = hold, then long-lens tilt-down push (lantern rises up-left, street appears at the cut); split segments so 0.997 s lands on the measured frame | 62.6–63.0 |
| B01–B08 | porch scene (shots 4–9): new `porch` template, door tracks (open/bolt/keyhole), classic_child build, warm grade calibrated to measured siding/hall | 34 → 46.6 |
| B09–B11 | missing sine eases (crash), shot 5/7 kid moved to the door, cut-jump turn bug fixed, door satin paint; a +0.25 saturation grade crushed the door (B10: 30, reverted) | 46.8 |
| B12–B15 | door leaf 2.0:1 (measured by blue mask), hardware scaled with it, porch ceiling kept at 2.78 (lowering it shadowed the key), shot 6 re-solved as push-in + tilt-up with roof edge, 11k stars, bright moon, full back hair | 47.5 |
| B16–B17 | kid build: no neck, box hands, arms = torso length, head 0.85 of torso; gaze `{rel}` targets fixed (kid now looks back at mom); shots 5/7 re-aimed, mom back, door swing 56° | **48.1** |
| B18–B20 | keyhole NaN bug fixed, shot 7 turn re-timed from the reel, shot 4 pull-back outCubic; door/brass/pyjama/skin colours matched by region; fill 9→4.5, hall light deeper | 50.2 → **52.5** |
| B21–B30 | low shallow porch solved from the wide (ceiling 2.3, deck 1.8, overhang 0.7, dark fascia), key light under the ceiling, single door panel, hair casts no face shadow; key moves tested and rejected (close-ups drop 5–8) | **52.8** (plateau) |

Per shot at A16: shot 1 64.8, shot 2 60.7 → 49.2 (whip end), shot 3 44.4 (whip start) → 66.2.

Still off in scene A:
- Shot 1: the reference shows a few roofs low-left; ours shows none. The moon halo is broader and greyer.
- Lit lantern: the reference glows deeper orange with a thicker dark frame.
- Shot 3: the reference road has a warm lamp sheen; side houses sit closer at the frame edges.

## Lessons → defaults
(every lesson that changed an engine default or a Skill)

### Characters (7 Dec, cast sheet iterations 1–4)
1. **Prints:** `starTex` gives a five-point star print and `knitTex` gives rib knit. Patterns work on tops and bottoms: `pattern: "stars" | "knit" | "plaid" | "stripes"`. *(CharacterGenerator, materials.js)*
2. **Print scale on limbs:** limbs use about 45% of the torso's repeat count, so printed motifs stay the same size on arms, legs and pelvis. Without this, stars on sleeves came out tiny and crowded. *(CharacterGenerator)*
3. **Neck:** `body.neck: true` adds a short skin neck, as in the newer reference look (REF_022). The default stays off for the older flat look. *(CharacterGenerator)*
4. **Hands:** `hands: "fingers"` builds an R15-style hand with a palm, a three-finger block, an index finger and a thumb, each on its own joint. At rest the palm faces the body and the thumb points forward, so the fingers spread front to back. The pose key is `hand{L,R}: {curl, index, thumb}`. `point` and `thumbs_up` now pose the fingers, and there is a new `point_up` clip. *(CharacterGenerator, AnimationDirector)*
5. **Messy hair:** use chunky pointed clumps aimed by direction vector (crown clumps, side flicks, a swept fringe) on a mass that rises above the head.
   - Thin cylinders read as tubes or spikes.
   - A cap that reaches below the brows hides the eyes.
   - Fringe tips must stop above the brows.
   *(CharacterGenerator `messy`)*
6. **Long hair with a centre part:** use smooth side panels, front strands from the part, and a cap set higher so the forehead shows. Locks rotated near-horizontal read as horns. *(CharacterGenerator `long` + `part: "center"`)*
7. **Faces:** add a `smile` expression (open eyes, gentle smile). `happy` closes the lower lids, which reads as a squint on a decal face. *(FaceRig)*
8. **Test camera:** judge characters from a cast sheet (head close-up, full body, hand close-up per character). One wide frame hides every face problem.

### Sets, sky and camera (7 Dec, scene A passes 1–16)
9. **Measure, don't eyeball:** read framing from full-size reference frames. Read object sizes over time to get camera distance and speed, sample colours by region, and look at the ΔE heat map (`diff.jpg`). Tiled thumbnails misled me three times about sizes and positions.
10. **Night look:**
    - Sky stops are fitted to measured reference pixels: `#19243c / #27344a / #5f6464`.
    - Night grade: saturation 0.02 (day stays 0.28), bloom 0.75 at threshold 0.72.
    - Moonlit navy should never come out royal blue.
    - Night grass is tinted darker.
    *(WorldBuilder LIGHTING.night, engine.js)*
11. **Moon:** the moon is a real object with craters and a tight halo, placed per shot with `shot.moon` (a list is allowed, for a second moon). The camera far plane is 2000 so the moon (800 m) and stars are not culled. *(props.moon, World.update, engine.js)*
12. **Lantern street lamp v2:** square post, collar box, flared lantern with glass panes on the faces, a warm-white to orange glow map, a thin cap and a finial. Panes have 0–1 UVs. *(props.streetLamp)*
13. **Storybook lane set:** `lane` template with a narrow road that ends in a hero house, plus these props:
    - `gableHouse`: two storeys, gable facing the street.
    - `endHouse`: two wings and a porch bay with a blue door, brass knob and deadbolt.
    - `voxelTree`, `wallLantern`, `pottedPlant`.
    - Windows have tied-back drapes and coloured frames.
    - The hero house may be oversized (`endHouse.scale`), a storybook cheat the reference uses.
    *(WorldBuilder, props.js)*
14. **Easing:** added `inQuad`, `outQuad`, `inOutQuad`, `inQuart`, `outQuart` and `inQuint`. An unknown ease name now throws. It used to fall back to `inOutCubic` silently, which broke the whip timing. *(core/util.js)*
15. **Moves within one cut:** a shot can be split into camera segments (hold, then whip). A whip that crosses a cut must carry on in the next shot in the same direction: shot 3 opens still looking at the sky. *(build_scenes `scene()`; to move into the compiler)*
16. **Push-ins:** the street push-in in REF_022 decelerates hard (end house at 84 → 48 → 37 → 27 m at 1.5 / 1.9 / 2.3 / 2.7 s). Use a constant-speed lead-in followed by `outQuad`, so there is no speed jump at the join.

### Detail pass (7 Dec, scene A passes 17–20, after Sameer flagged moon and house detail)
17. **Judge detail at full resolution, never only the score:** render stills at scale 1 and crop the moon, the end house and the lamp next to the same crops of the reference. Score 58 hid a cartoon moon and siding the reference does not have. (`scratchpad cmp.py` → to become `rae.bench crops`)
18. **Photo moon:** `props.moon` paints a near-side moon in code: ragged noise-warped maria in the real layout, fine regolith grain, ~420 soft craters, rayed Tycho and Copernicus, limb darkening and a feathered edge. The glow is one additive plane of 8 moon diameters: a tight blue-white rim, then a long blue tail that lifts the sky. Per-shot `moon.glow` scales it (a cheated giant moon needs 0.5).
19. **Night sky refit:** `LIGHTING.night.sky = ["#2a3552", "#262c44", "#3c4669"]`. Frame-top sky lands on stop 1, not stop 0, so fit stop 1 to the top of a level shot. Measured within 5–10 RGB of the reference in shots 1 and 3.
20. **Moonlight casts no hard shadows** (`LIGHTING.night.sunShadow = false`). The shadow map blacked out the whole end-house front. Fill is a blue hemisphere (`#64749c` / `#3d3848`, 0.75) and moonlight 1.4 from behind the camera.
21. **Houses:** walls are smooth paint by default (`siding: true` to opt in). Deep 0.5–0.6 m eaves, a roof-coloured fascia instead of white bargeboards (`barge: true` to opt in), and a protruding belt course a shade darker than the wall (`whiteBelt` for lane houses). Red-brown smooth chimneys at `chimneyX`.
22. **End house v2:** narrower wings (4.7 m), grey-blue and butter walls, a big dark hip roof over the centre bay, an unlit white-framed upper window, a cream clapboard porch alcove with slim white posts, a brighter blue door `#3f74c8`, box hedges along the front.
23. **Lane houses face down the street:** in REF_022 every lane house turns its gable front toward the viewer, angled about 28° to the road (`lane.houseFacing: "street"`, `houseTurn`). 5.0–5.6 m wide, 4.5 m front yards with cream fences, white mailboxes and box hedges. The first pair starts right at the end house (`firstHouse: 1`). Facing the road hid every gable.
24. **Lamps:** iron `#262833` (not black), larger panes, unlit glass slightly emissive so the pane reads against the frame. The lit lantern emissive is 0.62: ACES bleaches brighter values to pale yellow. No lamp pair right in front of the end house (`lampFirst` = spacing).
25. **Roads and walks:** warmer asphalt `#857b80` with a soft clearcoat sky sheen, warm walks `#d9b39c`. Point lights at 4.5 with decay 1.9, so walls do not get orange hot spots.
26. **Captions follow the reel, not whisper:** `measure_captions.py` finds every caption change in the reference and DP-aligns them to the words. Whisper starts drift −0.29 to +0.19 s. `ref_caption_times.json` drives the captions.
27. **Per-shot moon drift (`shot.moonTo`):** a moon placement can interpolate across one camera segment with the segment's ease. A whip or tilt can re-stage the cheated moon without a visible jump.
28. **Photo moon v3:** the maria are distinct patches only ~8% darker and slightly bluer than the highlands (measured 0.91/0.94/0.98). Their edges are soft but defined, never cloudy smudges. Fine grain and about 900 tiny craters. The limb is feathered over 3.5% of the radius. Disc tint is (0.71, 0.76, 0.85) so the highlands land at about 215–225 after ACES.
29. **Moon halo profile (measured):** saturated blue, peaking at the limb. The sky lift around the moon fades out by about 2.5 radii and stays neutral blue-grey. A wide, strong lift turned the whole frame royal blue.
30. **Lamp v3:** the post is about 0.4 of the cap width (0.18 m). A small bronze bottom box sits under the lantern. Frame borders are thicker (panes 0.25→0.38 m wide). Iron has a faint navy self-fill so a backlit lamp reads navy, not black. Hero lamps get `lampYaw` toward their camera. The hero lamp of BENCH_022 shots 1–2 is `l2`.
31. **Stars** are sized in pixels at 1080 width and scaled to the render width. There are 2400 of them, with a few bright ones.
32. **Read the move from the reference before solving a camera:** sample 5–6 frames across the shot. REF_022 shot 2 is a long-lens tilt-down with a creep in, not a zoom-out push. The lens stays at the shot 1 value.

### Porch pass (7 Dec, scene B passes 1–17)
33. **Cut-jumps are not walks:** a path key less than 0.05 s after the previous one is a teleport across a cut. There is no arrival turn, because the old 0.45 s turn spun the kid to face the jump direction and showed the back of his head for the first half-second of shot 5. *(AnimationDirector)*
34. **Point targets fail fast:** gaze and look targets accept `[x,y,z]`, `"CHAR.part"`, `"camera"` or `{rel, offset}`. Anything else throws. `{rel}` used to resolve to nothing, so the kid never looked back at mom. *(AnimationDirector.resolvePoint)*
35. **Measure proportions with masks or a pixel grid, never by eye on downscaled sheets.** Eyeballing gave door aspect 2.0, then 2.3, then 2.0. The blue mask settled it: the REF_022 front door is 2.0:1. Hardware heights scale with the leaf (`k = h / 2.18`), and so do the panel mouldings.
36. **Don't move what the light depends on:** lowering the porch ceiling with the door put the roof edge into the key light and cost 5 points on the close-ups.
37. **Grade last, materials first:** a global +saturation/+contrast grade to chase the warm hall crushed the door to navy (46.8 → 30). Fix colour in the materials (siding `#dfc29c`, door `#3a7ee6` satin 0.78, hall `#f4cc94`) and keep the grade light.
38. **Classic kid build (measured):** no neck. Arms are exactly torso length and end in a flush skin block (`handH`), not jointed fists. Head plus hair is 0.85 of torso width (`bigHead 0.9`). Messy hair has full back coverage to the nape and layered back-crown clumps, because the shot 6 back view showed a bare scalp. *(CharacterGenerator)*
39. **Looking-up shots need their own sky:** `world.sky` repaints only the backdrop, so lighting stays calibrated. `world.stars {n, gain}` sets density (REF_022 shot 6 has about 10× our street density). `shot.moon.bright` sets a per-shot moon level. Named set pieces (`ground`, `porch_roof`) can be hidden per shot.
40. **Read every move first (again):** shot 4's walk-out only reaches the mat by 4.6 s, with mom's hands on his shoulders. Shot 6 is a slow push-in with a ~5° tilt up that reveals the roof edge. Both were wrong until sampled frame by frame.
41. **Solve set geometry from the wide, not by feel:** three measured lines (door casing width, deck front edge and fascia bottom) pin the camera distance, lens, deck depth and roof height together. REF_022's porch is low and shallow: ceiling 2.3, deck 1.8, overhang 0.7, wide at 6.6 m with a 32° lens.
42. **The close-ups are the key light's canary:** every key-light move costs 5–8 points on the knob and bolt inserts. Tune the key against shots 4a and 8 first, then fix the mediums with fill, materials and blocking.
43. **Hair never shadows the face** (`castShadow = false` on hair meshes). A steep porch key turned the fringe into a dark mask, and the reference faces are always fully lit.
44. **Regex edits need a render check:** scaling heights with `k` collided with a loop variable named `k`, so the keyhole went to NaN and silently vanished. Grep for shadowed names after a bulk edit.
45. **Mediums are now SSIM-bound (0.35–0.38):** framing and colour are within a few points. What is left is fine structure (hair clumps, face decals, siding texture) and the kid's acting poses. That is the next porch pass.


### Street and stroller pass (7 Dec, scene C passes 1–8, scene D passes 1+)
46. **Scene C (shot 10) best 65.8 (pass 3); pass 6 config at 65.7 is kept.** Lower key elevation (passes 4–5), a glossy dark road (pass 7, 64.9) and vignette 0.7 (pass 8, 64.4) all lost points and were reverted. What is left is SSIM (house layout), the bright bottom of the road, and a soft shadow blob where the reference has a thin strip.
47. **A per-scene key must stay put:** `world.sunDir/sunIntensity/sunShadow/shadowCenter/fills` override the preset per scene, and `placeShadowCamera` now reads `lights.dir`. Before this it re-read the preset every frame and silently re-aimed the sun. *(WorldBuilder.buildLights, engine.js)*
48. **Matched cameras opt out of occlusion dodging** (`"dodge": false`). The blocker logic moved a solved camera 0.35 m off its measurement. *(CameraDirector.prepareShot)*
49. **Rolled vehicles steer, they don't arrive-turn:** path keys with `steer` interpolate facing between keys and skip the arrival turn. Otherwise the stroller spun to face away at the end of its roll-in. Wheels roll from the distance travelled. A rider sits at the vehicle's seat (`vehicle {prop, opts, sink}`) with no walk cycle. *(AnimationDirector)*
50. **Find hidden cuts with frame differences before staging a shot.** REF_022 shot 11 is three set-ups: roll-in and push (to 15.15), the kid bent over the basket (15.15–15.5), then a fast rise and whip into a tight two-shot (15.58–15.78) and a slow push.
51. **Solve the camera across a cut from parallax.** The door (z = 0) and the baby's head (z ≈ 1) moved +92/+16 and +111/+55 px across the 15.15 cut. Two depths give translation and rotation separately: 0.14 m left, 0.29 m up, 1.8° yaw, 3.8° pitch down. The new `solvecam.py` least-squares fits position, yaw and pitch from known world points plus one distance, and it reproduces the measured 11a camera to 5 cm.
52. **Read the pose before naming it:** the "kneel" in 11b is a standing bend at the waist, visible as grey cuffs on straight legs at 15.30. A kneel clip was built and rendered before that was noticed. `bend_over`, `reach_down`, `read_note` and `kneel` are now in the clip library.
53. **Relative head sizes reveal blocking:** the kid/baby head ratio falls from 1.61 (11b) to 1.24 (11c) while the hood overlaps his torso. So he steps back toward the door as he rises. No scale cheat is needed. Measure our own head sizes off a render; the formula guess (0.23 m) was 2× off (0.49 m × scale).
54. **Held props** (`performance.holds [{prop, side, start, end, at, rot}]`) parent a prop to a wrist for a window. `performance.hide [{name, start, end}]` hides a named mesh, such as the basket note once it is picked up. A note read with the forearm toward the camera stands up along wrist +z (rot x 90).
55. **gait "slide"** moves a character between framings without a walk cycle. Hide the move inside a camera whip.
56. **Baby (measured on REF_022 16.4 s):** white almond eyes (`eyeAspect 0.78`) with large dark pupils, heavy skin lids (`drowsy`), no brows. A mid-blue pacifier shield about 0.33 of head width with a small pale-teal ring. Body proportions are measured relative to the head (`baby` build, `HEADS.baby`).
57. **Scene D (shot 11) passes 1–15: 48.6 → 50.05.** The wide frame a stays at 53.5; the tight frame b went from 43.5 to 46.6. What moved it: the kid's note hand brought into the lower left, a warm door spot only in 11c (`world.spots[].when`), the baby sitting higher so the light-blue legs show, and the kid's head and hair filling the upper left. A global warm fill (pass 2, −2) and a darker environment (pass 12, −0.45) both lost points.
58. **Time-windowed spot lights** (`world.spots [{from, to, color, intensity, angle, penumbra, shadow, when:[t0,t1]}]`) put a key on one set-up of a shot without touching the others. The `shadowSpot` is now just a spot with `shadow: true`. *(engine.js)*
59. **Fringe length is a measured parameter** (`hair.fringeLen / fringeN / fringeW`). In REF_022 11c the kid's hair covers 47% of the head block, with five chunky clumps whose tips rest on the brows. The old 0.36 left a bare forehead.
60. **Cheat between framings inside motion, never inside a still.** The ref's kid/baby head ratio changes 1.61 → 1.24 across a smooth push, and our proportions can't reproduce that physically. The kid's scale ramp (0.9 → 1.12, eased `scale` keys) and slide sit inside the 0.12 s rise. A blurred whip (motionBlur 4) looked nothing like the ref's clean push.
61. **Head-size calibration beats depth guesses:** the baby head was 18% small against the stroller in the wide (67 vs 55 px at 15.10). Fixing the head first, then re-solving the camera, made the tight frame consistent. Stroller hood size and tilt follow the head (`hoodScale`, `hoodTilt`).
62. **Expressions are read from the frame:** 11c is `frown` (eyes wide open, knitted brows, small frown), not `grumpy` (half lids). The baby's `drowsy` now has lid 0.5.

## Scene E: shot 12, Kevin sleeps on the slide (passes 1-8, 43.65 -> 50.15)
63. **Each scene gets its own exposure:** the porch grade (exposure 0.3) blacked out the open playground (region dE 72). `E_GRADE` exposure 1.2, saturation -0.05 brought it to 26.
64. **Solve the slide from its vanishing point:** the two chute edges meet at (925, -617), which gives a 37 deg incline heading 26 deg right of the view. A six-landmark least-squares fit alone was ambiguous because landmark identity was uncertain. The slide is now parametric (`width`, `wallH`, `wallT`, `floorT`, `lipR`, `bendStep`, `bendN`, `rough`). A long gentle bend reads as moulded plastic.
65. **The playground template is laid out around the camera axis:** the bed is square to the slide (bedAt is slide-local). Street, path, road and houses have offsets (`streetX`, `pathOff`, `roadOff`, `roadW`, `houseOff`, `houseStart`, `houseTurn`), plus `lampScale`, `lampLight` and `treeAt`/`treeScale`.
66. **Matte plastic for night slides:** at roughness 0.42 the chute bloomed into a white-orange highlight (region 73 dE). At 0.7 it reads as the ref's muted red.
67. **Stripes keep their pitch on limbs:** stripe density scales by segment length / torso height. Stars keep the old per-face rule. New: `top.buttons`, `body.bigHead` per cast, `bowl` hair (an ellipsoid dome whose rim sits at the brows, with rounded side locks and faint grooves), and the `yawn` and `asleep` expressions.
68. **New clips:** `carry_front` (two hands at the waist), `sit_down`, and `lie_back` (the whole body reclines about the hips: recline, legFlex, knee, arms, ankle). `extras[].when` puts a prop down mid-shot (the pillow), with a hold on the wrist until the same frame.
69. **Gait `slide` keeps keyed facings:** it previously faced its travel direction. Kevin shuffling back onto the lip turned his back and then lay down toward the camera. Slide keys now interpolate between the keys' facings, with no arrival turn.
70. **Track a bright landmark to get the camera move:** the lantern's top edge holds still until 18.05, then climbs at a steady 3.5 px per 0.1 s, so the camera does a linear push with no pan. The lamp-depth estimate said 1.04 m and the lip depth said 0.76; we use 0.85 because the lip covers more pixels.
71. **Check the ref timing at 0.2 s tiles before tuning poses:** Kevin ran 0.12 s late in every beat. He is also already at the left edge on the cut, not entering from off-screen.
72. **Key lights are time-windowed per beat:** the warm front key lights Kevin standing. It switches off once he lies down so the near lip falls dark, as in the ref.

### Shots 13–17: the dog, the doghouse and the padlock (scene F, 37.7 → 47.0)
73. **Hang the hasp where the ref hangs it:** the padlock sits dead centre on the door, not near the free edge. The doghouse prop now takes `plateX` (0 = hinge, 1 = free edge, default 0.5), and `lockAt` follows it. Every close-up camera then centres on the door, not on the lock.
74. **The door is a different wood from the walls:** the ref door is a darker brown-red (`doorColor` #8c3b26) against a deeper red wall (#b2361e). Before, both were the same bright red. `lintelOver` sets how far the lintel runs past the jambs. In the ref it sits nearly flush.
75. **Measure framing from the lintel and the ground line:** the opening width and lintel-to-ground height in pixels give the camera distance and height directly (px/m = column px / view height). Shot 15 sits 1.47 m out at 0.31 m eye height, and shot 17 sits 1.57 m out at 0.46 m. The ref door aspect differs between shots 15 and 17 (a cheat), so `doorH` 0.52 is a compromise.
76. **Props can change size per shot:** `anim` keys take `s`, a size multiplier on the base scale. The ref draws the padlock about 1.5x bigger in its close-up (shot 15) than in the peek shot (17), so the lock keys `s` 0.66 from the cut into 17.
77. **Per-shot grade:** a camera shot can carry `grade` {exposure, saturation, contrast, vignette} over the scene grade. HueSaturation is very sensitive: +0.25 clipped the walls to pure red, and +0.06 already crushed the blue out of the lawn. Keep shot grades within about ±0.05 saturation and move exposure instead.
78. **A peek reads through head position, not body size:** the dog peeking out in 17 sits at 0.75 scale, sunk 0.08 m so its head fills the top of the gap. The door opens to 45–65° (it is foreshortened to under half its width). The dog ducks back in before the door shuts so it never clips through.
79. **Timed props work for one-shot foreground dressing:** the dark bush in the bottom-left of shot 16 is an `extras` bush with `when`, so it stays out of shot 13, which shares the same side of the yard.
80. **Yard house details are part of the match:** the ref house shows one column, a tall 4-pane window over a brown door with a porch sconce beside it, no curtains, and a dark roof edge instead of white bargeboards. New `gableHouse` option `sconce` {intensity, reach, glow, dx, y}: a dark lantern with a lit glass and a short warm point light. Keep the glow under 1, or bloom turns it into a white blob. `houseScale` shrinks the house to the ref's toy scale next to the fence.
81. **Moon placement is checked per shot:** shot 16's moon was set from a guess (760, 140) and sat in the wrong place, half size. Re-measured, it is at (874, 288) at the same 80 px as shot 13. Glow 0.4: the ref moon is a clean disc with only a faint halo, not a blue ring.
82. **Bushes are smooth spheres:** the ref bushes are soft round blobs, so the `bush` prop now uses icosphere detail 4 (it was 1, which looked faceted) and takes a colour. Night yards use dark greens (#2f6b3a). Tall bushes peeking over the fence are raised extras placed behind it.
83. **Fence boards:** `woodFence` takes `boards` (per 1.8 m panel; the ref has about 12, not 6) and a colour. The ref fence is light tan (#c8a070) and angled about −12° so it recedes toward the house.
84. **Re-dress per shot when the ref cheats:** shot 14 sees the house square behind the doghouse, which the wide shots (13/16) make impossible. A second `gableHouse` extra with `when` limited to shot 14 matches the ref's set dressing without breaking the wides.
85. **Reshoot snout gags with a stand-in prop:** the snout under the padlock in shot 15 is a `dogMuzzle` extra (a fur-coloured rounded box with a nose) that `anim` keys push out 0.15 m under the lifted lock. The whole dog would have to clip through the door. Extras now take their `name` as the object name, so `anim` can key them.
86. **The lock leans at rest:** it hangs off a protruding staple with its bottom against the door, so its base tilt is rx +14 and the top face reads. The chrome is greyed (#c9ccd2) so it stops blowing out to flat white in the close-up. The hasp plate is wider (0.18 × 0.12).
87. **Score after each camera idea:** a higher shot-14 camera looked wrong on the sheet but scored better (49.8/52.0 against 49.0/50.5). Keep whichever the metric prefers when the visual difference is a toss-up. Scene F now scores 52.4 (shot 13 52, 14 51, 15 50, 16 57, 17 52).

### Shot 18: the lane full of pyjama kids (scene G, first pass 68.1)
88. **Solve a dolly from two sizes:** the kid shrinks 285 → 158 px (5.97 → 10.8 m) and the crowd shrinks by the same 4.8 m. So the kid stands still and the camera pulls straight back. With the road's vanishing point on the centre line the camera is level, and foot heights give a lens rising 1.63 → 1.84 m. One measurement pass got 68 on the first render.
89. **Crowd placement from the feet:** each extra's distance = f · height / pixel height (1319 · 1.29 m / px at 0.79 scale), and x = (cx − 270)/f · d. Extras whose |x| is past the road's half-width stand on the 0.18 m curb.
90. **New prints:** `dots` (staggered polka dots) and `vstripes` (vertical stripes) for top and bottom, with limb density reduced the same way as stars. Six cast kids P1–P6 (yellow, teal stripes, pink, grey, white, orange) reuse the KID build with their own skin and hair.
91. **`still: true` in a performance turns off the idle sway:** Roblox crowds stand rigid. Breathing, weight shift and head drift turned the kid slightly off-axis against the ref's dead-frontal stand.

### Shot 19: the huff (scenes H + I, first passes 60.2)
92. **Find hidden cuts with a frame-diff scan** before building: shot 19 cuts at 30.0 from a house front to the lane. `scene_span(name, ta, tb, world, cam)` builds a scene for one side of a hidden cut, and the runner concatenates them.
93. **Frontal house shot = the backyard template with `doghouse: false`, `fences: []`, `bushes: []`, `stones: 0`** plus the new `street` {z, walkW, roadW, roadColor, walkColor} sidewalk and road strip. `gableHouse` takes `windows` per floor ([2, 3]: three upstairs) and `winGlow`/`winColor` for dim curtained rooms (0.3, not 0.62).
94. **Level framing from a facade:** width in px gives f/d (340 px over 6 m = 56.7 px/m → 23.3 m at fov 40), and the base line's drop below centre gives the lens height (160 px → 2.82 m). Parallel verticals confirm a level camera.
95. **Dust and smoke are soft sprites, not spheres:** translucent spheres read as bubbles with hard edges. `dustPuff` is a cluster of camera-facing sprites with a radial alpha texture. Puffs hug the roof slopes and skirt the base, dim (#8c817d at 0.42 opacity) and keyed in with `s` from 0.01.
96. **Fix histogram before shape:** 19a started at hist 0.07 (45.9). The sky was too saturated, the road unlit and the facade too bright. A lighter sky, a warm road spot and a dimmer front fill took it to 61.3 with no geometry change.

### Shots 20-21: the storm lane (scene J, 29.0 → 55.2)
97. **Solve the horizon from equal objects, not from the road:** every lantern top sat on one line (y 373), so the lens is at lantern-top height (4.35 m) and the lamp heights 217/97/62 px give 26 / 61 / 97 m. The road's own vanishing point (y 410) was off by 3 degrees of pitch. With the horizon fixed, the kids measure 1.7 m: the ref draws them big here, so they play at scale 1.04.
98. **Storm world switches:** `stars: false`, `moon: false`, `rain` {count, area, speed, length, wind, color, opacity} (LineSegments in a box that rides with the camera), `flashes` [{t, dur, gain, rise}] (exposure lift read by the engine), `hemi` [sky, ground, intensity] for a neutral grey light instead of moonlit blue. Rain stays faint (opacity 0.1, 2500 drops); dense rain washes the frame white near the horizon.
99. **Clouds are one painted backdrop, not sprites:** `cloudDeck` paints ~260 radial billows top-down on a canvas (dark bellies, a few lit tops), fades its bottom into the fog and is unlit and untoned. Soft sprites made a flat band; small billows made fish scales.
100. **Lightning = flash curve + bolt + localised glare:** time the flash from luma (64 → 126 at 32.38, 140 peak, back by 32.7). A global exposure lift alone whitens houses that stay dim in the ref, so keep gain about 2.3 and add a flash-linked additive `glowDecal` on the wet road (opacity follows `world.flash`). A spotlight for glare floods the foreground at grazing angles, so don't use one. Bolts stand in front of the cloud deck (d 50), jagged with forks and an additive halo.
101. **Wet road = steady sheen decal + glossy dark asphalt:** night env reflections are too dark to brighten the mid road, so a static `glowDecal(..., flash=false)` down the centre does it. Street palettes come through `house.walls` / `house.roofs`; `voxelTree(seed, scale, color)` takes a leaf colour.

### Shot 22: close on the post, Kevin blows past (scene K, 42.8 → 51.1)
102. **Characters keep keyed facings only with `gait: "slide"`:** a moving character without it turns to face its travel, so Kevin flew in side-on to camera. Any drifting or flying body needs `gait: "slide"` on every moving key.
103. **`fly_roll` (hips roll about the pelvis) + `carry_front` + a held pillow = blown through the air asleep.** Roll −90 puts the head screen-right when facing the lens. Hold the root path at the body centre height minus the hip height; don't lift the pose.
104. **`hug_post` {side, flexNear, abNear, bendNear, flexFar, abFar, bendFar, turn}:** the near arm wraps the far side of the post and the far arm crosses to meet it. Keep the far flex at or under 60, or the forearm crosses the face.
105. **Re-stage a street per shot instead of fighting it:** the close-up needed the end house about 40 m off, so the scene reuses the storm street 70 m nearer the end, re-placing the cloud deck, puddles and sheen (STORM_K). Widening the road (lampInset 0.3) puts wet road, not sidewalk, under the lower right.

### Shot 23: low over the flood (scene L, 45.9)
106. **`waterMirror(w, l, tint)` = three.js Reflector:** a low lens over a flooded road needs the real mirror (kid, lamp and house reflected). Use a grey tint (#a4a8bc); dark tints read as black water.
107. **A room shell that reaches the wall face pokes through it:** the bright ceiling band came from z-fighting. Stop the interior boxes 0.25 m behind the wall.
108. **Read a house off its features, not the template:** door at 95 px gives 12.5 m, and peak and eave heights give the width (5 m, two windows a floor). The shot-19 house at 6 m wide put its peak out of frame.

### Shot 24: Dad in the window (scene M, 65.0)
109. **New props:** `bigWindow` (wall with an opening, bevelled frame, cross mullion, pinched curtains, warm emissive room), `partyHat` (rainbow cone, spiky pom-pom) and `partyHorn` (rainbow tube along +Z, pink rim). Holds take `joint` ("head") and `opts`, so hats and horns ride the head.
110. **`body.dims` overrides build proportions per cast:** the ref Dad has a small head on huge shoulders and a long torso. Match the head size with `scale` and distance first (0.75 at 1.9 m inside), then widen and lengthen with dims (torsoW 1.15, armW 0.36, torsoH 0.9).

### Shots 25-29: Valentine's camp-out time-lapse (scene N, 63.1 → 64.5)
111. **Solve a locked-off lane from two lamps:** lamp px height gives distance (f·4.17/px), then the two base rows give the horizon and the lens height together. That gave horizon y 708 and lens 4.24 m, pitched 5.5° down, and every lamp, the tent and the kids landed on their ref pixels first try.
112. **`world.timelapse` keys:** sky triple, fog, hemi, sun {dir, color, intensity}, exposure, env, stars, moon, disc, discDir and lamps, smoothstepped between keys. Every field holds until the next key sets it. The sky becomes a shader dome so it can change every frame. `discDir` lets the painted sun sit apart from the key light.
113. **Pin sky colours to elevations (`skyEl`):** the equirect gradient puts "mid" at 36° up, so a level lane camera only ever sees horizon colours. Pin the three sampled colours to the elevations the frame shows: frame top 15°, middle 8°, horizon 3°.
114. **Un-grade the sky:** the dome goes through ACES at the scene exposure and brightness/contrast in sRGB like everything else. Uncompensated, day skies came out pale and night skies crushed. `Timelapse` now solves backwards from the wanted final colour; the residual is bloom, so day tops are keyed a touch bluer.
115. **A time-lapse cuts, it doesn't blend:** the kids pop from sitting to lying at the 38.983 frame jump. Actions take `in`/`out` 0.001 so the pose snaps; default envelopes made them stand up mid-blend.
116. **Twilight lifts the shadows:** at dawn and dusk the ref's 5th percentile sits at 33 against our 16. Keying hemi 0.75 into the twilight keys took 39.2 s from 59 to 66. Day needs hemi 1.5 under a low sun, or the road, at n·l 0.2, goes grey.
117. **New props:** `heart` / `heartGeometry` (puffy extruded heart), `heartGarland(len, {n, sag, size, colors})`, `heartBalloon(color, size, lift, lean)`, `aTent`, `campLantern`, `smoresPile`, `sleepMat` and `sleepBag`. Lane options: `house.garland` (eave and belt rows), `lampBalloons` (tied to every post) and `roadClearcoat` (0 = matte, no key streak).
118. **Keep comments out of the middle of code lines:** a comment patched into the road line commented out its own `W.add(road)`, and the lawn showed through as a green road.
119. **Sitting on the ground = knees up (flex 120, knee 120, drop 0.42):** legs straight out show the shoe soles to the camera as white cards.

### Shot 30 (scene O, 40.0-43.8): falling maple leaf, tilt down onto the autumn street. Score 60.4 (pass 7; first pass 57.65)
120. **Track a prop in screen space:** the leaf's path was read off the ref as pixel points, and each one was pushed 1.65 m along that frame's camera ray (`oray`) into world `anim` keys. It lands where the ref has it whatever the camera does. Park it with a final key far below the frame, or the tilt brings it back in.
121. **Tilt + truck = a segmented dolly:** pitch and x are keyframed curves sampled at the cut times. The kids are pinned by one feet line (OKZ); everything else is measured from the 41.8 frame (house bases → horizon → pitch).
122. **Measure on a gridded side-by-side before changing pitch:** one mis-read flipped the error from 130 px high to 100 px low. Houses' bases and feet moving together = pitch; only the kids moving = their scale or place.
123. **Warm lights compound:** sun, fill and hemi all peach turned the pale paving to brick (151/80/65 vs 183/142/131). Keep the lights near-white-peach and let the sky and the leaves carry the orange.
124. **Backlit street = black fronts:** with the sun behind the lane, navy pyjamas, dark skin and stroller bases fell to 0 luma (38k px vs the ref's 7k). A strong frontal fill (1.6) fixed the histogram. The ref lights its faces even at sunset.
125. **Key exposure across a tilt:** a sky bright enough for the street frames blew the leaf-against-sky frame (hist 0.93 → 0.40). A second timelapse key after the whip carries the lift.
126. **New props and options:** `mapleLeaf` (centred blade, notch-hung stem), `leafLitter` (instanced, per-leaf colour), `autumnTree` (crown shingled with 0.6 m maple stamps, dark outlines), `slab`. Lane options: `lampLast` keeps poles off the lens, and `endHouse: false` ends the lane on a lone voxel tree.

### Shots 31-32 (scene P, 43.8-45.35): the gang at the night slide, push onto Kevin. Score 49.6 (31: 57, 32: 43)
127. **Solve the camera with the uncertain dimension free:** the shot-12 slide (4.2 m chute) couldn't produce shot 31's view. With the chute length as an unknown, plus a horizon pin (background fence line at y 1050), the solve gave 3.7 m. The deck-height read (the KID's feet 750 px above Kevin's seat) then set 2.9 m. Sets get resized per shot like characters do.
128. **Read sizes at the grid's real scale:** a half-res side-by-side with full-res labels made me misjudge sizes twice. Measure in one coordinate system or measure in code.
129. **Kids sitting on the run-out:** legs straight showed soles (lesson 119 again). The ref close-up has shoe tops visible under the pillow, so knee ~35 with the feet resting down the chute and the lens at thigh height, tilted up 7.6°.
130. **Static props over hand holds for still characters:** the hand-held pillow inherited the carry pose's roll. For a still kid, place it in world space, square to him (`rx 90` stands the pillow prop up).
131. **Close-ups expose cartoon detail:** Kevin's bowl hair gets pumpkin ribs (`hair.ribs`, `ribDepth`). The pillow gets `puffy` (fat centre, thin pinched edges). New hair style `puffs` (two afro puffs with ties). New cast: PUFFS and GLASSES.
132. **Close-up light ≠ wide light:** the moon fill that suits the wide shot turns a close-up's whites blue (B 124 vs 97). Cut the fill to 0.1 and warm the pillow; a brighter key worsened the histogram (hist 0.57 → 0.36), so it was reverted.

### Shot 33 (scene Q, 45.35-48.633): the night kitchen cookie-jar raid. Dad on a stool, Mom steadying it, both end up stuffed
133. **Solve the camera from three known heights, not one figure:** my first solve used Dad's height alone and returned 2.0 m up, pitched 8.9° down, with the back wall 16.7 m out. Everything came out too big and too close. Then I used three known heights: counter base and worktop (0.9 m) gave 10.8 m; stool base and seat (0.62 m) gave 4.54 m. Solved together they give a lens 1.22 m up, horizon y 426 half-res (2.3° down). Check: a 2.7 m ceiling at 10.8 m lands on the ref's wall-top line (y 245). Dad then measures 1.55 m, not 1.95 m.
134. **Pitch sign:** with `y = 960 − f·tan(elev + p)`, a positive p tilts DOWN. Build `lookAt` from the solved sign; I aimed up once.
135. **Parents are slim blocks, not the kid's chunky build:** measured torso 110 wide × 170 tall, legs 160, arms 40 wide. `classic_adult` (torso wider than tall, thick limbs) read as a fat child, so DAD33/MOM33 use `body.dims` (torsoW 0.44, armW 0.17, legW 0.2, shorter legs). `classic_adult` already carries the 1.27× adult scale, so don't add a perf scale on top. Scale to the measured height instead (Dad 1.07, Mom 1.15).
136. **Engine bug, cyan blues (default fixed):** positive HueSaturation pushes a ~0 channel slightly negative on saturated colours (blue rug: red 0 → −0.01). The sRGB encode in front of BrightnessContrast then does pow(negative) → NaN. The haze can't lift NaN (cyan rug, teal window pane, teal bowls), and bloom smears it into wavy blobs. `ClampEffect` now sits between saturation and brightness/contrast in every render. A clamp after tone mapping or inside the haze does not fix it: the NaN is born after both.
137. **Grade haze is corners only:** the ref's mid-edges stay dark (54-81) while the corners go milky (190+). TintHazeEffect gets `hazeCenter` and `hazeRange` (smoothstep on distance; Q uses [0.6, 0.9]). Sample a 5×6 colour grid ref vs ours before tuning a grade by eye.
138. **Downlights hung lower:** a point light 15 cm under a flat ceiling paints hot streaks on it. `downDrop` (0.7 m in Q) leaves the ref's smooth ceiling gradient.
139. **Depth order from screen size:** the shelf post is 630 px tall with its base at y 880, so it stands 3.54 m out, nearer than Dad (4.54 m). Dad's arm only crosses it above its top. The open front faces left-front (ry −53), seen at a grazing angle.
140. **New kit:**
    - `kitchen` world template: fridge, teal base units, worktop, wall cupboards, tiles, gingham-curtained moon window, downlights.
    - Props: `cookieJar`, `cookie`, `stool`, `shelfUnit`, `roundRug` (matte paint, not fabric), `cheekPuff`.
    - `reach_up` clip with per-arm `flexL/R`, `bendL/R`, `lookYaw`.
    - Cheek puffs are head-joint holds about ±0.1 local (the head frame is small: ±0.2 floated outside the face).
141. **Cuts can be transitions:** shots 33-35 are joined by blurred cross-dissolves, and the cut frame alone scored 32.7 as a hard cut with a whip. The new splice step `rae.transitions` reads the scene's `intro` and `outro`:
    - `intro` `blurDissolve`: the previous clip's last frame fades out over ~0.1 s while the new shot sharpens from sigma 22 over 0.2 s.
    - `outro` `blurOut`: the clip's own tail blurs up, mildly (sigma 8 over 0.08 s); 20 over 0.12 s killed the edge score.

    Frame a went 32.7 → 54.4. `runS` applies it automatically, and the final bench assembly must too.
142. **Push-ins accelerate:** shot 33's ref framing at 48.0 is nearly the 46.0 framing, yet by 48.56 Mom is 1.4× bigger. Use an `inCubic` push of ~1.3 m. A linear or `inQuad` 2.2 m push overshot (score b 42.8 → 36.1).
143. **Pitch sign, again (shot 34):** the horizon sits ABOVE the frame centre, so the lens tilts DOWN. I wrote "up" in the first draft. Derive the sign from the formula every time, never from the words.

### Shot 34 (scene R, 48.633-49.717): Zoe hops in front of the slide and waves. Score 45.2 (pass 2)
144. **Read the set from what's nearest the lens:** I read the slide lip's ground edge as 5.7 m out, but its 560 px width (a 0.78 m chute seen square-on) puts it at ~4 m, right behind Zoe. Use widths of known objects before ground edges of raised ones; the lip sits 0.16 m up. The chute climbing to the upper right puts the lens to the slide's right (+x, slide-local), at ~25°, not 40°.
145. **Hop-ins keep their facing:** a character entering sideways turns to face her travel unless the keys carry `gait: "slide"`. Zoe kept her back to the lens until I set it.
146. **Kid close-ups need kid proportions:** at 3 m the ref girl has legs as long as her torso and a head ~0.72 of the torso width. New per-cast `body.dims` (legUp 0.36, legLo 0.33, bigHead 1.05) plus `hair.puffX/puffY` (puffs wide apart, high on the head).
147. **New kit:** `moons` print (`moonTex`: tilted crescents) and `shoes.style: "bunny"` slippers (puffed toe, tall ears with pink inners, bead eyes, nose). New cast: ZOE.

### Shot 35 (scene S, 49.717-53.15): over Zoe's shoulder at the lit window, the parents dancing behind the curtain under disco lights
148. **Zoom vs push:** between 49.8 and 51.7 the window AND the foreground girl both grow ~1.45x with no parallax, so the lens is locked and zooming (`fov` 40 → `fovTo` 25). A push would have swept her out of frame long before the window doubled.
149. **Silhouettes:** dark-plum (#4e3c4a) copies of the parents (SILDAD/SILMOM), raised on a hidden riser 1.1-1.3 m behind the opening, swaying with `gait: "slide"` keys. Pure black and 0.5 m from the glass blotted out the window glow.
150. **New kit:**
    - `discoSpots` prop: soft coloured ellipses on an oversized additive plane inside the wall, spun with `world.anim` rz, swapped pink/blue → green with `when`.
    - Whip-pan intro in `rae.transitions` (`kind: "whip"`, a horizontal smear decaying over 0.12 s).
    - Reused shot 24's `bigWindow` with a warmer, dimmer glow (glowI 0.85); the ref room reads peach, not white.
151. **Facing sign check:** + facing turns the character toward camera-right in these setups. When unsure, render a single still before burning a full pass.

### Shot 35 pass 2-3 (31.8 -> 41.35)
152. **Time camera moves on a 0.1 s ref strip, never from two keyframes.** Shot 35 holds wide to 50.45, pushes in to 51.1, creeps tighter to 52.92 and eases back out. One zoom across the whole shot missed all four beats and the 51.0 frame. The same strip gives the cue times for silhouettes, spots and the colour change.
153. **Silhouettes behind a sheer** (new `bigWindow({sheer: {color, opacity, glow, z}})`). This is a glowing translucent panel across the opening, behind the curtains. Use a plum tint at about 0.24 opacity over a near-black cast (#2e2232). That gives the ref's soft plum shadow shapes. A warm sheer above 0.35 lights the dancers tan and erases them.
154. **discoSpots clipping and blend.** Sit the plane inside the wall's thickness (z -0.09) so the wall hides spots outside the opening. Use `blend: "normal"` on a bright glow, because additive washes the spots to white. Use smaller spots (size 0.85, n 110).
155. **`boxHedge(w, h, d, seed, color)`** now takes a colour. The seed stream is unchanged. Shot 35's armchair-like hedges are sage #6a9a78, not the default saturated green.
156. **An over-the-shoulder kid is three-quarter back** (facing about 150), never 180. The ref shows her cheek and eye from the first frame. Measure her head from the hair top to the chin and place her by that (here 1.8 m off, 0.3 m left).

### Shot 36 (30.4 -> 39.75; pass 3 kept, 39.5, the closest hand placement)
157. **Shoulder Euler order is YXZ.** Abduct acts on the hanging arm before flex. So a raised arm crosses the body with the shoulder TWIST, not abduct.
    - New clip `push_glasses`, fitted: flex 75→92, swing −80 (negative = across), elbow bend 78, wrist roll 65, chest turn 15 with the head counter-turning.
    - Bend 120 tucks the hand beside the head. Swing −90 puts it behind the head.
158. **Four-up pose diagnostic.** Clone the character four times in a temporary scene JSON, each with different clip params, in one wide still at 11 s. That replaces four full close-up renders. Use it whenever a new pose won't land.
159. **Lens glint** is a post effect: `rae.transitions` `glints [{t0, t1, x, y, r, gain}]`. It is a hard lens fill plus a soft halo, swelling on a sine. Glints flow through `scene()` like intro and outro.
160. **New kit:**
    - Glasses `size` / `spacing` / `round` / `wire`. Jack's round wire rims are size 0.185, spacing 0.235.
    - `gamepadTex` and the `"gamepads"` print.
    - `bigWindow` sheer and `boxHedge` colour (from shot 35).
    - JACK36: messy blond hair, dark brows 0.034 thick, eyes 0.17 apart and 0.12 big.
161. **In extreme close-ups the background's brightness drives dE.** The ref background behind the face is dim (#48–5a). Drop the lamps and spots in view and dim the slide (#5a4a58). A warm 0.75 key keeps the skin peach. Pass 1→2 went 30.4→39.75 from that alone.

### Shot 37 (52.65 on the first scored pass)
162. **Dark interiors at night need real light.** Moonlight does most of the work outdoors. Inside a roofed room with `sunIntensity` 0, one fill at 1.0 renders black (faces #06081e). The den's working rig:
    - Front TV fill: #b8c8ff at 3.2.
    - Plum back fill: 1.2.
    - Hemi 1.6.
    - One warm practical: 6.0.
163. **Seated pairs: measure the head height against the sofa back and the table edge together.** Raising the camera fixes one and breaks the other. Here the people were simply too small: Mom 1.15, Dad 1.15 with `sit_down` drop 0.22.
164. **New kit:**
    - `den` template: a bare room. Everything else comes in as extras, plus an optional `lamp`.
    - Props `chunkySofa`, `popcornBowl`, `gamepad`, `bookcase`, `drapes`.
    - Clip `hold_gamepad`: flex 35, swing −45 (across), bend 85, plus button-mash bob and sway.
    - Held pads are world extras placed at the hands. That is simpler than hand-space holds for a locked-off shot.
165. **A recolour toward the sampled means can lower the score.** Pass 2 moved every region toward the ref's mean and dropped SSIM and hist (50.05). Change one region at a time, and keep the best pass.

### Shot 38 (35.05 → 46.4, pass 6)
166. **Solve scale from proportions first, distance second.** Head width alone put Mom 1.4× too big. The working constraint is head width *and* eye-above-counter in the same frame (ref: eye sits 1.8 face-widths above the island). That says Mom scale 1.3 against the stock 0.89 worktop, lens 1.61 m pitched 5.9° down, camera 3.84 m off. Pass 3→4 went 31.55→45.85 from the re-solve alone.
167. **Measure the back wall from the worktop line, not the pane size.** The back worktop's screen height fixes the wall distance (6.1 m here). Pane count and size follow from it (6 × 4 lights of 0.3 m).
168. **Kitchen day kit:** `fridge: false`, `uppers: false`, `pane: false` (a real opening in the back wall, frame as four bars, the yard shows through), `panesX/panesY` muntin grid, `sunDir` from behind the house so the yard is lit. Trees seen through a window: `voxelTree` scale ~0.6 at 12 m, muted #7e9a62, a near-white sky slab.
169. **Waterfall island = three slabs:** a thin top (0.08), a side panel, and a shaded recessed back panel (#a07a58). A solid white block reads as a fridge and wrecks dE under the counter.
170. **Daylight variants of cast are allowed.** Night lighting hid that Mom's knit is salmon pink; `MOMDAY` / `KIDDAY` copies carry the daylight colours without disturbing the night shots.
171. **A global warm tint can cost hist more than it gains dE.** Pass 5's stronger tint cut dE but dropped hist 0.47→0.36. Fix regions locally, keep the grade light.

### Shot 39 (31.3 → 42.55, pass 5)
172. **Find the horizon from a receding line before solving the lens.** The fence top drops from y 455 to y 560 as it recedes, so the horizon sits ~y 585, not at frame centre. With feet y 835 and eyes y 310 that forces a LOW lens (0.67 m, pitched 4.6° up). Eye-over-feet ratio alone fixes lens height relative to the character; fov stays 40.
173. **Garden kit:**
    - Props `hose` (Catmull-Rom tube), `hoseNozzle` (barrel points down, tipped toward camera; `userData.tip`), `waterSpray` (thin translucent streaks, opacity ~0.18).
    - Clip `pat_head` (arm out and up, forearm drops onto the head, rub).
    - `hold_gamepad` takes `abduct`: elbows out plus swing −95 brings standing hands together at the hips (two-handed hose grip).
    - `grassTufts` takes a colour: sunlit foreground blades are olive #8ab84a, not lawn green. Dense (7000) and short (scale 0.6), or they read as spikes hiding the feet.
174. **A tuft field's area is centred on `at`.** A 14 × 12 field at z −3 reached the lens and buried the characters. Keep every field's near edge clear of the frame bottom.
175. **Day exteriors go blue in the shade.** Sun behind the subject leaves fronts lit by the blue hemi (pants #6d8395 for #918f8f). A warm front fill (#fff2e0 at 0.8) plus a warm tint [1.08, 1.02, 0.9] fixed it. A deeper sky override keeps the sky blue under that tint. Then set the exposure from the frame mean (1.15 overshot: 35.25; 0.9: 40.2).
176. **House orientation by what the ref shows.** A gable end at the frame edge means the front faces the camera (yaw ±20). Yaw ±90 shows the eave wall and the roof slope. Solve the corner's screen x at an assumed distance, then rotate the corner offset into the centre.
177. **Shallow DOF didn't pay here.** f2.8 softened the trees but cost edge more than it gained SSIM.

### Shot 40 (42.65, pass 6)
178. **Measure three scale rates before choosing push or zoom.** Background ×1.1, foreground pickets ×1.3, people ×1.37–1.5 means a short dolly (not a zoom), with the people also stepping toward the fence. A pure zoom (pass 2) blew the houses up and scored 40.9.
179. **The score can prefer the simpler move.** The step-in staging (passes 3–5) read closer by eye but scored 41.6–42.0. Pass 1's plain 1.14 m push-and-drop scored 42.7. Keep the best-scoring pass and log the alternative.
180. **Toy houses close behind a shallow yard.** When the side walls recede ~70 px, the houses are near and small (houseScale 0.7 at ~11 m), not full-size at 21 m. Solve the near corner and far corner screen x together to get distance and depth.
181. **Street-fence kit:** `picketFence` opts `picketW`, `height`, `pitch`, `tip` (the ref's fence is short, 0.72 m, with fat 0.155 pickets and low tips).
    - Prop `mug`.
    - Clip `high_five` (one arm up and across, outBack rise).
    - `hold_object` takes flex, bend, abduct and twist.
    - Facial hair `handlebar`: the painted `mustache` is invisible at medium distance.
    - Held props that travel with a walker: give the extra a `path` matching the walker's keys.
182. **A starburst plus sparkles = one big glint and a dozen seeded tiny ones** (r 5–9, 0.12–0.27 s each) in `glints`.

### Shot 41 (38.2 → 47.15, pass 5)
183. **Close-ups in a sunny yard are back-lit.** The ref face is in soft shade (#a58167) under a bright sky. A front sun made the face, tee and background ~20% too bright and killed hist (0.05). Sun from behind [0.3, 0.6, −0.7] with a 0.5 front fill took it to 46.3. Exposure was then re-set from the frame mean (0.95): 47.15.
184. **The engine's DOF ignores `fstop`; `bokeh` sets the blur.** 1.6 left a 3 m background sharp at a 0.9 m focus; 5.0 gives the ref's creamy background (+3 pts).
185. **Background adults in a kid close-up read far bigger than their true scale.** Solve each from its own eye height and head width (Dad 1.33, neighbour 1.39 at 2.96 m). The frame matters, not continuity of scale.
186. **New clip `fist_up`** (one clenched fist rises in front of the chest and trembles): flex 60, swing −60, bend 120 puts it in the lower-left foreground of a CU.
187. **Gap logged:** the ref kid's hair is fluffy wavy clumps; our KID hair is spiky cones. It shows in every kid close-up and needs a `messy` hair rebuild in CharacterGenerator.

### Physical correctness tools

188. **Held props ride a bone, never a hand-placed `at`.** Extras take `"hold": {"char", "bone": "handL|handR|<joint>", "offset", "rot", "twoHanded"}` (or `{"prop": "<named extra>", "socket": "tip"}`) and are parented to the bone after the cast is built. Every old hand-placed prop was off: the shot-39 nozzle grip floated about 20 cm below and in front of Dad's fists, and the shot-40 mug drifted 30-50 cm from the neighbour's hand along its copied `path`.
189. **Props declare `userData.grip`** (hoseNozzle pistol grip, mug handle, gamepad -X grip). The grip lands in the fist (`Character.grip`), so `offset` stays at 0. Get `rot` by inverting the wrist's world rotation at a mid frame, which keeps the old world aim.
190. **Held props scale with the cast.** Divide the prop size, or set `scale` to 1/charScale, to keep the old world size (nozzle 0.87 under Dad 1.15, mug radius 0.071 under the neighbour 1.2).
191. **Sprays ride the nozzle tip** (`hold: {prop, socket: "tip"}`), and their `dir` is nozzle-local. A spray can't stay on while the hand leaves to pat a head, so split it into two `when` windows.
192. **Hoses are `tether`ed:** `{"prop": "hose", "tether": {"prop": "<nozzle>", "tail": [[x,y,z]...], "sag"}}` rebuilds the tube every frame from the nozzle's `hoseEnd` to the ground tail. Route the tail off frame and away from walkers. The shot-40 hose used to run under the neighbour's feet.
193. **A carrying hand does not swing.** The walk cycle now zeroes arm swing and elbow on the side holding a world `hold` prop. The swing had tipped the neighbour's mug 53 deg mid-walk.
194. **Run QA before every render:** `node 12_AUTOMATION/engine/render/qa.mjs --scene <scene.json> [--every 4] [--all]`. It runs in plain Node (no browser, no frames drawn) in about 2 s per shot. It writes `scenes/qa/<X>.json` + `.md` and exits 1 on a blocking issue (an in-view error that isn't allowlisted). Out-of-frame and behind-a-wall contacts are listed as hidden.
195. **QA found the owner's "thing through the window":** in shot 24 (M), the 3.3 m party horn ran through the window's vertical mullion and scraped the sill. Yaw 4 and pitch 15 fixed it. The party hat's tip also went 5 cm through the room ceiling, fixed with a new `bigWindow.ceil` option (0.5).
196. **Other real hits QA caught:** the shot-35 silhouettes stood 9 cm inside each other (Mom moved 0.15 m back). The shot-37 parents overlapped at the shoulders (each moved 5 cm out). The shot-40 Dad's high-five arm swept up through the kid's head (kid moved to [0.2, 0, -0.1]). The cookie-jar cookies poked 4 cm out of the glass bottom (prop fix).
197. **Thin solids need the mid-plane rule.** A mullion is 4.5 cm wide, thinner than twice the tolerance. QA flattens such a box to its mid-plane instead of letting it vanish, so anything crossing a pane or mullion is always reported.
198. **Allowlist only intended contacts, with a reason** (`QA_ALLOW` in build_scenes.py -> `spec.qa.allow`): sitting in sofa cushions, cheek puffs, a hat on a head, a horn in a mouth, set-dressing joins. Never allowlist hands in a counter or arms through heads.
199. **Still open (needs renders):** in shot 38, Mom's hands and forearms sink up to 12.7 cm into the island worktop (56.0-56.75, the open-palms beat and the second hold). Pose tweaks alone do not clear it. The walk cycle also dips the planted toe 4-5 cm into the floor (shot 39 kid), which needs a foot-plant (ankle) fix in AnimationDirector.

### Basics pass
200. **Walk-cycle foot plant.** The walk used to pitch both feet about 33 deg. The long blocky foot's heel or toe corner then dug 4.4-5.9 cm into the floor in every walking shot (B Mom, E Kevin, V/W/X kids). Two fixes in AnimationDirector:
    - The ankle now counters 60% of the leg's pitch (thigh flex minus knee bend). That gives a ~19 deg heel-strike toe-up in front and a ~13 deg heel-up behind.
    - After posing, the hips ride at the height that puts the lowest sole corner at the standing sole level. Vertical offsets from other clips (a hop, a slump) still add on top.
    - The planted foot now sits at the standing level (0 to 1.6 cm on flat floors). The hip bob is ±2 cm, and the stride and knee bend are unchanged.
201. **Back-to-back clips dip.** An action ramps in after its `start` and out before its `end`, so two clips placed end to end both sit below weight 1 for a moment. In that moment the limbs fall toward rest. That dip was the whole of shot 38's "hands in the worktop" (Mom's arms swung down through the island and back), Kevin's knees through the slide in shot 12, and a one-frame stand in shot 29.
    - Fix: overlap the windows so the second clip's in-ramp matches the first clip's out-ramp exactly. first.end = T + d/2 with out d; second.start = T - d/2 with in d.
202. **Shot 38 hands rest on the island, not in it.** With the dip gone, `open_palms` (it now takes flex/abduct/bend/twist/wrist) at flex 34, and the second hold at flex 29.5, the hands rest 0.5 cm above the worktop. Her head is unchanged, so no allowlist was needed.
203. **Carried pillows are two-fist world holds.** Each one is upright between the fists: `hold` on handR with `twoHanded`, offset/rot from the fist midpoint, and carry_front abduct -10 so the fists reach its sides. Divide a held prop's size by the character scale. Shot 12: keep carry_front until the pillow is set down, sit with `back` 0.06 and knee 45 so the shins clear the slide lip, and lie with legFlex 54 so the feet rest ON the pillow (as in the ref).
204. **Hugging a post:** in a hug the hair is usually what hits the post. Open the near arm (hug_post abNear 10-25) and roll the head away a little (lean 12-20) until the hair just touches. In J the legs also had to be tipped 8 deg back off the post base.
205. **Check the surface under every extra.** The storm lane's sidewalk is 0.18 high and ends at |x| 3.4. Crowd extras placed at y 0.18 out in the yards floated, and the ones near the fence stood in it. The stroller prop's wheels reach 3.1 cm below its origin, so ride the baby 3.1 cm up. A deep sit on short legs sinks the feet unless one leg goes forward and one back (sit_down now takes per-leg flexL/R, kneeL/R, ankleL/R, abductL/R).
206. **Doors sweep a quarter disc.** An inward door sweeps a disc as wide as its leaf around the hinge, both opening and shutting, and an outward door sweeps the same in front of it. Stage people beyond that radius and walk them out parallel to the open leaf. To shut a door from inside, slide back past the leaf tip (gait "slide" keeps the facing) and reach only to its free edge (push_out and close_door now take flex/bend).
207. **Measure the prop against the opening before staging.** The dog (0.84 m to the head) could not pass the 0.52 m doghouse door. It is now 0.75 scale from the shot-14 cut, and `world.anim` bows its head (`dog_neck`) and lays its tail flat (`dog_tail`). Likewise, measure the gaps between props (mats, lantern, s'mores) before nudging poses.
208. **Line-ups: compare widths with the spacing before solving the camera.** In shot 30 the parents are 0.97 m wide (scale 1.1) at 0.47-0.62 m spacing, so their arms sit inside each other's chests. Cartoon refs overlap bodies. A clean line needs ~0.95 m spacing or ~0.65 scale, and either one means a re-staging.
209. **Path keys around a cut must bracket the frame times** (frame 92 at 3.0667 s landed between keys 3.066 and 3.067 and half-teleported the kid). A 1 cm lift at 2.5 m (fov 40) is ~10 px, so even foot fixes cost framing. Check heads with a screen projection.
210. **Still open after the basics pass** (all need re-staging or a camera re-solve):
    - D (18): in 11b the kid stands ~20 cm inside the stroller, with his left shoulder in the baby's head. In 11c he is sunk 25 cm into the deck as a scale cheat.
    - O (37): the parents' line overlap.
    - P (5): the kid (scale 1.4, shoulders 1.42 m) is wider than the slide's platform rails (1.04 m).
    - F (1): the dog's snout comes through the closed doghouse door (the ref gag; needs a flap in the prop or an allowlist call).

### Fast scoring and auto-fit (11 Dec)
211. **The bench scores two frames per shot, so render only those.** `shotlab quick SCENE` renders just the scored stills, with no clip and no encode. A whole scene scores in about a minute. Full clips are only for the final assembly.
212. **The metric's ceiling is about 78.** The reference against itself, shifted 4 px with a 1 px blur, scores 78.4. Shots 1–41 lose about 20 points on SSIM, 13.5 on dE, 8.6 on edge and 3.9 on hist. Targets above the mid-60s mean near pixel-identical frames.
213. **`shotlab fit` gets the cheap points automatically.** For each shot it fits per-channel display-space curves (quantile match, 11 knots) and a zoom-plus-shift reframe (ECC), turned into a fov change and a small pan/tilt. It keeps each fix only if the real re-rendered score rises, and retries with curves alone when the reframe hurt. The curves run in the engine (`CurvesEffect`, per shot). Shots 1–41 went from 53.4 to 56.4. The big wins were shot 33 (37 → 55), 23 (46 → 54) and 36 (38 → 44).
214. **Fits are keyed `SCENE:shot`, and a refit clears its scene first.** Two scenes share shot 19 (the hidden cut) and overwrote each other's fit. Building before clearing stacked a new fit on the old one, then dropped good fixes.
215. **Kid hair: flat, matte, swept blades, not lobes or cones.** The REF_022 shot-41 hair is leaf-like blades lying on the head with tips curled out, and a fringe swept aside so the forehead shows. Teardrop lobes read as claws over the eyes, and shiny hair reads as plastic (roughness ≥ 0.85).

### Hand passes on the weak shots (11 Dec, afternoon)
216. **Softer characters are on.** Body blocks use rounded boxes with 1.6x corner radius and 6 segments (`body.round`, default 1.6). Neutral on score (±0.5) but closer by eye on every close-up, so it is the default.
217. **Crown hair rises.** Non-spike hair has a second ring of crown blades that lean up (`ny + 0.6`), smaller than the side blades, so the top reads with volume instead of a flat mop (shot 41).
218. **Focus goes on the face, not the feet.** Shot 41's DOF focus sat at the kid's feet with a millimetre range, so the face blurred. Put `dof.focus` at eye height and give close-ups `dof.range` ~0.25 m. It costs 0.5 on the score but is the correct look.
219. **Stroller line (shot 30): scale the props to the cast.** Strollers 0.56, kids 0.9, arms low (`carry_front` flex 22, bend 38), so legs show under the handles as in the reference. The measured tilt was right; resizing beat re-tilting.
220. **Close-ups on seated kids (shot 32): put the lens at chest height.** At 0.45 m the knees and feet filled the bottom of frame. At 0.82 m the frame matches. The held pillow must sit in front of the thighs, and physical QA finds the offset in seconds (`offset z +0.2`). 40 → 45.
221. **`render/reach.mjs` solves hand poses.** Give it target pixels at scene times (`[joint@]t:px:py`) and parameter ranges, and it searches the clip params in plain Node (no frames drawn) so the index finger, or any joint, lands there. It keeps the part in front of the face. Shot 36's glasses push went from guessed to solved (finger error 435 → 19 px). Box hands have no index joint: set the cast's `hands: "fingers"` for pointing shots.
222. **Over-the-shoulder shots: move the foreground person, not the lens.** Shot 35: dollying the camera also grows the window. Moving Zoe left and nearer (`S_ZOE`) gave 45 → 49 without touching the set.
223. **`shotlab fit` must beat the current fit, not the bare render.** It now scores the existing fit first and keeps it per shot when it scores higher. Hand-set staging keys (`cam`, `fill`) survive a refit, and only curves and frame are refit.
224. **`shot.charFill` (fit key `fill`) lifts the cast only.** It adds each material's own colour as emissive. Three.js can't link lights to objects, and a world fill also blew out the door close-ups (scene B −5). Small effect: +1 on shot 5 at 0.25.
225. **Quick renders can disagree with the clip on stateful motion.** Gaze smoothing integrates over frames, so `quick --shot N` (two frames) can catch a head mid-turn that the full scene render doesn't. Judge a change with a whole-scene `quick`, then confirm on the full pass.
226. **New shotlab commands:** `peek SCENE [--shot N..]` writes ref|ours sheets from the last quick render (no render). `assemble LETTERS --out NAME` renders every scene clip with fits, splices transitions and concatenates in order.
227. **Characters are sculpted, not assembled (12 Dec, VIDEO_002 feedback).** The user rejected cube hands and box hair. `characters/sdf.js` is a signed-distance kit: primitives, smooth union, swept `blade` and `ribbon`, a narrow-band marching-cubes mesher with gradient normals, cavity vertex colours and a cache. Hair styles are built in `characters/hairSculpt.js`.
228. **Messy hair needs wide flat blades with sharp tips that stand off the scalp.** A chain of round cones beads into ridges and reads as dreadlocks. Ribbons lying flush on the scalp read as a helmet. The swept `blade` (elliptical section, leaf profile, 48 segments) matched the REF_022 shot 41 kid.
229. **Combed hair is pumpkin lobes.** Kevin's bowl in shot 32 is fat lobes split by V creases, and the same lobe builder makes bun, ponytail, bob and long. A crop is a skin-tight cap plus short blades: a dome of lobes on a short cut reads as a fist.
230. **Claw = flat C ring, rounded-square section, gap 80°, wrist stops at the ring's back.** A tube torus read as a croissant. A rounded wrist end filled the hole with a disc.
231. **Classic face decal:** separate thick tapered brows (they had touched as a unibrow); a wide D-shaped open mouth with a thin teeth band and a small tongue (it was a small O with half its height in teeth); a thick closed smile with no dimple dots.
232. **A bench template leaked old hands into production.** MOMDAY and DADDAY carried `hands: "fingers"`, so the old R15 finger hands and pill arms reached Meera and the villagers after the claw became the default. The user caught it. Finger hands are now opt-in only (`allowFingers`), and `render/castcheck.mjs` lints and sheets the whole cast before any render.
233. **Hills:** the stacked-disc `terracedHill` read as "piles of disk". `rollingHill` is now the default: one smooth heightfield with soft terrace shelves, banded paddy greens, slope shading and tree clumps.
234. **Mustache under an open mouth:** painted facial hair was covered by the open-mouth shape. `drawMustache` now runs after the mouth and is thicker (`thick`, `width`).
235. **Shot gate (`render/shotcheck.mjs`).** The v3 contact sheet showed shots of the back of a head (S3 run, S4 rescue) and a diya shot with the face lost. The gate now measures every subject's face per shot (angle, size, occlusion), foreground clutter and rendered exposure. `--suggest` searches an eye-level camera that keeps the face readable over the whole shot, and never one inside another character.
236. **Stage before you move the camera.** In S4, Arjun sat with his back to the bank where Meera appears, so no camera on her side could read his face. Turning him to face her (facing −150) fixed the eye-line, and the camera then sits just past her shoulder.
237. **A practical light by the lens blows the frame.** The S4 lantern and the S2i diya clipped 21–33% of pixels. A per-shot `grade.exposure` of 0.85 and the spot cut from 40 to 12 bring both under 4%.
238. **The face meter lied twice.** It counted a 65° near-profile as readable, and it skipped the character's own hair, so the S3 huddle and S4 hug passed while showing the back of a head. Readable is now 60° or less, own hair counts as an occluder, and close faces must be at most 30% hidden.
239. **Face light gate plus `shot.faceKey`.** The S4 hug face sat at luma 33 and the S3 huddle at 34. The look stage meters each face box, and a per-shot face key lifts it to 150–190 without touching the set lighting.
240. **Crying drew a happy mouth.** The classic open D ignored a negative smile, so Arjun grinned while he wept. Sad open mouths now draw a flipped D.
241. **The hug reads over the shoulder.** Arjun's face is buried in Meera's shoulder at the cut, then lifts to the lens (`gaze: camera`, `dur: 0.12`) with a crying smile. His near arm is lowered onto her arm instead of raised at the lens.
242. **Scared and shocked drew a smile.** Any classic open mouth with no negative smile became the happy D, so villagers grinned while fleeing the storm. Fear now draws a wide rounded grimace with upper teeth, and shock or surprise an upright oval. The cast gate renders a 10-expression strip (neutral, happy, joy, sad, crying, scared, shocked, surprised, angry, determined) so a wrong mouth is caught before any scene render.
243. **Gates must never hang.** A cast-check render stalled for about 6 hours unseen. Renders spawned by castcheck and shotcheck now have hard timeouts (20 and 15 min), and long runs go through `timeout`.
244. **Storms went grey because the grade desaturated them.** Next to REF_022 nights (saturation 116, contrast 45), the v5 storm frames measured 80–100 and 25–36. The storm-night recipe (navy sky and fog, thin rain, saturation +0.12, contrast 0.2) plus a range-limited `shot.rim` brings them back to the toy look. An unlimited rim or face spot pools as a white blob on wet ground, so both are now cut off just past the figure.
245. **Shots must not open on black.** The look gate also meters each shot's first 0.4 s. The S2i diya shot opened at luma 15, so the diya now catches at 0.3 s and a cool window spill lights the room before it.
246. **Measure the night against the reference.** Pushing saturation up overshot: v6 storm frames came out at luma 29–45 and saturation 185–204, against REF_022 nights at 60–76 and 110–150. Exposure 2.0 with saturation −0.12 lands at about 58 and 120. The look gate now blocks luma under 45 and saturation over 175.
247. **The shot gate checks the start, middle and end of every shot,** not only the middle. A follow move ended behind the banyan trunk, runners passed the lens, and a slide came within 0.8 m of the camera. New measures: frame coverage up to the subject's depth (floors ignored, block above 33%), a subject's back filling the frame, a subject within 1 m of the lens, and `intent: "action"` (a tumble needs one readable sample, not two).

248. **A shot grade overrides the scene grade.** S2's run shot kept an old exposure of 1.0 and stayed dark (luma 40) after the night re-grade. When you re-grade a scene, search for per-shot grades too. The look gate catches the miss either way.
249. **The cast library.** Fifteen archetypes (boy, girl, schoolkid, teen boy, teen girl, bully, mom, dad, grandma, grandpa, teacher, shopkeeper, police, doctor, big man) live in 04_CHARACTER_LIBRARY/cast, built by rae.cast_library from the trained BENCH_022 bodies. Each carries stage.scale so heights read right side by side (kid 0.92, teen 0.98, adult 1.2, elder 1.12 with a stoop). Lessons: a cap must scale over sculpted hair or it reads as a headband; a belly sphere on a flat shirt reads as a sticker, so heavy builds come from torso width and depth; full_beard reads as a chin strap, so use beard. Use make("MOM", "PRIYA", skin=..., top=...) for production copies.
250. **Measures must see the moment they test.** engine.stepTo poses bones and props but leaves world matrices stale until a render, so raycasts tested where people stood when the scene was built: a head in front of the lens went unseen. vision.mjs now refreshes the whole scene on every step (the shot gate's start/middle/end tests had the same hole). The clutter grid is now odd (7x11), so a pole down the centre line is sampled.
251. **Auto camera (autoframe.mjs).** Shots are written as intents (subject, size, move, angle, with) and resolved by a time-major search: pose each sample moment once, score every candidate camera on face readability, then run the clutter and coverage tests on the best first. In-the-village test: 5 of 7 shots solved on the first try. Lessons: shot sizes are head height as a share of the frame (close ~26%, chest-up ~16%, full ~10%, wide ~4%); people talking in pure profile cannot be two-shot in the toy style because hair hides the face, so stage dialogue opened ~40% toward the camera, and a failed two-shot falls back to over-the-shoulder; wide shots judge clutter loosely.
252. **Set tests (rae.sets test) and the first two new sets.** The classroom passed on its first run with every camera found automatically; the bedroom failed because the test stood two people 0.8 m apart and turned the boy away. Rules: talk staging faces each other but never more than 50 degrees off the open side of the set; marks need at least 1.4 m between people. The shot gate now reads an auto shot's subject from shot.auto, ignores the listener as clutter in over-the-shoulder shots, and judges wide shots loosely (desks in front of a classroom wide are composition, not clutter). A subject who walks gets a travelling camera automatically; one who turns more than 60 degrees is a reveal, judged after the turn.
253. **Six new sets (places.js).** Shop, hospital, office (den rooms plus a new prop kit), forest, beach and city street (open-air templates that WorldBuilder now accepts from places.js). Look previews (`rae.sets preview`, three fixed cameras) caught three faults before any camera search ran: near-side city buildings boxed every camera in (moved 10 m back); white hospital and office walls washed the frame out (mint and warm walls, a darker floor, hemi 1.15, exposure 0.95, contrast +0.08); a chair stood on a standing mark. Rules: every set keeps the +Z side open for 6 m; interior walls are never near-white; marks never share floor with furniture.
254. **Moments and the story planner.** rae.moments holds 25 staged acting beats (talk, argue, scold, comfort, hug, cry, laugh, shock, think, give, enter, run_away, and more); each sets body clip timing, faces, gaze and the auto shots that sell it. rae.story turns a short story file (library cast, sets, moments, lines) into a production job, compiles it, runs auto cameras and the shot gate, and renders the preview. When no camera can read the subject, autoframe now cuts away to someone else in the scene rather than leaving a blind shot. The shot gate reads an auto shot's intent from its size (an over-the-shoulder shot ignores the listener; a wide shot is an establishing shot).
255. **First story through the whole chain (STORY_T1, The Lost Homework).** 30 s, two sets, three people, 13 shots, no hand edits; the gates passed, but the frames showed three faults the measures missed: wide shots taken from outside the room (the den template now publishes world.room; autoframe keeps every camera 0.25 m inside it and opens a room wide by +12 degrees; the shot gate blocks a camera outside the room); an entrance filmed from behind (entrances now walk toward the camera side, start offstage and pop in on the cut, and are framed static and judged on arrival); feet in a rug flagged as a collision (rugs and towels are floor in the physics check). Lesson: the gates are necessary but not sufficient. Every new kind of shot gets looked at once by eye, and anything the eye catches becomes a measure.
256. **Free-floor maps and BVH raycasts.** `rae.sets free` samples where a person can stand in each set (0.42 m clear of furniture); the planner snaps every mark and walk target to it, 1.25 m from anyone already standing. Raycasts in vision.mjs now use three-mesh-bvh: auto cameras fell from 270 s to 55 s on the classroom scene (~3 s per shot), the main step toward 30 minutes per video.
257. **Eye review of STORY_T1 v4 (gates all green, three shots still bad).** (1) High angle on a bowed head (sad_slump, cry) shows only hair: those reactions now play at half weight and are never shot from above. (2) An arrival stopped directly between the camera and the other person, so their back filled the last shot: no standing point or entrance start may be within 1.1 m sideways and in front (+Z) of a person, and walks keep 1.0 m from people. (3) The entrance was judged while still walking away: entrance walks now take 60% of the beat and are judged from 68% on; when a set only allows a walk away from the camera, the person pops in on their mark and waves instead. Loose wide shots allow at most 30% of the frame covered.
258. **Joint staging (sets.place_joint) and roomy floor.** Placing people one at a time painted the planner into corners: in the classroom Mom ended up either inside a desk, directly in front of Kabir, or 4 m from the person she came to talk to. The whole cast is now placed at once by exhaustive search over each person's nearest standable points. Hard rules: 1.4 m apart, nobody lined up in depth (|dx| < 1.1 m with |dz| > 0.3 m), people with big arm moves (celebrate, wave, argue, fall, scared, shock) on a second floor map with 0.75 m clearance. Soft: near their marks, talking pairs 1.5-2.4 m apart. Entrances then start from a point that walks toward the camera and around everyone.
259. **The auto camera judged every candidate through the wrong lens.** pick() posed the camera but never set its field of view, so every candidate was scored through the 35 degree placeholder while the shot rendered at its own lens (30-56 degrees). Room wides (56 degrees) took in desks the search never saw: 53% foreground clutter shipped. Each candidate now carries its fov and is judged through it. Lesson: a measure has to use the exact camera the render will use, lens included. Also: moments can hand props over (give + item: the item rides the giver's fist, then the taker's); notebook grip moved to the far end so the book reaches out past the fist, not back into the arm.
