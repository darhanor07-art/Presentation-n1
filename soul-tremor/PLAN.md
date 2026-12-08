# «Жан сезеді» — v3 plan (three.js → mp4)

v2 (stick-figures, 64 s) is committed and rendered. v3 is the user's revision:
expressive faces (eyes, brows, mouth → real mimicry), clothes on everyone, police talk about the
incident itself, a phone call to 103 (screen insert + phone-to-ear shot), a special soul beat that
changes colour when Death passes slowly (NOT for police / medics), a dedicated witness close-up
sequence (legs tremble → he punches his thigh with his fist → still shaking → he asks), the same
street from several camera angles, a white shroud (кебін) with cloth physics at the end, and the
hook word «қатып» replaced by «қалтырап».

Output stays: 1080×1920, 30 fps, H.264 + AAC, deterministic `window.__render(t)`, single-file
`index.html`, `out/soul-tremor.mp4` (≤ 40 MB), `stills/sheet.jpg`.

---------------------------------------------------------------------------------------------------
## 1. Characters — the most important part of v3

Style: stylized 3D people (big readable head, slender clothed body), NOT bare stick-figures any more.
Height ≈ 1.75 units; head radius ≈ 0.15 (big, so faces read in wide shots); thin neck of skin colour.
Use enough segments for close-ups (head/eyes 48×32 when a face fills > 25 % of the frame; LOD 24×16 otherwise).

### 1.1 Face rig (must hold a full-screen close-up)
Skin-tone head sphere (vary per person: #e0b896, #d2a37e, #c08c66), soft warm emissive (≈0.06) so it
does not go grey under the cold light. Parts, all children of a `face` group that can turn (yaw/pitch/roll):
- **Eyes (3D):** white sclera sphere r≈0.030 slightly sunk into the head; iris disc (dark brown #3b2418,
  r≈0.016) + black pupil (radius param `pupil` 0.4–1) + a small white emissive catch-light that stays at
  the upper-left of the iris. Eyeballs rotate to a look target (`lookX`, `lookY`, or `lookAt(Vector3)`).
- **Eyelids (3D):** upper and lower lids = partial spheres (skin colour, a dark lash line on the upper lid)
  slightly larger than the sclera, rotating to cover the eye. Params `lidUp` 0 (wide open) … 1 (closed),
  `lidLow` 0…0.5 (squint). Deterministic blinks: every 2.5–5 s per person (seeded), 0.12 s.
- **Eyebrows (3D):** short dark curved tube per side. Params `browUp` −1…1 (raise/lower whole brow),
  `browIn` −1…1 (+1 = inner ends up = worry/fear/sad, −1 = inner ends down = anger/focus), `browGap`.
- **Nose:** small elongated sphere, a touch darker; **ears:** two flattened spheres.
- **Mouth:** a face-decal (sphere patch just above the head surface, transparent CanvasTexture 256²,
  redrawn only when its params change). Params `open` 0…1, `smile` −1 (frown) … +1, `wide` 0.6…1.3,
  `round` 0…1 (O-shape), `teeth` 0…1, `quiver` 0…1 (lip tremble, deterministic). Draw lips (soft
  red-brown), dark mouth interior, upper-teeth strip, tongue when open > 0.5.
  The same decal can draw `sweat` (drop on the temple, slides down), `tear`, `blush`.
- **Talking:** `talk(t, text)` → procedural visemes from the syllables of the spoken Kazakh line
  (open/round alternate ≈ 7–8 syllables/s, closes on punctuation).
- **Expression presets** (blend between them with eases; per-shot keyframes):
  `neutral`, `calm` (lids .25, brows relaxed), `bored`, `focused` (brows −.4 in, mouth line),
  `shock` (browUp +1, lids 0, pupil .45, mouth open .55 round .8), `fear` (browIn +1, lids 0,
  pupil .4, mouth open .2, quiver .8, sweat), `plead/shout` (browIn +.8, mouth open .9 wide 1.2 teeth .7),
  `sad`, `worried-talk` (browIn +.6 + talking).
- Hair per person: hair cap (top sphere segment) + fringe / long hair (woman). Police: KZ peaked cap
  (crown, flat brim, blue band, badge). Medics: bare head or short hair.

### 1.2 Body, hands, clothes
- Rig as in v2 (nested joints: spine, neck, shoulder→elbow→wrist, hip→knee→ankle) driven by joint-angle
  poses + walk cycle + `tremble(amp)`; keep the v2 API where it fits.
- **Hands:** mitten hand = rounded palm box + 4 finger capsules that curl by `grip` 0 (open) … 1 (fist)
  + thumb. Needed for: fist punching the thigh, holding the phone, a hand over the mouth, holding the shroud.
- **Clothes (smooth low-poly, matte fabric, roughness .8):** jacket/coat torso shell (lathe, with collar
  and a zipper line), tapered sleeves + cuffs over the arms, trouser tubes over the legs, belt, shoes.
  - WITNESS — young man, mustard/amber hoodie (hood at the back), dark jeans, white sneakers, short black hair.
  - POLICE ×2 — dark navy jacket + lime high-vis vest with silver reflective stripes (slightly emissive),
    navy trousers, black boots, peaked cap. P1 has a shoulder radio, P2 a small notepad + pen.
  - MEDICS ×2 — blue-teal jackets with white/red reflective stripes and a red-cross patch, dark trousers;
    one carries the folded white shroud.
  - BYSTANDERS — woman (long beige coat, scarf, long dark hair), older man (grey coat, flat cap),
    CALLER (dark puffer jacket, jeans) who phones 103.
  - DECEASED — dark clothes, lying; always blurred (censor), small blood on top as in v2.

## 2. Phone call (CALLER)
- **Insert (screen shot):** close-up of his hand holding a phone (portrait) in front of the blurred
  street (st_close). Screen = emissive CanvasTexture: dial pad, digits «1», «0», «3» typed one by one
  (thumb taps), then the call screen «Жедел жәрдем» / «103» / «Қоңырау шалынуда…» with a 00:01 timer.
- **Phone to ear:** medium shot (st_side), he lifts the phone to his ear, `worried-talk` face, mouth
  talking; subtitle «Алло, жедел жәрдем? Бір кісі биіктен құлап кетті! Тезірек келіңіздерші!»

## 3. Police dialogue (about the incident, calm, professional; speech bubbles + mouths talking)
P1 «Тоғызыншы қабаттан құлапты.» → P2 «Куәгерлерден түсініктеме аламыз.» →
P1 «Тергеу тобына хабарладым, жиырма минутта келеді.» → P2 «Жарайды. Аумақты қоршап қояйық.»
Faces `calm`/`focused` (relaxed brows, normal blinks), P2 writes in the notepad.

## 4. Souls (explanation world)
Orb in the chest of every figure (as v2). Civilians (witness, bystanders, caller): when Death passes
slowly near them their soul does a special beat — a double thump (scale 1→1.7→1.1→1.5→1, a ring at
each thump), the colour shifts warm gold #ffe6a8 → icy blue #9fd8ff → violet-red #c04a8a at the closest
point, flickering, then slowly back. POLICE and MEDICS: steady soft gold, no colour change, almost no beat.
Include a push-in on the witness's chest so the beat + colour change read clearly. Audio heartbeat syncs
with the thumps.

## 5. Witness close-up sequence (new)
1. Legs CU (low angle, st_low): jeans knees + sneakers trembling hard, can't stop.
2. Fist CU (hip level, st_side): he clenches his fist and punches his thigh twice (impact jolt each time),
   the trembling continues; caption «Тоқтата алмайды.»
3. Face CU (st_facade/st_close): `fear` → eyes dart to the police → head turns to them → `plead/shout`;
   BIG text «Сендер қалай уайымсыз тұрсыңдар?!»
4. Back to the MIDDLE FRAME wide (st_main): BIG text «Тым құрығанда бетін жауып қойсаңдаршы!»

## 6. Shroud (кебін) with cloth physics — RETURN
Verlet cloth ≈ 28×20 particles, 1.9×1.2 units, white cotton (#efeee8, double-sided, soft shading).
Two medics walk in holding the top corners (pinned to their hands; the sheet hangs and sways while they
walk), lift it and swing it forward over the body, release the corners; the sheet falls and drapes over
the body colliders (spheres/capsules for head, torso, legs) and the ground (y = 0, friction), settles.
Fixed dt 1/120, structural + shear + bend constraints, ~12 iterations, tiny wind.
Deterministic: the sim starts at a fixed time; `render(t)` steps forward from a cached state, or
restarts from the sim start when t goes backwards (capture shards render out of order).
Once covered, the cloth itself is not blurred; a little blood stays visible at the edge.

## 7. Plates — the same street from several angles
Main incident street = bg_street, re-rendered with HF Qwen-Image-Edit-Angles (camera edit of the SAME
image): `assets/st_main` (clean 768×1344 of the original view → the MIDDLE FRAME), `st_side` (+45°),
`st_right` (−45°), `st_low` (worm's-eye, closer), `st_high` (bird's-eye), `st_close` (close-up),
`st_facade` (90°, shop windows). NOTE: HF ZeroGPU quota ran out after 2 camera edits, so only
`st_main` and `st_side` are true Qwen angle edits; `st_right` = mirrored st_side, `st_low`/`st_high`/
`st_close`/`st_facade` = crops of those two (all 768×1344 in assets/). Close-ups blur them anyway. Keep bg_building, bg_roof, bg_police, bg_corridor; void stays procedural.
Match each shot's camera horizon/ground to its plate (tune by eye with stills).

## 8. Timeline v3 (≈ 82 s)
| # | t (s) | Shot | Text (exact Kazakh) |
|---|---|---|---|
| 1 HOOK | 0–6.5 | WITNESS face CU (fear, quiver, sweat) over blurred st_close | BIG «Неге адам көз алдыңда қайтыс болғанда» → «денең қалтырап, аяқ-қолың дірілдейді?» |
| 2a | 6.5–9 | bg_roof vertigo (as v2) | — |
| 2b | 9–11 | bg_building fall (as v2, clothed figure) | — |
| 2c | 11–11.5 | white flash, thud, shake | — |
| 2d | 11.5–16 | st_main wide: body (blurred) + blood; bystanders stop: woman hand over mouth (`shock`), old man freezes, CALLER looks | — |
| 2e-1 | 16–18 | PHONE SCREEN insert, dialing 103 | (screen UI) |
| 2e-2 | 18–21.5 | st_side: CALLER phone to ear, worried-talk | subtitle «Алло, жедел жәрдем? Бір кісі биіктен құлап кетті! Тезірек келіңіздерші!» |
| 2f | 21.5–25 | st_high: police + ambulance lights arrive, police and medics walk in | — |
| 2g | 25–31 | st_right two-shot: POLICE talk calmly (4 bubbles), WITNESS trembling out of focus behind | bubbles §3 |
| 2h | 31–40 | WITNESS CUs: legs 31–33.5 (st_low), fist 33.5–36.5 (st_side), face 36.5–40 (st_facade) | caption «Тоқтата алмайды.»; BIG «Сендер қалай уайымсыз тұрсыңдар?!» |
| 2i MIDDLE | 40–44 | st_main wide, witness faces police | BIG «Тым құрығанда бетін жауып қойсаңдаршы!» |
| 3a | 44–50 | procedural void, Death enters slowly | BIG «Себебі…» → «Жан алатын періште — Әзірейіл адамның қасынан өткенде…» |
| 3b | 50–58 | slow pass by civilians: special soul beat + colour change; push-in on witness's soul; police souls steady | «…жан оның ізін сезеді.» → «“Маған келіп тұр екен” деп қалтырайды.» |
| 3c | 58–66 | police (bg_police) & medics (bg_corridor): passes «1-ші рет», «10-шы рет», «100-ші рет», tremble 1 → .45 → .08, no colour change | «Ал полиция мен дәрігерлердің жаны…» → «…мұндай жерлерде жүре-жүре бірте-бірте үйренеді.» |
| 4 RETURN | 66–78 | MIDDLE FRAME (st_main, same camera): medics cover the body with the shroud (cloth physics) 66–74; witness still trembling; faint Death walks away 74–78 | «Олар қатыгез емес.» → «Олардың жаны жай ғана үйреніп кеткен.» |
| END | 78–82 | fade, title | BIG «Ал сенің жаның әлі сезеді.» → «Жан сезеді» |

## 9. Audio additions
DTMF beeps 1-0-3 + ringback tone in 2e; two thigh-punch thuds in 2h; soul double-thump heartbeats synced
in 3b; cloth whoosh at the shroud release; everything else as v2, retimed to the v3 timeline.

## Acceptance
1. A face close-up looks finished: eyes with catch-lights that blink and look, brows and mouth clearly
   expressing fear / shock / calm; talking mouths move with the lines.
2. Everyone wears clothes that identify the role at a glance (police vest + cap, medic stripes + cross).
3. Phone screen shows 103 being dialled; the next shot shows the phone at the ear.
4. Witness CU sequence: legs tremble → fist hits thigh (twice) → still trembling → he asks.
5. Civilians' souls beat specially and change colour as Death passes; police / medics do not.
6. Shroud falls and drapes over the body with believable physics and settles.
7. Same street visibly seen from ≥ 4 different angles.
8. Hook reads «денең қалтырап, аяқ-қолың дірілдейді?». All Kazakh glyphs correct.
