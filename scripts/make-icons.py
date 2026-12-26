"""Draws the app icons (a waiter's cloche on cobalt). Needs Pillow: python3 scripts/make-icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parent.parent / "assets"
COBALT = (30, 64, 175, 255)
AMBER = (251, 191, 36, 255)
WHITE = (255, 255, 255, 255)
CLEAR = (0, 0, 0, 0)


def cloche(size, scale, background, dome=WHITE, plate=AMBER):
    """`scale` is the width of the plate relative to the canvas."""
    s = size * 4
    img = Image.new("RGBA", (s, s), background)
    d = ImageDraw.Draw(img)
    u = s * scale / 100  # the drawing is 100 units wide
    cx, cy = s / 2, s / 2 + 22 * u  # cy is the rim of the dome
    d.pieslice([cx - 40 * u, cy - 40 * u, cx + 40 * u, cy + 40 * u], 180, 360, fill=dome)
    d.ellipse([cx - 8 * u, cy - 54 * u, cx + 8 * u, cy - 38 * u], fill=dome)
    d.rounded_rectangle([cx - 50 * u, cy + 5 * u, cx + 50 * u, cy + 17 * u], radius=6 * u, fill=plate)
    return img.resize((size, size), Image.LANCZOS)


cloche(1024, 0.66, COBALT).convert("RGB").save(ASSETS / "icon.png")
cloche(1024, 0.46, CLEAR).save(ASSETS / "android-icon-foreground.png")
cloche(1024, 0.46, CLEAR, plate=WHITE).save(ASSETS / "android-icon-monochrome.png")
cloche(1024, 0.80, CLEAR).save(ASSETS / "splash-icon.png")
cloche(48, 0.86, COBALT).save(ASSETS / "favicon.png")
