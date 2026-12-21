# Үш ай Gold марафоны

Ережеп, Шағбан және Рамазан (1448 һ.ж., 10.12.2026 – 10.03.2027) айларындағы Gold пакетінің нормаларын жүргізетін жеке трекер. Екі экран, солға-оңға сырғытып ауысады: «Бүгін» — Оқу · Зікір · Намаз · Жаттау санаттары, бүгінгі норма мен ползунок, дәл санды енгізу; «Ай» — орындалуға қарай өсетін 3D құрма ағашы (8 бөлік белгісі, ай ауыстырғыш, «Толығырақ» парағы). Ағаш Blender-де жасалып, three.js арқылы көрсетіледі. Сайт claude.ai артефакты ретінде жарияланады.

## Құрылымы

| Жол | Не |
|---|---|
| `index.html`, `css/app.css` | Бет және түнгі «кино-алтын» стилі |
| `js/data.js` | Нормалар, ай мерзімдері, ағаш бөліктері, 30-пара тізімі |
| `js/dates.js`, `js/logic.js` | Жергілікті күн көмекшілері және таза логика (норма, кесте, өсу, сыйлықтар) |
| `js/store.js` | Сақтау: artifact `db` (жеке `data/users/<uid>`) және `localStorage` кэші |
| `js/ui.js`, `js/charts.js`, `js/main.js` | Көрініс, диаграммалар, іске қосу |
| `js/scene/` | 3D сахна (three.js 0.186.1, бетке cdn.jsdelivr.net арқылы import map-пен жүктеледі) |
| `vendor/three/` | three.js-тің өзгертілмеген көшірмесі — тек тесттерге (`tests/cdn-route.mjs` CDN сұрауларын осында бағыттайды) |
| `assets/`, `blender/build_palm.py` | Blender-де жасалған ағаш, постерлер және оларды құрастыратын скрипт |
| `tests/` | `logic.test.mjs`, `merge.test.mjs`, `mock-claude.mjs`, `shots.mjs`, `scene-shots.mjs`, `scene-page-shots.mjs`, `scene-sandbox.html` |

Сақтау: күн жазбасы `day_YYYY-MM-DD`, сондай-ақ `settings` және `memo` құжаттары. Бұлт қолжетімсіз болса, деректер осы құрылғыда (`goldMarathon.v1`) сақталады, ал Баптаулардан JSON көшіруге/жүктеуге болады.

## Іске қосу

```bash
python3 -m http.server 8765 -d marathon
# http://localhost:8765/
```

## Тексеру

```bash
node --test marathon/tests/logic.test.mjs marathon/tests/merge.test.mjs   # логика + екі құрылғыны біріктіру
node marathon/tests/shots.mjs                      # Playwright: скриншоттар + тексерулер (сервер жұмыс істеп тұруы керек)
```

Скриншоттар `marathon/tests/out/` папкасына түседі (git-ке кірмейді). Тест күнін бекіту үшін `globalThis.__MARATHON_TODAY = '2026-12-20'` қойылады.

## Ағаш ассеттерін қайта жасау

```bash
<venv>/bin/python marathon/blender/build_palm.py [--preview] [--posters]
```

`bpy==5.3.1` орнатылған виртуалды орта керек. Нәтиже `assets/` папкасына түседі (`palm.glb`, `palm.json`, `poster.jpg`, `goal.jpg`).

## Жариялау

Артефакт бірнеше файлдан тұрады: `index.html`, `css/`, `js/` (бумаланбаған ES модульдер), `assets/palm.json`, `assets/poster.jpg`, `assets/goal.jpg`.
`PLAN.md`, `README.md`, `blender/`, `tests/`, `vendor/` жарияланбайды.

- **three.js** бетке `cdn.jsdelivr.net/npm/three@0.186.1` арқылы жүктеледі (артефакт ережесі рұқсат еткен CDN).
- **`palm.glb`** артефакт файлы ретінде қабылданбайды, сондықтан ол артефактке **asset** болып жүктеледі (`upload_asset`). Оның `/_blob/<id>` мекенжайы `index.html`-дегі `<meta name="palm-glb">` тегінде тұрады. Жергілікті серверде бұл мекенжай жоқ болса, `js/scene/palm.js` `assets/palm.glb` файлын алады.
- Модельді қайта жасағанда: жаңа `palm.glb`-ді asset ретінде қайта жүктеп, `palm-glb` мета тегіндегі мекенжайды жаңарту керек.
- Мүмкіндіктер (capabilities): `db`, `user`, `ui` (`claims: "all"`), `assets`.
