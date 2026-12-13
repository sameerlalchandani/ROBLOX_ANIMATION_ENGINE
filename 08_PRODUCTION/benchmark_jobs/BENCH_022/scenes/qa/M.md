# Physical QA: BENCH_022_M

frames 87 (every 4), tolerance 0.03 m, feet 0.03 m, hold 0.05 m; 58 world meshes (1 ground)

**0 blocking** of 7 issue groups

| block | kind | a | part | b | t | depth m | at | note |
|---|---|---|---|---|---|---|---|---|
| allowed | feet | DAD | sole | nothing below | 0-1.4 | Infinity | 0.17, -1.39, -2.01 | allowed: Dad pops up from below the sill on a slide path; his feet are never visible behind the wall |
| allowed | feet | DAD | sole | backyard:Plane | 0.267-1.267 | 0.274 (min 0.163) | 0.17, 0.27, -2.01 | allowed: Dad pops up from below the sill on a slide path; his feet are never visible behind the wall |
| hidden (off frame / behind a wall) | penetration | DAD | fingersR | bigWindow | 1.067-1.133 | 0.119 (min 0.059) | -1.08, 1.65, -1.77 |  |
| allowed | prop | partyHat | Cone | DAD.head | 0-1.4 | 0.106 (min 0.04) | 0.08, 0.59, -1.9 | allowed: the open party-hat cone sits down over the head top and hair |
| hidden (off frame / behind a wall) | penetration | DAD | wristR | bigWindow | 1.067-1.067 | 0.073 | -1.07, 1.64, -1.77 |  |
| allowed | prop | partyHorn | Cylinder | DAD.head | 0.533-1.067 | 0.049 (min 0.045) | 0.05, 1.76, -1.77 | allowed: the horn's mouthpiece is in his mouth |
| warn | prop | partyHorn | Cylinder | bigWindow | 0.667-1.067 | 0.031 | 0.25, 1.48, -0.12 |  |
