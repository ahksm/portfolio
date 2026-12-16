"""Draw the title screen logo: assets/title/logo.webp (1024 px wide = 256 GUI pixels).

The name in heavy stone letters seen slightly from below, with the edition line
under it. Our own lettering; nothing is taken from the game's logo.

Usage: python -I work/build-logo.py      (needs Pillow)
"""
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

GLYPHS = {
    "A": "##### ##.## ##### ##.## ##.##", "K": "##.## ####. ###.. ####. ##.##", "S": "##### ##... ##### ...## #####",
    "Y": "##..## ##..## .####. ..##.. ..##..", "M": "##...## ###.### ####### ##.#.## ##...##",
    "O": "##### ##.## ##.## ##.## #####", "V": "##..## ##..## ##..## .####. ..##..",
}
SMALL = {
    "P": "#### #..# #### #... #...", "O": "#### #..# #..# #..# ####", "R": "#### #..# ###. #..# #..#",
    "T": "##### ..#.. ..#.. ..#.. ..#..", "F": "#### #... ###. #... #...", "L": "#... #... #... #... ####",
    "I": "### .#. .#. .#. ###", "E": "#### #... ###. #... ####", "D": "###. #..# #..# #..# ###.",
    "N": "#...# ##..# #.#.# #..## #...#", " ": "..",
}
SS = 4  # supersampling


def mix(a, b, k):
    return tuple(round(p + (q - p) * k) for p, q in zip(a, b))


def word(text, glyphs, width, cell_h, gap, depth, outline, top, bottom, under, cracks=0, shrink=0.05):
    """One line of extruded letters as an RGBA image, `width` px wide."""
    letters, x = [], 0.0
    for ch in text:
        rows = glyphs[ch].split()
        letters.append((x, rows))
        x += len(rows[0]) + gap
    cols, rows_n = x - gap, 5
    pad = outline + 2
    cell_w = (width - 2 * pad) / cols
    h = round(rows_n * cell_h + depth + 2 * pad)
    size = (width * SS, h * SS)
    mid = width / 2

    def p(cx, cy, back=0.0):
        """Grid corner -> pixel. Seen from below: the top and the back recede."""
        y = pad + cy * cell_h
        s = 1 - shrink * (1 - cy / rows_n) - shrink * back
        return ((mid + (pad + cx * cell_w - mid) * s) * SS, (y + depth * back) * SS)

    body, face, belly = (Image.new("L", size) for _ in range(3))
    db, df, du = (ImageDraw.Draw(i) for i in (body, face, belly))
    cells = [(lx + c, r, rows) for lx, rows in letters for r, row in enumerate(rows) for c, v in enumerate(row) if v == "#"]
    for cx, r, rows in cells:
        front = [p(cx, r), p(cx + 1, r), p(cx + 1, r + 1), p(cx, r + 1)]
        back = [p(cx, r, 1), p(cx + 1, r, 1), p(cx + 1, r + 1, 1), p(cx, r + 1, 1)]
        for k in range(4):
            db.polygon([front[k], front[(k + 1) % 4], back[(k + 1) % 4], back[k]], fill=255)
        db.polygon(front, fill=255)
        df.polygon(front, fill=255)
        if r == rows_n - 1:
            du.polygon([front[3], front[2], back[2], back[3]], fill=255)
    # A hairline between neighbouring cells would show as a seam.
    face = face.filter(ImageFilter.MaxFilter(3))
    belly = ImageChops.subtract(belly.filter(ImageFilter.MaxFilter(3)), face)

    blob = body
    for _ in range(outline):
        blob = blob.filter(ImageFilter.MaxFilter(SS * 2 + 1))
    out = Image.new("RGBA", size)
    out.paste((0, 0, 0, 255), mask=blob)

    shade = Image.new("RGB", size)
    ds = ImageDraw.Draw(shade)
    y0, y1 = pad * SS, (pad + rows_n * cell_h) * SS
    for y in range(size[1]):
        ds.line([(0, y), (size[0], y)], fill=mix(top, bottom, min(1, max(0, (y - y0) / (y1 - y0)))))
    if cracks:
        rnd = random.Random(7)
        for _ in range(cracks):
            lx, rows = rnd.choice(letters)
            x, y = lx + rnd.uniform(0.2, len(rows[0]) - 0.2), rnd.uniform(0.1, 4.9)
            for _ in range(rnd.choice((1, 2, 2, 3))):
                nx, ny = (x + rnd.choice((-1, 1)) * rnd.uniform(0.5, 1.1), y) if rnd.random() < 0.5 else (x, y + rnd.uniform(0.3, 0.8))
                a, b = p(x, y), p(nx, ny)
                ds.line([a[0], a[1] + SS, b[0], b[1] + SS], fill=mix(top, (255, 255, 255), 0.35), width=SS)
                ds.line([a, b], fill=mix(bottom, (0, 0, 0), 0.42), width=SS)
                x, y = nx, ny
    out.paste(shade, mask=face)
    # Light catches the upper edges, the lower ones fall into shadow.
    lip = ImageChops.subtract(face, ImageChops.offset(face, 0, round(1.5 * SS)))
    out.paste(mix(top, (255, 255, 255), 0.5) + (255,), mask=lip)
    out.paste(under + (255,), mask=belly)
    rim = ImageChops.subtract(belly, ImageChops.offset(belly, 0, SS))
    out.paste(mix(under, (255, 255, 255), 0.35) + (255,), mask=rim)
    return out.resize((width, h), Image.LANCZOS)


STONE = dict(top=(208, 196, 193), bottom=(166, 155, 152), under=(58, 54, 53))
name = word("AKASYMOV", GLYPHS, 1024, 24, 0.42, 34, 7, cracks=46, **STONE)
edition = word("PORTFOLIO EDITION", SMALL, 620, 8, 1.0, 8, 5, top=(224, 212, 206), bottom=(206, 194, 190), under=(84, 78, 76), shrink=0.01)
logo = Image.new("RGBA", (1024, 232))
logo.alpha_composite(name, (0, 0))
logo.alpha_composite(edition, ((1024 - edition.width) // 2, 148))
out = Path(__file__).resolve().parent.parent / "assets/title/logo.webp"
out.parent.mkdir(exist_ok=True)
logo.crop((0, 0, 1024, 148 + edition.height)).save(out, quality=90, method=6)
print(out, name.size, edition.size, out.stat().st_size, "bytes")
