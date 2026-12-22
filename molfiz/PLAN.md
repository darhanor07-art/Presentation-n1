# molfiz: «Молекулалық физика» (EDUCON оқулығы, 123–135 б.), Kazakh 3D deck

Only a presentation is asked for: no ҚМЖ, no answers file. The examples show their solutions on the slides, as in the textbook.
Base: copy the **power/** engine (Kazakh physics deck, three.js r186, single offline HTML). Reuse textures from power/, perimeter/ and kvadrat8/.

## Standing requirements (all earlier decks)
- One click = one line. Kinetic text with marker highlights; a word never moves after it appears.
- The text panel opens once at full size and never resizes while text is written.
- Example slides go: top-down camera → the camera lowers, turns and approaches while the condition is written → **blueprint** step («Берілгені / Табу керек») → **ШЕШУІ** (green card), revealed on click.
  - The 3D scene shows values as labels, vectors and dimension lines.
  - Unknowns show only «?».
  - No stamp table.
- Bottom-left «№» button and digit keys: Enter goes to a slide, Shift+Enter goes to a **мысал** number (1–24).
  - Keys: → ← Space, B, F, R.
- No title slide. Smooth crossfades with no black frame or freeze; prebuild the next slide; one shared shadow map.
- Single offline HTML. Kazakh fonts must cover ә ғ қ ң ө ұ ү һ і, plus the maths glyphs used: ₀ ₁ ₂ ₐ ν ρ ⁻ ¹ ² ³ ⁴ ⁵ ⁶ ⁷ ⁸ ⁹ ⁰ · √ ≈ ⇒ → ° ½ ⅓ ⅔.
  - If a glyph is missing from the fonts, render it with HTML `<sub>`/`<sup>` or fraction markup, never tofu.
  - The mean bar in v̄ and Ē: use a CSS overline or a combining macron that renders correctly.
  - Fractions (N/Nₐ, 3/2 …) should use a real stacked-fraction component in the blueprint and in the formula cards.
- Text at least 48 px at 1920×1080, except dense formula cards (≥ 36 px).

## Formula-card design (from the user's reference image)
A light-blue box (#DCEDF3) with a thin orange border (#F2B27A), black serif-like maths, in three stacked parts:
1. **Quantity box:** `M → Мольдік масса → [кг/моль]`
2. **Formula box** (narrower): `M = m₀ · Nₐ`
3. **Bullets** under it for each symbol: `«Nₐ» → Авогадро тұрақтысы → [Nₐ = 6,02·10²³ моль⁻¹]`

Use this card on every formula theory slide (6–8, 10–15) as an HTML panel next to the 3D scene. The parts appear one per click: quantity → formula → bullets. Slide 40 (summary) shows all cards in a grid.

## Slides (40): theory and its examples interleaved, as in the textbook
Мысал numbers follow the textbook, and Shift+Enter k opens Мысал k through a mapping table, not an offset.

| # | Slide | 3D scene / content |
|---|---|---|
| 1 | Молекулалық физика — жылулық құбылыстарды қарастыратын физика бөлімі. Жылулық құбылыстар: температураның өзгеруі мен фазалық ауысу. Екі әдіс: Термодинамика (ішкі құрылымын ескермей, энергия түрленулері) және МКТ (атомдар мен молекулалардан тұрады деген болжам). | Ice → water → steam in three glass vessels, molecules speeding up from left to right; two branch cards for the two methods. |
| 2 | МКТ-ның негізгі қағидалары: 1) барлық дене атомдардан тұрады; 2) атомдар үздіксіз ретсіз қозғалады; 3) атомдар бір-біріне тартылады, ал өте жақын қашықтықта тебіледі. | Particle box; two atoms with a spring-like bond; F(r) arrows flip from attraction to repulsion. |
| 3 | Атом — дененің бөлінбейтін ең ұсақ бөлшегі; Молекула — заттың химиялық қасиетіне ие ең кіші бөлігі. | Big H₂O, O₂, CO₂ and He models. |
| 4 | Диффузия — бір заттың молекулаларының екінші заттың молекулалары арасына еніп кетуі. | Two gas chambers (blue/red); the partition lifts and the particles mix. |
| 5 | Броундық қозғалыс — сұйықта немесе газда қалқып жүрген өте ұсақ қатты бөлшектің молекулалар соққысынан бейберекет қозғалуы. | A pollen grain jiggling among molecules, leaving a zig-zag trail. |
| 6 | Зат мөлшері ν [моль]; ν = N/Nₐ = m/M; Nₐ = 6,02·10²³ моль⁻¹. | 1 mole flask with a counter; formula card. |
| 7 | Мольдік масса M [кг/моль]; M = m₀·Nₐ. Заттың массасы m [кг]; m = m₀·N. | Balance scale weighing 1 mole of different substances (H₂ 2 г, He 4 г, H₂O 18 г, O₂ 32 г). |
| 8 | **Мысал 1** — 20 моль газ, N — ? | Gas cylinder |
| 9 | **Мысал 2** — 1 кг су, ν — ? | Water jug, 1 кг |
| 10 | **Мысал 3** — азот, бір молекуланың массасы | N₂ molecule on a "molecular balance" |
| 11 | Молекулалар концентрациясы n [м⁻³]; n = N/V; V — көлем [м³] | Two cubes with different densities of particles |
| 12 | **Мысал 4** — текше ыдыс 0,2 м, 4 моль | Glass cube with edge labels 0,2 м |
| 13 | **Мысал 5** — мыстағы еркін электрондар | Copper lattice block with electron cloud |
| 14 | Термодинамикалық параметрлер: p, V, T. Температура — молекулалардың хаосты қозғалысының орташа кинетикалық энергиясының өлшемі. Термометр — температураны өлшейтін аспап. | Vessel with gauge, volume piston, thermometer |
| 15 | Температура шкалалары: Цельсий (1742, 0 °C мұз ериді, 100 °C су қайнайды), Кельвин (1848, 0 К — абсолют ноль), Фаренгейт (1724, 32 °F / 212 °F), Реомюр (1730, 0 °R / 80 °R). **T = 273 + t** | Four big thermometers side by side with aligned melting/boiling levels |
| 16 | **Мысал 6** — 4 К → °C | Thermometers K and °C |
| 17 | **Мысал 7** — 17 °C → К | same scene, different values |
| 18 | **Мысал 8** — −27 °C → К | same scene, frost |
| 19 | **Мысал 9** — T = 8t болатын температура | Two thermometers with ratio bracket 8× |
| 20 | **Мысал 10** — белгісіз термометр X | Thermometer X with 10–70 scale next to °C |
| 21 | Идеал газ — молекулалары шексіз аз көлем алатын және тек соқтығысқанда әрекеттесетін газ. МКТ-ның негізгі теңдеуі: p = ⅓ m₀ n v̄² = ⅔ n Ēк; p = nkT; ρ = n m₀ ⇒ p = ⅓ ρ v̄² | Molecules hitting a piston wall, pressure gauge |
| 22 | **Мысал 11** — сутегі, v̄ = 800 м/с, ρ = 2,4 кг/м³ | Hydrogen balloon |
| 23 | **Мысал 12** — ρ = 1,35·10⁻³ г/см³, p = 11·10⁴ Па | Gas vessel with molecule speed arrow «?» |
| 24 | Ēк = (3/2)kT; k = 1,38·10⁻²³ Дж/К. Универсал газ тұрақтысы R = k·Nₐ = 8,31 Дж/(моль·К): 1 моль идеал газдың температурасын 1 К-ге арттыруға қажет энергия | Cold and hot gas: slow/blue vs fast/red molecules |
| 25 | **Мысал 13** — аргон, 27 °C | Argon tube (violet glow) |
| 26 | **Мысал 14** — гелий, 567 °C | Heated helium tube |
| 27 | **Мысал 15** — T 3 есе азайды | Piston vessel, gauge drops |
| 28 | **Мысал 16** — T 5 есе артты | same vessel, gauge rises |
| 29 | Орташа квадраттық жылдамдық v̄ = √(3RT/M) = √(3kT/m₀) | Molecule racetrack: H₂ fast, O₂ slow |
| 30 | **Мысал 17** — азот, 83,1 м/с, T — ? | N₂ molecule with speed arrow |
| 31 | **Мысал 18** — оттегі, 160 м/с, T — ? | O₂ molecule |
| 32 | **Мысал 19** — O₂ және H₂ жылдамдықтарының қатынасы, 14 К | Two molecules race |
| 33 | Менделеев–Клапейрон: pV = νRT; pV = (m/M)RT = (N/Nₐ)RT | Vessel with gauge, piston and thermometer linked |
| 34 | **Мысал 20** — оттегінің тығыздығы, 4·10⁵ Па, 320 К | Oxygen cylinder |
| 35 | **Мысал 21** — колба 0,8 л, 3·10²² гелий атомы, 10⁵ Па | Flask |
| 36 | **Мысал 22 (түзетілген)** — гелий ыдысы, қысым төмендеді | Vessel with valve |
| 37 | Дальтон заңы: p = p₁ + p₂ + p₃ + … | Two gases mixed in one vessel; gauges add up |
| 38 | **Мысал 23** — сутегі 1,3·10⁵ Па + азот 0,1·10⁵ Па | Mixture vessel |
| 39 | **Мысал 24** — азот 0,2·10⁵, сутегі 0,1·10⁵, гелий 0,4·10⁵ Па | Three-gas mixture |
| 40 | **Формулалар жинағы** — the formula cards in a grid, in the style of the reference image | Bright board with cards flying in |

Group theory texts may be split over more lines, one line per click. Keep each example's condition exactly as below.

## Example data (verified numerically; the solutions go on the slides)
Use Nₐ = 6·10²³ моль⁻¹, k = 1,38·10⁻²³ Дж/К, R = 8,31 Дж/(моль·К), unless the textbook says otherwise.

1. 20 моль газы бар баллондағы газ молекулаларының санын табыңыз. — ν = N/Nₐ ⇒ N = ν·Nₐ = 20·6·10²³ = 1,2·10²⁵
2. Массасы 1 кг судағы зат мөлшерін табыңыз (M = 18·10⁻³ кг/моль). — ν = m/M = 1/(18·10⁻³) ≈ 55,6 моль
3. Азоттың мольдік массасы 0,028 кг/моль. Бір молекуласының массасын табыңыз. — N = 1: 1/Nₐ = m₀/M ⇒ m₀ = M/Nₐ = 0,028/(6·10²³) ≈ 4,67·10⁻²⁶ кг
4. Әр қабырғасының ұзындығы 0,2 м текше ыдыста 4 моль газ бар. Молекулалар концентрациясын табыңыз. — V = a³ = 0,008 м³; N = ν·Nₐ = 24·10²³; n = N/V = 3·10²⁶ м⁻³
5. Мыстағы еркін электрондар концентрациясын табыңыз (электрондар саны атомдар санына тең; M = 0,0635 кг/моль; ρ = 9000 кг/м³). — N = Nₐ·m/M; V = m/ρ ⇒ n = Nₐ·ρ/M = 6·10²³·9000/0,0635 ≈ 8,5·10²⁸ м⁻³
6. 4 К температура Цельсий шкаласында қанша болады? — T = 273 + t ⇒ t = 4 − 273 = **−269 °C** (the textbook's −263 °C is an arithmetic error)
7. 17 °C температураны Кельвин шкаласына айналдырыңыз. — T = 17 + 273 = 290 К
8. −27 °C температураны Кельвин шкаласына айналдырыңыз. — T = −27 + 273 = 246 К
9. Кельвин шкаласының көрсетуі Цельсий шкаласының көрсетуінен 8 есе үлкен. Бұл қандай температура? — T = 8t; 8t = 273 + t ⇒ 7t = 273 ⇒ t = 39 °C (T = 312 К)
10. Белгісіз термометрде мұздың еру температурасы 10 °X, судың қайнау температурасы 70 °X. 10 °C қанша °X болады? — 100 °C ↔ 60 °X ⇒ 1 °C = 0,6 °X; 10·0,6 = 6; 10 + 6 = 16 °X
11. Сутегі молекулаларының орташа квадраттық жылдамдығы 800 м/с, тығыздығы 2,4 кг/м³. Қысымын табыңыз. — p = ⅓ρv̄² = ⅓·2,4·800² = 512 000 Па = 0,512 МПа
12. Тығыздығы 1,35·10⁻³ г/см³, қысымы 11·10⁴ Па газ молекулаларының орташа квадраттық жылдамдығын табыңыз. — ρ = 1,35 кг/м³; v̄ = √(3p/ρ) = √(3·11·10⁴/1,35) ≈ 494 м/с ≈ 500 м/с
13. Аргон газының температурасы 27 °C. Атомының орташа кинетикалық энергиясын табыңыз. — T = 300 К; Ēк = (3/2)kT = 1,5·1,38·10⁻²³·300 = 6,21·10⁻²¹ Дж
14. Температурасы 567 °C гелий газы атомының орташа кинетикалық энергиясын табыңыз. — T = 840 К; Ēк = 1,5·1,38·10⁻²³·840 ≈ 1,74·10⁻²⁰ Дж
15. Газ молекулаларының концентрациясын өзгертпей, температурасын 3 есе азайтса, қысымы қалай өзгереді? — p = nkT; p₁/p₂ = T₁/T₂ = 3 ⇒ p₂ = p₁/3, 3 есе азаяды
16. … температурасын 5 есе арттырса? — p₂ = 5p₁, 5 есе артады
17. Азот молекулаларының орташа квадраттық жылдамдығы 83,1 м/с (M = 28 г/моль). Температурасын табыңыз. — T = v̄²M/(3R) = 83,1²·28·10⁻³/(3·8,31) ≈ 7,76 К
18. Оттегі молекулаларының орташа квадраттық жылдамдығы 160 м/с (M = 32 г/моль). Температурасын табыңыз. — T = 160²·32·10⁻³/(3·8,31) ≈ 32,9 К
19. 14 К температурада оттегі мен сутегі молекулаларының орташа квадраттық жылдамдықтарының қатынасын табыңыз (M(O₂) = 32·10⁻³, M(H₂) = 2·10⁻³ кг/моль). — v̄(O₂)/v̄(H₂) = √(M(H₂)/M(O₂)) = √(1/16) = 1/4
20. Қысымы 4·10⁵ Па, температурасы 320 К оттегінің тығыздығын табыңыз (M = 32·10⁻³ кг/моль). — pV = (m/M)RT ⇒ ρ = pM/(RT) = 4·10⁵·32·10⁻³/(8,31·320) ≈ 4,81 кг/м³
21. Көлемі 0,8 л колбада 3·10²² гелий атомы бар, қысымы 10⁵ Па. Әр атомның орташа кинетикалық энергиясын табыңыз. — pV = NkT ⇒ kT = pV/N; Ēк = (3/2)·pV/N = 3·10⁵·0,8·10⁻³/(2·3·10²²) = 4·10⁻²¹ Дж
22. **(шарты түзетілген)** Көлемі 10 л ыдыста 27 °C температурада гелий бар, қысымы 10⁵ Па. Ыдыстан біраз гелий алынғанда қысым 0,9·10⁵ Па болды, температура өзгермеді. Қанша гелий алынды? (M = 4·10⁻³ кг/моль) — Δp·V = (Δm/M)RT ⇒ Δm = Δp·V·M/(RT) = 10⁴·0,01·4·10⁻³/(8,31·300) ≈ 1,6·10⁻⁴ кг = 0,16 г
23. Ыдыстағы сутегінің қысымы 1,3·10⁵ Па, азоттың қысымы 0,1·10⁵ Па. Ыдыстағы қысымды табыңыз. — p = p₁ + p₂ = 1,4·10⁵ Па
24. Азот 0,2·10⁵ Па, сутегі 0,1·10⁵ Па, гелий 0,4·10⁵ Па. Ыдыстағы қысымды табыңыз. — p = 0,7·10⁵ Па

## Visual quality
- Molecules as glossy shaded spheres (CPK colours: O red, H white, N blue, C dark grey, Cu copper, He/Ar violet/cyan) with InstancedMesh, moving by a time-based pure function (deterministic, no dt accumulation).
- Glass vessels (transmission is too heavy: use transparent MeshPhysicalMaterial without transmission, a fresnel-like rim, and additive highlights), metal gauges with animated needles, thermometers with mercury columns.
- Budgets: ≤ 150 draw calls, ≤ 300k triangles; smooth in SwiftShader.
- Settings: a clean, bright lab/classroom look with a soft gradient sky. Blueprint steps as in power/.

## Checks
- `check.mjs`: 40 slides, 24 examples at the mapped slides, goto (Shift+Enter 1 → slide 8, 24 → slide 39), panel overflow, label overlap, font coverage, zero console errors, zero network requests, 0 violations.
- `transitions.mjs`: no black frames, memory stable.
- Shots of every slide: look at them.
