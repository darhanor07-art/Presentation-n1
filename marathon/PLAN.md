# PLAN — «Үш ай Gold марафоны» (tracker + live 3D date palm)

Orchestrator: Opus. Context: Haiku (`context-scout`). Code: Sonnet (`coder`). Review: Opus.
Agents never commit or push.

## 0. Goal

A single-user web app published as a **claude.ai artifact (multi-file)** that:

1. Holds the **Gold** package norms of a 3-month marathon (Ережеп, Шағбан, Рамазан 1448 AH,
   10 Dec 2026 – 10 Mar 2027), taken exactly from the organiser's PDF (§2).
2. Shows **for each day how much to do** for every norm (adaptive target, §3) and lets the user
   **log what was done** (quick buttons, manual number, toggles, any past day, undo).
3. **Saves results** in the artifact `db` (cloud, private per user, synced across devices) with a
   localStorage cache/fallback (§4).
4. Has a **night cinematic gold** look in the spirit of motionsites.ai (dark, liquid-glass panels,
   italic serif display type, smooth motion) with a **live 3D date palm in the background**,
   modelled in **Blender 5.3 (bpy)** and rendered with **three.js**. Each norm grows **its own part
   of the palm** (§6), with a soft health signal when behind pace, and a scroll-driven camera that
   travels from the crown down to the roots.
5. Kazakh UI (Cyrillic incl. ә ғ қ ң ө ұ ү һ і).

Non-goals (user declined): tasbih counter, special-nights calendar, real-time day/night sky,
IELTS tracker, notifications.

## 1. Folder layout (new top-level `marathon/`)

```
marathon/
  PLAN.md               this file
  README.md             short Kazakh readme: what it is, how to run, how to rebuild assets
  index.html            the page (entry)
  css/app.css
  js/
    data.js             norms, months, parts, Juz 30 surahs, strings
    dates.js            local-date helpers (never toISOString for "today")
    logic.js            PURE functions: targets, pace, growth, health, stats, prizes (unit-tested)
    store.js            persistence: artifact db + localStorage cache, write queue, undo
    ui.js               DOM rendering + events for all sections, toasts, dialogs
    charts.js           SVG heatmap / bars (drawn at clientWidth, ResizeObserver)
    main.js             boot + orchestration (store → logic → ui → scene)
    scene/
      scene.js          createScene(): renderer, loop, quality tiers, public API (§6.6)
      sky.js            night sky shader (stars, milky way, moon, 99 golden stars, nur)
      ground.js         sand surface + soil cut-away box + water table
      palm.js           loads assets/palm.glb + assets/palm.json, growth/health, wind, pulses
      camera.js         scroll-driven camera rig + focus()
      post.js           bloom + vignette/grain + output
  vendor/three/         three@0.186.1 copied UNMODIFIED from npm (build/ + needed examples/jsm addons)
  assets/
    palm.glb            Blender export (meshopt compressed)
    palm.json           instance transforms + anchors + paths (three.js Y-up coordinates)
    poster.jpg          Cycles render, START state, hero framing (loading backdrop / no-WebGL fallback)
    goal.jpg            Cycles render, FULL state, full view crown→roots ("Мақсат" image)
  blender/
    build_palm.py       Blender 5.3 bpy script that builds everything in assets/
  tests/
    logic.test.mjs      node --test
    mock-claude.mjs     in-memory window.claude (db + user) injected by Playwright only
    shots.mjs           Playwright: screenshots + smoke checks
```

Rules from the artifact host (must follow):
- Own files load by relative path. Remote scripts only from cdnjs / cdn.jsdelivr.net/npm / unpkg;
  fonts via fonts.googleapis.com. **We vendor three.js** (jsdelivr is blocked in this container,
  and vendoring keeps the page self-contained). Import map in index.html:
  `{"imports":{"three":"./vendor/three/three.module.min.js","three/addons/":"./vendor/three/addons/"}}`
  (r186 `three.module.min.js` imports `./three.core.min.js` — vendor both).
- `fetch` to other hosts is blocked; images/media only from own files, data: or blob:.
- No alert/confirm/prompt, no downloads, no window.open: build dialogs in-page; export = Copy button.
- Our own JS stays **plain ES modules, not bundled or minified**.
- Do not use DRACO (decoder wasm would be fetched from a CDN → blocked). Use meshopt
  (`three/addons/libs/meshopt_decoder.module.js`, wasm is embedded in the JS).

## 2. Domain data (exact, from the PDF — Gold column only)

Marathon: 2026-12-10 → 2027-03-10. Months (defaults, editable in Settings):

| id | label | start | end (last day) | planning window end |
|---|---|---|---|---|
| rajab | Ережеп | 2026-12-10 | 2027-01-08 (30 d) | = end |
| shaban | Шағбан | 2027-01-09 | 2027-02-07 (30 d) | = end |
| ramadan | Рамазан | 2027-02-08 | 2027-03-08 (29 d, ҚМДБ; Ораза айт 2027-03-09) | 2027-03-10 (marathon end) |

Norms (order as in the PDF; Istighfar is NOT in Gold — excluded):

| id | label | unit | kind | Rajab | Sha'ban | Ramadan | palm part |
|---|---|---|---|---|---|---|---|
| quran | Құран Кәрім | бет | count | 300 | 400 | 600 | taproot |
| kitap | Кітап | бет | count | 400 | 550 | 400 | laterals (band A) |
| kitap2 | Кітап 2 | бет | count | 200 | 250 | 200 | laterals (band B) |
| rnk | РНК | бет | count | 100 | 120 | 100 | laterals (band C) |
| jawshan | Жәушән | рет (толық оқу) | count, step ¼ | 4 | 6 | 8 | trunk armour |
| tawhid | Таухиднаме | рет (толық оқу) | count | 4 | 4 | 4 | sky: nur (light) |
| oraza | Ораза | күн | day | 8 | 13 | **= days of Ramadan (29)** | date bunches |
| tahajjud | Тәһажжуд | рет | day | 16 | 20 | 25 | new fronds |
| duha | Духа / Әууабин | күн | day | 20 | 20 | 20 | new fronds |
| sunnah | Бекітілмеген сүннет | күн | day | 9 | 9 | 9 | new fronds |
| qaza | Қаза | күн (1 = бір күндік қаза: 5 уақыт + үтір) | count | 7 | 9 | 9 | dry fronds fall |
| tarawih | Тарауих | рет | day | — | — | **= days of Ramadan (29)** | new fronds |
| salawat | Салауат | рет | count | 15 000 | 20 000 | 30 000 | flowers |
| names99 | 99 есім | рет | once (per month) | 1 | 1 | 1 | sky: golden stars |

- `oraza` and `tarawih` in Ramadan: target = number of days from Ramadan start to Ramadan end
  (29 by default; if the user edits the end date to 03-09 it becomes 30). They can only be ticked on
  days inside [Ramadan start, Ramadan end]. All other norms in Ramadan may be logged until the
  window end (2027-03-10).
- Quick-add steps: quran +1 +5 +10 +20 · kitap +5 +10 +20 +50 · kitap2 +5 +10 +20 · rnk +1 +5 +10 ·
  jawshan +¼ +½ +1 · tawhid +1 · qaza +1 · salawat +100 +500 +1000. Plus a "−" (decrement by the
  smallest step, never below 0) and a manual numeric field that SETS the day's value.
- `day` kind = one toggle per day (0/1). `once` = toggle; any ticked day in the month completes it.
- Display numbers with `Intl.NumberFormat('kk-KZ')` grouping ("15 000"); jawshan quarters as
  "1¼", "2½", "¾".
- Monthly prize money (PDF): Gold = 30K per month. Bonus (all three months Gold):
  - Smart Watch — 100K: 3×Gold + memorise «30-пара» (Juz ʿAmma, surahs 78–114).
  - Kindle — 200K: 3×Gold + 30-пара + memorise Ясин (36, 83 аят), Фатх (48, 29 аят), Кәһф (18, 110 аят).
  (iPad/IELTS is NOT tracked.)
- Juz 30 list (number, name, ayahs): 78 Нәбә 40 · 79 Нәзиғат 46 · 80 Абаса 42 · 81 Тәкуир 29 ·
  82 Инфитар 19 · 83 Мутаффифин 36 · 84 Иншиқақ 25 · 85 Буруж 22 · 86 Тарық 17 · 87 Ағла 19 ·
  88 Ғашия 26 · 89 Фәжр 30 · 90 Бәләд 20 · 91 Шәмс 15 · 92 Ләйл 21 · 93 Духа 11 · 94 Инширах 8 ·
  95 Тин 8 · 96 Ағләқ 19 · 97 Қадр 5 · 98 Бәййина 8 · 99 Зілзала 8 · 100 Әдият 11 · 101 Қариға 11 ·
  102 Тәкәсур 8 · 103 Ғаср 3 · 104 Һумаза 9 · 105 Фил 5 · 106 Құрайыш 4 · 107 Мағун 7 ·
  108 Кәусар 3 · 109 Кафирун 6 · 110 Наср 3 · 111 Мәсәд 5 · 112 Ихлас 4 · 113 Фәләқ 5 · 114 Нас 6
  (37 surahs, 564 ayahs).

Palm parts (8), used by UI labels and the scene:

| part id | kk label | norms | behaviour |
|---|---|---|---|
| taproot | Негізгі тамыр | quran | deep roots grow downward toward the water table |
| laterals | Бүйір тамырлар | kitap, kitap2, rnk | three depth bands of lateral roots spread sideways |
| fronds | Жаңа жапырақтар | tahajjud, duha, sunnah, tarawih | young fronds emerge and unfurl in the crown |
| dry | Құрғақ жапырақтар | qaza | dry yellow fronds fall off, the palm gets cleaner |
| armor | Діңнің сауыты | jawshan | leaf-base "armour" scales cover the trunk bottom→top |
| flowers | Гүлдер | salawat | spathes emerge, split open, cream flower strands bloom |
| dates | Құрма шоқтары | oraza | bunches appear, dates swell and ripen green→gold→brown |
| sky | Жұлдыздар мен нұр | names99, tawhid | 99 golden stars (33 per month) + light ("нұр") from above |

## 3. Logic (`js/logic.js`, pure, no DOM; `node --test` in tests/logic.test.mjs)

Dates are local `YYYY-MM-DD` strings; helpers in `dates.js` (`todayKey()`, `addDays`, `diffDays`,
`daysInclusive(a,b)`, `kkDate(key)` → "20 желтоқсан, жексенбі"; month/weekday names as arrays:
қаңтар ақпан наурыз сәуір мамыр маусым шілде тамыз қыркүйек қазан қараша желтоқсан;
дүйсенбі сейсенбі сәрсенбі бейсенбі жұма сенбі жексенбі). Parse date-only strings as LOCAL dates.

State shape: `{ days: { 'YYYY-MM-DD': { normId: number } }, settings: { months }, memo }`.

Functions (names are suggestions; keep them pure and tested):
- `monthOf(key, months)` → month whose [start, windowEnd] contains key, else null.
- `target(norm, month)` → number | null (null = norm not in this month). Ramadan oraza/tarawih =
  `daysInclusive(start, end)`.
- `allowedEnd(norm, month)` → `end` for oraza/tarawih, else `windowEnd`.
- `doneInMonth(norm, month, days, beforeKey?)` → sum of values in [start, windowEnd] (or < beforeKey).
- `dayPlan(norm, month, key, days)` →
  - count: `before`, `remaining = max(0, target − before)`, `daysLeft = daysInclusive(key, windowEnd)`,
    `todayTarget = ceil(remaining / daysLeft)` (jawshan: ceil to 0.25), `base = target / windowDays`,
    `todayDone`, `status ∈ {'month-done','today-met','open'}`.
  - day: `needed = target − doneBefore`, `slotsLeft = daysInclusive(max(key,start), allowedEnd)`
    (0 if key > allowedEnd → status 'not-today'); status 'month-done' | 'today-done' |
    'must' (needed ≥ slotsLeft) | 'optional'; expose needed & slotsLeft for the text
    "Қалды N күн · M күн ішінде".
  - once: 'month-done' if any day in month has value ≥ 1, else 'optional'.
- `pace(norm, month, todayKey, days)` → for the current month: `expected = target × elapsed / span`
  where elapsed = days from start to yesterday (clipped), span = days start..allowedEnd;
  pace = expected ≤ 0 ? 1 : done/expected. Past months: completion ratio. Future: 1.
- `health(pace)` = clamp((pace − 0.6)/0.4, 0, 1) (1 = fine). Part health = mean of its norms.
- `completion(norm, month)` = min(1, done/target) or null.
- `growth(norm)` = mean over the months where the norm exists of completion (future months
  count 0). tarawih uses Ramadan only. names99 per month: 0 or 1. → value in [0,1].
- `isGold(month)` = every norm with a target is complete. `goldCount`.
- `prizes(state)` → monthly [{month, gold, amount:30000}], bonus {threeGold, juz30Done, yfkDone,
  smartWatch, kindle}.
- `dayScore(key)` → mean over active norms that day of: count → min(1, todayDone/todayTarget)
  (skip if todayTarget = 0); day → 1 if ticked, 0 if status 'must', skipped otherwise; once skipped.
- `streaks(todayKey)` → current (ending today, or yesterday if today is empty) and best run of days
  with dayScore ≥ 0.8.
- Memorisation: juz30 statuses 0/1/2 per surah; yasin/fath/kahf memorised ayah counts.

## 4. Persistence (`js/store.js`)

Capabilities to declare after publish: `{ db: {}, user: {}, ui: { claims: "all" } }`.

```
const db   = await window.claude?.use?.('db')    // may resolve null, possibly after 60 s
const user = await window.claude?.use?.('user')
const uid  = await user?.id()                    // null → no private subtree → local mode
const col  = db.collection('data/users/' + uid)  // 3 segments = collection (private per user)
docs:  'day_YYYY-MM-DD' → { d:'YYYY-MM-DD', v:{ normId:number, ... }, t:<ms> }   (only non-zero v)
       'settings'       → { months:{ rajab:{start,end}, shaban:{start,end}, ramadan:{start,end,windowEnd} }, t }
       'memo'           → { juz30:{ '78':2, ... }, yasin:0, fath:0, kahf:0, t }
```
Allowed id chars: letters, digits, `_ - . ~ : @ +`.

API facts (runtime contract 0.2.111): `col.onSnapshot(next, error)` → QuerySnapshot
`{docs:[{id, exists, data(), metadata:{fromCache,hasPendingWrites}}], metadata, docChanges()}`;
`col.doc(id).set(obj)` replaces the whole doc; `.get()`, `.delete()`. `data()` is frozen — copy before
editing. Subscribe ONCE. One write at a time per doc; coalesce bursts (debounce ~700 ms per doc, flush
on `visibilitychange`→hidden and `pagehide`). 10 s loading timer, cleared by the first snapshot with
`fromCache:false` or an error; never reload. Never write starter data on load or before the first read
answered. Error codes: `invalid_argument`, `resource_exhausted`, `quota_exceeded`, `unavailable`
(retry once after a random short delay), `revoked`/`not_granted` (switch to local mode).

Behaviour:
1. Boot: render from localStorage cache (`goldMarathon.v1`, try/catch) immediately, else empty state.
2. Connect db in the background; first definitive snapshot replaces the cached state (newer `t` wins
   per doc if both exist). Live updates from other devices patch state.
3. If db/user resolves null or is refused → **local mode**: data lives in localStorage; show a small
   status "Бұлтқа қосылмады — деректер осы құрылғыда сақталады" and offer JSON export (Copy) /
   import (paste textarea) in Settings. Export/import also available in cloud mode.
4. Status line in the footer and as a tiny chip: "Бұлтта сақталды · 12:41" / "Сақталуда…" /
   "Желі жоқ — кейін сақталады" / "Жергілікті режим".
5. Undo: last change kept; toast offers "Қайтару" for 6 s.
6. `window.claude?.hot`: snapshot only UI state (selected date, selected month tab) and restore it.

## 5. UI (`index.html`, `css/app.css`, `js/ui.js`, `js/charts.js`)

Page `<title>`: «Үш ай Gold марафоны». Right after it:
`<meta name="claude:search" content="…">` — 2–4 plain sentences (<600 chars): a personal tracker for a
three-month Gold marathon that shows each day's targets and saves logged counts; night desert scene with
a growing 3D date palm; also known as habit tracker / daily goal tracker. Viewport meta
`width=device-width, initial-scale=1, viewport-fit=cover` + `env(safe-area-inset-*)` padding.

Fonts (Google Fonts, display=swap): **Cormorant Garamond** (500/600, italic + roman; has Kazakh
Cyrillic) for display, **Inter** (400/500/600, `font-variant-numeric: tabular-nums` for numbers) for UI.
Fallbacks: Georgia/serif and system-ui/sans-serif.

Palette (one palette in both themes; `color-scheme: dark` always — night subject):
`--bg #070a14`, `--ink #f3ead8`, `--muted #b8ad98`, `--gold #e2b553`, `--gold-hi #f6d68f`,
`--leaf #93b86a` (growth/healthy only), `--soft #d98c5f` (gentle "behind" hint), `--water #6cc4e0`,
`--line rgba(240,220,180,.14)`, panels `rgba(12,16,30,.62)` with `backdrop-filter: blur(16px)
saturate(140%)` on wide screens only; on ≤700 px use `rgba(10,13,26,.84)` and no backdrop-filter.
Never animate filtered/blended elements. Radius: panels 20 px, controls 12 px. Body 16 px, labels ≥13 px.
Titles 32–52 px (hero up to 60 px), line-height 1.05, one colour. No emoji (use inline SVG glyphs per
part), no tracked-caps eyebrows, no 01/02/03, no coloured word inside a headline.

Structure: fixed full-screen `<canvas id="scene">` (z-index 0) with `assets/poster.jpg` as CSS
backdrop until the first 3D frame; scrollable `<main>` above it. Desktop ≥1000 px: content column on
the left (max 560 px) so the palm is visible on the right; mobile: full-width panels (≥16 px gutters)
separated by transparent gaps where the palm shows. Every section has `data-cam` (scroll → camera).

Top bar: `<claude-header>` (sticky, thin glass) containing one unwrapped `.scroll` row of section
links: Бүгін · Ай · Ағаш · Статистика · Жаттау — plus the save-status chip. (Under `ui:{claims:"all"}`
the platform appends Share/Comment/People to `<claude-header>`; locally it is just an element.)

Sections (top → bottom):
1. `#top` hero (`data-cam="0"`): small line "Ережеп · 11-күн / 30 · 20 желтоқсан, жексенбі";
   title «Үш ай · Gold» (italic serif; slow gold shimmer on "Gold" via background-position, no filter);
   one-line status "Бүгін 14 нормадан 3-еуі орындалды"; month Gold progress (mean completion %) as a big
   number + thin bar; prize chip "30K · жолда" / "30K · алынды"; button "Бүгінгі нормалар" (scroll).
   If past marathon days have no data: gentle note "Марафон 10 желтоқсанда басталды — өткен күндерді
   күнтізбеден толтыр" with a button that opens the date picker.
2. `#today` (`data-cam="0.17"`): date switcher ‹ [Бүгін · 20 желтоқсан] › + native date input
   (min 2026-12-10, max 2027-03-10, styled). One row per norm active that day:
   glyph · name · status text · progress bar · controls (count: − / value field / quick steps;
   day & once: large toggle). Row ids stable: `row-<normId>`. Patch rows in place (never rebuild a
   focused field). Toast after each change: "+10 бет · Негізгі тамыр тереңдеді" + "Қайтару".
   `claude:export` → `e.detail.setRows('#norms', rows)` with {Норма, Бүгін, Бүгінгі норма, Ай: орындалды/норма}.
3. `#month` (`data-cam="0.38"`): tabs Ережеп / Шағбан / Рамазан (current selected); header
   "Gold: 4 / 14 норма · 30K"; one row per norm: done / target, % bar, pace chip ("кестеде",
   "артта 12 бет", "алда 30 бет"); a 3-step prize strip (3 × 30K) + bonus summary.
4. `#tree` (`data-cam="0.58"`, full view crown→roots): heading "Ағаш тілі"; the 8 parts as short rows
   (label · norms · growth %) each with "Көрсету" (camera focus). While this section is active, the
   scene shows in-place HTML labels anchored to the 3D parts ("Құран → Негізгі тамыр · 23%").
   Also show `assets/goal.jpg` small with caption "Мақсат: 10 наурызда ағаш осындай болады".
5. `#stats` (`data-cam="0.80"`): heatmap of all 91 days (weeks as columns, Mon–Sun rows, month
   boundaries marked, gold intensity = dayScore; tap a cell → select that date in #today);
   current streak / best streak / days logged; per-norm 3-month completion bars (3 thin bars per norm).
6. `#memo` (`data-cam="1"`): Juz 30 — 37 chips (tap cycles: — → жаттап жүрмін → жатталды ✓),
   counters "12 / 37 сүре · 145 / 564 аят"; Ясин / Фатх / Кәһф — memorised ayahs with −/+ and a
   range slider, bars; bonus checklist: Smart Watch 100K (3 ай Gold ✓/○, 30-пара ✓/○),
   Kindle 200K (+ Ясин, Фатх, Кәһф ✓/○).
7. `#settings` footer: month dates (date inputs, validation: contiguous, start ≤ end), save status,
   data Copy (JSON) / Import (paste + "Жүктеу" with an in-page confirm), a line "Ағаш Blender-де
   модельденіп, three.js арқылы көрсетілген".

Controls: 44 px targets, 16 px inputs, visible gold focus ring, stable ids, aria-labels.
Motion: hero words fade/translate in once on load (opacity+transform only), numbers count up on
change, bars animate `transform: scaleX`, toggles spring. Everything is visible at load (no
scroll-gated reveals). `prefers-reduced-motion`: no animations, camera jumps without easing.
Must read well at 360/400/700/1280 px widths with no sideways scroll.

## 6. 3D scene (`js/scene/*`) — three@0.186.1 (vendored)

### 6.1 Renderer & quality
WebGLRenderer (antialias on DPR<2), `outputColorSpace = SRGBColorSpace`, `toneMapping =
AgXToneMapping` (fallback ACES), PCFSoftShadowMap with ONE directional (moon) shadow (2048 desktop /
1024 mobile). Tiers: `low` (coarse pointer or width<700 or ≤4 cores): DPR ≤1.5, half-res bloom,
no grain; `high`: DPR ≤2. Drop a tier if mean frame time >22 ms for 2 s. Pause when `document.hidden`;
when nothing animates for 4 s, render every 2nd frame. Load `palm.glb` with a byte-progress callback
(UI shows %). If WebGL fails: keep the poster backdrop, UI works without 3D.

### 6.2 World (three.js space, metres, Y-up; palm base at origin, ground y = 0)
- Trunk 9.0 m; crown centre ≈ (0, 9.3, 0); frond tips reach r ≈ 4 m, top ≈ 12.5 m.
- Soil cut-away box: x ∈ [−9, 9], y ∈ [−8, 0], z ∈ [−4.5, 2.5], **front face open at z = 2.5**
  (camera always at z > 2.8). Interior walls/floor: soil shader with strata (sand 0…−0.6, loam
  −0.6…−2.5, clay −2.5…−5, gravel −5…−6.6, wet band below), noise, pebbles, darker with depth.
  Top face = sand on top (continuous with dunes) and soil underneath (seen from inside).
  A thin lighter "cut" rim along the open edge.
- Water table: translucent animated band at y ≈ −6.8…−8 (cool `--water` glow); brighter ripple when
  taproot growth ≥ 0.98.
- Dunes: procedural sand terrain around/behind the box (radius ~80 m), moonlit, ripples normal,
  distance fog. A few distant palm silhouettes (from `PalmFar` + `palm.json.farPalms`, optional).
- Lights: moon DirectionalLight (cool, from back-left above, casts shadow), HemisphereLight (sky
  #1b2a55 / ground #2a2018), warm "нұр" light above the crown (intensity ∝ tawhid growth),
  warm low fill inside the soil box so roots read.

### 6.3 Sky (`sky.js`)
Background sphere shader: gradient (horizon #1a2140 → zenith #03050c), hash-based twinkling stars,
milky-way band (fbm), faint warm horizon glow, moon with phase from the Hijri day
(day 1 thin crescent → 15 full), **99 golden stars** at fixed directions revealed in thirds
(`uNames` ∈ {0, ⅓, ⅔, 1}, 33 per month) with bloom, and **нұр** (`uNur` = tawhid growth): a soft
vertical light column + brighter milky way + additive god-ray cone over the crown.

### 6.4 Palm (`palm.js`) — uses the asset contract (§7)
Every part has `growth` (0..1, tweened ~1.2 s to new values) and `health` (0..1, tweened):
- **taproot** (`Root_quran`): reveal rings with `aGrow ≤ P`; tip taper: `axis = position − normal ×
  aRad`, `pos = axis + (pos − axis) × smoothstep(0, 0.02, P − aGrow)`; vertices beyond P collapse to
  the axis; emissive gold tip where `0 < P − aGrow < 0.015` (pulse after a log).
- **laterals** (`Root_kitap`, `Root_kitap2`, `Root_rnk`): same shader, own uniforms.
- **fronds** (`NewFrond_<norm>_<k>`; tahajjud ×4, duha ×3, sunnah ×3, tarawih ×3): frond growth
  `g = clamp(P_norm × K − k, 0, 1)`; scale from its origin with ease-out; morph target `Spear`
  influence = `1 − smoothstep(0.35, 1, g)`; tint young yellow-green → green.
- **dry** (`DryFrond_0..9`): fallen = `floor(P_qaza × 10)`; a newly fallen frond animates (detach,
  rotate, fall to the sand near the trunk, settle, fade out); on load already-fallen ones are hidden.
- **armor** (`Armor` base mesh × `palm.json.armor` instances, ordered bottom→top): instance scale
  `smoothstep(o − 0.04, o + 0.01, P)`; fresh ones get a short gold sheen.
- **flowers** (7 units): unit growth `g_i = clamp(P × 7 − i, 0, 1)`: g 0–.3 spathe halves scale in;
  .3–.55 halves rotate open about `palm.json.flowers[i].hinge` axes by `angle`; .45–.8 `Strands_i`
  scale in; .6–1 blossoms (instanced `Blossom`) scale in staggered; faint pollen sparkles on open units.
- **dates** (8 bunches): `b_i = clamp(P × 8 − i, 0, 1)`: `Stalk_i` + `BunchStrands_i` scale in (0–.5),
  dates (instanced `DateFruit`, scaled about bunch pivot) swell (.35–1). Ripeness = P: colour ramp
  #6f8f3a → #d8b43a (.5) → #b5521f (.75) → #4a2412 (1); glossier when green; slight wrinkle at P>.85.
- **sky**: `uNames`, `uNur` as above.
- **wind**: fronds bend in the vertex shader ∝ `aAlong²` with time noise + per-frond phase (`aFrond`);
  dry fronds and bunches swing slowly.
- **health** (soft signal, never removes growth): health<1 → that part desaturates ≤25 % and droops a
  little (fronds bend more, flowers close slightly, root tips lose glow, armour dulls, stars dim).
- **pulse(normId)**: brief gold emissive + small gold particle burst at the part's anchor.

### 6.5 Camera (`camera.js`)
Keyframes `{s, pos, target, fov}` interpolated with Catmull-Rom by scroll value `s` and critically
damped (~0.6 s). Starting values (tune against the model):
```
s 0.00 hero   pos ( 4.5, 10.8, 13.5)  target (0,  9.6, 0)
s 0.17 today  pos ( 5.5,  8.8,  9.5)  target (0.4, 8.4, 0)   crown detail
s 0.38 month  pos ( 7.0,  5.5, 17.0)  target (0,  4.8, 0)   whole trunk
s 0.58 tree   pos (10.0,  2.5, 30.0)  target (0,  2.8, 0)   full view crown→roots (labels)
s 0.80 stats  pos ( 0.5, -1.6,  9.5)  target (0, -1.8, 0)   lateral roots
s 1.00 memo   pos ( 0.0, -4.8,  9.0)  target (0, -5.6, 0)   deep taproot + water
```
Portrait screens: widen fov / pull back so the subject fits. Desktop: subtle pointer parallax
(±0.3 m). `focus(partId)` flies to the part's anchor and returns on next scroll.

### 6.6 Public API (`scene.js`)
```js
const scene = await createScene(canvas, { onProgress(bytes, total) {}, quality: 'auto' })
scene.setGrowth({ quran, kitap, kitap2, rnk, jawshan, tawhid, oraza, tahajjud, duha, sunnah,
                  qaza, tarawih, salawat, names99 })   // each 0..1
scene.setHealth({ ...same keys })                      // each 0..1
scene.setMoonDay(hijriDay)                             // 1..30
scene.setScroll(s)                                     // 0..1
scene.pulse(normId)
scene.focus(partId | null)
scene.setLabels(bool, cb)   // cb({partId:{x,y,visible}}) each frame while on, for HTML labels
scene.dispose()
```
`main.js` imports the scene with dynamic `import()` so the UI never waits for three.js.

## 7. Blender asset contract (`blender/build_palm.py` → `assets/`)

Run: `<venv>/bin/python marathon/blender/build_palm.py [--preview] [--posters]`
(venv with `bpy==5.3.1` exists at `/tmp/claude-0/s/487381463891/scratchpad/venv-bpy`; the script must
use only relative paths from its own location; document the command in README).
Blender is Z-up. **three.js (X, Y, Z) = Blender (x, z, −y)**; Blender (x, y, z) = three (X, −Z, Y).
So the open front of the soil box (three z = +2.5) is Blender y = −2.5 (Blender "front" view looks
from −Y). In `palm.json`, write everything in three.js space: convert matrices with
`C = Matrix.Rotation(-pi/2, 4, 'X')`, `M_three = C @ M_blender @ C.inverted()`, then decompose to
`[x, y, z, qx, qy, qz, qw, s]` (round to 4 decimals).

Export: `bpy.ops.export_scene.gltf(export_format='GLB', export_yup=True, export_attributes=True,
export_morph=True, export_apply=True, export_meshopt_compression_enable=True,
export_image_format='WEBP' (or JPEG), export_extras=True, …)` — verify option names against the
installed exporter. Custom attributes must start with `_` to be exported (they arrive in three.js as
`_grow`, `_rad`, … lowercase; `palm.js` renames them to `aGrow`, `aRad`, `aAlong`, `aFrond`).
Verify the result (e.g. `npx @gltf-transform/cli inspect` or a node script) and list node names,
attributes, morph targets and sizes in the coder report.

Objects (exact names; objects marked *pivot* keep their origin at the attachment point and are NOT
transform-applied; everything else has applied transforms):

| name | content |
|---|---|
| `Trunk` | trunk 9.0 m, base Ø 0.50 → 0.38 m under the crown, slight natural curve; cylindrical UVs; baked textures (base colour, normal, roughness ≤2048 px): fibrous surface with leaf-scar rings/diamonds |
| `CrownHeart` | the bulb of overlapping petiole bases + brown fibre mesh at the trunk top |
| `Fronds` | ~32 mature green fronds merged; attributes `_along` (0 base → 1 tip), `_frond` (0..1 per frond); vertex colour `Col` |
| `NewFrond_tahajjud_0..3`, `NewFrond_duha_0..2`, `NewFrond_sunnah_0..2`, `NewFrond_tarawih_0..2` | 13 young fronds at the crown top, *pivot*; base shape = open young frond (2–3.5 m, 10–35° from vertical, yellow-green); shape key **`Spear`** = leaflets folded tight along the rachis (closed spear); `_along` |
| `DryFrond_0..9` | 10 dry fronds hanging down under the green crown (150–175° from vertical), straw→brown, drooping/broken leaflets, *pivot* |
| `Spathe_<i>_L`, `Spathe_<i>_R` (i = 0..6) | two halves of a woody boat-shaped spathe (0.5–0.7 m), *pivot* at its base; `palm.json.flowers[i].hinge = {L:[x,y,z], R:[x,y,z]}` axes + `angle` to open |
| `Strands_<i>` | 40–80 thin cream strands fanning 30–45 cm from a short stalk, *pivot* at base |
| `Blossom` | one small cream flower (~1.2 cm) at origin, facing +Y; instances in `palm.json.flowers[i].blossoms` (~150–250 per unit) |
| `Stalk_<i>`, `BunchStrands_<i>` (i = 0..7) | flattened orange-yellow peduncle (0.8–1.2 m) arching out of the crown and hanging down + 40–60 strands; both *pivot* at the same attachment point = `palm.json.bunches[i].pivot` |
| `DateFruit` | one date (4.5 × 2.5 cm), origin at the stem end, hanging along −Y; instances in `palm.json.bunches[i].dates` (≤400 per bunch) |
| `Armor` | one leaf-base boot stub at origin: grows along +Y (up) and +Z (outward), ~25 cm wide; instances in `palm.json.armor` = `[x,y,z,qx,qy,qz,qw,s,order]` (~250–320, order 0 bottom → 1 top, spiral phyllotaxis 137.5°) |
| `Root_quran` | 3 deep main roots (Ø 6 → 1.5 cm, gentle wander) from the base down to y = −6.7 + 30–60 rootlets; attributes `_grow` (arrival time 0..1: main axes reach the tip at 0.7, branches start at their parent's arrival time), `_rad` (ring radius) |
| `Root_kitap`, `Root_kitap2`, `Root_rnk` | lateral root bands: kitap 6 roots at depth 0.3–1.0 m, kitap2 5 roots at 1.0–2.0 m, rnk 5 finer roots at 2.0–3.2 m; spread to |x| ≤ 8.5; with sub-branches; `_grow`, `_rad` |
| `RootCollar` | ~40 short thick roots radiating at the trunk base from y = +0.15 to −0.4 (static) |
| `PalmFar` (optional) | low-poly (~3k tris) silhouette palm for the background; transforms in `palm.json.farPalms` |

All roots stay inside the box: x ∈ [−8.5, 8.5], y ∈ [−7.6, 0], z ∈ [−4, 2.2] (three.js space);
the root system is deliberately flattened toward the viewing plane so it reads in the cut-away.

`palm.json`:
```
{ "version":1, "units":"m", "up":"Y",
  "armor":[[x,y,z,qx,qy,qz,qw,s,order],...],
  "flowers":[{ "pivot":[x,y,z], "hinge":{"L":[..],"R":[..]}, "angle":rad, "blossoms":[[x,y,z,qx,qy,qz,qw,s],...] }, ...7],
  "bunches":[{ "pivot":[x,y,z], "dates":[[x,y,z,qx,qy,qz,qw,s],...] }, ...8],
  "anchors":{ "crown":[..], "spear":[..], "flowers":[..], "dates":[..], "dry":[..], "trunkMid":[..],
              "trunkBase":[..], "laterals_kitap":[..], "laterals_kitap2":[..], "laterals_rnk":[..],
              "taprootTop":[..], "taprootTip":[..], "water":[..], "sky":[..] },
  "paths":{ "quran":[[x,y,z,t],...], "kitap":[...], "kitap2":[...], "rnk":[...] },   // longest root per system
  "farPalms":[[x,y,z,qx,qy,qz,qw,s],...] }
```

Realism notes (Phoenix dactylifera): straight-ish trunk covered (with armour) by persistent leaf
bases in a diamond lattice; crown of grey-green (#7a8a63, glaucous) pinnate fronds 3.5–4.5 m, arched;
first ~25 % of each rachis carries stiff spines (acanthophylls, 5–15 cm) instead of leaflets; leaflets
(pinnae) 60–80 per side, 25–40 cm × 2–3 cm, V-folded, inserted in groups of 2–3 at different angles
(up / flat / down) — the key Phoenix silhouette; tips slightly curled; per-leaflet colour variation;
lower fronds droop. Leaflets as real geometry (no alpha cards). Budget: GLB ≤ 6 MB, ≤ 350k triangles,
≤ 120 draw calls in total.

Posters (Cycles, CPU, OIDN denoise, AgX view transform, 64–128 samples):
- `poster.jpg` 1600×1000, hero framing (crown + night sky + crescent moon), START state (no flowers,
  no dates, dry fronds present, shallow roots, no armour), quality 82.
- `goal.jpg` 1200×1500, full view crown→roots in the cut-away, FULL state (all parts grown, ripe dates,
  open flowers, armour complete, roots to the water, golden stars), quality 82.
- For review also write `blender/preview_*.png` (not shipped; gitignored).
Blender builds its own ground / soil box / sky only for these renders (not exported).

## 8. Testing & verification
- `node --test marathon/tests/logic.test.mjs` — month windows, Ramadan 29-day targets, adaptive
  targets (incl. missed days and over-achievement), day-kind must/optional, once, growth averaging,
  Gold / prizes, dayScore, streaks.
- `python3 -m http.server 8765 -d marathon` + `node marathon/tests/shots.mjs`: desktop 1280×800 and
  phone 390×844 screenshots at each section; click quick buttons / toggles; reload → values persist;
  run once with `mock-claude.mjs` injected (`page.addInitScript`) to exercise the db path; zero console
  errors; report FPS estimate.

## 9. Acceptance criteria
1. Gold targets for all 3 months match §2 exactly (no Istighfar; Ramadan oraza/tarawih = Ramadan days).
2. #today shows every active norm's adaptive daily target for the selected date; logging works via
   quick buttons, manual value, toggles; past days editable (10 Dec → today); undo works.
3. Data persists in the artifact db (private `data/users/<uid>`), cached locally; local mode + JSON
   export/import when db is unavailable.
4. The Blender palm renders live; all 8 parts respond to their norms; soft health signal; pulse on
   log; scroll camera crown → roots; no console errors; ≥30 fps on a mid-range phone (low tier).
5. Stats (heatmap, streaks, per-norm bars) and memorisation + bonus checklist work.
6. Kazakh UI, night cinematic gold style, readable at 360–1280 px, reduced-motion respected.
7. Published as a multi-file artifact with capabilities db + user + ui declared; code in `marathon/`.

## 10. Changes made during implementation (orchestrator review)
- three.js: the published page loads `three@0.186.1` from cdn.jsdelivr.net/npm via the import map
  (allowed by the artifact CSP); `vendor/three/` is an unmodified npm copy used only by the tests,
  which route the CDN URLs to it (`tests/cdn-route.mjs`).
- `palm.glb` cannot be an artifact file (.glb is not a served type): it is uploaded as an artifact
  asset and referenced by `<meta name="palm-glb" content="/_blob/<id>">`; `palm.js` falls back to
  `assets/palm.glb` locally. Capabilities: `db`, `user`, `ui {claims:"all"}`, `assets`.
- Multi-device safety: day and memo docs carry per-field timestamps (`ft`) and are merged field by
  field (`js/merge.js`); writes start only after the first definitive (`fromCache:false`) snapshot.
- Camera keyframes were retuned against the real model (see js/scene/camera.js); the "tree" full view
  sits just below ground level; desktop framing shifts the palm into the free area right of the
  content column (`scene.setFrame`); scroll mapping holds each section's keyframe while it is read.
- Section id `settings` renamed `baptau` (claude.ai reserves `#settings`).

## 11. Redesign v2 — minimal two-screen app (user feedback 2026-12-21)

User: dark panels hide the background; no long Wikipedia-like scrolling; little text, few buttons;
maximally simple and minimal. The palm only on the month-statistics screen. Daily entry = categories +
numbers + sliders. Answers: slider = TODAY's amount; categories Оқу · Зікір · Намаз · Жаттау;
switch screens by horizontal SWIPE with two dots; month screen = palm + 8 part chips, numbers only
behind "Толығырақ".

### 11.1 Shell (B)
- No vertical page scroll anywhere: `html, body { height:100%; overflow:hidden }`.
- `<main id="pager">` = native horizontal scroller (`overflow-x:auto; scroll-snap-type:x mandatory;
  overscroll-behavior-x:contain; scrollbar hidden`) with two full-viewport screens
  (`section.screen` `#day` and `#month`, `scroll-snap-align:start; min-width:100%`).
  Swipe works natively; two dots at the bottom (`button`s, 44 px targets, aria-labels "Бүгін", "Ай")
  call `scrollTo`; ArrowLeft/ArrowRight switch too. Current screen = round(scrollLeft / width);
  IntersectionObserver tells main.js when #month becomes ≥ 10 % visible (activate scene) or hidden.
- Remove: hero, long sections, nav bar, part labels, juz chips grid, explanatory paragraphs,
  past-days note. Keep `[hidden]{display:none!important}`, reduced-motion, safe-area padding.
- Background of #day: calm night gradient (#070a14 → #0c1430) with faint static CSS stars. No 3D there.
- Settings: a small gear button (top-right of #day) opens a `<dialog>`: month dates, save status line,
  "Көшіру" (copy JSON) and "Жүктеу" (paste + in-dialog confirm). A 8 px status dot sits on the gear
  (gold = saved to cloud, grey = local mode, pulsing = saving).
- Toast: tiny pill above the dots, "+10 бет · Қайтару", 4 s. No other toasts.
- `claude.hot` snapshot: {screen, cat, date, month}. `claude:export` rows = today's norms.

### 11.2 #day — daily entry (B)
Top: `‹  21 желтоқсан  ›` (date switcher; tap the date → native date input) and a muted line
"Ережеп · 12-күн"; thin gold bar = today's dayScore. Then 4 category pills (segmented control):
**Оқу** (quran, kitap, kitap2, rnk) · **Зікір** (salawat, jawshan, tawhid, names99) ·
**Намаз** (tahajjud, duha, sunnah, tarawih*, qaza, oraza) · **Жаттау** (bonus). *tarawih only when it
has a target that month. Each pill shows a tiny completion ring/dot for today. Category switches by tap
(no nested swipe). Each category must fit one phone screen (390×844) without scrolling.

- Count norm row: name (left, 15 px) + big number right ("12" ivory/gold, "/ 15" muted = today's
  target). Under it a full-width range slider (`touch-action:none`, 44 px hit area, gold fill up to
  the thumb, a small tick at today's target). Range 0…`sliderMax(norm, plan)`; step from data
  (quran/kitap/kitap2/rnk 1, salawat 10, jawshan 0.25, tawhid 1, qaza 1). Tap the number → inline
  numeric input (16 px, inputmode decimal) to type an exact value (may exceed the slider max; the max
  then grows). Value saves on change (input event updates UI live; store write on change/debounced).
  When todayDone ≥ todayTarget the number turns gold; when the month is done show a tiny check.
- Day/once norms (tahajjud, duha, sunnah, tarawih, oraza, names99): toggle tiles in a 2- or 3-column
  grid: glyph + short name; ticked = gold fill. A 6 px soft dot on the tile when status is 'must'.
  Disabled (dim) when 'not-today'.
- Жаттау: four sliders — 30-пара (0…37 сүре), Ясин (0…83 аят), Фатх (0…29), Кәһф (0…110) — numbers
  "12 / 37". Under them two small badges: "Smart Watch 100K" and "Kindle 200K", lit gold when their
  conditions hold (3×Gold + 30-пара; + Ясин/Фатх/Кәһф). No other text.
- Data: memo gains `juz30Count` (0…37); migration: if absent and an old `juz30` map exists, count = number
  of surahs with status 2. Keep per-field `ft` merge (field name `juz30Count`). memoStats/prizes use it.

### 11.3 #month — palm + stats (B markup, C scene)
- Full-bleed `<canvas>` inside #month (absolute, behind the overlay). Overlay is transparent, no panels:
  top: `‹ Ережеп ›` month switcher + big "65 %" (mean completion of that month) + "30K" chip (gold when
  Gold). Bottom: 8 part chips in one row (glyph inside a thin progress ring, % under it, 44 px);
  tap → `scene.focus(part)` and a one-line caption above the chips ("Құран · 243 / 300 бет");
  tap again → `scene.focus(null)`. A small text button "Толығырақ" opens a bottom sheet with the month's
  per-norm rows (name, done / target, thin bar), a mini heatmap of that month's days and streak numbers.
  Sheet closes by ✕ / tap outside / Escape.
- Time-travel: the palm shows the state AT the selected month: `growthMap(state, upToMonthIdx)` treats
  later months as 0; health = pace for the current month, completion ratio for past months, 1 for future.
- main.js: `scene.setActive(true)` while #month is visible, `false` otherwise (no rendering on #day).
  Create the scene lazily after #day is rendered (preload so it is ready on first swipe).

### 11.4 Scene API changes (C)
Keep `setGrowth`, `setHealth`, `setMoonDay`, `pulse`, `focus`, `dispose`, `status`. Add:
- `setActive(on)`: start/stop the render loop (also stop when document.hidden). First activation after
  load renders immediately.
- `setView(v)` v∈[0,1]: continuous camera path 0 = crown close-up, 0.5 = FULL view crown→roots
  (default; must fit portrait 390×844 and landscape 1280×800 with the chips/top overlay: keep the
  subject inside the middle ~70 % of the height), 1 = deep roots + water. main.js maps vertical drag /
  wheel on #month to setView (drag up = toward roots). C may implement the drag/wheel handling inside the
  scene instead via `scene.bindGestures(element)` — pick one and document it; horizontal one-finger
  touch must NOT be captured (it belongs to the pager): use `touch-action: pan-x` on the canvas.
- Gentle turntable: when idle and not focused, yaw sways slowly ±25° around the front (the soil
  cut-away only reads from the front: never orbit behind it). Mouse drag (fine pointers only) adjusts
  yaw within ±40°. Off under reduced motion.
- `setFrame`/labels/scroll keyframes are no longer used by the page (may remain internally).
- Drop pulses' camera moves; pulse still fine to keep (main.js calls it only when #month is visible).

### 11.5 Acceptance (v2)
1. Two screens, swipe + dots + arrow keys; no vertical scrolling on 390×844 and 1280×800 in any
   category; no element wider than the viewport.
2. #day: categories, numbers, sliders; typing exact values; toggles; date switching; undo toast.
3. #month: palm visible and unobstructed except the top line, chips and "Толығырақ"; focus via chips;
   vertical drag moves crown↔roots; month switcher changes stats and palm state.
4. Data model compatible with v1 (existing cloud/local data still loads); all tests updated and green;
   zero console errors.

## 12. v3 — bigger sliders, merged category, realistic date palm (user feedback 2026-12-21)

User: slider maximums are too small; put Зікір and Намаз in one section; roots look too thin
("how does it stand?"); it looks like a generic palm — make a very realistic date palm.
Answers: slider max = SELF-EXPANDING (release at the end → max doubles, no cap);
realism = all four: dense grey-green crown (60+ fronds), offshoots at the base, dense thick roots,
thick rough trunk with a flared base.

### 12.1 UI (ui coder)
- Categories: **Оқу** (quran, kitap, kitap2, rnk) · **Зікір · Намаз** (salawat, jawshan, tawhid, qaza
  sliders + tiles tahajjud, duha, sunnah, tarawih*, oraza, names99) · **Жаттау**. The merged view must
  still fit 390×844 without scrolling (compact rows ≈ 76–80 px, tiles 3 columns ≈ 72 px).
- Self-expanding slider: initial max = `sliderMax(norm, plan)` but now
  `niceCeil(max(slider.min, 2×todayTarget, 1.25×todayDone))`; when the thumb is released (change event,
  pointer or keyboard End) at the maximum, the max becomes `niceCeil(2×max)` (pure `expandMax(max)` in
  logic.js, tested), the value stays, the thumb lands mid-track (short eased move, none under reduced
  motion). Expanded maxima live in UI memory per norm and per selected date (reset when the date
  changes) and never shrink below the value. Typed values above the max set max = niceCeil(1.25×value).
- Tests: unit tests for expandMax/sliderMax; Playwright: End on a slider → max doubled, value kept;
  merged category has no vertical scroll at 390×844 and 1280×800.

### 12.2 Model (Blender coder) — keep every existing node name, pivot and attribute of §7
- Crown: ≥ 60 mature fronds (was ~32) in 5 tiers (erect, rising, horizontal, drooping, hanging),
  3.5–5.5 m, stiff arching rachis, glaucous grey-green leaflets (#7f8f72 … #95a487 with blue-grey
  tint, not yellow), multi-plane V-folded leaflets, spines at the base; baked crown ambient occlusion in
  `Col` (inner/back/lower fronds darker). Fewer leaflets on hidden/back fronds to stay in budget.
  Dense hemispherical silhouette from the front and the sides.
- Trunk: Ø ≈ 0.60 m mid, 0.50 m under the crown, flaring to ≈ 1.1 m at the ground; rougher geometry
  (leaf-scar ridges) and stronger texture relief; the armour instances re-placed on the new surface.
- Offshoots (new static mesh `Offshoots`, with `_along`, `_frond`, `Col` for wind): 2–3 young date
  palms 1.2–2.5 m tall at radius 0.6–1.0 m from the trunk base, each 8–14 fronds; place them to the
  sides/back so they never hide the front cut-away.
- Roots: new static `RootMass` (150–250 fibrous roots Ø 2–4 cm → 0.8 cm, 0.6–2.5 m long, a dense
  cone/mat in the top ≈ 1.8 m around the trunk, inside the cut-away volume, `Col` varied) — present from
  the start, so the palm visibly stands on a real root system; `RootCollar` becomes a visible flared
  mound of 60–90 short thick surface roots (Ø 3–6 cm, y +0.25 … −0.3); norm roots (`Root_*`) radii ×2
  (taproots Ø 12 → 3 cm, laterals Ø 7 → 2 cm) with more branches, same `_grow`/`_rad` contract.
- Date bunches a bit larger and fuller (still ≤ 260 dates each).
- Budget: ≤ 420k triangles in total counting instances, GLB ≤ 6 MB (meshopt), draw calls ≈ as now.
- Re-render `poster.jpg` (START state) with the new model.
- The GLB is served to the artifact as an uploaded asset; after verification the orchestrator uploads it
  and updates `<meta name="palm-glb">`.

### 12.3 Scene (scene coder, after the model lands)
- Load and shade `RootMass` (root shader, no growth) and `Offshoots` (frond shader with wind).
- Leaflets: two-tone (backfaces lighter / silver), soft translucency when backlit, keep the crown
  grey-green — reduce the warm "нұр" key on fronds (keep gold on dates, flowers, sky).
- Re-check full-view framing and focus anchors with the thicker trunk and denser crown; zero errors.

## 13. v4 — memorisation by ticks only (user feedback 2026-12-21)

User: "Жаттауда тек птичка қойылатын болсын". Answer: one tick per surah — the 37 surahs of 30-пара
(78 Нәбә … 114 Нас, mushaf order) + Ясин, Фатх, Кәһф = 40 ticks. No sliders in Жаттау.

- UI (#day, category Жаттау): a header line "30-пара · 12 / 37" (+ ayah total muted, optional),
  then 37 tick chips in a grid (4 columns on phones; surah name ≥ 13 px, no wrapping/cut names at
  360 px; ticked = gold fill + check), then a row "Ясин · Фатх · Кәһф" with 3 larger tick chips,
  then the two prize badges (Smart Watch 100K, Kindle 200K) as now. Must fit 390×844 (and 360 px
  width, and 1280×800) without vertical scroll. Tap toggles; undo toast as for other ticks.
- Data: memo `juz30` map of ticks {"78": 1, …} with per-field `ft` keys `juz30.<num>` (as in v1);
  `yasin`/`fath`/`kahf` keep ayah numbers: tick stores the full count (83/29/110), untick stores 0
  (ticked ⇔ value ≥ full count). `juz30Count` is no longer written; it is derived.
  Migration on load/remote/import: if the tick map is empty and an old `juz30Count` N > 0 exists,
  tick the last N surahs (114 downwards, the v2 slider's meaning); v1 status-2 surahs become ticks.
- memoStats: surahs = ticks, ayahs = exact sum of ticked surahs' ayahs, juz30Done = 37 ticks;
  prizes unchanged.
- Tests: unit (migration from juz30Count and from v1 map, memoStats, merge of two devices ticking
  different surahs); Playwright: tick/untick a surah, count updates, persists after reload,
  YFK tick → value = full count; no vertical scroll in Жаттау at 390×844, 360 px and 1280×800.
