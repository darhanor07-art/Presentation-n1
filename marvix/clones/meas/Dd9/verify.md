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

18/21 rows pass (5 INFO rows not counted: dd9_head_x0: reference series has no valid samples before t=150 ms and is a random bbox left edge afterwards: mask 'white' l>200 in ROI y 17-32 % (326-614 px) catches the headline plus, from series t 967 ms, the white caption; left edge = leftmost white pixel of whichever of the two is wider, jumping 25/42/1/2/0/8 px in the first 6 frames (headline off-frame, motion-smeared) - not a motion curve; door_x0: mask 'dark' l<60 in ROI y 55-62 % (1056-1190 px) selects the neck/stubble shadow of the PHOTOGRAPHIC face: x0 alternates frame-to-frame between ~531 and ~447 px during 5.5-5.8 s (series t 1200-1500) because of beard texture; a stand-in face has no such texture (x1 = door-edge shadow is scored); frame_cx: orange mask (r>200, 80<g<170, b<90; ROI x<75 %, y>38 %) bbox on a PHOTOGRAPHIC gold frame: its centre (410->390 px) is set by which lit frame-moulding and lily-stamen pixels pass the colour thresholds, not by the frame pose, which is nearly constant after the 0.35 s swing-in; flat SVG stand-in colours cannot reproduce that; frame_h: same orange mask: reference h is non-monotone (917->1065 px, dips to 972 at series t 867 ms, jumps to 1100 at t 1000 ms) with no frame motion, because photographic highlights / lily stamens enter and leave the colour mask; not a motion curve a stand-in can follow; head_x0: reference series is entirely empty (None): mask 'white' in ROI y 4-21 % (77-403 px) sits above the headline caps, fewer than 30 white px in every frame)
