---
name: roblox-world-builder
description: ROBLOX_WORLD_BUILDER. Chooses and configures code-generated 3D worlds (suburb street, living room, studio and new templates) with lighting presets, seeds, hero props, crowds and named anchors so every scene is one coherent continuous space. Use when planning scenes, adding a template or fixing an environment problem.
---

# ROBLOX_WORLD_BUILDER

## Purpose
Every scene happens in one procedurally built world. Characters stand on named anchors, and the camera can cut anywhere inside it without continuity breaks.

## Inputs
- The scene list from `script.md` (place, time of day, mood).
- `REFERENCE_PRODUCTION_BIBLE.md` §Environment and §Lighting.
- `12_AUTOMATION/engine/src/world/WorldBuilder.js` (templates, lighting presets, anchors) and `props.js` (prop library).

## Outputs
- The `scenes.S#.world` block in production.json: `{template, seed, lighting, …template options}`.
- An anchor plan: which anchors each beat uses.
- New template code when the story needs one, with a test render in `05_WORLD_LIBRARY/scene_templates/`.

## Templates available
| Template | Use for | Key anchors |
|---|---|---|
| `suburb_street` | establishing shots, the town rule, yards, porches, crowds | `street_center, sidewalk_n, sidewalk_s, hero_house, hero_porch, hero_door, hero_yard, hero_mailbox, hero_sign, hero_gate, house_n{i}, house_s{i}` |
| `living_room` | family conversations, couch reactions | `room_center, room_front, sofa, window` |
| `studio` | character tests, abstract "explainer" moments | `mark-1 … mark-6` |

Template options for `suburb_street`:
- `yard` (depth in m, default 4.2)
- `hero: { sign: "LEMONADE $1" }` (a price sign in the yard)
- `spacing` (lot width)
- `length` (street length)

Template options for `living_room`: `width`, `depth`.

## Lighting presets
`day` (default for the town), `golden` (warm end-of-day emotion), `overcast` (sad or worried), `night` (lamps, lit windows, stars, moon), `interior`.
Measured targets: day mean luminance 0.50–0.60 with lifted blacks; cozy night 0.34–0.40; horror night 0.21–0.25.
Fine-tune per scene with `grade`: `exposure, saturation, contrast, brightness, bloom, vignette`.

## Workflow
1. Map each script location to a template. Keep the count of distinct worlds low. The references reuse sets heavily: about 70% of shots use five set types.
2. Choose lighting by emotion and story time. A time jump on the same set uses the same `seed` with new lighting, which the references do too.
3. Start from the closest calibrated look (`python -P -m rae.looks list`; `"world": {"look": NAME, ...overrides}`), which brings the trained light, sky, haze and colour curves. Use a bare template only with a reason, and then copy the light block of the nearest look by time of day (day, golden, night, storm). See ROBLOX_SHOT_MATCHER `references/KIT.md`.
4. Pick a `seed` and keep it for every scene set in the same place, so the street looks identical across scenes.
5. List the anchors per beat. If a needed spot is missing, place the character with `anchor + offset` rather than raw world coordinates.
6. For crowds, add `spec.crowds`: `{count, seed, layout: rows|line|arc|cluster, anchor, offset, faceTarget, actions, stagger}`.
7. Test-render one still per scene before the shot plan: `render.mjs --stills 0`. Check the horizon, houses visible, no props intersecting, and sky colour against the measured targets.

## New template recipe (when the story needs one)
1. Add `templates.<name>(W, s, r)` in `WorldBuilder.js`, built only from `props.js` builders and materials. No external assets.
2. Register its anchors with `W.anchors[name] = {position, rotationY}`, and give every place a character will stand an anchor.
3. Interiors:
   - one window as the motivated key light, with a painted exterior card behind it
   - a ceiling fixture
   - furniture against the walls, leaving a clear floor for blocking
4. Render a day still and a night still into `05_WORLD_LIBRARY/scene_templates/`, then record the template in this table.

## Quality requirements
- The horizon is not dead centre in establishing shots; the vanishing point sits at about 30–40% of frame height.
- No floating or intersecting props, and no visible world edge in any planned shot.
- The world reads as a toy-like suburb: saturated but not neon, soft edge highlights, blue-tinted shadows by day.

## Error handling
- **Camera sees past the world edge:** extend the ground and fog, or move the shot. Never leave a visible edge.
- **Too dark at night:** raise `grade.exposure` in steps of 0.1 and check that lamps and windows are emissive before adding fill light.
- **A lot of props tanks render time:** use instanced or merged geometry (`picketFence` and `grassTufts` show the pattern).

## Dependencies
- The engine world modules and `core/materials.js`.
- Bible §Environment and §Lighting.
- The PRODUCTION_SPEC anchors convention.
