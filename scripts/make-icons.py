"""Draws every raster brand icon from the vector mark in src/lib/brand.ts.

    python scripts/make-icons.py

Writes: src/app/icon.svg, src/app/favicon.ico, src/app/apple-icon.png,
        public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png
Needs Pillow. Re-run after changing LOGO_PATH.
"""
import re
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
brand = (ROOT / "src/lib/brand.ts").read_text(encoding="utf-8")
PATH = re.search(r'LOGO_PATH =\s*"([^"]+)"', brand).group(1)
APP_ICON_SVG = re.search(r"APP_ICON_SVG = `([^`]+)`", brand).group(1).replace("${LOGO_PATH}", PATH)

SRC = 640  # the artwork's coordinate space; the mark is centred at (320, 320)


def outline(path: str, steps: int = 64):
    """The path (M/H/V/C/Z only) as a list of points."""
    tokens = re.findall(r"[MHVCZ]|-?\d+(?:\.\d+)?", path)
    pts, i, cur, cmd = [], 0, (0.0, 0.0), None
    while i < len(tokens):
        t = tokens[i]
        if t.isalpha():
            cmd = t
            i += 1
            if cmd == "Z":
                continue
        nums = lambda n: [float(x) for x in tokens[i : i + n]]
        if cmd == "M":
            cur = tuple(nums(2)); pts.append(cur); i += 2
        elif cmd == "H":
            cur = (nums(1)[0], cur[1]); pts.append(cur); i += 1
        elif cmd == "V":
            cur = (cur[0], nums(1)[0]); pts.append(cur); i += 1
        elif cmd == "C":
            x1, y1, x2, y2, x, y = nums(6)
            p0 = cur
            for s in range(1, steps + 1):
                u = s / steps; v = 1 - u
                pts.append((
                    v**3 * p0[0] + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u**3 * x,
                    v**3 * p0[1] + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u**3 * y,
                ))
            cur = (x, y); i += 6
    return pts


MARK = outline(PATH)


def icon(size: int, *, radius: float = 0.225, mark_scale: float = 1.0, bg=(0, 0, 0, 255), fg=(255, 255, 255, 255)) -> Image.Image:
    """The mark on a square tile. `radius` is the corner radius as a share of the size (0 = full bleed)."""
    ss = 8  # supersample, then shrink: smooth edges
    S = size * ss
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if radius:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=radius * S, fill=bg)
    else:
        d.rectangle([0, 0, S - 1, S - 1], fill=bg)
    k = S / SRC * mark_scale
    off = S / 2 - 320 * k
    d.polygon([(x * k + off, y * k + off) for x, y in MARK], fill=fg)
    return im.resize((size, size), Image.LANCZOS)


(ROOT / "src/app/icon.svg").write_text(APP_ICON_SVG + "\n", encoding="utf-8")
icon(512).save(ROOT / "public/icon-512.png", optimize=True)
icon(192).save(ROOT / "public/icon-192.png", optimize=True)
# Maskable: full bleed, mark kept inside the central safe zone (platforms crop to a circle/squircle).
icon(512, radius=0, mark_scale=0.8).save(ROOT / "public/icon-maskable-512.png", optimize=True)
# iOS rounds the corners itself.
icon(180, radius=0).save(ROOT / "src/app/apple-icon.png", optimize=True)
# Classic favicon for old browsers and tools that ignore icon.svg.
icon(48).save(ROOT / "src/app/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print("icons written")
