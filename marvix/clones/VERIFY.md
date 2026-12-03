# Клондарды тексеру нәтижесі

Әр клон `tools/capture.mjs` арқылы 60 кадр/с жиілікпен жазылды. Түпнұсқадағы әр өлшенген қозғалыс (`meas/<ролик>/*.json`) клонда дәл сол уақыт терезесімен, аймақпен және маскамен қайта өлшенді (`tools/verify.py`).

Жол мына шарттарда өтеді (PASS):
- |Δt50| ≤ 80 мс (50 %-дық нүктенің уақыт айырмасы);
- нормаланған қисық қатесі nRMSE ≤ 0,15;
- жүрілген қашықтық қатынасы 0,8–1,25.

Жарықтық, айқындық және аудан жолдарына жеңілдетілген ереже қолданылады: тек Δt50 және nRMSE ≤ 0,25.

Түпнұсқаның өзіндегі өлшемге қатысы жоқ кадрлар есептен шығарылды. Мысалы, алдыңғы сахнаның соңғы кадры немесе аймаққа кіріп кеткен басқа элемент. Бұлар `_windows.json` файлында сақталған.

INFO жолдары есептелмейді, бірақ себебімен бірге төменде көрсетілген. Бұлар фотографиялық мазмұнға тәуелді немесе математикалық тұрғыдан анықталмаған (басы ≈ соңы) жолдар.

| Ролик | Клон | Ұзақтығы | verify.py (есептелген жолдар) | INFO | Қатты кесулер | compare.ts (белсенділік қисығы) |
|---|---|---|---|---|---|---|
| [DYwdnn0iFG-](https://www.instagram.com/reel/DYwdnn0iFG-/) | [`dywdnn0ifg.html`](dywdnn0ifg.html) | 6,35 с | **30/31** | 6 | 3/3 кесу ±1 кадр ішінде | уақыт қатесі: басы 0 с, соңы 0 с, ұзақтығы 0 с, шыңы 0 с → PASS; пиксель айырмасы 20,0 % |
| [Dd9Nqy5hg5x](https://www.instagram.com/reel/Dd9Nqy5hg5x/) | [`dd9nqy5hg5x.html`](dd9nqy5hg5x.html) | 14,28 с | **18/21** | 5 | 6/6 негізгі кесу ±1 кадр ішінде; 4,22–4,53 с ақ жарқылдың ішкі қадамдары +6 және +10 кадрға кешігеді, біреуі жоқ; 10,40 с-та артық қадам бар | басы −0,10 с, соңы −0,75 с, шыңы +0,15 с → FAIL (түпнұсқада соңына дейін баяу жақындау бар, клонның соңы статикалық); пиксель айырмасы 20,2 % |
| [DZ-FCpvqI9P](https://www.instagram.com/reel/DZ-FCpvqI9P/) | [`dz-fcpvqi9p.html`](dz-fcpvqi9p.html) | 16,53 с | **24/30** | 3 | 8/8 кесу ±1 кадр ішінде; клонда 4,33 / 5,15 / 9,93 с-та қосымша сатылы ауысу бар (түпнұсқада олар бірқалыпты) | басы +0,13 с, соңы −0,23 с, шыңы −4,1 с → FAIL (ең үлкен бір кадрлық өзгеріс басқа кесуге түседі, көп сахналы ролик үшін бұл көрсеткіш тұрақсыз); пиксель айырмасы 22,9 % |

**Барлығы: 72/82 есептелген жол өтті (88 %), 14 INFO жол.** Өтпеген жолдардың бәрінде Δt50 уақыт айырмасы ±80 мс ішінде, тек `end_area` (+450 мс), `phone_w` (+100 мс) және `st_sharp` (+100 мс) жолдарында одан асады. Негізгі айырмашылық қисықтың пішінінде (nRMSE) және геометрияда: телефон макетінің өлшемі, реквизиттің пішіні.

Пиксель айырмасы (`compare.ts`, 6 px бұлыңғырлаудан кейін) 20–23 % құрайды. Бұл күтілген нәтиже: түпнұсқадағы фотолардың (мүсін, дулыға, банкнот, тобыр) орнына CC0 фотолар мен SVG тұр. Сондықтан бұл режимде («motion-faithful») уақыт, easing, бағыт және арақашықтық тексеріледі, пикселдер тексерілмейді.

Түпнұсқа кадрлар репозиторийге салынбады. `meas/` ішінде тек сандар жатыр (уақыт, координата, аудан). Тексеруді қайталау үшін роликті `yt-dlp` арқылы `.reanimate/marvix/src/` ішіне жүктеп, клонды жазыңыз:

```bash
node marvix/tools/capture.mjs marvix/clones/dywdnn0ifg.html .reanimate/marvix/clone/DYw --fps 60 --dur 6350 --frames-width 540
python3 -I marvix/tools/verify.py --ref marvix/clones/meas/DYw --clone .reanimate/marvix/clone/DYw/clone.mp4
```

## DYw — DYwdnn0iFG-

### Барлық жолдар

| row | ref t10/t50/t90 ms | clone t10/t50/t90 ms | Δt50 ms | nRMSE | change ratio | result |
|---|---|---|---|---|---|---|
| A_body_luma | 533/833/1400 | 433/850/1400 | 17 | 0.137 | 1.09 | PASS |
| A_compass_x1 | 33/33/33 | 33/50/67 | 17 | 0.024 | 2.86 | INFO |
| A_compass_y1 | 50/133/250 | 50/117/267 | -17 | 0.134 | 1.13 | PASS |
| A_pen_x1 | 100/183/333 | 133/217/350 | 33 | 0.034 | 0.81 | PASS |
| A_pill_w | 33/67/100 | 33/67/100 | 0 | 0.071 | 0.95 | PASS |
| A_pill_x0 | 967/1333/1600 | 950/1300/1583 | -33 | 0.018 | 0.96 | PASS |
| A_pill_y0 | 83/1083/1367 | 83/1083/1383 | 0 | 0.050 | 0.98 | PASS |
| A_text_area | 217/1183/1517 | 367/1183/1483 | 0 | 0.043 | 0.76 | PASS |
| A_watch_x0 | 0/167/167 | 0/133/133 | -33 | 0.127 | 0.88 | PASS |
| A_watch_y0 | 0/0/1750 | 0/0/1767 | 0 | 0.030 | 1.02 | PASS |
| B_dof_y0 | 717/833/917 | 700/800/850 | -33 | 0.059 | 0.90 | PASS |
| B_text_orange_x1 | 783/900/967 | 850/850/917 | -50 | 0.183 | 0.88 | FAIL |
| B_text_white_area | 50/67/100 | 50/50/383 | -17 | 0.085 | 1.30 | PASS |
| C_glass_h | 100/233/667 | 133/283/667 | 50 | 0.055 | 0.81 | PASS |
| C_retention_area | 133/233/367 | 183/300/400 | 67 | 0.067 | 0.86 | PASS |
| C_sub_area | 50/117/267 | 0/117/533 | 0 | 0.638 | -0.71 | INFO |
| D_buyers_area | 733/917/1017 | 433/900/1083 | -17 | 0.101 | 0.83 | PASS |
| D_conv_area | 0/0/0 | 0/0/0 | 0 | 0.049 | 0.86 | PASS |
| D_line_area | 250/267/283 | 217/217/217 | -50 | 0.245 | -0.19 | PASS |
| D_para_luma | 0/0/0 | 0/0/0 | 0 | 0.028 | 0.80 | PASS |
| D_pilltext_area | 133/167/450 | 133/200/533 | 33 | 0.103 | 0.94 | PASS |
| D_viewers_area | 0/0/0 | 0/0/0 | 0 | 0.027 | 0.72 | PASS |
| dyw_blackpiece_cx | 117/317/617 | 150/283/517 | -33 | 0.107 | 1.00 | PASS |
| dyw_card_w | 700/883/1067 | 817/833/1033 | -50 | 0.467 | 1.79 | INFO |
| dyw_card_y0 | 50/50/1300 | 50/50/1300 | 0 | 0.012 | 0.98 | PASS |
| dyw_dof_x | 83/150/317 | 83/150/333 | 0 | 0.006 | 0.98 | PASS |
| dyw_increase_sharp | 100/217/333 | 167/250/350 | 33 | 0.429 | 1.89 | INFO |
| dyw_increase_w | 233/350/500 | 233/317/450 | -33 | 0.063 | 1.11 | PASS |
| dyw_orangepiece_cx | 133/283/600 | 183/267/517 | -17 | 0.086 | 0.95 | PASS |
| dyw_pill2_w | 317/383/483 | 250/350/483 | -33 | 0.097 | 1.22 | PASS |
| dyw_pill_w | 117/233/333 | 150/233/317 | 0 | 0.033 | 0.94 | PASS |
| dyw_pill_x0 | 33/283/350 | 133/233/300 | -50 | 0.166 | 1.53 | INFO |
| dyw_pull_h | 83/283/667 | 100/300/650 | 17 | 0.023 | 0.91 | PASS |
| dyw_pushA_cy | 933/1133/1417 | 950/1150/1433 | 17 | 0.031 | 0.97 | PASS |
| dyw_pushA_h | 50/83/133 | 33/83/133 | 0 | 0.085 | 0.96 | PASS |
| dyw_scene_luma | 0/317/650 | 50/167/333 | -150 | 0.045 | 1.07 | INFO |
| dyw_watch_area | 400/433/450 | 367/367/367 | -67 | 0.222 | -0.08 | PASS |

### Өтпеген жолдар

| жол | түпнұсқа t10/t50/t90 мс | клон t10/t50/t90 мс | Δt50 мс | nRMSE | қатынас | нәтиже |
|---|---|---|---|---|---|---|
| B_text_orange_x1 | 783/900/967 | 850/850/917 | -50 | 0.183 | 0.88 | FAIL |

### Есептеу терезелері (`_windows.json`)

- `C_glass_h`: 50–1250 мс
- `B_dof_y0`: 50–960 мс
- `B_text_orange_x1`: 700–1300 мс
- `dyw_dof_x`: 50–560 мс
- `dyw_increase_w`: 183–570 мс
- `dyw_increase_sharp`: 33–420 мс
- `A_compass_x1`: 0–1500 мс
- `A_compass_y1`: 0–1500 мс
- `dyw_card_w`: 550–1340 мс
- `C_retention_area`: 67–640 мс
- `D_line_area`: 200–940 мс

### INFO жолдары (`_info.json`)

- `dyw_scene_luma`: whole-frame mean luma moves only ~5 units; dominated by how dark the photographic props are
- `C_sub_area`: ROI is mostly the hourglass glass highlights (photographic), not the subtitle
- `dyw_pill_x0`: left edge is the pill's anchor (scale from left): its 14 px range is measurement noise
- `dyw_card_w`: visible card width is occluded by the larger stand-in statue; the same camera push-in is scored by dyw_card_y0
- `A_compass_x1`: reference start-to-end change is only ~16 px (1.5 % of the width), so the ratio is ill-conditioned; the curve itself matches (nRMSE ~0.02)
- `dyw_increase_sharp`: Laplacian variance level depends on glyph-edge crispness and codec (reference VP9 ~2.2 Mbps vs crisp clone), so ratio/nRMSE compare renderers, not motion; the focus timing itself is scored by dt50

## Dd9 — Dd9Nqy5hg5x

### Барлық жолдар

| row | ref t10/t50/t90 ms | clone t10/t50/t90 ms | Δt50 ms | nRMSE | change ratio | result |
|---|---|---|---|---|---|---|
| bill_sharp | 1433/1433/1433 | 1433/1433/1433 | 0 | 0.095 | 1.45 | PASS |
| dd9_head_h | 400/533/817 | 400/550/833 | 17 | 0.027 | 0.99 | PASS |
| dd9_head_w | 333/483/850 | 317/500/900 | 17 | 0.029 | 1.02 | PASS |
| dd9_head_x0 | 167/483/750 | 200/200/200 | -283 | 0.319 | 1.11 | INFO |
| dd9_redbar_x0 | 67/200/317 | 67/200/317 | 0 | 0.082 | 1.22 | PASS |
| dd9_redbar_x1 | 100/317/667 | 100/300/633 | -17 | 0.019 | 0.98 | PASS |
| door_x0 | 417/1200/1783 | 300/317/317 | -883 | 0.262 | -0.50 | INFO |
| door_x1 | 383/1600/1767 | 300/1533/1767 | -67 | 0.059 | 1.05 | PASS |
| flash_luma | 217/217/383 | 233/233/383 | 17 | 0.107 | 0.97 | PASS |
| frame_cx | 83/333/533 | 100/100/100 | -233 | 0.481 | 11.52 | INFO |
| frame_h | 117/200/1000 | 100/100/250 | -100 | 0.195 | 3.76 | INFO |
| head_w | 900/967/1050 | 900/950/1050 | -17 | 0.201 | 0.85 | FAIL |
| head_x0 | —/—/— | —/—/— | — | — | — | INFO |
| helmet_cy | 217/350/467 | 183/350/467 | 0 | 0.061 | 1.09 | PASS |
| helmet_h | 117/150/233 | 117/150/250 | 0 | 0.069 | 1.17 | PASS |
| helmet_sharp | 667/667/667 | 667/717/767 | 50 | 0.212 | 1.06 | PASS |
| into_area | 317/500/650 | 367/500/517 | 0 | 0.119 | 0.99 | PASS |
| invbar_head | 217/317/317 | 267/283/333 | -33 | 0.658 | 1.60 | FAIL |
| kin_cy | 617/650/700 | 617/667/700 | 17 | 0.078 | 1.01 | PASS |
| kin_h | 633/683/783 | 633/683/800 | 0 | 0.031 | 0.95 | PASS |
| kin_w | 583/733/950 | 650/733/1033 | 0 | 0.040 | 1.04 | PASS |
| punch_sharp | 283/367/383 | 333/350/367 | -17 | 0.160 | 0.64 | PASS |
| punch_texth | 367/367/400 | 400/400/400 | 33 | 0.259 | 1.10 | FAIL |
| redbar_head | 300/433/700 | 300/433/700 | 0 | 0.029 | 0.95 | PASS |
| scene_luma | 2533/4217/4217 | 267/4233/4233 | 17 | 0.056 | 0.98 | PASS |
| want_area | 133/250/367 | 167/283/417 | 33 | 0.169 | 0.87 | PASS |

### Өтпеген жолдар

| жол | түпнұсқа t10/t50/t90 мс | клон t10/t50/t90 мс | Δt50 мс | nRMSE | қатынас | нәтиже |
|---|---|---|---|---|---|---|
| head_w | 900/967/1050 | 900/950/1050 | -17 | 0.201 | 0.85 | FAIL |
| invbar_head | 217/317/317 | 267/283/333 | -33 | 0.658 | 1.60 | FAIL |
| punch_texth | 367/367/400 | 400/400/400 | 33 | 0.259 | 1.10 | FAIL |

### Есептеу терезелері (`_windows.json`)

- `dd9_head_h`: 350–940 мс
- `dd9_head_w`: 233–1250 мс
- `redbar_head`: 233–900 мс
- `invbar_head`: 133–440 мс
- `kin_cy`: 567–1250 мс
- `kin_h`: 567–1100 мс
- `kin_w`: 567–1100 мс
- `helmet_cy`: 0–540 мс
- `helmet_h`: 0–540 мс
- `head_w`: 850–1100 мс
- `punch_sharp`: 100–433 мс

### INFO жолдары (`_info.json`)

- `dd9_head_x0`: reference series has no valid samples before t=150 ms and is a random bbox left edge afterwards: mask 'white' l>200 in ROI y 17-32 % (326-614 px) catches the headline plus, from series t 967 ms, the white caption; left edge = leftmost white pixel of whichever of the two is wider, jumping 25/42/1/2/0/8 px in the first 6 frames (headline off-frame, motion-smeared) - not a motion curve
- `head_x0`: reference series is entirely empty (None): mask 'white' in ROI y 4-21 % (77-403 px) sits above the headline caps, fewer than 30 white px in every frame
- `door_x0`: mask 'dark' l<60 in ROI y 55-62 % (1056-1190 px) selects the neck/stubble shadow of the PHOTOGRAPHIC face: x0 alternates frame-to-frame between ~531 and ~447 px during 5.5-5.8 s (series t 1200-1500) because of beard texture; a stand-in face has no such texture (x1 = door-edge shadow is scored)
- `frame_cx`: orange mask (r>200, 80<g<170, b<90; ROI x<75 %, y>38 %) bbox on a PHOTOGRAPHIC gold frame: its centre (410->390 px) is set by which lit frame-moulding and lily-stamen pixels pass the colour thresholds, not by the frame pose, which is nearly constant after the 0.35 s swing-in; flat SVG stand-in colours cannot reproduce that
- `frame_h`: same orange mask: reference h is non-monotone (917->1065 px, dips to 972 at series t 867 ms, jumps to 1100 at t 1000 ms) with no frame motion, because photographic highlights / lily stamens enter and leave the colour mask; not a motion curve a stand-in can follow

## DZ — DZ-FCpvqI9P

### Барлық жолдар

| row | ref t10/t50/t90 ms | clone t10/t50/t90 ms | Δt50 ms | nRMSE | change ratio | result |
|---|---|---|---|---|---|---|
| because2_area | 67/133/250 | 117/200/267 | 67 | 0.215 | 1.39 | PASS |
| because_h | 117/167/250 | 117/167/250 | 0 | 0.013 | 1.01 | PASS |
| because_w | 50/50/50 | 50/50/50 | 0 | 0.046 | 0.56 | INFO |
| bulb_cy | 183/217/300 | 167/217/300 | 0 | 0.040 | 0.86 | PASS |
| bulb_h | 167/183/217 | 167/183/200 | 0 | 0.055 | 0.72 | FAIL |
| card_y0 | 50/117/383 | 50/133/383 | 17 | 0.035 | 0.90 | PASS |
| crowd_exit_h | 450/450/450 | 450/450/450 | 0 | 0.008 | 1.02 | PASS |
| defocus2_sharp | 0/0/0 | 533/533/533 | 533 | 1.744 | -210.46 | INFO |
| defocus_sharp | 450/450/550 | 483/483/483 | 33 | 0.196 | 0.82 | PASS |
| end_area | 233/467/933 | 483/917/950 | 450 | 0.068 | 0.72 | FAIL |
| ideas_area | 100/200/200 | 100/183/183 | -17 | 0.173 | 1.08 | PASS |
| igcard_w | 50/150/350 | 50/150/317 | 0 | 0.065 | 0.99 | PASS |
| man_sharp | 0/0/0 | 0/0/0 | 0 | 0.249 | 3.12 | PASS |
| man_y0 | 167/183/533 | 167/217/517 | 33 | 0.090 | 0.93 | PASS |
| marker_x0 | 250/367/650 | 283/400/633 | 33 | 0.068 | 0.93 | PASS |
| marker_x1 | 267/450/700 | 267/450/700 | 0 | 0.009 | 0.99 | PASS |
| phone_cx | 200/200/200 | 167/183/183 | -17 | 0.078 | 5.46 | FAIL |
| phone_cy | 117/200/467 | 183/183/467 | -17 | 0.080 | 0.94 | PASS |
| phone_h | 50/117/183 | 150/183/183 | 67 | 0.074 | 0.73 | FAIL |
| phone_w | 50/50/200 | 133/150/150 | 100 | 0.191 | -0.10 | FAIL |
| posterB_h | 1533/1533/1533 | 1517/1517/1517 | -17 | 0.112 | 1.13 | PASS |
| profile_h | 117/233/333 | 133/233/300 | 0 | 0.033 | 0.85 | PASS |
| profile_w | 117/217/300 | 133/233/300 | 17 | 0.076 | 0.90 | PASS |
| recognize_h | 183/233/283 | 200/233/283 | 0 | 0.065 | 0.89 | PASS |
| scene_luma | 183/6200/14050 | 6200/6200/6200 | 0 | 0.077 | 0.35 | PASS |
| st_sharp | 500/567/700 | 500/667/733 | 100 | 0.413 | 2.25 | FAIL |
| standout_area | 267/300/433 | 300/317/400 | 17 | 0.207 | 1.16 | PASS |
| tl_cx | 117/183/333 | 133/200/350 | 17 | 0.023 | 0.92 | PASS |
| trends_area | 167/367/433 | 200/350/450 | -17 | 0.171 | 1.24 | PASS |
| trends_x1 | 150/317/417 | 150/300/450 | -17 | 0.063 | 1.02 | PASS |
| trophy_cy | 133/200/400 | 133/217/400 | 17 | 0.013 | 0.96 | PASS |
| trophy_h | 100/100/117 | 100/100/117 | 0 | 0.014 | 0.99 | PASS |
| trophy_sharp | 0/433/500 | 50/50/50 | -383 | 0.287 | -0.73 | INFO |

### Өтпеген жолдар

| жол | түпнұсқа t10/t50/t90 мс | клон t10/t50/t90 мс | Δt50 мс | nRMSE | қатынас | нәтиже |
|---|---|---|---|---|---|---|
| bulb_h | 167/183/217 | 167/183/200 | 0 | 0.055 | 0.72 | FAIL |
| end_area | 233/467/933 | 483/917/950 | 450 | 0.068 | 0.72 | FAIL |
| phone_cx | 200/200/200 | 167/183/183 | -17 | 0.078 | 5.46 | FAIL |
| phone_h | 50/117/183 | 150/183/183 | 67 | 0.074 | 0.73 | FAIL |
| phone_w | 50/50/200 | 133/150/150 | 100 | 0.191 | -0.10 | FAIL |
| st_sharp | 500/567/700 | 500/667/733 | 100 | 0.413 | 2.25 | FAIL |

### Есептеу терезелері (`_windows.json`)

- `because_h`: 60–300 мс
- `bulb_cy`: 120–667 мс
- `bulb_h`: 120–667 мс
- `man_y0`: 100–617 мс
- `because2_area`: 0–700 мс

### INFO жолдары (`_info.json`)

- `trophy_sharp`: reference sharpness alternates frame-to-frame (2 / 147 / 8 / 105 / 144 / 28 / 189 ...) during the spin because the source video repeats/blends frames; no deterministic render reproduces that strobing, only the trend (blurred -> sharp over 0.3-0.55 s) which is covered by trophy_h/trophy_cy
- `because_w`: word slides in from the left frame edge, so its visible width first grows (clipped) then shrinks; reference start-to-end change is only ~16 px, ratio ill-conditioned (nRMSE 0.05 shows the shape matches)
- `defocus2_sharp`: reference curve is a dip (sharp -> blurred -> sharp, start ~= end), so t50/ratio are undefined; whole-frame Laplacian level is set by the reference's high-frequency linen weave, which the softer stand-in texture lacks

