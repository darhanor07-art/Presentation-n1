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

30/31 rows pass (6 INFO rows not counted: A_compass_x1: reference start-to-end change is only ~16 px (1.5 % of the width), so the ratio is ill-conditioned; the curve itself matches (nRMSE ~0.02); C_sub_area: ROI is mostly the hourglass glass highlights (photographic), not the subtitle; dyw_card_w: visible card width is occluded by the larger stand-in statue; the same camera push-in is scored by dyw_card_y0; dyw_increase_sharp: Laplacian variance level depends on glyph-edge crispness and codec (reference VP9 ~2.2 Mbps vs crisp clone), so ratio/nRMSE compare renderers, not motion; the focus timing itself is scored by dt50; dyw_pill_x0: left edge is the pill's anchor (scale from left): its 14 px range is measurement noise; dyw_scene_luma: whole-frame mean luma moves only ~5 units; dominated by how dark the photographic props are)
