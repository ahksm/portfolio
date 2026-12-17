"""Reads the scores of pieces.py: notes with times, and a check of every note against its harmony."""
import re

from synth import midi

QUALITY = {  # semitones above the root that belong to a chord, tensions and the resolved fourth included
    "": (0, 4, 7), "m": (0, 3, 7), "add9": (0, 2, 4, 7), "maj7": (0, 4, 7, 11), "maj9": (0, 2, 4, 7, 11), "maj9#11": (0, 2, 4, 6, 7, 11),
    "6": (0, 4, 7, 9), "69": (0, 2, 4, 7, 9), "m6": (0, 2, 3, 7, 9), "m7": (0, 3, 5, 7, 10), "m9": (0, 2, 3, 5, 7, 10), "7": (0, 4, 7, 10),
    "7sus": (0, 2, 4, 5, 7, 9, 10), "9sus": (0, 2, 4, 5, 7, 9, 10), "6sus": (0, 2, 5, 7, 9),
}


def chord(label):
    """"Bbadd9/D" -> (pitch classes, bass pitch class)"""
    name, _, bass = label.partition("/")
    root, quality = re.fullmatch(r"([A-G][#b]?)(.*)", name).groups()
    base = midi(root + "4") % 12
    tones = {(base + s) % 12 for s in QUALITY[quality]}
    low = midi(bass + "4") % 12 if bass else base
    return tones | {low}, low


def read(piece):
    """[{beat, pitch, touch or None, hand "L", "R", "B" (bells) or "S" (snowflakes), chord, until}] with beats counted from 0."""
    size = piece["beats"]
    notes, spans = [], []
    for bar, (label, left, right) in enumerate(piece["bars"]):
        if label != "=":
            spans.append([bar * size, None, label])
        for hand, line in (("L", left), ("R", right)):
            for token in line.split():
                beat, pitches = token.split(":")
                pitches, _, touch = pitches.partition("*")
                for name in pitches.split("+"):
                    notes.append(dict(beat=bar * size + float(beat) - 1, pitch=midi(name.lstrip("~'")), name=name.lstrip("~'"), touch=int(touch) if touch else None,
                                      hand={"~": "B", "'": "S"}.get(name[0], hand), bar=bar + 1))
    total = len(piece["bars"]) * size
    for i, span in enumerate(spans):
        span[1] = spans[i + 1][0] if i + 1 < len(spans) else total
    for note in notes:
        start, end, label = next(s for s in reversed(spans) if s[0] <= note["beat"] + 1e-6)
        note.update(chord=label, until=end)
    # A melody note sings until the next one, even if the pedal has changed in between.
    melody = sorted((n for n in notes if n["hand"] == "R"), key=lambda n: n["beat"])
    for note in melody:
        later = [n["beat"] for n in melody if n["beat"] > note["beat"] + 0.01]
        note["until"] = max(note["until"], min(later[0] if later else total, note["beat"] + size))
    # Neighbours do not grind: a key is let go when the same hand takes the one beside it.
    for hand in "LRBS":
        line = sorted((n for n in notes if n["hand"] == hand), key=lambda n: n["beat"])
        for i, note in enumerate(line):
            for n in line[i + 1:]:
                if n["beat"] > note["beat"] and abs(n["pitch"] - note["pitch"]) in ((1, 2, 13) if hand in "RB" else (1, 13)):
                    note["until"] = min(note["until"], n["beat"] + 0.12)
                    break
    return sorted(notes, key=lambda n: n["beat"]), spans, total


def check(piece):
    """Prints what can be judged on paper and returns the number of problems."""
    notes, spans, total = read(piece)
    seconds = total * 60 / piece["bpm"]
    print(f"\n=== {piece['title']}: {len(piece['bars'])} bars, {seconds:.0f} s + {piece['tail']} s, {len(notes) / seconds * 60:.0f} notes a minute, "
          f"{len(spans) / seconds * 60:.1f} chords a minute")
    problems = 0
    for note in notes:
        tones, _ = chord(note["chord"])
        line = [n for n in notes if n["hand"] == note["hand"]]
        i = line.index(note)
        beside = any(0 < abs(n["pitch"] - note["pitch"]) <= 2 for n in line[max(0, i - 1):i] + line[i + 1:i + 2])
        if note["pitch"] % 12 not in tones and not (beside and note["hand"] != "S"):  # passing notes are welcome
            problems += 1
            print(f"  bar {note['bar']}: {note['name']} is not in {note['chord']}")
    for start, end, label in spans:
        inside = [n for n in notes if start <= n["beat"] < end]
        if not inside:
            continue
        lowest = min(inside, key=lambda n: n["pitch"])
        if lowest["hand"] == "L" and lowest["pitch"] % 12 != chord(label)[1]:
            problems += 1
            print(f"  bar {lowest['bar']}: the lowest note {lowest['name']} is not the bass of {label}")
        # Notes ring together under the pedal: a semitone or a small ninth between them grinds.
        for i, a in enumerate(inside):
            for b in inside[i + 1:]:
                far = abs(b["pitch"] - a["pitch"])
                if min(a["until"], b["until"]) - max(a["beat"], b["beat"]) < 0.2 or not far:
                    continue
                if far in (1, 13) or (max(a["pitch"], b["pitch"]) < 48 and far < 5):
                    problems += 1
                    print(f"  bar {a['bar']}, {label}: {a['name']} and {b['name']} sound together")
    for hand in "RB":
        line = [n for n in notes if n["hand"] == hand]
        if not line:
            continue
        leaps = [abs(b["pitch"] - a["pitch"]) for a, b in zip(line, line[1:]) if b["beat"] - a["beat"] < 4]
        steps = sum(1 for x in leaps if x <= 2) / max(1, len(leaps))
        print(f"  {'melody' if hand == 'R' else 'bells'}: {min(n['pitch'] for n in line)}..{max(n['pitch'] for n in line)}, {steps:.0%} steps, {sum(1 for x in leaps if 2 < x <= 7) / max(1, len(leaps)):.0%} small leaps")
    return problems


if __name__ == "__main__":
    from pieces import PIECES
    print("\nproblems:", sum(check(piece) for piece in PIECES))
