"""Fill assets/minecraft/ (git-ignored) from the official Minecraft client jar.

Does what work/import-minecraft-assets.ps1 does, without a local game install:
the jar comes from Mojang's own download server. 1.21.10 is the version the
world models in assets/imported/models.json were exported from. What came into the
game since then is added from a later jar (LATER).

Usage: python -I work/fetch-minecraft-assets.py [version]
"""
import hashlib, io, json, re, sys, urllib.request, zipfile
from pathlib import Path

VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.21.10"
MANIFEST = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"
OUT = Path(__file__).resolve().parent.parent / "assets/minecraft"
KEEP = ("textures/block/", "textures/item/", "textures/gui/", "textures/font/", "textures/environment/",
        "textures/entity/banner/", "textures/entity/banner_base", "models/block/", "blockstates/",
        "font/include/", "textures/particle/", "textures/entity/chest/ender.png", "textures/entity/chest/normal.png", "textures/entity/chest/christmas.png", "textures/entity/minecart.png",
        "textures/entity/shulker/shulker_purple.png",
        # What the game draws as creatures, for the blocks one builds with on the plot (work/bundle-made.mjs).
        "textures/entity/chest/", "textures/entity/shulker/shulker", "textures/entity/skeleton/skeleton.png", "textures/entity/skeleton/wither_skeleton.png",
        "textures/entity/zombie/zombie.png", "textures/entity/piglin/piglin.png", "textures/entity/enderdragon/dragon.png", "textures/entity/decorated_pot/decorated_pot",
        "textures/entity/conduit/base.png", "textures/entity/bell/", "textures/entity/copper_golem/", "textures/painting/",
        *(f"textures/mob_effect/{name}.png" for name in ("speed", "jump_boost", "slow_falling", "night_vision", "glowing")),
        # Creatures, for work/bundle-entities.mjs.
        "textures/misc/shadow.png", "textures/misc/powder_snow_outline.png", "textures/entity/cat/", "textures/entity/wolf/", "textures/entity/villager/", "textures/entity/parrot/",
        "textures/entity/allay/", "textures/entity/bear/", "textures/entity/creeper/creeper.png", "textures/entity/snow_golem.png",
        "textures/entity/sheep/sheep", "textures/entity/pig/temperate_pig.png", "textures/entity/equipment/pig_saddle/saddle.png", "textures/entity/chicken/temperate_chicken.png",
        "textures/entity/player/wide/steve.png")

def get(url):
    with urllib.request.urlopen(url, timeout=300) as r:
        return r.read()

def checked(url, sha1):
    data = get(url)
    if hashlib.sha1(data).hexdigest() != sha1:
        sys.exit(f"{url} failed its checksum")
    return data

def names(archive):
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        return set(z.namelist())

def unpack(archive, prefix, keep, out, leave=lambda rel: False):
    files = 0
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        for name in z.namelist():
            rel = name.removeprefix(prefix)
            if (prefix and rel == name) or not rel.startswith(keep) or ".." in rel or name.endswith("/") or leave(rel):
                continue
            target = out / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(z.read(name))
            files += 1
    return files

versions = {v["id"]: v["url"] for v in json.loads(get(MANIFEST))["versions"]}
version = json.loads(get(versions[VERSION]))
client = version["downloads"]["client"]
jar = checked(client["url"], client["sha1"])
count = unpack(jar, "assets/minecraft/", KEEP, OUT)

# The game goes on, the island keeps its look: from 26.3 come only the files that 1.21.10 does not have, for building on
# the plot (poplar, cinnabar, sulfur, stairs of wool), pinned by the checksum of the jar, which is its address too. What
# is taken from it all the same: how a thing is held and shown in a slot (items/, models/item/, which nothing else here
# uses), the states of beds and signs, which 1.21.10 draws as creatures and 26.3 as blocks, and its English names. Any
# other folder asked for here that 1.21.10 has too must stand in KEEP as well, or its older files come from neither.
LATER = "e877b6a07acd633fb3bb475002175cec036e7b87"
older = {name.removeprefix("assets/minecraft/") for name in names(jar)}
said = re.compile(r"(items|models/item)/|blockstates/\w+_(bed|sign)\.json$|lang/en_us\.json$")
count += unpack(checked(f"https://piston-data.mojang.com/v1/objects/{LATER}/client.jar", LATER), "assets/minecraft/",
                ("textures/block/", "textures/item/", "textures/entity/cushion/", "textures/painting/", "models/block/", "models/item/", "items/", "blockstates/", "lang/en_us"), OUT,
                lambda rel: (rel in older and not said.match(rel)) or rel.endswith(".mcmeta"))
# What it calls its blocks, in both languages of the site (work/build-map.mjs takes the names of the catalogue from here).
RUSSIAN = "6daa46d0e8f5cbaa19d34002cb291ffc48a2a220"
(OUT / "lang").mkdir(exist_ok=True)
(OUT / "lang/ru_ru.json").write_bytes(checked(f"https://resources.download.minecraft.net/{RUSSIAN[:2]}/{RUSSIAN}", RUSSIAN))
count += 1

# The old Steve, whom the shrine of Herobrine paints (work/bundle-entities.mjs): the game still ships its old
# textures as a resource pack, "Programmer Art".
index = version["assetIndex"]
old = json.loads(checked(index["url"], index["sha1"]))["objects"]["minecraft/resourcepacks/programmer_art.zip"]["hash"]
count += unpack(checked(f"https://resources.download.minecraft.net/{old[:2]}/{old}", old), "assets/minecraft/", ("textures/",), OUT / "programmer_art")

# The Java game has no touch controls: those come from Mojang's sample pack of the
# Bedrock (Pocket) edition, pinned to one commit.
PACK = "https://raw.githubusercontent.com/Mojang/bedrock-samples/8f675ac1018d3c170a8cc1027421275c7867ad2b/resource_pack/"
BEDROCK = PACK + "textures/"
TOUCH = {f"gui/controls/{name}{state}": f"gui/controls/{name}{state}" for state in ("", "_pressed") for name in (
    "up", "down", "left", "right", "up_left", "up_right", "jump", "sneak", "sneak_dpad", "flyingascend", "flyingdescend")}
TOUCH["ui/chat_send"] = "gui/controls/chat_send"
TOUCH["ui/elipses"] = "gui/controls/elipses"
(OUT / "textures/gui/controls").mkdir(parents=True, exist_ok=True)
for source, name in TOUCH.items():
    (OUT / f"textures/{name}.png").write_bytes(get(f"{BEDROCK}{source}.png"))
    count += 1

# The jar keeps the shapes of creatures in its code, so those come from the sample pack
# as well, with the skins that differ from the jar's (foxes, rabbits, the young ones) or come with a shape.
# work/bundle-entities.mjs makes one picture and one small JSON of it.
CATS = ("white", "tuxedo", "redtabby", "siamese", "britishshorthair", "calico", "persian", "ragdoll", "tabby", "jellie", "allblackcat")
RABBITS = ("brown", "white", "black", "gold", "salt", "toast", "white_splotched")
ENTITIES = [f"models/entity/{name}.geo.json" for name in ("allay", "axolotl", "bat_v2", "cat", "baby_cat", "creeper", "fox", "baby_fox", "humanoid.custom",
            "parrot", "pig", "chicken", "polar_bear", "baby_polar_bear", "rabbit.v2", "baby_rabbit", "sheep", "snow_golem", "villager_v2", "wolf", "baby_wolf")]
ENTITIES += ["animations/rabbit.v2.animation.json"]
ENTITIES += [f"textures/entity/{name}.png" for name in (
    *(f"cat/{cat}_baby" for cat in CATS), *(f"rabbit/rabbit_{coat}{age}" for coat in RABBITS for age in ("", "_baby")),
    *(f"axolotl/axolotl_{coat}" for coat in ("lucy", "cyan", "blue")), "bat_v2",
    "fox/fox", "fox/arctic_fox", "fox/fox_baby", "fox/fox_snow_baby", "fox/fox_snow_sleep_baby", "wolf/wolf_baby", "polar_bear/polar_bear_baby")]
for name in ENTITIES:
    target = OUT / "entities" / name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(get(PACK + name))
    count += 1
for kind in ("block", "item"):
    d = OUT / "textures" / kind
    (d / "manifest.json").write_text(json.dumps({"source": VERSION, "files": sorted(p.name for p in d.glob("*.png"))}))
print(f"Minecraft {VERSION}: {count} files -> {OUT}")
