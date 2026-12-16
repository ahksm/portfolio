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
        "font/include/", "textures/entity/chest/ender.png", "textures/entity/shulker/shulker_purple.png")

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
for kind in ("block", "item"):
    d = OUT / "textures" / kind
    (d / "manifest.json").write_text(json.dumps({"source": VERSION, "files": sorted(p.name for p in d.glob("*.png"))}))
print(f"Minecraft {VERSION}: {count} files -> {OUT}")
