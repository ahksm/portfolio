// The clock of the world: /time and /gamerule doDaylightCycle. The options know only day and
// night; any other time, and a day that really passes, come from here.
import { onChange, setSetting, settings } from "../settings.js";

const DAY = 24000; // ticks
const REAL = 600; // seconds a day takes while it passes: half of the game's
export const MOMENTS = { day: 1000, noon: 6000, night: 13000, midnight: 18000 };

export function daytime(game) {
  const { sky } = game;
  let ticks = MOMENTS[settings.time] ?? MOMENTS.day, cycle = false, setting = false;

  function set(to) {
    ticks = ((to % DAY) + DAY) % DAY;
    // The two moments of the options have a look of their own.
    const named = Object.keys(MOMENTS).find((name) => MOMENTS[name] === ticks);
    if ((named === "day" || named === "night") && !cycle) {
      setting = true;
      if (settings.time === named) sky.setNight(named === "night"); else setSetting("time", named);
      setting = false;
    } else sky.setClock(ticks);
  }
  onChange("time", (time) => { if (!setting) { ticks = MOMENTS[time]; if (cycle) sky.setClock(ticks); } });

  game.onFrame((delta) => {
    if (!cycle || game.gui.atTitle) return;
    ticks = (ticks + (delta * DAY) / REAL) % DAY;
    sky.setClock(ticks);
  });
  game.time = {
    get ticks() { return Math.floor(ticks); }, set, add: (more) => set(ticks + more),
    get cycle() { return cycle; }, set cycle(on) { cycle = on; if (on) sky.setClock(ticks); }
  };
}
