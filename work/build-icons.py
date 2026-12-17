"""Cut the server list icons (assets/gui/icons/*.webp) out of the project screenshots.

Usage: python -I work/build-icons.py [slug ...]      (needs Pillow)
"""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "assets"
# slug: left, top and size of the square, in pixels of the 1536 px wide picture
SQUARES = {
    "sorevis": (229, 26, 32), "ayalito": (200, 344, 125), "genesis": (690, 538, 136), "smari": (120, 104, 144),
}
for slug in sys.argv[1:] or SQUARES:
    x, y, size = SQUARES[slug]
    image = Image.open(ROOT / f"portfolio/{slug}.png").convert("RGB")
    k = image.width / 1536
    icon = image.crop([round(v * k) for v in (x, y, x + size, y + size)]).resize((64, 64), Image.LANCZOS)
    icon.save(ROOT / f"gui/icons/{slug}.webp", quality=90, method=6)
