"""Fill assets/minecraft/sounds/ (git-ignored) with the sound effects of the game.

The .ogg files come from Mojang's own server (resources.download.minecraft.net) and are turned
into MP3, which every browser plays. The soundtrack is left out on purpose: it belongs to its
composers, not to Mojang.

Files that are needed together are glued into one "pack", so that a page asks for a dozen files
and not for a thousand. sounds.json says what is where:
  packs:  { name: how many files }
  files:  [[length in bytes, seconds, 1 if it loops], ...] in the order of the packs
  events: { "block.stone.step": [[file, volume, pitch, weight], ...] }   (1, 1, 1 are left out)
  far:    { event: blocks it can be heard from, where that is not 16 }

Usage: python3 -I work/fetch-minecraft-sounds.py [version]     (needs ffmpeg)
"""
import hashlib, json, re, shutil, struct, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.21.10"
MANIFEST = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"
OBJECTS = "https://resources.download.minecraft.net"
# The blocks of 26.3 (work/fetch-minecraft-assets.py, LATER) have voices of their own: only those come from its list.
LATER = "56132402bccfa768f4c4d8f2a9db1f9df3fa8dfe"
OUT = Path(__file__).resolve().parent.parent / "assets/minecraft/sounds"

# Pack -> events; "*" is anything, (a|b) a choice, "#3" keeps three variants of
# an event and "#1+3" the first and the third. A file lives in the first pack that wants it.
PACKS = {
    # the interface, before anything else
    "ui": ["ui.button.click", "ui.toast.in", "ui.toast.out", "item.book.(page_turn|put)", "entity.enderman.teleport",
           "entity.item.pickup", "entity.experience_orb.pickup"],
    "player": ["ui.toast.challenge_complete", "entity.player.(levelup|hurt|small_fall|big_fall|burp)", "entity.generic.(eat|drink)", "entity.snowball.throw",
               "entity.arrow.hit_player", "entity.player.attack.(strong|crit|nodamage)#3", "item.armor.equip_(generic|elytra)#3", "block.amethyst_block.chime"],
    "doors": ["block.(wooden|iron)_(door|trapdoor).*", "block.fence_gate.*", "block.lever.click", "block.(stone|wooden)_(button|pressure_plate).*",
              "block.(chest|ender_chest|barrel|shulker_box).(open|close|locked)", "block.bell.*", "classic.*"],
    "notes": ["block.note_block.(?!imitate)*"],
    "fire": ["block.(fire|campfire).*", "block.lava.*", "item.firecharge.use", "item.flintandsteel.use"],
    "water": ["block.water.ambient", "entity.player.(splash|splash.high_speed)", "entity.player.swim#7",
              "block.bubble_column.(upwards_ambient|upwards_inside|whirlpool_ambient|whirlpool_inside|bubble_pop)#3", "ambient.underwater.(enter|exit)", "entity.fishing_bobber.*"],
    "underwater": ["ambient.underwater.loop", "entity.player.hurt_drown"],
    "wind": ["block.dry_grass.ambient#1+3+8+10"],
    "cave": ["ambient.cave#9", "block.pointed_dripstone.drip_water", "block.cave_vines.pick_berries"],
    "cart": ["entity.minecart.(riding|inside)"],
    "elytra": ["item.elytra.flying"],
    "fireworks": ["entity.firework_rocket.*"],
    "bangs": ["entity.tnt.primed", "entity.generic.explode", "entity.creeper.*", "entity.wind_charge.wind_burst"],
    "thunder": ["entity.lightning_bolt.*"],
    "portal": ["block.portal.*"],
    "magic": ["block.beacon.*", "item.totem.use", "item.shield.break", "block.enchantment_table.use", "block.end_portal_frame.fill", "block.end_portal.spawn", "block.respawn_anchor.(charge|deplete|set_spawn)"],
    "tools": ["block.anvil.(use|land)", "block.smithing_table.use", "block.grindstone.use", "block.brewing_stand.brew", "block.furnace.*", "block.dispenser.*", "block.piston.*",
              "ui.(loom|stonecutter|cartography_table).take_result", "block.pumpkin.carve", "block.composter.(fill|fill_success|ready)", "block.crafter.craft", "block.decorated_pot.shatter",
              "block.cake.add_candle", "block.sweet_berry_bush.pick_berries", "item.bottle.(fill|empty)", "item.bucket.(empty|fill)", "item.armor.equip_(iron|diamond|gold)#2",
              "entity.arrow.(shoot|hit)", "item.(crop|nether_wart).plant"],
    "doors2": ["block.(cherry_wood|bamboo_wood|nether_wood|copper)_(door|trapdoor|fence_gate).*"],
    "villager": ["entity.villager.(ambient|yes|no|trade|celebrate|hurt)"],
    "cat": ["entity.cat.*"],
    "fox": ["entity.fox.(ambient|screech|sniff|sleep|eat|hurt|aggro|bite)#4"],
    "wolf": ["entity.wolf.(ambient|growl|hurt|pant|shake|step|whine)"],
    "parrot": ["entity.parrot.(ambient|eat|fly|hurt|step)"],
    "rabbit": ["entity.rabbit.(ambient|hurt|jump)"],
    "allay": ["entity.allay.(ambient_with_item|ambient_without_item|item_given|item_taken|item_thrown|hurt)"],
    "golem": ["entity.snow_golem.*", "entity.iron_golem.(repair|step|hurt)"],
    "sheep": ["entity.sheep.(ambient|step|shear)"],
    "chicken": ["entity.chicken.(ambient|hurt|egg|step)"],
    "pig": ["entity.pig.(ambient|step|saddle)"],
    "cow": ["entity.cow.(ambient|hurt|milk|step)"],
    "bat": ["entity.bat.(ambient|takeoff|loop)"],
    "bear": ["entity.polar_bear.(ambient|ambient_baby|step|warning)"],
    "goat": ["entity.goat.(ambient|screaming.ambient)#8"],
    "ghast": ["entity.ghast.(ambient|scream|shoot)", "entity.happy_ghast.ambient#8"],
    "slime": ["entity.slime.(jump|squish)"],
    "zombie": ["entity.zombie.(ambient|hurt|step)"],
    "monsters": ["entity.skeleton.ambient", "entity.witch.(ambient|celebrate)", "entity.phantom.ambient", "entity.wither.spawn"],
    "enderman": ["entity.enderman.(ambient|scream|stare)"],
    "dragon": ["entity.ender_dragon.(growl|flap)"],
    "warden": ["entity.warden.(heartbeat|nearby_close)", "block.sculk_shrieker.shriek#2"],
    "vault": ["block.vault.(insert_item|insert_item_fail|open_shutter|eject_item|activate|deactivate)", "block.trial_spawner.(spawn_item_begin|spawn_mob|eject_item|detect_player)"],
    "horns": ["item.goat_horn.sound.[0-3]"],
}
# Every material gets a pack of its own: block/stone, block/snow and so on.
MATERIAL = re.compile(r"block\.(\w+)\.(step|break|place|hit|fall)")
first = ["ui", "block/stone", "block/wood", "block/grass"]  # what others share with these lives here
# Old friends: the game still ships these files but no longer plays them.
CLASSIC = {"classic.player.hurt": "random/classic_hurt", "classic.chest.open": "random/chestopen", "classic.chest.close": "random/chestclosed",
           "classic.door.open": "random/door_open", "classic.door.close": "random/door_close"}
LOOPS = {"minecart/base", "minecart/inside", "item/elytra/elytra_loop", "mob/bat/loop", "ambient/underwater/underwater_ambience"}
LOOP_PAD = 0.15  # seconds of the loop repeated before and after it, so that no MP3 decoder leaves a gap
NEVER = ("music", "records")


def get(url, sha1=None):
    with urllib.request.urlopen(url, timeout=120) as response:
        data = response.read()
    if sha1 and hashlib.sha1(data).hexdigest() != sha1:
        sys.exit(f"{url} failed its checksum")
    return data


def ffmpeg(*args, data):
    return subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", *args, "pipe:1"], input=data, capture_output=True, check=True).stdout


if not shutil.which("ffmpeg"):
    sys.exit("ffmpeg is missing: sudo apt install ffmpeg, brew install ffmpeg or winget install ffmpeg")
entry = next(v for v in json.loads(get(MANIFEST))["versions"] if v["id"] == VERSION)
index = json.loads(get(entry["url"]))["assetIndex"]
objects = json.loads(get(index["url"], index["sha1"]))["objects"]
later = json.loads(get(f"https://piston-meta.mojang.com/v1/packages/{LATER}/34.json", LATER))["objects"]


def asset(name):
    sha1 = (objects.get(name) or later[name])["hash"]
    return get(f"{OBJECTS}/{sha1[:2]}/{sha1}", sha1)


source = json.loads(asset("minecraft/sounds.json"))
sha1 = later["minecraft/sounds.json"]["hash"]
for event, entry in json.loads(get(f"{OBJECTS}/{sha1[:2]}/{sha1}", sha1)).items():
    if MATERIAL.fullmatch(event):
        source.setdefault(event, entry)
source.update({event: {"sounds": [file]} for event, file in CLASSIC.items()})


def variants(event):
    """[{name, volume, pitch, weight, attenuation_distance}] with links to other events followed."""
    found = []
    for sound in source[event]["sounds"]:
        sound = {"name": sound} if isinstance(sound, str) else sound
        name = sound["name"].removeprefix("minecraft:")
        found += variants(name) if sound.get("type") == "event" else [{**sound, "name": name}]
    return found


# ---- Which event goes where ----
wanted = {}  # event -> (pack, which variants)
for pack, patterns in PACKS.items():
    for pattern in patterns:
        pattern, _, limit = pattern.partition("#")
        rule = re.compile(pattern.replace(".", r"\.").replace("*", ".*"))
        hits = [event for event in source if rule.fullmatch(event)]
        if not hits:
            sys.exit(f"no sound matches {pattern}")
        for event in hits:
            wanted.setdefault(event, (pack, limit))
for event in source:
    if found := MATERIAL.fullmatch(event):
        wanted.setdefault(event, (f"block/{found[1]}", ""))

home, events, far = {}, {}, {}
for event, (pack, limit) in sorted(wanted.items(), key=lambda item: first.index(item[1][0]) if item[1][0] in first else len(first)):
    sounds = variants(event)
    if limit:
        sounds = [sounds[int(i) - 1] for i in limit.split("+")] if "+" in limit else sounds[:int(limit)]
    if any(sound["name"].startswith(NEVER) for sound in sounds):
        sys.exit(f"{event} is music")
    if not sounds:
        continue
    events[event] = sounds
    distance = sounds[0].get("attenuation_distance", 16)
    if distance != 16:
        far[event] = distance
    for sound in sounds:
        home.setdefault(sound["name"], pack)


# ---- Download and convert ----
def convert(name):
    ogg = asset(f"minecraft/sounds/{name}.ogg")
    raw = ffmpeg("-f", "s16le", "-ar", "44100", data=ogg)
    channels = int(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=channels", "-of", "csv=p=0", "pipe:0"],
                                  input=ogg, capture_output=True, check=True).stdout.split()[0])
    frame = 2 * channels
    if name in LOOPS:
        seconds = len(raw) / frame / 44100
        pad = int(LOOP_PAD * 44100) * frame
        raw = raw[-pad:] + raw + raw[:pad]
    else:  # nobody hears the silence at the end
        loud = max((i for i, (v,) in enumerate(struct.iter_unpack("<h", raw)) if abs(v) > 12), default=0) // channels
        raw = raw[:(loud + 400) * frame]
        seconds = len(raw) / frame / 44100
    return ffmpeg("-c:a", "libmp3lame", "-q:a", "5", "-compression_level", "0", "-id3v2_version", "0", "-f", "mp3",
                  data=wav(raw, channels)), round(seconds, 3)


def wav(raw, channels):
    return (b"RIFF" + struct.pack("<I", 36 + len(raw)) + b"WAVEfmt " +
            struct.pack("<IHHIIHH", 16, 1, channels, 44100, 88200 * channels, 2 * channels, 16) + b"data" + struct.pack("<I", len(raw)) + raw)


print(f"{len(events)} sounds, {len(home)} files")
with ThreadPoolExecutor(16) as pool:
    converted = dict(zip(home, pool.map(convert, home)))

shutil.rmtree(OUT, ignore_errors=True)
packs, files, number, size = {}, [], {}, 0
for pack in dict.fromkeys(home.values()):
    data = b""
    for name in (n for n, p in home.items() if p == pack):
        mp3, seconds = converted[name]
        number[name] = len(files)
        files.append([len(mp3), seconds] + ([1] if name in LOOPS else []))
        data += mp3
    packs[pack] = len([p for p in home.values() if p == pack])
    size += len(data)
    target = OUT / f"{pack}.bin"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)


def short(sound):
    row = [number[sound["name"]], sound.get("volume", 1), sound.get("pitch", 1), sound.get("weight", 1)]
    while len(row) > 1 and row[-1] == 1:
        row.pop()
    return row


(OUT / "sounds.json").write_text(json.dumps({
    "version": VERSION, "loopPad": LOOP_PAD, "packs": packs, "files": files,
    "events": {event: [short(sound) for sound in sounds] for event, sounds in sorted(events.items())}, "far": far,
}, separators=(",", ":")))
print(f"Minecraft {VERSION}: {len(packs)} packs, {size / 1e6:.1f} MB -> {OUT}")
