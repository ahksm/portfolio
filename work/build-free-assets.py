"""Build assets/free/ - the openly licensed stand-in for assets/minecraft/.

The original game files may not be redistributed (Minecraft EULA), so the public
site ships this set instead. It mirrors the assets/minecraft/ layout, and
work/build-site.mjs copies it to dist/assets/minecraft/.

Usage: python -I work/build-free-assets.py <PixelPerfectionCE> <kenney-interface> <kenney-rpg> <music-dir>
Needs Pillow and ffmpeg. Sources and licences: credits.html
"""
import json, re, shutil, subprocess, sys
from pathlib import Path
from PIL import Image

pack, iface, rpg, music = (Path(p) for p in sys.argv[1:5])
root = Path(__file__).resolve().parent.parent
src = pack / "assets/minecraft"
out = root / "assets/free"
if out.exists():
    shutil.rmtree(out)
TEX = out / "textures"

# ---- block models -------------------------------------------------------
# Geometry parents come from the models already imported with the world.
imported = json.loads((root / "assets/imported/models.json").read_text("utf-8"))
main_js = (root / "src/main.js").read_text("utf-8")
wanted = sorted(set(re.findall(r'model: "(block/[a-z_]+)"', main_js)) | {"block/stone"})

# Blocks newer than the pack (1.16) borrow the closest texture it has.
STAND_IN = {
    "cherry_planks": "crimson_planks", "cherry_log": "crimson_stem", "cherry_leaves": "nether_wart_block",
    "bamboo_planks": "birch_planks", "deepslate_tiles": "polished_blackstone_bricks",
}
COLUMN = {  # side, end
    "oak_log": ("oak_log", "oak_log_top"), "spruce_log": ("spruce_log", "spruce_log_top"),
    "dark_oak_log": ("dark_oak_log", "dark_oak_log_top"), "cherry_log": ("crimson_stem", "crimson_stem_top"),
    "quartz_block": ("quartz_block_side", "quartz_block_top"), "piston": ("piston_side", "piston_top"),
    "bookshelf": ("bookshelf", "oak_planks"), "lectern": ("lectern_sides", "lectern_top"),
}
SINGLE = {"magma_block": "magma", "nether_portal_ns": "nether_portal"}
PART_OF = {"oak": "oak_planks", "spruce": "spruce_planks", "dark_oak": "dark_oak_planks",
           "stone_brick": "stone_bricks", "cobblestone": "cobblestone",
           "deepslate_tile": "polished_blackstone_bricks", "smooth_stone": "smooth_stone"}

def box(frm, to, side, end, **extra):
    faces = {d: {"uv": side, "texture": "#all"} for d in ("north", "south", "east", "west")}
    faces |= {d: {"uv": end, "texture": "#all"} for d in ("up", "down")}
    return {"from": frm, "to": to, "faces": faces, **extra}

def make_lantern():
    ring = {"uv": [11, 1, 14, 3], "texture": "#all"}
    turn = {"origin": [8, 8, 8], "axis": "y", "angle": 45}
    return {"textures": {"all": "block/lantern"}, "elements": [
        box([5, 0, 5], [11, 7, 11], [0, 2, 6, 9], [0, 9, 6, 15]),
        box([6, 7, 6], [10, 9, 10], [1, 0, 5, 2], [1, 10, 5, 14]),
        {"from": [6.5, 9, 8], "to": [9.5, 11, 8], "rotation": turn, "faces": {"north": ring, "south": ring}},
        {"from": [8, 9, 6.5], "to": [8, 11, 9.5], "rotation": turn, "faces": {"east": ring, "west": ring}},
    ]}

def make_model(name):
    short = name.split("/", 1)[1]
    if short == "lantern":
        return make_lantern()
    part = re.fullmatch(r"(.+)_(stairs|slab)", short)
    if part:
        t = "block/" + PART_OF[part[1]]
        return {"parent": f"block/{part[2]}", "textures": {"top": t, "bottom": t, "side": t}}
    if short in COLUMN:
        side, end = COLUMN[short]
        return {"parent": "block/cube_column", "textures": {"side": f"block/{side}", "end": f"block/{end}"}}
    return {"parent": "block/cube_all", "textures": {"all": "block/" + STAND_IN.get(short, SINGLE.get(short, short))}}

bundle = {}
def add(name):
    name = name.replace("minecraft:", "")
    if name in bundle:
        return
    bundle[name] = imported.get(name) or make_model(name)
    if bundle[name].get("parent"):
        add(bundle[name]["parent"])
for name in wanted:
    add(name)
(out / "models").mkdir(parents=True)
(out / "models/block-bundle.json").write_text(json.dumps(bundle, separators=(",", ":")), "utf-8")

# ---- textures -----------------------------------------------------------
refs = set()
for model in [*bundle.values(), *imported.values()]:
    refs |= {v.replace("minecraft:", "") for v in (model.get("textures") or {}).values()
             if isinstance(v, str) and not v.startswith("#")}
refs |= {"block/water_still", "block/dirt", "block/oak_log"}
refs |= set(re.findall(r'fallbackTexture: "(block/[a-z_]+)"', main_js))
# Glass colours are looked up by block name rather than through a model.
for entry in json.loads((root / "assets/imported/world.json").read_text("utf-8"))["palette"]:
    if entry["name"].endswith(("glass", "glass_pane")):
        refs.add("block/" + entry["name"].removesuffix("_pane"))
refs |= {"item/" + i for i in re.findall(r'icon: "([a-z_0-9]+)"', main_js)}
refs |= {"item/" + i for i in re.findall(r'showAdvancement\("[^"]*", "([a-z_0-9]+)"\)', main_js)}
refs |= {"environment/sun", "environment/moon_phases", "font/ascii", "entity/banner_base", "gui/book"}
refs |= {f"entity/banner/{p.stem}" for p in (src / "textures/entity/banner").glob("*.png")}

RENAMED = {"block/short_grass": "block/grass"}
missing = []
for ref in sorted(refs):
    source = src / "textures" / f"{RENAMED.get(ref, ref)}.png"
    if not source.exists():
        missing.append(ref)
        continue
    target = TEX / f"{ref}.png"
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)

# ---- GUI sprites, cut from the pack's 1.16-style sheets ------------------
def sheet(name):
    im = Image.open(src / "textures/gui" / name).convert("RGBA")
    return im.resize((256, 256), Image.NEAREST) if im.width != 256 else im
def save(im, path):
    target = TEX / "gui/sprites" / path
    target.parent.mkdir(parents=True, exist_ok=True)
    im.save(target, optimize=True)
def cut(im, x, y, w, h):
    return im.crop((x, y, x + w, y + h))

widgets, icons, book, demo = (sheet(n) for n in ("widgets.png", "icons.png", "book.png", "demo_background.png"))
save(cut(widgets, 0, 0, 182, 22), "hud/hotbar.png")
save(cut(widgets, 0, 22, 24, 23), "hud/hotbar_selection.png")
save(cut(icons, 0, 0, 15, 15), "hud/crosshair.png")
save(cut(icons, 16, 0, 9, 9), "hud/heart/container.png")
save(cut(icons, 52, 0, 9, 9), "hud/heart/full.png")
save(cut(icons, 16, 27, 9, 9), "hud/food_empty.png")
save(cut(icons, 52, 27, 9, 9), "hud/food_full.png")
for name, y in (("button_disabled", 46), ("button", 66), ("button_highlighted", 86)):
    # The pack's live buttons are hollow; back them so labels stay readable.
    im = cut(widgets, 0, y, 200, 20)
    back = Image.new("RGBA", im.size)
    back.paste((46, 36, 36, 235), (2, 2, 198, 18))
    back.alpha_composite(im)
    save(back, f"widget/{name}.png")
for name, x, y in (("page_forward", 0, 192), ("page_forward_highlighted", 23, 192),
                   ("page_backward", 0, 205), ("page_backward_highlighted", 23, 205)):
    save(cut(book, x, y, 23, 13), f"widget/{name}.png")
save(demo.crop(demo.getbbox()), "popup/background.png")

# ---- sound: MP3, because older Safari cannot decode Ogg ------------------
SFX = {
    "click": [iface / "Audio/click_002.ogg", iface / "Audio/click_004.ogg"],
    "portal_travel": [rpg / "OGG/bookOpen.ogg"],
    "lever": [iface / "Audio/switch_002.ogg"],
    "piston_out": [rpg / "OGG/doorOpen_1.ogg"],
    "piston_in": [rpg / "OGG/doorClose_1.ogg"],
    "dig_stone": [iface / "Audio/drop_001.ogg", iface / "Audio/drop_002.ogg"],
    "dig_wood": [rpg / "OGG/chop.ogg"],
    "dig_grass": [rpg / "OGG/footstep00.ogg", rpg / "OGG/footstep01.ogg"],
    "dig_gravel": [rpg / "OGG/footstep04.ogg", rpg / "OGG/footstep05.ogg"],
    "break_glass": [iface / "Audio/glass_001.ogg", iface / "Audio/glass_002.ogg"],
}
def encode(source, rel, *opts):
    target = out / "sounds" / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(source), "-vn", "-map_metadata", "-1",
                    "-ar", "44100", *opts, str(target)], check=True)
    return f"./assets/minecraft/sounds/{rel}"
sfx = {k: [encode(f, f"sfx/{k}_{i}.mp3", "-ac", "1", "-b:a", "96k") for i, f in enumerate(v, 1)] for k, v in SFX.items()}
tracks = [encode(f, f"music/gymnopedie_{i}.mp3", "-b:a", "112k") for i, f in enumerate(sorted(music.glob("*Gymnopedie*.ogg")), 1)]
(out / "sounds/audio-manifest.json").write_text(json.dumps({"music": {"menu": tracks, "game": tracks}, "sfx": sfx}, indent=2), "utf-8")

print("models", len(bundle), "| textures", len(refs) - len(missing), "| music", len(tracks), "| not in pack:", missing)
