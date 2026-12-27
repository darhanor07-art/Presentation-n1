# «Ат. Қылыш. Танк.» – production plan (version 2: painted people in a 3D world)

Vertical film, 1080x1920, 30 fps, 72.4 s = frames 0…2171. Riders of the 106th Kazakh cavalry division, Kharkov, May 1942.
The viewer must feel inside the picture: first person wherever possible, a camera that never stops, dust on the lens, breath, shake.
Tone: epic, dignified, tragic. No jokes, no gore, no bodies, no swastikas, no slogans, no call to action.

**The look (locked).** Flat-painted 2D people (cards with a near-black ink line, one baked shade, a crescent of light outside the ink) in a lit,
expensive-looking 3D world. Horses are 3D but painted like the people: flat colour, one soft violet shade, ink line, light crescent. Machines and sets are
real 3D with many parts, photo plates that went through a small paint filter, and dense scatter. Same family as `rezonans/`, whose engine this film extends.

Hero: a young unnamed soldier. His only sign is a **white scarf**. His horse: dark bay, **white blaze, one white sock (hind left)**. The same pair in every scene.

## 1. Rules that decide every shot

1. **One visible light** per shot (sun, sun behind smoke, window, headlights). It glows, lights the whole figure, draws the crescent, throws the shadow. Shadows are violet, never grey or black. Darkest 5 % of a frame about 30 of 255, day median 115–140, dusk and dawn 80–105, colour strength high.
2. **People: hold – accent – drift – hold.** Still between actions (only breath, blink, cloth in the wind); wind-up 6–12 f, move 3–7 f, no overshoot. The face changes first, on one frame. Mouths stay shut under the narration (one exception: the battle cry in s07). Faces are serious and restrained.
3. **Camera always moves**, a new idea every 2–4 s, low and wide (vertical fov 60–72°), something soft at the lens, depth of field on every shot (`ap` close 12–18, medium 10–12, wide 8–10).
4. **Nothing passes through anything.** Hands lie on what they hold, feet on the ground, hooves on the ground, no camera inside a body or a wall.
5. **Nothing freezes by accident.** Except in the two "time stands still" passages the world always lives: grass, smoke, dust, breath, clouds, ears, tails.
6. **No visible cut between scenes**: every scene grows out of the last picture of the one before.
7. Every event finishes its arc: clods land, dust settles, a stopped car nods.
8. Safe area for text: x 90–990, y 230–1560 (phone interfaces cover the rest). Captions of the voice: top of the word at y 1150.

## 2. Time

`F` = global frame (may be fractional). Each scene is one module `src/seg/<id>.ts` that gives a `FrameSpec` for any F inside `[from, to)`; the ranges overlap by the seam.
**World time is not film time**: a scene moves its world by its own τ(F) in seconds (`state.t`, `smoke.t`, `flurry.t`, `burst.t`, gallop phase). A freeze is τ standing still while the camera moves on.

| id | F | place | what happens |
|---|---|---|---|
| s01 | 0–120 | steppe | First person at full gallop. Freeze at F 100 |
| s02 | 120–270 | steppe | Time stands. Out of the eyes, past the horse's eye, round to the soldier |
| s03 | 270–540 | aqmola | **АТ.** Winter 1941: mother, scarf, horse; ranks; only one in thirteen stays lit |
| s04 | 540–810 | station | **ҚЫЛЫШ.** Orchard in bloom, the last rifle goes, he gets a sabre; the weapons laid out |
| s05 | 810–1050 | steppe → aerial | **ТАНК.** Water trembles; from above two columns close the ring |
| s06 | 1050–1260 | ravine | Dawn. Infantry in the ravine, riders go ahead, his hand on the horse's neck |
| s07 | 1260–1470 | steppe | The same frozen moment from the side; time starts; the smoke takes them |
| s08 | 1470–1710 | steppe | Silence. Riderless horses; the scarf; the column of prisoners |
| s09 | 1710–1860 | steppe | Dusk. A staff car, headlights on a saddle |
| s10 | 1860–2010 | steppe | A sabre in the ground: snow, spring, snow |
| s11 | 2010–2172 | steppe | Today. A hand, a horseshoe, an overgrown track, a horse looks at us. Stop |

**On-screen texts, verbatim** (F appear–leave). `S` = big type standing in the 3D world behind the subject (`signs`), `T` = title on the picture, `N` = number.

- 9 `T` «Астыңда ат.» · 36 «Қолыңда қылыш.» · 69 «Алдыңда танк.» – stacked, all leave at 120
- 134–204 `T` «106-қазақ атты әскер дивизиясы» / small «Харьков маңы, 1942»
- 276–324 `S` «АТ» · 360–426 `N` «4322 адам» · 444–528 `N` «321» / small «тәжірибесі бар»
- 546–594 `S` «ҚЫЛЫШ» · 678–810 `T` «Алғашқы эшелон» and one after another «324 сарбаз» (684) «10 мылтық» (708) «10 миномёт» (732) «298 қылыш» (756)
- 828–876 `S` «ТАНК» · 990–1053 `T` «23 мамыр. Қоршау жабылды.»
- 1167–1257 `T` «26 мамыр. Ең алдында – атты әскер.»
- 1290 `T` «Астында ат.» 1320 «Қолында қылыш.» 1350 «Алдында танк.» (leave at 1388) · 1392–1458 «Олар бәрібір шықты.»
- 1728–1857 `T` «Генерал Клейст жазған: көз жеткенше адам мен жылқы, көлік өтер жер жоқ.»
- 1872–1938 `T` «Танкіні қылышпен шапқаны аңыз болар.» · 1944–2019 `T` «Танк қоршауын бұзуға атпен шыққаны – шындық.»

**Voice** (cut from the user's recording, never in the repository): V1 4.10–8.44 s, V2 8.80–17.68, V3 18.00–22.43, V4 27.40–32.82, V5 35.60–38.79, V6 49.40–56.98, V7 67.60–71.78.
Word timings: `assets/voice/words.json` (private, git-ignored). Captions show one word at a time.

## 3. Shot list

World frame of `steppe`: the charge runs toward **−z**. H = (0, 0, 0) is where the hero is when time stops; the tank then stands at T = (1.2, 0, −11) facing +z, its gun on the lens. The ground is flat (±0.12 m) for |x| < 8, −45 < z < 60. The sun stands low ahead and to the left, direction (−0.55, 0.32, −0.77): the tank and the smoke are backlit, the faces of the riders are lit.

### s01 · 0–120 · first person
Gallop 11 m/s (stride 5.5 m = 0.5 s = 15 frames), eye 2.15 m above the ground, 0.05 m behind the seat. The world comes at the lens: grass, clods from the horses ahead, ash, smoke. Bob locked to the stride (±6 cm, pitch ±1.6°, roll ±1.2°) plus hand-held noise; fov 72.
- In frame: the horse's neck, flying mane and ears in the lower middle; left fist with reins lower left; from 30 the right fist with the sabre rises into the right side, a glint runs along the blade. Two riders ahead (left −2.6 m, 7 m ahead; right +2.9 m, 9 m ahead), four more farther out, all seen from behind.
- 0–30 look down on the neck and up again («Астыңда ат»). 30–66 the sabre («Қолыңда қылыш»). 50–100 a dark shape grows in the smoke, the tank breaks out of it at z −20 → −11, dust rolls off it, its turret turns until the muzzle is a round black hole looking at us («Алдыңда танк», 69). 72 the horse's ears go flat. 84 an earth fountain left at (−4.4, 0, −6): 2 white frames, jolt, clods.
- 92–102 time runs out (speed 1 → 0). From 102 everything hangs: clods, dust, mane, blade. Colour loses a third of its strength. Only the heart beats (a slow pulse of the vignette).

### s02 · 120–270 · time stands
- 120–140 the lens leaves the eyes, dives forward past the ear on the horse's right side and swings round (whip, strong blur). The rider cards change their view while they are out of frame.
- 140–172 macro: the horse's eye, big, wet, dark; in it the tank and the burning horizon, tiny and complete. Clods hang between.
- 172–236 up to the soldier: fur hat, padded jacket, scarf standing in the air, sweat on the temple, a face that is afraid and does not turn away. An arc of about ±25° in front of him, 2.6 → 1.5 m, through hanging clods, grass blades, motes. Text above him.
- 236–270 straight into the white scarf until it fills the frame.

### s03 · 270–540 · АТ
Winter, blue shadow and gold windows. Snow falls, breath steams.
- 270–300 out of white cloth: a mother's hands tie the scarf round his neck. Pull back: he in a peasant's sheepskin and fur hat, she with a white head-dress; she pats his chest once and lets go. Behind them the horse in the shafts of a sledge; behind the horse the letters АТ stand in the snow, as tall as the house.
- 300–352 the lens moves on round the horse, a gate post passes close in front (wipe at 326): the same horse stands saddled, he is in uniform and swings into the saddle.
- 352–430 crane back and up: ranks and ranks of men and horses fill the square: workers, collective farmers, clerks. «4322 адам».
- 440–470 the light leaves them, blue silhouettes; one in thirteen or fourteen stays lit under a soft fall of light. «321». Slow drift upward to 520.
- 516–546 a snowflake comes close to the lens, in focus, turning; it is a petal.

### s04 · 540–810 · ҚЫЛЫШ
Spring sun, white-pink trees, a freight train, steel.
- 540–600 follow the petal down: it lands on an open crate at the door of a freight car. The man in front takes the last rifle; the crate is empty. Letters ҚЫЛЫШ stand behind among the trees.
- 600–672 the hero steps up, holds out both hands; a sabre is laid on them (close-up, petals on the blade); he looks at it, then up along the train.
- 672–800 low flight over a tarpaulin on the grass where the weapons of the echelon lie in order: 10 rifles, 10 mortars, then sabres, sabres, sabres – 298, exactly as many. Texts one after another with the lens. It sinks to the last blade.
- 798–816 the sky in the blade begins to tremble: it is water.

### s05 · 810–1050 · ТАНК
Sunset, copper and violet.
- 810–862 a bucket: the water shivers in rings, faster and stronger, petals and sky on it. The horse drinks, stops, its ears go up. Letters ТАНК stand on the horizon, half in dust.
- 862–908 it lifts its head; behind it the hero turns; rack focus to the horizon: a row of tanks under a dust cloud.
- 908–1050 the lens shoots up into the sky, turns down (thin cloud passes): the land from above, river, woods, fields, villages, long shadows. Two dust columns crawl from the upper left and the lower right and close round the dots in the middle; a thin red-gold line runs with them and shuts at 990. The light goes.
- 1036–1064 cloud covers the lens.

### s06 · 1050–1260 · dawn
Blue-violet, a pink edge, mist in the ravine.
- 1050–1108 through the mist low along the slope: infantrymen lying close together, grey faces, a bandage, eyes that follow something above: horses' legs pass in front of the lens.
- 1108–1176 quiet: he stands at his horse's neck, forehead against it, his hand strokes it twice; an ear turns; two breaths mix. The longest hold of the film.
- 1176–1260 riders come out over the edge in front, in pairs, a rope from saddle to saddle; seen from behind and below against the rising sun; the sabres come out along the line one after another, glint, glint, glint.
- 1244–1266 dust of the start covers the lens.

### s07 · 1260–1470 · the same moment
Exactly the frozen instant of F 102 (same poses, clods, tank).
- 1260–1392 one slow slide through hanging dust, from the side: hooves in the air and the horse's wild eye («Астында ат») → up the arm to the sabre («Қолында қылыш») → along the blade to the tank, muzzle black («Алдында танк»).
- 1392–1424 out to the wide: riders left, tank right, the whole line in the air.
- 1424 on the last word time starts with a blow: gallop, cry, blades down; the lens runs beside them, they race past and sink one by one into the smoke; a dull flash inside, once, twice. 1460 the sound breaks off, grey fills the frame.

### s08 · 1470–1710 · silence
Ash light, a pale disc of sun, slow motion (world at 0.45).
- 1470–1540 grey; hoof sound of one horse; a dark shape becomes a horse, no rider, stirrups swing.
- 1540–1620 a second, a third; then the one with the white blaze; the scarf hangs on the saddle and moves in the wind. The lens stays with it, goes past the saddle.
- 1620–1710 behind the saddle, far on the horizon under the pale sun: a column of men on foot, bare heads, from edge to edge, not ending. The lens rises a little and keeps going; the light falls.

### s09 · 1710–1860 · dusk
- 1710–1764 ground level: a saddle on its side, big at the lens; grass. Two headlights come over the rise, sweep, stop; the car nods once; the shadow of the saddle runs over the lens.
- 1764–1856 the long quiet field in the beams: caps, a stirrup, sabres standing in the grass; no bodies. A man in a peaked cap has risen in the car, black against the last light, and does not move. Slow push past the saddle. Kleist's words.
- 1850–1866 the headlights go out.

### s10 · 1860–2010 · legend and truth
A sabre stuck in the earth, centre, the lens creeps round it. Time races: dawn, clouds, snow covers it, melts, green comes, dries, snow again. Rust climbs the blade, it leans, sinks. First sentence over the first winter, second over the spring that follows.
- 1992–2016 grass closes over what is left; the lens goes through it.

### s11 · 2010–2172 · today
The first clear blue sky of the film.
- 2010–2076 a hand in a work glove parts the grass, lifts a rusty horseshoe out of the soil, then the sabre.
- 2076–2172 the lens rises: two soft parallel dents, overgrown with flowers, run to the horizon. Far away a horse grazes, raises its head, white blaze, looks at us. The last frame is that look. Stop, no fade.

## 4. Set sheets

Everything has: ground as a carved height field, something at the lens, 3–6 story props, hazy far layers, a finished sky, moving air. Photo plates (CC0) pass through `tools/bake/paint.py`.

| set | must have | light |
|---|---|---|
| `steppe` | infinite-feeling grass (tufts in chunks, feather grass, a few low bushes and wormwood), trampled strips, shell holes with thrown earth, far wood edges and a low ridge, smoke columns far away; numbers in `state` change it: `sky`/`sky2`/`skyK` (plates), `snow`, `green`, `tall`, `flowers`, `tracks` (fresh ruts), `over` (overgrown ruts) | battle: low sun ahead-left; ash: pale disc; sunset; dusk; seasons; today: clear noon-side sun |
| `aqmola` | log and mud-brick houses with snow caps and lit windows, chimneys with smoke, well, sledge with shafts and collar, gate posts, fences, stacked wood, telegraph poles, square with trodden snow for the ranks | winter afternoon, low gold sun behind thin cloud, blue fill, lantern |
| `station` | siding with rails and sleepers, 3 freight cars (one door open), water crane, crates, bales, orchard of 12+ trees in bloom, petals on the ground, plank ramp, the tarpaulin with exactly 10 rifles, 10 mortars, 298 sabres | spring sun from the side, dapples |
| `ravine` | steep grassy slopes with roots and washed-out earth, a trickle, coats, packs, a cart wheel, edge against the sky | pre-dawn, sun just under then on the edge |
| `aerial` | patchwork fields, river bends, woods, roads, hamlets, craters, smoke columns, tank columns with dust, cloud shadows | last sun, long shadows, then blue |

## 5. Effect sheet

| event | cause | picture | what stays |
|---|---|---|---|
| hoof landing | gallop phase | 3–6 clods, a flat dust puff thrown backward | dust line behind the riders |
| earth fountain | shell | 2 white frames, orange core 3 f, cone of clods and dust up to 5 m, lens jolt 10 Hz 0.5 s | hole, falling grit, drifting dust |
| tank out of smoke | 5 m/s | smoke curls back round the hull, dust from the tracks, nod when it brakes | ruts |
| muzzle flash in smoke | s07 | the smoke lights up from inside, 3 f, no debris | glow dies in 20 f |
| headlights | s09 | two cones in dust, warm pool on the ground, moving shadow | – |
| light on one in thirteen | s03 | soft shafts through falling snow | – |

## 6. The camera as an instrument (`Look`)

Motion blur of lens **and** of moving bodies, depth of field with rack focus, bloom that keeps its colour, sun shafts through smoke, a soft horizontal flare when the sun or a blade hits the lens, dust and a few drops on the glass lit by the light, chromatic edge, vignette that pulses with the heart, grain, jolts, a blink of the eyes in first person, one grade per chapter. Strength is acting, not decoration: strongest in s01, s02, s07; almost bare in s08 and s11.

| grade | character |
|---|---|
| battle | ochre and gold light, blue-violet shade, high contrast |
| freeze | battle with a third less colour, cooler shade |
| winter | blue shade, honey windows |
| spring | fresh green, white-pink, soft |
| sunset | copper, violet |
| dawn | blue-violet with a pink edge |
| ash | almost no colour, warm grey light, violet shade |
| dusk | deep blue, amber beams |
| seasons | follows the seasons |
| today | clean, clear, full colour |

## 7. Code and ownership

```
src/types.ts            the contract (orchestrator)
src/film/looks.ts       palettes, suns, grades (orchestrator)      src/timeline.json   scenes, texts
src/engine/*            stage, cards, beasts, smoke, flurries, bursts, beams, signs, lens      src/film/kit.ts   easing, camera, gallop, POV rig, shake
src/items/*             tank, car, sabre, rifle, mortar, saddle, bucket, rope, horseshoe ...
src/people/*            painters        src/sets/*   worlds        src/seg/s01…s11.ts   choreography        src/overlay/*   titles, captions
tools/*.mjs             still, preview, render, check       tools/bake/*.py   models and plates -> assets/       tools/audio/*.py   sound
```

`assets/` (git-ignored) holds baked data made from freely licensed models and plates, and the private voice; `CREDITS.md` names every source.
Agents never commit; the orchestrator does after looking at the result.

**Beasts.** The baked file gives per phase: positions, normals, and anchor frames `seat`, `poll`, `eyeL`, `eyeR`, `bit`, `hand`, `hoof0..3`. Contract with the painter of riders: the seat point is the rider's hip point (card unit (0, 92)); rider scale 1.1; sole of the boot 0.53 m below the seat and 0.12 m in front of it; rein hand 0.30 m above and 0.28 m in front of the seat.

**Weight.** A frame at 1080x1920 (scale 0.85, 4 samples) stays under 5 s in one process. No alpha-tested leaves near the lens, one shadow lamp, smoke at half size.

## 8. Checks before the render

- a still of every shot (start, middle, end) looked at, a low-resolution preview of the whole film, the seams frame by frame;
- `tools/check.mjs` over every frame: feet and hooves on the ground, lens never inside a solid or a body, standing people clear of horses and walls;
- the number of weapons on the tarpaulin; the share of lit men; spelling of every Kazakh text;
- sound −14 LUFS, true peak < −1 dBTP, music and effects 15–19 LU under the voice.

## 9. Facts, legend, invention

From the text the film is based on: the division; 4322 men, 321 with experience; first echelon 324 men / 10 rifles / 10 mortars / 298 sabres; winter clothes in a hot spring; the ring closed on 23 May; on 26 May the riders went ahead of the infantry, some in pairs with a rope. Legend, and named so on screen: cutting at tanks with sabres. Kleist's words are known to us second-hand and are paraphrased.
Invented: the hero, his mother, the scarf, the horse, the exact places, the saddle in the headlights.
