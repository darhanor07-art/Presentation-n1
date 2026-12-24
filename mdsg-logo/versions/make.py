"""Command line for the four films, run from mdsg-logo/: python -m versions.make <film> <command>. Results: out/."""
import argparse
import sys

from versions.kit import checks, reel


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("film", help="beat, beat_tall, light, board or book")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("still")
    p.add_argument("times", type=float, nargs="+")
    p = sub.add_parser("sheet")
    p.add_argument("name")
    p.add_argument("times", type=float, nargs="+")
    p.add_argument("--cols", type=int, default=4)
    p.add_argument("--width", type=int, default=640)
    p = sub.add_parser("strip")
    p.add_argument("name")
    p.add_argument("first", type=int)
    p.add_argument("last", type=int)
    p.add_argument("--step", type=int, default=2)
    p.add_argument("--cols", type=int, default=6)
    p.add_argument("--width", type=int, default=420)
    p = sub.add_parser("render", help="Cycles frames of a Blender film, resumable")
    p.add_argument("span", type=int, nargs="*", metavar="FIRST LAST")
    for name in ("picture", "final", "check"):
        sub.add_parser(name)
    args = vars(parser.parse_args())
    film, command = reel.load(args.pop("film")), args.pop("command")
    if command == "check":
        sys.exit(0 if checks.run(film) else 1)
    if command == "render":
        film.render(*args["span"])
    else:
        getattr(reel, command)(film, **args)


if __name__ == "__main__":
    main()
