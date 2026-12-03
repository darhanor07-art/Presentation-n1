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

24/30 rows pass (3 INFO rows not counted: because_w: word slides in from the left frame edge, so its visible width first grows (clipped) then shrinks; reference start-to-end change is only ~16 px, ratio ill-conditioned (nRMSE 0.05 shows the shape matches); defocus2_sharp: reference curve is a dip (sharp -> blurred -> sharp, start ~= end), so t50/ratio are undefined; whole-frame Laplacian level is set by the reference's high-frequency linen weave, which the softer stand-in texture lacks; trophy_sharp: reference sharpness alternates frame-to-frame (2 / 147 / 8 / 105 / 144 / 28 / 189 ...) during the spin because the source video repeats/blends frames; no deterministic render reproduces that strobing, only the trend (blurred -> sharp over 0.3-0.55 s) which is covered by trophy_h/trophy_cy)
