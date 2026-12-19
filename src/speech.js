// The allay's voice. A robotic voice is worse than none, so it speaks only with a good one:
// - a voice of Workers AI behind /api/speak (worker/speak.js), played through the game's sound, so the sound volume and the
//   mute apply to it as to everything else. It is there for English;
// - else a natural voice of the browser: Edge's "Online (Natural)", Chrome's "Google ...", Apple's enhanced and premium ones;
// - else nothing is said aloud and the words stay in the chat.
// The words are prepared for a voice first (src/speakable.js). Nothing here may throw or make the game wait.
import { languageOf, speakable } from "./speakable.js";
import { settings } from "./settings.js";

const synth = window.speechSynthesis;
const LANGS = { ru: "ru-RU", en: "en-US" };
const SERVED = new Set(["en"]); // the languages worker/speak.js has a voice for; one it turns away is taken out
const LATE = 9000; // ms: a line that comes later than that is about a place already left
const KEPT = 24; // lines kept decoded, for a line said again
// Natural voices of the browsers, by name or address; the rest (eSpeak, the old desktop voices of Windows, many phones) sound
// like a machine. Among them the allay, a small "she", prefers a woman's voice.
const NATURAL = /\b(?:natural|neural|online|premium|enhanced)\b|^google\b|\bsiri\b/i;
const SHE = /svetlana|dariya|milena|katya|irina|google русский|jenny|aria|ava|emma|michelle|ana\b|samantha|allison|susan|karen|moira|tessa|serena|google us english|female/i;

let turn = 0; // every new line and every hush starts a new turn: what belongs to an older one is dropped
let playing = null; // { source, gain, audio } of the line being played
let lines = []; // the browser's utterances being said, kept: some browsers drop them before they end
const decoded = new Map(); // "lang|words" -> promise of an AudioBuffer or null
synth?.getVoices?.(); // a browser loads its list of voices only when asked for it the first time

/** The browser's natural voice for lang, or null. */
function naturalVoice(lang) {
  const code = LANGS[lang] ?? LANGS.en;
  let all = [];
  try { all = synth?.getVoices?.() ?? []; } catch { /* none */ }
  const fits = all.filter((voice) => voice.lang?.replace("_", "-").toLowerCase().startsWith(code.slice(0, 2)) && (NATURAL.test(voice.name) || NATURAL.test(voice.voiceURI ?? "")));
  const score = (voice) => (voice.lang.replace("_", "-").toLowerCase() === code.toLowerCase() ? 2 : 0) + (SHE.test(voice.name) ? 1 : 0);
  return fits.sort((a, b) => score(b) - score(a))[0] ?? null;
}

/** Whether the allay can be heard in lang here: the Worker has a voice for it, or the browser a natural one. */
export const audible = (lang) => SERVED.has(lang) || Boolean(naturalVoice(lang));

/** Says text aloud, cutting off what was being said: the new words are newer. False if it will not be heard.
 * audio: the game's sound (src/audio.js). The words themselves decide the language, whatever that of the site is. */
export function speak(text, { audio } = {}) {
  const language = languageOf(text), words = language && speakable(text, language);
  if (!words || audio?.muted || !(settings.sound > 0)) return false;
  hush();
  const mine = ++turn, asked = performance.now();
  if (SERVED.has(language) && audio?.context) {
    voiced(words, language, audio).then((buffer) => {
      if (mine !== turn) return;
      if (buffer === null) aloud(words, language);
      else if (performance.now() - asked < LATE) play(buffer, audio);
    });
    return true;
  }
  return aloud(words, language);
}

// The audio of a line from the Worker, decoded; null where it has none (and then the browser's voice may say it).
function voiced(words, lang, audio) {
  const key = `${lang}|${words}`;
  if (decoded.has(key)) return decoded.get(key);
  const got = fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: words, lang }), signal: AbortSignal.timeout?.(LATE) })
    .then(async (answer) => {
      if (answer.status === 404) SERVED.delete(lang); // no voice there for this language, or no Worker at all
      if (!answer.ok || !/audio/.test(answer.headers.get("Content-Type") ?? "")) return null;
      const bytes = await answer.arrayBuffer();
      return new Promise((done) => { audio.context.decodeAudioData(bytes, done, () => done(null)); });
    })
    .catch(() => null)
    .then((buffer) => { if (!buffer) decoded.delete(key); return buffer; });
  decoded.set(key, got);
  if (decoded.size > KEPT) decoded.delete(decoded.keys().next().value);
  return got;
}

// Through the game's sound: the voice is in the visitor's head, as the interface is, and the music steps back while it speaks.
function play(buffer, audio) {
  const { context, menuBus, musicGain } = audio;
  if (!context || !menuBus) return;
  const source = context.createBufferSource(), gain = context.createGain();
  source.buffer = buffer;
  source.connect(gain).connect(menuBus);
  const now = context.currentTime;
  musicGain?.gain.setTargetAtTime((audio.muted ? 0 : settings.music) * 0.5, now, 0.15);
  const line = playing = { source, gain, audio };
  source.onended = () => { if (playing === line) { playing = null; back(audio); } };
  source.start(now + 0.05);
}
const back = (audio) => audio?.musicGain?.gain.setTargetAtTime(audio.muted ? 0 : settings.music, audio.context.currentTime, 0.4);

// The browser's own voice, if it is a natural one; sentence by sentence, because some cut a long utterance off midway.
function aloud(words, lang) {
  if (!synth || typeof SpeechSynthesisUtterance !== "function") return false;
  const voice = naturalVoice(lang);
  if (!voice) return false;
  try {
    lines = (words.match(/[^.!?…]+[.!?…]+["»)]*|[^.!?…]+$/g) ?? [words]).map((sentence) => {
      const line = new SpeechSynthesisUtterance(sentence.trim());
      Object.assign(line, { voice, lang: voice.lang, volume: Math.min(1, settings.sound), pitch: 1, rate: 1 });
      line.onend = line.onerror = () => { lines = lines.filter((one) => one !== line); };
      synth.speak(line);
      return line;
    });
    return true;
  } catch { return false; }
}

/** Stops whatever is being said, and whatever is still on its way. */
export function hush() {
  turn += 1;
  if (playing) {
    const { source, gain, audio } = playing;
    playing = null;
    try { gain.gain.setTargetAtTime(0, audio.context.currentTime, 0.03); source.stop(audio.context.currentTime + 0.15); } catch { /* it has ended */ }
    back(audio);
  }
  lines = [];
  try { if (synth?.speaking || synth?.pending) synth.cancel(); } catch { /* nothing to stop */ }
}

/** Whether a line is being said at the moment. */
export const speaking = () => Boolean(playing) || lines.length > 0;

// Safari speaks only if the first words come from a tap or a click; later ones may come at any time. A silent word
// at that moment opens the way.
let primed = false;
export function prime() {
  if (primed || !synth || typeof SpeechSynthesisUtterance !== "function") return;
  primed = true;
  try { const empty = new SpeechSynthesisUtterance(" "); empty.volume = 0; synth.speak(empty); } catch { /* it stays closed */ }
}
