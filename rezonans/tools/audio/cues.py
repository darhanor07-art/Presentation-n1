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

C = {   # the frames the finished picture has
    's01': dict(thunder=280),
    's02': dict(gust=0, swoop=8, gust_end=74, boots_thin=62, boots_stop=108, startle=(74, 92), panic=(96, 128), scuffle=(96, 250),
                groans=(75, 105, 135, 165, 195, 225, 255), throw=(168, 194), hands=(180, 184, 188, 192, 197), lightning=262, lash=263, crack=270,
                slab=292, splashes=(334, 341, 348, 355, 361, 368, 376, 384, 395, 409, 425), silence=385,
                ringing_end=560, surface=452, splash_end=486, heart=464, heart_end=590, bpm=50),
    's03': dict(title=34),
    's04': dict(fob=14, taut=27, tick_every=30, tick0=60, measure=74, rows=(100, 190, 262), result=350, knock0=360, knock_every=30),
    's05': dict(rear=(18, 65, 112, 159, 206), pushes=(70, 168), knocked=87, lunge=132, stumble=138, runup=157, strain=196, bumped=196, bump=209,
                look=216, stamps=(236, 262), sulk=290, bird=(40, 190, 318)),
    's06': dict(notice=22, up=34, rows=(40, 140, 214), measure=92, result=214, smile=230, grin=252, fists=304, ready=328, run=(296, 338),
                steps=(340, 346, 352, 358)),
    's07': dict(pushes=(94, 188, 282, 376, 470), apex=517, gone=550, lands=(527, 553)),
    's08': dict(resume=(20, 100), thuds=(64, 101, 152, 181, 236, 259, 309, 342), loop_thuds=(33, 68, 139), pushes=(110, 204, 298),
                labels=(96, 112), word=300, theme=0),
    's09': dict(fade=4, label=40, bell=100, tings=(110, 204, 298), rise=170, rise_step=6, rise_n=10, hit=236),
    's10': dict(rush=8, swap=54, land=132, lightning=(118, 193), drums=(120, 150), roll=170, hit=192, drum_every=15),
    's11': dict(formula=14, ticks=(14, 22, 30, 38, 46, 54), two=70, drawn=140, lightning=148, word=150, up=151, march=156, spread=174, slow=204, stand=234),
    's12': dict(whoosh=14, turns=(108, 144, 180, 216, 252, 288, 324), held=360),
    's13': dict(swap=54, owl=148, wake=232, sputter=(232, 240, 249), start=238, scraps=(262, 296, 322)),
    's14': dict(steps=(12, 28, 44), hand=66, tune=(70, 200), stations=(96, 127, 157, 195), away=(200, 296), clouds=(255, 330), space=293,
                pings=(340, 347, 353, 360, 367, 373, 380, 386, 393, 400, 406, 413, 420, 426), ours=433, tower=440),
    's15': dict(tones=110, needle=(150, 190), lock=(194, 266), grow=232, chord=300, down=(298, 374), radio=375, beat=15),
    's16': dict(calls=(130, 165, 215), rings=150, answer=185, nine=(197, 215), city=(236, 341), title=276, second=318),
    's17': dict(dawn=(0, 90), walk=(90, 118), pushes=(141, 235, 329, 423, 517, 611), counter=(104, 188, 282, 376, 470, 564), jump=634,
                last_chord=640, birds0=60),
    's18': dict(arms=30, bell=60),
}
