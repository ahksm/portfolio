// Plain words in the chat are for whoever stands nearest: a villager, or else the allay. Their answers
// come from an AI model behind /api/talk (worker/talk.js). akasymov himself is never played by it.
// game.talk: { ask(text) -> true if somebody will answer, visit: the id of this visit or null }.
import { span } from "../chat.js";
import { adult } from "../adult.js";
import { pick } from "../lang.js";
import { settings } from "../settings.js";
import { OWNER } from "../places.js";
import { plain } from "./plain.js";

const TEXT = {
  notice: { en: "The villagers are played by an AI, so they can get things wrong. akasymov can read these chats.", ru: "За жителей отвечает ИИ, он может ошибаться. Переписку видит akasymov." },
  // Said once to whoever swears and has not said they are 18 or older: the villagers keep it clean until then (worker/talk.js).
  // The owner's computer alone hears what is for adults (worker/talk.js); with it off nobody else is asked.
  home: { en: "Only the owner's computer answers swearing, and it is off now. Without it the villagers still answer.", ru: "На мат отвечает только компьютер хозяина, а он сейчас выключен. Без мата жители ответят." },
  clean: { en: "The villagers don't swear back. If you are 18 or older, turn it on: Options, \"Show 18+\".", ru: "Жители отвечают без мата. Если вам есть 18, его можно включить: «Настройки», «Показывать 18+»." },
};
const NEAR = 6; // blocks
// ms: the server gives the owner's model 20 s and the cloud up to 30 s in all (worker/talk.js); the "..." line shows meanwhile.
const KEPT = 8, PATIENCE = 33000;

export function talk(game) {
  const { gui, player, mobs } = game;
  const said = new Map(); // who -> the last messages
  let noticed = false, hinted = false, waiting = null;

  const away = ({ x, y, z }) => Math.hypot(x - player.pos.x, (y - player.pos.y) * 1.5, z - player.pos.z);
  /** Who hears the visitor: { id, name, mob }, or null where akasymov stands nearest. */
  // heard: the line went to the others on the island too (src/features/multi.js). Then it is for whoever stands nearest, a
  // visitor or a villager, and the allay keeps out of a talk between people, unless it is called by its name.
  function nearest(text, heard = false) {
    const all = (game.villagers ?? []).map((mob) => ({ id: mob.project, name: mob.who, mob, far: away(mob.pos) })).filter(({ far }) => far < NEAR);
    const [x, y, z] = OWNER.feet, owner = away({ x, y, z });
    all.sort((a, b) => a.far - b.far);
    if (owner < NEAR && !(all[0]?.far < owner)) return null;
    const called = (names) => Object.values(names).some((name) => text.toLowerCase().includes(name.toLowerCase()));
    const among = heard && (game.multi.talking || game.multi.near(12) > 0);
    if (all[0]) return among && game.multi.nearest() < all[0].far && !called(all[0].name) ? null : all[0];
    return game.companion && settings.allay !== "off" && (!among || called(game.companion.named)) ? { id: "allay", name: game.companion.named, mob: null } : null;
  }

  // Commands inside an answer can be clicked.
  function parts(text) {
    const command = /(\/(?:tp|project) [a-z]+|\/[a-z]+)/;
    return text.split(command).filter(Boolean).map((part) => {
      const [name, value] = part.slice(1).split(" ");
      if (!command.test(part) || !part.startsWith("/") || !game.commands.find(name)) return part;
      const whole = value ? part : `/${name}`;
      return gui.box.piece(whole, { className: "aqua", title: whole, run: () => { gui.box.close(); game.commands.run(whole); } });
    });
  }

  game.talk = {
    visit: null,
    /** failed(): called if nobody can answer after all. */
    ask(text, failed, { heard = false } = {}) {
      const who = nearest(text, heard);
      if (!who) return false;
      if (!said.has(who.id)) said.set(who.id, []);
      const talk = said.get(who.id);
      talk.push({ me: true, text });
      const name = pick(who.name);
      if (!noticed) { noticed = true; gui.chat(span(pick(TEXT.notice), "gray")); }
      waiting?.remove();
      const line = gui.chat(`<${name}> `, span("...", "gray typing"));
      waiting = line;
      who.mob?.listen?.();
      const here = game.where?.() ?? null; // where the visitor stands at the moment of asking, see where.js
      function answered({ text: answer, deeds = [], clean = false }) {
        line.remove();
        // What it has done stays in the talk, so that the next answer knows of it.
        talk.push({ me: false, text: answer + deeds.map((deed) => ` [${deed.join(" ")}]`).join("") });
        gui.chat(`<${name}> `, ...parts(answer));
        who.mob?.answer?.();
        if (clean && !hinted && !adult()) { hinted = true; gui.chat(span(pick(TEXT.clean), "gray")); }
        const place = who.id === "allay" && answer.match(/\/tp ([a-z]+)/); // it does not only talk about a place, it flies there
        if (place) game.companion.follow(place[1]);
        game.deeds?.run(who.mob, deeds);
        game.emit("talked", who.id);
      }
      fetch("/api/talk", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout?.(PATIENCE),
        body: JSON.stringify({ who: who.id, lang: settings.lang, visit: game.talk.visit, now: game.deeds?.now(who.mob), here, messages: talk.slice(-KEPT), adult: adult() || undefined })
      }).then(async (answer) => (answer.ok ? answer.json() : Promise.reject(await answer.json().catch(() => null)))).then(answered).catch((failure) => {
        const answer = plain(who.id, text, here); // the AI is away: by the words alone
        if (answer) { answered(answer); return; }
        line.remove(); talk.pop();
        if (failure?.error === "home") gui.chat(span(pick(TEXT.home), "gray")); else failed();
      }).finally(() => { if (waiting === line) waiting = null; });
      return true;
    }
  };

}
