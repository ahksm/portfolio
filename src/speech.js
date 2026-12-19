// A voice for the allay: the browser's own speech synthesis. Where there is none, or no voice for the language of the
// site, nothing is said aloud and the words stay in the chat; nothing here may throw or wait.
const synth = window.speechSynthesis;
const LANGS = { ru: "ru-RU", en: "en-US" };
// The allay is a small "she" in Russian: a woman's voice suits it better. Names of the common voices of the systems.
const SHE = /milena|irina|svetlana|dariya|ekaterina|alena|anna|google русский|samantha|zira|jenny|aria|ava|allison|susan|karen|moira|tessa|victoria|serena|google us english|female/i;
const HE = /pavel|dmitry|dmitri|yuri|maxim|david|mark|guy|alex\b|daniel|fred|tom\b|aaron|\bmale\b/i;

let line = null; // the one being said: kept, or some browsers drop it before it ends
synth?.getVoices?.(); // a browser loads its list of voices only when asked for it the first time

// undefined: the browser has not told which voices it has, it picks one by the language itself; null: none fits.
function voiceFor(lang) {
  const all = synth.getVoices?.() ?? [], code = LANGS[lang] ?? LANGS.en;
  const fits = all.filter((voice) => voice.lang?.replace("_", "-").toLowerCase().startsWith(code.slice(0, 2)));
  if (!fits.length) return all.length ? null : undefined;
  const score = (voice) => (voice.lang.replace("_", "-").toLowerCase() === code.toLowerCase() ? 2 : 0) + (SHE.test(voice.name) ? 2 : 0) - (HE.test(voice.name) ? 3 : 0) + (/natural|online|google|premium|enhanced/i.test(voice.name) ? 1 : 0);
  return fits.sort((a, b) => score(b) - score(a))[0];
}

/** Says text aloud; false if it cannot be heard. What was being said before is cut off: the new words are newer. */
export function speak(text, { lang = "en", volume = 1, pitch = 1, rate = 1 } = {}) {
  if (!synth || typeof SpeechSynthesisUtterance !== "function" || !(volume > 0)) return false;
  try {
    const voice = voiceFor(lang);
    if (voice === null) return false;
    hush();
    line = new SpeechSynthesisUtterance(text);
    line.lang = LANGS[lang] ?? LANGS.en;
    if (voice) line.voice = voice;
    Object.assign(line, { volume: Math.min(1, volume), pitch, rate });
    line.onend = line.onerror = function done() { if (line === this) line = null; };
    synth.speak(line);
    return true;
  } catch { return false; }
}

/** Stops whatever is being said. */
export function hush() {
  line = null;
  try { if (synth?.speaking || synth?.pending) synth.cancel(); } catch { /* nothing to stop */ }
}

// Safari speaks only if the first words come from a tap or a click; later ones may come at any time. A silent word
// at that moment opens the way.
let primed = false;
export function prime() {
  if (primed || !synth || typeof SpeechSynthesisUtterance !== "function") return;
  primed = true;
  try { const empty = new SpeechSynthesisUtterance(" "); empty.volume = 0; synth.speak(empty); } catch { /* it stays closed */ }
}
