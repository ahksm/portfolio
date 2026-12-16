"""Turn the game's bitmap font into a web font: assets/minecraft/font/minecraft.woff2.

Usage: python -I work/build-font.py      (needs Pillow, fonttools, brotli)
One font pixel is 1/8 em, so text is crisp at font sizes that are multiples of 8px.
"""
import json
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from PIL import Image

root = Path(__file__).resolve().parent.parent / "assets/minecraft"
PX = 128  # font units per pixel


def contours(pixels):
    """Trace the outline of a set of unit squares, filled side on the right."""
    edges = {}
    for x, y in pixels:
        for side, a, b in (((x - 1, y), (x, y), (x, y + 1)), ((x, y + 1), (x, y + 1), (x + 1, y + 1)),
                           ((x + 1, y), (x + 1, y + 1), (x + 1, y)), ((x, y - 1), (x + 1, y), (x, y))):
            if side not in pixels:
                edges.setdefault(a, []).append(b)
    while edges:
        start = next(iter(edges))
        loop, here, came = [], start, None
        while True:
            options = edges[here]
            # Where two squares touch by a corner, turn right to stay on the same one.
            pick = options[0]
            if came and len(options) > 1:
                pick = next(o for o in options if (o[0] - here[0], o[1] - here[1]) == (came[1], -came[0]))
            options.remove(pick)
            if not options:
                del edges[here]
            step = (pick[0] - here[0], pick[1] - here[1])
            if step != came:
                loop.append(here)
            here, came = pick, step
            if here == start:
                break
        yield loop


glyphs, advances, cmap = {".notdef": TTGlyphPen(None).glyph()}, {".notdef": (6 * PX, 0)}, {}
for provider in json.loads((root / "font/include/default.json").read_text("utf-8"))["providers"]:
    if provider["type"] != "bitmap":
        continue
    sheet = Image.open(root / "textures" / provider["file"].removeprefix("minecraft:")).convert("RGBA")
    rows = provider["chars"]
    w, h = sheet.width // len(rows[0]), sheet.height // len(rows)
    alpha = sheet.getchannel("A")
    for r, row in enumerate(rows):
        for c, char in enumerate(row):
            if char in "\0 " or ord(char) in cmap:
                continue
            on = {(x, provider["ascent"] - 1 - y) for x in range(w) for y in range(h) if alpha.getpixel((c * w + x, r * h + y))}
            if not on:
                continue
            pen = TTGlyphPen(None)
            for loop in contours(on):
                pen.moveTo((loop[0][0] * PX, loop[0][1] * PX))
                for x, y in loop[1:]:
                    pen.lineTo((x * PX, y * PX))
                pen.closePath()
            name = f"uni{ord(char):04X}"
            glyphs[name], cmap[ord(char)] = pen.glyph(), name
            advances[name] = ((max(x for x, _ in on) + 2) * PX, min(x for x, _ in on) * PX)
for code in (0x20, 0xA0):
    glyphs[f"uni{code:04X}"], cmap[code], advances[f"uni{code:04X}"] = TTGlyphPen(None).glyph(), f"uni{code:04X}", (4 * PX, 0)

font = FontBuilder(8 * PX, isTTF=True)
font.setupGlyphOrder(list(glyphs))
font.setupCharacterMap(cmap)
font.setupGlyf(glyphs)
font.setupHorizontalMetrics(advances)
font.setupHorizontalHeader(ascent=8 * PX, descent=-PX)
font.setupNameTable({"familyName": "Minecraft", "styleName": "Regular"})
font.setupOS2(sTypoAscender=8 * PX, sTypoDescender=-PX, sTypoLineGap=0, usWinAscent=10 * PX, usWinDescent=2 * PX, sxHeight=5 * PX, sCapHeight=7 * PX)
font.setupPost()
font.font.flavor = "woff2"
font.save(root / "font/minecraft.woff2")
missing = [c for c in "АЯабвёЁўқғҳʻ‘’“”«»—–·•…→←▶◀◂▸✕№₽☀☾" if ord(c) not in cmap]
print(len(cmap), "characters; not in the game's font sheets:", " ".join(missing))
