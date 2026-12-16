"""Draw assets/portfolio/ayalito.png. The ERP is internal, so instead of a
screenshot its card shows the replenishment loop in item icons.

Usage: python -I work/build-ayalito-card.py   (needs Pillow and assets/minecraft)
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFont

ROOT = Path(__file__).resolve().parent.parent / "assets"
TEX = ROOT / "minecraft/textures"
PX = 8  # one texture pixel

def tex(name, scale=PX):
    img = Image.open(TEX / f"{name}.png").convert("RGBA")
    img = img.crop((0, 0, img.width, min(img.height, img.width)))
    return img.resize((img.width * scale, img.height * scale), Image.NEAREST)

card = Image.new("RGBA", (192 * PX, 128 * PX))
floor = ImageEnhance.Brightness(tex("block/deepslate_tiles")).enhance(0.75)
for x in range(0, card.width, 16 * PX):
    for y in range(0, card.height, 16 * PX):
        card.paste(floor, (x, y))

draw = ImageDraw.Draw(card)
def rect(x, y, w, h, fill):
    draw.rectangle((x * PX, y * PX, (x + w) * PX - 1, (y + h) * PX - 1), fill=fill)

# Grey overlay sprites that the game colours itself.
OVERLAYS = {"item/potion": ("item/potion_overlay", "#8a4b1f"), "item/filled_map": ("item/filled_map_markings", "#5b8c32")}

def slot(x, y, icon):
    rect(x, y, 26, 26, "#8b8b8b"); rect(x, y, 25, 25, "#373737"); rect(x + 1, y + 1, 25, 25, "#ffffff"); rect(x + 1, y + 1, 24, 24, "#8b8b8b")
    img = tex(icon)
    card.paste(img, ((x + 5) * PX, (y + 5) * PX), img)
    if icon in OVERLAYS:
        name, tint = OVERLAYS[icon]
        mask = tex(name)
        colour = ImageChops.multiply(mask.convert("RGB"), Image.new("RGB", mask.size, tint))
        card.paste(colour, ((x + 5) * PX, (y + 5) * PX), mask)

def arrow(x, y, flip=False):
    for i, (dx, w) in enumerate([(5, 1), (5, 2), (0, 8), (0, 9), (0, 8), (5, 2), (5, 1)]):
        rect(x + (9 - dx - w if flip else dx), y + i, w, 1, "#ffffff")

def down(x, y, flip=False):
    for i, (dx, w) in enumerate([(2, 3), (2, 3), (2, 3), (0, 7), (1, 5), (2, 3), (3, 1)]):
        rect(x + dx, y + (6 - i if flip else i), w, 1, "#ffffff")

# A window, as in the game's containers.
rect(8, 8, 176, 112, "#000000"); rect(9, 9, 174, 110, "#ffffff"); rect(11, 11, 172, 108, "#555555"); rect(11, 11, 170, 106, "#c6c6c6")
font = ImageFont.truetype(str(ROOT / "minecraft/font/minecraft.woff2"), 16 * PX)
draw.text((18 * PX, 14 * PX), "Ayalito ERP", font=font, fill="#404040")
rect(144, 18, 30, 4, "#8b8b8b"); rect(144, 18, 24, 4, "#80ff20")  # stock level

for x, y, icon in [(20, 38, "block/dropper_front"), (83, 38, "item/filled_map"), (146, 38, "block/barrel_side"),
                   (146, 84, "item/name_tag"), (83, 84, "item/potion"), (20, 84, "item/writable_book")]:
    slot(x, y, icon)
arrow(60, 47); arrow(123, 47); down(155, 70); arrow(123, 93, True); arrow(60, 93, True); down(29, 70, True)
card.convert("RGB").save(ROOT / "portfolio/ayalito.png", optimize=True)
