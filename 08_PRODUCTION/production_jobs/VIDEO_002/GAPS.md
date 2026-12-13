# VIDEO_002 "Kaveri Valley": blind test gap list

This was the first video made from a written brief with no reference frames. It tested whether the trained skill gives the same quality from a prompt alone. Date: 11 Dec 2026.

## What carried over from training
- The cast pipeline: building from the bench cast (classic builds, round 1.6, messy hair, fingers hands) gave Roblox-quality leads on the first build.
- The looks (light, curves, grade) gave a believable golden morning, storm and clear morning without any colour matching.
- Physical QA caught every clipping problem before a frame was judged. The first build had about 60 blocking issues; all six scenes now pass.
- Depth of field, handheld drift, rain, lightning and the cloud deck all worked unchanged.

## Gaps (ordered by how much they cost)
1. **Camera framing without a target frame is the biggest gap.** On the first stills pass, 9 of 14 shots had the camera inside a character, blocked by a held prop, or aimed at a bare slope. Training always solved the camera from reference pixels, so the skill has no "frame these subjects as a medium/close/over-the-shoulder" tool.
   **Next training target:** a `frame` helper that takes subjects plus a shot size and solves position, look and fov from `--probe` head and feet points.
2. **The skill is a shot matcher, not a brief-to-video workflow.** It assumes a target frame. Story beats, the shot list, blocking and timing had to be invented scene by scene.
   **Fix:** a brief mode (beats, then shot list, then set, then probe-framed cameras, then QA, then stills, then render). A first version is now in the skill's RULES §11.
3. **There was no kit for the setting.** The kit had nothing for a village, cottages, a river, a bridge, a banyan, terraced hills, Indian market props, an oil lamp, a storm lantern, torches or a shawl.
   **Built:** `world/village.js` (about 30 props) and the `village` template.
4. **Wardrobe:** there was no sari and no low bun. **Built:** sari top and bottom with a border and pallu, and a low bun with stray strands.
5. **Scale:** a 10-year-old and the adults stood the same height. **Now a default:** adults 1.2, the child 0.92.
6. **Looks are tied to their templates.** Reusing a lane look for the village brought lane and yard keys with it. One "daylight" look was flagged night, so every window glowed.
   **Rule:** drop the template keys and set `glow` explicitly.
7. **Placement is manual.** Most QA fixes were moving coordinates by hand: keeping clear of tree roots, the foot of the slope and the river strip.
   **Next:** placement helpers (snap to a slope, keep-out radii).
8. **Acting clips are thin for this story.** "Lights a lamp", "embrace while kneeling" and "dog shakes dry" were approximated from bend, reach, hug and root keys.
9. **Audio:** no free voice or music pipeline is wired. ElevenLabs is paid and needs the owner's approval.
10. **Render cost:** about 0.2 s a frame at half scale in video mode, so all 49 s render in about 5 minutes. Stills cost about 3 s each because of start-up. Full scale is about 4 times slower.
11. **Interior sets:** a camera placed outside a room's wall sees a flat wall. The room floor z-fought with the ground until it was raised (now fixed). A tree belt crossed the opening dolly; `keepClear` rectangles now keep trees off camera paths.

## Honest quality read
Wide and medium shots in daylight read at about benchmark quality. Storm close-ups read weaker: the night faces are dark (a known gap) and the hands are blocky in close-up. The story beats are all present, but the acting is simpler than in the benchmark.
