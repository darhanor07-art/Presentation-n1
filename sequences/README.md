# sequences — Vox-движок и урок 10 класса

Урок: **[`grade10/`](grade10/README.md)** — «Числовые последовательности», 10 класс (Дело № 10, Kahoot + QR).
Презентация 6 класса удалена (есть в истории git).

| Путь | Что это |
|---|---|
| `lib/vox-deck.js`, `lib/vox.css` | Движок Vox-коллажа на `marvix/lib/mx.js` |
| `assets/img/` | Вырезки и фото; `assets/img/v/` — запечённые варианты с тенью (`-sh`) и размытием (`-bl`), `tools/bake_variants.py` |
| `SPEC.md` | Грамматика Vox, палитра, типы слайдов |
| `tools/` | `audit_overlap.mjs`, `check_content10.py`, `make_kahoot10.py`, `capture_shards.mjs`, рисовалки `draw_*.py` |

## Движок v2
- **Бесшовность:** 12 переходов камеры (drop, arc, push, string, lens, pullout, along, whip, roll, turn, sheet, glide).
- **Параллакс:** 4 слоя (подложка 0.6, стол 1.0, предметы 1.2, передний план 1.8), коллаж под каждым слайдом.
- **Производительность:** в DOM смонтирован только текущий слайд (и предыдущий во время перехода), картинки грузятся лениво для текущего и соседних, тени и размытия запечены в webp — CSS/SVG-фильтров нет.
- **Проверка перекрытий:** `NODE_PATH=/opt/node-tools/node_modules node sequences/tools/audit_overlap.mjs sequences/grade10/index.html`.
- **Превью:** `node sequences/tools/capture_shards.mjs <outDir> --fps 30 --shards 4` (по умолчанию `grade10/index.html`).
