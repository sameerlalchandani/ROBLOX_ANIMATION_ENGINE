# Why VIDEO_002 looks far worse than REF_022, and how to fix it

The comparison sheet (QUALITY_GAP_compare.jpg) puts reference frames on top and ours below, with the trained bench cast sheet underneath. Even the benchmark cast fails up close. The training scored whole-frame colour and layout, and it never judged a character at close-up size, so this problem was never caught.

## What the eye sees (worst first)

1. **Characters are a mannequin, not a toy.**
   - **Limbs:** each limb is two pill-shaped segments with a visible joint. Reference limbs read as one smooth plastic block.
   - **Hands:** two stacked cubes. Reference hands are the sculpted Roblox C-claw: one rounded piece with a thumb and a grip slot.
   - **Head and neck:** our head sits on a visible neck. Reference heads are a bevelled cylinder-block that sits straight on the torso.
   - **Face:** small dot eyes and hairline brows. Reference eyes are about 1.5 times bigger with a large catch-light, brows are thick shaped strokes, mouths change with every word, and there are freckles and cheek tint.
   - **Hair:** our hair is thin spiky blades. Reference hair is chunky sculpted clumps with a soft sheen.
   - **Clothes:** ours are flat colour. Reference clothes have woven or knit texture, collars, seams and prints.
2. **Sets are sparse and primitive.**
   - The terraced hills are stacked disks.
   - Big areas are plain grass.
   - Reference frames carry detail at three scales in every quadrant: big shapes, mid props and small clutter (lights, garlands, fences, puddle reflections). They also have haze in the distance.
3. **Shot grammar is wrong.**
   - The reference cuts about every 1.4 s (65 shots in 87 s), and most shots are mediums and close-ups where a face fills half the frame. Every shot has shallow focus and a single subject at eye level.
   - Ours cuts every 3.3 s, mostly on wides with small subjects, and some cameras are blocked.
4. **Acting is generic.**
   - Reference: hands do specific things (push up glasses, grip a knob, hug a pillow). Faces change on every line. There are blinks, eye darts and head tilts, and every move has anticipation and a settle.
   - Ours: library clips, sliding, mannequin arms, about two expressions per scene.
5. **No sound or story layer.** The reference is narrated, with word-synced captions and music. Ours is silent, so it plays like a tech demo.
6. **Render look.** Ours renders flat and muddy at night. The engine already has AO, bloom and a path tracer, but VIDEO_002 used the fast raster path with low DOF.

## The fix, in order

1. **New toy character (biggest win).**
   - Build the body from smooth signed-distance shapes, turned into one clean mesh per part and cached. This stays code-first.
     - One-piece limbs that bend without a visible seam.
     - Sculpted C-claw hands with a thumb.
     - A bevelled head on the torso, with no neck.
     - Clumped hair with sheen.
   - A new face kit: big eyes with catch-lights, thick brows, about 12 mouth shapes for lip sync, blink, freckles and cheeks.
   - Fabric textures for clothes.
   - **Gate:** close-up and hand cast sheets placed beside reference shots 32, 36, 41 and 57, judged by you. Nothing moves on until you pass it.
2. **Render look.**
   - Shallow DOF by default on mediums and close-ups.
   - A warm rim light and a key light on every face.
   - Path-traced finals, if the test frame holds up at an acceptable render time.
3. **Sets.**
   - Real terrain: noise hills with contour terraces, scattered trees and haze in the distance.
   - A dressing-density rule with a checker for empty frame areas.
4. **Shot grammar.**
   - The auto-framing solver (started) turns sizes like close, medium and over-the-shoulder into cameras that are never blocked.
   - A shot-list template of about 1.5 s average with close-ups and mediums as the default.
   - Cuts on words.
5. **Acting.**
   - A pose library traced from reference frames.
   - Anticipation and settle on every action.
   - Hand contacts solved with the reach tool.
   - A face and eye track per line.
   - Spring motion on hair and cloth.
6. **Story layer.**
   - Narration, word captions and music.
   - The voice is free and local, or ElevenLabs if you approve it.

Each step ends with a side-by-side against the reference and becomes a default plus a skill rule.
