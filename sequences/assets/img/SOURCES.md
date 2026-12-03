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
