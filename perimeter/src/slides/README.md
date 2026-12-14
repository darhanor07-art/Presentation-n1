# Сцены задач — API для авторов (rect.js, sq.js, circ.js)

Задача k (11–40) = слайд k + 7. Сцена — функция-строитель `(ctx) => void` в `SCENES[k]`.
Образец — `src/slides/tri.js` (10 готовых сцен). Спецификация содержимого — `SCENES.md`, тексты/стороны — `src/data/problems.js`
(их не править). Заглушки в rect.js / sq.js / circ.js (`placeholder()`) нужно заменить настоящими сценами.

```js
import * as THREE from 'three';
import * as kit from '../kit/index.js';
const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);

function s14(ctx) {
  ctx.focus([0, 0, 0], 14, { halfW: 12, halfH: 6 }).plane('H');   // центр, масштаб сцены, половины размеров фигуры
  ctx.env({ sky: ['#4a8ddb', '#d8e7f4', '#6d8a58'] });             // необязательно
  const R = ctx.root;
  R.add(kit.ground('grass', 14 * 70, 0.3));                         // земля (всегда!)
  const bed = kit.slab([[-12, 6], [12, 6], [12, -6], [-12, -6]], 0.12, M('soil', { repeat: 0.5, antiTile: true }));
  bed.userData.bp = 'fill'; R.add(bed);                             // главный объект: рёбра + заливка на чертеже
  // стороны (id — из problems.js, у задачи 14: a, b, p, q)
  const y = 0.2;
  ctx.side('a', [[P3(-12, y, 6), P3(12, y, 6)], [P3(12, y, -6), P3(-12, y, -6)]]);   // 2 отрезка, подпись на длинном/ближнем
  ctx.side('b', [[P3(12, y, 6), P3(12, y, -6)], [P3(-12, y, -6), P3(-12, y, 6)]]);
  ctx.side('p', [[P3(-12, y, 6), P3(12, y, 6), P3(12, y, -6), P3(-12, y, -6), P3(-12, y, 6)]], { closed: true });
  ctx.side('q', [[P3(-4, y, 0), P3(4, y, 0)]]);
  ctx.on('laps', (t) => {});                                        // событие из {n#laps:…}
  ctx.update((dt, t) => {});                                        // анимация — чистая функция времени (см. ниже)
}
export const SCENES = { 14: s14 };
```

## Что делает движок сам
Небо-градиент, туман, свет (Hemisphere + один Directional с тенью 2048, камера тени по `focus`), окружение для отражений,
хореография камеры (сверху → опускается/поворачивается/приближается; потом вид перпендикулярно фигуре с dolly-zoom),
кинетический текст условия, рисование сторон, подписи, чертёж (рёбра, сетка, размерные линии), панель «Дано/Найти/Решение», подсказка.
Сцена только **строит объекты** и **регистрирует геометрию сторон**.

## ctx
| Член | Назначение |
|---|---|
| `ctx.root` | `THREE.Group` — сюда добавлять всё |
| `ctx.scene`, `ctx.THREE`, `ctx.kit`, `ctx.problem` | сцена, three, помощники, данные задачи (`sides`, `dano`, `on` …) |
| `ctx.focus(center, size, {halfW, halfH, bp:{center,halfW,halfH}})` | центр кадра (Vector3 или `[x,y,z]`), `size` — радиус/масштаб сцены (по нему туман, тень, near/far, пунктир), `halfW/halfH` — **фактические** половины размеров фигуры (для плоскости H: по X и по Z; для V: по X и по Y) — по ним считается кадр. `bp` — другой кадр для чертежа. Поля `ctx.f.center / halfW / halfH` можно менять в `update` (камера следует; пример — задача 2). |
| `ctx.plane('H')` или `ctx.plane({normal: V3, up: V3})` | плоскость фигуры. `H` — пол (вид сверху = план, север = −Z вверх экрана). Вертикальная: normal смотрит на зрителя (+Z), up — вверх (+Y). По умолчанию `H`. |
| `ctx.view({endPolar, turn, endDist})` | редко: угол конца условия (°, по умолчанию 54 / 76), поворот (26°), множитель дистанции |
| `ctx.env({sky:[top,horizon,ground], fog:[near,far]\|null, sun:V3, sunI, hemiI, envI, exposure, extent})` | небо/туман/солнце. По умолчанию туман `[9·size, 48·size]`. |
| `ctx.side(id, paths, opts)` | зарегистрировать сторону (ниже) |
| `ctx.on(event, fn(t))` | событие из разметки `{n#event:…}`; движок также рисует `problem.on[event]` |
| `ctx.update(fn(dt, t))` | покадровая анимация. `t` — время слайда (с), `dt` — шаг. |
| `ctx.since(event)` | секунды с момента события или `-1` — **основной способ анимировать по событию** |
| `ctx.label(text, {color, kind:'chip'\|'unk'\|'tag'\|'plain'\|'formula'\|'letter', anchor:V3, out:V3, noBp})` | своя HTML-подпись у 3D-точки; `l.show(t)` / `l.hide()` / `l.set(text)`; `l.anchor` можно менять |
| `ctx.reveal(id)` | вручную «нарисовать» сторону (обычно не нужно — рисуется по тексту) |
| `ctx.track(obj)` | отдать на освобождение при уходе со слайда (canvas-текстуры kit делает сам) |
| `ctx.tex(id, {repeat, rotation, offset})` | текстура или `null`, если файла ещё нет |
| `ctx.hud` | DOM-слой поверх сцены (для теории) |

### Детерминизм
`update` и обработчики событий должны быть **чистыми функциями времени** (`t`, `ctx.since('laps')`), а не накапливать `dt`:
в режиме проверки время двигается фиксированными шагами, при быстром проигрывании (клик во время набора текста) сцена
досчитывается без рендера. Никакого `Math.random()` — только `kit.rng(seed)`.

## Стороны: `ctx.side(id, paths, opts)`
* `paths` — массив отрезков/ломаных; каждый — массив `Vector3` в мировых координатах (поднимите над поверхностью: y≈0.1–0.3 для H;
  для V сместите по normal на 0.05–0.1). Одна ломаная = один «отрезок» группы. Можно `{pts, closed, anchors…}` вместо массива.
* Метки берутся из `problems.js`: `label` (на самый длинный отрезок), `labels[i]` (по отрезкам), `all` (на каждый).
  Порядок путей = порядок `labels`. Цвета/пунктир/«?» — движок.
* `opts`: `closed` (замкнутый контур — окружность из ≥40 точек распознаётся как круг), `anchors:[V3|null,…]` (точка подписи
  на каждый путь), `kind:'seg'|'contour'|'circle'|'diam'|'radius'` (по умолчанию: открытая → `seg`; замкнутая → `contour`/`circle`),
  `out:V3` (внешняя нормаль подписи/размерной линии, иначе от центра фигуры в плоскости), `labelOff` (вынос подписи, доля `size`, 0.1),
  `dim` (вынос размерной линии на чертеже, доля `size`, 0.12), `append:true` (добавить пути к уже зарегистрированной группе).
* `seg` на чертеже получает размерную линию со стрелками и выносными; `contour`/`circle` — линию (пунктир для `q`) и подпись; `diam`/`radius` — линия
  со стрелками + метка центра.
* Неизвестная величина — группа `q` (`color:'q'`): белый пунктир и подпись «?»; **ответов в подписях быть не должно**.
* `area` (заливка квадрата/многоугольника, `problems.js: area:true`) — берётся `paths[0]`.
* Сторону можно регистрировать позже, в обработчике события (текст уже дошёл до токена — линия нарисуется сразу).
* Все id из `problems.js[k].sides` обязаны быть зарегистрированы (проверяет `tools/check.mjs`).

## Единицы и масштаб
* 1 ед. = 1 м для больших сцен; для мелких предметов выбирайте масштаб так, чтобы фигура была ≈ 6–25 ед. (см. SCENES.md); пропорции точные.
* `focus.size` ≈ радиус фигуры вместе с окружением (6–30), он задаёт масштаб света/тумана/пунктира.
* Земля: `kit.ground(tex, size·70, rpu)` — `rpu` = тайлов на единицу (трава ≈ 0.3 при 1 ед. = 1 м).
* Бюджет: ≤150 draw calls, ≤300k треугольников, повторяющееся — `InstancedMesh` (`treesScatter`, `fenceAlong` уже так делают).

## Чертёж (blueprint) — теги `userData.bp`
* без тега: у каждого `Mesh` строятся белые рёбра (`EdgesGeometry`, порог 28°), остальное исчезает;
* `'fill'` — рёбра + полупрозрачная синяя заливка (главные плоские объекты: участок, плитка, лист);
* `'hide'` — не показывать на чертеже (всё декоративное: деревья, мебель, земля, мелкий реквизит). Тег на `Group` скрывает всё поддерево.
* `InstancedMesh` по умолчанию скрыт. Тонкие трубки/верёвки лучше пометить `'hide'` и дать контур через `kit.annoLine(pts, {layers:[1]})`.

## Kit (`src/kit/`, `import * as kit from '../kit/index.js'`)
Материалы и текстуры
* `mat(texId | '#hex', {repeat:n|[u,v], rotation, offset:[u,v], rough, metal, tint, emissive, emissiveIntensity, side, transparent, opacity, antiTile, phys:{clearcoat…}, basic})` — нет файла текстуры → нейтральный цвет-заглушка.
  `antiTile:true` — для больших повторяющихся поверхностей (второй сэмпл повёрнутый 0.37× + низкочастотный шум яркости).
  UV у `slab/ring/ground` мировые (юнит = 1 → `repeat` = «тайлов на единицу»).
* `canvasTex(draw(g, w, h), w, h)` — процедурная текстура (освобождается сама); `textTex(text, {w,h,bg,fg,font,radius})` — табличка;
  `netTexture(color, cells)` — рабица с альфой.
Геометрия (все возвращают `Mesh`, тени включены; `{pos:[x,y,z]}` во всех)
* `ground(texId, size, rpu, {y,x,z,tint})`, `plane(w, d, material, {x,y,z})` — горизонтальный прямоугольник;
* `slab(points2D[[x,z]…], depth, material, {uv:'world'|'fit', y, bevel, holes:[pts], sideMat})` — экструзия многоугольника вверх (низ в y=0);
  `uv:'fit'` растягивает текстуру на bbox (фото, коврик);
* `ring(rIn, rOut, h, mat)`, `disc(r, h, mat)`, `box(w,h,d,mat,{pos, rot, center})` (низ по центру), `cyl(rTop,rBot,h,mat,{seg,center})`, `sphere(r,mat)`,
  `torus(R,r,mat)`, `lathe(profile[[r,y]…], mat)`, `tube(points, r, mat, closed, {round: радиус_углов | smooth:true})` — проволока/верёвка/кромка;
  `roundedPath(points, rad, closed)`; `offsetPoly(pts2D, d)` — сдвиг выпуклого многоугольника наружу (рамка, дорожка), `pointInPoly([x,z], pts)`.
Ограждения и расстановка
* `fenceAlong(path, {type:'wood'|'rail'|'net'|'picket', height, step, closed})` → Group, `g.setPartial(0..1)` — достроить долю длины;
* `postsAlong(path, step, count, {h, mat, start})` → Group, `g.posts[]` — отдельные столбы (анимация «вырастания»: `scale.y`);
* `tree({h, kind:'round'|'pine'|'apple', seed})`, `treesScatter({minX,maxX,minZ,maxZ,exclude(x,z)}, n, seed, {h:[min,max]})` (InstancedMesh),
  `treesAlong(path, step, count, {h, kind})` → `g.trees[]`; `bush({s,seed})`, `rock({s,seed})`, `rng(seed)`.
* `water({w,d} | {r} | points2D, texId, {y, x, z, speed, repeat})` — вода с бегущей текстурой (анимация подключается сама).
Предметы: `table(w,d,h,mat)`, `bench(len,{s})`, `lamp(h)`, `house(w,d,h)`, `car(color,{s})`, `person(color,{s,pants,skin,hair})`
(`userData.gait(phase)`), `priceTag(text,{s})`, `labelSign(text,{w,h})`.
Аннотации и движение
* `rightAngleMark(corner, dirA, dirB, size)`, `crossMark(center, dirA, dirB, size)`, `annoLine(points, {color, w, layers:[0,1], dashed})`
  — тонкие линии поверх сцены (слой 0 — реальность, 1 — чертёж);
* `trailLine(points, color, {closed, width, glow, y})` → `g.set(0..1)` (светящийся след), `g.pointAt(p)`;
* `moveAlong(obj, path, {closed, trail:'#hex', stride})` → `{group, set(p)}` — объект бежит по ломаной (`R.add(m.group)`, в `update` вызывать `m.set(p)` по `since(...)`);
* `segLine(color, w, {glow, dashed})` → `.set(a, b)` — динамический отрезок (двигаемый на месте).
Камера (для теории): `orbitCam({center, dist, polar, azimuth, fov, off})` → `ctx.camera(fn)`.

## Типичные приёмы
* Событие + анимация: `const e = ctx.since('laps'); mv.set(e < 0 ? 0 : Math.min(1, e / 6));`
* «Вырастает» по событию: `obj.scale.setScalar(e < 0 ? 0.001 : easeOut(clamp(e / 0.6)))`.
* Не раскрывать ответ геометрией (см. «Не раскрывать» в SCENES.md): не ставьте лишние столбы/деревья/планки.
* Подписи с неизвестным — только через `ctx.side('q', …)`; своё `ctx.label` — для ценников, «0,5 м» и т.п. (значения из условия).
* Текст в 3D (canvas) использует Inter 800 / JetBrains Mono — шрифты уже загружены к моменту сборки сцены.

## Сборка и проверки (запускать с `NODE_PATH=/opt/node-tools/node_modules` для playwright)
```
node tools/build.mjs [--out dist/perimeter.html]
node tools/check.mjs [--file dist/perimeter.html] [--slides 18-27]      # все слайды по умолчанию; списки через запятую: 18-20,25
node tools/shots.mjs [--file dist/perimeter.html] [--slides 18-27] [--dir <outdir>]   # 1920×1080 + контактные листы sheet_*.jpg
```
Параллельным авторам: у каждого свой `--out`/`--dir` (например `--out /tmp/mybuild.html --file /tmp/mybuild.html --dir /tmp/myshots`).
Режим проверки: `file.html?capture=1#N` → `window.PERIM.go(slide, step)`, `.seek(0..1)` (прогресс условия), `.advance(sec)`, `.state()`.
Шаги слайда задачи: 0 — условие, 1 — чертёж, 2 — подсказка. Клавиши: →/Пробел/Enter вперёд, ←/Backspace назад, **B** — реальность↔чертёж,
**R** — заново, **G** или цифра — окно перехода, **F** — полный экран.
Шрифты: `tools/make_fonts.py` (нужен fonttools; `FONT_SRC` — каталог с node_modules: inter-ui, jetbrains-mono, @fontsource/oswald, @fontsource/caveat).

## Добавлено позже (аддитивно)
* **Замкнутые контуры групп `p` и `q` рисуются автоматически со сдвигом НАРУЖУ** от фигуры (≈ `0.05·focus.size` в плоскости фигуры; для окружности — радиус + сдвиг),
  чтобы цветные заданные стороны под ними оставались видны. Сцена регистрирует **точный** контур фигуры (без ручных смещений!).
  Опции `ctx.side`: `offset: число` (сдвиг в ед. сцены; `0` — не сдвигать), для стороны ‑ `dim`/`labelOff` (вынос размерной линии/подписи, доля `size`).
  Не относится к `area`, `diam`, `radius` и разомкнутым путям.
* `ctx.label(text, {…, hideBp: true})` — подпись, скрываемая на чертеже (для «реальных» меток вроде «2,5 м» у планки).
* `ctx.focus(..)`: центр лучше брать по центру bbox фигуры, `halfW/halfH` — реальные половины размеров; в чертеже есть запас под размерные линии.
* Кадр конца условия: фигура занимает ≈ 55–65 % свободной области (правее панели).
* Панель условия теперь растёт вместе с набором текста (в начале виден только заголовок).
* Формулы в тексте теории (`{f:…}`) не переносятся по строкам: каждый токен `f` — неразрывный фрагмент.
* Чертёж для вертикальной/нестандартной сцены: `ctx.view({endPolar, turn})` — например `turn: 90` ставит камеру вдоль оси X (см. задачу 10, «линейка уходит вдаль»).
* Тонкие трубки и т.п. помечайте `bp = 'hide'` и рисуйте контур `kit.annoLine(.., {layers:[1]})`.
