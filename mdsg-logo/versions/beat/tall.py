"""«Ырғақ» upright, 1080x1920: the same film in another layout."""
from functools import partial

from .film import FPS, SECONDS, STILL_FROM, Beat, Layout, _block_top, check

NAME, SIZE = "MDSG_2_yrgaq_9x16", (1080, 1920)
_BIG = 7.17  # DEVELOPMENT is 1000 px wide
# final lockup 960 px wide and centred
TALL = Beat(Layout(SIZE, 2.435, (60, 830), _BIG, (40 + 5.2 * _BIG, _block_top(SIZE[1], _BIG))))
__all__ = ["FPS", "SECONDS", "STILL_FROM"]  # the same as the wide film's
frame = TALL.frame
lockup = partial(check.lockup, TALL.layout)
CHECKS = check.checks(TALL)
