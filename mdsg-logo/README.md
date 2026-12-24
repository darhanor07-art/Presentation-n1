# MDSG logo sting

A 6.5 s opener for Mugalim Development Scholarship Group: one chalk stroke leaves the logo behind it and lets the name out ahead.
Four more animations of the same logo are in `versions/`.
The idea is in `BRIEF.md`, every movement and sound in `BEATS.md`, sources and licences in `CREDITS.md`.

## Build

Python 3.12 or newer (made with 3.13) and ffmpeg.

```
pip install -r requirements.txt
python build.py picture     # out/picture.mp4
python build.py final       # out/MDSG_logo.mp4, 1920x1080, 60 fps, with sound
python build.py alpha       # out/MDSG_logo_transparent.mov, ProRes 4444, no background
python build.py svg         # out/MDSG_logo.svg, the finished logo as vectors
python check.py --movie out/MDSG_logo.mp4   # add --logo FILE.png to compare with the supplied logo
```

`build.py still`, `sheet` and `strip` write single frames and film strips for review. Colours are `GROUND` and `INK` in `film.py`.

## Checks

Measured on the finished file: 25 checks of `check.py` pass (logo shape against the supplied PNG, whole words inside the frame, no
frozen stretch, stream format, colours), sound -14.5 LUFS with a true peak of -1.8 dBTP and in sync to the sample. Cinetic's own
frame check finds no jumps, dead stops or stepping; it flags the four-word moment at 2.5-3.5 s as dense, which is kept on purpose
because those words are the content of that beat. The sound was measured, not judged by ear.
