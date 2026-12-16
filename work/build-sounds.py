"""Build assets/sounds/ from openly licensed recordings (see credits.html).

Usage: python -I work/build-sounds.py <kenney-interface-sounds> <kenney-rpg-sounds> <music-dir>
Needs ffmpeg. Output is MP3 because older Safari cannot decode Ogg.
"""
import json, shutil, subprocess, sys
from pathlib import Path

iface, rpg, music = (Path(p) for p in sys.argv[1:4])
out = Path(__file__).resolve().parent.parent / "assets/sounds"
shutil.rmtree(out, ignore_errors=True)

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
    target = out / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(source), "-vn", "-ar", "44100", *opts, str(target)], check=True)
    return f"./assets/sounds/{rel}"

sfx = {k: [encode(f, f"sfx/{k}_{i}.mp3", "-ac", "1", "-b:a", "96k") for i, f in enumerate(v, 1)] for k, v in SFX.items()}
tracks = [encode(f, f"music/gymnopedie_{i}.mp3", "-b:a", "112k",
                 "-metadata", f"title=Gymnopedie No. {i}", "-metadata", "artist=Kevin MacLeod (incompetech.com)",
                 "-metadata", "copyright=Creative Commons Attribution 3.0, http://creativecommons.org/licenses/by/3.0/")
          for i, f in enumerate(sorted(music.glob("*Gymnopedie*.ogg")), 1)]
(out / "audio-manifest.json").write_text(json.dumps({"music": {"menu": tracks, "game": tracks}, "sfx": sfx}, indent=2), "utf-8")
print(len(sfx), "effects,", len(tracks), "tracks")
