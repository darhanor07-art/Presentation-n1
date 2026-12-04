# assets/img - sources

Every image was drawn procedurally with code (Python, numpy, Pillow, cv2) using the vendored `claude-drawing` skill
library (`.claude/skills/claude-drawing/lib`). No image model was used. Scripts: `sequences/tools/draw_*.py`,
shared helper `sequences/tools/drawkit.py` (alpha export, paper fibres, halftone print). Run:
`PYTHONDONTWRITEBYTECODE=1 python3 sequences/tools/draw_<name>.py`. Cut-outs carry no baked drop shadow; no text.

| file | script | claude-drawing lib / style | seed | size | run time |
|---|---|---|---|---|---|
| paper-desk.webp | draw_paper_desk.py | papercut "kraft" recipe (mottle + fibres), periodic FFT noise so it tiles | 1 | 1024x1024 | ~3 s |
| magnifier.webp | draw_magnifier.py | newscollage `halftone` (45 deg dots) print on paper fibres, cut-out rim | 71 | 1201x1201 | ~6 s |
| folder.webp | draw_folder.py | papercut `Collage.piece` kraft/paper textures, crayon | 81 | 1300x948 | ~8 s |
| sunflower.webp, sunflower-spirals.json | draw_sunflower.py | newscollage `halftone` print; Vogel model (137.508 deg, r~sqrt(n), 1100 seeds, 34+34 petals) | 7 | 1497x1508 | ~12 s |
| rabbits.webp | draw_rabbits.py | papercut `Collage.piece` dark paper silhouettes (3 pairs) | 21 | 1500x343 | ~10 s |
| stairs-equal.webp | draw_stairs.py | papercut pieces; heights 2,5,8,11,14 (+3) | 31 | 1065x864 | ~10 s |
| stairs-growing.webp | draw_stairs.py | papercut pieces; heights 1,2,4,7,11,16,22 (+1,+2,+3...) | 32 | 1165x1091 | ~10 s |
| fold.webp | draw_fold.py | papercut pieces + crease/curl shading | 41 | 1215x1054 | ~5 s |
| zigzag.webp | draw_zigzag.py | papercut strips (red up +5, dark back -2) | 51 | 1435x686 | ~8 s |
| beads.webp | draw_beads.py | papercut spheres alternating red/near-black on a thread | 61 | 1500x393 | ~6 s |
| podium.webp | draw_podium.py | papercut blocks 2-1-3; digits drawn as stroke shapes (cv2), no fonts | 91 | 1500x816 | ~6 s |
| traffic-light.webp | draw_traffic_light.py | newscollage `halftone` shading on housing/lamps (red lit, others dim) | 101 | 569x1449 | ~4 s |

sunflower-spirals.json: `{width,height,cx,cy,seeds,spirals34[34],spirals55[55]}`, polylines in image pixel coords,
centre outwards (seeds n, n+34, ... and n, n+55, ...). Verified by overlaying the 34 and 55 families on the image.

## Grade 10 set (scripts: tools/draw_g10_objects.py, tools/draw_g10_pool.py, kit tools/g10kit.py; all halftone via newscollage.halftone, procedural, no letters)
| file | what | style / lib functions | seed | script |
|---|---|---|---|---|
| coins.webp | coin stacks + coin on edge | halftone + red layer, cut-out | 201 | draw_g10_objects.py |
| bank.webp | columned bank facade | halftone cut-out | 202 | draw_g10_objects.py |
| amphitheatre.webp | top view of amphitheatre rows | halftone, polar bands | 203 | draw_g10_objects.py |
| ball-bounce.webp | ball + dotted decaying bounces | halftone cut-out | 204 | draw_g10_objects.py |
| bacteria.webp | Petri dish with dividing cells | halftone cut-out | 205 | draw_g10_objects.py |
| chessboard.webp | perspective board with 1,2,4,8.. grains | halftone cut-out | 206 | draw_g10_objects.py |
| dominoes.webp | chain of falling dominoes | halftone cut-out | 207 | draw_g10_objects.py |
| nautilus.webp | nautilus shell section (log spiral) | halftone cut-out | 208 | draw_g10_objects.py |
| pinecone.webp | pine cone (golden-angle scales) | halftone cut-out | 209 | draw_g10_objects.py |
| pisa.webp | leaning tower (sheared warp) | halftone cut-out | 210 | draw_g10_objects.py |
| abacus.webp | abacus | halftone cut-out | 211 | draw_g10_objects.py |
| pocket-watch.webp | pocket watch with chain | halftone cut-out, digits via cv2 Hershey | 212 | draw_g10_objects.py |
| calculator.webp | calculator showing 121000 (7-seg) | halftone cut-out | 213 | draw_g10_objects.py |
| newsprint-1..4.webp | newspaper scraps: halftone photo blocks, text-bars, red box, torn edge | halftone + torn_mask | 311/322/333/344 | draw_g10_pool.py |
| graph-paper.webp | millimetre paper, 2^n curve + line | torn_mask | 301 | draw_g10_pool.py |
| map.webp | old map scrap, route, compass | noise coastlines, torn | 302 | draw_g10_pool.py |
| ledger.webp | ledger sheet with digits (Hershey script) | torn | 303 | draw_g10_pool.py |
| coffee-ring.webp | coffee stain (soft alpha) | noise ring | 304 | draw_g10_pool.py |
| kraft-strip.webp | kraft strips + tape + halftone band | halftone, jag_mask | 305 | draw_g10_pool.py |
| pascal-paper.webp | empty Pascal triangle cells on old paper | torn | 306 | draw_g10_pool.py |
| pencil.webp / paperclip.webp | foreground props | halftone cut-out | 307 / 310 | draw_g10_pool.py |
| ruler.webp | ruler with numeric scale | torn-free cut-out | 308 | draw_g10_pool.py |
| paper-sheet.webp / sticky-blank.webp | blank sheet / blank sticky note | paper_fibres | 309 / 311 | draw_g10_pool.py |

## physics7 props (grade 7 physics, `physics7/index.html`)

Drawn procedurally with `sequences/tools/draw_phys7.py` (halftone cut-outs via `g10kit`, no letters, no image model; Wikimedia was not used).
Run: `PYTHONDONTWRITEBYTECODE=1 python3 sequences/tools/draw_phys7.py [names...]`, then
`python3 sequences/tools/bake_variants.py apple earth ...` bakes the `v/<name>-sh|bl.webp` variants (no CSS filters at run time).

| file | object | style | seed | script |
|---|---|---|---|---|
| apple, earth, moon, jupiter, newton | apple, Earth, Moon, Jupiter, Newton portrait (silhouette in an oval) | halftone cut-out | 301-305 (script order) | draw_phys7.py |
| dynamometer, weight, block, puck, sled, wheel, wardrobe | spring dynamometer, 100 g weight, wooden block, puck, sled, wheel, wardrobe | halftone cut-out, wood grain | 306-312 | draw_phys7.py |
| sole, sole-worn, nail, bearing, sandpaper, pencils, tree, plumb, brake, gear-hot, ball, ice-sand | shoe sole (new / worn), nail, ball bearing, sandpaper, pencils, apple tree, plumb line, brake pad, hot gear, ball, ice + sand strips | halftone cut-out | 313-325 | draw_phys7.py |
