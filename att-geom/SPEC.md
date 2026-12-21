# att-geom: two presenter-driven explainer decks for АТТ Geometry №1 and №2 (11th grade)

Build spec for the coder. The orchestrator owns `content/` and `tools/figures.py`, `tools/figlib.py`,
`tools/figsvg.mjs`, `tools/validate_content.mjs`. **Do not edit those files.** If something in them blocks
you (a label collision on the board, a missing element), report it with the slide and element id.

## 0. What the teacher gets
- `dist/att1.html` — lesson 1: «Үшбұрыштар: анықтамасы, түрлері, элементтері» (АТТ №1).
- `dist/att2.html` — lesson 2: «Үшбұрыштар: Пифагор, Евклид, синустар және косинустар теоремалары» (АТТ №2).
- Both from **one engine**; the decks must look and behave identically, only the content differs.
- The teacher narrates; nothing plays by itself except the motion inside a step. One click = one line.
- It should feel like an animated explainer video: lit 3D classroom, cats acting, camera breathing,
  chalk figures drawing themselves, kinetic text, highlights that follow the teacher's words.

## 1. Sources to follow (read before coding)
- Engine to fork: `/tmp/claude-0/s/384581101929/scratchpad/mxb/kvadrat8/` (three.js r186, esbuild, single
  offline HTML, cats, classroom, kinetic text, blueprint, «№» go-to, checks, shots). Copy what you need into
  `att-geom/` (src, tools, assets/fonts, assets/tex). Do not edit the source folder.
- Older sibling engine with geometry blueprint (dimension lines, scanner wipe): `.../mxb/perimeter/`.
- Style bible for motion and chapter cards: `.../mxb/marvix/STYLE.md`, `.../mxb/marvix/lib/mx.css`,
  `.../mxb/marvix/template/index.html` (noir poster, pill grows from a dot, letter-by-letter key word,
  white flash, layout furniture, grain + vignette).
- Standing requirements from the teacher's earlier decks (all still hold):
  - one click = one line; kinetic text; marker highlight on key words; a word never moves after it appears;
  - the condition panel opens once at its final size and never resizes while text is written;
  - smooth crossfade between slides: no black frame, no freeze; prebuild the next slide; queue key presses
    during a transition;
  - **no title slide**; single offline HTML; textures base64 webp; fonts subset with Kazakh letters
    (ә ғ қ ң ө ұ ү һ і) and Russian; zero network requests; works from `file://`;
  - bottom-left «№» button + counter; keys → ← Space Enter, B (blueprint ↔ 3D), F (full screen), R (replay).

## 2. Content (read-only)
- `content/att1.js`, `content/att2.js` — default-exported deck objects. Read the header comment of `att1.js`.
  - `slides[]` with `kind`: `theory` (6), `chapter` (5), `example` (10), `summary` (1) → 22 slides per deck.
  - Bilingual strings `{kz, ru}`; `{m: '…'}` = a math line identical in both languages.
  - Token markup in texts: `{k:word}` marker; `{q:word}` unknown (white bold, dashed underline, small «?»
    bubble at the end); `{id+id:word}` — when the token finishes writing, apply `*id` (show + highlight) to
    each listed figure element/group. Style the token text with a marker in the colour of the element's role
    (side → yellow #FFE14D, unk → coral #FF6B6B, angle → orange #FF9F43, median → green #7BE15A,
    height → sky #5AC8FA, bisector → amber #FFB020; fall back to yellow).
  - `fig: [...]` actions on a line/step: `+id` show (draw-on), `-id` hide, `*id` highlight for this step
    (implies show), `~id` mark found (green, persists), `id=text` set a label's text (implies show, pop).
    `id` matches an element id **or** any name in its `g` list. Highlights reset at the next line/step.
  - `notes: {kz, ru}` — the teacher's speech for the slide.
  - `chapters` — c1…c5 with `name`, `word`, `formula`, `file` (problem numbers of that type in the PDF),
    `ex` (the two worked examples).
- `content/figures.json` — every figure as **ready primitives** (math coords, y up); the renderer only draws.
  Reference renderer: `tools/figsvg.mjs` (SVG). Element types: `seg`, `poly`, `fill`, `circle`, `dot`,
  `arc` (centre, r, a0→a1 CCW, n concentric strokes), `ticks` (list of short segments), `arrow`, `lbl`
  (text at `at`, size `fs`, align, string or `{kz, ru}`; `_x` / `_{xy}` = subscript). `role` = style.
  `base` = ids visible when the slide starts; everything else starts hidden. `view` = bbox, `lw` = line width,
  `fs` = label size (all in math units → scale uniformly).
- Check content any time: `node tools/validate_content.mjs` (must print OK).
- Visual check of figures: `node tools/preview_figs.mjs <out.png> [regex] [kz|ru]`.

## 3. Engine changes
### 3.1 Figure renderer `src/figure.js` (new, core)
- Draws a figure spec into a 2D canvas, two styles:
  - `chalk` (on the green chalkboard / lectern board): off-white chalk strokes with a subtle grainy edge
    (cheap: draw twice with small jitter/alpha), coloured chalk for roles, highlight = thicker + yellow glow.
  - `blueprint`: white/very light-cyan lines on the blueprint blue with grid; highlight yellow #FFE14D,
    found green #7BE15A, unknown coral #FF6B6B; fills translucent.
- Per-element state: hidden / drawing(progress 0→1) / shown; highlight; found; label override.
  Draw-on: segments by length, polys by perimeter, arcs by angle, ticks one by one, labels pop
  (scale 0.6 → 1 + opacity, 220 ms), fills fade. Sequential stagger 0.1–0.15 s when several start together.
- Fit `view` into a target rect (keep aspect, padding 4 %). Line width `lw × scale` (min 3 px at 1080p);
  font `fs × scale` (Inter 700 for vertex letters, Inter 600 values, JetBrains Mono for formulas).
- Redraw only while something animates; otherwise keep the last frame (`texture.needsUpdate` only then).
- Text in figures may be `{kz, ru}`; language switch redraws.

### 3.2 Slide kinds
**theory** — classroom with the big wall chalkboard. The board shows the figure (chalk). Left glass panel:
kicker «ТҮСІНДІРМЕ · k/6» / «ОБЪЯСНЕНИЕ · k/6», title, then lines one per click (kinetic). When a line starts,
apply its `fig` actions; tokens apply when written. The slide's cat (`cat` index 0–3, kvadrat8 cats) stands
by the board: pose/face changes per line (point → think → happy; cheer on the last line).
Optional prop (`prop`): pegs, setsquare (transparent plastic 30-60-90 + 45-45-90 set squares), sticks,
balance (cardboard triangle on a pencil tip at its centroid), plumb (plumb bob), coaster (round coaster in a
triangular frame), tiles (square tile stacks 3×3/4×4/5×5), ruler, hinge (two hinged rods), clock (round wall
clock), compass. Keep each prop small, on the desk/lectern or in the cat's paw; skip a prop if it costs too
much, never the cat.
Camera: entry pull-back (start ≈1.3× closer, outCubic 1.4 s), gentle breathing; on each line a ≤ 5 % push
toward the bbox of elements just drawn; exit push-in 250–350 ms ease-in right before the crossfade. The
board must stay fully readable: rest framing gives the board ≥ 55 % of the frame width right of the panel.

**chapter** — marvix «Noir» poster as an HTML overlay over the darkened, softly defocused classroom
(or a dark set): kicker «ТАЛДАУ · k/5» / «РАЗБОР · k/5»; the chapter `word` huge (Oswald 700, ≈ 180–220 px,
letter by letter 45 ms/glyph); the `formula` in a pill that grows from a dot (420 ms inOut); a line
«Файлдағы есептер:» / «Задачи из файла:» followed by number pills for `file`, the two `ex` numbers in the
accent orange plus a caption «Талдаймыз: №1, №2» / «Разбираем: №1, №2»; layout furniture (micro text,
pagination dots 1–5 with the current one filled, thin rails), grain + vignette. Enter with a white flash
(≈ 170 ms grow + 150 ms white + 70 ms), then everything animates in automatically. 0 steps; next click → next.

**example** — kvadrat8 problem flow with more steps:
- Step 0 (on entry, automatic): lectern board with the figure (chalk; `base` drawn quickly at the start),
  camera top-down → lowers/turns/approaches while the condition writes in the left panel. Header «МЫСАЛ k»
  (k = 1…10 within the deck) + chip «№n · <chapter name>» + `title` muted. Tokens drive the figure.
  A click during writing finishes the condition instantly (kvadrat8 behaviour).
- Step 1 (click): blueprint. Scanner wipe; camera frontal; the figure in blueprint style fills the free area
  on the left; right panel «СЫЗБА · МЫСАЛ k» / «ЧЕРТЁЖ · ПРИМЕР k»: «Берілгені:» / «Дано:» (`dano`),
  «Табу керек:» / «Найти:» (`naiti`), «Шешуі:» / «Решение:» (empty dashed lines), and at the bottom the five
  answer options as pills «A) 140°» … (wrap to 2 rows if needed).
- Steps 2…(1 + steps.length): each click writes the next solution line (kinetic, Inter for words,
  JetBrains Mono for math; `{m}` lines in mono) and applies its `fig` actions on the blueprint figure.
- Last step: answer — the correct pill turns green with a ✓ (others dim to 40 %), and a stamp line
  «Жауабы: D) 110°» / «Ответ: D) 110°» appears under Шешуі; the cat cheers.
- `maxStep = 2 + steps.length`. B toggles blueprint ↔ 3D (keeps the step), R replays the condition.
- The Шешуі panel must hold up to 5 lines + options + answer at ≥ 26 px (auto-fit font 26–34 px, lines may
  wrap; the panel itself is sized once for the final content so nothing jumps).

**summary** — classroom + board; panel title «ӨЗ БЕТІҢШЕ: ФАЙЛДАҒЫ ҚАЛҒАН ЕСЕПТЕР» / «САМОСТОЯТЕЛЬНО: ОСТАВШИЕСЯ
ЗАДАЧИ ИЗ ФАЙЛА». One click = one row: chapter name, number pills (or «—» when `nums` is empty) and the hint
in small text. On the board, the same numbers appear as chalk tiles. All four cats wave on the last row.

### 3.3 UI, keys, language
- Bottom-left: «№» button, counter «7 / 22», language toggle «ҚАЗ | РУС» (current one filled).
- Keys: → / Space / Enter / PageDown / click = next; ← / Backspace / PageUp = back; Home / End; F; B; R;
  **N** notes drawer (bottom, ≈ 28 % height, current slide's notes in the current language);
  **L** language toggle; G or a digit opens the go-to card: Enter → slide k; Shift+Enter → «№ in the file»:
  if k is a worked example → its slide, else → its chapter card with a toast
  «№k — өз бетіңше, файлдан» / «№k — самостоятельно, из файла».
- Language: default `kz`; `?lang=ru` overrides; remember in localStorage `attgeom.lang` (try/catch).
  Switching re-renders the current slide at the same step instantly. All UI strings live in `src/strings.js`
  as `{kz, ru}`. `<title>` = deck title.
- Hash `#n` = slide number (replaceState; read on load).
- Capture API for checks (like kvadrat8): `window.PERIM = { count, go(n, step), seek(p), advance(sec),
  state(), slideInfo(n), setLang(l) }`; `?capture=1` = deterministic time.

### 3.4 Look
- kvadrat8 classroom and cats (re-implemented master-animated-shorts look: one visible practical light per
  slide, rim light on cards, blue-violet shadows, violet contact pools, glossy floor), kinetic text and markers.
- marvix accents: chapter cards, pills, white flash at chapter boundaries, a very light grain + vignette
  overlay on every slide (static noise data-URI, opacity ≤ 0.06; no CSS filters).
- Every frame must keep figures and text readable from the back of a classroom: panel text ≥ 40 px,
  blueprint panel ≥ 26 px, figure labels ≥ 28 px on screen at 1920×1080.

### 3.5 Fonts
Inter, JetBrains Mono, Oswald, Caveat — subset to the characters actually used (collect from `content/*.js`,
`content/figures.json`, `src/strings.js`). Must render: Kazakh + Russian Cyrillic, Latin, digits and
`√ ² ³ ⁴ · − ⇒ ∠ △ ° ⊥ ≠ ≈ ½ α β γ δ π ₁ ₂ ≤ ≥ ✓ « » — | : /`. If a glyph is missing in a font, add a
fallback face that has it (e.g. a subset of a math-capable OFL font) and list it in the CSS stack and canvas
fonts. The check must prove coverage per font stack (fontTools cmap).

## 4. Build, checks, shots
- `package.json` (three@0.186.1, esbuild), `tools/build.mjs` → `dist/att1.html` and `dist/att2.html`
  (same bundle, the deck object selected at build time), prints sizes. Target ≤ 4 MB each.
- `tools/check.mjs [--deck att1|att2] [--lang kz|ru]` (Playwright, `chromium.launch()`): for every slide and
  every step in both languages: zero console errors, zero network requests, panel text not overflowing,
  figure fits its area, goto (Enter / Shift+Enter) works, L toggles language, N toggles notes, font coverage.
  JSON summary, exit code 1 on violations.
- `tools/shots.mjs [--deck] [--lang] [--slides 1-22] [--dir]`: 1920×1080 screenshots of key states
  (theory: final step; chapter: settled; example: end of condition, blueprint with all steps + answer;
  summary: final) + contact sheets. Look at every sheet yourself before reporting.
- README.md (Kazakh, short): what the files are, controls table, structure (22 slides), build/check commands.

## 5. Report back
Paths of dist files and their sizes, check results (both decks × both languages), where the contact sheets
are, and anything you could not do. Never commit or push.
