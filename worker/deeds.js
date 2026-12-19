// What the villagers and the allay can do besides talking. The model writes [name] or [name word] behind its line
// (instructions in worker/people.js), the server takes out what is on this list for the one who speaks, and the page does it
// (src/features/deeds.js). A deed changes only the world of the visitor who asked for it.
import { WARPS } from "../src/places.js";

const KINDS = ["cat", "kitten", "fox", "wolf", "rabbit", "parrot", "polar_bear", "snow_golem", "creeper", "axolotl", "bat"];
const GIFTS = ["cookie", "cod", "golden_apple", "diamond", "emerald", "snowball", "firework_rocket", "elytra"];
// The places of /tp; a model may also call them by the section or by their name.
const PLACES = WARPS.filter(({ secret }) => !secret).map(({ id }) => id);
const CALLED = Object.fromEntries(WARPS.filter(({ secret }) => !secret).flatMap(({ id, section, name }) => [[section, id], [name.en.toLowerCase().replace(/ /g, "_"), id], [`/tp_${id}`, id]]).filter(([word]) => word));

// name: what it does, for the model; words: what may stand behind the name (called: other words for them; hint: how the list
// names them instead of all of them); only: who can do it; not: who cannot.
export const DEEDS = {
  come: { does: "you come up to the visitor" },
  follow: { does: "you go along with the visitor from now on" },
  stay: { does: "you stop and wait where you are" },
  home: { does: "you go back to your own place", not: ["allay"] },
  leave: { does: "you go away and leave the visitor alone" },
  lead: { does: "only when asked to be taken there: the allay leads the visitor", words: PLACES, called: CALLED, hint: "place of /tp" },
  tp: { does: "only when asked to be teleported: the visitor is moved there", words: PLACES, called: CALLED, hint: "place of /tp" },
  dance: {}, jump: {}, laugh: {}, angry: {}, hearts: {}, no: { does: "you shake your head" },
  turn: { does: "you turn your back on the visitor, offended" },
  giant: { does: "you grow three times as tall" }, tiny: { does: "you shrink to the size of a cat" }, normal: { does: "you are your usual size again" },
  snowfight: { does: "you throw snowballs at the visitor for a while" },
  lightning: { does: "lightning strikes right beside the visitor, nobody gets hurt" },
  toss: { does: "the visitor is thrown up into the air and lands softly" },
  banish: { does: "the visitor is sent back to the spawn" },
  award: { does: "the visitor gets a mock advancement on the screen", free: "its title, 2 to 5 words, in the visitor's language" },
  shout: { does: "your words stand across the whole screen in big letters", free: "1 to 5 words in the visitor's language" },
  night: {}, day: {}, sunset: {}, storm: {}, snow: {}, clear: { does: "no snow, no storm" },
  fireworks: {},
  snowballs: { does: "it rains snowballs" },
  music: {}, quiet: { does: "the music stops" },
  gift: { does: "you throw the visitor a thing they can pick up", words: GIFTS },
  summon: { does: "an animal appears beside the visitor", words: KINDS },
  dismiss: { does: "the animals that were summoned disappear" },
  fast: { does: "the visitor runs faster for a minute" }, high: { does: "the visitor jumps higher for a minute" },
  coffee: { does: "you make the visitor a coffee, they run faster after it", only: ["ayalito"] },
  cast: { does: "you cast the line and pull something out of the tub", only: ["smari"] },
  show: { does: "the curtain of your theatre falls and the next scene is put up", only: ["anilay"] },
  anvil: { does: "you strike the anvil, sparks fly", only: ["ironlab"] },
  dusk: { does: "night falls under the glass dome and the little people go to sleep", only: ["genesis"] },
  dawn: { does: "morning comes under the dome", only: ["genesis"] },
  sleep: { does: "you fall asleep", only: ["kartext"] }
};
const MOST = 2;
const can = (who, name) => Object.hasOwn(DEEDS, name) && (DEEDS[name].only?.includes(who) ?? !DEEDS[name].not?.includes(who));

/** The list for the instructions. */
export const listed = (who) => Object.keys(DEEDS).filter((name) => can(who, name))
  .map((name) => { const { does, words, free, hint } = DEEDS[name]; return `[${name}${hint ? ` <${hint}>` : words ? ` ${words.join("|")}` : free ? ` <${free}>` : ""}]${does ? ` ${does}` : ""}`; }).join("; ");

/** Takes the deeds out of what the model has written: { text, deeds: [[name, word?], ...] }. */
export function deedsIn(text, who) {
  const deeds = [];
  const rest = String(text).replace(/\[\s*([a-z]+)(?:[\s:]+([^\]\n]{1,220}))?\s*\]/gi, (_, name, word) => {
    const id = name.toLowerCase(), about = word?.trim() ?? "", { words, free, called } = DEEDS[id] ?? {};
    if (!can(who, id) || deeds.length >= MOST || deeds.some(([other]) => other === id)) return " ";
    if (words) { const one = about.toLowerCase().replace(/^(to|the)\s+/, "").replace(/ /g, "_"), known = words.includes(one) ? one : called?.[one]; if (known) deeds.push([id, known]); }
    else if (free) { if (about.length > 2) deeds.push([id, about]); } else deeds.push([id]);
    return " ";
  });
  return { text: rest, deeds };
}
export const written = (deeds) => deeds.map(([name, word]) => ` [${name}${word ? ` ${word}` : ""}]`).join("");
