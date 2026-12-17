# «Жан сезеді» — remake in the locked look (master-animated-shorts)

Remake of the earlier three.js short (branch `claude/funny-gauss-230o8z`, `soul-tremor/`, 82 s, stick-like 3D figures over
AI street plates, text on screen, no voice). Same story, same Kazakh lines (tightened), rebuilt in the skill's locked look:
flat-paint characters (draw.ts) in a real, lit 3D night street, camera always moving, cuts every 2.2-3.5 s.

## 0. brand.json (intake answered 2026-12-17)
No channel, no host, **no voiceover** (on-screen Kazakh text + synthesized sound), 1080x1920 at 30 fps, project in
`jan-sezedi/`, renders in `jan-sezedi/out/`. Render name: `JanSezedi_novoice_v<N>.mp4`.

Deviation from the skill, on purpose (no voice): narration is shown as **phrase text revealed word by word** (each word
appears on its time, the phrase stays until it ends), white Inter Black 66 px with an 11 px black stroke, top of the text at
about y 1150 (60 % down), max 2 lines. Dialogue is shown as comic **speech bubbles** anchored above the speaker's head.
Mouths move only while that character's bubble is up.

## 1. Topic check (belief story + real phenomenon, framed honestly)
- **What looks wrong:** a man falls from the 9th floor; the passer-by's knees shake so hard he can't stop them, while the
  police beside him stand calm, take notes and don't even cover the body. They look heartless.
- **The story's explanation (belief, not fact):** in Islamic tradition Әзірейіл is the angel who takes souls. The idea that
  the soul "senses his trace" and trembles is a folk belief. The script frames it as such: **«Айтуларынша…»** ("they say").
- **Real facts kept correct:** witnessing a sudden death triggers an acute stress reaction (adrenaline; trembling legs and
  hands are a known symptom). Repeated exposure blunts the reaction in police and paramedics (habituation). 103 is the
  ambulance number in Kazakhstan; 102 is police.
- **Invented for drama:** the people, the street, the fall, the dialogue, the hooded figure's look (faceless, no scythe), the
  glowing soul orbs and their colour change.

## 2. Hooks (three, pick one)
1. **«Неге адам көз алдыңда қайтыс болғанда, денең қалтырап, аяқ-қолың дірілдейді?»** (11 words) ← **picked**: the owner's
   own line, a specific body detail (legs and arms), no answer, makes a stranger ask "wait, why?".
2. «Көз алдыңда адам құласа, тізең дірілдейді. Ал қасыңдағы полиция тып-тыныш.» (formula B, contradiction)
3. «Бір кісі тоғызыншы қабаттан құлады. Бәрінің аяғы дірілдеді — екеуінен басқа.» (formula A)

## 3. Titles
1. Жан сезеді
2. Полицияның тізесі неге дірілдемейді
3. Көз алдыңдағы өлім және сенің тізең

## 4. Script — Type B (Inside the System, "you", present), 65 s
Text lines are exact (N = narration text, B = speech bubble). Times are the film's anchors (there is no voice take).

| # | Time (s) | Beat | Line |
|---|---|---|---|
| S1 | 0.00-2.80 | Hook A | N 0.30-2.75 «Неге адам көз алдыңда қайтыс болғанда,» |
| S2 | 2.80-5.40 | Hook B | N 2.90-5.30 «денең қалтырап, аяқ-қолың дірілдейді?» |
| S3 | 5.40-7.60 | Imagine: the building, something falls | — |
| S4 | 7.60-8.00 | Impact: white flash, thud | — |
| S5 | 8.00-11.20 | Everyone freezes | — |
| S6 | 11.20-13.40 | 1-0-3 dialled (phone insert) | (screen UI: «103», «Жедел жәрдем», «Қоңырау шалынуда…») |
| S7 | 13.40-16.40 | The call | B caller 13.70-16.30 «Алло, жедел жәрдем? Бір кісі биіктен құлап кетті!» |
| S8 | 16.40-19.00 | Police and ambulance arrive | — |
| S9 | 19.00-24.00 | Evidence 1: police are calm | B P1 19.30-21.50 «Тоғызыншы қабаттан құлапты.» · B P2 21.70-23.90 «Куәгерлерден түсініктеме аламыз.» |
| S10 | 24.00-26.20 | Evidence 2: his legs | N 24.20-26.10 «Ал оның тізесі тоқтамайды.» |
| S11 | 26.20-28.80 | Evidence 3: fist hits thigh, twice | — |
| S12 | 28.80-31.40 | He can't take it | B witness (orange) 29.20-31.30 «Сендер қалай уайымсыз тұрсыңдар?!» |
| S13 | 31.40-34.20 | Wrong way: they look heartless | B witness (orange) 31.60-34.10 «Тым құрығанда бетін жауып қойсаңдаршы!» |
| S14 | 34.20-37.40 | **TURN** (53 %), time cue | N 34.50-37.30 «Бірақ сол түні көшеде тағы біреу болған.» |
| S15 | 37.40-41.00 | Reveal 1 | N 37.60-40.90 «Айтуларынша, жан алатын періште — Әзірейіл…» |
| S16 | 41.00-45.00 | Reveal 2 | N 41.20-44.90 «…адамның қасынан өткенде, жан оның ізін сезеді.» |
| S17 | 45.00-48.40 | Reveal 3 | N 45.20-48.30 «“Маған келді ме?” деп қалтырайды.» |
| S18 | 48.40-50.60 | Police souls stay calm | N 48.60-50.50 «Ал полиция мен дәрігерлердің жаны…» |
| S19 | 50.60-52.40 | Rule of three: 1 | N 50.70-52.30 «1-ші рет — қалтырайды.» |
| S20 | 52.40-54.20 | Rule of three: 10 | N 52.50-54.10 «10-шы рет — сәл ғана.» |
| S21 | 54.20-56.00 | Rule of three: 100 | N 54.30-55.90 «100-ші рет — үйреніп кетеді.» |
| S22 | 56.00-61.00 | Return: the shroud | N 56.30-58.40 «Олар қатыгез емес.» · N 58.60-60.90 «Олардың жаны жай ғана үйреніп кеткен.» |
| S23 | 61.00-65.00 | Closer, hard stop | N 61.30-64.30 «Ал сенің жаның әлі сезеді.» |

Closer: 5 words, no call to action, no end card; the last word lands 0.7 s before the end.

## 5. Voiceover
None (owner's choice). Everything is timed to the text anchors above; a voice take can be added later by replacing the anchors.

## 6. Character cards (one body plan; only costumes change; line #160C0E, head #FCF9F4)
| Who | Role | Hero marker | Costume (layered) | Body / accent | Head | Default → signature |
|---|---|---|---|---|---|---|
| ЕРЛАН (W) | witness, the hero | **mustard hoodie** | mustard hoodie (#E0A21E) with kangaroo pocket, drawstrings, ribbed cuffs, hood down; dark-indigo jeans (#2B3550) with seams; white sneakers | #E0A21E / #2B3550 | egg, short black hair | alarm → fear (ring eyes, squiggle mouth, sweat drop) |
| НҰРЛАН (C) | caller | black beanie | quilted navy puffer (#2A3346) with horizontal quilt lines and zip; jeans; black beanie | #2A3346 / #111 | wide bean | worried → gulp |
| АЙГҮЛ (Wo) | woman bystander | red ornament scarf | long belted beige coat (#C9B08C), red scarf with a white rams-horn (қошқар мүйіз) border (#B0303A), long dark hair, small earrings | #C9B08C / #B0303A | rounded square | alarm → shock (hand over mouth) |
| СЕРІК АТА (O) | old man | flat cap | grey wool coat (#6E6A66) with buttons, scarf, flat cap (#4A4440), white mustache | #6E6A66 / #4A4440 | egg | defeated → alarm |
| P1 | police sergeant | **lime vest** | dark-blue jacket (#1E2A4A), lime high-vis vest (#C8E03A) with two silver reflective bands and «ПОЛИЦИЯ» on the back, dark-blue trousers, black boots, dark-blue peaked cap with a light-blue band and a round gold badge, shoulder radio | #1E2A4A / #C8E03A | wide bean, black mustache | calm → focused |
| P2 | police officer | lime vest | as P1, no mustache; notepad and pen in hand | #1E2A4A / #C8E03A | rounded square | calm → focused |
| ROOKIE (R) | young policeman (S19 only) | lime vest | as P2, younger, cap a little big | — | egg | fear |
| M1, M2 | paramedics | teal + red cross | teal jackets (#1F7F86) with white reflective stripes and a red-cross patch, dark trousers, M2 carries the folded white sheet | #1F7F86 / #E23B3B | wide bean / egg | calm → tender |
| ДЕНЕ (D) | the deceased | — | dark coat, lying on the pavement; the face is never shown (turned away, hidden by the kerb/bench); only shoes, legs and the coat read | #22202A | — | — |
| ӘЗІРЕЙІЛ (Z) | the hooded figure | no face | tall (1.5 x a person), charcoal-violet hooded robe (#15101C) with long folds, a deep hood with darkness inside (no face, no eyes), sleeves covering the hands, hem fading into ground fog; **no scythe** | #15101C | — | — |

Soul orbs (x-ray world only): calm gold #FFE6A8; when Әзірейіл is near a civilian: icy blue #9FD8FF → violet-red #C04A8A at the
closest point, with a double thump (scale 1 → 1.7 → 1.1 → 1.5 → 1). Police and medics stay steady gold.

## 7. World bible
**Set A, the street (most shots).** A Soviet microdistrict street at night after rain, Almaty-style. Left side: a 9-storey
large-panel residential block (ceramsite concrete panels with visible joints, rows of glazed-in balconies, some with a
rams-horn ornament panel, warm and cold lit windows, a door canopy, a bench, a bus-stop shelter). Right side: a 5-storey block
with ground-floor shops: «ДӘРІХАНА» (green cross sign), «АЗЫҚ-ТҮЛІК», «ДӘМХАНА». Wet asphalt road with lane marks, kerbs,
puddles that mirror the lamps, a pedestrian crossing, poplar and elm trees (late autumn, a few yellow leaves), parked Lada,
overhead tram/trolley wires, sodium street lamps (warm #FFB060), far layers: more blocks, a TV tower on the hill, mountains as
dark silhouettes. Ground fog in the far distance.
**Set B, the hospital corridor (S19).** Tiled walls, linoleum floor with reflections, fluorescent tubes (cold #DFF4FF),
doors with signs «РЕАНИМАЦИЯ», «ҚАБЫЛДАУ БӨЛІМІ», a gurney, a chair row.
**Set C, the soul world** = Set A with its lamps dying (flicker, then out one by one), thick ground fog, a cold cyan-violet
palette; the soul orbs and a single far lamp are the only lights.

Palette and hue shift: amber sodium vs blue-violet fill (night) → red/blue strobes (arrival) → cold cyan-violet (soul world)
→ green-white fluorescent (corridor) → pink-orange dawn street (S20) → amber night again with the first blue of dawn in the
sky (return, closer).

## 8. Shot list
| # | Time | Visible light | Camera start → end | Out | Characters, faces | Gag / sign | Caption risk | Sound |
|---|---|---|---|---|---|---|---|---|
| S1 | 0-2.8 | sodium lamp behind-left (rim), strobes blur behind | face CU, slow push-in, Dutch 4° | cut | W fear, micro-tremble; behind him, soft: police lights and the white shroud (flash-forward) | — | text over chest, ok | heartbeat, low drone |
| S2 | 2.8-5.4 | lamp mirrored in a puddle | low at the asphalt, sneakers and knees trembling, slow slide right | cut | W legs | puddle mirror | text over knees | heartbeat |
| S3 | 5.4-7.6 | lit windows, roof lamp | low wide up the 9-storey facade, tilt up to the roof, then a fast tilt down after a dark streak | swoop | — | window lights, balcony ornament | none | wind, whoosh |
| S4 | 7.6-8.0 | — | white flash, 4-frame jolt on the street wide | cut | — | — | none | impact thud |
| S5 | 8.0-11.2 | 2 lamps, shop signs | MIDDLE FRAME wide (pavement level, 1.3 m), slow drift in | cut | Wo shock (hand to mouth), O alarm, C worried, W shock; D lying | «ДӘРІХАНА» | text none | city bed, heartbeat |
| S6 | 11.2-13.4 | phone screen | over-the-shoulder macro on the phone in C's mitten, push in | screen dive | C's mitten taps 1-0-3 | screen UI | none | DTMF 1,0,3, ringback |
| S7 | 13.4-16.4 | pharmacy cross | medium on C, phone at ear, slow orbit | cut | C worried, talking | green cross | bubble top | — |
| S8 | 16.4-19.0 | light bars | high crane down as police car + ambulance roll in | cut | P1, P2 step out | «ПОЛИЦИЯ», «103 ЖЕДЕЛ ЖӘРДЕМ» | none | siren, tyres on wet road, doors |
| S9 | 19.0-24.0 | lamp overhead, strobes rim | two-shot P1/P2, W trembling soft between them, slow push | cut | P1 calm talking, P2 writes | notepad | bubbles over heads | radio squelch, pen |
| S10 | 24.0-26.2 | puddle lamp | legs CU low, slide | cut | W legs trembling | — | text over knees | heartbeat up |
| S11 | 26.2-28.8 | lamp | hip-level medium, fist wind-up, hit, hit | cut | W focused → fear | — | none | 2 thuds |
| S12 | 28.8-31.4 | lamp + strobe rim | face CU push-in | cut | W fear → plead (eyes dart to police first) | — | bubble top | — |
| S13 | 31.4-34.2 | lamps | OTS behind W toward police and D | cut | W plead; P1 glance, calm | — | bubble top | — |
| S14 | 34.2-37.4 | lamps dying, one far lamp | slow push down the street | cut | everyone frozen; Z appears under the far lamp | — | text | lamp buzz-outs, drone |
| S15 | 37.4-41.0 | soul orbs | low side track along the row | — | all frozen; Z walks slowly | — | text | deep wind |
| S16 | 41.0-45.0 | soul orbs | continue track, slight push | cut | civilian orbs beat and shift colour | — | text | soul double thumps |
| S17 | 45.0-48.4 | W's orb | push-in on W's chest to face | cut | W fear | — | text | thumps |
| S18 | 48.4-50.6 | police orbs | low track past P1, P2 | cut | P1, P2 still, orbs steady gold | — | text | drone |
| S19 | 50.6-52.4 | fluorescent tube | corridor, push | cut | R fear, orb flickers hard | «РЕАНИМАЦИЯ» | text | fluorescent hum, thump |
| S20 | 52.4-54.2 | dawn sky + ambulance | medic at ambulance doors, pan | cut | M1 alarm (small), orb flicker small | «103» | text | birds, far traffic |
| S21 | 54.2-56.0 | lamp | P1 here, orb steady | cut | P1 calm | — | text | — |
| S22 | 56.0-61.0 | lamps | MIDDLE FRAME (same camera as S5), slow drift | cut | M1, M2 lay the white sheet over D (cloth physics); W trembling | — | text | footsteps, cloth whoosh |
| S23 | 61.0-65.0 | lamp + first dawn | face CU push, Z far behind walking away into fog | end | W fear, orb faint violet through the hoodie | — | text | heartbeat fades, music low note |

## 9. Sound cue list (synthesized in Python, no voice; effects-led, about 11 LU bed rule)
city-night bed (traffic rumble, wind, far dog) 0-65 · heartbeat 0-5.4 and 24-31.4 · wind + whoosh 5.4-7.6 · impact 7.6 ·
DTMF 1/0/3 on the taps + ringback in S6 · siren 15.0-19.5 · tyres + 2 car doors in S8 · radio squelch 19.2 · fist thuds on the
two hits in S11 · lamp buzz-outs in S14 · deep drone and wind for Z 34.2-50.6 · soul double thumps synced to the beats ·
fluorescent hum S19 · birds S20 · footsteps + cloth whoosh S22 · music box (A minor, sparse) over hook, thinned at the turn,
back for the return, last low note at 64.3. Final: -14 LUFS integrated, true peak under -1 dBTP, effectively mono.

## 10. Honesty note
Real: acute stress reaction (trembling) when witnessing death; habituation in first responders; 103 = ambulance in
Kazakhstan. Belief, flagged in the script with «Айтуларынша»: Әзірейіл passing and the soul sensing him. Invented: every
person, the street, the fall, the dialogue, the hooded figure's design, the soul orbs. Not verified: the exact current KZ
police car livery and ambulance livery (built from general knowledge; see references).

## References (logged before modelling)
- 9-storey large-panel housing in southern Kazakhstan (ceramsite concrete panels, 5 or 9 storeys): https://wheki-dev.globalquakemodel.org/reports/report_32
- Almaty balconies: orderly rows, most glazed in: https://www.walkingalmaty.com/balcony-panels
- Blank panel end walls with visible joints: https://www.walkingalmaty.com/brandmauers
- Mould-made balcony panels with Kazakh ornament (rams' horn): https://new-east-archive.org/articles/show/4384/concrete-tapestries-tradition-yurt-Kazakhstan-Soviet-architecture
- KZ police uniform: dark-blue service cap, tunic, casual jacket, trousers, round chevron: https://adilet.zan.kz/eng/docs/V1900018485
- New KZ police uniform photos: https://www.nur.kz/society/1919384-kak-vyglyadit-novaya-politseyskaya-forma-pokazali-v-mvd-kazahstana/
- KZ police fleet: https://kolesa.kz/content/articles-archive/avtopark-policii-v-kazahstane-vchera-i-segodnya/
- KZ ambulances are domestic Gazelle vans: https://idfrk.kz/en/pr/news/116-domestic-ambulances-were-transferred-to-doctors-of-east-kazakhstan
- Almaty 103 service: https://informburo.kz/stati/skoraya-pomoshch-almaty-kak-obespechit-vracham-bezopasnost-i-na-chto-zhaluyutsya-brigady-103.html
