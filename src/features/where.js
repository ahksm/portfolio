// Where the visitor is, what is around and what they look at, in a few words for whoever is asked in the chat: the AI
// behind /api/talk gets it with the question (src/features/talk.js), so that "where am I?" and "what is that?" have a real answer.
// game.where() -> { at, near: [...], sees } in the language of the site; at: a place as a phrase ("inside the Sorevis house..."),
// near: things and creatures with metres and side, sees: what is under the crosshair or "". Only what has a name of its own:
// the game's ids of blocks ("jungle fence") came back in Russian answers as they were.
import { pick } from "../lang.js";
import { BELL, BUILDS, CAMPFIRES, CATS, CINEMA, COUNTDOWN, DROPPER, FISHING, FORGE, GENESIS, GUIDES, HOUSES, JUKEBOX, LUCKY, MEMORIES, MINE, PORTAL, REGIONS, STAGE, STANDS, TABLES, TOWER, TREE, WARPS, stationOf } from "../places.js";

const T = (en, ru) => ({ en, ru });
const RECORDED = T("in the music room by the hot spring, where akasymov's own recordings play; the wall lists his Yandex Music playlist, which plays on Yandex Music", "в музыкальной комнате у горячего источника, где играют записи самого akasymov; на стене список его плейлиста, а слушать плейлист можно в Яндекс Музыке");
const FAR = 16, NEAR = 9, ALIVE = 8, BLOCKS = 6, MOST = 6, LONG = 320; // blocks: what can be seen from afar, small things, creatures, the room; things in the list; characters of the whole
const SIDES = { ahead: T("ahead", "впереди"), right: T("on the right", "справа"), left: T("on the left", "слева"), behind: T("behind", "сзади"), up: T("above", "выше"), down: T("below", "ниже") };
const KINDS = {
  fox: T("fox", "лиса"), wolf: T("wolf", "волк"), rabbit: T("rabbit", "кролик"), parrot: T("parrot", "попугай"), polar_bear: T("polar bear", "белый медведь"),
  snow_golem: T("snow golem", "снеговик"), axolotl: T("axolotl", "аксолотль"), bat: T("bat", "летучая мышь"), creeper: T("creeper", "крипер"), cat: T("cat", "кошка")
};
// Blocks worth naming, by their names in the world; the first rule that fits.
const THINGS = [
  [/^barber_chair$/, T("barber chairs", "кресла парикмахера")], [/^mirror_/, T("mirrors", "зеркала")], [/^barber_pole$/, T("a barber's pole", "столб парикмахерской")],
  [/^wa_vending_popcorn/, T("a popcorn machine", "аппарат для попкорна")], [/^wa_vending_/, T("coffee vending machines", "кофейные автоматы")], [/^wa_(cask|sack)/, T("sacks and casks", "мешки и бочки")], [/^wa_cart$/, T("a handcart on rails", "тележка на рельсах")],
  [/^wa_(barbell|dumbbells|kettlebells)$/, T("weights", "штанга и гири")], [/^wa_bokken$/, T("a wooden sword", "деревянный меч")], [/taiko/, T("a taiko drum", "барабан тайко")],
  [/^kotatsu/, T("a kotatsu, a low table with a heater", "котацу, низкий стол с обогревом")], [/^daruma/, T("a daruma doll", "кукла дарума")],
  [/^manga_/, T("shelves of manga", "полки с мангой")], [/^easel$/, T("an easel with a picture", "мольберт с картиной")], [/^vat_/, T("vats of dye", "чаны с краской")],
  [/^screen_(code|site)$/, T("screens with code", "экраны с кодом")], [/^wa_camera$/, T("a camera", "фотоаппарат")], [/telescope$/, T("a telescope", "телескоп")],
  [/^stage_edge$/, T("a stage", "сцена")], [/^lectern$/, T("a lectern with a book", "кафедра с книгой")], [/^enchanting_table$/, T("an enchanting table", "стол зачарований")],
  [/^anvil$/, T("an anvil", "наковальня")], [/^blast_furnace$/, T("forge furnaces", "кузнечные печи")], [/^jukebox$/, T("a jukebox", "проигрыватель")],
  [/^wa_turntable$/, T("a record player", "проигрыватель пластинок")], [/^wa_speaker$/, T("speakers", "колонки")], [/^wa_(shelf_records|records_crate)/, T("records on shelves and in crates", "пластинки на полках и в ящиках")],
  [/^note_block$/, T("note blocks", "нотные блоки")], [/^bell$/, T("a bell", "колокол")], [/^lucky_block$/, T("a lucky block", "лаки-блок")], [/campfire$/, T("a campfire", "костёр")],
  [/^ny_kamakura$/, T("a snow hut", "снежная хижина")], [/^ny_(usu|kine)$/, T("a mortar for rice cakes", "ступа для рисовых лепёшек")], [/kadomatsu$/, T("kadomatsu, pine and bamboo for the New Year", "кадомацу, сосна с бамбуком к Новому году")],
  [/^torii_/, T("a torii gate", "ворота тории")], [/^fox_statue$/, T("a fox statue", "статуя лисы")], [/^wa_kamidana$/, T("a small home shrine", "домашний алтарь")],
  [/^(wa_toro|toro_)/, T("stone lanterns", "каменные фонари")], [/^(bed_|futon_|red_bed)/, T("a bed", "кровать")], [/^(ball|bulb)_/, T("New Year lights and baubles", "гирлянды и ёлочные шары")], [/^gift_/, T("wrapped presents", "подарки в обёртке")],
  [/^(powered_)?rail$/, T("rails of the minecart", "рельсы вагонетки")], [/^mine_crate_tnt$/, T("crates of TNT", "ящики с TNT")], [/^mine_(tub_gems|tub_gold|crate_gold)$/, T("tubs of ore", "тележки с рудой")],
  [/^ny_postbox$/, T("a postbox", "почтовый ящик")], [/^globe$/, T("a globe", "глобус")], [/^wa_clock_/, T("a clock", "часы")], [/^cake$/, T("a cake", "торт")],
  [/^cushion_cinema/, T("the seats of the cinema", "кресла кинозала")], [/^wa_projector$/, T("a film projector", "кинопроектор")], [/^(wa_reel|cup_film_cans)$/, T("reels and tins of film", "бобины и коробки с плёнкой")],
  [/^board_poster$/, T("posters from the watchlist", "афиши из вотчлиста")], [/^wa_tsukubai$/, T("a stone basin with a ladle", "каменная чаша с ковшом")],
  [/^crafting_table$/, T("a crafting table", "верстак")], [/^furnace$/, T("a furnace", "печь")], [/^nether_portal$/, T("a portal", "портал")]
]; // no chests: some of them hide presents

export function where(game) {
  const { player, world, interact } = game;
  const said = (value) => (typeof value === "string" ? value : pick(value));
  const title = (slug) => said(game.portfolio.projects.find((p) => p.slug === slug)?.title ?? slug);
  const warp = (id) => WARPS.find((w) => w.id === id);

  // Things that stand in one place; far: seen from afar. house: the sign of that house, not named while one is inside it.
  const POINTS = [
    ...HOUSES.filter(({ project }) => project !== "yours").map(({ project, sign }) => ({ at: sign.at, far: true, house: project, name: () => T(`the ${title(project)} house`, `дом ${title(project)}`) })),
    { at: HOUSES.find((h) => h.project === "yours")?.sign.at, far: true, house: "yours", name: () => T("the free house for somebody's project", "свободный дом под чей-то проект") },
    ...STANDS.map(({ project, at }) => ({ at, far: true, name: () => T(`the glass case with ${title(project)} in miniature`, `витрина с ${title(project)} в миниатюре`) })),
    { at: TREE.at, far: true, name: () => T("the New Year tree", "новогодняя ёлка") },
    { at: COUNTDOWN.at, far: true, name: () => T("the countdown to New Year and akasymov's birthday", "часы до Нового года и дня рождения akasymov") },
    { at: BELL.at, far: true, name: () => T("a bell in a little belfry", "колокол на маленькой звоннице") },
    { at: BUILDS.lectern, far: true, name: () => T("the lectern of the AI builder: write there what to build on the plot", "кафедра ИИ-строителя: там пишут, что построить на площадке") },
    { at: [12.5, 49, -15], far: true, name: () => T("a patch of ice in a bank of snow", "лёд в кольце из снега") }, // 84-square.mjs
    { at: CINEMA.sign.at, far: true, name: () => T("the cinema of the watchlist", "кинозал вотчлиста") },
    { at: MEMORIES.booth.door, name: () => T("a wooden outhouse, occupied", "деревянный туалет, занято") },
    { at: JUKEBOX.at, name: () => T("a jukebox and a row of note blocks", "проигрыватель и ряд нотных блоков") },
    { at: STAGE.drum, name: () => T("the drum that changes the scene on the stage", "барабан, который меняет сцену") },
    { at: FISHING.tub, name: () => T("the tub with the fishing rod of smari", "кадка с удочкой smari") },
    ...CAMPFIRES.map((at) => ({ at, name: () => T("a campfire", "костёр") })),
    ...LUCKY.map((at) => ({ at, name: () => T("a lucky block", "лаки-блок") })),
    ...FORGE.ores.map((at) => ({ at, name: () => T("an ore of a skill", "руда навыка") })),
    ...GUIDES.map(({ at }) => ({ at, name: () => T("a signpost", "указатель") })),
    ...Object.entries(TABLES).map(([id, { at }]) => ({ at, name: () => T(`the board of best results of ${warp(id)?.name.en ?? id}`, `доска рекордов: ${warp(id)?.name.ru ?? id}`) })),
    { at: MINE.board.feet, name: () => T("the minecart past his jobs", "вагонетка мимо мест его работы") },
    { at: PORTAL.from, far: true, name: () => T("the portal to 2011 (old textures)", "портал в 2011-й (старые текстуры)") },
    { at: DROPPER.gate.film[0], far: true, name: () => T("the portal to the dropper", "портал в дроппер") },
    { at: CATS.bowl, name: () => T("a bowl of fish for the cats", "миска с рыбой для кошек") },
    { at: MINE.hole[0], name: () => T("a hole in the plaza", "дыра в площади") },
    { at: GENESIS.telescope, name: () => T("the telescope of Genesis", "телескоп Genesis") },
    { at: TOWER.elytra, name: () => T("elytra", "элитры") },
    { at: TOWER.button, name: () => T("the button of the fireworks", "кнопка салюта") },
    ...(TOWER.wall?.boards ?? []).map(({ id, x }) => ({ at: [x + 0.5, TOWER.wall.y + 0.5, TOWER.wall.z], name: () => T(`the board of ${{ email: "his email", resume: "the résumé" }[id] ?? (id === "github" ? "GitHub" : "Telegram")}`, `доска ${{ email: "почты", resume: "резюме" }[id] ?? (id === "github" ? "GitHub" : "Telegram")}`) })),
    ...["parkour", "tntrun", "range", "dropper"].map((id) => ({ at: warp(id)?.feet, far: true, name: () => T(`the start of ${warp(id)?.name.en}`, `старт: ${warp(id)?.name.ru}`) }))
  ].filter(({ at }) => at);
  const placed = new Set(POINTS.map(({ at }) => at.map(Math.round).join())); // the room scan does not name these again

  const eyes = () => [player.pos.x, player.pos.y + 1.62, player.pos.z];
  // Whether it can be seen from the eyes: along one of two lines (to it and a little above it) no more solid blocks than
  // thick, not counting its own last block and a half (glass, a sign on a wall). A post or a table hides nothing, a wall does.
  function seen([x, y, z], thick = 0) {
    const [a, b, c] = eyes();
    return [y, y + 0.6].some((top) => {
      const dx = x - a, dy = top - b, dz = z - c, far = Math.hypot(dx, dy, dz), steps = Math.ceil(far / 0.3), hit = new Set();
      for (let i = 1; i < steps && (far * (steps - i)) / steps > 1.5; i += 1) {
        const cell = [Math.round(a + (dx * i) / steps), Math.round(b + (dy * i) / steps), Math.round(c + (dz * i) / steps)];
        if (world.solidAt(...cell)) { hit.add(cell.join()); if (hit.size > thick) return false; }
      }
      return true;
    });
  }
  function side([x, y, z]) {
    const dx = x - player.pos.x, dz = z - player.pos.z, dy = y - player.pos.y, a = player.yaw;
    if (Math.abs(dy) > 3.5 && Math.abs(dy) > Math.hypot(dx, dz)) return SIDES[dy > 0 ? "up" : "down"];
    const turn = Math.atan2(Math.cos(a) * dx - Math.sin(a) * dz, -Math.sin(a) * dx - Math.cos(a) * dz) / Math.PI * 180;
    return SIDES[Math.abs(turn) < 50 ? "ahead" : Math.abs(turn) > 130 ? "behind" : turn > 0 ? "right" : "left"];
  }
  const away = ([x, y, z]) => Math.hypot(x - player.pos.x, y - player.pos.y - 0.5, z - player.pos.z);
  const roofed = () => { const [x, y, z] = [Math.round(player.pos.x), Math.floor(player.pos.y) + 2, Math.round(player.pos.z)]; for (let h = 0; h < 8; h += 1) if (world.solidAt(x, y + h, z)) return true; return false; };

  const stations = MINE.stations.map((station) => {
    const [[x0, y0, z0], [x1, , z1]] = station.set;
    return { from: [x0 - 1, y0, z0 - 1], to: [x1 + 1, y0 + 7, z1 + 1], station };
  });
  const holds = ({ from, to }, [x, y, z]) => x >= from[0] && x <= to[0] && y >= from[1] && y <= to[1] && z >= from[2] && z <= to[2];
  /** The place as a phrase, and the region (or null) for what is not named again. */
  function place() {
    const feet = [Math.round(player.pos.x), Math.floor(player.pos.y), Math.round(player.pos.z)];
    const room = stations.find((one) => holds(one, feet));
    const riding = game.ride?.on ? T("in the minecart that rides past his jobs, ", "в вагонетке, которая едет мимо мест его работы, ") : T("", "");
    if (room) {
      const { company, role } = stationOf(game.portfolio, room.station);
      return { text: said(riding) + said(T(`at the station "${said(company)}" in the mine${role ? ` (${role.en ?? role})` : ""}`, `у станции «${said(company)}» в шахте${role ? ` (${role.ru ?? role})` : ""}`)), region: null };
    }
    if (feet[1] < 0) return { text: said(T("under the island, falling into the void", "под островом, в пустоте")), region: null };
    if (feet[1] > 95) return { text: said(T("high in the air over the island", "высоко в воздухе над островом")), region: null };
    const region = REGIONS.find((one) => holds(one, feet));
    if (region?.house && !roofed()) return { text: said(region.id === "yours" ? T("on the roof of the free house", "на крыше свободного дома") : T(`on the roof of the ${title(region.id)} house`, `на крыше дома ${title(region.id)}`)), region };
    // The music room plays the owner's own recordings, when he has put some up; without them it only shows the playlist.
    if (region?.id === "records" && game.recordings?.()) return { text: said(riding) + said(RECORDED), region };
    if (region) return { text: said(riding) + said(region.name), region };
    const close = WARPS.filter((w) => !w.secret).map((w) => ({ w, far: away(w.feet) })).sort((a, b) => a.far - b.far)[0];
    return { text: said(riding) + said(close && close.far < 30 ? T(`outside on the island, ${Math.round(close.far)} m from ${close.w.name.en}`, `на острове, в ${Math.round(close.far)} м от места «${close.w.name.ru}»`) : T("outside on the island", "на острове")), region: null };
  }

  // Creatures near enough: [{ at, name, object }].
  function creatures() {
    const list = [];
    const add = (body, name, far = false) => { if (body?.pos) list.push({ at: [body.pos.x, body.pos.y + 1, body.pos.z], name, object: body.object, far }); };
    for (const mob of game.villagers ?? []) add(mob.body, mob.who);
    if (game.owner) add(game.owner, T("akasymov himself", "сам akasymov"), true);
    for (const cat of game.cats ?? []) add(cat.body, T(`the cat ${cat.who.name.en}`, `кошка ${cat.who.name.ru}`));
    for (const animal of game.animals ?? []) { const kind = KINDS[animal.family]; add(animal.body, kind ? T(`the ${kind.en} ${animal.called?.en ?? ""}`.trim(), `${kind.ru} ${animal.called?.ru ?? ""}`.trim()) : animal.called); }
    return list;
  }

  // The blocks worth naming in the room around: the nearest one of every name that can be seen.
  function blocks() {
    const found = new Map(), [fx, fy, fz] = [Math.round(player.pos.x), Math.floor(player.pos.y), Math.round(player.pos.z)];
    for (let dx = -BLOCKS; dx <= BLOCKS; dx += 1) for (let dz = -BLOCKS; dz <= BLOCKS; dz += 1) for (let dy = -2; dy <= 3; dy += 1) {
      const name = world.nameAt(fx + dx, fy + dy, fz + dz);
      if (!name || placed.has(`${fx + dx},${fy + dy},${fz + dz}`)) continue;
      const rule = THINGS.find(([test]) => test.test(name));
      if (!rule) continue;
      const at = [fx + dx, fy + dy, fz + dz], far = away(at), before = found.get(rule[1]);
      if ((!before || far < before.far) && seen(at, 1)) found.set(rule[1], { at, far, name: rule[1] });
    }
    return [...found.values()];
  }

  // What the crosshair is on: a creature, a thing that can be used, or a block worth naming.
  function looked(alive) {
    const hit = interact.hit();
    if (hit.target) {
      const one = alive.find(({ object }) => object && object === hit.target.object);
      if (one) return said(one.name);
      if (hit.target.object && hit.target.object === game.companion?.object) return said(game.companion.named);
      return hit.target.label?.() ?? "";
    }
    const rule = hit.block && hit.block.distance < 16 && THINGS.find(([test]) => test.test(hit.block.name));
    return rule ? said(rule[1]) : "";
  }

  game.where = () => {
    if (!world || !player) return null;
    const { text: at, region } = place();
    const alive = creatures();
    const all = [...POINTS.filter(({ house }) => !house || house !== region?.id).map(({ at: p, name, far }) => ({ at: p, name: name(), limit: far ? FAR : NEAR })),
      ...alive.map((one) => ({ ...one, limit: one.far ? FAR : ALIVE })), ...blocks().map((one) => ({ ...one, limit: BLOCKS + 1 }))];
    const near = [], names = new Set();
    for (const one of all.map((one) => ({ ...one, far: away(one.at) })).filter(({ far, limit }) => far <= limit).sort((a, b) => a.far - b.far)) {
      const name = said(one.name);
      const big = one.limit === FAR && !region?.house; // outside, a house or the clock is near whatever stands between
      if (near.length >= MOST || !name || names.has(name) || (!big && !seen(one.at, 1))) continue;
      names.add(name);
      near.push(`${name} (${Math.max(1, Math.round(one.far))} ${pick(T("m", "м"))}, ${pick(side(one.at))})`);
    }
    const sees = looked(alive).slice(0, 80);
    while (near.length && at.length + sees.length + near.join("; ").length > LONG) near.pop();
    return { at: at.slice(0, 160), near, sees };
  };
}
