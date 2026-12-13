# Physical QA: BENCH_022_V

frames 123 (every 4), tolerance 0.03 m, feet 0.03 m, hold 0.05 m; 70 world meshes (1 ground)

**0 blocking** of 2 issue groups

| block | kind | a | part | b | t | depth m | at | note |
|---|---|---|---|---|---|---|---|---|
| allowed | prop | slab | RoundedBox | slab | static | 0.08 | -0.44, 0.41, 0.45 | allowed: the island's worktop and panels are butt-jointed slabs |
| hidden (off frame / behind a wall) | penetration | KIDDAY | wristR | slab | 0.333-0.333 | 0.034 | -0.46, 0.6, 0.25 |  |
