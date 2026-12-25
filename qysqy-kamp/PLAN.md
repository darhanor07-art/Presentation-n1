# «Кампқа қалай дайындаламыз?» : a packing presentation that plays like a film

The deliverable is ONE `.pptx`: 11 slides, each a full-screen rendered clip (1920x1080, 30 fps) that plays by itself, stops on its last frame, and
goes on with the next click. No slide transitions. No voice: dynamic Kazakh captions, music and sound effects. About 91 s of motion in total.

`src/timeline.json` is the script and the clock (frames, 30 fps, a beat = 16 frames). `src/types.ts` is the contract. Read both first.

## Story
A big cottage hostel in the winter mountains hosts a one-week camp for 10-15 people: books, speakers, two football games. Our hero packed in a rush
and forgot half his things. He sighs. The film rewinds, and he packs again properly, section by section, smiling from then on.
**The hero has no name anywhere**: not on screen, not on a prop, not in code or file names. Few jokes. Nobody comments on the hole in his sock.

## The look (same family as the previous film in `jan-sezedi/`)
- A flat-painted character (off-white head, ink outline #160C0E) stands as a card in a real, lit, detailed 3D world. The world has no outlines.
- Warm practical lamps carry every room; the fill is blue-violet; shadows are violet, never grey or black; colour is strong (saturated, clean).
- Stylised and clean, rich in detail, never photoreal, never empty: something at the lens, the action in the middle, soft far layers, pattern and relief
  on every surface, contact shadows under everything. Depth of field on every shot.
- Colour script: teal bag #1E8C8A with mustard straps #E8A33C is the hero object in every room. Accent for type: amber #FFB52E. Cream #FFF4E0, ink #1B1222.
  Exterior deep blue + amber windows; hall honey wood + blue door light; room warm terracotta + teal; bath cream + sea-green tile; hall turf green + sky-blue
  kit; lecture room honey wood + fire + dusk-blue windows.
- To see the look: open `/tmp/claude-0/s/119005353815/scratchpad/kamp/look_prev_film.jpg` (stills of the previous film) and the pictures (only the pictures) under `/root/.claude/skills/master-animated-shorts/references/{source,light-kit/img,acting/img}`.

## Rules for every module
1. **Write original code.** `jan-sezedi/src` and the skill folder hold third-party licensed code and this repo is public: do not copy or import from them.
2. TypeScript, plain three.js 0.180 (no React). Everything is a pure function of its inputs: no Math.random, no Date, no state carried between frames.
3. Shared helpers: `src/lib/geo.ts`, `src/lib/tex.ts` (signatures below). Keep your own helpers inside your own files. Touch only files you own.
4. Budget (a CPU renderer): a set at most 250k triangles and about 60 draw calls (merge static parts per material); an item at most 12k triangles; canvas
   textures at most 1024 px (one 2048 allowed per set); MeshStandardMaterial only (no Physical, no transmission). Static things get `matrixAutoUpdate = false`.
5. Real proportions, many parts, no primitive stand-ins. Before modelling, write down (as a comment at the top of the builder) the real sizes and the part list.
6. Kazakh text in the world must be spelled exactly as given (letters ә ғ қ ң ө ұ ү һ і). No brands, no real logos.
7. Look at your own stills (Read the .jpg) and improve them at least four rounds. Ask of each: would this frame hold up full-screen on a projector?
   Dark, muddy, empty, floating, or toy-block looking = not finished.
8. Never commit, never push, never install packages. Do not edit files you do not own; report what you need instead.

## Shared helpers (owner: engine)
```ts
// src/lib/geo.ts : every function returns a BufferGeometry with position, normal, uv. UVs are in METRES (world-scaled box projection) unless noted
box(w,h,d, x=0,y=0,z=0, ry=0)          // centred at x,y,z
rbox(w,h,d, r=0.01, seg=3)             // rounded box centred at the origin
cyl(r0,r1,h, seg=24)                   // stands on y=0, r0 = bottom radius, r1 = top
lathe(pts: [r,y][], seg=32)            // smooth normals
tube(pts: V3[], r, seg=8, closed=false)
extrude(shape: THREE.Shape, depth, bevel=0)   // lies in xy, depth along +z
plane(w,h)                             // faces +z, UV 0..1
at(geo, x,y,z, rx=0,ry=0,rz=0, s=1)    // moves the geometry in place and returns it (chainable)
uvBox(geo, k=1)
merge(parts: (geo | [geo, '#colour'])[])      // with a colour per part -> vertex colours
mesh(geo, mat, o?: {cast?: boolean=true, receive?: boolean=true, name?: string}): THREE.Mesh
group(...children): THREE.Group
clamp(x,a=0,b=1) lerp(a,b,u) smooth(u) prog(t,a,b) hash(i,s=0) rng(seed): () => number
// src/lib/tex.ts
canvasTex(key, w, h, draw: (g: CanvasRenderingContext2D, rnd: () => number) => void, o?: {srgb?: boolean, repeat?: [number,number]}): THREE.CanvasTexture   // cached by key
mat(key, o: {map?, bump?, bumpScale?, color?, rough?, metal?, emissive?, emi?, emiMap?, side?, alphaTest?, transparent?, opacity?, vc?}): THREE.MeshStandardMaterial   // cached by key; material.name = key
// ready-made tileable surfaces; each returns a material whose map repeats correctly on metre UVs
wood(key, base='#B9783F', o?)  planks(key, base, plankW=0.14, o?)  plaster(key, base, o?)  tiles(key, base, grout, size=0.15, o?)
fabric(key, base, o?)  knit(key, base, o?)  leather(key, base, o?)  paintedMetal(key, base, o?)  chrome(key, o?)  plastic(key, base, rough=0.35, o?)  snowMat(key)
glow(key, color, strength)             // unlit emissive for bulbs and lit windows (goes above 1 so it blooms)
soft(key, color, opacity, additive=false): THREE.SpriteMaterial   // a radial soft sprite
```

## The harness (owner: engine)
```
node tools/shot.mjs set hall --cam 0.35,1.15,2.9:-0.35,1,-1.4:44 --state '{"door":1}'     # position : look-at : vertical fov
node tools/shot.mjs set hall --cam ... --hero '{"pos":[-0.75,0,-1.15]}'                    # adds the hero (or a stand-in card of his size)
node tools/shot.mjs item toothbrush towel dryer [--state '{"open":1}'] [--cam ...]         # laid out on a neutral wooden table under a lamp
node tools/shot.mjs hero '{"face":{"name":"smile"}}' '{...}' ...                           # character cards alone (2D) in a contact sheet; missing fields take defaults
node tools/shot.mjs seg s05 96 160 303                                                      # finished frames of a segment, captions included
common flags: --size 960x540  --out name  --nopost  --nocaps      prints the saved path(s) under out/shots/
```
Each kind only bundles what it needs, so a broken file elsewhere cannot stop you. `npx tsc --noEmit -p .` type-checks. Several people share 4 CPU cores: keep
`--size 960x540`, take one or two stills per run, and never leave a browser running.

## Engine (src/engine, src/main.ts, src/lib, tools/*.mjs)
`Stage(canvas, w, h, {scale, samples})` with `render(spec: FrameSpec, f)` and `proj: Proj`. It owns the renderer (linear half-float target), builds sets and items once
and shows only what the spec names, applies `state`, places props, draws the hero's card, and skips the 3D render when nothing in the spec changed.
- **Lights**: hemisphere from `pal`, at most 3 real lights from the set (spot when `target` is given), exactly one shadow map (1024-2048, soft), `extra` lights without shadow.
- **The hero's card** (`card.ts`): his canvas (from `src/hero`) on a plane that turns about y to the lens, feet at `pos`, lit as a whole by the same lights, ink included: a
  soft pillow normal from the blurred alpha, wrapped diffuse, violet ambient on the far side, and a crescent of the lamp's colour just OUTSIDE the outline toward each lamp
  (`rim`, about 8 px at 1080p). Exposure is normalised so the paint reads at `pal.level` where he stands; faces stay under the bloom threshold and eyes stay black. He casts a real shadow
  (alpha-tested twin facing the shadow light) and has a soft violet contact pool (#1A0E38, 0.6) under the feet.
- **Props**: the same soft contact pool under each prop unless `contact: false`.
- **Post** (`post.ts`): depth of field gathered at half resolution and composited by circle of confusion (coc px = min(ap*|z-fd|/z, 1.35*ap) at 1080p), a mirrored half-resolution pass for
  `mirror` floors blurred with distance, camera motion blur by depth reprojection when the lens moves fast (needs the camera of frame f-0.5, so it is a pure function too), bloom before tone mapping
  that keeps its hue, a grade with violet blacks, gentle contrast, a hue-keeping shoulder, a light vignette, slight sharpening, and dithering. No heavy grain.
- **Speed is a feature**: the target is under 2.5 s per frame at 1920x1080 output with the 3D at scale 0.8 on this machine (SwiftShader, 4 cores). Texture anisotropy at most 4.
- Captions are painted on a 2D canvas over the picture; the finished frame is composed on one 2D canvas and saved from there as JPEG quality 95.
- `tools/render.mjs s05 [s06 ...]` renders whole segments into `out/frames/<seg>/%05d.jpg`, skipping files that exist (so a restart loses nothing); `tools/preview.mjs` makes a small fast film of everything.

## Sets (src/sets/<name>.ts, default export: SetBuilder). Interior walls the lens looks through may be left out
**exterior** (s01, s02). Facade in the plane z = 0 facing +z, x from 0 to 15, ground y = 0, ridge about 15.5 m. A big mountain cottage hostel: stone base, warm timber, four storeys
(the top one in the gable), balconies, thick snow on roof and rails, chimney with smoke, porch with steps and a lamp at `porch` (4.4, 0.45, 1.6), string lights under the eaves. Lantern path from
(-9, 0, 13) curving to the porch: marks `path0`..`path4`. Snow banks, footprints, spruces heavy with snow, a snowy fence, far blue mountains with lit snow caps, a violet-to-blue dusk sky with
stars, falling snow in three depths (`s.t`). Three big picture windows (3.4 x 2.3 m glass, rooms 2.2 m deep behind them with real furniture): `win1` centre (4.0, 5.2, 0) reading nook with bookshelves and
an armchair; `win2` centre (10.0, 5.2, 0) lecture nook with lectern, microphone, board and one chair; `win3` centre (10.0, 2.0, 0) games room, green floor, ball, small goal. Marks `in1`, `in2`, `in3` = where
the hero stands or sits inside (floor level, 0.9 m behind the glass), plus `seat1`, `seat2`. State: `win1`,`win2`,`win3` 0..1 light those rooms, `all` 0..1 the other windows.
Lenses: s01 p(-4,1.4,20) l(3.6,5.2,0) f42, the cottage fills the right half and the sky at the left stays calm for the title; s02 close-ups p(win + (-0.6,-0.1,4.6)) f38.

**hall** (s03, s11). The cottage's entrance hall. Back wall z = -2.5. Front door 1.0 x 2.15 m at x = -0.9 (hinge on its left, opens inward, `door` 0..1), beside it a narrow window with blue dusk and snow.
Mat at (-0.9, 0, -1.7), snow melting on the tiles by the door, honey-coloured planks beyond z = -1.0 (polished: mirror). Right of the door coats on hooks, under them a rack with MANY pairs of shoes (10-15 guests), a
bench at (1.5, 0, -1.9). Timber stairs up along the right wall. Left: radiator, plant, a notice board with a sheet «ҚЫСҚЫ КАМП». Beamed ceiling 2.7 m, pendant lamp, wall lamp. Through the open door: snowy
porch and blue evening. State: `door`, `gust` 0..1 (snow swirling in through the door). Marks: `in0` (-0.9,0,-3.4), `mat` (-0.75,0,-1.15). Lenses: p(0.35,1.15,2.9) l(-0.35,1.0,-1.4) f44; p(0.3,1.2,0.9) l(-0.5,1.15,-1.2) f36.

**room** (s04, s05, s08, s09, s10). The hero's own bedroom, evening, 4.6 x 4.2 m, back wall z = -2.1. Bed along the back left, long side to the lens, centre (-1.25, 0, -1.45), 2.0 x 1.1 m, mattress top 0.52, a
woven cover and pillow. Window (1.6 x 1.3 m, sill 0.9) in the back wall right of the bed with curtains, night snow, moonlight. Desk at (1.35, 0, -1.0), 1.3 x 0.65 m, top y 0.745, front to the lens, a chair behind it
(`deskSeat` (1.35, 0, -1.55)), lamp, books, wall shelf. Open wardrobe at the right edge with hanging clothes. A football poster without real people or logos, string lights. A big rug centre (0.1, 0, 0.6), 2.6 x 1.7 m, with an
original Kazakh-style ornament (қошқар мүйіз motifs), calm in its middle so items read on it. Pendant lamp, floor lamp. State: `night` 0..1 (only bedside lamp + moon). Marks: `stand` (-0.35,0,-0.1), `bag` (0.35,0,0.35),
`bedEdge` (-1.1,0,-0.82), `deskSeat`, `deskTop` (1.35,0.745,-1.0), `layRug` (0.15,0.012,0.7), `layBed` (-1.25,0.55,-1.45). The desk top and the bed cover must look good from straight above.
Lenses: p(0.2,1.25,3.4) l(-0.1,0.95,-0.8) f44; flat-lays from above: p(lay + (0,1.6,0.5)) l(lay) f40.

**bath** (s05). Seen from where the mirror hangs: p(0,1.42,1.25) l(0,1.38,-0.6) f40, the hero at `stand` (0.15,0,-0.25). Behind him, z = -1.7: sea-green and cream tiles, plaster above, a towel radiator with towels at the
right, a glass shower at the left with drops, a small window with night snow, plants, a shelf with rolled towels, two round lamps. At the lens (z about 0.8, y 0.86) the counter edge with a tap, a cup with brushes, a soap
bottle and a plant, all soft. A little steam.

**turf** (s06). Indoor hall 24 x 14 x 7 m: artificial turf with visible blades (darker and lighter mown bands, white lines, rubber crumb), goal 3 x 2 m with a real diamond net at (3.4, 0, -2.2), its mouth turned toward (-1, 0, 0.55).
Walls: timber boards to 1.2 m, light cladding above, high windows with blue dusk and snow, roof trusses, bright LED lamps in a row with glow, side netting, a bench with bibs, a sign «ФУТБОЛ ЗАЛЫ». State: `netU` 0..1 bulge amount,
`netX`,`netY` its place in goal coordinates. Marks: `spot` (-1.5,0,-0.3), `ball` (-0.85,0.11,-0.35), `topCorner` (inside the goal's upper far corner), `behind` (a lens place 1.3 m behind the net), `spot2` (4.5 m in front of the goal
mouth), `layTurf` (-0.2,0.0,2.4). Lenses: p(0.4,0.85,5.2) l(0.7,1.05,-1.0) f42; through the net from `behind`.

**lecture** (s07, s08). The cottage's big living room set up for talks, 9 x 7 m, ceiling 3 m with beams, back wall z = -3.3: a wide window with snowy spruces at dusk in the middle and right, a stone fireplace with a live fire at x = -2.6
(`fire` flicker from s.t), an armchair facing it at `armchair` (-2.4,0,-1.7), bookshelves, string lights. Three rows of five wooden chairs facing +z, front row z = -0.9, centre seat `seat` (0.9,0,-0.9). A timber pillar 0.34 m wide at
(-0.6, 0, 0.95), full height. A lectern with a microphone at (2.7,0,1.0), back to the lens, and a flip chart. Polished floor (mirror). A separate solid table at `layTable` (-3.2,0.75,0.6), 1.7 x 1.0 m top, handsome from above.
He walks along z = -0.1 from x = -3.4 to 0.9. Lenses: tracking p(x,1.25,3.1) l(x,1.05,-0.6) f40 for x -2.6..0.4; front row p(0.9,1.2,1.9) l(0.9,1.0,-0.9) f36; over the shoulder in the armchair toward the fire.

## Items (src/items/hygiene.ts, tech.ts, clothes.ts, football.ts, bag.ts), names as in timeline.json
Real sizes in metres. Hygiene: toothbrush 0.19 (bristles, two-colour rubber grip), toothpaste 0.17 (tube with crimped end and cap), towel folded 0.36x0.26x0.07 (terry pile, stripe border), shampoo 0.22x0.075 and gel 0.20x0.065 (different shapes,
pump and flip cap, labels «ШАМПУНЬ», «ДУШ ГЕЛІ»), razor 0.15, clipper 0.08, comb 0.18 (every tooth), dryer 0.24x0.22 (nozzle, grille, buttons, cord with plug). Tech: laptop 0.32x0.22 (open is `open` 0..1, closed in the flat-lay at 0),
tablet 0.25x0.18 (state `on`, `page` 0..1 turns a book page), phone 0.15x0.075 (state `on`, `pct`, `charge`), phoneStand, charger (brick, coiled cable, plug), plug (the cable end alone, trailing cable up), notebook 0.21x0.15 (elastic, ribbon), pen 0.14.
Clothes: tshirt, trousers, underwear (a small neat folded stack), socks (a pair, whole, ornament cuff), pyjama set folded, whiteShirt and checkShirt (folded, collar and buttons crisp, 0.38x0.30). Football: turfShoes (a pair, 0.29 each: rubber outsole with many small studs,
one shoe lying on its side to show them), thermal (long tight leggings laid flat, 0.95x0.40, warm grey, flat seams), jerseyShorts (sky-blue jersey with a gold number 10 and dark shorts, laid flat, about 0.75x0.95 together), footballSocks (long pair, striped cuff), ball 0.22,
slipper (one rubber slide). Cloth is soft relief with folds, seams and thickness, never a flat sticker. Bag: duffel 0.62x0.32x0.34, teal canvas, mustard webbing, a leather patch with a small ornament (no name), state `open` 0..1, `fill` 0..1 (clothes heaped inside), `zip` 0..1, `sq` 0..1 (sat on), `mess` 0..1 (a sleeve and a towel hanging out).

## The hero (src/hero)
Stocky, warm, easy-going young man. Big tousled wavy-curly near-black hair: high volume, wider than the head, single locks flicking out at the top and sides, a ragged fringe with a small V gap in the middle. Broad rounded-square face, full rosy cheeks, thick dark almost
straight brows, small friendly dark eyes, a hint of a nose, soft lips, visible ears, a small mole beside the mouth on the viewer's right. Skin a very light warm cream (#FDEFE2) so he belongs to the same species as the previous film. Limbs are outlined tubes (sleeves, trouser legs), hands small and
rounded, able to grip, point, spread and give a thumbs-up. Files: `head.ts` (hair, face, ears, back of the head) and `body.ts`, `outfits.ts`, `held.ts`, `pose.ts`, `index.ts` (everything else and the composition).
```ts
// head.ts   painted around the head centre: x right, y DOWN, in card units; the caller has already moved, tilted and scaled the canvas
drawHairBack(g, s: HeroSpec): void   drawHead(g, s: HeroSpec): void   drawHeadFromBehind(g, s: HeroSpec): void
// pose.ts
POSES: Record<string, Pose>          // the named key poses below
blend(a: Pose, b: Pose, u: number): Pose      handAt(p: Pose, side: 'L'|'R'): V2    // card units, for placing 3D props at a hand
run(ph: number, dir: 1|-1, k=1): Pose         walk(ph: number, dir: 1|-1, k=1): Pose      // ph in steps, pure
// index.ts
drawHero(s: Partial<HeroSpec>): HTMLCanvasElement     // CARD.W*res x CARD.H*res, transparent, cached for the last few specs
heroKey(s): string      base(o?: Partial<HeroSpec>): HeroSpec    // a full spec from a partial one
```
Key poses: stand, relaxed, pant (hands on knees), bagLook (bending over, looking down into a bag held open), sigh (shoulders down, arms hanging), hopeful (hands together), rubHands, clap, thumbUp, bootOff (one knee up, both hands at the boot), toeShow (one foot forward on its heel),
dry (dryer in the viewer's-left hand, pointed at the hair), sweep (the other hand in the hair, front), kickReady, kickBack, kickHit (leg out to the viewer's right), lookFoot, armsUp, fistPump, sitChair, sitProud, sitWrite, sitDesk, sitBed, stretch, hugPillow, sitBag, zipPull, bagShoulder.
Motion style: still between actions (only a 1-unit breath and blinks), a slow wind-up, a fast move of 3-7 frames, then a hold; no overshoot, no wobble.

## Captions (src/overlay)
`drawOverlay(g, seg, f, proj, W, H)`: paints everything in `caps` and `drops` of a segment at 1920x1080. See the overlay brief given to its owner.

## Sound (tools/audio)
`python3 tools/audio/mix.py` reads `src/timeline.json` and writes `out/audio/<seg>.wav` (48 kHz stereo, each clip on its own at about -16 LUFS, true peak under -1 dBTP), as long as the segment plus a 1.6 s tail that lands a chord and rings out.

## The PDF
`out/Кампқа қалай дайындаламыз.pdf`: 11 pages, one high-resolution still per slide; page 10's checklist is real form fields (edit, add, tick).
```
node tools/pdf_stills.mjs                  # out/pdf/p01.jpg ... (or name pages: p02 p10)
python3 tools/build_pdf.py                 # needs pip install pypdf pillow fonttools brotli (pypdfium2 for the typing test)
python3 tools/build_pdf.py --check
```
`src/pdf_pages.json` is the page list: each page is a slide's last frame; `caps` replaces its captions, `add` adds notes, `cam` moves the lens,
`blankRows` is the number of empty lines per checklist section. The list's texts come from `src/timeline.json`.
The fonts' resource names `/Wingdings`, `/Wingdings2` are deliberate (see the comment in build_pdf.py): do not rename them.
