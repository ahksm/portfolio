"""Draw assets/portfolio/smari.png: what one types to the bot, and what comes back; smari-en.png says it in English for
the English simple page (the words of the bot's blurb in src/portfolio.js).

Usage: python -I work/build-smari-card.py   (needs Pillow and assets/minecraft)
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

ROOT = Path(__file__).resolve().parent.parent / "assets"
TEX = ROOT / "minecraft/textures"
PX = 8  # one texture pixel

def tex(name, scale=PX):
    img = Image.open(TEX / f"{name}.png").convert("RGBA")
    img = img.crop((0, 0, img.width, min(img.height, img.width)))
    return img.resize((img.width * scale, img.height * scale), Image.NEAREST)

WORDS = {
    "ru": ("смари", ["ссылка 1080", "ссылка музон", "ссылка 0:05-0:12"]),
    "en": ("smari", ["link 1080", "link audio", "link 0:05-0:12"]),
}

def card_in(lang):
    card = Image.new("RGBA", (192 * PX, 128 * PX))
    floor = ImageEnhance.Brightness(tex("block/purple_terracotta")).enhance(0.62)
    for x in range(0, card.width, 16 * PX):
        for y in range(0, card.height, 16 * PX):
            card.paste(floor, (x, y))
    draw = ImageDraw.Draw(card)
    def rect(x, y, w, h, fill):
        draw.rectangle((x * PX, y * PX, (x + w) * PX - 1, (y + h) * PX - 1), fill=fill)

    rect(8, 8, 176, 112, "#000000"); rect(9, 9, 174, 110, "#ffffff"); rect(11, 11, 172, 108, "#555555"); rect(11, 11, 170, 106, "#c6c6c6")
    font = lambda lines: ImageFont.truetype(str(ROOT / "minecraft/font/minecraft.woff2"), lines * 8 * PX)
    title, typed = WORDS[lang]
    draw.text((36 * PX, 12 * PX), title, font=font(2), fill="#404040")
    draw.text((99 * PX, 19 * PX), "@skachayagent", font=font(1), fill="#6b6b6b")

    # The sign of the bot: the arrow into the tray, in blocks of one pixel, with the colours of its own picture.
    for y in range(18):
        for x in range(18):
            k = (x + y) / 34
            a, b = ((124, 58, 237), (236, 72, 153)) if k < 0.6 else ((236, 72, 153), (249, 115, 22))
            t = k / 0.6 if k < 0.6 else (k - 0.6) / 0.4
            rect(15 + x, 13 + y, 1, 1, tuple(round(p + (q - p) * t) for p, q in zip(a, b)))
    for x, y, w, h in [(8, 3, 2, 5), (5, 7, 8, 1), (6, 8, 6, 1), (7, 9, 4, 1), (8, 10, 2, 1), (3, 11, 1, 3), (14, 11, 1, 3), (3, 14, 12, 1)]:
        rect(15 + x, 13 + y, w, h, "#ffffff")

    for i, (words, icon) in enumerate(zip(typed, ["item/painting", "item/music_disc_cat", "item/clock_00"])):
        y = 36 + i * 27
        rect(15, y + 4, 110, 17, "#000000"); rect(16, y + 5, 108, 15, "#2b2b2b")  # the line of a chat
        draw.text((20 * PX, (y + 8) * PX), words, font=font(1), fill="#ffffff")
        for k, (dx, w) in enumerate([(5, 1), (5, 2), (0, 8), (0, 9), (0, 8), (5, 2), (5, 1)]):
            rect(133 + dx, y + 9 + k, w, 1, "#ffffff")
        rect(151, y, 26, 26, "#8b8b8b"); rect(151, y, 25, 25, "#373737"); rect(152, y + 1, 25, 25, "#ffffff"); rect(152, y + 1, 24, 24, "#8b8b8b")
        picture = tex(icon)
        card.paste(picture, (156 * PX, (y + 5) * PX), picture)
    return card

for lang, name in [("ru", "smari.png"), ("en", "smari-en.png")]:
    card_in(lang).convert("RGB").save(ROOT / "portfolio" / name, optimize=True)
