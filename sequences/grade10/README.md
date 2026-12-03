# Дело № 10 · Числовые последовательности (10 класс) — Vox

Презентация на 90 минут (16:20–17:50): 35 слайдов урока. Один непрерывный проезд камеры по столу детектива, жёстких склеек нет. Содержание — `SCENARIO.md`, устройство и переходы — `SPEC.md`.

## Файлы

| Файл | Что это |
|---|---|
| `index.html` | Колода: слайды 1–35 как данные; движок `../lib/vox-deck.js`, материалы `../lib/vox.css`, картинки `../assets/img/` |
| `SCENARIO.md` | Сценарий урока (источник всех чисел и ответов) |
| `SPEC.md` | Техническое задание: переходы, слои параллакса, картинки |
| `kahoot/kahoot-import.xlsx`, `kahoot/questions.csv` | 10 вопросов для импорта в Kahoot (csv в UTF-8 с BOM) |
| `preview.mp4` | Запись всей колоды (см. ниже) |
| `../tools/make_kahoot10.py` | Пересобирает `kahoot/*` |
| `../tools/check_content10.py` | Сверяет `index.html` и xlsx/csv со `SCENARIO.md` |

## Клавиши

- Вправо, Пробел, Enter, клик: следующий щелчок или слайд. Влево: назад (короткий проезд 0,6 с).
- Home / End: первый / последний слайд. F: полный экран. N: заметки. R: повторить слайд.
- Слайд 31: **K** вставить ссылку на игру Kahoot (QR перерисуется, ссылка запомнится в браузере), **P** показать PIN крупно.
- Слайд 33: клавиши 1–9 и 0 (= вопрос 10) наезжают на карточку вопроса, Esc возвращает к сетке.
- Параметры адреса: `?capture=1` детерминированная шкала времени для записи кадров; `?kahoot=<url>` ссылка для QR.

## Kahoot

1. В Kahoot: «Создать» → импорт из таблицы → `kahoot/kahoot-import.xlsx` (вопрос, 4 ответа, время 20 или 30 с, номер верного).
2. На уроке запустите игру в классическом режиме; на слайде 31 нажмите **K**, вставьте ссылку, затем **P** для PIN.
3. Ответы и правила для разбора — на слайде 33 (и в `SCENARIO.md`).

Пересборка файлов Kahoot после правок: `python3 sequences/tools/make_kahoot10.py`; сверка: `python3 sequences/tools/check_content10.py` (должно быть `mismatches: 0`).

## Как записать превью

```bash
NODE_PATH=/opt/node-tools/node_modules node sequences/tools/capture_shards.mjs /tmp/g10frames --page grade10/index.html
ffmpeg -framerate 30 -i /tmp/g10frames/%05d.jpg -c:v libx264 -crf 26 -pix_fmt yuv420p -movflags +faststart sequences/grade10/preview.mp4
```

Превью: `sequences/grade10/preview.mp4`.
