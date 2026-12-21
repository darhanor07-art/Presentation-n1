# Design: «Чертёжный лист» — Swiss sheet in motion

## Direction
- **Anchor (frontend-design): Swiss.** Geometry was the native subject of the International Typographic Style, so the lesson reads as a series of Swiss construction posters rather than slides. The safe default for school decks (pastel cards, mascots, clip-art) was rejected; the teacher also asked to remove the cats for 11th grade.
- **Differentiator:** every figure builds itself on a squared Swiss grid like a construction drawing, and the single orange accent follows the teacher's words: the word in the text and the element of the figure it names light up at the same moment.
- **World:** one continuous drafting sheet. Each slide is a region of it, and the camera glides between regions (entry pull-back, step close-ups, an overview of the whole sheet in the finale). This follows the teacher's earlier decks (one world, seamless camera) and bang-motion's anti-PPT laws (shot-size changes, the camera unifies scenes).

## Tokens
| Token | Value |
|---|---|
| Paper | `#FFFFFF`; grid `#ECECF0`, major grid `#DDDDE3` (48 / 240 world px) |
| Ink | `#141416`; muted `#6E6E76`; karaoke grey `#B9B9C0` |
| Accent (only one) | International Orange `#FF4F00`: current element, key-term underline, answer ring, current step number |
| Type | Inter (text and math, tabular numerals), Inter Display (titles and big numerals), DejaVu Sans only for ∠ ⊥ ∈ |
| Sizes (1920×1080) | titles 68 px, theory lines 40 px, condition 42 px, solution 30–40 px (auto-fit), figure labels ≥ 34 px |
| Structure | 96 px margins; text column 96–960 px on a white backdrop; figure zone 1010–1840 px; hairline rules |

## Motion
- Words appear with the voice (grey → ink); key terms get an orange underline after they land (marvix karaoke + marker).
- Camera: glide 1.0–1.9 s (in-out cubic, arc on long moves) → settle 1.25 s from 1.1× (entry pull-back); step close-ups ≤ 1.3× with 0.9 s moves.
- Figures draw on (segments by length, arcs by angle, labels pop); found values become inverse ink tags; the correct option is ringed by a hand-drawn orange ellipse.
- One special moment per lesson: the finale overview of the whole sheet.

## Patterns kept from the teacher's earlier decks
Hook question answered at the end · travelling scene (truss / 3-4-5 rope) reused in the finale · section and progress always visible · one click = one line · solving order rail (Условие → Дано → Решение → Ответ) · A–E options with the correct one ringed · notes on N, «№» go-to · single offline HTML · preview video · speech script · automated checks.

## Bans honoured (impeccable craft floor)
No eyebrows above headings, no glass or gradient text, no mascots, no monospace costume, colour never the only carrier (line style, labels and tags repeat it).
