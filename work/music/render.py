"""Renders the pieces of pieces.py to assets/music/*.mp3.

Usage: python render.py <folder of the Salamander Grand (sfz + samples/*.flac)> [piece ids...] [--wav <folder>]
Needs ffmpeg, numpy and scipy. The samples: http://freepats.zenvoid.org/Piano/acoustic-grand-piano.html
"""
import json, re, subprocess, sys
from pathlib import Path

import numpy as np

from pieces import PIECES
from score import chord, read
from synth import RATE, Mix, Piano, db, echo, filtered, glass, music_box, pad, reverb, sleigh_bells, tape

OUT = Path(__file__).resolve().parents[2] / "assets/music"
LOUDNESS, CEILING, BITRATE = -20.0, -1.5, "112k"


def clock(piece, total):
    """beat -> seconds, with a breath at the end of every phrase and a slow ending."""
    grid = np.arange(0, total + 8.01, 0.25)
    size, phrase = piece["beats"], piece["phrase"] * piece["beats"]
    slow = np.ones_like(grid)
    place = (grid % phrase) / phrase
    slow += 0.018 * np.sin(2 * np.pi * place)  # leans forward, then back
    slow += 0.09 * np.clip((place - (1 - size / phrase)) * phrase / size, 0, 1) ** 2
    slow += 0.22 * np.clip((grid - (total - 4 * size)) / (4 * size), 0, 1) ** 1.5
    seconds = np.concatenate([[0], np.cumsum(slow[:-1] * 0.25 * 60 / piece["bpm"])])
    return lambda beat: float(np.interp(beat, grid, seconds))


def voicings(spans):
    """Four-part pad chords that move as little as possible from one to the next."""
    before, result = np.array([53, 57, 60, 64]), []
    for _, _, label in spans:
        tones, bass = chord(label)
        root, quality = re.fullmatch(r"([A-G][#b]?)(.*)", label.partition("/")[0]).groups()
        base = min(tones, key=lambda t: (t - chord(root)[1]) % 12)
        # What matters in a chord: third (or fourth), seventh or ninth, fifth, root.
        order = [t for t in ((base + s) % 12 for s in (4, 3, 5, 11, 10, 2, 7, 0, 9)) if t in tones]
        if "sus" in quality:
            order = [t for t in order if t != (base + 4) % 12]
        wanted = order[:4] if len(order) >= 4 else order + order[:4 - len(order)]
        best = None
        for shift in np.ndindex(*(3,) * 4):
            notes = np.sort([48 + t + 12 * s for t, s in zip(wanted, shift)])
            if notes[0] < 50 or notes[-1] > 72 or np.diff(notes).min() < 2:
                continue
            cost = np.abs(notes - before).sum() + 0.3 * abs(notes.mean() - 59)
            if best is None or cost < best[0]:
                best = (cost, notes)
        if best is None:
            best = (0, np.sort([50 + (t - 50) % 12 for t in wanted[:3]]))
        before = best[1] if len(best[1]) == 4 else before
        result.append([int(n) for n in best[1]])
    return result


def render(piece, piano):
    rng = np.random.default_rng(piece["seed"])
    notes, spans, total = read(piece)
    now = clock(piece, total)
    length = now(total) + piece["tail"]
    lead = 0.35  # silence before the first note
    keys, high, bells, soft = Mix(length), Mix(length), Mix(length), Mix(length)
    left, right = piece["touch"]
    phrase = piece["phrase"] * piece["beats"]
    tune = [n["pitch"] for n in notes if n["hand"] == "R"]
    middle = np.mean(tune)
    for i, note in enumerate(notes):
        together = [n for n in notes if n["hand"] == note["hand"] and n["beat"] == note["beat"]]
        roll = 0.016 * sorted(n["pitch"] for n in together).index(note["pitch"]) if len(together) > 1 else 0
        at = lead + now(note["beat"]) + roll + rng.normal(0, 0.011) + (0.012 if note["hand"] == "R" else 0)
        until = lead + now(note["until"]) + rng.uniform(0.03, 0.1)
        arch = np.sin(np.pi * (note["beat"] % phrase) / phrase)
        touch = note["touch"]
        if touch is None:
            touch = left if note["hand"] == "L" else right
            if note["hand"] == "R":
                touch += 0.45 * (note["pitch"] - middle)  # a line grows as it rises
            elif (note["beat"] % piece["beats"]) > 0.1:
                touch -= 5  # the bass note carries the bar
        bar = note["beat"] / piece["beats"] + 1
        touch = touch * (0.88 + 0.16 * arch) * np.interp(bar, *zip(*piece["shape"])) + rng.normal(0, 1.8)
        if touch < 43:  # the softest samples are ten decibels down: nobody would hear an opening made of them
            touch = 43 - (43 - touch) * 0.5
        if note["hand"] == "B":
            bell = glass if "echo" in piece else music_box
            bells.add(bell(note["pitch"], (touch if note["touch"] else 58) * (1 if note["touch"] else 0.93 + 0.12 * arch), rng), at, 0.16 if bell is glass else 0.30)
            continue
        sound = piano.note(note["pitch"], touch, max(0.4, until - at), felt=piece["felt"], release=0.45 if note["hand"] == "R" else 0.6)
        (high if note["hand"] in "RS" else keys).add(sound, max(0, at))

    # Pads come in and go with the harmony, a little before the beat.
    level = {bar: gain for bar, gain in piece["pad"]}
    for (start, end, _), notes4 in zip(spans, voicings(spans)):
        bar = start // piece["beats"] + 1
        gain = next((g for b, g in sorted(level.items(), reverse=True) if b <= bar), 0)
        if not gain:
            continue
        begin, over = lead + now(start) - 0.5, lead + now(end)
        soft.add(pad(notes4, over - begin, rng, attack=min(3.2, (over - begin) * 0.7), release=3.2, bright=piece.get("pad_bright", 0.85), width=0.75), max(0, begin), gain * np.interp(bar, *zip(*piece["shape"])))
    if "drone" in piece:
        from synth import midi
        low = midi(piece["drone"])
        soft.add(pad([low, low + 12, low + 19], now(total) - 2, rng, attack=7, release=9, bright=0.5, width=1.3), lead, 0.75)
    for first, last, gain in piece.get("sleigh", []):
        for beat in range((first - 1) * piece["beats"], (last - 1) * piece["beats"]):
            strong = beat % 2 == 1
            bells.add(sleigh_bells(52 if strong else 34, rng), lead + now(beat) + rng.normal(0, 0.008), 1.1 * gain)

    count = int((length + 0.5) * RATE)
    keys, high, bells, soft = (track.fit(count) for track in (keys, high, bells, soft))
    soft = filtered(soft, "highpass", 45 if "drone" in piece else 110)
    soft *= db(piece["pad_level"]) / max(1e-9, np.sqrt((soft[:, np.abs(soft).sum(0) > 1e-4] ** 2).mean()))
    dry = keys + high
    # A piano in the middle of the room, not around the listener's head.
    centre = dry.mean(0)
    dry = centre + filtered(dry - centre, "highpass", 180, 1) * 0.8
    piano_level = np.sqrt((dry ** 2).mean())
    dry *= db(-23) / piano_level
    bells *= db(-23) / piano_level * (0.55 if "echo" not in piece else 0.8)
    wet = dry + bells * 1.3 + soft * 0.4
    if "echo" in piece:
        beats, feedback = piece["echo"]
        repeats = echo(high * db(-23) / piano_level * 0.8 + bells, beats * 60 / piece["bpm"], feedback)[:, :count]
        dry = dry + repeats * 0.55
        wet = wet + repeats * 0.6
    seconds, dark, amount = piece["room"]
    room = filtered(reverb(wet, rng, seconds, dark)[:, :count], "highpass", 120)
    x = dry + bells + soft + room * amount
    x = filtered(x, "highpass", 28)
    x = filtered(x, "lowpass", 11500, 1)
    # Phones have no lows: lift the part of the piano they can play a little.
    x = x + 0.35 * filtered(filtered(x, "highpass", 500, 1), "lowpass", 2600, 1)
    x = tape(x * db(5), rng)
    t = np.arange(count) / RATE
    return x * np.minimum(1, t / 0.05) * np.clip((t[-1] - t) / 5.0, 0, 1) ** 1.5


def measure(path):
    text = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    tail = text[text.rindex("Summary"):]
    value = lambda name: float(re.search(name + r":\s+(-?[\d.]+|-inf)", tail)[1])
    return {"lufs": value("I"), "range": value("LRA"), "peak": value("Peak")}


def write(path, x, *options):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-", *options, str(path)],
                   input=x.T.astype(np.float32).tobytes(), check=True)


if __name__ == "__main__":
    args = sys.argv[1:]
    keep = Path(args.pop(args.index("--wav") + 1)) if "--wav" in args else None
    args = [a for a in args if a != "--wav"]
    piano = Piano(args[0])
    OUT.mkdir(parents=True, exist_ok=True)
    for piece in PIECES:
        if args[1:] and piece["id"] not in args[1:]:
            continue
        x = render(piece, piano)
        work = (keep or OUT) / f"{piece['id']}.wav"
        write(work, x)
        gain = db(LOUDNESS - measure(work)["lufs"])
        x = x * gain
        # The few notes that stick out are rounded off instead of cut.
        top = db(CEILING - 0.5)
        x = np.where(np.abs(x) > top * 0.7, np.sign(x) * (top * 0.7 + top * 0.3 * np.tanh((np.abs(x) - top * 0.7) / (top * 0.3))), x)
        write(work, x)
        target = OUT / f"{piece['id']}.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(work), "-c:a", "libmp3lame", "-b:a", BITRATE, "-compression_level", "0", "-map_metadata", "-1",
                        "-metadata", f"title={piece['title']}", "-metadata", "artist=akasymov.com", "-metadata",
                        "comment=Piano: Salamander Grand by Alexander Holm, CC BY 3.0", str(target)], check=True)
        print(json.dumps({"id": piece["id"], "seconds": round(x.shape[1] / RATE, 1), "MB": round(target.stat().st_size / 1e6, 2), **measure(target)}), flush=True)
        if not keep:
            work.unlink()
