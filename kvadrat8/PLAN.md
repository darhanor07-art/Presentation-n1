# kvadrat8: «Квадрат теңдеулерге келтірілетін теңдеулер» (Алгебра, 8-сынып, 8.2.2.7)

A 3D deck for a single 45-minute lesson, in Kazakh, built on the **power/** engine (three.js r186, esbuild, single offline HTML).
The scenario is `kvadrat8/scenario.docx`, written by `tools/make_scenario.py`; the teacher's speech lives there.
The visual look comes from the **master-animated-shorts** skill
(`/tmp/claude-0/-home-user-Presentation-n1/d859c24b-4c97-534a-9cf7-1786b873c5e5/scratchpad/mas/unz/master-animated-shorts/`).
It covers LOCKED LIGHT, LOCKED LOOK v3, the character body plan, ACTING.md and LIGHT.md. The skill is paid and licensed:
**never copy its files into the repo.** Re-implement the look in our own code.

## Standing requirements (from the user, all earlier decks)
- One click = one line; kinetic text; marker highlights on key words.
  - A word never moves after it has appeared.
  - The condition panel opens once, already at full size, and never resizes while text is written.
- Problem slides go: top-down camera → the camera lowers, turns and approaches while the condition is written → **blueprint** step («Берілгені / Табу керек / Шешуі», no stamp table) → **Кеңес** (hint).
  - Problem slides never show answers. Examples (Мысал) show their full solution.
- Bottom-left «№» button and digit keys: Enter goes to a slide, Shift+Enter goes to a problem (Есеп k = slide k + 11).
  - Keys: → ← Space, B (blueprint ↔ 3D), F (full screen), R (replay).
- No title slide.
- Smooth crossfade between slides: no black frame, no freeze.
  - Prebuild the next slide, use one shared shadow map, queue key presses during a transition.
- Single offline HTML.
  - Textures are base64 webp; fonts are subsetted with Kazakh letters (ә ғ қ ң ө ұ ү һ і).
  - Math glyphs that must render: ⁴ ² ₁ ₂ ≥ ≠ − ± · √.
- Answers go only in `answers/answers.html`, never inside the deck.

## The look (master-animated-shorts, adapted to a classroom)
- **Cast:** four cat mascots, painted on canvas as flat 2D cards standing in a lit 3D world.
  - They are original designs, not copies of the meme photos.
  - Body plan:
    - bean or rounded-square head, about 40% of the height, slightly tilted;
    - narrow body with no neck;
    - "noodle" limbs (curved strokes);
    - small round dark mitten paws;
    - cat ears and a tail.
  - Outline is warm near-black **#160C0E**: about 0.1 × head radius on the head, 8.5 px on the body at 2x, heavier along the bottom.
  - Lilac side shade **#E2D3DB** covers the outer ~20% of the face, on the side away from the key light.
  - Default face: a tapered brow with a flat-topped half-oval eye under it, and a small leaf mouth.
  - Face kit:
    - happy: upright ovals;
    - shock: rings with dots, for "t < 0 жарамайды!";
    - laugh: `> <`;
    - thinking: squiggle mouth;
    - wink.
  - Faces swap on one frame, are held, and come with a head tilt.
  - Characters:
    1. **Батыр мысық** — ginger fur; hero marker: a white Kazakh felt hat (ақ қалпақ) with a dark ornament band; holds a bowl of baursaks.
    2. **Күшті мысық** — white fur; muscular arms; hero marker: a red sweatband; holds a dumbbell.
    3. **Сәнқой мысық** — grey fur; hero marker: black sunglasses and a gold chain.
    4. **Мерекелік мысық** — tabby; hero marker: a red Santa hat; holds a wrapped gift box. No branded drinks.
  - One cat hosts each slide as a narrator, with a pose and face that react to the step. The cat of the matching group stars on its own problem slide.
- **Light (LOCKED LIGHT):**
  - Each slide has one visible practical light: the classroom window sun, a desk lamp, or the Sun in the solar system slide. It glows, lights the cats, draws the rim and casts the shadow.
  - Every card has a rim crescent in the light's colour, about 9 px, outside the outline, thick toward the light. Do this with a card shader.
  - Shadows are blue-violet, never grey: low violet hemisphere/fill.
  - Cards cast real shadows via a hidden alphaTest shadow twin.
  - A violet contact pool (#1A0E38, opacity 0.6) sits under feet and props.
  - Floors and desks are glossy (roughness ≈ 0.3).
  - Bloom only on hot highlights (lamp, Sun), if the cost is acceptable in SwiftShader. Otherwise use a sprite glow.
- **Set:**
  - A classroom: lavender plaster walls, a green chalkboard, parquet floor, desks (wood_light), a window with a sun shaft, a cork board.
  - Comic accents: sweat drop, sparkles, speed lines.
  - Equations appear as **3D tiles/cards** on the desk or chalkboard, e.g. `[x²]² − 5[x²] + 4 = 0`. The substitution animation flips every `x²` tile to a `t` tile.

## Textures (HF FLUX.2-klein, generated locally)
- New in `kvadrat8/assets/tex/`: chalkboard, wall_plaster, corkboard, space, sun, mercury, venus, earth, mars, jupiter, saturn.
  - Prompts are in `tools/texture_prompts.json`.
  - Prep them with `perimeter/tools/prep_textures.py`, or a copy with this manifest.
- Reuse from perimeter/power: parquet, wood_light, wood_dark, paper, giftwrap, tile_orn, rug, napkin.

## Slides (20)
| # | Kind | Content |
|---|---|---|
| 1 | group | «Топқа бөлінейік» — the 4 cats on a stage/desk, each with its group name. Text: «Карточкаңдағы мысықты тап — сол сенің тобың». The camera visits each cat. |
| 2 | blitz | «Жылдам 6»: 6 questions on the chalkboard. Each click shows the next question, then its answer, so it takes 12 clicks. Q: D formula → D = b² − 4ac; D < 0 → түбірі жоқ; Виет for x² + px + q = 0 → x₁ + x₂ = −p, x₁·x₂ = q; x² = 9 → x = ±3; x² = −4 → түбірі жоқ; t² − 5t + 6 = 0 → 2 және 3. |
| 3 | goal | Тақырып, оқу мақсаты 8.2.2.7, 3 дескриптор (from the scenario). |
| 4 | theory | Алмастыру идеясы: x⁴ − 5x² + 4 = 0 → x⁴ = (x²)² → tiles x² flip to t → t² − 5t + 4 = 0. |
| 5 | theory | Биквадрат теңдеу ax⁴ + bx² + c = 0 (a ≠ 0); t = x², **t ≥ 0**. 3D number line with the t ≥ 0 half lit and the negative half greyed out with a cross. |
| 6 | algorithm | Blueprint style, 4 steps: 1) жаңа айнымалы + шарт; 2) квадрат теңдеуді шешу (D / Виет); 3) жарамсыз түбірлерді алып тастау; 4) кері алмастыру, жауап. |
| 7 | Мысал 1 | x⁴ − 5x² + 4 = 0 → t = 1; 4 → x = ±1; ±2 (full solution) |
| 8 | Мысал 2 | x⁴ + 2x² − 3 = 0 → t = 1; t = −3 < 0 жарамайды (cat shock face) → x = ±1 |
| 9 | Мысал 3 | (x² − 2x)² − 2(x² − 2x) − 3 = 0, t = x² − 2x (t can be negative here!) → t = 3; −1 → x = 3; −1; 1 |
| 10 | pair | «Шешімді құрастыр» (жұптық). Rules: A қояды, Ә тексереді, then they swap. Visual: 5 paper cards shuffled on the desk; they fly in and scatter, with step numbers hidden as «?». Show variant names А / Ә / Б and their equations only: x⁴ − 13x² + 36 = 0; (x + 2)² − 7(x + 2) + 10 = 0; x⁴ − 2x² − 8 = 0. **Never show the correct order.** |
| 11 | pair score | Ұпай: қатесіз 3 ★★★, 1 түзету 2 ★★, көмекпен 1 ★. «Б нұсқасы: t₂ = −2 неге жарамайды? — түсіндір». |
| 12 | Есеп 1 | Батыр мысық тобы: x⁴ − 10x² + 9 = 0. Hint: «t = x², t ≥ 0; Виет: t₁ + t₂ = 10, t₁·t₂ = 9» |
| 13 | Есеп 2 | Күшті мысық тобы: x⁴ + 3x² − 4 = 0. Hint: «Бір t теріс шығады — ол жарай ма?» |
| 14 | Есеп 3 | Сәнқой мысық тобы: (x² + x)² − 8(x² + x) + 12 = 0. Hint: «t = x² + x; әр t үшін x² + x = t квадрат теңдеуін шеш» |
| 15 | Есеп 4 | Мерекелік мысық тобы: (2x − 1)² − 5(2x − 1) + 4 = 0. Hint: «t = 2x − 1; соңында 2x − 1 = t сызықтық теңдеуін шеш» |
| 16 | defence | Қорғау критерийлері: алмастыру дұрыс; квадрат теңдеу дұрыс шешілді; барлық түбір табылды, жарамсызы алынды; түсіндіре алады. Peer grading with stickers. |
| 17 | individual | «Жеке жұмыс»: 1) x⁴ − 17x² + 16 = 0; 2) x⁴ + 5x² + 6 = 0; 3) (x − 3)² − 3(x − 3) − 4 = 0; 4*) (x² + 1)² − 6(x² + 1) + 5 = 0. Show the 3 descriptors as checkboxes. No answers. |
| 18 | stickers | «Бағалау парағы»: a 3D sheet on the desk; a sticker sheet peels and stickers fly into cells. Legend: green = «Өзім шештім», yellow = «Аздап көмек керек болды», red = «Әлі түсінбедім». Rows are the stages: Жұптық жұмыс, Топтық жұмыс, Жеке жұмыс, Белсенділік. |
| 19 | reflection | «Күн жүйесі» — a 3D solar system with the Sun at the centre and 6 planets on orbits (textures from HF). Clicks reveal the planet labels in order: Меркурий «Өте ұнады, бәрін түсіндім!», Венера «Ұнады, түсінікті», Жер «Жақсы, бірақ сұрағым бар», Марс «Қиындау болды», Юпитер «Көмек керек», Сатурн «Ұнамады, түсінбедім». The planets orbit slowly. The text: «Стикеріңе атыңды жазып, планетаға жапсыр». |
| 20 | homework | Үй тапсырмасы: x⁴ − 20x² + 64 = 0; (x + 1)² − (x + 1) − 6 = 0; x⁴ − x² − 12 = 0. The 4 cats wave goodbye: «Сау болыңдар!» |

## Other deliverables
- `answers/answers.html`:
  - blitz answers;
  - pair-work orders (variants А, Ә, Б and their roots);
  - Есеп 1–4 with roots and a short solution;
  - individual work 1–4;
  - homework.
- Roots:
  - pair work: А ±2; ±3 · Ә 0; 3 · Б ±2;
  - Есеп 1–4: ±1; ±3 · ±1 · −3; −2; 1; 2 · 1; 2,5;
  - individual: ±1; ±4 · түбірі жоқ · 2; 7 · 0; ±2;
  - homework: ±2; ±4 · −3; 2 · ±2.
- `printables.html` (+ PDF): A4 landscape **sticker assessment sheet** for a group of 6 names × 4 stages, with a legend; an A4 **«Күн жүйесі» poster** with the Sun and 6 labelled planet orbits and space for stickers.
- `scenario.docx` slide numbers must match this table. Update `tools/make_scenario.py` FLOW/SPEECH to 20 slides.
