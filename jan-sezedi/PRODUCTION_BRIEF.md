# Production brief: «Жан сезеді» (v4 method)

Remake of the earlier three.js short in the locked look (master-animated-shorts). 65 s, 1080x1920, 30 fps, **no voice** (on-screen Kazakh
narration revealed word by word, comic speech bubbles, a pre-built sound mix in `public/mix.wav`). Story and script: `STORY.md`; the
camera / acting / overlay contract: `CHOREO.md`; every time: `src/timeline.json`; every place: `src/layout.ts`.

---

## 0. Standing instructions (always on, every short)

| # | Instruction | Done? | Where it shows |
|---|---|---|---|
| 1 | Objects as close as possible to the originals | [x] | Almaty-style 9-storey panel block, 5-storey shops, KZ police car, Gazelle ambulance, Lada, hospital corridor (SETS.md) |
| 2 | Inspiration taken from the web (real references) | [x] | STORY.md "References"; SETS.md set sheets |
| 3 | Built with three.js (Remotion + r3f), time taken (still-review rounds) | [x] | section 5, rounds a, r1, r2, r3 ... |
| 4 | Detailed object renders | [x] | the phone in the S6 macro (rounded box, glass, rim, big mitten), the cloth sheet, vehicles |
| 5 | Sky, trees and relevant objects properly rendered | [x] | world.tsx sky palettes (night, soul, dawn, predawn), poplars/elms, lamps, wires |
| 6 | Additional details in the background | [x] | wires, far blocks, TV tower, shops, steam from the manhole, leaves, fog sprites |
| 7 | Depth of field, always | [x] | `ap`/`fd` on every key (section 4); the subject is always the sharp plane |
| 8 | Proper textures on every object | [x] | citytex.ts (panels, asphalt, kerbs, glass, signs), cloth weave, phone screen canvas |

Extra instructions from the user for this short:
- Remake of the earlier «Жан сезеді» video, no voice, text on screen, about 65 s, default (no channel / no host).
- **Named exception to "characters are dead still between actions":** the witness (Ерлан, W) trembles (see 2b). The shiver is the story.

---

## 1. Basics

- **Topic:** why a witness's knees shake while the police stay calm: stress reaction + habituation, with the folk belief of Әзірейіл («Айтуларынша…») as the frame.
- **Story type / length:** Type B (inside the system, "you"), 65.0 s, 23 shots.
- **Era, place, season:** now, a Soviet microdistrict street in Almaty after rain, late autumn night; hospital corridor; pink dawn.
- **Voice:** none. Sound is synthesised (`tools/mix_jan.py` -> `public/mix.wav`, read from `timeline.json`).
- **Project folder:** `jan-sezedi/`; renders in `jan-sezedi/out/`.
- **Output file:** `JanSezedi_novoice_v<N>.mp4`.

---

## 2. Hero objects

See SETS.md and the world coder's brief for the street. The choreography layer adds:

| Object | Parts | Materials / textures | Notes |
|---|---|---|---|
| Phone (S6) | rounded box 0.072 x 0.152 x 0.008 (extruded, bevelled), a thin metal rim, black glass, an emissive screen texture drawn per frame (dial pad -> «1», «10», «103» with a ripple on the pressed key -> call screen «103 / Жедел жәрдем / Қоңырау шалынуда…» + timer), a big dark mitten (palm blob, quilted navy puffer sleeve, four fingertips, a thumb that presses the key) | `liveTex` canvas (Inter 800/900), line colour #160C0E like the cards | the lens is 0.40 m from it; the screen is also a fill light (#9FD8FF) on C |
| White sheet (S22, S1-S2) | Verlet cloth 18 x 26 particles, 1.3 x 1.9 m, held by the long edge | white cotton `#F4F2EA`, canvas weave texture, double sided, rough 0.9, casts and receives shadows | pinned to M1's and M2's mittens (`handWorld`) from 57.2 to 58.3, falls, drapes over 5 ellipsoids that follow the body card, settled by 59.6 |
| Body (D) | the D card laid flat, raised 3 cm, tipped 0.2 rad (feet end up), the head end behind the bench legs; a dark glossy pool decal | `charTexture(D)` on a standard material, `#2A0A10` pool | the face is never shown |
| Soul orbs | additive core + halo + expanding thump ring sprites at each person's chest | `glowTex`, ring canvas | gold -> icy blue -> violet-red by Z's closeness; double thump; the orb is also a card fill light |
| Әзірейіл (Z) | card at `Z_SCALE` 1.75, fog wisps behind the hem (`Smoke`, dark #20283A) | charTexture(Z), fades in over 0.6 s | glides on the road side x = -3.6, no leg scissor, 0.02 m hood sway every 1.4 s |

### 2b. Tremble (the story's exception to "dead still")

`tremble` 1.0 in S1, S2, S10, S11 (between hits), S12; 0.6 in S5, S9, S13, S22 (0.5), 0.8-1.0 in S14-S17 (1.0 as Z passes), 0.7 in S23;
Wo, O, C 0.35 x closeness when Z passes; R 1.0; M1 0.25; police 0. `tremT = t` (a pure function of time). All other actors are dead still
between actions (breathing 1 px, blinks; the blinks are off in the frozen soul world 34.6-56.0).

---

## 3. Sets

| Set | Shots | Set sheet filled in | Realism effects ticked | Passed the check |
|---|---|---|---|---|
| A street (night, strobe, soul, dawn, predawn) | S1-S18, S20-S23 | SETS.md | mirror floors, fog, wires, steam, leaves, window and lamp deaths | yes (stills) |
| B hospital corridor | S19 | SETS.md | fluorescent tubes, lino mirror, flicker tube | yes (stills) |

---

## 4. Shot list with camera and depth of field

`f` = vertical fov, `ap` aperture, `fd` focus distance (m). Every shot has a drift (nothing is static).

| # | Time | Words / event | Camera start -> end (position -> look) | f | fd | ap | Light (visible source) |
|---|---|---|---|---|---|---|---|
| 1 | 0-2.8 | N «Неге адам көз алдыңда қайтыс болғанда,» | W CU from his front-right, push 0.5 m, Dutch 0.06 rad | 42 -> 40 | on W | 16 | sodium lamp behind-left rim; the police bars (red/blue) and the settled sheet soft behind (flash-forward, story time 60.5 + t) |
| 2 | 2.8-5.4 | N «денең қалтырап, аяқ-қолың дірілдейді?» | 0.3 m over the asphalt edge, W's knees and sneakers, slide 0.45 m | 50 | on W | 14 | the lamp mirrored in the puddle |
| 3 | 5.4-7.6 | streak 6.55-7.45 | low [-2,1.2,4] looking up the facade (y 17 -> 25.8), whip down after the dark streak | 70-74 | 22 -> 14 | 8 | lit windows, roof lamp |
| 4 | 7.6-8.0 | impact 7.62, white flash | the middle frame, 4-frame jolt | 62 | 9.5 | 9 | lamps, shop signs |
| 5 | 8.0-11.2 | everyone freezes | middle frame [-2,1.3,-3] -> [-2.2,1.25,-4.4] | 62 | 9.5 | 9 | 2 lamps, shop signs |
| 6 | 11.2-13.4 | taps 11.70 / 12.15 / 12.60, call 12.90 | macro, the phone 0.40 m from the lens, push 0.08 m | 46 | 0.40 -> 0.32 | 18 | the phone screen (+ a card fill on C) |
| 7 | 13.4-16.4 | B C 13.70-16.30 | medium on C from the facade side, orbit 10 deg, the pharmacy cross behind | 46 | on C | 12 | pharmacy cross |
| 8 | 16.4-19.0 | cars stop 17.6, doors 17.9 / 18.2 | high crane [3,9,6] -> [1.5,6.5,2] | 60 | 24 -> 20 | 8 | police bar (red/blue), ambulance bar |
| 9 | 19.0-24.0 | B P1 19.30-21.50, B P2 21.70-23.90 | two-shot, push 0.7 m, W soft behind between them | 44 | 7.2 -> 6.5 | 13 | lamp overhead, strobes rim |
| 10 | 24.0-26.2 | N «Ал оның тізесі тоқтамайды.» | legs CU from the road side, slide | 48 | on W | 14 | puddle lamp |
| 11 | 26.2-28.8 | fist hits 26.95, 27.75 | hip-level medium on W, 4-frame jolt on each hit | 48 | on W | 12 | lamp |
| 12 | 28.8-31.4 | B W 29.20-31.30 | face CU push-in | 40 | on W | 16 | lamp + strobe rim |
| 13 | 31.4-34.2 | B W 31.60-34.10 | over the shoulder: W big and soft at the left, P1/P2 + bench sharp | 52 | 6.0 -> 5.6 | 8 | lamps |
| 14 | 34.2-37.4 | lamps out 34.6-36.05, Z at 36.3 | slow push down the street behind the row | 58 | 20 | 8 | the dying lamps, then the last lamp L3 |
| 15 | 37.4-41.0 | N «Айтуларынша, жан алатын періште — Әзірейіл…» | low push, Z glides toward the lens from the far lamp | 56 | 30 -> 22 | 10 | the souls, the last lamp |
| 16 | 41.0-45.0 | Z passes Wo 41.8, O 42.9, C 44.0 | continue; the lens aims between Z and the person he passes | 56 | on target | 10 | the souls |
| 17 | 45.0-48.4 | Z passes W 46.2 | push-in on W's chest orb, then up to his face | 44 -> 40 | on W | 16 | W's orb |
| 18 | 48.4-50.6 | Z passes P2 49.0, P1 49.8 | low, from ahead of Z, P2 then P1, orbs steady | 54 | 10 -> 8.5 | 10 | the police orbs |
| 19 | 50.6-52.4 | Z passes R 51.4 | corridor push toward R under the «РЕАНИМАЦИЯ» sign | 58 | 11 -> 8.3 | 10 | fluorescent tubes (one flickers) |
| 20 | 52.4-54.2 | Z passes M1 53.2 | dawn: the ambulance with its rear doors open, M1, slow pan | 54 | 7.8 | 10 | pink dawn sky, low sun from behind |
| 21 | 54.2-56.0 | Z passes P1 55.0 | P1 medium, Z on the road side | 52 | 7.5 -> 6.8 | 12 | the last lamp, P1's orb |
| 22 | 56.0-61.0 | medics enter 56.0, lift 57.2, release 58.3, settled 59.6 | the middle frame again, drift 0.6 m | 62 | 9.5 | 9 | lamps back on, strobes |
| 23 | 61.0-65.0 | N «Ал сенің жаның әлі сезеді.» | W face CU push-in, Z far behind walking away | 40 -> 38 | on W | 16 | lamp + first dawn blue |

### Light plan

| Shot | Visible source | Set-up | Rim | Floor / metal reflection |
|---|---|---|---|---|
| 1-2, 4-5, 10-13, 22 | sodium lamps (+ the police bars in strobe) | night / strobe (hemi #3A48C0/#40307A, card amb #C0B4F0 0.14, level 0.75, moon #9FB4FF low) | 2.4 on the lamps, 0.8 moon | asphalt + puddles mirror the lamps; car paint reflects the probe |
| 3 | lit windows | night | none | - |
| 6 | the phone screen | night + a fill | screen fill, no rim | - |
| 7 | pharmacy cross | night | lamp | wet pavement |
| 8-9 | police/ambulance bars | strobe | red/blue rims alternate | wet road |
| 14-18, 21 | the last lamp + the orbs | soul (cold cyan-violet, thick fog) | 0.4 moon, orbs as fills | wet road |
| 19 | fluorescent tubes | corridor | none | lino mirror |
| 20 | dawn sky / low sun from behind | dawn | 1.4 | wet road |
| 23 | lamp + the first blue | predawn | 0.8 | wet road |

---

## 5. Still-review log

Render: `CAPTIONS=1 node tools/stills.mjs <round> <frames...>`, then `python3 tools/montage.py out.jpg 6 files...` (or `tools/sheet.py <prefix>`).
Checked each round: lens not blocked, faces whole, nothing crossing a face, bubbles inside the frame and clear of the narration band,
narration readable (Kazakh letters), lit side, one visible light, DOF, nobody inside cars / bench / poles / trees, feet on the ground.

| Round | Frames | Problems found | Fixes made |
|---|---|---|---|
| a | 0, 90, 200 | S1 head fills the frame; S2 framing too high; engine works end to end | S1 pulled back and aimed higher; S2 closer and lower |
| r1 | 70 frames: start / middle / end of every shot, captions on | head centre is 1.72 m (not 1.30) at SCALE 1.18, so every head-aimed key was low; S4/S5: Wo cut by the left edge, O hidden behind the lamp pole, the body hidden behind W; S6 phone screen black (hidden by the bevel), phone too big; S7 head fills the frame and the bubble covers the face; S9 pole next to P2; S11 head cut; S13 fine; S14 P1 huge at the left edge; S15-S18 the row stacked, Z hid people; S17 orb too big; S18 Z fills the frame at the end; S19 Z invisible in the corridor; S21 Z overlaps P1; S22 W cut at the right edge, the sheet dark, the body missing; S23 W cut at the left edge | head height constants (+0.4 m); Wo/W/C/O re-placed (u 0.26 / 0.55 / 0.58 / 0.85); phone screen z and distance; S7 farther and C moved off the facade; S9/S13 re-framed; soul row z-ordered and a camera that sees the row on the left; S18 from ahead of Z; orbs smaller; Z on the road side only; S21 camera between Z and P1; W moved to u 0.7 in S22; body plane origin raised (it was under the ground); sheet emissive; S23 framed 4.6 m away with Z visible on the right |
| r2 | 34 frames (S1, S2, S5-S7, S9, S11-S23) | S5 C hidden behind W (same u); the body plane was under the pavement (its head end sank: the origin must be the feet end raised, not the head end); phone/mitten planes wrote depth over a transparent rectangle (DOF showed a sharp band); S7 bubble tail inside the beanie and no room above the head; S13 P1/P2 behind the lamp pole; S14/S16 head cut at the left edge; Z invisible in the corridor (its dark robe counts as ink and the strong tubes blow it white); S22 M2 hidden behind W, police not visible | planes use `alphaTest` (no depth over empty texels); body origin = feet end raised by `bodyRise`; C/O moved (u 0.76 / 0.93); bubble anchor 2.5 m, tail 40 px; S7 camera farther with C moved to the road side; S13 camera moved off the pole line; S14 look turned left; S16 aim biased 0.9 m left; `LitCard` got `dark` (and `dim` = alpha) so Z can be dimmed in the corridor; S22 M2 and W re-spaced |
| r3 | 20 frames (S5-S7, S9, S13, S14, S16, S17, S19-S23) | Z now visible in the corridor (dark hooded ghost beside R); S22 police still hidden behind the medics; the body still a thin sliver from the 7 degree middle-frame camera; S20 Z cut at the left edge | S22 police moved to the far right kerb; body tilt 0.4 rad (the sheet colliders follow it); S20 camera aimed 0.7 m further left, Z on x 0.55 |
| r5-r7 | S3 whip frames 200 / 205 / 212 / 220, S11 hit 810, S22 lift 1716 / 1726 | the S3 streak was invisible (a black sprite on a dark facade); the hit and the lift read | streak = a black motion-blurred core with a pale additive air-trail halo, in front of the balconies; verified at 212 |
| r4 | 8 frames (S1, S5, S20, S22 x6) | the sheet lands as a white sheet next to M1 and M2 (reads); the body is a pale slanted strip (weak, see the report); S20 Z visible faint | accepted |

---

### Checks run (all CLEAN unless noted)

- `npx tsc --noEmit -p tsconfig.json`: clean.
- `node tools/run-ts.mjs tools/cam_check.ts`: 1950 frames, 0 with the lens inside the set (ground, facades, poles, trees, bench, cars, corridor shell).
- `node tools/run-ts.mjs tools/overlap_check.ts`: 6483 actor poses, CLEAN (feet on pavement 0.15 / road 0 / corridor 0; nobody inside a car, bench, pole, tree, the body or another person).
- `node tools/facecheck.mjs`: no leaks or frozen heads (the FLAPs are the bubble talkers: C, P1, P2, W).
- `node tools/audit.mjs` on S5, S9, S13, S22: see the report.
- Timing: `node tools/render_ranges.mjs t 600-629 1740-1769` (concurrency 3): S9 7.9 s/frame (including three cold tabs), S22 5.3 s/frame.

## 6. Sound

- [x] `node tools/dump_cues.mjs` -> `voice/cues.json` (cuts, anchors, `todOf`), `node tools/camspeed.mjs` -> `voice/cam_moves.json` (whooshes)
- [x] `python tools/mix_jan.py` -> `public/mix.wav` from `timeline.json` (effects-led, no voice, -14 LUFS target)
- The mix reads `src/timeline.json`; nothing in the picture depends on a voice take (`tools/make_words.mjs` only writes `voice/words.json` for a later one).

---

## 7. Delivery

- [ ] Rendered in the background to a new versioned MP4 (h264, crf 17, `--gl=angle`)
- [ ] Specs probed, loudness measured, frames sampled across the film
- [ ] `JanSezedi_novoice_v<N>_NOTES.md` written
