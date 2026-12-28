# PLAN – «Камп тәртібі», the technical contract

The idea and the copy are in [`BRIEF.md`](BRIEF.md), the timing of every slide in [`BEATS.md`](BEATS.md). This file says how the picture is built.
Where it differs from section 8, section 8 counts; where it differs from the code, the code counts.

## 1. The picture model (kit/)

Everything lies on one table seen straight from above. World = table pixels at zoom 1, x right, y down.

`kit/stage.py`: a `Frame` holds two skia raster surfaces 1920×1080, premultiplied RGBA, both with the camera matrix applied, so all drawing is in WORLD coordinates:
- `alb` – the colours of things as they look in full light. Cleared to TABLE `(246,248,251)`.
- `shd` – light taken away: R = the sun's cast shadow, G = contact shadow, B = the warm spot of light behind the amber bead. Cleared to 0. Paint with `kPlus`.

An object is drawn in three steps: (1) its shadow into `shd`; (2) its own shape rubbed out of `shd` with `kDstOut` (it hides the shadows under it); (3) its colours into `alb`. Things drawn later throw their shadow on things drawn earlier.

Light (`kit/light.py`): `lit(live, cam) -> uint8 1080×1920`: 255 = full window light, 0 = shade.
- Panes: tile 2100×1300 world px that repeats for ever; the panes of the first test (3 × 2 panes, 690 px pitch, sheared 0.34, bars ~44 px, blur 17). Precompute the tile once at half size, sample it with `cv2.warpAffine(..., borderMode=BORDER_WRAP)`.
- Snow: shadows of flakes drift down and a little right through the lit panes: ~150 per tile in 3 layers (small/sharp r 5–8, middle 9–13, large/soft 18–28), darkening 6–16 % of the sun. Everything periodic in 240 frames: a layer moves exactly 650, 433⅓ or 325 px (1300/2, /3, /4) down per 240 frames and its flakes repeat with that period; sideways sway = a sum of sines with whole periods in 240 frames.
- A slow cloud: the lit value breathes by ±4 % in a broad soft wave crossing the table, period 240.
- When the camera zoom is under 0.62 the light keeps zoom 0.62 (`zl = max(z, 0.62)`; u = cx + (sx−960)/zl), so that the panes never become a small pattern.

Compose (`Frame.finish(lit)`), all in sRGB values so it stays cheap (uint8/uint16, cv2, LUTs):
`t = lit·(1 − 0.97·R)`; `out = alb · G(t) · (1 − 0.17·contact)`, `G_c(t) = (A_c + (1−A_c)·t)^(1/2.2)`, `A = (0.875, 0.905, 0.950)^2.2`; plus the warm spot `B·lit`: multiply by (1.07, 0.98, 0.80) at full strength.
Motion blur: `render_frame(g, live)` draws n sub-frames over a shutter of 0.45 frame centred on the frame, adds up `alb` and `shd` (uint16/uint32), divides, then composes once. n = 1 when nothing moves more than 2.5 px on screen in the shutter, else ceil(px/3), at most 14. The movement = the largest of the camera's (corners of the frame) and of the points a scene reports through `movers(f)`.

`kit/ease.py` (frames, float input, vectorised not needed):
`approach(f,f0,hl)` = 0 before f0, 1−2^(−(f−f0)/hl) after (for things that enter already moving) · `settle(f,f0,hl)` critically damped from rest: x=1.678(f−f0)/hl, 1−(1+x)e^(−x) · `glide(f,a,b,p=2.1,q=3.0)`: x^p/(x^p+(1−x)^q) (from rest, long tail) · `accel(f,a,b,k=5)` expo-in · `mix`, `logmix` · `pchip(keys)` -> C1 monotone function · `bump(f,f0,up,down)` 0→1→0.
No linear moves, no overshoot unless this plan says so, nothing stops dead.

`kit/bead.py`: port `bead()` of the first test, faster (precompute the grids per size; amber gets ss 3 below 80 px, ss 2 above). `ball(d, kind, R)` -> RGBA; kinds `amber`, `navy`. Improve the amber: it should look like honey-coloured polished amber (light comes out on the side away from the window, slight cloudy swirls), never brown. `Frame.bead(x,y,d,kind,R=None,h=0)` draws shadow (as `put_bead`), warm spot (amber only) and ball. Navy beads that do not roll: cache 6 orientations.

`kit/type.py`: Inter from `/usr/share/fonts/opentype/inter/` (`InterDisplay-SemiBold.otf` headlines, `InterDisplay-Medium.otf` second lines and list, `Inter-Medium.otf` small labels). `Line(text, font, size)` with `width`, `words` (x offset, width, text), kerning as HarfBuzz would (skia.Font alone does not kern: shape with `uharfbuzz` if it is there, else use `skia.textlayout`/plain advances; Kazakh letters ә ғ қ ң ө ұ ү һ і must come from the font). Vector text through the camera matrix, so it is sharp at any zoom. Printed text has no shadow.
Colours: INK `(17,31,70)` headlines, INK2 `(58,74,110)` second lines and labels.
Headline 86 px, line pitch 100; second line 50 px, pitch 62.

`kit/sprites.py`: loads `assets/index.json` + PNGs (made by `blender/`), `Frame.sprite(name, x, y, scale=1, angle=0, lift=0, alpha=1, frame=0)`: shadow picture (premultiplied: A = max(R,G)) with kPlus, moved by `(0.62, 0.66)·lift` and blurred by `0.12·lift`, contact part faded by lift; then DstOut; then the picture. Linear + mipmap sampling.

Solids drawn by skia (letters, phone, mat, sheet) use `Frame.slab(path, col, hi, lo, h, edge)`: soft cast shadow for height h (stack of 3 offsets as in the first test, light goes `(+0.62, +0.66)·h`), contact shadow, rub out, fill, bevel from the light side.

## 2. The film's clock (film/timeline.py)

`SEG = [("s1",180),("s2",285),("s3",270),("s4",225),("s5",255),("s6",240),("s7",270)]`, L = 240, START = running sum, END = 1725.
A picture = (g, live). During the action live = g. In the loop of slide k: g = START[k]+A stays, live = g + j, j = 0…239; `hold = live − g`.
So the first picture of slide k+1 IS picture j = 0 of the loop of slide k. Everything that breathes for ever is a function of `live` with period 240; small events that belong to one resting picture are functions of `hold`, at rest at hold = 0 and 240.
Every scene module: `draw(fr, f, live, hold)` with f = g − START[own]; **it must be right for every f**: f < 0 = the state before (nothing has happened yet), f > A = the state it was left in, because neighbours are seen in the pans and all of them in slide 7. Also `BOX` (world rectangle for culling), `movers(f)` (list of fast points, world), `solids(f)` (circles/rectangles/polylines the hero must not touch).

ORIGIN (top left of each stop's resting frame): s1 (0,0) · s2 (4200,0) · s3 (4200,1300) · s4 (6300,1300) · s5 (6300,2600) · s6 (8400,2600). Slide 7 rests over s1.

Camera `(cx, cy, z)` = world point in the middle of the picture + zoom:
| slide | keys (f: cx, cy, z) |
|---|---|
| s1 | glide 0→110 from (960,556,1.07) to (960,540,1.0) |
| s2 | glide 0→50 x,y from (960,540) to (4440,540); z: 1 → 0.86 (f 18) → 2.5 (f 52), smooth in log z; slow drift to 2.56 until f 198; glide 198→262 to (5160,540,1.0) |
| s3 | glide 2→46 to (5160,1840), z dips to 0.94 on the way |
| s4 | glide 2→56 to (7260,1840), dip 0.94 |
| s5 | glide 16→62 to (7260,3140), dip 0.94 |
| s6 | glide 18→72 to (9360,3140), dip 0.92 |
| s7 | f 4 (9360,3140,1) → f 52 (5300,1900,0.178) → f 108 (1526,1094,0.62), one smooth curve (pchip in x, y, log z), then still |

Hero (the amber bead, d = 60, r = 30), `hero(g) -> (x, y, R)`, always drawn last, always visible. A `Route` = lines, arcs and Béziers measured by arc length; position = route(s(f)); it ROLLS: R is integrated from the path in steps of ¼ frame (axis across the direction of travel, angle = way/30). Precompute for all g, cache. Its drill hole starts along x.
- **s1**: DOT2 = the place of the dot of the last «і» (≈ (1604,437), from the font, see 3.1). Enters at f 74 from (2010,437) straight left: x = DOT2.x + (2010−DOT2.x)·2^(−(f−74)/5).
- **s2** (local px of s2): Bézier DOT2 → (2600−4200,437),(3300−4200,640) → (120,640), glide 0→52 (q 2.4): touches the phone's left side, springs back 9 px (hl 3). Then it is knocked along the Bézier (120,640),(60,700),(80,800),(180,800): done fractions .07 .17 .30 .45 .62 .80 1.0 after the buzzes at f 56, 80, 96, 108, 117, 124, 130, each an `approach` with hl 4. Rests at (180,800).
- **s3** (local s3; its start is (180,−500)): Bézier (180,−500),(180,−260),(918,−330),(918,−40), down to y 259, arc r 40 to the left at y 299 (f 0→50); then a zigzag with half-circle turns r 25: ← y 299 to x 215 (f 50–70); → y 349 to x 1545 (70–98); ← y 399 to 215 (98–124); → y 449 to 1449 (124–150); ← y 499 to 215 (150–175); → y 549 to 1708 (175–204); then a wide turn back to the left at y 800 and to rest at (1030,800) by f 246 with a long tail. In a run the speed is v0 + (v1−v0)·sin²(πu), v0 ≈ 18 px/frame, v1 from the length; no stops at the turns.
- **s4** (local s4; start (−1070,800)): straight along y 800 to x 1425, arc r 50 up, to (1475,690). Way done: f 2: 0, f 30: ~1000, f 58: 2000 (the door), f 80: 2470, f 102: all, soft end. Sits there.
- **s5** (local s5; the seat is (1475,−610)): back down, arc, left along y −500 (= s4 y 800) through the door to x 910, arc r 60, down x 850 to the groove (850,540) at 3 o'clock, f 12→62, still ~22 px/frame there; then clockwise on the circle C = (500,540), R = 350: stops at 120°, 180°, 240°, 300°, 360°, 420° (from 12 o'clock, clockwise), arriving f 74, 100, 126, 152, 178, 204, each hop glide over 14 frames, 12 frames rest.
- **s6** (local s6): from 420° of the dish of s5 once round clockwise to 720° (f 0→36, faster and faster), off along the tangent to the right to the top of the second dish (1410,187) (f 36→74), clockwise on C6 = (1410,505), R6 = 318 to 180° (6 o'clock), f 74→128, soft stop.
- **s7** (world): off along the tangent to the left at y 3423 to x 8370, arc r 60, up the lane x 8310 to y 2550, arc r 60, left along the lane y 2490 to x 3300, wide Bézier to (2230,1400), up to y 497, arc r 60, left along y 437 to DOT2. f 2→116, fast in the middle, long soft tail.

## 3. The slides (local px of each stop)

### 3.1 s1 – letters on a thread
Title «Камп тәртібі», InterDisplay-SemiBold 226 px, baseline y 600, ink centred at x 960. Every letter is a solid navy piece 18 px high (`slab`, colours of the first test). The two «і» are drawn without their dots; DOT1/DOT2 = over the middle of each stem, y = baseline − xHeight − 46. Thread: 6.5 px, navy `(52,68,104)`, a light line on top, fine twist marks, own shadow, passes under the letters at y = baseline + 4 and runs past both sides of the picture; on the right it ends at x 2100 in a small knot with a short loose curl.
The letters are strung on the thread by their feet (holes at the left and right end of the foot), so a letter always sits on the thread and turns with it.
- The thread's shape is given by its angle θ along its own length: position = ∫(cos θ, sin θ) ds, so its length never changes. Loose: θ0 up to ±50°, irregular (two or three waves across the picture, not a sine you can see). Letters on the loose thread sit 1.5× further apart than in the word.
- f 0: loose and already moving (the pull has just begun). Until f ~34 the thread is drawn tight from both ends inwards: amplitude ·(1 − settle(f, 3+9(1−|u|), 6.5)), u = −1…1 across the word. At f 34 it snaps straight: small standing wave 7 px, 6 frames a period, gone in 20 frames. f 28→62: the letters slide together into the word (settle hl 5.5, from the middle outwards).
- f 56: the navy bead (d 60) comes in along the Bézier (2040,300),(1440,290),DOT1, way = approach hl 5. f 74: the hero (section 2).
- f 112: second line «Бес ереже», InterDisplay-Medium 68 px, colour INK2 `(52,68,104)`, left edge = left edge of the «К», baseline 750: comes down from behind the thread (clip at the thread's lower edge), approach hl 5.
- **Checks:** no two letters overlap in any frame (areas of path intersections = 0), beads never touch a letter (distance ≥ 31 from the centre to any ink), nothing leaves the picture at f ≥ 34.
Tune θ0 and the spread until this holds and the first picture looks loose and unread, not like a designed wave.

### 3.2 s2 – the phone
Phone: 180×370 world px (seen at zoom 2.5 = 450×925), corner 27, thickness 11, dark frame with a thin light edge towards the window, glass inset 5. Interface drawn in its own units (450×925), ALL text in it ≥ 30 units. Starts at centre (240,540) lying over the place of the text; slides at f 206→264 (glide, p 2.0, q 3.2) to (1100,540).
Lit screen: plain blue `#27406F`, small camera hole, small signal/battery marks right, **no clock**. Message cards 392×104, corner 26, white, icon tile 60 (blue-grey tints only, simple drawn signs), title 30 semibold INK, text 30 INK2. Cards drop in from the top (settle hl 3.5) and push the others down:
f 54 «Топ чаты / Кім ойынға шығады?» · 78 «Видео / Жаңа ролик шықты» · 94 «Ойын / Досың шақырып жатыр» · 106 «Дүкен / Жеңілдік басталды» · 115 «Жаңалық / Бүгінгі басты оқиға» · 122 «Топ чаты / Тағы 24 хабарлама» · 128 only the number in the newest card runs up to 57. Text must fit its card.
Two frames after each card the phone buzzes: ±1.3 world px sideways and ±0.25° for 8 frames, dying away; its shadow moves with it.
f 146: a control card 392×150 rises at the bottom: «Хабарландырулар» 30 semibold, under it «қосулы», right a switch 92×54 (on = INK). f 166 a soft round touch mark (d 84, INK at 22 %) presses the switch (0.86) and lets go; f 171 the knob glides over, track grey `#C3CCDA`, «қосулы» → «өшірулі». f 176→196 the message cards fold up and away through the top, newest first, 2 frames apart. f 200→210 the screen goes dark (it dims, as screens do); in the middle of the black glass stays a small dim sign: a bell with a line through it (52 units, `(96,112,146)`).
Mat: pale felt `(214,222,234)`, x 990–1825, y 335–745, corner 34, 5 thick, stitched line inside. Four places, centres x 1100, 1305, 1510, 1715, y 540. Three other phones lie there from the start, dark, same bell sign, small differences (graphite, silver, dark blue frames). Ours takes the first place.
Text, printed on the table, uncovered by the phone's LEFT edge as it slides (clip x < left edge): baselines 433 «Телефонды», 533 «шетке қоямыз» (86), 628 «Хабарландырулар», 690 «өшірулі тұрады» (50), x = 150. Before f 206 no text is visible.
Living: on every dark glass slow soft reflections of falling snow (small light dots, period 240) and a broad diagonal sheen that wanders 40 px.

### 3.3 s3 – the screen and the tasbih
Projection screen lying on the table: tube x 120–880, y 122–166 (white metal cylinder with end caps); sheet x 140–860 from the tube down to y 650, white, black border 16; bottom rail y 650–668, x 132–868. Rolled up until f 20: rail right under the tube; f 20→50 the rail comes down (settle hl 6), sheet follows, everything already in place when the hero reaches it at f 50. f 48→58 the projector's light comes on: the sheet gets a little brighter than the table and slightly blue, very soft edge glow.
Lines on the sheet: rows y 299, 399, 499; round bars 26 high, INK at 88 %, in words, right end at x 806, leftmost ≥ 250, no two rows alike. **Written from right to left**: a bar is there only to the right of the hero's centre while it runs left over the sheet.
Text x = 1000: baselines 372 «Тасбихатты», 472 «экраннан», 572 «арабша оқимыз». Written left to right by the hero in its three runs to the right (clip at the hero's x, 14 px soft).
Tasbih below the screen: 33 navy beads d 37 on a thread, closed loop (rounded shape about 580×180 round (470,850)), long imam bead and a silk tassel (navy, ~26 threads, cap) at its right end, falling to about (915,915). A gap of bare thread (~88 px) at the top. Each time a bar line is finished (f 72, 126, 177) one bead slides over the gap (10 frames, soft) and touches the next one. Beads never overlap. Living: tassel threads sway by 1–2°.

### 3.4 s4 – the room
Sprite `room` (blender/room.py), its picture's origin = the middle of the room (1380,540): outer walls x 960–1800, y 120–960, 26 thick, 90 high; door opening in the left wall y 752–848; whiteboard on the top wall, lectern at (1380,232). `door`: leaf 96 long, hinge at (973,752); open = turned into the room (pointing right), closed = in the wall. Drawn by the scene with its own angle: open at the start, f 114→134 closes (glide, then a tiny 1.2° rebound). When f > A it goes on as slide 5 tells: opens f5 2→16, stays open.
Places: columns x 1095, 1285, 1475, 1665, rows y (heads) 370, 530, 690. People = `person_a/b/c` (cushion, shoulders, arms holding a book, no head) + a navy bead d 60 as the head, facing up to the board. The place (1475,690) is free: `cushion` and a closed book. `speaker` (white shirt) at (1380,196) facing down, navy bead.
f 102→122: under the hero's bead the shoulders of `person_a` grow out (scale 0.15→1, settle hl 5) – it is one of them. f 136→168: all books open, row by row from the board to the back (`bookp` frames 0…7, 10 frames each).
Words: baselines 372 «Сабақ пен оқу», 472 «кезінде бәріміз», 572 «бөлмедеміз» (86), 662 «Ешкім басқа жерде қалмайды» (50), x = 150: each word rises 46 px out of a clip line under its own baseline when the hero has passed under its middle (x), lines 3 frames apart, approach hl 4.5.
Slide 5 f 0→10: the hero's shoulders sink back, then it leaves. Living: pages turn, one person at a time (`pageturn`, functions of hold), shoulders breathe by 0.6 %.

### 3.5 s5 – the day
Sprite `dish_day`, centre C (500,540). Printed on its rim by skia: 72 fine ticks r 392–402 INK2 at 75 %; no numbers, no longer marks at the hours. Six things on it at radius 205, angles 120, 180, 240, 300, 360, 420: `t_rug` «Намаз», `t_notebook` «Сабақ», `t_bowl` «Ас», `t_book` «Оқу», `t_ball` «Футбол», `t_pillow` «Ұйқы». Label Inter-Medium 34, INK2→INK when awake, centred under the thing (baseline +92), 
From the start the things lie there, small (scale 0.86, lift 0) and a little pale (alpha 0.55 over the dish); when the bead arrives its thing wakes: scale 1.12, lift 26, full colour (settle hl 4), its label comes up (clip, approach hl 4) and stays; when the bead moves on it goes down to scale 1.0, lift 0, full colour.
Words are stamped on the arrivals: f 74 «Әр», 100 «істің», 126 «өз», 152 «уақыты», 178 «бар» (baselines 440, 540; 86 px; x 1000), f 204 second lines «Белгіленген уақытта», «сол істі жасаймыз» (650, 712). Stamp = scale 1.16→1 about the word's middle and alpha 0→1 in 3 frames, approach hl 2.5.
Living: steam over the bowl (two soft wisps, period 240), the ball rocks ±2°.

### 3.6 s6 – the hour
Sprite `dish_hour`, centre C6 (1410,505): 72 ticks r 354–364. Marked part of the groove from 165° to 195°: INK, multiplied over the groove so that its shading stays. Label «Құран Кәрім сағаты» InterDisplay-SemiBold 46 INK centred at x 1410, baseline 952; there from the start of the slide.
`quran` (24 frames: closed on its stand → open) in the middle of the dish. f 86→109 it opens, one picture per film picture. While the hero goes round: silence, nothing else moves.
f 128 the hero comes to rest in the marked part. f 130, 146, 162: rings of sound leave the book: `Frame.ripple(cx,cy,r,w,amp)`, a soft double ring (light inside, blue-grey outside, ~26 px wide, like a ripple in milk), r grows 55 px/frame at first, fading after 900 px. Ring i brings headline line i: baselines 430 «Құранды дауыстап», 530 «тек Құран Кәрім», 630 «сағатында оқимыз», x 150: a glyph is visible where its distance from the book < the ring's radius (soft 40 px).
From f 150 on calmer rings as well, one every 48 frames of `live` (5 per loop), 9 px/frame, half as strong, dying at r 620. They must be in their steady state at f 240. After f > A no new rings start, the last ones run out.
The Quran's page edge lifts and falls by one frame of the sequence now and then (hold).

### 3.7 s7 – home
Everything the other six left behind is drawn (all of it is in the picture around f 40–65). The hero rolls home (section 2) and is the dot again at f ~114; the thread trembles (2 px, 14 frames).
Then over s1's own picture (title, «Бес ереже»): from the title thread at x 255 a second thread comes down (f 116→160, glide) with five navy beads d 60 riding on it; bead i stays at its row. Rows: baseline on SCREEN 440, 556, 672, 788, 904 → world y = 223 + y/0.62 (the picture's top left is world (−22.4, 223)); bead centre 18 screen px above the baseline. The thread ends 60 px under the last bead in a knot.
Row text InterDisplay-Medium 90.3 world px (56 on screen), INK, left edge = left edge of «К». As its bead arrives, the line slides out from behind the bead (clip right of the bead, from −220 px, approach hl 5):
1 «Телефон шетте, хабарландырулар өшірулі» · 2 «Тасбихатты экраннан арабша оқимыз» · 3 «Сабақ пен оқу кезінде бәріміз бөлмедеміз» · 4 «Әр істің өз уақыты бар» · 5 «Құранды дауыстап тек Құран Кәрім сағатында оқимыз». The last one starts by f 196; all at rest by f 236.

## 4. Sprites (blender/, assets/)
Use `rig.py` as it is (light, shadow pictures, index). 100 table px = 1 unit. Matte, soft, rounded, a little like fine wooden or porcelain models, few parts but real ones; no outlines, no text except where said. Colours: whites `#F4F6FA`, blue-greys `#C9D3E3 #8FA3C4 #6F86AE #4C6391`, navy `#0F1C3F`/`#1B2E5E`, pale wood `#D9BE9A`. **No amber, no orange, no yellow, no green, no purple** (gold on the Quran only as thin fine lines, dull `#C8A65A`).
| name | box (px) | what |
|---|---|---|
| dish_day | 900×900 | round white dish r 415, 16 high, soft edge, groove (half-width 34) at r 350, flat inside; whiter than the test (`albedo 0.93`), with a clear soft shadow |
| dish_hour | 830×830 | same, r 378, groove r 318 |
| t_rug | 150×150 | prayer rug from above, about 84×126, turned 12°, arch pattern in navy / blue-grey / white, short fringes |
| t_notebook | 150×150 | open notebook with ring binding, faint lines, navy pen across it |
| t_bowl | 150×150 | white bowl (кесе) with soup, spoon beside it on a small folded napkin |
| t_book | 150×150 | two closed books, one on the other, slightly turned, ribbon |
| t_ball | 150×150 | football: a real truncated icosahedron pattern, white with navy fives, seams |
| t_pillow | 150×150 | plump white pillow with a dent and a folded blue-grey blanket on it |
| quran 00–23 | 460×360 | X-shaped wooden stand (rehal) from above with the book on it. 00 closed: navy cover, thin gold frame lines and one eight-pointed star, no letters. 23 open: two cream-white pages, fine gold double frame, text only as calm grey fine lines, a few small round gold marks at line ends, ribbon. In between the cover and a few leaves turn over naturally (curved leaves, nothing passes through anything). The book opens to the RIGHT-hand side as Arabic books do (its spine is on the right when closed, the front cover turns from left to right) |
| room | 880×880 | origin in the middle; see 3.4; floor pale warm white carpet `#E9ECF2` with a fine edge line, walls white |
| door | 130×130 | leaf 96×11, 88 high, origin at the hinge, pointing right (+x), small handle |
| cushion | 130×130 | square seat cushion ~104, blue-grey, soft, origin in its middle |
| person_a, _b, _c | 150×170 | the same cushion, on it from above: shoulders (rounded, ~104×52), two arms going forward and holding the place of the book; no head, a small neck; three tones and slightly different poses; origin = where the head sits |
| speaker | 150×130 | shoulders in a white shirt with a collar, hands on the lectern in front (facing DOWN the picture); origin = head |
| bookp 00–07 | 100×80 | small book in the hands: 00 closed navy → 07 open white pages; origin in its middle; it lies 62 px above the head's origin |
| pageturn 00–07 | 100×80 | the open book, one leaf turning over; first and last picture = bookp 07 |

## 5. Rendering and checks
`render.py still G [--live n] [--out f.png]` · `sheet s3 [--n 24]` (contact sheet, frame numbers on it) · `strip G0 G1 [--step 1]` (960 px wide pictures in a grid) · `clip s3 [--jobs 2] [--draft]` (frames to `out/frames/<seg>/%05d.jpg`, quality 95, 4:4:4; A + 240 of them; `--draft` = half size, no blur, into an mp4 in out/draft/) · `all --jobs 4`.
Aim: under 0.35 s a picture on one core on average.
`checks.py`: (1) hero against `solids` of every scene for every ¼ frame: distance ≥ 0; (2) hero inside the picture by ≥ 40 px at every frame; (3) letters of s1; (4) loop: picture j = 239 → 0 differs no more than its neighbours do; (5) first picture of slide k+1 == picture j = 0 of loop k; (6) resting pictures: no text nearer than 96 px to an edge, none cut, none over a thing.

## 6. Sound (sound/build.py)
Per slide `out/audio/<seg>.wav` exactly as `tools/encode.py` wants (48 kHz, stereo, 16 bit: the action, then one period of the loop's sound). No music, no instruments, no bells, no whoosh, no voice. Use the CC0 recordings in `mdsg-logo/versions/assets/` and `mdsg-logo/assets/` (see their CREDITS) where they fit, else synthesise; put the ones used as small FLAC files into `sound/assets/` with a CREDITS line.
A quiet bed on all slides, the same one, seamless over 8 s: room tone with a faint winter wind behind glass, about −52 dBFS RMS.
Events (sound starts on the frame; f as above): s1 thread drawn over the table 0–32 (soft fibre rustle), snap f 34 (short dry), letters touching 40–60 (small wooden ticks, uneven), navy bead rolls 56–80, amber 74–110, second line none · s2 rolling 0–50 (a small glass ball on wood, level and pitch follow the speed), tick at the phone f 50, buzz of a phone on a table for each message (150–190 Hz with a wooden rattle, 0.28 s, louder as they come faster), switch click f 171, silence after it (even the bed drops 4 dB for a second), phone sliding on the table 206–258, soft landing on felt f 260 · s3 rolling, sheet unrolling 20–48, soft stop, rolling left and right with the speed, one bead click at 74, 128, 179 · s4 rolling, over the door sill f 58 (tiny double tick), cushion f 102, door closing f 114–134 with a soft latch, pages 136–168 (many small ones) · s5 latch f 2, rolling, into the groove f 62, a dry tick at each arrival, very light touch when a thing wakes · s6 rolling once round faster and faster, over the edge f 36 and 74, book opening 86–109 (the cover lies down at 101), nothing at all from f 128 on but a slightly warmer, fuller room (no tone, no voice) · s7 rolling quiet and far, coming nearer, tick at f 114, five bead clicks at the rows, end.
Levels: the bed low, effects peak between −22 and −10 dBFS, true peak ≤ −6 dBTP: a person speaks over it.

## 7. Deck (tools/)
Copy `rezonans/tools/{encode.py,mp4loop.py,build_pptx.py}` and fit them: this project's `timeline.json` (`fps,w,h,segments:[{id,title,A,L,notes}]`), no 60-fps segment, crf 18 for all (light clean pictures; look for banding), file name `Камп тәртібі.pptx`, spare `Камп тәртібі (қосалқы).pptx`, LANG kk-KZ, Kazakh object names, BG `F6F8FB`, light theme (text navy), title hidden behind the video, notes, alt texts, no transitions. `--check` must pass, also the LibreOffice one.

## 8. Corrections made while building
- Slide 2: hero knocked from local (120,640) to (50,710); rolls on its own to (180,800) in f 212–256. Slide 3 starts at local (180,−500). Camera pans: s3 f 4–54, s6 f 22–76.
- Slide 4, places: columns x 1115, 1295, 1475, 1655; rows y (heads) 358, 518, 678. The free place is (1475,678); the hero sits there. The books lie 62 px above the heads.
- Beads have a curved window reflection (3×2 panes) instead of four squares.
- Snow shadows: fewer, softer, on wandering paths.
- Slide 5: ring of things r 212, things about 1.18 times larger, labels 36 px. Slide 6: the rings of sound are 76 px wide (the calm ones 46).
- Slide 7: the second thread's end has its own curve (f 116–168), so that the beads arrive 7–10 frames apart (f 134, 141.5, 148, 156, 166.5).
- The table has a fine fixed grain of about one level (`kit/light.py`): without it the slow cloud draws contour lines on the white of the video.
