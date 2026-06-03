// Authentic Minecraft audio: one-shot SFX with pitch jitter plus a streaming
// music player, both driven by ./assets/minecraft/sounds/audio-manifest.json.

const MANIFEST_URL = "./assets/minecraft/sounds/audio-manifest.json";
const STORAGE_KEY = "voxel-portfolio-audio";

export class AudioEngine {
  constructor() {
    this.manifest = { music: { menu: [], game: [] }, sfx: {} };
    this.ready = false;
    this.unlocked = false;
    this.muted = this.readStoredMuted();
    this.masterVolume = 1;
    this.musicVolume = 0.34;
    this.sfxVolume = 0.85;

    // Music state.
    this.musicEl = null;
    this.currentKind = null;
    this.queue = [];
    this.gapTimer = 0;
  }

  readStoredMuted() {
    try {
      return localStorage.getItem(STORAGE_KEY) === "muted";
    } catch {
      return false;
    }
  }

  persistMuted() {
    try {
      localStorage.setItem(STORAGE_KEY, this.muted ? "muted" : "on");
    } catch {
      // Ignore storage failures (private mode, etc.).
    }
  }

  async load() {
    try {
      const response = await fetch(MANIFEST_URL, { cache: "no-cache" });
      if (response.ok) {
        const data = await response.json();
        this.manifest = {
          music: {
            menu: data.music?.menu ?? [],
            game: data.music?.game ?? []
          },
          sfx: data.sfx ?? {}
        };
        this.ready = true;
      }
    } catch {
      this.ready = false;
    }
    return this.ready;
  }

  // Browsers block audio until a user gesture. Call this from the first click.
  unlock() {
    this.unlocked = true;
  }

  pick(list) {
    if (!list || list.length === 0) {
      return null;
    }
    return list[Math.floor(Math.random() * list.length)];
  }

  sfx(name, { volume = 1, rateMin = 0.92, rateMax = 1.0 } = {}) {
    if (!this.ready || this.muted || !this.unlocked) {
      return;
    }
    const src = this.pick(this.manifest.sfx[name]);
    if (!src) {
      return;
    }
    const audio = new Audio(src);
    audio.volume = Math.min(1, this.masterVolume * this.sfxVolume * volume);
    audio.playbackRate = rateMin + Math.random() * (rateMax - rateMin);
    audio.play().catch(() => {});
  }

  // Plays the dig/break sound for a block's material. action is "break" or "place".
  blockSound(material, action) {
    if (action === "break" && material === "glass") {
      this.sfx("break_glass", { volume: 0.9, rateMin: 0.9, rateMax: 1.05 });
      return;
    }
    const group = `dig_${material}`;
    if (this.manifest.sfx[group]) {
      this.sfx(group, { volume: 0.85 });
    } else {
      this.sfx("dig_stone", { volume: 0.85 });
    }
  }

  // ----- Music -----

  ensureMusicEl() {
    if (this.musicEl) {
      return this.musicEl;
    }
    const el = new Audio();
    el.preload = "none";
    el.addEventListener("ended", () => this.scheduleNext(900));
    el.addEventListener("error", () => this.scheduleNext(1500));
    this.musicEl = el;
    return el;
  }

  startPlaylist(kind) {
    if (!this.ready) {
      return;
    }
    const tracks = this.manifest.music[kind] ?? [];
    if (tracks.length === 0) {
      return;
    }
    this.currentKind = kind;
    this.queue = this.shuffle(tracks.slice());
    window.clearTimeout(this.gapTimer);
    this.playNext();
  }

  shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  playNext() {
    if (this.muted || !this.unlocked || !this.currentKind) {
      return;
    }
    if (this.queue.length === 0) {
      this.queue = this.shuffle((this.manifest.music[this.currentKind] ?? []).slice());
    }
    const src = this.queue.shift();
    if (!src) {
      return;
    }
    const el = this.ensureMusicEl();
    el.src = src;
    el.volume = Math.min(1, this.masterVolume * this.musicVolume);
    el.play().catch(() => {});
  }

  scheduleNext(delay) {
    if (!this.currentKind) {
      return;
    }
    window.clearTimeout(this.gapTimer);
    // A short, calming gap between tracks (Minecraft uses long silences).
    const gap = delay + 6000 + Math.random() * 8000;
    this.gapTimer = window.setTimeout(() => this.playNext(), gap);
  }

  stopMusic() {
    this.currentKind = null;
    window.clearTimeout(this.gapTimer);
    if (this.musicEl) {
      this.musicEl.pause();
    }
  }

  applyMusicVolume() {
    if (this.musicEl) {
      this.musicEl.volume = Math.min(1, this.masterVolume * this.musicVolume);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    this.persistMuted();
    if (muted) {
      if (this.musicEl) {
        this.musicEl.pause();
      }
      window.clearTimeout(this.gapTimer);
    } else if (this.currentKind) {
      // Resume the current track if paused, otherwise start the playlist.
      if (this.musicEl && this.musicEl.src && this.musicEl.paused && this.musicEl.currentTime > 0) {
        this.musicEl.play().catch(() => {});
      } else {
        this.playNext();
      }
    }
    return this.muted;
  }

  toggleMuted() {
    return this.setMuted(!this.muted);
  }
}
