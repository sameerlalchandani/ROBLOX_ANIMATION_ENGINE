# Physical QA: BENCH_022_S

frames 206 (every 4), tolerance 0.03 m, feet 0.03 m, hold 0.05 m; 66 world meshes (1 ground)

**0 blocking** of 7 issue groups

| block | kind | a | part | b | t | depth m | at | note |
|---|---|---|---|---|---|---|---|---|
| allowed | feet | SILDAD | sole | nothing below | 0-1.067 | Infinity | 0.31, -1.58, -1.21 | allowed: the dancers rise from below the sill and stand on an unseen riser; feet always behind the wall |
| allowed | feet | SILMOM | sole | nothing below | 0-1.533 | Infinity | -0.27, -1.58, -1.56 | allowed: the dancers rise from below the sill and stand on an unseen riser; feet always behind the wall |
| allowed | feet | SILDAD | sole | backyard:Plane | 1.133-3.4 | 0.367 (min 0.317) | 0.31, 0.37, -1.21 | allowed: the dancers rise from below the sill and stand on an unseen riser; feet always behind the wall |
| allowed | feet | SILMOM | sole | backyard:Plane | 1.6-3.4 | 0.316 (min -0.15) | -0.33, 0.32, -1.56 | allowed: the dancers rise from below the sill and stand on an unseen riser; feet always behind the wall |
| hidden (off frame / behind a wall) | penetration | SILDAD | head | SILMOM.head | 3.333-3.4 | 0.109 (min 0.075) | -0.05, 1.78, -1.36 |  |
| allowed | prop | boxHedge | RoundedBox | boxHedge | static | 0.035 | 1.22, 0.45, 1 | allowed: neighbouring hedge blocks grow into each other (one hedge line) |
| hidden (off frame / behind a wall) | feet | ZOE | sole | backyard:Plane | 0-3.4 | -0.091 | -0.44, -0.09, 2.36 | sunk into the floor |
