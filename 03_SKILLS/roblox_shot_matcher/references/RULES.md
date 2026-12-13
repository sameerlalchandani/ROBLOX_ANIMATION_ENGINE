# Shot rules: what the benchmark taught

These rules come from matching REF_022 against the reference, shot by shot, over 41 shots and more than 150 scored passes. The source is lessons 1–226 plus VIDEO_002 §11 in `08_PRODUCTION/benchmark_jobs/BENCH_022/TRAINING_LOG.md`, and the numbers in brackets point there.

Each rule is a default. Break one only when a measurement says so, and log the reason.

## 1. Method: measure, never eyeball
1. **Read the move before solving anything.**
   - Tile the reference shot at 0.1–0.2 s and find hidden cuts with a frame-difference scan.
   - Find every beat (hold, push, creep, ease back) before keying a camera or a pose. Two keyframes always miss beats. [32, 40, 50, 92, 152]
2. **Measure at full resolution, in one coordinate system.**
   - Use pixel grids, HSV masks or code (`shotlab regions`, masks).
   - Tiled thumbnails and half-res sheets with full-res labels misled us five times. [9, 35, 122, 128]
3. **Judge detail at full size, not by the score.** Crop the moon, the house front or a hand and compare it with the same crop of the reference. A score of 58 once hid a cartoon moon. [17]
4. **Read the pose and the expression from the frame before naming them.**
   - A "kneel" was really a standing waist bend.
   - A "grumpy" face was really a `frown`. [52, 62]
5. **Score after every idea and keep the best pass.** When two versions look equally right, the metric decides. Log the alternative. [87, 165, 179]
6. **Change one thing per pass.** Recolouring every region toward its mean at once lowered the score. [165]

## 2. Camera solving
The lens is f = 1319 px for fov 40 vertical on a 1080×1920 frame (659.5 at half res). Distance = f · size_m / size_px.

- **Horizon first.** Find it from a receding level line (a fence top or a row of lamp tops), not from the frame centre. The horizon then fixes pitch, and eye-over-feet fixes lens height. [97, 172]
  - With `y = cy − f·tan(elev + p)`, a positive p tilts DOWN.
  - Derive the sign from the formula every time, never from words. [134, 143]
- **Solve scale from proportions before distance.** Use head width together with a second constraint in the same frame: eye above the counter, eye over the feet, or the head against the sofa back and the table edge. [133, 163, 166]
  - Head-block width ≈ 0.268 m × scale, face ≈ 0.28 × scale, adult eye height ≈ 1.19 m × scale.
  - Say which width you measured. `camsolve char` defaults to the head block (0.268); pass `--head-w 0.28` when you measured the face. Shot 38 only reproduces with 0.28.
  - Always give it a horizon (`--horizon-y`) or a known object (`--obj`). Head, eye and feet alone solve exactly to the wrong camera.
  - Head width alone put Mom 1.4× too big. [166]
- **Use three known heights together, not one figure.** For example worktop 0.9 m, stool seat 0.62 m and ceiling 2.7 m. [133]
- **Prefer the widths of known objects over the ground edges of raised ones.** [144]
- **Locked-off wides:** two equal objects at known heights (lamps) give the horizon and the lens height together. [111]
- **Push or zoom?** Measure three scale rates: background, foreground and people. [148, 178]
  - Equal growth with no parallax means a zoom (`fov` → `fovTo`).
  - Unequal growth means a dolly.
  - People growing faster than the set means they also step in.
- **Across a hidden cut,** two depths give translation and rotation apart (parallax): `shotlab camsolve` in point mode. [51]
- **Track a bright landmark** to read the move's speed, and use a constant-speed lead-in with an `outQuad` settle. [16, 70]
  - Push-ins in this house style accelerate: `inCubic` over about 1.3 m. [142]
- **Leave the uncertain dimension free in the solve,** then resize the set per shot like a character. [127]
- **Matched cameras set `"dodge": false`.** Occlusion dodging moves a solved camera. [48]
- **Characters are scaled per frame, not for continuity.** Background adults in a kid close-up read far bigger than their true scale; solve each one. Cheat between framings inside motion, never inside a still. [60, 185]
- **A move inside one shot is camera segments** (hold, then whip). A whip that crosses a cut carries on in the next shot in the same direction. [15]
- **Inclined objects (a slide, a ramp) solve from the vanishing point of their parallel edges.** Landmark fits are ambiguous when you can't be sure which point is which. [64]
- **Over-the-shoulder shots: move the foreground person, not the lens.** A dolly also grows the background. [222]
- **Close-ups on seated kids put the lens at chest height** (about 0.8 m), not knee height, or the knees and feet fill the frame. [220]

## 3. Light and grade
- **Every scene gets its own exposure.** Set it from the frame mean after the lights are right. [63, 175, 183]
- **Fix materials and regions first, and grade last.** A global saturation, contrast or tint push crushes something else (a door went navy; hist fell 0.47 → 0.36). [37, 77, 171]
  - Keep saturation within ±0.05 per shot.
  - Use `shotlab colormatch`. When a region is off in a different direction from the global, fix that region's material or light.
- **Night.** Moonlit navy, never royal blue. No hard moon shadows. A blue hemisphere fill, saturation about 0.02, bloom 0.75. [10, 19, 20, 29]
- **Dark interiors need real light.** One fill at 1.0 renders black. The TV-den rig: front fill 3.2, plum back 1.2, hemi 1.6, one practical at 6. [162]
- **Day exteriors go blue in the shade.** Add a warm front fill (#fff2e0 at 0.8) and a light warm tint. Keep the sky deep so it survives the tint. [175]
- **Close-ups in sun are back-lit.** Put the sun behind with a 0.5 front fill. A front sun kills the histogram. [183]
- **Close-ups are the key light's canary.** Tune the key against the inserts first. Close-up light is not wide light: cut the moon fill on faces. [42, 132]
- **Don't move what the light depends on** (a ceiling height, a roof edge). [36]
- **Warm lights compound.** Keep the lights near-white and let the set carry the colour. [123]
- **Backlit streets need a strong frontal fill.** The reference always lights faces. [124]
- **Twilight lifts the shadows** (hemi about 0.75). [116]
- **Lamps.** Keep emissive about 0.62 or less, because ACES bleaches anything brighter. Point lights decay 1.9, intensity 4.5. Keep sconce glow under 1. [24, 25, 80]
- **Grade haze sits in the corners only** (`hazeCenter`, `hazeRange`). [137]
- **Depth of field:** the engine ignores `fstop`. `dof.bokeh` sets the blur (5 for a creamy close-up background) and `range` sets the focus band. It paid on close-ups but not on wides. [177, 184]
- **Use a look.** Every calibrated set-up above is in the look library (`world.look`). Start there.
- **Fix the histogram before the shape.** A washed sky, an unlit road or an over-bright facade costs more than geometry; correct lights and exposure first. [96]
- **Light per beat.** `world.spots[].when` puts a key on one set-up or beat of a shot, for example switching the front key off when a character lies down so the foreground falls dark. [58, 72]
- **Day under a low sun needs hemi about 1.5,** or ground lit at a grazing angle goes grey. [116]
- **Storm:** `stars: false`, `moon: false`, a neutral grey `hemi` instead of moonlit blue, and faint rain (opacity about 0.1, about 2500 drops). Dense rain washes the horizon white. [98]
- **Lightning = flash curve + bolt + local glare.** Keep the flash gain about 2.3 and add a flash-linked `glowDecal` on the wet road; a bigger global lift whitens everything, and a spotlight floods the foreground. Bolts stand in front of the cloud deck. [100]
- **Wet roads** are glossy dark asphalt plus a static sheen `glowDecal` down the centre; night reflections alone are too dark. [101]
- **Looking-up shots get their own sky** (`world.sky`, `world.stars`, `shot.moon.bright`). It repaints only the backdrop, so the lighting stays calibrated. Hide set pieces that block the view per shot. [39]
- **A level camera sees only the low sky.** Pin sampled sky colours to the elevations the frame shows (`skyEl`: top 15°, middle 8°, horizon 3°). [19, 113]
- **Across a tilt between sky and street, key exposure per segment.** One exposure can't hold both. [125]
- **Hang downlights at least 0.7 m below a flat ceiling** (`downDrop`). Closer, they paint hot streaks on it. [138]
- **Chrome and white props are greyed** (about #c9ccd2), or they blow out to flat white in close-ups. [86]
- **Foliage greens are muted:** dark green (#2f6b3a) at night, sage or olive by day. The default saturated green reads wrong. [82, 155, 173]
- **In extreme close-ups the background's brightness drives the colour match.** Dim lamps, spots and bright set pieces behind the face. [161]
- **Focus on the face.** Put `dof.focus` at eye height and give close-ups `dof.range` about 0.25 m; a focus at the feet blurs the face. [218]
- **`shot.charFill` (0–0.6, fit key `fill`) lifts the cast only** by adding each material's own colour as emissive. The effect is small, and a world fill instead blows out close-ups. Use it only after the geometry reads right. [224]

## 4. Sets and props
- **Solve set geometry from the wide** using three measured lines, then build the template to those numbers. [41, 94, 108, 167]
- **Read a house from what the frame shows.** A gable end at the edge means the front faces the camera (yaw about ±20). Toy-scale houses close behind a shallow yard are allowed (`houseScale` 0.7). [80, 176, 180]
- **Re-dress per shot when the reference cheats.** Use `when` windows on extras and a second house for one shot. Props can change size per shot (`anim` key `s`). [76, 79, 84, 105]
- **Solid masses beat outlines.** A waterfall island is three slabs. A solid white block reads as a fridge. [169]
- **Natural props:**
  - Bushes are smooth spheres.
  - Smoke and dust are soft sprites, not spheres.
  - Clouds are one painted deck.
  - Grass tufts are dense and short, olive in the sun, and their field is centred on `at`. Keep the near edge out of frame. [82, 95, 99, 173, 174]
- **Night matte plastics.** Roughness 0.7, not 0.42, or the surface blooms white. [66]
- **Room shells stop 0.25 m behind wall faces,** or they z-fight through. [107]
- **Water:** a flooded road needs a real mirror (`waterMirror`) with a grey tint. [106]
- **A track prop in screen space:** read its pixel path and push each point along the camera ray. Park it below frame afterwards. [120]
- **Silhouettes behind a lit window** are dark plum (not black), 1.1–1.3 m behind the opening, behind a plum sheer at about 0.24 opacity. Black, or close to the glass, blots out the glow; a warm sheer above 0.35 erases the figures. [149, 153]
- **A gag where part of a body passes a solid** (a snout under a door) uses a stand-in prop keyed with `anim`, not the whole character clipping through. [85]
- **Scale props to the cast** when they don't read together (legs hidden behind stroller handles). Resizing beat re-tilting the camera. [219]

## 5. Characters
- **Judge characters on a cast sheet** (head close-up, full body, hand close-up). One wide frame hides every face problem. [8]
- **Builds are measured.**
  - Kids have no neck and arms equal to torso length. The head is about 0.85 of torso width on the stocky `classic_child` lead, and about 0.72 with legs as long as the torso on a lankier kid (set it with `body.dims`). [146]
  - Adults are slim blocks scaled to their measured height, with `body.dims` per cast. [38, 110, 135, 146]
- **Make daylight variants of the cast** (a copy with daytime colours). Night lighting hides the real colours. [170]
- **Hair:**
  - Hair never casts shadows on the face.
  - Fringe tips stop above the brows.
  - Fringe length is measured.
  - The back of the head is covered to the nape. [5, 38, 43, 59]
- **Medium-distance faces need mesh features.** A painted mustache vanishes, so use `handlebar`. [181]
- **Close-ups expose cartoon detail.** Add ribs to bowl hair and give pillows puffy edges. [131]
- **Kid hair is flat, matte, swept blades** lying on the head with curled tips, the fringe swept aside so the forehead shows, roughness 0.85 or more. Teardrop lobes read as claws, thin cylinders as tubes, near-horizontal locks as horns, shiny hair as plastic. `tuft: "spike"` keeps the old cones. [5, 6, 215]
- **Bodies are rounded by default** (`body.round` 1.6). Keep it: it reads closer on every close-up. [216]
- **Use `smile` for a friendly face.** `happy` closes the lower lids and reads as a squint on a decal face. [7]
- **`classic_adult` already carries the 1.27× adult scale.** Scale to the measured height; never stack a performance scale on top. [135]
- **Pointing and finger contact need `hands: "fingers"`.** Box hands have no index joint. [4, 221]

## 6. Performance
- **Facing:** 0 faces the camera (+z), and positive facing turns the face toward screen right. Render one still when unsure. [151]
  - Over-the-shoulder kids sit at about 150, never 180. [156]
- **Anyone who drifts, hops, flies or slides sideways needs `gait: "slide"` on every moving key.** Otherwise they turn to face their travel. [69, 102, 145]
  - Path keys less than 0.05 s apart are cut-jumps.
- **Crowds stand still** (`still: true`). Idle sway pulls a frontal stand off axis. [91]
- **Sitting on the ground means knees up.** Straight legs show the soles as white cards. [119, 129]
- **Arms:** the shoulder Euler order is YXZ. A raised arm crosses the body through `twist` (swing, negative = across), not through abduct. [157]
- **When a pose won't land,** use the four-up diagnostic: four clones with different params in one still. [158]
- **Time-lapses cut, they don't blend.** Actions take `in`/`out` 0.001. [115]
- **Time every cue** (light changes, spots, props) from the same 0.1 s strip as the camera. [152]
- **Back-to-back clips dip toward rest** where one ramps out and the next ramps in. Overlap the windows: first.end = T + d/2 and second.start = T − d/2, with the same d for out and in. The dip put hands through a counter and knees through a slide. [201]
- **Path keys around a cut must bracket the frame times** (a frame every 1/60 s). A frame that lands between two near-identical keys half-teleports the character. [209]
- **Rolled vehicles (strollers, carts) use `steer` path keys,** which turn between keys with no arrival turn. Riders sit through `vehicle`, with no walk cycle. [49]
- **A peek reads through head position, not body size.** Sink and scale the peeker so the head fills the top of the gap, and duck back before the door shuts. [78]
- **Hugs: the hair hits first.** Open the near arm and roll the head away until the hair just touches; keep far-arm flex at 60 or less, or the forearm crosses the face. [104, 204]
- **A deep sit on short legs sinks the feet.** Put one leg forward and one back (per-leg `sit_down` params). [205]
- **When a hand must land on a spot** (glasses, a button), solve it with `render/reach.mjs` instead of guessing clip params. [221]

## 7. Physical correctness (blocking: a shot cannot be scored until it passes)
- **A held prop rides a bone (`hold`).** Never place a held prop in world space by eye, even for a locked-off shot. That was the hose-not-in-hand bug.
- **Nothing passes through a solid object.** This covers walls, window frames and panes, counters, fences, houses and other characters.
- **Feet are on the floor** unless the character is sitting, jumping or flying.
- **Run `qa.mjs` on every scene** before the first scored pass and after any blocking or camera change. Intended contacts (a pat on the head, hands on a counter, sitting on a sofa) go in the scene's allowlist with a reason.
- **A character or prop crossing a cut** must not jump through geometry to get there.
- **Thin solids** (mullions, pickets) are checked at their mid-plane. A 4.5 cm mullion is thinner than twice the tolerance. [197]
- **What QA caught that eyes missed:** [195, 196]
  - The party horn ran through a window mullion and the sill, and the hat poked through the room ceiling (shot 24).
  - Silhouettes stood 9 cm inside each other.
  - Parents' shoulders overlapped.
  - A high-five arm swept through the kid's head.
  - Cookies poked through a jar's glass.
  - Hand-placed props floated 8–50 cm from the hands.
- **Held props scale with the cast:** divide the prop size by the holder's scale. [190]
- **Check the surface under every extra.** Sidewalks and curbs are raised (0.18 m in the lane kit), so extras must stand on them, not float beside them; a prop whose wheels reach below its origin raises its rider to match. [89, 205]
- **Doors sweep a quarter disc** as wide as the leaf, in front of an outward door and behind an inward one. Stage people beyond it, walk them out parallel to the open leaf, and reach only to the free edge to shut it. [206]
- **Measure a character or prop against the opening it must pass** before staging; scale it or re-pose it (bow the head) if it can't fit. [207]
- **Line-ups: compare body width with spacing before solving the camera.** Cartoon refs overlap bodies; a clean line needs spacing of at least the body width, which means re-staging. [208]
- **Sprays and hoses:** split a spray into `when` windows when the hand leaves the nozzle, and route a hose's tether tail off frame and away from walkers. [191, 192]
- **Never allowlist** hands in a counter or arms through heads. [198]

## 8. Transitions and post
- **Cuts can be transitions.** `intro` `blurDissolve` and `whip`, `outro` `blurOut` (mild: sigma 8 over 0.08 s). `rae.transitions` applies them in the splice, and the final assembly must too. [141, 150]
- **A lens glint is a post effect** (`glints`). For a sparkle moment, use one big glint plus a dozen small seeded ones. [159, 182]

## 8b. Cost and the metric
- **Know the ceiling.** The reference scored against itself, shifted 4 px with a 1 px blur, gets only 78. An average above about 65 means near pixel-identical frames, so set targets against that.
- **Measured on shots 1–41 (54.4 average), where the points go:** SSIM −20, dE −13.5, edge −8.6, hist −3.9.
  - A global grade match plus reframing recovers about 5.
  - The rest is structure: placement, silhouettes, detail.
- **Automate the cheap wins** (`shotlab fit`: per-shot curves and reframe, kept only when the real score rises) before spending eye-time on a shot.
- **Never render a clip to score.** Render the scored stills (`shotlab quick`) and save clips for the final assembly.
- **Judge a change on a whole-scene `quick`,** then confirm on the full pass. Gaze smoothing integrates over frames, so `quick --shot N` can catch a head mid-turn. [225]

## 9. Engine hygiene
- **Unknown ease names, point targets and looks throw.** Never add a silent fallback. [14, 34]
- **Keep comments out of the middle of code lines,** and don't put `#` comments inside patched dict literals. [118]
- **After a regex or bulk edit,** grep for shadowed names and render a still. [44]
- **Positive HueSaturation can produce NaN.** `ClampEffect` stays in the chain. [136]
- **A per-scene key light stays put.** The world overrides `sunDir`, `fills` and so on. [47]

## 10. Known gaps (fix before relying on them)
- **Still blocking in QA (22 of 25 scenes clean, 11 Dec reports):** D (kid inside the stroller), O (parents overlapping in the line), F (the dog's snout through the door, the reference gag, which needs an `allow` entry with a why).
- **Night faces read darker than the reference** because the key is a backlight. `charFill` helps only a little. A real fix needs a light-linked key on the cast (not possible in three.js) or a face-only rim pass.
- **The metric rewards exact geometry.** Hand passes give +2 to +5 a shot. A 70 average needs near pixel-exact staging on every shot.
- **Mediums are SSIM-bound** by fine structure: hair clumps, face decals and siding. [45]

## 11. From a brief (no reference): VIDEO_002 lessons
- **Workflow:** beats → shot list (one beat per shot) → set → blocking → `--probe` at each shot's middle frame → place the camera from the probe → QA → stills sheet → fix → render. Never render a scene whose stills you have not looked at.
- **Scale:** adults 1.2, a ten-year-old 0.92 (performance `scale`). `classic_child` and `classic_adult` stand the same height at 1.
- **Camera distance from the probe:** a medium is 2.2–2.7 m from the subject's head at fov 40–46. Inside 1.5 m, a 1.2-scale adult fills or blocks the lens.
- **Over the shoulder:** put the camera on the side away from the held prop, 1.1 m behind and 0.4–0.6 m above the head joint. Keep any held light below the eyeline (arm flex ≤ 80), or it fills the frame.
- **Embrace close-up:** show the face of the one facing the camera over the other's shoulder. Place the camera 30–35° off his facing, 0.5 m above the heads, about 2.5 m away.
- **A lead who travels or falls:** use `lookAt: {"rel": "ID.hips"}` with linear ease, not fixed look keys.
- **Facing:** +Z faces the camera. On a fall down a +Z slope, face the travel direction (facing = atan2(dx, dz)), never 100–150°.
- **Keep-out:** keep a sitting or huddled character 0.8 m from a water strip, clear of the foot of a slope, and outside the tree's root circle (use `rootArc` to keep roots behind it).
- **Animals on slopes:** key the dog at the top edge and at the slope midpoint. Allowlist its level body dipping into the incline.
- **Held lights and torches:** `rot [180,0,0]` so they stand up out of a fist. The torch grip is at 0.12 of its length.
- **Drapes (shawl, towel):** on the `chest` bone, about 0.36 wide for an adult and 0.46 for a child (character units), offset 0.48–0.5. Allowlist head and arm contact with the wearer.
- **Not solid:** tallGrass, dustMotes, rainbow and rainGlass are in the QA NON_SOLID list.
- **A face through a window:** no mullion (`bars: false`) and small drops (`dropSize` 0.8). Keep the camera 1.8 m back at fov 30.
- **Storm interiors:** a cool spot through the window plus a weak warm practical fill. **Rescue at night:** a warm spot motivated by the lantern on the subject of the over-the-shoulder shot.
- **Looks from another template:** drop the lane and yard keys and set `glow` explicitly (a "night" look lights every window).
- **Distant hills:** terraces at z −68 to −80, scale 1.2–1.6. Closer or bigger ones read as stacked cakes.
- **Camera paths and interiors:** pass `keepClear` rectangles for every wide dolly so the village's random trees stay out of it. Keep interior cameras inside the room's walls. Before rendering, look at a 1 fps contact sheet of the joined draft; it caught a sunny-looking storm shot and a black opening frame that the stills had missed.

## 12. Characters up close (12 Dec, char_lab)
- **Judge the cast at close-up size against reference crops** (face, hand insert, bent arm, full body) before any production. Whole-frame scores never saw that limbs were pill segments and hands were stacked cubes.
- **Toy limbs are the default:** one block width, hinge cylinders at the joints, pieces lapped by twice the bevel so no groove shows. A narrower hand or forearm reads as "blocks stuck together".
- **Hands:** a flush block in wides, the C claw in close-ups and hand inserts (automatic by camera distance).
- **Hair colour:** never darker than about #2a1c14. Near-black hair renders as a flat dark mass with no clumps.
- **AO follows framing:** the radius is about 0.18 of the camera-to-focus distance (0.12–1.2 m). A fixed 1.2 m radius blotches faces under the hair in close-ups.
- **Sculpt, never stack.** Hands and hair are one smooth sculpted piece each (signed-distance primitives melted together and meshed). Pieces stuck together read as "blocks"; a single shell reads as a "shiny block". Judge every change in `char_lab` against reference crops in front, 3/4 and back views (`build_cast_test.py`, `build_hair_test.py`).
- **Hair definition comes from separate locks with dark creases.** Use wide flat blades with sharp tips for messy hair, and fat lobes with V creases for combed hair. Keep the blend small (about 1.2% of head width) so creases survive, and add cavity shading. Hide every edge of the base mass under locks: a visible base edge reads as a headband or a visor.
- **Hand = Roblox C ring.** It is a flat ring, not a tube, and the wrist stub ends at the back of the ring: nothing may fill the hole.
- **Faces read at a glance.** Brows are thick, tapered and separated. An open mouth is wide and dark with teeth and tongue, about twice as wide as it is tall.
- **Sculpted hair is bigger, so re-run QA.** Head-carried props and lintels may need moving or an allow entry.
- **Every shot shows a face, cleanly lit.** The `shotcheck --look` gate must report 0 blocking before the full render. When a close shot shows the back of a head, re-stage first: turn the actor toward the eye-line they are reacting to. Only then move the camera. A practical light next to the lens (lantern, diya) blows the frame, so grade that shot down (`grade.exposure` about 0.85) or cool the spot.
- **Faces need light.** `shotcheck --look` meters each subject's face in the still and blocks below luma 70. The fix is `shot.faceKey` (true, a number, or `{char, intensity, color, side}`): a soft, shadowless spot from beside the lens, live only for that shot. Use warm `#ffd9b0` by lamps and cool `#c8d4ff` in storms.
- **Sculpted hair hides the face past about 60°.** A near-profile reads as the back of the head, and the gate counts the character's own hair as an occluder. In a hug, give the hugged character `gaze: "camera"` with a short `dur` so the face comes over the other's shoulder toward the lens.
- **Continuity across scenes.** Where one scene ends on a mark, the next must start there with the same facing (S3 Arjun now ends facing −150, as S4 begins).
- **No lens clutter.** Trunks, bank edges or a bystander's arm between the lens and the subject read as a mistake unless the shot is built as a foreground frame (`intent: "foreground"`).
- **Gate the cast, not the clip.** Run `castcheck.mjs` on every scene of a job before rendering, and read the sheet. Templates copied from the bench can carry old settings, as `hands: "fingers"` did for MOMDAY and DADDAY. Finger hands now need `allowFingers: true`. Painted facial hair is drawn over the mouth, so it shows even when the mouth is open.
- **Background hills are smooth `rollingHill` heightfields**: lumps, soft terraces, paddy bands and tree clumps. Stacked discs read as "piles of disk". `hillStyle: "discs"` restores them.
