// What the villagers and the allay can do besides talking. The model writes [name] or [name word] behind its line
// (instructions in worker/people.js), the server takes out what is on this list for the one who speaks, and the page does it
// (src/features/deeds.js). A deed changes only the world of the visitor who asked for it.
const KINDS = ["cat", "kitten", "fox", "wolf", "rabbit", "parrot", "polar_bear", "snow_golem", "creeper", "axolotl", "bat"];
const GIFTS = ["cookie", "cod", "golden_apple", "diamond", "emerald", "snowball", "firework_rocket", "elytra"];

// name: what it does, for the model; words: what may stand behind the name; only: who can do it; not: who cannot.
export const DEEDS = {
  come: { does: "you come up to the visitor" },
  follow: { does: "you go along with the visitor from now on" },
  stay: { does: "you stop and wait where you are" },
  home: { does: "you go back to your own place", not: ["allay"] },
  leave: { does: "you go away and leave the visitor alone" },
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
  .map((name) => { const { does, words, free } = DEEDS[name]; return `[${name}${words ? ` ${words.join("|")}` : free ? ` <${free}>` : ""}]${does ? ` ${does}` : ""}`; }).join("; ");

/** Takes the deeds out of what the model has written: { text, deeds: [[name, word?], ...] }. */
export function deedsIn(text, who) {
  const deeds = [];
  const rest = String(text).replace(/\[\s*([a-z]+)(?:[\s:]+([^\]\n]{1,220}))?\s*\]/gi, (_, name, word) => {
    const id = name.toLowerCase(), about = word?.trim() ?? "", { words, free } = DEEDS[id] ?? {};
    if (!can(who, id) || deeds.length >= MOST || deeds.some(([other]) => other === id)) return " ";
    if (words) { const one = about.toLowerCase().replace(/ /g, "_"); if (words.includes(one)) deeds.push([id, one]); }
    else if (free) { if (about.length > 2) deeds.push([id, about]); } else deeds.push([id]);
    return " ";
  });
  return { text: rest, deeds };
}
export const written = (deeds) => deeds.map(([name, word]) => ` [${name}${word ? ` ${word}` : ""}]`).join("");
