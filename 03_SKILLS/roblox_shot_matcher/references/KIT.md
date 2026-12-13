# Engine kit reference

This is what the engine already has. Look here before you build anything new. The code is the authority: if an entry here disagrees with `12_AUTOMATION/engine/src`, fix this file.

## Looks (calibrated starting points)
Each look is a world plus its light and grade, matched against the reference. List them with `python -P -m rae.looks list`. Use one with `"world": {"look": "<name>", ...overrides}`. Add `"dressing": true` to bring the benchmark's own extras.

| Look | Use for |
|---|---|
| `night_lane` | a moonlit street of gable houses with lantern lamps |
| `night_street_push` | a road-level night push |
| `night_house_front` | a frontal house at night |
| `night_porch` | a porch door at night, inserts on hands and knobs |
| `night_backyard` | a moonlit yard with doghouse and fence |
| `night_window_house` | a character framed in a lit window |
| `night_party_window` | a sheer window with silhouettes and disco light |
| `night_playground` | a slide at night |
| `night_kitchen` | a dim kitchen with a moon window |
| `night_den_tv` | a TV-lit living room |
| `storm_lane` | rain, lightning, wet road |
| `storm_flood_low` | a mirror flood, shot low |
| `autumn_street` | a sunset maple street (time-lapse capable) |
| `day_kitchen` | a bright kitchen with an open window to the yard |
| `sunny_garden` | a low-lens back garden |
| `sunny_street_yard` | a front yard, picket fence, street and toy houses |
| `sunny_closeup` | a back-lit face close-up with bokeh |

Rebuild the library after improving a benchmark scene: `python -P -m rae.looks build`.
Each look also carries its trained grade: `grade.curves`, the median of that scene's fitted per-shot curves (`shotlab fit`). An original production that uses a look gets the fitted colour without a target to fit against. A shot's own `curves` still wins. Scene `grade.curves` works on any scene.

## World templates (`world.template`)
`porch`, `suburb_street`, `lane`, `backyard`, `playground`, `studio`, `kitchen`, `den`, `living_room`, `village`.

**`village`** (VIDEO_002): the cobbled path runs along X at z=0. Cottages come from `cottages [{x, tag, width, glow}]`, each with anchors `<tag>_porch`, `<tag>_door` and `<tag>_yard`. The square is at [-7, 0, -5.2], with a banyan, stalls, a potter and chickens. Also `river {z, width, muddy, flow}` (z 9.5 by default), a stone bridge at x 30, `laundry`, `square`, `trees`, `ground` colour, `hillColors`, `glow`, and `tallGrass`. When you reuse a look from another template, drop its lane and yard keys.

Options that every world takes:
- `lighting` (`day` or `night`), `seed`
- `sunDir`, `sunIntensity`, `sunShadow`, `shadowCenter`
- `hemi [sky, ground, i]`
- `fills [{color, intensity, dir}]`
- `spots [{from, to, color, intensity, angle, penumbra, shadow, when}]`
- `sky [top, mid, horizon]` and `skyEl`
- `stars {n, gain}` or `false`; `moon`
- `rain {count, area, speed, length, wind, color, opacity}`
- `flashes [{t, dur, gain, rise}]`
- `timelapse` keys
- `extras`, `anim`

Template-specific options:
- **kitchen:**
  - room: `backZ`, `depth`, `width`, `height`, `cx`
  - window: `winX/Y/W/H`, `panesX/Y`, `pane: false` (a real opening)
  - units: `fridge: false`, `uppers: false`, `counterEnd`
  - colours: `wall`, `cab`, `worktop`, `tile`, `curtain`, `floor`, `ceiling`
  - light: `downlights`, `downDrop`, `moonLight`
- **den:** `backZ`, `width`, `depth`, `height`, `wall`, `floor`, `ceiling`, `lamp {at, color, intensity, distance}`. Everything else comes in as extras.
- **backyard:**
  - ground: `lawn`, `grassColor`
  - house: `houseAt`, `houseYaw`, `houseScale`, `house {walls, roofs, windows, winGlow, sconce…}`
  - yard: `fences`, `fenceBoards`, `fenceColor`, `bushes`, `stones`, `doghouse` (+`dh*`)
  - street: `street {z, walkW, roadW, roadColor, walkColor}`
- **lane:**
  - houses: `houseFacing: "street"`, `houseTurn`, `houseOff`, `firstHouse`
  - lamps: `lampFirst`, `lampLast`, `lampInset`, `lampScale`, `lampYaw`, `lampBalloons`
  - road: `roadW`, `roadClearcoat`
  - end: `endHouse` (or `false`)
  - extras: `house.garland`
- **playground:** `slide {...}`, `slideAt`, `slideYaw`, `bedAt`, `streetX`, `pathOff`, `roadOff`, `houseOff`, `houseStart`, `houseTurn`, `lampScale`, `lampLight`, `treeAt`, `treeScale`.

## Extras (props placed in a world)
`{"prop": "<name>", "args": [...], "at": [x,y,z], "rx": deg, "ry": deg, "rz": deg, "scale": s, "when": [t0,t1], "path": [...], "name": "id", "hold": {...}}`

- `when` shows the prop only inside that time window.
- `name` lets `world.anim` key the prop (position, rotation, `s` size).
- `path` makes a free mover.
- `hold {char, bone, offset, rot, twoHanded}` attaches the prop to a character bone. Every held prop uses it.
- `hold {prop, socket}` rides another prop (a spray on a nozzle's `tip`).
- `tether {prop, tail, sag}` rebuilds a hose each frame from a held nozzle's `hoseEnd`.
- `rest: true` marks a handheld prop that is deliberately set down.
- Props with grips: `hoseNozzle` (pistol grip, `tip`, `hoseEnd`), `mug` (handle), `gamepad`.
- A hand holding a prop does not swing in the walk cycle.

### Props (`world/props.js`)

| Group | Props |
|---|---|
| Houses | `house`, `gableHouse` (`sconce`, `windows`, `winGlow`), `sideGableHouse`, `endHouse`, `bigWindow` (sheer, glow, curtains), `doghouse` (`plateX`, `doorColor`) |
| Street | `streetLamp`, `wallLantern`, `mailbox`, `picketFence` (`picketW`, `height`, `pitch`, `tip`), `woodFence` (`boards`), `boxHedge` (`color`), `slab`, `glowDecal`, `puddle`, `waterMirror` |
| Nature | `tree`, `voxelTree(seed, scale, color)`, `autumnTree`, `bush` (`color`), `grassTufts(area, count, seed, color)`, `steppingStones`, `mulchBed`, `mapleLeaf`, `leafLitter`, `mountain` |
| Sky | `moon`, `starField`, `cloud`, `cloudDeck`, `lightningBolt`, `rain`, `dustPuff` |
| Home | `sofa`, `chunkySofa`, `table`, `chair`, `stool({h, seat, wood})`, `floorLamp`, `rug`, `roundRug`, `tv`, `picture`, `plant`, `pottedPlant`, `bookcase`, `drapes`, `shelfUnit`, `cookieJar`, `cookie`, `popcornBowl`, `gamepad`, `mug`, `dish`, `crate`, `pillow` (`puffy`) |
| Garden | `hose` (points, radius), `hoseNozzle` (`userData.tip`), `waterSpray` (n, length, spread, dir, opacity) |
| Play and party | `slide`, `bench`, `bin`, `stroller`, `stage`, `aTent`, `campLantern`, `smoresPile`, `sleepMat`, `sleepBag`, `heart`, `heartGarland`, `heartBalloon`, `partyHat`, `partyHorn`, `discoSpots` |
| Village (`world/village.js`) | `cottage` (`width`, `depth`, `height`, `plinth`, `veranda`, `glow`; userData `porch`, `door`, `front`), `cottageRoom` (`winX/Y/W/H`, `bars`), `banyanTree(seed, scale, {platform, roots, rootArc, aerial, aerialReach, lean})`, `terracedHill`, `river` (`muddy`, `flow`, `wet`), `stoneBridge`, `earthBank({length, height, run, top, wet})` (the slope faces +Z), `tallGrass` (`wind`), `rainbow` |
| Village market | `potterWheel` (spins), `clayPot`, `basket` (grip at the base, for carrying on the head), `stall({coverAt})` (the tarp drops), `chicken` (pecks), `clothesline({cloths, wind})` |
| Village light | `oilLamp({litAt, intensity, reach})`, `stormLantern` (hold with rot [180,0,0]), `bambooTorch` (grip 0.12 L, hold with rot [180,0,0]) |
| Village hand props and fx | `stick`, `ropeCoil`, `broom`, `kulhad`, `drape({w, d, len, thick, color, border})` (shawl or towel on the `chest` bone), `rainGlass({w, h, frame, opacity, dropSize, drops})`, `dustMotes` |
| Small | `note`, `groceryBag`, `priceSign`, `padlock`, `dogBowl`, `dog`, `dogMuzzle`, `cheekPuff` |

## Characters (cast JSON → `CharacterGenerator`)
- **Builds:** `classic_child`, `classic_adult`, `baby` (the benchmark look; use these for every lead). Also `slim`, `average`, `broad`, `round` (belly), `child` (crowd extras).
  - `body.round` (default 1.6): corner rounding of every body box. 1.6 is the trained soft look; 1 is the old hard-edged block.
  - `body.dims {torsoW, torsoD, torsoH, legW, legUp, legLo, armW, bigHead…}`
  - `body.neck`
  - `body.limbs` (default `toy`, 12 Dec): every limb has one block width from shoulder to hand and hip to sole, with rounded hinge cylinders at the shoulder, elbow and knee and lapped pieces, so a bent arm reads as one plastic part. `legacy` gives the old pill segments.
  - Toy hands are the sculpted one-piece C `claw` in every shot: a flat ring with a rounded-square section and flat cut ends on a short round wrist (signed-distance sculpt, `characters/sdf.js`). Force the old flush skin block with shot `hands: "block"` or cast `hands: "block"`. Held props move to the claw ring automatically.
  - Hair `messy`, `crop`, `bun`, `ponytail`, `bowl`, `bob`, `long` are sculpted meshes (`characters/hairSculpt.js`): messy = layered wide flat blades with sharp tips (REF_022 kid); crop = tight cap and short textured blades; bowl = pumpkin lobes with V creases (REF_022 Kevin); bun/ponytail/bob/long = fat combed lobes from a parting. Keys: `sweep`, `fringeN`, `fringeLen`, `volume`, `strands`, `low`, `ribs`, `seed`. `sculpt: false` restores the old primitive hair. Other styles still use primitives.
  - Classic faces: thick tapered brows, one per eye with a clear gap (`browWeight`, default 0.046; `thinBrows: true` for the old line); open mouths are a wide dark D with a thin teeth band and a small red tongue; closed smiles are a thick dark curve with no dimple dots (`oldMouth: true` for the old mouth).
  - `hands`: `box` (default, flush skin block), `c_clip`, or `fingers` (index/thumb/fingers joints; needed for `reach.mjs --part indexR` and any close-up hand that touches something).
- **Hair:** `classic`, `messy` (`fringeLen`, `fringeN`, `fringeW`, `curl`, `bladeLen`, `tuft: "spike"`), `long` (`part`), `bowl` (`ribs`), `puffs` (`puffX/Y`), `afro`, `bob`, `bun`, `crop`, `curl`, `curly`, `ponytail`, `receding`, `side_part`, `spiky`, `bald`.
- **Facial hair:** `mustache` (painted), `handlebar` (mesh: `size`, `y`), `beard`, `full_beard`.
- **Outfits:**
  - top styles: `tee` (default), `tank`, `collar`, `hoodie`, `zip`, `tee_graphic`, `cloud`, `dress`, `cardigan` (`inner`); `sleeves: short|long`; `accent` colour
  - `sari`: set both top and bottom style to `sari`; `bottom.border`, `top.pallu`, `top.accent`. Hair `bun` takes `low` (a nape bun) and `strands`.
  - bottom styles: `pants` (default), `shorts`, `skirt`; `socks` colour shows with shorts and skirts
  - prints: `stars`, `knit`, `plaid`, `stripes`, `dots`, `vstripes`, `moons`, `gamepads`
  - `buttons`
  - shoes: `bunny`
- **Glasses:** `size`, `spacing`, `round`, `wire`.

## Crowds (scene `crowds`)
`{"count": 8, "seed": 3, "layout": "cluster|rows|line|arc", "at": [x,y,z] | "anchor": name, "spacing": 1.2, "facing": deg | "faceTarget": [x,y,z], "expr": "happy", "actions": [{clip, start, end, params}], "actionShare": 0.85, "stagger": 0.3, "gaze": target, "kidRatio": 0.35}`
Seeded original townsfolk, staggered so they never move in lockstep. They stand in place; for walkers, author a few named cast members with paths instead.

## Animals
- Dog options from VIDEO_002: `paw: "FL"` (white foot, `pawColor`) and `wet` (glossy fur). Bark with `dog_neck` keys; shake dry with `dog_root` rz keys.
- Ticking props: any prop with `userData.tick(t)` (the river, chickens, potter, lamps, clothesline) is animated by the world every frame.
- `dog` extra (`color`, `earColor`, `muzzle`, `collar`, `lid`, `scale`): give it `path [{t, at, facing, scale, ease}]` and it trots by itself (diagonal leg pairs, body bob, tail wag), with `stride` (default 0.55). Named parts for `world.anim`: `dog_neck`, `dog_tail`, `dog_legFL/FR/BL/BR`, `dog_head`.

## Expressions (`FaceRig`)
`neutral`, `rest`, `happy`, `smile`, `joy`, `laugh`, `sad`, `crying`, `angry`, `furious`, `grumpy`, `frown`, `surprised`, `shocked`, `scared`, `confused`, `thinking`, `nervous`, `embarrassed`, `smug`, `excited`, `disgusted`, `determined`, `sleepy`, `drowsy`, `yawn`, `asleep`, `suspicious`.

Each expression takes `params` overrides, such as `smile`, `lidUpper`, `open` and `teeth`.

## Clips (`AnimationDirector.CLIPS`)
`angry_fists`, `arm_out_stop`, `baby_sit`, `bend_over`, `bow`, `carry_front`, `celebrate`, `close_door`, `cross_arms`, `cry`, `facepalm`, `fall`, `fist_up`, `fly_roll`, `gesture_talk`, `give`, `hands_clasped`, `hands_on_hips`, `hands_up`, `head_in_hands`, `high_five`, `hold_gamepad`, `hold_object`, `hug_post`, `jump`, `kneel`, `knock`, `laugh`, `lean_back`, `lean_in`, `lie_back`, `look_around`, `nod`, `open_palms`, `pat_head`, `phone`, `point`, `point_self`, `point_up`, `push_glasses`, `push_out`, `reach_down`, `reach_up`, `read_note`, `sad_slump`, `scratch_head`, `shake_head`, `shocked`, `shrug`, `sit_down`, `sit_stand`, `stomp`, `thinking`, `thumbs_up`, `wave`.

Fitted parameters that have worked:

| Clip | Parameters | Result |
|---|---|---|
| `push_glasses` | flex 92, swing −80, bend 78 | hand to the glasses |
| `hold_gamepad` | flex 35, swing −45, bend 85 | seated, pad in the lap |
| `hold_gamepad` | flex 0, abduct 35, bend 60, swing −95 | standing, two-handed hose grip at the hips |
| `pat_head` | side, flex, abduct, bend, rub, rate | forearm drops onto a head |
| `high_five` | flex 165, abduct 30, bend 20, rise 0.2 | hand high for a high five |
| `fist_up` | flex 60, swing −60, bend 120 | fist in the lower foreground of a close-up |
| `reach_up` | `flexL/R`, `bendL/R`, `lookYaw` | each arm set separately |
| `sit_down` | flex 85, knee 85, drop | on a sofa |
| `sit_down` | knees up: flex 120, knee 120, drop 0.42 | on the ground |
| `hug_post` | far flex ≤ 60 | otherwise the forearm crosses the face |
| `lie_back` | recline, legFlex, knee | lying back |
| `fly_roll` | roll −90 | head screen-right |

## Performance (per character in a scene)
- `path [{t, at, facing, gait, steer, scale, ease}]`
  - `gait: "slide"` keeps keyed facings.
  - Keys less than 0.05 s apart are cut-jumps.
- `still: true` turns off the idle sway.
- `scale`, plus `scale` keys for cheats inside motion.
- gait per path key: `walk` (default), `run` (1.5 m stride), `slide` (no walk cycle, keeps keyed facing); `steer: true` for rolled things (stroller, cart) that turn between keyed facings.
- `actions [{clip, start, end, in, out, params}]`
- `face [{t, expr, params, dur}]`
- `gaze` and look targets: `[x,y,z]`, `"CHAR.part"`, `"camera"` or `{rel, offset}`.
- `holds [{prop, side, joint, start, end, at, rot, opts}]` (older, time-windowed wrist hold). Prefer extras `hold`, which QA checks. `hide [{name, start, end}]`.
- `vehicle {prop, opts, sink}`.

## Camera (per shot)
- `kind`: `static`, `dolly` or `orbit`.
- Position: `from`, `to`, `lookAt` (and its end target), `fov` → `fovTo` (a zoom), `ease`, `roll`.
- `handheld 0`, `dodge: false` (matched cameras).
- `dof {enabled, bokeh, range}` (fstop is ignored).
- `grade` (a per-shot override), `motionBlur`, `shutter`.
- `moon` and `moonTo` for the per-shot moon placement.
- `curves {r, g, b: [[x, y], ...]}`: per-shot display-space grade curves, normally written by `shotlab fit`.
- `charFill` 0–0.6: adds the characters' own colour as emissive, lifting faces in a dark shot without touching the set (fit.json `fill`).
- `hide [names]`: named set pieces hidden for that shot.

Split a shot into segments (hold, then move) by giving consecutive camera entries.

## Grade (scene `grade`, or shot `grade` over it)
- `exposure`, `saturation` (±0.05 per shot), `contrast`, `vignette`
- `tint [r,g,b]`
- `haze`, `hazeColor`, `hazeCenter`, `hazeRange`
- `bloom`, `env`

## Post (`rae.transitions`, applied when splicing)
- `intro {kind: "blurDissolve" | "whip", ...}`
- `outro {kind: "blurOut", sigma, dur}`
- `glints [{t0, t1, x, y, r, gain}]`

### Shot lighting and face (12 Dec)
- `shot.faceKey`: true, a number (intensity) or `{char, intensity (6), color ("#ffd9b0"), side (1 = camera right)}`. It aims a soft spot from beside the lens at the subject's head, only during that shot.
- Classic mouth: when `smile < -0.2` with the mouth open, it draws a flipped D (arched top, flat sagging lip, no teeth) for crying and wailing. A positive smile keeps the happy D, which suits happy tears (`crying` + `params.smile: 0.4`).
- `facialHair: {style: "mustache", color, thick (0.085), width (1.1)}`: painted after the mouth, so it shows even when the mouth is open.
- `shot.rim`: true, a number or `{char, intensity (10), color ("#9fb8ff"), side (0.6)}`. A cool backlight behind the subject, opposite the lens and range-limited so it never pools on wet ground. Use it on every night or storm shot with people.

### Storm-night look recipe (REF_022 night = deep navy, never grey)
- Sky `["#0b1124", "#18223e", "#334064"]`, fog `["#1e2742", 30, 140]`, hemi `["#4a5e96", "#1e1c24", 0.7]`, blue fill `#7088d6` at 0.6.
- Rain is thin: length 0.5, opacity about 0.075, colour `#a8badf`. Heavy white streaks read as noise.
- Grade: saturation −0.12, exposure 2.0, contrast 0.16, vignette 0.38, tint `[0.96, 0.98, 1.05]`. The navy comes from the sky, fog and lights, not the grade. Targets measured on REF_022 nights: mean luma 60–76, mean HSV saturation 110–150. The look gate blocks luma under 45 and saturation over 175.
- Every person shot gets `rim` plus `faceKey` (cool `#c8d4ff`), and a warm practical (lantern, torch, lit window) wherever the story allows.

