# Four more versions of the MDSG sting

The same finished logo at the end, reached in four other ways. The first version («one stroke», chalk) is the folder above.

| Folder | Name | What happens | Length |
|---|---|---|---|
| `beat` | «Ырғақ» | The name in giant type, one word on each beat; the four initials swing into a row; two scissor cuts give the plate its shape. Light ground. Also upright 9:16 | 5.4 s |
| `light` | «Диафильм» | An old school film-strip projector: the lamp clicks on, the picture is pulled into focus, frame after frame moves up | 6.8 s |
| `board` | «Әліппе» | A split-flap board runs through the alphabet and stops, row by row, on the name | 6.4 s |
| `book` | «Кітап» | A navy book on a desk is opened: the plate pops up, four paper strips unfold into the words | 6.6 s |

Each folder has its own `BRIEF.md` (idea, timing, sound). Recordings and licences: `CREDITS.md`.

## Rules all four share

- 1920x1080, 60 fps, H.264 with sound. The last picture is the exact lockup of `../logo.py`: `K` = 3.6, plate's corner at (252, 347).
- Palette: `#0F1C3F` and `#FFFFFF`. What else is seen is only light, paper, wood, metal of the pictured thing.
- The logo's own lettering, no other words, no font.
- The four letters are always explained the same way: M goes with MUGALIM, D with DEVELOPMENT, S with SCHOLARSHIP, G with GROUP, in this order.
- One sonic motif: D4, F#4, A4, D5 for the four words, then a D major chord on the finished mark; each version has its own instruments.
- Every sound belongs to something seen, at the frame where it happens. Real recordings only, all CC0. No whoosh of air, no riser, no bell.
- The mark comes to a complete rest and stays at least 1.5 s. No camera shake, no flash, no fade to black.
- Loudness -14.5 LUFS, true peak under -1.8 dBTP.

## Build

Python 3.13 (the only one Blender's `bpy` 5.3 is made for) and ffmpeg. From the folder above:

```
pip install -r versions/requirements.txt
python -m versions.make light picture     # versions/out/light/picture.mp4
python -m versions.make light final       # versions/out/MDSG_3_diafilm.mp4, with sound
python -m versions.make light check
```

Films: `beat` (`MDSG_2_yrgaq`), `beat_tall` (the same, 1080x1920), `light` (`MDSG_3_diafilm`), `board` (`MDSG_4_alippe`), `book` (`MDSG_5_kitap`).
`board` and `book` first need their 3D pictures: `python -m versions.make board render`. On four processor cores without a graphics card that
takes the better part of an hour for each; it can be stopped at any time and goes on where it was. After a change to such a film, delete its
`out/<film>/frames`, or the old pictures stay.

`still`, `sheet` and `strip` write single frames and film strips for review. `kit/` holds what the films share: `reel.py` (pictures, encoding),
`tone.py` (sound), `checks.py`, `scene3d.py` (Blender).

## Checks

`check` compares the last picture with the exact logo, looks for frozen stretches, measures the file, the loudness and the start of every sound
against its picture, and runs the rules of the film itself: whole words inside the frame, cards in alphabetical order, nothing passing through
anything else, nothing that flashes up in a single frame. The sound was measured, not judged by ear.
