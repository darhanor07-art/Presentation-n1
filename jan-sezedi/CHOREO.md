# «Жан сезеді» — choreography, camera and overlays (contract for cues.ts / cast.ts / Scene.tsx / Video.tsx)

All times come from `src/timeline.json`; all positions from `src/layout.ts`. Card scale `SCALE = 1.18` (about 1.75 m
tall; head centre ≈ 1.30 m, chest ≈ 0.98 m above the feet). Cards always face the lens (billboards), so blocking is about
composition. Every shot: camera always moving (at least a slow drift), depth of field on (`ap` set per key), one visible light
source, the lead's face whole and never cut by the frame edge, nothing crossing a face, and the narration band (y 1150-1330)
kept free of important in-world text.

## Global systems
- **Story time.** `st(t)` = 60.5 for S1-S2 (flash-forward hook: cars parked with bars on, the white sheet settled over the
  body), otherwise `t`. World state (lamps, vehicles, sheet) reads `st(t)`; acting reads `t`.
- **Palettes** (`cues.ts` PALS, `todOf(n)` from `timeline.shots[n-1].pal`): `night` (LIGHT.md night: hemi #3A48C0/#1E1436
  0.5, card amb #C0B4F0 0.14, level 0.75, moonlight as the "sun": cold #9FB4FF, low intensity, from high behind-left so card
  shadows land on the pavement in frame); `strobe` = night + the police bar's red/blue as card lights (alternating, so rims
  flicker red/blue on faces); `soul` = cold cyan-violet, very low fill, thick ground fog (fog near 6, far 45, colour #1A2236),
  the soul orbs and the last lamp are the light; `corridor` = fluorescent #DFF4FF overhead, green-grey walls; `dawn` = pink
  #F2A08A horizon, #3A4E8C zenith, low sun from the far end, warm rim; `predawn` = night with the sky's horizon starting to
  go blue #3B5BA0 and lamps still on.
- **Trembling (W):** `tremble` key. 1.0 in S1, S2, S10, S11 (between hits), S12; 0.6 in S5, S9 (he is soft in the
  background), S13; 0.8 in S14-S17 (rising to 1.0 as Z passes him at zPass.W); 0.5 in S22; 0.7 in S23. 0 elsewhere. `tremT = t`.
  Other civilians: Wo, O, C tremble 0.35 when Z passes them (S16). R (rookie) 1.0 in S19, M1 0.25 in S20, police 0.
  This is the story's named exception to "dead still between actions" — log it in the brief.
- **Faces:** one strong mood per phrase, switched on one frame (beats()), held ≥ 8 frames, with a head tilt; mouths move
  only while that character's speech bubble is up (alternate the mood's mouth with 'o'/'open' about every 4-5 frames, closing
  on punctuation), otherwise still. Blinks come from lookmotion.
- **Soul orbs** (x-ray of the soul world): from `events.zAppears` (36.3) to the end of S21 (56.0), plus a faint one on W in
  S23 (opacity 0.25). Each visible person has an orb at the chest point (card centre x, about 0.98 m × scale up, 5 cm in
  front of the card toward the lens): an additive glow sprite (core + halo, `gm()`), radius about 0.11 m, colour by state:
  calm gold #FFE6A8. For a person with soulReact r > 0, closeness `c = exp(-((t - zPass[id]) / 1.05)^2 / 2)`: colour
  gold → icy blue #9FD8FF (c≈0.5) → violet-red #C04A8A (c≈1), flicker (fast deterministic noise in brightness, amount c·r), and
  the double thump scale 1 → 1.7 → 1.1 → 1.5 → 1 at each `tp + k·soulPeriod` (k −2..2; second beat +0.3 s at 0.7) scaled by
  c·r. A thin ring (additive circle that expands and fades over 0.4 s) on each thump with c·r > 0.25. Police/medic orbs
  (r = 0) stay steady gold with a slow 0.3 Hz breathing glow. The orb is also a card light (fill, its colour) for its owner when
  it is the strongest light in a soul shot.
- **Әзірейіл (Z):** card scale `Z_SCALE` 1.75, `zhood` + `robe`. Glides (no leg scissor visible, pos moves at 0.55 m/s,
  tiny 0.02 m sway of the hood every 1.4 s), always on the ROAD side of the row (x ≈ −3.4 to −3.6) so he never overlaps a
  card; fog wisps (Smoke, dark #20283A, low) trail behind his hem. A cold faint rim only. Path: appears under the last lamp
  L3 (layout LAMPS_L[3], z −52) at 36.3 (fades in over 0.6 s, no pop), walks toward +z so that he is level with each person's
  z exactly at their `zPass` time (interpolate z between those keys; before Wo use a straight approach from z −52). In S19-S21
  he passes the rookie / the medic / P1 at their zPass times in those places. In S23 he is far down the street (z −40 → −55)
  walking away into the fog, back view (spec.back), fading.
- **Body (D):** the D card (back view, dark coat) laid on the ground along z between BODY.z0 and z1: a plane rotated flat,
  raised 0.03 m, tipped 0.25 rad toward the S5/S22 camera so it reads; the head end hidden from the main angles by the bench
  legs and a pavement litter bin / the kerb. A small dark pool decal at POOL. From S1/S2 (st = 60.5) and from sheetSettled on,
  the sheet covers it.
- **The white sheet** (`src/cloth.ts`): Verlet cloth 26×18 particles, 1.9 × 1.3 m, white cotton #EFEEE8 with a soft weave
  (canvasTex), double-sided, MeshStandardMaterial rough 0.9, receives shadows. Fixed dt 1/120, structural + shear + bend
  constraints, 10 iterations, tiny wind, gravity, ground plane y = KERB_H with friction, colliders = 5 capsules/ellipsoids along
  the body (height ≤ 0.24 m). Pure function of t: cache the last state; if t goes backwards or jumps more than 2 s, re-simulate
  from `events.sheetLift` (the sheet before that is held folded by M2 = the 'sheetFolded' prop). Lift (57.2): M1 and M2 hold
  the two top corners (pinned to their mitten world positions, handWorld) on either side of the body, the sheet hangs and
  sways; they step to the body's sides and swing it up and over (58.0); release at 58.3; it falls and drapes, settled by 59.6.
  In st-mode (S1, S2) show the settled state (simulate once to 60.5 and cache). A little of the dark pool stays visible at the
  sheet's head edge.
- **Phone (S6/S7):** a 3D phone (rounded box 0.072 × 0.152 × 0.008, black glass, thin metal rim, camera bump) held in C's
  right mitten. Screen = emissive canvas texture (liveTex) drawn per frame: S6 dial pad (dark UI, big digits), the number
  field fills «1», «10», «103» on events.taps with a ripple on the pressed key; on callPress the call screen «103 / Жедел
  жәрдем / Қоңырау шалынуда…» with a timer 00:00 → 00:01. The screen is a light (fill, #9FD8FF, on C's mitten and face).
  For the S6 macro build a big mitten (dark rounded shape, same line colour/outline style as the cards, painted on a plane)
  holding the phone so the macro doesn't magnify the small card mitten; C's card is far behind, soft. S7: phone at the ear
  (`phoneEar` flag).
- **Bubbles** (Video.tsx overlay): white rounded box (radius 26, border 5 px #160C0E, Inter 800 44-48 px, line colour text;
  W's shouts: #FFF2D8 fill, Inter 900, text #A4410E, 52 px, a jagged outline), a tail pointing at the speaker's head. Anchor:
  project the speaker's head world point (card base + 1.55 m × scale) with the same camera as the frame (`camAt(t)`: build a
  THREE.PerspectiveCamera at p, lookAt l, fov f, roll r, aspect 9/16) and place the bubble above the head, clamped inside x
  60-1020 and y 150-900. Pop in over 3 frames (scale 0.85 → 1), out over 3 frames. Never over the narration band.
- **Narration** (Video.tsx): phrase reveal word by word: the phrase's words get start times spread across the first 70 % of
  [t0, t1] (proportional to word length, min 0.12 s apart); each word appears with a 2-frame scale-in 0.9 → 1 and stays; the
  whole phrase clears 0.25 s after t1 (fade over 3 frames). Inter 900, 66 px, white, 11 px black stroke (paint-order stroke),
  soft shadow, centred, max width 960, top of the first line at y 1150, max 2 lines (wrap by words). Quote marks «» are kept.
- **Flash (S4):** white overlay 7.60 → peak at 7.63 → fades by 8.00; a 4-frame camera jolt from impact (7.62).
- **Speed lines:** keep the existing SpeedLines (only when the camera moves > 8 m/s) — mount it.

## Shots (camera p → l in metres; f = vertical fov; ap/fd = DOF; "→" = end key)
| # | Camera | Who / acting |
|---|---|---|
| S1 0-2.8 | face CU of W: p ≈ W + [1.9, 1.25, 2.2] → slow push 0.5 m in, look at W's head, f 40, roll 0.06 (Dutch), ap 16, fd on W. Background beyond him: the facade and the settled white sheet + strobe colours, soft | W fear, tremble 1, eyes dart once at 1.6 (look −0.6) |
| S2 0-2.6 rel | 0.25 m above the asphalt edge of the pavement, 1.2 m from W's feet, looking at his shins/knees + sneakers; a puddle with the lamp's reflection in the foreground; slide 0.4 m sideways; f 50, ap 14 | W legs, tremble 1 (knees shiver, feet planted) |
| S3 5.4-7.6 | low at [−2, 1.2, 4] looking up BLOCK_A (look y 18 → 26 by 6.5), f 70, ap 8; at streak (6.55-7.45) a dark motion-blurred streak (a soft dark ellipse sprite, no figure) passes down the windows and the camera whips down after it (look y 26 → 1 by 7.55) | none |
| S4 7.6-8.0 | the MIDDLE FRAME wide (S5's start key), jolt | flash overlay |
| S5 8.0-11.2 | MIDDLE FRAME: p [−2.0, 1.3, −3.0] → [−2.2, 1.25, −4.4], l [−6.8, 1.0, −13.5], f 62, ap 9 | everyone just froze: Wo shock + handMouth at 8.05 (body follows 12 f later), O alarm, C worried (looks at D), W shock → fear, tremble 0.6 |
| S6 11.2-13.4 | macro over C's shoulder on the phone: p 0.32 m from the phone, f 46, ap 18 (phone sharp, street soft), push 0.08 m | big mitten taps on events.taps |
| S7 13.4-16.4 | medium on C (waist up), pharmacy cross glowing behind, slow orbit 10°, f 48, ap 12 | C worried, phoneEar, mouth talks with the bubble |
| S8 16.4-19.0 | high crane: p [3, 9, 6] → [1.5, 6.5, 2], l [−3, 0.5, −14], f 60, ap 8 | cars roll in (vehiclePose), P1/P2 appear from the police car doors at 18.2 and walk 2 steps |
| S9 19.0-24.0 | two-shot: P1 left, P2 right, W soft between them in the back: p ≈ between P1/P2 + [1.6, 1.35, 3.2] → push 0.6 m, f 44, ap 13, fd on P1 | P1 calm (talks 19.3-21.5), P2 focused writing in the notepad (talks 21.7-23.9), W tremble 0.6 soft |
| S10 24.0-26.2 | legs CU low like S2 but from the other side, f 48, ap 14 | W legs tremble 1 |
| S11 26.2-28.8 | hip-level medium on W's right side, f 46, ap 12 | W focused → fear: fistR; two hits on events.fist (wind-up 0.35 s back, 3-frame hit to the thigh, dead stop, hold), body flinch on each hit, 4-frame camera jolt on each hit |
| S12 28.8-31.4 | face CU push-in f 40, ap 16 | W fear; eyes dart to the police at 29.0 (look 0.8) then plead at 29.2 (bubble 1), tremble 1 |
| S13 31.4-34.2 | over-the-shoulder style: the camera beside and slightly behind W so he sits big and soft at the left frame edge (cards always face the lens, so his face stays visible; his eyes look toward the police), P1/P2 and the bench/body sharp in the middle distance, f 52, ap 10, fd on P1 | W plead (bubble 2), tremble 0.6; P1 glances (look) at 32.4 then back to the notepad, calm |
| S14 34.2-37.4 | slow push down the street from behind the row: p [−1.6, 1.5, −4] → [−1.8, 1.45, −7], l [−4.6, 2.5, −45], f 58, ap 8, fd 40 | everyone frozen (no blinks from 34.6 on); lamps die on lampsOut; Z fades in under L3 at 36.3 |
| S15 37.4-41.0 | low side track on the road side: p [−1.2, 0.9, −24] → [−1.2, 0.95, −16], l [−5.6, 1.2, −16 … −10], f 56, ap 10, fd on Z | all frozen with orbs; Z glides along x −3.5 |
| S16 41.0-45.0 | continue the track toward +z, slight push, f 54 | Wo, O, C orbs thump and change colour at their zPass |
| S17 45.0-48.4 | push-in on W's chest orb then up to his face: p W + [1.0, 1.0, 1.5] → W + [0.7, 1.25, 1.0], f 44 → 40, ap 16 | W fear, orb violet-red at 46.2, tremble rises to 1 |
| S18 48.4-50.6 | low track past P2 then P1 (road side), f 54, ap 10 | P1, P2 calm, orbs steady gold, no tremble; Z passes |
| S19 50.6-52.4 | corridor: push down the corridor toward R standing by «РЕАНИМАЦИЯ», f 58, ap 10 | R fear, tremble 1, orb flickers hard; Z glides past at 51.4 |
| S20 52.4-54.2 | dawn: the ambulance with rear doors open, M1 beside them, slow pan, f 54, ap 10 | M1 alarm (small), tremble 0.25, orb flickers a little at 53.2; Z passes (faint in dawn light) |
| S21 54.2-56.0 | back on the street (soul palette): P1 medium, f 48, ap 12 | P1 calm, orb steady; Z passes at 55.0; P1 doesn't even blink |
| S22 56.0-61.0 | MIDDLE FRAME exactly as S5 start → slow drift 0.6 m | M1, M2 walk in (steps), lift, cover (cloth), stand back; W tremble 0.5 at frame right; police calm |
| S23 61.0-65.0 | W face CU push-in, f 40, ap 16; Z far behind down the street walking away (back view, fading) | W fear → defeated (61.8), tremble 0.7, faint violet orb |

Cuts land between frames (cutAt). Fast moves (S3 whip, S7→S8) get a whoosh (the sound reads timeline cuts).
