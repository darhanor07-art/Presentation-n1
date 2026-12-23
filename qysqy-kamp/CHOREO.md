# Choreography: what happens in every segment

Read `PLAN.md`, `src/types.ts` and `src/timeline.json` first. A segment is `src/seg/<id>.ts`, default export `{ id, frame(f): FrameSpec }`, a pure function of the frame.
All frame numbers below are the ones in `timeline.json` (`caps`, `drops`, `marks`, `sfx`): the sound and the captions already sit on them, so the picture has to hit them exactly.

## How each clip is used
A clip plays, then its LAST frame stays on the screen for a minute or two while the presenter talks. So:
- The last frame is the most important picture of the clip: complete composition, him looking friendly at the audience (eyes open, no blink), nothing in mid-air, nothing blurred by motion.
- Everything comes to rest softly: the lens eases out to a full stop on the last frame, and time itself runs out: give `state.t = restT(f, frames)` so snow, fire, steam slow down and stop during the last 24 frames.
- The first frame is the slide's thumbnail: it must already be a good picture (no empty or black start). Clips are joined by plain cuts.

## The shared kit: `src/film/kit.ts` (owner: choreographer A; written first, the others wait for it)
```ts
seg(f, a, b, ease='io'): number                     // progress 0..1 of f between a and b. eases: 'io' smootherstep, 'in', 'out' (cubic), 'lin', 'swoop' (slow start, very fast middle, soft landing)
track(f, keys: [frame, value, ease?][]): value        // number | V2 | V3; the ease leads INTO that key; before the first and after the last key it holds
camera(f, keys: (Cam & {at: number, ease?: string, cut?: boolean})[]): Cam     // cut: a new set-up starts at that frame. Interpolates p, l, f, roll, fd, ap
poses(f, keys: {at: number, pose: Pose, hit?: number, wind?: number}[]): Pose  // every pose is fully reached AT its frame: the move takes `hit` frames (default 6) before it, with a small slow
                                                      // wind-up the other way (default 8 frames, 10 %) before that; then dead still. No overshoot
faces(f, keys: [frame, Face][]): Face                 // the face changes on one frame, 2-3 frames BEFORE the body reacts
alive(pose, f, seed=0): Pose                          // a breath: head at most 1 unit, chest sq at most 0.006, period about 3.4 s; nothing else
blink(f, seed, avoid?: [a,b][]): number               // 0..1, one natural blink every 70-120 frames, 6 frames long; never within the last 14 frames of a segment
restT(f, frames): number                              // seconds; real time until frames-24, then slows to a stop at the last frame
steps(dist, stride): number                           // the phase for run()/walk() from the distance covered, so the feet do not slide
along(points: V3[], u): { p: V3, dir: 1 | -1 }        // constant speed along a polyline, smooth corners
armTo(actorPos: V3, s: number, world: V3): V2         // a world point in card units of that actor: put a hand exactly on a prop
propAt(actorPos: V3, s: number, hand: V2, dz=0.02): V3 // the other way round: hang a 3D prop on a painted hand
drops(segId, f, lay: V3, places: Record<item, {x, z, ry?, s?, state?, h?}>): { props: Prop[], fx: Fx[], kick: number }
   // reads `drops` of the segment: an item is absent until 9 frames before its landing frame, falls 0.55 m (accelerating, tilted by up to 12 degrees), touches down flat exactly ON its frame,
   // rocks once by 2 degrees and is still 4 frames later; a small dust ring at the touch-down (fx 'puff', 10 frames). kick = 0..1, a short impulse after each landing for the lens
flatLay(f, frames, lay: V3, o: {w: number, x?: number, z?: number, from: number, kick: number}): Cam
   // from above: p = l + (0, 1.25, 0.32) * k with f 38, k so that the picture is w metres wide (w = 1.58 at k = 1). Starts at frame `from` 5 % closer and turned by 1.5 degrees, drifts to rest by the last landing; kick pushes 0.6 %
```

## Rules of the picture
- **Motion**: he is still between actions; a slow wind-up, a fast move of 3-7 frames, a hold. No bounce, no wobble, no idle sway. The lens carries the energy: always a slow drift, fast swoops between set-ups, cuts on the beat.
- **Feet stay on the floor**, hands stay on what they work, props move with the hand on every frame. Nothing floats, nothing passes through anything. Check with stills in the middle of each move.
- **Mood**: tired and sighing only in s03. From s04 on he goes around smiling, relaxed, warm. Few jokes: the flying slipper in s06, the "not bad" nod in s07. Nothing else is played for laughs. Nobody and nothing (lens, face, caption) points at the hole in his sock.
- **Room for the type**: the captions of `timeline.json` need a calm area where they stand; compose him into the other part of the frame. Never put his face under a caption.
- **Flat-lays**: items upright, evenly spaced, no overlaps, all of similar visual size (use `s` 1.2-1.8 for the small ones, 0.8-0.9 for the big ones), their shadows falling the same way, the open teal bag cut by the left edge of the picture (about a sixth of the width,
  `open` 1, `fill` growing with every landing). Under every item 90 px of air for its tape label (one line, about 54 px letters: «футболка мен шорты» is some 420 px wide, «тырнақ алғыш» 290 px). Keep y < 150 free on the left for the section tab and y > 930 free for the bottom caption.
- Depth of field: ap 7-10 on people, 4-5 on flat-lays (all items sharp), 12 on inserts; `fd` on his face or on the subject.
- `shade`: his baked shadow is on the side away from the strongest lamp of the shot.

## Segments
**s01** (192 f, exterior). One slow crane: p(-6.0,1.0,21.0) l(2.2,4.6,0) f42 rising to p(-3.4,1.9,18.2) l(3.0,5.1,0). The left half stays calm sky for the huge title. He runs along the lantern path (`path0`..`path4`), coat, boots, messy bag, a step every 4 frames, up the porch steps, and stops at `porch` on frame 126:
hands on his knees (`pant`), breath clouds every 26 frames (fx 'breath'), sweat 1. `all` 0.55: a good part of the windows is lit, the rest stay dark. Last frame: title, cottage, him small under the porch lamp, looking up at the door side, smiling a little.

**s02** (256 f, exterior). 0-88: closer to the facade, cottage on the right two thirds, slow push p(-2.2,2.2,16.5) to p(-1.6,2.7,15.2), l about (3.4,5.4,0) f42, evening, few windows lit (`all` 0.35). 88-98 swoop to `win1` (p = win + (-0.6,-0.1,4.6), f38, slow drift in until 122); the room lights up on 92-97: he reads in the armchair
(hoodie, slippers, book, sitChair, focus then a content smile at 108). 122-132 swoop to `win2`, light on 126: he sits before the lectern and the board (shirt outfit, sitProud, face notbad, one nod at 142). 156-166 swoop to `win3`, light on 160: full kit, one foot on the ball or ball under the arm, grin, thumb up at 172. He is one person: show him only in
the room the lens is at (switch while the lens is flying; at the end he stays in win3, small, waving once at 214). 190-202 swoop back to the wide view, all three rooms lit and `all` running up to 1 between 202 and 216 like a wave. The chips stand at the left (x 120-900): keep sky there.

**s03** (224 f, hall). 0-14 the quiet hall, slow push p(0.35,1.15,2.9) l(0.1,1.0,-1.4) f44, him later at the left third (captions stand at x 1050-1850). 10 the handle, 14 the door flies open (`door` 0 to 1 in 5 frames), `gust` rises to 1 by 20 and dies by 70, blue light on the floor. He bursts in, running from `in0` to `mat`: coat, boots, messy bag, wind in the hair; arrives on 36 with a small
backward lean. The door swings shut by 60. 40-50 pulls off the first boot (`bootOff`, boot in the hands, on 50 it is dropped: item `boot` lies on the mat, a small hop is allowed), feet: that foot becomes `sockTorn`; 56-66 the second boot the same way, that foot `sock`. 70-84 he puts the bag down in front of him (item `bag`, mess 1, open 0.7, fill 0.35) and bends over it (`bagLook` by 90).
88 cut closer: full figure with the bag at the left third, p(0.45,1.05,1.45) l(0.2,0.86,-1.15) f38. 92 looks in, rummages (one hand moves twice), the face falls at 104 (`tired`), 112 the sigh: he straightens up a little, shoulders drop, a long `breath` cloud from the mouth 112-136, eyes down. 146 the lens starts a slow push to his chest and head, p(0.35,1.15,0.75) l(0.12,1.15,-1.15) f36, 158 he looks up into the lens, `hopeful`,
hands together; from 176 a small smile. Last frame: him hopeful at the left, the big caption at the right.

**s04** (192 f). 0-36 REWIND: return `s03.frame(g)` with g running from 223 back to 0, slow start, fast middle (g = round(223 * (1 - (f/35)^1.4))): the first picture equals the last one of s03. 36 cut to the room, evening, p(0.75,1.2,3.3) l(0.62,0.98,-0.8) f42 with a slow push, him at `stand` in the left third, the empty bag open beside him on the rug (open 1, fill 0), hoodie, slippers,
hair calm. 40 smile, looks at the bag; 56 claps once, 60-84 rubs his hands, grin; 88-128 the five chips arrive at the right: only his eyes follow them, at 104 one pointing hand toward them; 144 note about the bedding: he glances over at the bed, open palm toward it, 160 back to the audience, thumb up, warm smile until the end.

**s05** (304 f). 0-88 bath, p(0,1.42,1.25) l(-0.32,1.38,-0.6) f40, him in the right half (title at the left): T-shirt, towel round the neck, dryer in the viewer's-left hand pointed at the hair (`dry`), hair wind 0.7 with flutter and puff 1.25, happy squeezed eyes, the free hand ruffles twice; 58 the dryer goes down, the hair settles in 6 frames; 62-72 the other hand sweeps the fringe back (`sweep` pose, hair.sweep 0 to 0.65),
74 smile, content look at the lens. 88 cut to the flat-lay on `layRug`: nine items, two rows (top: toothbrush, toothpaste, towel, shampoo, gel; bottom: razor, clipper, comb, dryer), picture about 1.6 m wide.

**s06** (304 f, turf). 0-128 lens p(0.4,0.85,5.2) l(0.7,1.05,-1.0) f42, low, him at the left, the goal at the right. Hoodie, brown trousers, slippers, the ball at `ball`. 0-20 supremely calm: rolls his shoulders, one glance at the goal, `proud`; 22-44 run-up of three steps; 46 kicks (`kickHit`): the foot goes over the ball, the ball does not move at all; the slipper (item `slipper`) leaves the foot on 46 and flies a clean arc, turning,
into the far top corner (`topCorner`) on 72, `netU` 1 at that place, then it slides down the net and lies in the goal by 88. The lens follows it a little and comes back. The kicking foot is now in a grey `sock`. 76 face `startled`, 94 arms up, `laugh`; he holds that. 128 cut: the lens is behind the net (`behind`), full kit and `turf` shoes at `spot2`; 132-141 run-up, 142 hits the ball (item `ball`, real arc, spinning), 152 the net
bulges toward the lens (`netU` 1, then 0.25 by 166), 158 `fistPump`, `joy`; the title stands above him. 184 cut to the flat-lay on `layTurf`: turfShoes, thermal, jerseyShorts, footballSocks in one generous row or two by two, bag at the left.

**s07** (256 f, lecture). 0-84 the lens tracks beside him, p(x,1.25,2.9) l(x,1.05,-0.6) f40 with x a little behind him so that he walks in the right half (caption at the left, x 120-800): from x -2.7 along z = -0.1, hoodie, slippers, hands loose, `smile`, looking around; exactly at 44 he is fully hidden by the pillar at x -0.6 (both the lens and he are on its axis), and comes out in the `shirt` outfit, boots off, dark shoes are not needed:
`slippers` stay, hair.sweep 0.75, chin up, `proud`; a soft sparkle (fx 'spark') at 52. 84 cut: front row, p(0.9,1.2,1.9) l(0.45,1.0,-0.9) f36, him in the right half: he sits down on 96 (`sitProud`), bolt upright, 112 `notbad`, looks round at the lectern side, 122 one slow nod with it (6 frames down, 8 up), 134 a small smile. 144 cut to the flat-lay on `layTable`: the white shirt and the checked shirt side by side, picture about 1.15 m wide.

**s08** (320 f). Calm and clear, no jokes. 0-20 insert: the phone (item `phone` on `phoneStand`, `on` 1, `pct` 1) on the desk seen from his side: p(1.2,1.22,-1.5) l(1.05,0.86,-0.8) f34, the phone in the right half, the wooden desk and the rug beyond, soft; the title at the left. 20 cut to him at `deskSeat` behind the desk, p(1.0,1.12,0.75) l(0.62,1.08,-1.3) f36, right half; the room dim (`night` 0.6), the cool light of the phone
on his face (`extra` light at the phone, cool white), the phone's back small and soft at the lens; 30 the light goes out within 3 frames, his face goes from `calm` to `tired`, brows up; 48 cut back to the insert: the plug (item `plug`) slides in from below and is home on 52, 54 the screen lights up (`charge` 1); 62 cut to him: the light is back, `smile`, 70 thumb up. 96 cut to the lecture room: over his shoulder (`view: 'back'`) in the armchair, the tablet
(item `tablet`, `on` 1, tilted toward the lens) in his hands before the fire, p(-2.05,1.35,-0.75) l(-2.5,0.8,-2.6) f40; 118 `page` turns in 12 frames. 144 cut: front row again, `shirt`, he listens (look up to the lectern side), 156-190 writes (`sitWrite`, the pen hand makes small strokes, eyes on the page, one look up at 172). 196 cut to the flat-lay on `deskTop`: laptop, tablet, phone, charger, notebook, pen.

**s09** (272 f, room). 0-144 flat-lay on `layBed`: tshirt, trousers, underwear, socks; the bag at the left edge beside or on the cover. 144 cut to the night (`night` 1): him on the edge of the bed in pyjamas, bare feet or slippers, left third (captions at x 1080+), p(-0.35,1.08,1.5) l(-0.3,0.92,-0.9) f38; 152 a long stretch with a yawn, arms up until 178; 188 hugs the pillow (`hugPillow`), `sleepy`
smile, 214 looks at the audience, content.

**s10** (256 f, room). 0-112 the overfull bag on the rug (open 1, fill 1, scale 1.2), him in the left half (caption at x 1060+), p(0.5,0.95,2.9) l(0.42,0.72,-0.2) f40: 0-13 he looks at it, hands on hips; 14 hops up, 22 lands sitting on its right end (`sitBag`, `sq` 0 to 1 in 3 frames, then 0.8), his card just in front of the bag; he leans over to the slider at the left end and pulls it toward himself in two pulls: 44-58 `zip` 0 to 0.55,
66-86 to 1 (`zipPull`, `effort`; the hand stays on the slider: use `armTo`), 88 arms up a little, `joy`. 112 cut: he stands at the far left (x about 300 px of 1920), neat bag on the shoulder, thumb up, warm smile, p(0.95,1.2,2.7) l(0.92,1.02,-0.8) f40, the room soft behind the big paper list that covers x 600-1850.

**s11** (160 f, hall). The lens of s03's first shot, calmer: p(0.45,1.12,2.7) l(0.3,0.98,-1.4) f42, slow push. The door opens gently at 0, he walks in with the neat bag on the shoulder, coat, boots, fresh snow on the shoulders, smiling; 34 stops on `mat` (left third); the door closes behind him; 40-52 slips off one boot (item `boot` stands on the mat from 52), the foot in the whole sock with the ornament (`sockOrn`) goes forward onto its heel (`toeShow` by 58);
60 `proud`; 66 and 74 the foot wiggles (rot +-0.16, 6 frames each); 88 looks at the audience, `smile`, thumb up at 96, holds to the end.

## Checks before a segment is done
1. Stills of the first and last frame, of every cut (first and last frame of each shot), of the middle of every move, and of every landing: Read them all, with captions on.
2. A strip of 8 consecutive small frames for each action (`--size 480x270`): is it a clear pose, does anything pop, slide, float or clip?
3. His face is never cut by the frame's edge, never behind a caption, never in the dark; hands and feet are whole.
4. `node tools/shot.mjs seg <id> <last frame>`: would you be happy to look at this picture for two minutes on a projector?
