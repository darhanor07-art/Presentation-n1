"""EVERY cue of the soundtrack, in FRAMES (30 fps) of its own slide. This is the only table to edit when the picture moves.
Re-render with:  python3 tools/audio/mix.py <seg>   (a slide's bed is also heard at the start of the next one, so render that too).
A and L come from src/timeline.json. Frames >= A are the tail; nothing one-off may sit later than about A - 30."""

LEVELS = {  # BS.1770 LUFS: (action, tail)
    's01': (-24, -34), 's02': (-17, -34), 's03': (-36, -40), 's04': (-28, -31), 's05': (-24, -34), 's06': (-25, -34),
    's07': (-21, -34), 's08': (-21, -34), 's09': (-23, -34), 's10': (-23, -34), 's11': (-23, -34), 's12': (-19, -34),
    's13': (-25, -34), 's14': (-23, -34), 's15': (-20, -28), 's16': (-20, -34), 's17': (-22, -34), 's18': (-26, -35),
}

JOIN = {  # (from, to): the previous slide's living bed passes into this slide's own between these frames
    's02': (8, 60), 's03': (0, 45), 's04': (0, 30), 's05': (0, 58), 's06': (0, 30), 's07': (0, 30), 's08': (0, 30),
    's09': (0, 30), 's10': (8, 100), 's11': (0, 60), 's12': (0, 80), 's13': (10, 100), 's14': (0, 40), 's15': (60, 180),
    's16': (6, 62), 's17': (10, 90), 's18': (0, 60),
}

C = {
    's01': dict(thunder=262),
    's02': dict(gust=0, swoop=20, tramp_dies=(90, 120), groans=(75, 135, 195, 250), scuffle=(105, 250), gasp=(86, 108), grab=(176, 186, 199, 214, 231),
                crack=262, fall=(270, 385), splashes=(318, 331, 339, 346, 352, 357, 362, 368, 374, 380), silence=385,
                ringing_end=560, surface=452, heart=470, heart_end=590, bpm=50),
    's03': dict(title=36),
    's04': dict(fob=14, ticks=(36, 44, 52, 60), rows=(100, 190, 262), result=350, knock0=360, knock_every=30),
    's05': dict(pushes=(70, 122, 168, 206), bump=209, stamps=(236, 262), sulk=288, bird=(48, 190, 318), creak_every=47),
    's06': dict(rows=(40, 140, 214), result=214, run=(290, 340)),
    's07': dict(pushes=(94, 188, 282, 376, 470), apex=517, gone=550),
    's08': dict(thuds=(21, 74, 141, 176, 233, 262, 340), pushes=(0, 94, 188, 282), word=300, theme=0),
    's09': dict(tings=(0, 94, 188, 282), bell=100, rise=170, rise_step=6, rise_n=10, hit=236),
    's10': dict(rush=8, thunder=(34, 92), drums=(120, 150), roll=170, hit=192, drum_every=15),
    's11': dict(ticks=(14, 22, 30, 38, 46, 54), two=70, sabre=146, word=150, march=156),
    's12': dict(whoosh=14, turns=(72, 108, 144, 180, 216, 252, 288, 324), strings=(70, 356)),
    's13': dict(owl=148, wake=232, scraps=(262, 296, 322)),
    's14': dict(tune=(70, 200), stations=(78, 103, 128, 155, 178), away=(200, 262), clouds=(255, 330), space=330,
                pings=(340, 450), n_pings=15),
    's15': dict(tones=110, lock=(190, 300), chord=300, down=(300, 375), radio=375, beat=15),
    's16': dict(calls=(130, 165), answer=185, ten=215, city=(235, 340), title=276),
    's17': dict(dawn=(0, 90), pushes=(141, 235, 329, 423, 517, 611), last_chord=640, birds0=60),
    's18': dict(bell=60),
}
