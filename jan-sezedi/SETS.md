# SETS: «Жан сезеді» (set sheets, effect sheet, references, set check)

Filled from `realistic-environments-template.md`. One sheet per set. Builder: `src/street.tsx` (+ `streetblocks.ts`, `streetfar.tsx`,
`streettrees.ts`, `streetstate.ts`), `src/vehicles.tsx`, `src/corridor.tsx`, surfaces in `src/citytex.ts`, router and lights in `src/world.tsx`.
Preview any view with `node tools/settest.mjs <view>` (stills in `out/stills/set_<view>.jpg`); the contract numbers are `src/layout.ts` and `src/timeline.json`.

---

## Set A1. Street, night (and the strobe / predawn variants)

**Set:** the street (palettes `night`, `strobe`, `predawn`)  **Shots:** S1-S13 (night, strobe from S8), S22 (strobe), S23 (predawn)
**Place, time, season, weather:** an Almaty-style microdistrict street (Абай көшесі), a late-autumn night about 02:40 after rain, +6 °C, the air damp, no wind to speak of.

| | This set |
|---|---|
| **What happened here just before?** | A man has fallen from the 9th floor of the left-hand block. The 9th-floor window above the bench (module z -11.9) stands open with a curtain blown out of it, the one thing on the facade that moves. He lies on the left pavement; the street is still. |
| **Who lives here, and how are they coping?** | The residents of two panel blocks: about 40 % of the windows are lit (warm curtains, bare bulbs, kitchen tubes, TV blue); a few stay lit all night. The pharmacy is open 24 h. Nobody is out but the passers-by who saw it. |
| **What do the season and weather do to every surface?** | Wet asphalt that mirrors the lamps, puddles on the road and the pavement, rain streaks and damp stains on every panel and under every sill, yellow elm and poplar leaves plastered flat on the asphalt and the slabs, the last leaves still on the trees, steam from a manhole, ground fog in the far street. |
| **One joke the set tells on its own** | The bus-stop poster, lit brighter than anything near it, shouts «КЕТІҢІЗ! ЖАЗҒЫ ТУРЛАР -30 %» ("Go away! Summer tours") down the same pavement where the man lies; and the notice taped on the porch door: «Есікті жабыңыз!» ("Keep the door closed!"). |

| Layer | This set |
|---|---|
| **1. Story props** | The open 9th-floor window with the curtain; the bench along the facade; the glazed balconies with a few ornament panels; the porch with its code lock; the pharmacy's green cross; the bus shelter with its poster; the parked Lada at the right kerb; (from S8) the police car and the ambulance with their light bars. |
| **2. Traces** | Rain streaks under every window and balcony, leaves and litter (seed husks, cigarette ends, paper, a cap) dense under the trees and at the kerb foot, tyre-polished bands and tar seams on the asphalt, chewing gum and leaf stains on the slabs, worn lane paint. |
| **3. Weather on every surface** | Dark wet joints in the pavement, puddles that mirror, a dark gutter strip along each kerb, mist cones round every lamp, droplets of reflection on the car paint, the trees' last leaves, damp bumps in the panel bump maps. |
| **4. Lights that belong to the story** | Sodium lamps (#FFB060) with a glow, a halo and a cone each; the porch lamp over the code lock; lit windows and balconies; shop windows and signs (pharmacy green cross, АЗЫҚ-ТҮЛІК red, ДӘМХАНА amber); the bus-stop poster; the kiosk; the police bar (red / blue alternating) and the ambulance's blue bar. |
| **5. One sign or written joke** | «КЕТІҢІЗ!» poster; «Есікті жабыңыз!» notice; «ДӘРІХАНА · 24 САҒАТ» sign. |

| | This set |
|---|---|
| **At the lens**, in every shot | Leaves and litter on the ground, the near lamp pole, a puddle mirror, kerb edge, the bench, the near end of the bus shelter. |
| **Middle:** where the characters stand | The left pavement (x -9.4 .. -4.0) in front of block A: W by the lamp (-5.2, -9.4), the woman at the facade (-7.9, -8.3), the caller (-8.4, -15.4), the old man (-6.2, -16.2), the police at the kerb (-4.9, -14.6) and (-4.4, -12.9), the body at (-7.3, -11.9 .. -13.7). The pavement is clear of scatter around them. |
| **Far layers**, in every direction the camera looks | Down the street: panel blocks both sides to z -232 and a second row in the gaps, lamps every 20 m, trees, trolleybus wires, ground fog, a hill with the Almaty TV tower (red aviation lights blinking, a warm pod), three ridges of mountains, city lights across the horizon. Behind the camera: the street continues with blocks, trees, lamps and wires to z +200 and a long block closes it. Up: deep-blue sky, a warm city glow low, a few stars, thin clouds. |
| **Near-ground details** | Manhole covers (КҚ), storm drains, kerb stones, zebra crossing at z 4..7, stop lines, dashed centre line, bins, a hydrant, a utility cabinet, tree-pit grates, a crossing sign, the street-name plate. |
| **Sky, clouds and palette per shot** | night: deep blue-violet zenith, violet horizon with an amber city glow, thin lit clouds; strobe (S8-S13, S22): same, plus red / blue from the bar; predawn (S23): the first blue light in the east, lamps still on. |
| **Trees and plants** | Poplars and elms in late autumn: real branch skeletons (`nature.ts buildTree`, 3 levels), a thinned scatter of yellow leaf cards, pits and leaf litter under them. No grass: it is a city. |
| **What moves in the air** | The curtain in the 9th-floor window; manhole steam; the tower's aviation lights; (light) twinkle of the stars. Lamps stutter out in S14. |
| **Sight lines to clear** | The pavement strip at x -9.3 .. -4.3 for the middle frame; the camera [-2.0, 1.3, -3.0] must stay out of the ambulance footprint (see the report note); lamp poles stand at x -4.6 on the line of the left pavement. `streetColliders(t)` lists the boxes. |
| **Real references** | Listed below (section "References"). |
| **Ground and earthworks** | Urban ground: a flat road with a bump-mapped asphalt (aggregate, tar seams, patches), kerb 0.15 m, pavement slabs; the far ground is a displaced height field rising to the hill (52 m) and the ridges. There is no dug earth in this set. |
| **Scatter** | About 4 400 leaves (4 textured variants, 3 sizes, wet-dark tints), 420 paper scraps, 220 cigarette ends, 90 bottle caps, 900 seed husks. Dense under the trees and along the kerbs, thin in the middle of the road, cleared round the body and the cast. |
| **Set metaphor** | Light is life: the sodium lamps are the souls of the street; in the soul world they go out one by one, and the last one stays on. |

---

## Set A2. Street, soul world (palette `soul`)

**Set:** the same street, the lamps dying  **Shots:** S14-S18, S21  **Place, time:** the same street, the same minute, seen through the "soul" filter. Cold cyan-violet, ground fog thick, no wind.

| | This set |
|---|---|
| **What happened here just before?** | Nothing has happened to the street: the lamps die at events.lampsOut (L1 34.60, R0 35.15, R1 35.65, L2 36.05, every other lamp just after), windows go dark with the first, the shop signs flicker out with the second and third, and the one far lamp (L3, z -52) stays on. Then Әзірейіл appears under it. |
| **Who lives here, and how are they coping?** | Everyone is frozen. A few windows stay lit all through it (a TV, a kitchen): a living flat among the dead ones. |
| **What do the season and weather do to every surface?** | The same wet street, now lit only by cold sky and the souls: the asphalt a dark blue mirror, the facades a cold blue-black, the fog banks at ground level 2.4x thicker, lit blue. |
| **One joke the set tells on its own** | The poster «КЕТІҢІЗ!» is the only thing still glowing next to the last lamp until its own light dies at 35.25 s. |

Dressing: the same props and traces as A1; **lights that belong to the story** are only the far lamp (pulsing very slightly colder, `lastLampCold`), the few windows that never die, and what the scene adds (the soul orbs). The camera sees: dark facades with a cold rim from the sky, a long fog corridor with one lamp at its end. Everything else (layers, scatter, far layers, references) as A1; the sky is a darker cyan-violet with fewer stars and more cloud (`SKY.soul`), the city lights are dimmed to 25 %, the mountains are blue-black.

---

## Set A3. Street, dawn (palette `dawn`)

**Set:** the street at first light  **Shots:** S20 (the 10th time: the medic at the ambulance doors)  **Place, time, weather:** the same street, a different morning in the story: about 06:30, a pink-orange horizon, a cold clear air.

| | This set |
|---|---|
| **What happened here just before?** | A night shift ends. The ambulance stands at the kerb with its rear doors wide open (the stretcher bay lit, the bag, the oxygen bottle, the IV bag on its rail) and its lights off. The police car is not here. |
| **Who lives here, and how are they coping?** | The street is waking: a handful of windows lit softly (22 % of them), the lamps still on but pale (55 %). |
| **What do the season and weather do to every surface?** | A pink film on every wet surface and the asphalt reflecting the pink sky; the lamps' pools are weaker than the sky. |
| **One joke the set tells on its own** | The sodium lamps are still burning in a sky that has already won. |

Dressing: the ambulance (`vehiclePose('ambulance', t, 'dawn')` gives `doorOpen = 1`, the bay lit), the same props and traces as A1, birds and far traffic are sound only. Sky `SKY.dawn` (a violet-blue zenith, magenta mid, orange horizon, no stars), the fog is pink at x 1.2, the mountains violet. Lights: the pale lamps, a few windows, nothing else.

---

## Set B. Hospital corridor (palette `corridor`)

**Set:** the hospital corridor  **Shots:** S19 (the 1st time: the rookie)  **Place, time, season, weather:** a city hospital's reception and intensive-care corridor, 02:40, any season. Built at `CORRIDOR.origin` [400, 0, 0], 2.6 m wide, 3.0 m high, 30 m long.

| | This set |
|---|---|
| **What happened here just before?** | A night-time admission: a gurney has been parked against the wall, a mop bucket left, the guide line on the floor leads to the intensive-care doors. |
| **Who lives here, and how are they coping?** | The night staff: a duty doctor's door, a rota on the board, a half-empty row of chairs for the relatives. |
| **What do the season and weather do to every surface?** | Nothing outside gets in: wet-mopped linoleum that mirrors the tubes, scuffs where the trolleys turn, damp-stained ceiling tiles. |
| **One joke the set tells on its own** | The wall clock stops at 02:40 under a notice board of rules («Тыныштық сақтаңыз», keep quiet) beside the fire extinguisher plate «ӨРТ СӨНДІРГІШ». |

| Layer | This set |
|---|---|
| **1. Story props** | The gurney with a rumpled sheet and a pillow, the row of blue chairs (2 groups), the wall clock at 02:40, the fire extinguisher with its plate, the noticeboard (a rota, a ward timetable, a warning, a duty list), the drip stand, the mop bucket. |
| **2. Traces** | Scuffed paint at trolley height, trolley marks on the lino, grime at the tile joints, a dropped paper, the faded rail where hands slide. |
| **3. Weather on every surface** | Wet-mopped sheen on the floor; a cold bloom of tube light on every tile; dust on the cable tray. |
| **4. Lights that belong to the story** | Eight twin-tube fittings 4 m apart (#DFF4FF), one flickering (burst pattern, `tubeLevel`); the lit sign «РЕАНИМАЦИЯ» on the end wall and two red hanging signs «РЕАНИМАЦИЯ →» (readable from both sides); a green exit sign «ШЫҒУ»; `corridorLights()` gives the practical positions. |
| **5. One sign or written joke** | «ҚАБЫЛДАУ БӨЛІМІ», «ПАЛАТА № 4», «ПРОЦЕДУРАЛЫҚ», «ДӘРІГЕР», «РЕАНИМАЦИЯ»; the clock at 02:40. |
| **At the lens** | The floor and its mirror, a near tube, the door frames and a rail running past, the chairs. |
| **Middle** | The walkable strip down the centre of the floor (x 399.2 .. 400.8); the rookie stands on the centre line, clear of the chairs (z -2.6 .. -5.4, -8.4 .. -9.9) and the gurney (z -14.8 .. -16.8). |
| **Far layers** | The corridor runs 30 m to the double doors with their lit sign; behind the camera it runs on 6 m to a tiled end wall. |
| **Sky, clouds, palette** | None: a green-white fluorescent rig (`RIG.corridor`). |
| **Trees and plants** | None. |
| **What moves in the air** | The flickering tube (light), nothing else. |
| **Real references** | See below (hospital corridors: general knowledge, no page opened). |
| **Ground** | Flat linoleum with a bump map (welded seams, scuffs). |
| **Scatter** | A few pieces (paper, a bucket); the set is clean. |

---

## Effect sheet (physical events)

| Event | Word it lands on | Cause | Travel | Impact layers | Where each piece lands and stays | What holds it in | Slowed? | Sound layers |
|---|---|---|---|---|---|---|---|---|
| The lamps die (S14) | «…тағы біреу болған» | The street goes dark | none (stutter 0.35 s each, 7 slots of 50 ms) | lens, glow, halo, cone, pool and the point light all follow `lampLevel(id, t)`; windows and signs follow `deathLevel` | out until S22 (t >= 56), the last lamp stays | `streetstate.ts` | no | buzz-outs, drone |
| Police car and ambulance arrive (S8) | (none) | Siren from 15.0 | `vehiclePose`: v = v0 (1 - u) ease to rest at events.carsStop (17.60) and +0.3 s; the ambulance veers in from the next lane | the body nods on braking (pitch 0.035 rad) and settles in a damped spring; brake lights on, the headlights off after 1.2 s; the wheels turn by distance | the police car at POLICE_CAR, the ambulance at AMBULANCE, bars on for the rest of the film | `vehicles.tsx` | no | tyres on wet road, siren, doors |
| Ambulance rear doors | S20 (and S22 from 55.8) | The medic opens them | hinge rotation to 112 degrees | the cap is replaced by the lit bay | stays open | `pose.doorOpen` | no | doors |
| The curtain in the 9th-floor window | (none) | Wind | a function of t | a 2-sine sway of the cloth mesh | stays | the sash | no | wind |
| Manhole steam | (none) | Warm air | six puffs, a 3.6 s cycle | soft sprites that fade | rise and vanish | - | no | - |

## Realism effects picked (part 2)

1 motion blur: not built (the kit has none yet; wheels turn by distance but are not blurred). 2 particles: the scatter is static, nothing falls (no rain). 4 weight in vehicles: yes (the nod on braking, damped). 5 dark creases: no AO pass; contact strips and dark gutters stand in. 7 glow: yes, LightPost. 8 fog: ground-fog sprites, thicker in the soul palette, faded near the lens so a face is never fogged. 6 translucent: the bus shelter glass and the shop windows (alpha glass skins). 10, 11, 12: no. 15: no clouds' shadows (night). 16: none.

## References (logged; honest status)

The reference pages named in `STORY.md` could not be opened in this build session (the session's network policy blocks them), so the set was built to the
details noted in `STORY.md` and from general knowledge; every URL stays logged for the review rounds.

| Object / set | URL (from STORY.md) | Details matched |
|---|---|---|
| 9-storey panel block | https://wheki-dev.globalquakemodel.org/reports/report_32 | ceramsite-concrete large panels, 5 or 9 storeys, storey height 2.8 m, panel joints visible (recessed dark with a lighter lip), pores in the surface; module of 3.2 m, a stairwell strip with small landing windows and a porch every 16 m |
| Glazed balconies | https://www.walkingalmaty.com/balcony-panels | orderly rows, nearly all glazed in, alternating balcony and window bays; mixed old brown wood and white PVC frames, a few left open; clutter and curtains behind the glass |
| Blank end walls | https://www.walkingalmaty.com/brandmauers | blank panel end walls with joints and stains (the far blocks' ends and the second-row blocks) |
| Ram's-horn ornament | https://new-east-archive.org/articles/show/4384/concrete-tapestries-tradition-yurt-Kazakhstan-Soviet-architecture | mould-made parapet panels with Kazakh ornament in relief (қошқар мүйіз: pairs of curled horns with a lozenge between, in three motifs with a zigzag border); on about 1 balcony in 8, painted in a few pastel tints |
| KZ police car | https://kolesa.kz/content/articles-archive/avtopark-policii-v-kazahstane-vchera-i-segodnya/ , https://adilet.zan.kz/eng/docs/V1900018485 | a modern white sedan (Hyundai Sonata / Kia K5 sized: 4.9 x 1.86 x 1.45 m), a dark-blue stripe along the doors and wings with a light-blue line, «ПОЛИЦИЯ» / POLICE / 102 lettering, the roof bar red and blue, KZ plates (white with a blue KZ strip). Not verified: the exact current livery |
| KZ ambulance | https://idfrk.kz/en/pr/news/116-domestic-ambulances-were-transferred-to-doctors-of-east-kazakhstan , https://informburo.kz/stati/skoraya-pomoshch-almaty-kak-obespechit-vracham-bezopasnost-i-na-chto-zhaluyutsya-brigady-103.html | a Gazelle NEXT-type high-roof van (5.6 x 2.1 x 2.6 m), white with a red band and a blue line, «ЖЕДЕЛ ЖӘРДЕМ», «103», a star of life, a blue bar on the cab roof, rear doors with windows, a lit stretcher bay. Not verified: the exact current livery |
| Lada | (general knowledge: VAZ-2107) | a boxy sedan 4.15 x 1.62 x 1.44 m, chrome bumpers, rectangular lamps, 13 inch wheels |
| Sodium street lamp, trolleybus wires | (general knowledge) | an 8 m steel pole with a curved arm and a cobra-head housing; 4 contact wires 0.6 m apart at 7.4 m, span wires from facade rosettes with hangers |
| Hospital corridor | (general knowledge) | white 15 cm tile above, grey-green oil paint below a 1.5 m dado with a wooden rail, welded linoleum, perforated ceiling tiles, twin-tube fittings, wired-glass doors, a gurney, chairs, the fire extinguisher plate |

## Set check (part 5), status

| Check | A1 night | A2 soul | A3 dawn | B corridor |
|---|---|---|---|---|
| Filled set sheet | yes | yes | yes | yes |
| Wide shot tells the story without narration | yes (the open window, the bench, the pavement, the poster; with cars from S8) | yes (dead street, one lamp) | yes (the ambulance, doors open) | yes (gurney, lit end sign) |
| Pattern and relief on every surface | yes (bump on all) | yes | yes | yes |
| Something at the lens, hazy far layers, a finished sky | yes | yes | yes | n/a (no sky) |
| Something moves in the air, everyone busy | the curtain, steam, tower lights | fog | - | the flickering tube. The cast is the characters coder's |
| Nothing out-shines or crosses a face; caption band clear | the lamp glows are kept off the middle; the poster sits at the shelter, not at 58-66 % of any planned frame (to be checked by the choreography) | yes | yes | yes |
| Real references logged | yes (status above) | yes | yes | yes |
| Ground is a height field | far ground yes, the street itself flat by nature | same | same | flat |
| Scatter at density | yes (about 6 000 pieces) | yes | yes | few |
| Photo plates | no: procedural textures with bump on every surface (no plate source in this session) | | | |
| Effect lights warm the characters without burning them | the three nearest practicals (lamps 55 cd), checked on stand-in cards | | | |
