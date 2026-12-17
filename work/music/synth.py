"""Instruments and effects for the music of the site: a felt piano made of real samples,
soft pads, a music box, sleigh bells, a long reverb and an old tape machine.

The piano is the Salamander Grand by Alexander Holm (CC BY 3.0); everything else is computed here.
"""
import re, subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

RATE = 44100
NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    """"F#4" -> 66, "Bb3" -> 58."""
    letter, accidental, octave = re.fullmatch(r"([A-G])([#b]?)(-?\d)", name).groups()
    return 12 * (int(octave) + 1) + NAMES[letter] + {"#": 1, "b": -1, "": 0}[accidental]


def hertz(note):
    return 440.0 * 2 ** ((note - 69) / 12)


def filtered(x, kind, freq, order=2):
    return sosfilt(butter(order, freq, kind, fs=RATE, output="sos"), x, axis=-1)


def db(value):
    return 10 ** (value / 20)


# ---------- Piano ----------

def aligned(x):
    """The two microphones hang apart, so on some keys one channel is nearly the opposite of the
    other and a phone with one speaker would lose the note. Shifts the right one by up to 1.5 ms."""
    reach, part = int(0.0015 * RATE), slice(int(0.02 * RATE), int(0.8 * RATE))
    a, b = x[0, part], x[1]
    scores = [np.dot(a, b[part.start + k:part.stop + k]) for k in range(-reach, reach + 1)]
    return np.stack([x[0], np.roll(b, -(int(np.argmax(scores)) - reach))])


class Piano:
    """Salamander's 16 layers, played softly and through felt: the hammers' brightness is taken off."""

    def __init__(self, folder):
        self.folder = Path(folder)
        self.regions = []
        sfz = next(f for f in self.folder.glob("*.sfz") if "Retuned" not in f.name).read_text("utf-8", "replace")
        for line in re.findall(r"<region> (sample=samples/[A-G]#?\dv\d+\.flac .*)", sfz):
            opt = dict(re.findall(r"(\w+)=(\S+)", line))
            self.regions.append((int(opt["lokey"]), int(opt["hikey"]), int(opt["lovel"]), int(opt.get("hivel", 127)),
                                 opt["sample"], int(opt.get("pitch_keycenter", 60))))

    @lru_cache(maxsize=256)
    def sample(self, name):
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(self.folder / name), "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-"],
                             capture_output=True, check=True).stdout
        return aligned(np.frombuffer(raw, np.float32).reshape(-1, 2).T.astype(np.float64))

    @lru_cache(maxsize=256)
    def tuning(self, name, centre):
        """How many cents a sample is off the gentle stretch a tuner gives a grand piano."""
        x = self.sample(name).mean(0)[:int(1.8 * RATE)]
        spectrum, f, want = np.abs(np.fft.rfft(x * np.hanning(len(x)), 2 ** 19)), np.fft.rfftfreq(2 ** 19, 1 / RATE), hertz(centre)
        near = (f > want * 0.97) & (f < want * 1.03)
        cents = 1200 * np.log2(f[near][spectrum[near].argmax()] / want)
        return cents - float(np.interp(centre, [21, 45, 60, 72, 96], [-12, -6, 0, 2, 8]))

    def note(self, pitch, velocity, seconds, felt=1.0, release=0.5):
        """One note as a stereo array. velocity 1..127, seconds until the damper falls, felt 0..1."""
        velocity = float(np.clip(velocity, 1, 127))
        _, _, _, _, name, centre = next(r for r in self.regions if r[0] <= pitch <= r[1] and r[2] <= round(velocity) <= r[3])
        data = self.sample(name)
        step = 2 ** ((pitch - centre - self.tuning(name, centre) / 100) / 12)
        count = min(int((seconds + release * 3) * RATE), int(data.shape[1] / step) - 2)
        at = np.arange(count) * step
        i = at.astype(int)
        part = at - i
        x = data[:, i] * (1 - part) + data[:, i + 1] * part
        # The layers are normalised by the sampler: bring back the loudness of the touch.
        x = x * (velocity / 80) ** 1.1
        # Felt: a low-pass that follows the key and the touch, a little open for loud notes.
        cut = np.clip(hertz(pitch) * (4 + 4.5 * velocity / 127) + 900, 1000, 10000)
        soft = filtered(x, "lowpass", cut, 2)
        x = soft * felt + x * (1 - felt)
        # The first milliseconds of a felt hammer swell instead of knocking.
        rise = int(0.006 * RATE * felt) + 1
        x[:, :rise] *= np.linspace(0, 1, rise) ** 0.7
        off = int(seconds * RATE)
        if off < count:
            x[:, off:] *= np.exp(-np.arange(count - off) / (release * RATE / 3))
        tail = min(count, int(0.02 * RATE))
        x[:, -tail:] *= np.linspace(1, 0, tail)
        return x


# ---------- Computed instruments ----------

def pad(pitches, seconds, rng, attack=3.0, release=5.0, bright=1.0, width=1.0):
    """A warm pad: every note is a few slightly detuned voices whose overtones come and go."""
    count = int((seconds + release) * RATE)
    t = np.arange(count) / RATE
    out = np.zeros((2, count))
    envelope = np.minimum(1, t / attack) ** 1.5
    after = t > seconds
    envelope[after] *= np.exp(-(t[after] - seconds) / (release / 4.5))
    for pitch in pitches:
        f = hertz(pitch)
        for side in (0, 1):
            for detune in (-0.055, 0.0, 0.05):
                drift = 0.03 * np.sin(2 * np.pi * rng.uniform(0.05, 0.16) * t + rng.uniform(0, 6.28))
                phase = 2 * np.pi * np.cumsum(f * 2 ** ((detune * (1 + 0.4 * side) + drift) / 12)) / RATE + rng.uniform(0, 6.28)
                voice = np.zeros(count)
                for n in range(1, 8):
                    if f * n > 5000:
                        break
                    strength = n ** -(2.1 - 0.5 * bright) * np.exp(-f * n / (1500 * bright))
                    swell = 0.6 + 0.4 * np.sin(2 * np.pi * rng.uniform(0.04, 0.13) * t + rng.uniform(0, 6.28))
                    voice += strength * swell * np.sin(n * phase + rng.uniform(0, 6.28))
                out[side] += voice * (1.0 if detune == 0 else 0.7)
    out *= envelope / (5 * np.sqrt(len(pitches)))
    middle = out.mean(axis=0)
    return middle + (out - middle) * width


def music_box(pitch, velocity, rng, length=2.8):
    """A comb tooth: a pure tone, a short high overtone and the tick of the pin."""
    f = hertz(pitch)
    t = np.arange(int(length * RATE)) / RATE
    x = np.zeros_like(t)
    for ratio, strength, decay in ((1, 1, 0.75), (2.0, 0.12, 0.35), (2.76, 0.10, 0.22), (5.4, 0.05, 0.08)):
        if f * ratio < 15000:
            x += strength * np.sin(2 * np.pi * f * ratio * t + rng.uniform(0, 6.28)) * np.exp(-t / (decay * (880 / f) ** 0.4))
    tick = rng.standard_normal(int(0.004 * RATE))
    x[:len(tick)] += 0.05 * tick * np.linspace(1, 0, len(tick))
    x[:60] *= np.linspace(0, 1, 60)
    x *= np.minimum(1, (length - t) / 0.05)
    side = rng.uniform(-0.45, 0.45)
    return np.stack([x * np.sqrt(0.5 - side / 2), x * np.sqrt(0.5 + side / 2)]) * (velocity / 127) ** 1.3


def glass(pitch, velocity, rng, length=6.0):
    """A finger on the rim of a glass, far away."""
    f = hertz(pitch)
    t = np.arange(int(length * RATE)) / RATE
    vibrato = 1 + 0.0016 * np.sin(2 * np.pi * 4.6 * t) * np.minimum(1, t / 2)
    phase = 2 * np.pi * np.cumsum(f * vibrato) / RATE
    x = np.sin(phase) + 0.18 * np.sin(2 * phase + 1) + 0.06 * np.sin(3.01 * phase)
    x *= np.minimum(1, t / 0.9) ** 2 * np.exp(-np.maximum(0, t - 1.2) / 1.3) * np.minimum(1, (length - t) / 0.2)
    side = rng.uniform(-0.6, 0.6)
    return np.stack([x * np.sqrt(0.5 - side / 2), x * np.sqrt(0.5 + side / 2)]) * (velocity / 127) ** 1.3


def sleigh_bells(velocity, rng, length=0.5):
    """A handful of small bells, each with its own pitch."""
    t = np.arange(int(length * RATE)) / RATE
    out = np.zeros((2, len(t)))
    for _ in range(14):
        f, start, side = rng.uniform(3800, 8200), int(rng.uniform(0, 0.035) * RATE), rng.uniform(0.2, 0.8)
        ring = np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-t / rng.uniform(0.05, 0.13))
        ring = np.concatenate([np.zeros(start), ring])[:len(t)]
        out += np.stack([ring * (1 - side), ring * side])
    out[:, :90] *= np.linspace(0, 1, 90)
    out *= np.minimum(1, (length - t) / 0.05)
    return out * (velocity / 127) ** 1.3 / 14


# ---------- Effects ----------

def reverb(x, rng, seconds=5.0, dark=2600.0, predelay=0.03):
    """A big, dark room: noise whose high notes die first."""
    count = int(seconds * 1.4 * RATE)
    t = np.arange(count) / RATE
    room = np.zeros((2, count))
    edges = [60, 250, 700, 1600, 3500, 8000]
    for i, (low, high) in enumerate(zip(edges, edges[1:])):
        decay = seconds * (1.0, 1.0, 0.82, 0.55, 0.3)[i]
        band = sosfilt(butter(2, [low, high], "bandpass", fs=RATE, output="sos"), rng.standard_normal((2, count)), axis=-1)
        strength = min(1.0, (dark / np.sqrt(low * high)) ** 0.9)
        room += band / np.sqrt(high - low) * strength * 10 ** (-3 * t / decay)
    room *= np.minimum(1, t / 0.05) ** 0.5  # diffusion builds up, there is no slap
    room /= np.sqrt((room ** 2).sum() / 2)
    room = np.concatenate([np.zeros((2, int(predelay * RATE))), room], axis=1)
    size = x.shape[1]
    return np.stack([fftconvolve(x[c], room[c])[:size + room.shape[1]] for c in (0, 1)])


def echo(x, seconds, feedback=0.45, repeats=6, dark=1800.0):
    """A tape delay from side to side, darker with every repeat."""
    gap = int(seconds * RATE)
    out = np.zeros((2, x.shape[1] + gap * repeats))
    copy = x.copy()
    for k in range(1, repeats + 1):
        copy = filtered(copy, "lowpass", dark, 1)[::-1] * feedback
        out[:, gap * k:gap * k + x.shape[1]] += copy
    return out


def tape(x, rng, wow=3.2, flutter=0.7, hiss=-74.0, drive=1.25):
    """An old machine: pitch that breathes by a few cents, a soft ceiling and a trace of hiss."""
    count = x.shape[1]
    t = np.arange(count) / RATE
    cents = wow * (0.6 * np.sin(2 * np.pi * 0.31 * t + rng.uniform(0, 6)) + 0.4 * np.sin(2 * np.pi * 0.83 * t + rng.uniform(0, 6)))
    cents += flutter * np.sin(2 * np.pi * 6.1 * t + rng.uniform(0, 6))
    at = np.cumsum(2 ** (cents / 1200))
    at = np.clip(at - at[0], 0, count - 2)
    i = at.astype(int)
    part = at - i
    x = x[:, i] * (1 - part) + x[:, i + 1] * part
    x = np.tanh(x * drive) / drive
    noise = filtered(rng.standard_normal((2, count)), "lowpass", 6000, 1) * db(hiss)
    return x + noise * np.minimum(1, np.minimum(t / 1.5, (t[-1] - t) / 3))


class Mix:
    """A stereo track that grows as things are put into it."""

    def __init__(self, seconds):
        self.x = np.zeros((2, int(seconds * RATE)))

    def add(self, sound, at, gain=1.0):
        start = max(0, int(at * RATE))
        need = start + sound.shape[1]
        if need > self.x.shape[1]:
            self.x = np.concatenate([self.x, np.zeros((2, need - self.x.shape[1]))], axis=1)
        self.x[:, start:need] += sound * gain

    def fit(self, count):
        if self.x.shape[1] < count:
            self.x = np.concatenate([self.x, np.zeros((2, count - self.x.shape[1]))], axis=1)
        return self.x[:, :count]
