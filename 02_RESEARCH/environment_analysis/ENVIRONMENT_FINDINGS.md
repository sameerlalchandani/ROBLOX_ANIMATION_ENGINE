# Environment / World Findings: REF_001–REF_022

Per-video setting list: `settings_by_video.csv` (same folder). Measured colours: `../visual_language/measured_palette.json`.

Confidence tags: **[observed]**, **[inferred]**, **[uncertain]**.

---

## 1. Setting frequency across 20 videos

| Setting type | Videos (count) | Notes |
|---|---|---|
| Suburban street, day | 002, 003, 006, 007, 008, 011, 012, 013, 015, 016, 017, 021, 022 (13) | Two-lane road, sidewalk, lawns, picket fences, house rows receding to a vanishing point |
| House front / porch / front door | 003, 004, 009, 012, 013, 015, 016, 020, 021, 022 (10) | The single most reused plate |
| Night street | 001, 002, 003, 007, 009, 010, 016, 018, 020, 022 (10) | Moon and streetlamp presets |
| Bedroom | 001, 002, 004, 005, 009, 010, 012, 022 (8) | Window as key light, bedside lamp as warm practical |
| Kitchen | 003, 004, 008, 010, 015, 021 (6) | White shaker cabinets, wall clock, window over sink |
| Living room | 003, 006, 012, 013, 021, 022 (6) | Sofa, rug, framed pictures |
| School (hall, classroom, library, hallway, field) | 006, 007, 008, 017 (4) | n/a |
| Main street / shops | 001, 006, 017, 018 (4) | Brick shopfronts, awnings, signage |
| Fog / overcast | 003, 004, 007 (3) | n/a |
| Snow | 015, 016 (2) | Seasonal re-dress of the same street |
| Storm / rain | 011, 022 (2) | n/a |
| Stage / studio | 001, 007, 020 (3) | n/a |
| Fantasy / cosmic / cave | 006, 017, 021 (3) | n/a |
| One-offs | Hospital (005), jail and police station (016), office (002), lab (006), cabin (011), park and playground (007, 012, 022), plaza (018) | n/a |

**[observed] Takeaway:** about 70% of all shots use five templates: **street (day/night), house front, bedroom, kitchen, living room.** Our existing `suburb_street` and `living_room` templates are the right priorities. Missing templates in order of value: **bedroom → kitchen → house-front/porch close set → main street → school**.

---

## 2. Geometry style

**[observed]**
- Clean low-to-mid-poly geometry with **small bevels on every edge**. Edge highlights catch the light; there are almost no razor edges.
- Tier A (REF_001–003, 006) uses flatter, game-like boxes with tiled brick and plank textures.
- Tier B uses rounded "toy diorama" forms with real thickness:
  - lap-siding boards modelled as overlapping planks, not a texture
  - trim with depth
  - railings with spindles
  - doors with recessed panels
  - brass knobs as small high-spec spheres

| Element | Vocabulary seen |
|---|---|
| Houses | Two-storey gable box, horizontal lap siding, white trim and corner boards, front porch with posts and railing, steps, shutters, chimney. Pastel wall colours (yellow `#E0AD55`, mint, pink, lilac, sky blue, white `#DADADC`). Dark grey or navy roofs. |
| Windows | Daytime: dark glass with white frames, or curtains visible. Night: **warm lit interior** `#B28E5E`–`#F3AE5D` on some windows and black on others. |
| Trees (3 families) | (a) rounded lollipop or blob clusters (REF_008, 012) (b) **voxel cube-cluster trees** (REF_005, 007, 011, 015, 017, 022) (c) faceted low-poly crowns (REF_015 close-up). Families are not mixed within a video. |
| Bushes | Leaf-card clusters with individual rounded leaves (REF_012/013), or voxel cubes |
| Grass | Lawns get **individual blade geometry/cards** near camera (REF_021 f1541: blades about 40–80 px tall on screen); flat colour further away. Sports fields use **mow stripes** alternating `#7DBA12` / `#409708`. |
| Terrain | Mostly flat lots. Rolling smooth hills (REF_006, 007). **Low-poly faceted grey mountains** as a backdrop wall (REF_021). |
| Street furniture | Lantern-style lamp posts, red mailboxes, green wheelie bins, fire hydrants, benches, crosswalk stripes, a yellow or white centre line |
| Vehicles | Rounded toy-proportioned sedans, a monster truck, a police cruiser with an emissive light bar, a gold supercar |
| Set dressing | Dense in Tier B: cookies, toys, papers, balloons, bunting, string lights, pumpkins and leaves (autumn), snowmen and icicles (winter) |

**[observed]** Signage and lettering are real text on boards ("BURGERS", "PHONES", "FLOWER SHOP"). That is cheap with CanvasTexture.

---

## 3. Skies (all painted / backdrop type)

| Preset | Look | Measured top → horizon |
|---|---|---|
| Clear day | Saturated blue gradient with **puffy 3D cotton clouds** (REF_012, 018, 021) or **voxel block clouds** (REF_007, 008, 011, 017) | `#3F9DED` → `#86C7EA` (REF_021 f53); `#38AAF2` top (REF_008) |
| Golden / sunset | Magenta-violet top → orange horizon, sun disc, warm-lit clouds | `#743761` → `#E79472` (REF_021); `#AB6193` → `#EF8169` (REF_013) |
| Dusk (purple) | Deep violet → crimson | `#4E207C` → `#C44661` (REF_005) |
| Pastel pink | Pink top → peach horizon, cream clouds | `#E1B7B8` → `#EAAF8F` (REF_018); `#EAC2D5` (REF_016 snow dusk) |
| Night (cozy) | Navy → lighter blue at horizon, **pixel-dot stars**, big cratered moon `#BCCCE4` with glow, voxel clouds possible | `#010821` → `#1F355A` (REF_020); `#00011F` → `#142B5D` (REF_007); softer `#1D2646` (REF_022) |
| Night (horror) | Near-black blue, wispy cloud layer, small moon | `#080E1E` (REF_009) |
| Overcast / fog | Neutral grey, almost zero saturation | `#8E8E8D` (REF_003); light fog `#DFDFE1` (REF_007) |
| Storm | Volumetric dark cumulus, lightning flash frames, rain streaks | `#323A53` (REF_022); `#1F3972` (REF_011) |
| Cosmic | Starfield and planet; purple crack with lightning (REF_017) | n/a |

**[observed]** The pixel or voxel elements in the sky (block clouds, square stars, block chimney smoke in REF_016) are a deliberate "game-world" signature, mixed with otherwise smooth rendering.

**Engine mapping:** keep the painted equirect gradient and add:
1. a **cloud layer of instanced geometry**: either `BoxGeometry` clusters (voxel style) or merged spheres with flat-bottom clipping (cotton style), placed 150–400 units away, lit by the sun, fog-exempt or partially fogged
2. a star layer of small square sprites, size 2–4 px at 1080 width
3. a moon disc mesh with a crater texture plus a sprite glow (additive, radius about 2.5× disc)

---

## 4. Depth staging

**[observed] Four recurring layer structures**

1. **Centre-line street shot** (REF_007, 009, 020, 021, 022): camera on the road centre line at 1.5–3 m height, symmetric house rows, lamp posts as rhythm markers, vanishing point at 30–40% frame height. Haze lifts the far houses. This is the default establishing shot.
2. **Foreground frame layer:** door jambs, window frames, bush leaves, curtains, a character's shoulder, all **defocused**. This appears in about 25–30% of Tier B shots (REF_012 bush peeping, REF_013/015 door edge, REF_005 shoulder, REF_020 window). It gives instant depth in a 9:16 frame.
3. **Subject + soft background:** medium and close shots put the subject against a blurred but recognisable set (house wall, shop fronts).
4. **Top-down / aerial:** crowds and towns from high angles, no DOF, slight haze (REF_002, 017, 009).

**[observed]**
- Portrait framing stacks depth **vertically**: sky band, houses, road or lawn foreground. Skies take up 20–45% of exterior frames.
- Foreground density: sparse in the street centre (it is a road), dense at the frame edges (fences, bushes, lamp posts). Midground holds the subject plus a house. Background is house rows and trees fading into haze.

**Engine mapping**
- Add a `foregroundFrame` slot to scene templates (door edge, bush clump, window frame, curtain) positioned 0.3–1.0 m from camera.
- Make the centre-line street shot a named camera preset.
- Lay out house rows procedurally: lot width about 12 m, house setback about 6 m, a lamp every 2 lots, a tree every lot, palette cycling through 5 pastels.

---

## 5. Reuse patterns (asset implications)

**[observed]**
- **Multi-part series reuse sets wholesale.** REF_009/010 share the street, house, bedroom and closet. REF_012/013/015/016 share the yellow house, porch, street and kitchen. Same camera setups, often the same framing.
- **Same plate, different state:**
  - REF_003: the same house shot about 10 times with small changes
  - REF_006: one living room with the window cycling sun, rain and night
  - REF_015/016: the street re-dressed for winter (snow caps, icicles, snowman, falling snow)
  - REF_018: main street day → night
  - REF_007: fog street alternating light and dark grade
- Crowds are reused instanced avatars: 200+ in REF_017, a packed street in REF_002.

**Asset implications**
- World templates need a **state layer**: `timeOfDay` (day / golden / sunset / night), `weather` (clear / overcast / fog / rain / storm / snow), `season` (none / autumn leaves / winter snow-caps).
- Each house needs night-window emissive toggles.
- A crowd system: instanced or merged avatars with per-instance colour/hair variation, LOD (wide shots never show face detail beyond the dots-and-line), and simple idle bobbing.

---

## 6. Interiors

**[observed]**
- Interiors are box rooms with a visible ceiling and a **ceiling fixture** (flush square lamp, pendant globe, chandelier).
- One window is always present as the motivated key light, with **exterior visible through it**: voxel trees, houses, night sky.
- Rooms are furnished to the edges: shelves with books, framed pictures, rug, bed with blanket, desk with monitor.
- Wall colours are warm cream (`#E9D3BE` library), pastel blue/purple (bedroom, hospital) or wood (`#884A1A` cabin).
- Horror interiors (REF_003, 009, 010): the same room types, but under-lit with blue moonlight, with closets, doors and corridors as negative space.

**Engine mapping:** a `bedroom` template should contain a window with an exterior backdrop card, a bed, a bedside lamp (PointLight plus an emissive shade), a ceiling flush light, a desk, a shelf and a rug. Each room needs a **cheap exterior card** behind its window: a painted plane with sky plus houses, not the full street.

---

## 7. Special-environment FX seen (for later scope)

These were seen but are lower priority. Each one is cheap in raster.

| Effect | Where | Engine approach |
|---|---|---|
| Rain streaks and puddle reflections | REF_011, 022 | Line-sprite rain; puddles as glossy planes |
| Lightning | REF_011, 022 | Flash frame plus a branched emissive line |
| Falling snow | REF_015, 016 | Sprite particles |
| Fireflies | REF_005 | Emissive points with bloom |
| Sparkle / dust motes | REF_020 | Sprite particles |
| Volumetric spotlight cones in haze | REF_020 stage, street | Cone mesh with additive gradient material |
| God-ray beams | REF_017 | Cone mesh with additive gradient material |
| Neon tubes | REF_001, 005, 006 | Emissive torus/box with bloom |
| Police light bar | REF_016 | Emissive red/blue alternating, plus coloured PointLights |
| Crystal cave | REF_021 | Transmissive / emissive crystal meshes |
| Smoke and fog banks | REF_004 | Billboard particles |

---

## 8. Gap list vs our engine (environments)

1. **Templates:** only `suburb_street`, `living_room` and `studio` exist. We need bedroom, kitchen, house-front close set, main street and school, plus window exterior cards.
2. **No state layer** for time of day, weather and season on a single template.
3. **Sky:** gradient only. We need cloud geometry (voxel and cotton), stars, a moon disc with glow, sunset/pastel/storm presets.
4. **Greenery:** no tree family system (lollipop / voxel / faceted), no leaf-card bushes, no grass blade cards or mow stripes.
5. **Set dressing density:** references are cluttered (food, toys, papers, decorations). We need a prop scatter library per room.
6. **No foreground-frame layer** in templates. This is the cheapest depth win available.
7. **Bevel and thickness:** siding planks, trim depth, door panels and spindles give the "toy diorama" read. Flat boxes read as Tier A at best.
8. **Crowds:** no instanced crowd system.

## 9. Coverage

- **Shot sheets:** all 20 viewed.
- **Timeline sheets:** REF_007 and REF_021 viewed.
- **Cut frames:** 4 per video viewed as 2×2 montages (about half resolution).
- **Native resolution:** REF_021 f1541 and REF_013 f4259.
- **Colour sampling:** 75 patches from 25 full-resolution cut frames, each verified visually on a swatch sheet.
- Setting lists for videos whose timeline was not viewed come from their shot-start sheets only, so brief settings that appear mid-shot may be missing.
