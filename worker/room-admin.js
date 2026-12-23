// The owner's switch for playing together: /admin/room, a signed page like the others (worker/admin.js). It says how many
// are on the island now and turns the room (worker/room.js) off and on, without a new version of the site. Off: whoever is
// connected goes on alone, and nobody is connected until it is on again.
import { escape, form, page, tables } from "./admin.js";
import { ROOM, SETTINGS, enabled, object } from "./room.js";

const people = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "человек" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "человека" : "человек"}`;
const ask = (ctx, name, path) => object(ctx, name)?.fetch(`https://room/${path}`);

/** What stands beside the link on /admin/home. */
export const roomNote = async (env) => ((await enabled(env)) ? "включён" : "выключен");

async function state(env, signed, ctx, note = "") {
  const on = await enabled(env), fixed = env.ROOM === "off";
  const first = on ? await ask(ctx, ROOM.rooms[0], "state")?.then((answer) => answer.json()).catch(() => null) : null;
  const share = first ? Math.round((first.messages / 20 / 100000) * 1000) / 10 : 0;
  return {
    title: "Мультиплеер",
    body: `${note ? `<p class="note good">${escape(note)}</p>` : ""}<div class="card"><p><b>${on ? "Включён" : "Выключен"}</b></p>`
      + (on ? `<p>${first ? `Сейчас на острове: ${people(first.people)}.` : "Сколько людей на острове, сейчас не узнать."} Посетители видят друг друга, пишут в общий чат и играют вместе.</p>`
        + (first ? `<p class="muted">Сегодня ушло ${share}% бесплатной доли запросов Cloudflare. На ${Math.round(ROOM.daily / 20 / 1000)}% остров сам перестаёт показывать, кто где идёт, до следующих суток.</p>` : "")
        : "<p>Каждый ходит по острову один, как раньше.</p>") + "</div>"
      + (fixed ? '<p class="muted">Выключено переменной ROOM в настройках воркера, эта кнопка её не меняет.</p>'
        : form(signed, `<input type="hidden" name="to" value="${on ? "off" : "on"}">`, on ? "Выключить" : "Включить", { danger: on }))
  };
}

export const pages = {
  room: {
    show: (env, signed, ctx) => state(env, signed, ctx),
    async act(env, signed, data, ctx) {
      const to = data.get("to");
      if (to !== "on" && to !== "off") return page({ title: "Такого действия нет", body: "", status: 400 });
      await tables(env, SETTINGS);
      await env.DB.prepare("INSERT INTO settings (name, value, at) VALUES ('multiplayer', ?1, ?2) ON CONFLICT (name) DO UPDATE SET value = ?1, at = ?2").bind(to, Date.now()).run();
      if (to === "off") await Promise.all(ROOM.rooms.map((name) => ask(ctx, name, "close")?.catch((error) => console.warn("room:", error.message))));
      return state(env, signed, ctx, to === "off" ? "Мультиплеер выключен." : "Мультиплеер включён.");
    }
  }
};
