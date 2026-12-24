# BEATS: one stroke

## Story

A line is struck. It runs, and what it leaves behind is the mark; what it carries ahead is the name. The viewer learns the rule on
the first letter (M, MUGALIM), sees it confirmed three times in one run (D, S, G) and is then shown that all of it was the logo.

Poster frame: 3.00 s, the end of the plate with S and G on the left, the four words large on the right.

## Units and geometry

Units: 1 unit = 1 px of the supplied PNG; origin = top-left corner of the plate's bounding box; y down. In the finished lockup
1 unit = `K` = 3.6 px, and the plate's edges and the baselines sit on whole pixels.

| Name | Value | Meaning |
|---|---|---|
| `W, H` | 866/K, 386/K | plate bounds |
| `AX, AY` | 41.0, 238/K | top-left cut: from (0, AY) to (AX, 0) |
| `QX, QY` | 107.6, 296/K | bottom-right cut: from (QX, H) to (W, QY) |
| `LX` | M 70.892, D 116.776, S 161.353, G 206.994 | centres of the big letters (outlines at scale 1) |
| `LB` | 257/K | their baseline |
| `TX, TB, TP` | 259.132, 60/K, 78/K | words: centre of the first cell, first baseline, line pitch |
| `TA, TL` | 13.108, 11.458 | advance of a cell; advance after an L |
| `SX, SY` | 0.283, 57/(56.4 K) | scale of the outlines in the words |
| `LW` | 1.17 | thickness of the line |

`top(x) = max(0, AY (1 - x/AX))`, `bot(x) = H` up to QX, then straight to QY at W. These are the line's two ends when it is at x.

## Motion (seconds; frame = 60 t)

`ph(t,a,b)` = progress clamped to 0..1. `go(p; a, b) = 1 - (1 - p^a)^b`. `sm` = smoothstep. `expo(p) = (1 - 2^(-10p)) / (1 - 2^-10)`.

| # | Time | Frames | What the viewer sees | Composition |
|---|---|---|---|---|
| 0 | 0.00-0.28 | 0-17 | The line is already being struck downward; it lands | one tall bar left of centre, empty board |
| 1 | 0.28-1.12 | 17-67 | It is dragged right, growing: the plate's first diagonal appears, chalk streaks close behind it; M comes out on the left side, MUGALIM on the right | plate left, word top right |
| 2 | 1.12-1.80 | 67-108 | Reading time; slow drift | same, at rest |
| 3 | 1.82-2.98 | 109-179 | One run with three pushes: D/DEVELOPMENT, S/SCHOLARSHIP, G/GROUP; the line lifts at the bottom | camera runs along with the line |
| 4 | 2.98-3.40 | 179-204 | The four words, large | poster |
| 5 | 3.40-4.36 | 204-262 | The camera draws back: the plate enters from the left, MDSG is complete | the whole mark |
| 6 | 4.36-6.50 | 262-390 | Nothing moves | lockup, bounds centred |

**The line's right edge `X(t)`**
- before 1.62: `LW + (103.5 - LW) go(ph(t,.28,1.12); 2, 3.2)`
- from 1.62: 103.5 plus the integral of a speed curve, scaled to end exactly at W at 3.10. Speed =
  `[.34 sm((t-1.83)/.16) sm((2.98-t)/.34) + 1.00 g(2.03,.080) + .98 g(2.28,.080) + 1.10 g(2.545,.105)] sm((t-1.82)/.09)`,
  `g(c,w) = exp(-((t-c)/w)^2)`; minus a wind-up of `1.7 exp(-((t-1.84)/.075)^2) sm((t-1.62)/.10)` units.
- lower end while it is struck (t < .21): `AY + (H-AY) (1 - (1-(t+.05)/.26)^4)`.

**Big letters** are holes in the plate, visible only left of `X - LW`. Each starts `d` units to the right of its place and slides
back: `x = LX + d (1 - expo(ph(t, T0, T0+.52)))`, d = M 20, D 17, S 16, G 16; T0 = the moment the line passes `LX - 17.7 + .45 d`.

**Words** are ink, visible only right of `X`, each moving as one piece and travelling with the line:
`offset = -(word width + gap) (1 - go(ph(t, T, T+D); 1.35, 4.6))`, gap = TX - W; T = .74, 1.985, 2.235, 2.49; D = .60, .60, .60, .58.

**Chalk** (streaks of the ground colour, only in the plate, only left of `X - LW`): 520 long and 1500 short lens-shaped slits with
fixed random places; each is as thick as `1 - age/tau`, age = time since the line passed that x; tau .10-.26 s and .035-.10 s.
A slit follows the line's own flow: it keeps its relative height between `top(x)` and `bot(x)`.

**Camera** `screen = (ox, oy) + k u`, smooth, a little ahead of the line, never copying its pushes:
- `a = go(ph(t,.20,1.02); 1.9, 3)`: k 17 to 7.5 (constant ratio); origin from (540.1, line centred on y 540) to (195, 138)
- `g(t)` = the run's progress `(X - 103.5)/(W - 103.5)` smoothed with a Gaussian (sigma .095 s), read .045 s early: origin to (-1136, 231)
- while the first word is read: 14 px drift to the left and 1.2 % closer, eased in and out
- `z = (1 + .014 sin^2(pi ph(t,2.90,3.66))) (3.6/7.5)^go(ph(t,3.40,4.36); 2.3, 3.6)` about the fixed screen point (1533.2, 454.1),
  which lands the plate's box exactly on (252, 347) at k = 3.6

Exposure: shutter .42, averaged in linear light, enough samples that neighbouring copies are at most 1.5 px apart.

## Sound (120 BPM; a beat is 30 frames)

Chalk is the line, piano is the words, the chord is the mark. No other effects; nothing but music after 3 s.
The chalk is a real one writing on a real board. Drags without a tap in them are joined into one long rub whose loudness follows
the line's speed; wherever a word starts, one whole stroke (its own tap and its own drag) lies on top.

| Time | Picture | Sound |
|---|---|---|
| 0.00 | the line lands on the board | chalk tap and short drag; low D |
| 0.30-1.05 | first stroke | the rub |
| 0.75 | M, MUGALIM | chalk stroke; piano A3 + D4 |
| 1.86-2.90 | the run | the rub |
| 2.00, 2.25, 2.50 | D, S, G | chalk stroke on each; piano F#4, A4, D5 |
| 2.60-4.00 | poster, pull-back | cellos and violins on A, rising; piano A4 at 3.50, D5 at 3.75 |
| 4.00 | the mark is whole | D major chord with F#5 on top, low D, strings; rings out, near silent in the last .4 s |

Mix: -14.5 LUFS integrated, true peak below -1 dBTP, 48 kHz stereo.

## Acceptance

1. The last frame is the logo: against the supplied PNG, rms difference of coverage at 422x138 at most 0.045.
2. Every word is a whole word while it moves and never leaves the frame (right-most ink at most 1890 px).
3. No run of more than 15 still frames before 4.3 s; frames 264-389 identical.
4. No stepped blur, no hairline between plate and line, no letter overlapping another.
5. Stream: H.264, yuv420p, BT.709 tagged, 60 fps constant, 390 frames, AAC 48 kHz stereo; loudness as above.
6. Understandable muted, and at 390 px width.
