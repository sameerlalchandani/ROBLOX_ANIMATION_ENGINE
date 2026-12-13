# Character Findings: reference set REF_001–REF_022 (20 videos)

Scope: body proportions, limbs, hands, faces, hair, clothing, accessories, silhouettes, cast archetypes (by role only), and close-up vs wide detail. Everything here is a principle or a measured parameter. Do not copy any specific character, outfit or design from the references.

Confidence tags: **[observed]** seen directly or measured in pixels. **[inferred]** follows from what is visible but was not measured directly. **[uncertain]** a plausible reading with weak evidence.

---

## 0. Two render tiers, one body plan

| Tier | Videos | What it looks like |
|---|---|---|
| **A: game-capture look** | REF_001, 002, 003, 006, and parts of 007 | Stock-avatar look: flat 2D shirt/pants textures, plastic accessories, flatter light, tiled brick and stud-style surface textures. Shadows are fairly hard and DOF is moderate. |
| **B: premium stylised** | REF_005, 007 (most), 008–013, 015–018, 020–022 | Same blocky body plan, rendered like a feature-animation still: warm soft key light, sculpted hair, shallow DOF, heavily dressed sets, painterly skies. |
| **B+: high-fidelity stylised** | REF_004 | Sculpted 3D eyes with irises, knit/fleece fibre textures, weathered wood. Hand construction changes between shots (4-finger mitten in one, C-clip claw in another). |

**[observed]** Most of the set (14 of 20 videos) is Tier B, so it is the right target for our engine. Tier A is a useful lower bound. The detail inconsistencies in Tier B+ (hands and hair changing shape from shot to shot) suggest the shots were not all made from one fixed asset. **[uncertain]** We cannot say what tool produced them, and should not try.

---

## 1. Body proportions (measured)

Measured on a frontal, full-body, near-orthographic frame: `REF_021/cuts/f01541_t051.367.jpg` (character at frame centre, 1080×1920).

| Part | Pixels | Ratio to total height (878 px) | In R6-style "studs" (torso width = 2) |
|---|---|---|---|
| Head (skin 1022→1191, plus about 20 px hidden under hair) | ~180 h × 190 w | 0.205 | 1.23 w × 1.16 h |
| Torso (shoulder line 1180 → jacket hem ~1525) | 345 h × ~310 w | 0.39 | 2.0 w × 2.2 h |
| Legs (1525 → shoe sole 1878) | 353 h, each ~150 w | 0.40 | 1.0 w × 2.3 h |
| Arms | ~110–120 w | n/a | 0.75–1.0 w × 2.2 h |
| Shoulder-to-shoulder span incl. arms | 424 | n/a | 2.2 × head width |

**[observed]** The ratios are head : torso : legs ≈ **1 : 1.9 : 1.95**. The head is 1.6× narrower than the torso and fills about 20% of total height. There is **no visible neck**: the head sits directly on the torso and the collar or hood hides the joint.

**[observed]** Adults and kids usually share the **same rig and size**. The mailman, mum and kid in REF_012/013/015/016 are all the same height. Age is shown through hair, facial hair, glasses and clothing, not scale. Exceptions: in REF_003 the family's children are scaled to about 0.7–0.75 of adult height with the head kept nearly adult-sized, and REF_001 uses a separate chunky rounded rig for the baby. **[inferred, perspective not corrected]**

**Engine mapping**
- Torso box `2.0 × 2.0 × 1.0`, legs `1.0 × 2.0 × 1.0`, arms `1.0 × 2.0 × 1.0` (units = studs; 1 stud is about 0.28 m if a metric scene is needed).
- Head `1.2 w × 1.15 h × 1.2 d`, placed directly on the torso with a 0–0.05 gap. **Delete the neck cylinder.**
- Child variant: whole body `scale 0.75`, head `scale 1.0 / 0.75` so the head stays adult-sized.

---

## 2. Limbs, joints and hands

**[observed]**
- Limbs are **single rigid bevelled boxes** with no elbows or knees. Seated characters (REF_013 porch, REF_002 office, REF_008 library) bend only at the hip and stick their legs straight forward. Edge bevel is small, about 3–6% of limb width, so edges catch a soft highlight line.
- **Wide and medium shots:** hands are skin-coloured box ends with no fingers (REF_021 f1541, REF_013 f4259).
- **Hand-acting close-ups switch to a sculpted hand insert.** We saw two kinds:
  - a 4-finger cartoon hand with a thumb: REF_007 f1311 (pinching a flame), REF_004 f3181 (waving)
  - a toy-style C-clip claw hand: REF_022 f4790 (gripping a doorknob), REF_004 f4995 (holding a spoon)

  These inserts appear only when the hand is the subject of the shot.
- Body-mesh variants are reserved for gag or story characters:
  - pot-belly torso (REF_006)
  - muscle torso with large arms (REF_015/016)
  - elongated slender limbs on a horror figure (REF_010)
  - about 2.5× scale giant (REF_018)
  - rock golem (REF_021)
  - rounded baby (REF_001)

**Engine mapping:** keep the rigid R6 box limbs: they are on-model. Add a separate `handCloseup` asset (a 4-finger rounded mitten with an opposable thumb) and swap it in only on insert shots. Body variants become parameterised torso meshes (belly bulge, muscle arms, scale), not new skeletons.

---

## 3. Face design (the most important character element)

Detail crops viewed at native resolution:
- REF_021 f1541 (neutral, medium shot)
- REF_008 f172 (happy, close-up)
- REF_009 f1047 (scared, close-up)
- REF_018 f318 (smug adult with stubble)
- REF_012 f802 (extreme close-up: eye + unibrow)

**[observed]** The face is a **flat painted decal** wrapped onto the front of a rounded head. There is no 3D nose, no ears and no sculpted mouth. The only exceptions are gag characters (a painted clown nose in REF_012) and Tier B+ (REF_004, which has sculpted eyes).

| Element | Classic Tier A/B design | Measured placement (REF_021 f1541; head 190 px wide, ~180 px tall) |
|---|---|---|
| Eyes | **Solid black vertical ovals** (about 1 : 2 width : height) with **one small white highlight dot** in the upper half. No iris and no sclera. | Eye width ≈ 0.12 × head width. Height ≈ 0.25 × head height. Centre-to-centre spacing ≈ 0.26 × head width. Eye centres about 0.68 of head height up from the chin. |
| Brows | Separate thin black strokes (about 0.06 × eye height thick) that move independently: one raised for smug, both angled for worried. Some characters get a thick fuzzy brow or unibrow with a hair-fibre soft edge (REF_012 f802). | Sit about 0.5 eye-heights above the eye top. |
| Lids | Half-lidded or sceptical looks use a **flat lid bar across the top of the eye shape** (REF_018 f318, REF_012 f802). Closed eyes are arcs: ^ ^ for happy, a flat line for sleep. Worried eyes add a thin lower-lid crease in brown, not black (REF_009 f1047). | n/a |
| Mouth | Thin black line for smiles and frowns. Open mouths have a **white upper-teeth band** over a dark interior (scared: REF_009). Horror grins are full rows of teeth (REF_010 dad, REF_004 old man). | Mouth width ≈ 0.29 × head width, centred about 0.34 of head height up from the chin. |
| Extras | Blue stylised tear streams (REF_005, REF_008), sweat drop (REF_009, REF_017), red blush patches (REF_013, REF_016), dot freckles, **stubble drawn as dot speckle** (REF_010, REF_015, REF_018). | n/a |

**[observed]** Features are **small and widely spaced on a large field of skin**, which is the main stylistic signature. Only about 25% of the face area holds features.

**[inferred]** Expressions change by **swapping whole decal states** (brow, lid and mouth), not by deforming them. The camera and animation agent should confirm the timing of these swaps.

**[observed]** In close-ups the decal is crisp, like vector art with anti-aliased edges and no visible pixels. The clothing texture on the same frame *is* visibly pixelated (see §5). Faces are therefore authored at much higher texel density than clothing.

**Engine mapping (painted face canvas)**
- Face texture of at least 1024² for the front face. Draw eyes as filled ellipses in `#000000`–`#0b0b0b` with one white dot (radius ≈ 0.18 × eye width) at (−0.15, −0.25) eye-space.
- Brows are separate layers so they can rotate and move independently.
- Lid bar = a skin-coloured rectangle with a 2 px black bottom edge, clipping the top 30–50% of the eye.
- Mouth library: `line_smile`, `line_frown`, `open_teeth`, `grin_teeth`, `o_shock`, `smirk_asym`.
- Overlays: `tears`, `sweat`, `blush`, `stubble` (speckle).
- **Remove the 3D nose sphere and the glossy multi-highlight anime eyes** from the default cast. Keep the iris style only for an optional "B+" variant.

---

## 4. Head shape and material

**[observed]**
- The head is a **rounded cylinder or rounded box**: flat front, strongly rounded top and bottom edges, slightly wider than tall.
- Shading is soft. Close-ups show a broad, low-intensity specular sheen and warm, faintly translucent terminators (REF_009 f1047, REF_013 f2404).
- Key/fill ratio on faces is gentle: measured linear-light ratio between the two cheeks of **1.0–2.2** (REF_008 f172 = 1.0; REF_021 = 1.4; REF_013 f4259 = 2.2). Faces are almost never in hard shadow.

**Engine mapping**
- `RoundedBoxGeometry(1.2, 1.15, 1.2, segments 6, radius 0.28)`, or a lathe cylinder with 0.3 edge rounding.
- MeshPhysicalMaterial: `roughness 0.5`, `clearcoat 0.15`, `clearcoatRoughness 0.4`, `sheen 0.2` (warm tint), optional `transmission 0` with `thickness`-free fake SSS. Alternatively, lift the shadow terminator with a warm `emissive` of skin × 0.04.

---

## 5. Clothing and texture detail

**[observed]**
- Clothing is mostly **2D texture art on box limbs**: hoodie and jacket zips, pockets, seams, plaid, star or stripe pyjamas, knit vests, printed graphics (flame decal, game-pad, numbered jersey).
- Outlines and shading are **baked into the texture** (dark seam lines, drawn folds).
- At close-up range the texels are visible: stair-stepped zip and hood lines in REF_005 f1618, REF_009 f1047, REF_010 f690, REF_011 f3830, REF_013 f2404 and REF_021 f1541. That puts the effective resolution at roughly **128–256 px across the torso front**, with linear filtering.
- 3D layered pieces sit on top of the 2D clothing: hoods, scarves (REF_015/016), messenger bags, backpacks, belts, police hats, crowns, caps, round 3D glasses frames, chains and pendants, headphones, wristwatches.
- Tier B+ (REF_004) uses real knit and fleece fibre textures instead.

**Why it helps:** the pixel-textured clothing is what reads as "Roblox" at a glance. The 3D accessories supply silhouette variety and catch specular highlights.

**Engine mapping**
- Clothing textures: 256×256 per torso face. Draw seams, zips and pockets with 2–3 px dark lines and bake a light top-down AO gradient (top 10% lighter, bottom 15% darker).
- `magFilter = LinearFilter` with mipmaps off for close-ups. That gives the soft-pixel look; NearestFilter is too crisp.
- Clothing material: `roughness 0.8`, `sheen 0.3` for fabric.
- Build accessories as separate meshes in an `accessories/` library: glasses, headphones, scarf, bag strap, cap, chain.

---

## 6. Hair

**[observed]**
- Hair is a **sculpted mesh of tapered clumps or locks**: swept fringe, flicked tips, layered chunks.
- Variants: spiky anime hair (fire boy REF_007, gods REF_017), slicked-back hair with groove lines (REF_018), curly hair as clustered lumps (REF_020), bun (mums), braids, afro puffs, bald plus side tufts (REF_006).
- Material: dark brown about **#3C2017** with a **soft directional sheen band**. It reads as satin, not glossy plastic.
- Hair is the **#1 silhouette differentiator** across the cast, ahead of accessories.

**Engine gap:** our procedural hair is built from spheres and blobs and reads as "bubble" hair (see the `poc_raster/trio.jpg` middle panel).

**Engine mapping**
- Generate locks as tapered, bent cones or extruded teardrop curves (6–14 locks per style), each with slight random twist, layered over a skull-cap shell.
- Material: `roughness 0.38`, `sheen 0.6`, `sheenRoughness 0.35`, `sheenColor` = base × 1.6. Optional anisotropy (`anisotropy 0.6`, r155+) for the highlight band.
- Keep spheres only for afro or curly styles.

---

## 7. Silhouette and cast archetypes (by role only)

| Role | Visual principle (not a specific design) | Confidence |
|---|---|---|
| Kid protagonist | One saturated mid-dark jacket or hoodie over a **white tee** (high value contrast at chest), dark jeans, messy brown hair. Stays the same across all shots and parts so it reads instantly at thumbnail size. | observed |
| Sidekick / friend | Contrasting hue family from the hero (warm vs cool), plus a distinctive hair shape or headphones. | observed |
| Parents | Facial hair, glasses, buns or ponytails, cardigans and plaid. Same body size as kids. | observed |
| Elders | White or grey hair, moustache, glasses, cardigan or robe, sometimes a cane. | observed |
| Authority (mailman, police, mayor, teacher) | Uniform colour block plus a hat or sash or badge. | observed |
| Threat / monster | Larger scale (1.5–2.5×), desaturated or very dark body, **wide teeth grin**, glowing or empty eyes, or a pure black silhouette. | observed |
| Crowd | 10–250 small avatars in random saturated outfits. Uniform scale, minimal animation. | observed |

**[observed] Close-up vs wide detail**
- Close-ups add stubble, fuzzy brows, lower-lid creases, cloth micro-texture and the hand inserts.
- Wides rely on hair silhouette plus clothing colour blocks. Facial features drop to "two dots + line" but stay legible because of the high contrast between black features and light skin.

---

## 8. Skin palette (measured hex, full-res cut frames)

| Name | Hex | Frame |
|---|---|---|
| Light orange, lit side | `#F0BE7A` | REF_013 f4259 |
| Light orange, mid | `#CB9B6C` | REF_021 f1541 |
| Light orange, shade / close-up | `#AF7D54` | REF_008 f172 |
| Light orange under warm night lamp | `#CC813C` | REF_009 f1047 |
| Warm-lit (B+) | `#CB855A` | REF_004 f4995 |
| Under blue moonlight (B+) | `#A7AEBE` | REF_004 f1491 |
| Classic yellow, shaded | `#BB7C1C` / `#A07838` | REF_011 f3830 / REF_005 f1618 |
| Dark | `#6F3122`, `#552C1B` | REF_018 f35, REF_008 f245 |

**Takeaway:** base skin albedo should sit around `#E8B27A` (light orange) and pick up the scene's light colour strongly. Our current default skin reads pale and grey; move it into this warm range.

---

## 9. Gap list vs our engine (characters)

1. **Neck cylinder and 3D nose** are off-model. Remove both.
2. **Eyes:** we use glossy anime irises with two highlights; the references use black ovals with one dot. Make the classic style the default.
3. **Hair:** sphere blobs → tapered lock meshes with a sheen band.
4. **Clothing:** flat colours with a line → 256 px textured clothing with baked seams, zips, pockets and AO.
5. **Skin:** pale/grey → warm light orange, with a lifted warm terminator.
6. **No hand-insert asset** for close-ups, and no body-variant meshes (belly, muscle, giant).
7. Faces need **independent brow / lid / mouth layers** plus overlay FX (tears, sweat, blush, stubble).

## 10. Coverage (honest)

- **Shot sheets:** all 20 `REF_XXX_shots.jpg` viewed.
- **Cut frames:** 4 per video viewed (80 total). They were assembled into 2×2 montages, so each frame was seen at about half resolution (540×960).
- **Native resolution:** REF_021 f1541 and REF_013 f4259 (full frames), plus face crops from REF_008 f172, REF_009 f1047, REF_018 f318, REF_012 f802 and REF_021 f1541.
- **Measurements:** proportions measured with pixel masks on REF_021 f1541. Face-placement numbers come from that single frame, so treat them as ±10%.
