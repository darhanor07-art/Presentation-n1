# kvadrat8 v2: changes requested by the teacher (Нұрсұлтан)

This spec layers on PLAN.md. All earlier standing requirements still hold:
- one click = one line, kinetic text, a steady panel, the top-down → approach camera;
- blueprint with Берілгені / Табу керек / Шешуі, no stamp;
- Кеңес without answers;
- the «№» button, no title slide, crossfade, a single offline HTML;
- the master-animated-shorts look, re-implemented in our own code (never copy the skill's files).

The lesson is now **40 minutes**. Remove every mention of task duration (минут / мин) from the deck.

## 1. Slide order (still 20 slides, Іс k = slide k + 11, OFFSET 11)
| # | Kicker | Slide |
|---|---|---|
| 1 | ТОПҚА БӨЛУ | Топқа бөлінейік (unchanged) |
| 2 | ЕСКЕ ТҮСІРУ | Жылдам 6 (unchanged) |
| 3 | САБАҚ МАҚСАТЫ | Тақырып, 8.2.2.7, 3 descriptors (unchanged) |
| 4–6 | ЖАҢА ТАҚЫРЫП / АЛГОРИТМ | unchanged |
| 7 | — | **Мысал 1** «Жарамсыз түбір»: x⁴ + 2x² − 3 = 0 (the old Мысал 2, renumbered n = 1) |
| 8 | — | **Мысал 2** «Өрнекті алмастыру»: (x − 1)² − 2(x − 1) − 3 = 0 (new, see §2) |
| 9 | ЖҰПТЫҚ ЖҰМЫС | «Шешімді құрастыр»: **a cat states the rules** (§3) |
| 10 | ЖҰПТЫҚ ЖҰМЫС | Дескрипторлар + ұпай (§4) |
| 11 | ТОПТЫҚ ЖҰМЫС | «Математикалық детективтер» 🕵️: rules + overview of all 4 cases (§5) |
| 12–15 | ТОПТЫҚ ЖҰМЫС | **Іс №1–4**, one per cat group (§6) |
| 16 | ТОПТЫҚ ЖҰМЫС | Қорғау: дескрипторлар (§7) |
| 17 | ЖЕКЕ ЖҰМЫС | Жеке жұмыс + 3 descriptors (§8) |
| 18 | БАҒАЛАУ | «Сенің дискриминантың қандай?» + a button that opens the interactive board (§9, §11) |
| 19 | РЕФЛЕКСИЯ | Күн жүйесі (+ the same button) (§10) |
| 20 | ҮЙГЕ | Үй тапсырмасы (unchanged) |

The old Мысал 1 (x⁴ − 5x² + 4 = 0) is no longer an example. It stays only on slide 4 («Алмастыру идеясы»).

## 2. Examples (`src/data/problems.js` EXAMPLES, exactly two)
- **n 1** «Жарамсыз түбір» — the current Мысал 2 data, unchanged except n.
- **n 2** «Өрнекті алмастыру»
  - text: `{k:Теңдеуді} шеш: {x:(x − 1)² − 2(x − 1) − 3 = 0}. Мұнда {t:t = x − 1}. {q:x} неге тең?`
  - dano: `['(x − 1)² − 2(x − 1) − 3 = 0']`
  - naiti: `'x — ?'`
  - solution:
    - `'t = x − 1 (мұнда t кез келген сан!)'`
    - `'t² − 2t − 3 = 0, t₁ = 3, t₂ = −1'`
    - `'x − 1 = 3 ⇒ x = 4'`
    - `'x − 1 = −1 ⇒ x = 0 (t₂ = −1 жарайды!)'`
    - `'Жауабы: 0; 4'`
  - Equation tiles: `(x − 1)²`, `− 2(x − 1)`, `− 3`, `= 0`. The `(x − 1)` parts flip to violet `t`.
  - Cat acting, as a deliberate contrast with Мысал 1 where t < 0 is rejected: when t₂ = −1 appears, the cat first shows the shock face, then switches to the happy face («жарайды!»).

## 3. Slide 9: pair-work rules spoken by a cat
- **Never show** on this slide (panel or board):
  - the pair-work equations or the variant names А / Ә / Б;
  - «А қояды, Ә тексереді»;
  - any time.
- A big cat stands in the right foreground facing the viewer (pointing pose). The text panel is styled as a **comic speech bubble** whose tail points at the cat.
  - It must still open once at full size and stay steady.
  - The cat changes face per click: happy → thinking → wink → laugh.
- Lines (one per click):
  1. `Әр жұпқа {k:қағаз} беріледі — онда есеп берілген.`
  2. `Мақсат: шығару жолын {k:бірге ақылдасып} құрастыру.`
  3. `Қадамдарды {k:ретімен} жазыңдар: 1 — {k:айнымалы енгізу}, 2 — …`
  4. `Әрі қарай — {k:өздерің}! Бір-біріңе көмектесіңдер.`
- The 3D shows something fun **instead of equations**.
  - Two cats (a pair) take turns placing 5 big numbered blocks 1→5. Each block lands with a small squash and contact pool.
  - The blocks form a staircase to a gold star / trophy that sparkles when block 5 lands.
  - Block 1 may carry a tiny chalk label «айнымалы»; the others show «?».
  - The chalkboard has a chalk doodle (two thought bubbles / a light bulb and «1 → 2 → 3 → 4 → 5 → ★»). It has no equations.

## 4. Slide 10: pair-work descriptors and score
- Lines:
  1. `{k:Дескриптор}: жаңа айнымалы енгізеді;`
  2. `квадрат теңдеу құрып, {k:шешеді};`
  3. `{k:жарамсыз түбірді} алып тастайды;`
  4. `кері алмастыру жасап, {k:жауапты} жазады.`
  5. `Қатесіз — {k:3 ★★★}, бір түзетумен — {k:2 ★★}, көмекпен — {k:1 ★}.`
- Remove the «Б нұсқасы: t₂ = −2 …» line.
- Keep the podium scene (3/2/1 stars on top) with no equations.

## 5. Slide 11: «Математикалық детективтер» 🕵️
- Title: `Математикалық детективтер`. The 🕵️ may appear as a drawn magnifier icon; no emoji font is needed.
- Lines:
  1. `Әр топқа бір {k:«іс»} — шығарылған есеп.`
  2. `Шешімде {k:бір қате} жасырынған!`
  3. `1) {k:Қатені тап}. 2) Қай қадамда, {k:неге} кеткенін түсіндір.`
  4. `3) Есепті {k:дұрыс шығар}. 4) {k:Плакатта қорға}.`
  5. `Барлық істер — экранда.` On this click a full-screen **2×2 overview** opens.
- The overview is an HTML overlay over the scene. Each card shows:
  - the group cat avatar and group name;
  - `ІС №k`;
  - the equation;
  - the 5 numbered flawed-solution lines.
  - Text is at least 30 px at 1920×1080 and readable from the back of a class. This stays on screen while groups work.
- 3D: a detective corkboard with 4 case folders, pins and red strings. The 4 cats stand in front, each holding a **magnifying glass** prop. Keep their hero markers.

## 6. Slides 12–15: Іс №1–4 (new problem kind `case`)
- Data in `PROBLEMS`: `{ n, title, cat, text, sides, dano, naiti, case: [5 lines], hint: [...] }`.
- Header: `ІС №k`, with the subtitle `<group> тобы`.
- Condition (kinetic): `{k:Детективтер}, шешімде бір {k:қате} бар! {x:<equation>} теңдеуінің шешімін тексер. {q:Қате} қайда?`
- 3D:
  - The flawed solution is shown as 5 numbered paper notes pinned on a corkboard / easel, linked with red string, and readable when the camera has approached.
  - The group's cat holds a magnifier that slowly scans the notes.
  - **No note is highlighted or marked as wrong.**
- Blueprint panel:
  - `Берілгені:` the equation.
  - A new section `КҮДІКТІ ШЕШІМ:` with the 5 lines.
  - `Табу керек:` `қате қадам; дұрыс жауап`.
  - `Шешуі:` dashed blank lines.
  - `КЕҢЕС`: the hint.
- Exact content:

| Іс | cat | equation | case lines | hint |
|---|---|---|---|---|
| 1 | Батыр (0) | x⁴ − 10x² + 9 = 0 | 1) t = x², t ≥ 0 · 2) t² − 10t + 9 = 0 · 3) Виет: t₁ = 1, t₂ = 9 · 4) x² = 1 ⇒ x = 1;  x² = 9 ⇒ x = 3 · 5) Жауабы: 1; 3 | (−1)² және (−3)² неге тең? Тексеріп көр. |
| 2 | Күшті (1) | x⁴ + 3x² − 4 = 0 | 1) t = x², t ≥ 0 · 2) t² + 3t − 4 = 0 · 3) Виет: t₁ = 1, t₂ = −4 · 4) x² = 1 ⇒ x = ±1;  x² = −4 ⇒ x = ±2 · 5) Жауабы: ±1; ±2 | (±2)² = −4 бола ма? 1-қадамдағы шартты еске түсір. |
| 3 | Сәнқой (2) | x⁴ − 5x² − 36 = 0 | 1) t = x², t ≥ 0 · 2) t² − 5t − 36 = 0 · 3) D = 25 − 144 = −119 · 4) D < 0 ⇒ түбірі жоқ · 5) Жауабы: түбірі жоқ | c = −36. Онда −4ac неге тең? |
| 4 | Мерекелік (3) | (x + 3)² − (x + 3) − 2 = 0 | 1) t = x + 3, t ≥ 0 · 2) t² − t − 2 = 0 · 3) Виет: t₁ = 2, t₂ = −1 · 4) t₂ = −1 < 0 жарамайды; x + 3 = 2 ⇒ x = −1 · 5) Жауабы: −1 | t = x + 3 теріс бола ала ма? Мысалы, x = −5 болса? |

- The flawed solutions are shown **on purpose**.
- The error locations and the **correct answers must never appear** in src or the deck:
  - Іс 1: ±1; ±3
  - Іс 2: ±1, with t₂ = −4 rejected
  - Іс 3: D = 169, ±3
  - Іс 4: −4; −1
- Put leak strings for these into `answers/answers.json`. Scope the check to the case slides and slide 11, because '±3' legitimately appears on slide 2 (x² = 9 ⇒ x = ±3) and 'Жауабы: ±1' in Мысал 1. Choose leak strings that cannot match the flawed lines.
  - For example, use 'D = 169', '±1; ±3', 'x = −4', '−4; −1', '⇒ x = ±3' (case 3 only).
  - 'Жауабы: ±1' cannot be a leak string, because it is a prefix of the flawed line 'Жауабы: ±1; ±2'.

## 7. Slide 16: Қорғау — descriptors
- Lines:
  1. `{k:Дескриптор}: шешімдегі {k:қатені табады};`
  2. `қатенің {k:қай қадамда, неге} кеткенін түсіндіреді;`
  3. `есепті {k:дұрыс шығарады};`
  4. `{k:плакатта} шешімін түсінікті қорғайды.`
  5. `Топтар бірін-бірі бағалайды.`
- The board checklist shows the same 4 short items.

## 8. Slide 17: Жеке жұмыс
- Panel lines:
  1. `4 теңдеуді {k:өз бетіңше} шеш (4* — қосымша).`
  2. `{k:Дескриптор}: жаңа айнымалы енгізу арқылы квадрат теңдеуге келтіреді;`
  3. `квадрат теңдеуді шешіп, {k:түбірлерін} табады;`
  4. `алғашқы айнымалының {k:мәндерін} анықтайды.`
- The 4 equations stay on the board card. They are no longer duplicated in the panel.

## 9. Slide 18: Бағалау «Сенің дискриминантың қандай?»
- Lines:
  1. `{k:D > 0} — екі түбір: бәрін түсіндім!`
  2. `{k:D = 0} — бір түбір: түсіндім, бірақ сұрағым бар.`
  3. `{k:D < 0} — түбір жоқ: көмек керек.`
  4. `Тақтаға шығып, {k:өз деңгейіңді бас}!`
- 3D (replaces the sticker sheet): three glossy parabola tubes over an x-axis rail.
  - Green: crosses the axis at two glowing points.
  - Yellow: touches it at one point.
  - Red: floats above it.
  - Each parabola appears with its line. A cat hops onto the green one at the end.
- A large button at the bottom right, `Бағалау тақтасын ашу`, opens the app overlay (§11).

## 10. Slide 19: Күн жүйесі
- The first line becomes `Тақтаға шығып, өз {k:планетаңды} бас.` The rest stays.
- It has the same `Бағалау тақтасын ашу` button.

## 11. Interactive assessment board: `dist/bagalau.html` (separate file) + overlay in the deck
- **Why:** kids come up to the board, laptop, tablet or phone and tap themselves. It is fully offline and needs no server.
- **Code:** `src/bagalau/app.js` exports `mountBagalau(rootEl, { tex, standalone })`.
  - `src/bagalau/main.js` is the standalone entry: it mounts into `<body>`.
  - The deck imports `app.js` and mounts it lazily into a full-screen overlay div when the button is pressed.
    - It shares the deck's fonts and `window.__TEX`.
    - Close it with a big × (top right) or Esc.
    - While it is open, the deck **pauses rendering and ignores its keys**.
  - Scope the CSS under `.bg-app`.
  - `tools/build.mjs` also writes `dist/bagalau.html`, embedding:
    - the subset fonts;
    - only the textures it needs: sun, mercury, venus, earth, mars, jupiter, saturn.
- **Tech:** plain DOM / SVG / canvas 2D, no three.js. It must be smooth on weak school PCs and interactive boards in Chrome, Edge and Firefox.
  - Pointer events, targets ≥ 120 px at 1080p.
  - `touch-action: manipulation`, no text selection, no long-press menu, no network.
  - Responsive: 16:9 first, works down to 1024×768 and 768×1024.
- **Look:** consistent with the deck.
  - Lavender/violet palette, cream cards, grid-paper (math) background.
  - The same cats via `src/cats/paint.js`.
  - Stickers are mini full-body cats rendered to canvas, with a white die-cut border and a soft shadow, like real stickers.
- **Group selector** (top bar): 4 cat avatars with names. The choice is **sticky**, so a whole group comes up one after another and each child taps once. If no group is chosen, pulse the selector with «Алдымен тобыңды таңда».
- **Step 1** «Өзіңді бағала: сенің дискриминантың қандай?» — three big cards, each with a mini coordinate grid and an SVG parabola drawn in with a chalk-stroke animation:
  - green **D > 0**: 2 glowing roots, «Екі түбір де табылды! Бәрін түсіндім.»
  - yellow **D = 0**: 1 root, «Бір түбір: түсіндім, бірақ сұрағым бар.»
  - red **D < 0**: no root, «Түбір жоқ: әлі түсінбедім, көмек керек.»
  - Tapping a card makes the active group's sticker pop from the tap point and fall with a bounce into that card's stack. The count badge pops and a soft WebAudio "pop" plays (mute toggle).
- **Step 2** (optional, **default on**, toggle in settings) «Сабақ ұнады ма?» — a 2D solar system.
  - The Sun and 6 planets use the embedded textures, at fixed tappable positions on drawn orbits. Planets only spin gently and never move away from the finger.
  - Labels with meanings: Меркурий «Өте ұнады, бәрін түсіндім!», Венера «Ұнады, түсінікті», Жер «Жақсы, бірақ сұрағым бар», Марс «Қиындау болды», Юпитер «Көмек керек», Сатурн «Ұнамады, түсінбедім».
  - Tapping drops a sticker that clusters around that planet.
- **Flow:**
  - Step 1 tap → 0.6 s celebration → Step 2 (if enabled) → planet tap → toast «Келесі оқушы!» → back to Step 1.
  - Debounce 700 ms against double taps.
- **Нәтиже** screen:
  - Step-1 bars (green/yellow/red) with counts and stacked stickers.
  - Per-group table (4 groups × 3 levels).
  - A playful verdict, e.g. majority green → «Сыныптың дискриминанты оң: D > 0! Тамаша!»
  - Step-2 count per planet.
  - A «Басып шығару» button (print CSS).
- **Teacher controls** (small gear, top right):
  - undo the last tap;
  - reset all (confirm dialog with big Иә / Жоқ);
  - toggle step 2;
  - toggle sound;
  - full screen.
- **Persistence:** localStorage key `kvadrat8.bagalau.v1`, an array of `{ts, group, d, planet}`. Wrap in try/catch and fall back to memory.
- **Test:** `tools/check_bagalau.mjs` (Playwright) runs on both the standalone file and the overlay inside the deck. It must check:
  - select a group, tap each level and planet, counts are right;
  - undo, reset (confirm), reload keeps data;
  - results screen;
  - deck keys are ignored while the overlay is open, and Esc closes it;
  - zero console errors, zero network requests;
  - screenshots at 1920×1080, 1024×768 and 768×1024.

## 12. Printables (`printables.html` → `printables.pdf`)
1. Paper fallback of the D-scale: A4 landscape, three big columns (D > 0 / D = 0 / D < 0) with parabolas and sticker areas. This replaces the old per-stage sticker sheet.
2. «Күн жүйесі» poster (keep).
3. **Detective case cards**: A4 2×2 with cut lines. Each card has the cat, group name, `ІС №k`, the equation, the 5 flawed lines and «Қатені тап → түсіндір → дұрыс шығар → плакатта қорға». No answers.

## 13. Checks
- `check.mjs`: 20 slides, examples at 7–8, cases at 12–15, go-to keys (Shift+Enter k → k + 11), leak scope as in §6, font coverage, zero violations.
- `transitions.mjs`: update the panel-slide list.
- `check_bagalau.mjs`: as in §11.
- `shots.mjs`: all slides. Look at every shot.
