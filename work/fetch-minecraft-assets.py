"""Fill assets/minecraft/ (git-ignored) from the official Minecraft client jar.

Does what work/import-minecraft-assets.ps1 does, without a local game install:
the jar comes from Mojang's own download server. 1.21.10 is the version the
world models in assets/imported/models.json were exported from.

Usage: python -I work/fetch-minecraft-assets.py [version]
"""
import hashlib, io, json, sys, urllib.request, zipfile
from pathlib import Path

VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.21.10"
MANIFEST = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"
OUT = Path(__file__).resolve().parent.parent / "assets/minecraft"
KEEP = ("textures/block/", "textures/item/", "textures/gui/", "textures/font/", "textures/environment/",
        "textures/entity/banner/", "textures/entity/banner_base", "models/block/", "blockstates/",
        "font/include/", "textures/particle/flame.png", "textures/entity/chest/ender.png", "textures/entity/shulker/shulker_purple.png")

def get(url):
    with urllib.request.urlopen(url, timeout=300) as r:
        return r.read()

entry = next(v for v in json.loads(get(MANIFEST))["versions"] if v["id"] == VERSION)
client = json.loads(get(entry["url"]))["downloads"]["client"]
jar = get(client["url"])
if hashlib.sha1(jar).hexdigest() != client["sha1"]:
    sys.exit("client jar failed its checksum")

count = 0
with zipfile.ZipFile(io.BytesIO(jar)) as z:
    for name in z.namelist():
        rel = name.removeprefix("assets/minecraft/")
        if rel == name or not rel.startswith(KEEP) or ".." in rel or name.endswith("/"):
            continue
        target = OUT / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(z.read(name))
        count += 1

# The Java game has no touch controls: those come from Mojang's sample pack of the
# Bedrock (Pocket) edition, pinned to one commit.
BEDROCK = "https://raw.githubusercontent.com/Mojang/bedrock-samples/8f675ac1018d3c170a8cc1027421275c7867ad2b/resource_pack/textures/"
TOUCH = {f"gui/controls/{name}{state}": f"gui/controls/{name}{state}" for state in ("", "_pressed") for name in (
    "up", "down", "left", "right", "up_left", "up_right", "jump", "sneak", "sneak_dpad", "flyingascend", "flyingdescend")}
TOUCH["ui/pause_icon"] = "gui/controls/pause_icon"
(OUT / "textures/gui/controls").mkdir(parents=True, exist_ok=True)
for source, name in TOUCH.items():
    (OUT / f"textures/{name}.png").write_bytes(get(f"{BEDROCK}{source}.png"))
    count += 1
for kind in ("block", "item"):
    d = OUT / "textures" / kind
    (d / "manifest.json").write_text(json.dumps({"source": VERSION, "files": sorted(p.name for p in d.glob("*.png"))}))
print(f"Minecraft {VERSION}: {count} files -> {OUT}")
