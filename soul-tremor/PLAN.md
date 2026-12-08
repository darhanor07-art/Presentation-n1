# «Жан сезеді» — vertical short (three.js → mp4)

Goal: a ~64 s vertical video (1080×1920, 30 fps, H.264 + synthesized audio) told with 3D stick-figures
over cinematic photo plates generated with Hugging Face FLUX.1-Krea (assets/bg_*.webp, 768×1344).
Structure the user asked for: HOOK question → INCIDENT → EXPLANATION (why) → RETURN to the middle frame → end.

## Look
- Plates: photographic, cold teal / amber night (assets/bg_building, bg_roof, bg_street, bg_police, bg_void, bg_corridor).
- People: 3D stick-figures (sphere head + capsule limbs, jointed rig), matte off-white with soft rim light,
  blob shadow on the ground. Roles: WITNESS (warm amber scarf/hoodie accent), POLICE ×2 (navy body + cap),
  MEDIC ×2 (white, red cross on chest), PASSERS-BY ×3 (grey), DECEASED (grey, lying).
- Death figure «Әзірейіл / смерть с косой»: tall black hooded cloak (no face, a void under the hood),
  scythe, edges catch a cold rim light, leaves a trail of dark smoke ("ізі").
- Soul: small glowing orb in each figure's chest, visible only in the EXPLANATION world; it trembles with fear.
- Big text: heavy condensed font with full Kazakh Cyrillic (ә ғ қ ң ө ұ ү һ і). While a big line is on screen
  the 3D scene behind it is blurred (gaussian, ramps 0 → ~14 px and back).
- Deceased: always shown blurred (screen-space blur mask around the body, censor-soft, not pixelated);
  a small amount of blood is visible as an effect drawn ON TOP of the blur (dark red pool slowly spreading
  with noisy edge + a few droplets at impact). Restrained, not gory.

## Timeline (seconds)
| # | t | Shot | Text (Kazakh, exact) |
|---|---|---|---|
| 1 HOOK | 0–7 | bg_street, close on WITNESS chest-up, hands trembling, heartbeat | BIG: «Неге адам көз алдыңда қайтыс болғанда» → «денең қатып, аяқ-қолың дірілдейді?» |
| 2a | 7–9.5 | bg_roof POV looking down, slow dizzy push-in, a figure's feet step to the parapet edge | — |
| 2b | 9.5–11.5 | bg_building wide, tiny figure falls from the roof (tumbling), camera tilts down with it | — |
| 2c | 11.5–12 | white flash + black, thud, camera shake | — |
| 2d | 12–16 | bg_street ground level: body lying (blurred), blood spreads; passers-by stop, one covers mouth, one phones (phone glow) | small caption: «Біреу 102 мен 103-ке қоңырау шалды.» |
| 2e | 16–22 | red/blue police light sweeps (bg_street tinted, later bg_police bokeh), ambulance arrives; POLICE ×2 chat casually near the body (speech bubbles); WITNESS's hands & knees shake, can't stop | bubbles: «Кеше матчты көрдің бе?» / «Иә, соңғы минутта гол соқты ғой.»; caption «Куәгердің аяқ-қолы дірілдеп, тоқтамайды.» |
| 2f MIDDLE FRAME | 22–27 | WITNESS faces the police, shouts; freeze-ish slow push; this composition is THE MIDDLE FRAME reused in #4 | BIG: «Сендер қалай бұлай тұрсыңдар?!» → «Тым құрығанда бетін жауып қойсаңдаршы!» |
| 3a WHY | 27–33 | desaturate & dissolve to the procedural fog void (shader fog, no plate — HF quota ran out); figures become silhouettes with glowing souls; the hooded figure walks in, smoke trail | BIG: «Себебі…» → «Жан алатын періште — Әзірейіл адамның қасынан өткенде…» |
| 3b | 33–40 | it passes the crowd; each soul flickers and trembles by distance; the witness's soul trembles most | «…жан оның ізін сезеді.» → «“Маған келіп тұр екен” деп қалтырайды.» |
| 3c | 40–48 | police (bg_police) & medics (bg_corridor): the figure passes 3 times with counters «1-ші рет», «10-шы рет», «100-ші рет»; tremble 1.0 → 0.45 → 0.08 | «Ал полиция мен дәрігерлердің жаны…» → «…мұндай жерлерде жүре-жүре бірте-бірте үйренеді.» |
| 4 RETURN | 48–60 | back to the exact MIDDLE FRAME (same camera); faint translucent hooded figure walks away into fog; witness still trembling; one policeman stops talking, takes off his jacket and covers the body's face | «Олар қатыгез емес.» → «Олардың жаны жай ғана үйреніп кеткен.» |
| END | 60–64 | slow fade; title card | BIG: «Ал сенің жаның әлі сезеді.» → small title «Жан сезеді» |

## Audio (synthesized, deterministic, no external files)
Low drone bed; heartbeat in HOOK and under the witness's tremor (#2e–2f, #4); wind on the roof; whoosh + impact
thud at 11.5 s; distant siren from 16 s; deep whoosh each time the hooded figure passes; soft swell under END.

## Acceptance
1. `soul-tremor/out/soul-tremor.mp4`: 1080×1920, 30 fps, ~64 s, with audio; `soul-tremor/index.html` plays it live (single file).
2. Deterministic: `window.__render(t)` draws the exact frame for time t (no unseeded randomness, no wall-clock).
3. All Kazakh text renders with correct glyphs (no tofu boxes); big text has the background blur behind it.
4. Body always blurred; blood visible but small; no gore.
5. Stills sheet `soul-tremor/stills/sheet.jpg` (one frame per shot) for review.
