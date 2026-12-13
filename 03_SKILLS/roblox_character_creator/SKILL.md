---
name: roblox-character-creator
description: ROBLOX_CHARACTER_CREATOR. Designs consistent original blocky characters as JSON configs for the procedural CharacterGenerator (body, face decal, hair, outfit, accessories, voice link), renders turnarounds and keeps the character library coherent. Use when a story needs a new character or a library character must change.
---

# ROBLOX_CHARACTER_CREATOR

## Purpose
Every character is one JSON file that the engine turns into a rigged, animatable model. This Skill keeps characters on-model (the reference body plan), distinct from each other in silhouette, and identical from shot to shot.

## Inputs
- Story role and personality from `script.md`.
- `REFERENCE_PRODUCTION_BIBLE.md` §Characters: body plan, face decal layout, palettes.
- The existing library at `04_CHARACTER_LIBRARY/original_characters/*.json` and the schema `04_CHARACTER_LIBRARY/schema/character.schema.json`.

## Outputs
- `04_CHARACTER_LIBRARY/original_characters/CHAR_###.json`
- A turnaround still `04_CHARACTER_LIBRARY/character_turnarounds/CHAR_###_turnaround.jpg` (5 views).
- A voice profile request passed to ELEVENLABS_AUDIO_DIRECTOR.

## Trained defaults (BENCH_022, these win over anything older below)
- Start every new character from the trained cast in `08_PRODUCTION/benchmark_jobs/BENCH_022/cast.json`: copy the entry closest in role, then change only skin, hair and outfit. Boy or girl: `KIDDAY` (day) or `KID` (night). Woman: `MOMDAY` or `MOM`. Man: `DADDAY` or `DAD`. Their proportions and face settings are calibrated against the reference.
- `body.build`: `classic_child` for kids and `classic_adult` for adults, with `"neck": false`. The `slim/average/broad/round/child` builds are for crowd extras only.
- `body.round` stays at its default 1.6 (soft rounded boxes). Never set 1 for a lead.
- `hands`: `fingers` for anyone whose hands touch something in a close-up (glasses, a cup, a face, a rope), otherwise `box`.
- Hair: `messy` (`sweep`, `fringeLen`, `fringeN`, `fringeW`, `tuft: "spike"`) is the trained boy look. Crowns rise in swept blades; never a flat cap of hair.
- Full rules: `03_SKILLS/roblox_shot_matcher/references/RULES.md` §5 and `KIT.md` Characters.

## House style (measured from the references)
- **Body:** head : torso : legs ≈ 1 : 1.9 : 1.95, with the head about 20% of height. Rigid bevelled box limbs. No visible neck. Box-end hands in wide and medium shots (`"hands": "box"`, the default). Use `"c_clip"` only for hand-acting inserts.
- **Kids:** `build: "child"`, or the same rig as adults with age shown by hair and clothes. Both appear in the references.
- **Face:** `face.style: "classic"`.
  - Small black vertical oval eyes with one white dot.
  - Thin independent brows and a thin line mouth.
  - Features sit small and wide on a big skin field.
  - No 3D nose and no ears (the defaults for classic).
  - Facial hair is painted on the decal: `stubble`, `beard`, `mustache`. `"mode": "mesh"` exists but is off-model.
- **Skin:** warm range `#F0BE7A`, `#E8B27A`, `#CB9B6C`, `#A8704A`, `#8D5A3B`, `#6E4630`. Never pale grey-pink.
- **Hair is the main silhouette differentiator.** Give no two main characters the same style and colour pair. Styles: `crop, curly, afro, bob, long, bun, spiky, ponytail, side_part, receding, bald`.
- **Outfit:** one saturated block colour per main character, readable at thumbnail size. The hero gets high value contrast at the chest (a light inner shirt). Garment fronts: `hoodie, zip, cardigan, collar, tee_graphic, dress`. Patterns: `plaid, stripes`.
- **Role signals:**
  - elders: white or grey hair, glasses, cardigan
  - authority figures: a uniform block plus a hat or badge
  - threats: scale 1.5–2.5×, dark palette, wide teeth grin

## Workflow
1. List the roles the script needs. Reuse library characters first, because continuity across videos builds the channel.
2. For each new role, write the config. Check silhouette contrast against the cast already in the scene: hair shape, hue family and height.
3. Render a turnaround. Copy `character_turnarounds/CHAR_001_turnaround.json`, swap the character, then run:
   `node 12_AUTOMATION/engine/render/render.mjs --scene <file> --stills 0,1,2,3,4 --stills-dir character_turnarounds/CHAR_###`
4. Check the turnaround against the checklist below. Fix the config and re-render until it passes.
5. Add the character to the lineup scene (`character_turnarounds/lineup_scene.json`) and render the lineup. Check that every character reads as distinct at 25% size.

## Config template
```json
{
  "id": "CHAR_008", "name": "Nadia", "role": "neighbour, rival lemonade seller",
  "skin": "#CB9B6C",
  "body": { "build": "classic_child|classic_adult", "head": "block", "neck": false },
  "hands": "box|fingers",
  "face": { "style": "classic", "browColor": "#2a1b12", "lashes": true, "freckles": false },
  "hair": { "style": "ponytail", "color": "#3C2017" },
  "facialHair": { "style": "stubble|beard|mustache", "color": "#2a1a10" },
  "outfit": { "top": { "color": "#2f8f8a", "style": "zip", "sleeves": "long", "accent": "#ffffff" },
              "bottom": { "color": "#2c3e66", "style": "pants|shorts|skirt" }, "shoes": { "color": "#f5f5f5" } },
  "accessories": [ { "type": "glasses|cap|necklace|headband|bow|backpack|watch", "color": "#1b1b1b" } ],
  "motion": { "energy": 1.0 },
  "voice": "VOICE_NADIA"
}
```

## Turnaround checklist
- [ ] Hair has no gaps or floating pieces, and does not cover the eyes in front view.
- [ ] Glasses rims sit around the eyes, not across the brows.
- [ ] Facial hair stays inside the face and leaves the mouth readable.
- [ ] Skirt or shorts show skin or sock legs, with no coloured trousers underneath.
- [ ] Every expression reads at close-up: render `happy, sad, angry, shocked, smug` on a face test.
- [ ] The character is distinct from the rest of the cast at thumbnail size.

## Error handling
- **Hair or accessory clips through the head in profile:** adjust the hair style or `body.head` shape. Do not change the engine for a single character. If a style is broken for every head shape, report it as an engine bug.
- **The story needs a body type the generator lacks** (giant, monster, animal): flag it to the director with a scoped engine change before production. Do not fake it with scale alone if the silhouette will read wrong.

## Dependencies
- `12_AUTOMATION/engine/src/characters/CharacterGenerator.js`, `FaceRig.js` and `Crowd.js` (background townsfolk: `spec.crowds`).
- Bible §Characters.
