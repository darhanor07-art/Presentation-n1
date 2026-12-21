# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- Primary: an 11th-grade mathematics teacher in Kazakhstan who presents two geometry lessons from the АТТ test files №1 and №2 and narrates every slide in person. The class is taught in Russian; the teacher writes to us in Kazakh.
- Audience in the room: 11th-grade students (16–17 years old) preparing for the АТТ test, each holding the printed Russian АТТ file.

## Product Purpose
Two 45-minute lessons, one deck per АТТ file:
- №1 «Треугольники: определение, виды, элементы» (angles, triangle inequality, median, height, bisector).
- №2 «Треугольники: теоремы Пифагора, Евклида, синусов и косинусов» (plus the 30°/45°/60° right triangles).

Each deck opens with an explainer of the formula page, then works through two problems of each type taken from the file, then lists the remaining file problems for independent work. Success: students recognise each problem type and its formula, follow a full worked solution, and solve the remaining ten problems from the file.

## Positioning
Every number, condition and answer option comes from the real АТТ files; every figure is drawn to scale from the solved values; known misprints in the files are flagged for the teacher. Neither deck is a generic “triangles” slideshow.

## Operating Context
- Shown on a large touch panel or TV in a classroom; the teacher clicks or uses the keyboard, standing at the panel.
- The teacher speaks; the deck never plays narration. One click reveals one line.
- Offline single HTML file on the school computer; no installs, no network.
- Companion material already delivered: a Kazakh PDF with all 40 solutions, original problem crops and an answer key.

## Capabilities and Constraints
- On-screen text: Russian only (confirmed). No language switch.
- Lesson length: 45 minutes each (confirmed).
- No mascots or cartoon characters; the audience is 11th grade (confirmed).
- No title slide; the first slide already teaches.
- Two decks with the same structure and behaviour; only the content differs.
- Speaker notes per slide; go-to-slide control; keyboard navigation (→ ← Space Enter, F, N, R, Home/End).
- Answers of the problems left for independent work never appear in the decks.

## Brand Commitments
The teacher's earlier decks in this repository share: a hook question answered at the end, a travelling detail that carries meaning across slides, one continuous world with seamless camera moves, section label and progress always visible, one click = one line with key terms marked after they land, a solving order (condition → unknown → formula → solution → check → answer), A–E options with the correct one circled, speaker notes on N, a Kazakh README, a preview video, and automated checks (fonts, overlap, text size).

## Evidence on Hand
- `content/att1.js`, `content/att2.js`: problem types, examples, conditions, solution steps, answer options (Russian text present for all on-screen strings).
- `content/figures.json`: 32 figures built to scale.
- `content/solutions_kz.js`, `solutions/*.pdf`: all 40 solutions.
- `solutions/img/*.png`: crops of the original problems.

## Product Principles
1. The АТТ file is the source of truth: wording, numbers, options, answers.
2. The teacher's voice leads; one idea per click, nothing moves on its own except the motion inside that click.
3. Figures are true to scale, and the highlight follows the spoken word to the exact element.
4. Both lessons share one structure, so students learn the method, not the layout.
5. Serious, adult tone for 16–17-year-olds.

## Accessibility & Inclusion
Readable from the back row of a classroom: body text at least 48 px and figure labels at least 36 px on a 1920×1080 stage; colour is never the only carrier of meaning (line style and labels repeat it).
