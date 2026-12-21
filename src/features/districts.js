// The name of a part of the island, small and for a moment, when one walks into it: "Project Street", "The Mine", "Contact
// Tower" (DISTRICTS in src/places.js). A newcomer learns the names the signposts and the map use by walking. Each part is
// named once a visit: again only after a few minutes elsewhere. Not while a menu is open, in the cart (its stations have signs
// of their own), in a mini-game, or where one has just arrived by teleport (travel.js names the place then).
import { pick } from "../lang.js";
import { DISTRICTS } from "../places.js";

const STAY = 20; // ticks inside before the name shows: a walk along a border does not flash names
const AGAIN = 4 * 60 * 1000; // how long a part keeps quiet once named

export function districts(game) {
  const { player, gui } = game;
  const node = document.createElement("div"), name = document.createElement("p"), what = document.createElement("p");
  node.className = "place-title";
  node.setAttribute("role", "status");
  node.append(name, what);
  document.querySelector("#hud")?.append(node);

  const at = (x, y, z) => DISTRICTS.find(({ from, to }) => x >= from[0] - 0.5 && x <= to[0] + 0.5 && y >= from[1] && y <= to[1] + 1 && z >= from[2] - 0.5 && z <= to[2] + 0.5) ?? null;
  const named = new Map(); // id -> when its name was shown
  let here = null, ticks = 0, hide = 0;

  function show(part) {
    named.set(part.id, performance.now());
    name.textContent = pick(part.name);
    what.textContent = part.what ? pick(part.what) : "";
    node.classList.remove("visible");
    void node.offsetWidth; // from nothing, also when the last one is still going
    node.classList.add("visible");
    clearTimeout(hide);
    hide = setTimeout(() => node.classList.remove("visible"), 2600);
  }

  // A teleport names the place itself; the part it lies in counts as named.
  game.on("travelled", (warp) => { const part = at(...warp.feet); if (part) { named.set(part.id, performance.now()); here = part; ticks = STAY; } });

  game.onTick(() => {
    const { x, y, z } = player.pos, part = at(x, y + 0.1, z);
    if (part !== here) { here = part; ticks = 0; return; }
    if (!part || part.title === false || (ticks += 1) !== STAY) return;
    if (gui.screen || game.ride?.on || game.games?.running) return;
    if (performance.now() - (named.get(part.id) ?? -Infinity) < AGAIN) return;
    show(part);
  });
  game.districts = { at };
}
