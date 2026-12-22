// How a block of the plot stands, by the rules of the game: which way it turns when it is put down, what it needs to hold
// on to, what it grows on, and how it joins what is beside it. src/features/creative.js puts and breaks with it.
//   placing({ world, choose, knows }) -> { forms, stands, joined, near, more, vacant, switched, joins }
//   forms(name, hit, eye): what a hand could put there, [[name, wish], ...], the best first; hit { normal, point, at }, eye { yaw, pitch, sneaking }
//   stands(name, at, props): null when it can stay there, or why not: "water", "hold", "room", or the name of a block it grows on
//   joined(name, at, props): its state among its neighbours now;  joins(name): whether that depends on them
//   near(at, name): the places whose blocks may look or stand differently after a change there
//   more(name, props): the state with one more candle, pickle, petal, egg or layer of snow in it, or null
//   vacant(name, at): whether the same vine or lichen is there already and can take hold of one more side
//   switched(name, props): the state after the right button: a door opens, a statue sits down
// at: [x, y, z]; wish and props: { facing: "north", ... } as in the game's blockstates.
import { HEADS, PAINTINGS, STEMS, WALLED } from "./creative.js";

const DIRS = [["north", 0, -1], ["east", 1, 0], ["south", 0, 1], ["west", -1, 0]];
export const BACK = { north: "south", south: "north", east: "west", west: "east", up: "down", down: "up" };
export const STEP = { north: [0, 0, -1], east: [1, 0, 0], south: [0, 0, 1], west: [-1, 0, 0], up: [0, 1, 0], down: [0, -1, 0] };
export const LEFT = { north: "west", west: "south", south: "east", east: "north" }; // a quarter turn against the clock
export const RIGHT = { north: "east", east: "south", south: "west", west: "north" };
const ROUND = ["south", "west", "north", "east"]; // the sixteen turns of a sign begin in the south and go with the clock
const plus = (at, side, steps = 1) => at.map((v, i) => v + STEP[side][i] * steps);
const only = (...names) => new RegExp(`^(${names.join("|")})$`);

const FLUID = /^(water|lava)$/;
const LOOKING = /_stairs$|_door$|_trapdoor$|fence_gate$|campfire$|^(calibrated_sculk_sensor|decorated_pot|bell)$/; // these face where one looks; the rest face whoever puts them
const POINTING = /end_rod$|_bud$|amethyst_cluster$|lightning_rod$/; // these point away from the face they are put on
const ANY_WAY = /^(barrel|(sticky_)?piston|dispenser|dropper|((chain|repeating)_)?command_block|observer)$/; // these can look up and down too
const FACED = /_button$|^lever$|^grindstone$/; // on a floor, a wall or a ceiling; on a wall turned away from it
const BURNS = /^(soul_)?fire$/; // on a floor; fire also on the side it is put on
const HUNG = /^(vine|glow_lichen|sculk_vein|resin_clump)$/; // on the side they are put on
const ASIDE = /^(ladder|tripwire_hook|shelf_mushroom|\w+_painting)$/; // only on the side of a block
const FRAMES = new Map(Object.entries(PAINTINGS).flatMap(([size, names]) => names.split(" ").map((name) => [`${name}_painting`, size.split("x").map(Number)])));
const SIXTEEN = /^(?!.*(_wall_|hanging)).*_(sign|banner|head|skull)$/;
const STEM = Object.fromEntries(Object.entries(STEMS).map(([end, stem]) => [stem, end]));
const kin = (name) => STEM[name] ?? name;

// What grows on what (the tags supports_* of the game), and a block to name when it does not.
const EARTH = "((coarse|rooted)_)?dirt|mud|muddy_mangrove_roots|(pale_)?moss_block|grass_block|podzol|mycelium|savanna_\\w+", SANDS = "((red|suspicious)_)?sand", NYLIUM = "(crimson|warped)_nylium";
const GROUND = [
  [only("(short|tall)_dry_grass", "dead_bush"), only(EARTH, "farmland", SANDS, "(\\w+_)?terracotta"), "sand"],
  [only("(crimson|warped)_(roots|fungus)", "nether_sprouts"), only(EARTH, "farmland", NYLIUM, "soul_soil"), "crimson_nylium"],
  [only("wither_rose"), only(EARTH, "farmland", "netherrack", "soul_sand", "soul_soil"), "grass_block"],
  [only("(flowering_)?azalea", "mangrove_propagule"), only(EARTH, "farmland", "clay"), "grass_block"],
  [only("wheat", "carrots", "potatoes", "beetroots", "torchflower_crop", "(melon|pumpkin)_stem"), only("farmland"), "farmland"],
  [only("nether_wart"), only("soul_sand"), "soul_sand"],
  [only("bamboo(_sapling)?"), only(EARTH, SANDS, "(suspicious_)?gravel", "bamboo(_sapling)?"), "grass_block"],
  [only("sugar_cane"), only(EARTH, SANDS, "sugar_cane"), "sand"], [only("cactus"), only(SANDS, "cactus"), "sand"],
  [only("small_dripleaf"), only("clay", "moss_block"), "clay"], [only("big_dripleaf(_stem)?"), only(EARTH, "farmland", "clay", "big_dripleaf(_stem)?"), "clay"],
  [only("cactus_flower"), only("cactus", "farmland"), "cactus"],
  [only("(tall_|short_)?grass|(large_)?fern|(firefly_)?bush|red_shrub|sweet_berry_bush|pink_petals|wildflowers|pitcher_plant", "\\w+_sapling",
    "(golden_)?dandelion|torchflower|poppy|blue_orchid|allium|azure_bluet|\\w+_tulip|oxeye_daisy|cornflower|lily_of_the_valley|(open|closed)_eyeblossom|sunflower|lilac|rose_bush|peony"), only(EARTH, "farmland"), "grass_block"]
];
const COUNTED = { candles: 4, pickles: 4, layers: 8, flower_amount: 4, segment_amount: 4, eggs: 4 }; // what is put on itself, up to so many
const countOf = (name) => (/(^|_)candle$/.test(name) ? "candles" : { sea_pickle: "pickles", snow: "layers", pink_petals: "flower_amount", wildflowers: "flower_amount", leaf_litter: "segment_amount", turtle_egg: "eggs" }[name] ?? null);
const FRAME = /^(glow_)?item_frame$/; // lies flat on any of the six sides of a block
const FRONT_AND_TOP = /^(crafter|jigsaw)$/; // these turn over as well: "up_north" looks up, and its top is in the north
// To these a fence, a pane or a wall does not join, whole as they are.
const ALOOF = /_leaves$|^(carved_)?pumpkin$|^jack_o_lantern$|^melon$|shulker_box$|^barrier$/;
const CHORUS = /^chorus_(plant|flower)$/;
const POSES = [undefined, "sitting", "running", "star"];

export function placing({ world, choose, knows }) {
  const nameAt = (at) => world.nameAt(...at), propsAt = (at) => world.propsAt(...at);
  /** Whether the block there offers its side to hold on to: the whole of it, or (small) its middle. */
  function holds(at, side, small = false) {
    const name = nameAt(at);
    if (!name || FLUID.test(name) || /_leaves$/.test(name)) return false;
    if (world.opaqueAt(...at)) return true;
    const axis = STEP[side].findIndex(Boolean), up = STEP[side][axis] > 0, wide = small ? 0.06 : 0.499, [u, v] = [0, 1, 2].filter((i) => i !== axis);
    const there = world.boxesOf(world.stateAt(...at)).filter((box) => (up ? box[axis + 3] > 0.499 : box[axis] < -0.499));
    if (there.some((box) => box[u] <= -wide && box[u + 3] >= wide && box[v] <= -wide && box[v + 3] >= wide)) return true;
    if (small || there.length < 2) return false;
    // The back of stairs is two boxes: every pixel of the side belongs to one of them.
    const pixels = Array.from({ length: 16 }, (_, i) => (i + 0.5) / 16 - 0.5);
    return pixels.every((a) => pixels.every((b) => there.some((box) => box[u] <= a && box[u + 3] >= a && box[v] <= b && box[v + 3] >= b)));
  }
  /** Whether a vine, a lichen, a vein or a clump gets hold of that side of its place; a vine also hangs on the vine above it. */
  const clings = (name, at, side) => !(name === "vine" && side === "down") && (holds(plus(at, side), BACK[side]) || /_leaves$/.test(nameAt(plus(at, side)) ?? "")
    || (name === "vine" && !STEP[side][1] && nameAt(plus(at, "up")) === "vine" && propsAt(plus(at, "up"))[side] === "true"));
  const vacant = (name, at) => HUNG.test(name) && nameAt(at) === name && Object.keys(STEP).some((side) => propsAt(at)[side] !== "true" && clings(name, at, side));
  const solid = (at) => { const name = nameAt(at); return Boolean(name) && !FLUID.test(name) && world.boxesOf(world.stateAt(...at)).length > 0; };

  function stands(name, at, props = {}) {
    const below = plus(at, "down"), above = plus(at, "up"), needs = (yes) => (yes ? null : "hold"), under = nameAt(below) ?? "";
    const behind = props.facing && plus(at, BACK[props.facing]); // of what hangs on a wall, turned away from it
    if (props.half === "upper") return null; // goes with its lower half
    if (name === "mangrove_propagule" && props.hanging === "true") return needs(/_leaves$/.test(nameAt(above) ?? ""));
    for (const [plant, ground, one] of GROUND) if (plant.test(name)) return ground.test(under) ? null : one;
    if (name === "lily_pad" || name === "frogspawn") return under === "water" || (name === "lily_pad" && under === "ice") ? null : "water";
    if (/^(kelp|kelp_plant|(tall_)?seagrass)$/.test(name)) return /^(water|kelp|kelp_plant|(tall_)?seagrass)$/.test(nameAt(at) ?? "") ? needs(kin(under) === kin(name) || holds(below, "up")) : "water";
    if (name === "cocoa") return /^(stripped_)?jungle_(log|wood)$/.test(nameAt(plus(at, props.facing ?? "north")) ?? "") ? null : "jungle_log";
    if (/^(weeping_vines|cave_vines|pale_hanging_moss)(_plant)?$/.test(name)) return needs(kin(nameAt(above)) === kin(name) || holds(above, "down") || (name === "pale_hanging_moss" && /_leaves$/.test(nameAt(above) ?? "")));
    if (/^twisting_vines(_plant)?$/.test(name)) return needs(kin(under) === kin(name) || holds(below, "up"));
    if (/^(hanging_roots|spore_blossom)$/.test(name)) return needs(holds(above, "down"));
    if (/^(pointed_dripstone|sulfur_spike)$/.test(name)) { const root = props.vertical_direction === "down" ? above : below; return needs((nameAt(root) === name && propsAt(root).vertical_direction === props.vertical_direction) || holds(root, props.vertical_direction ?? "up")); }
    if (BURNS.test(name)) { const side = Object.keys(STEP).find((one) => props[one] === "true"); return needs(side ? holds(plus(at, side), BACK[side]) : holds(below, "up")); }
    if (HUNG.test(name)) return needs(Object.keys(STEP).some((side) => props[side] === "true" && clings(name, at, side)));
    if (FRAME.test(name)) return needs(!behind || solid(behind)); // one of an old build has no side of its own
    if (CHORUS.test(name)) { // on the end stone or on itself; a branch beside a stem that stands
      const beside = DIRS.map(([side]) => plus(at, side)), roots = /^(end_stone|chorus_plant)$/;
      if (roots.test(under)) return null;
      const branches = beside.filter((cell) => nameAt(cell) === "chorus_plant" && (name === "chorus_flower" || roots.test(nameAt(plus(cell, "down")) ?? "")));
      return (name === "chorus_flower" ? !under && branches.length === 1 : branches.length && !(under && nameAt(above))) ? null : "end_stone";
    }
    if (/_wall_(sign|banner)$/.test(name)) return needs(solid(behind));
    if (FRAMES.has(name)) { // the whole of it on a wall, and nothing in its way: its middle is where it was put, or to the right of that and above
      const [w, h] = FRAMES.get(name), cells = Array.from({ length: w * h }, (_, i) => plus(plus(at, LEFT[props.facing], (i % w) - Math.floor((w - 1) / 2)), "up", Math.floor(i / w) - Math.floor((h - 1) / 2)));
      return cells.every((cell) => solid(plus(cell, BACK[props.facing])) && (`${cell}` === `${at}` || (!solid(cell) && !/_painting$|item_frame$/.test(nameAt(cell) ?? "")))) ? null : "room";
    }
    if (/wall_torch$|_wall_fan$/.test(name) || ASIDE.test(name)) return needs(holds(behind, props.facing));
    if (/_button$|^lever$/.test(name)) return needs(props.face === "floor" ? holds(below, "up") : props.face === "ceiling" ? holds(above, "down") : holds(behind, props.facing));
    if (/_bud$|amethyst_cluster$/.test(name)) return needs(props.facing && holds(behind, props.facing));
    if (/_hanging_sign$/.test(name)) return needs(/_wall_/.test(name) || holds(above, "down", true) || /_hanging_sign$/.test(nameAt(above) ?? ""));
    if (/lantern$/.test(name) && props.hanging) return needs(props.hanging === "true" ? holds(above, "down", true) : holds(below, "up", true));
    if (name === "bell") return needs(props.attachment === "ceiling" ? holds(above, "down", true) : props.attachment ? holds(plus(at, props.facing), BACK[props.facing]) : holds(below, "up", true));
    if (/torch$|(^|_)candle$|_pressure_plate$/.test(name)) return needs(holds(below, "up", true));
    if (/^(powered_|detector_|activator_)?rail$|^(redstone_wire|repeater|comparator|leaf_litter|sea_pickle|(brown|red)_mushroom)$|_coral(_fan)?$|_door$/.test(name)) return needs(holds(below, "up"));
    if (name === "snow") return needs((under === "snow" && propsAt(below).layers === "8") || (holds(below, "up") && !/^(packed_)?ice$/.test(under)) || /_leaves$/.test(under));
    if (SIXTEEN.test(name) && !/_(head|skull)$/.test(name) || /(^|_)cake$/.test(name)) return needs(solid(below));
    if (/_carpet$/.test(name)) return needs(under && !FLUID.test(under));
    return null;
  }

  function forms(name, { normal, point, at }, { yaw, pitch, sneaking }) {
    const way = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], sideOf = (v) => Object.keys(STEP).reduce((best, side) => (STEP[side].reduce((s, d, i) => s + d * v[i], 0) > STEP[best].reduce((s, d, i) => s + d * v[i], 0) + 1e-6 ? side : best));
    const look = sideOf([way[0], 0, way[2]]), away = sideOf(normal), wall = !normal[1], high = normal[1] < 0 || (wall && point.y - at[1] > 0);
    const turn = Math.round(-yaw / (Math.PI / 8)) & 15; // to whoever puts it
    const wish = {
      facing: BACK[look], axis: normal[0] ? "x" : normal[2] ? "z" : "y", half: high ? "top" : "bottom", type: high ? "top" : "bottom", open: "false", powered: "false", hinge: "left",
      hanging: String(normal[1] < 0), face: normal[1] > 0 ? "floor" : normal[1] < 0 ? "ceiling" : "wall", shape: /east|west/.test(look) ? "east_west" : "north_south", vertical_direction: normal[1] < 0 ? "down" : "up"
    };
    const one = (more = {}, as = name) => [as, { ...wish, ...more }];
    if (countOf(name)) wish[countOf(name)] = "1";
    if (/_hanging_sign$/.test(name)) { // on the side of a block across it, or under one: on two chains straight, or meeting in one point
      const across = Object.keys(STEP).filter((side) => !STEP[side][1] && !STEP[side][STEP[away].findIndex(Boolean)]).sort((a, b) => STEP[a].reduce((s, d, i) => s + d * way[i], 0) - STEP[b].reduce((s, d, i) => s + d * way[i], 0))[0];
      const above = nameAt(plus(at, "up")) ?? "", straight = !sneaking && holds(plus(at, "up"), "down");
      const under = straight ? one({ facing: ROUND[Math.round(turn / 4) & 3], attached: "false" }) : one({ facing: undefined, attached: "true", rotation: String(turn) });
      return wall ? [one({ facing: across }, WALLED[name]), under] : above ? [under] : [];
    }
    if (SIXTEEN.test(name) || WALLED[name]) {
      const floor = SIXTEEN.test(name) ? one(turn % 4 ? { facing: undefined, rotation: String(turn) } : { facing: ROUND[turn / 4] }) : one();
      const walls = [...new Set([BACK[look], RIGHT[BACK[look]], LEFT[BACK[look]], look])].map((facing) => one({ facing }, WALLED[name]));
      return wall ? [one({ facing: away }, WALLED[name]), floor] : [...(normal[1] > 0 || /_(head|skull)$/.test(name) ? [floor] : []), ...walls];
    }
    if (/_trapdoor$/.test(name)) return [one(wall ? { facing: away } : {})];
    if (POINTING.test(name)) return [one({ facing: away })];
    if (name === "hopper") return [one({ facing: wall ? BACK[away] : "down" })];
    if (ANY_WAY.test(name)) { const gaze = sideOf(way); return [one({ facing: name === "observer" ? gaze : BACK[gaze] })]; }
    if (/shulker_box$/.test(name)) return [one(away === "up" ? {} : { facing: undefined, lid: away })];
    if (/anvil$/.test(name)) return [one({ facing: RIGHT[look] })];
    if (name === "cocoa") return wall ? [one({ facing: BACK[away] })] : [];
    if (ASIDE.test(name)) return (wall ? [away] : [BACK[look], RIGHT[look], LEFT[look], look]).map((facing) => one({ facing }));
    if (name === "fire") return [one(), ...(away === "up" ? [] : [one({ [BACK[away]]: "true" })])];
    if (HUNG.test(name)) { // on the side that was pointed at, else on the one that is looked at most; what is there already keeps its sides
      const has = nameAt(at) === name ? Object.keys(STEP).filter((side) => propsAt(at)[side] === "true") : [], along = (side) => STEP[side].reduce((sum, d, i) => sum + d * way[i], 0);
      return [BACK[away], ...Object.keys(STEP).sort((a, b) => along(b) - along(a))].filter((side) => !has.includes(side) && clings(name, at, side)).map((side) => one(Object.fromEntries([...has, side].map((s) => [s, "true"]))));
    }
    if (FRAME.test(name)) return [one({ facing: away })];
    if (FRONT_AND_TOP.test(name)) { // a crafter looks at whoever puts it, a jigsaw away from the block it is put on
      const front = name === "crafter" ? BACK[sideOf(way)] : away;
      return [one({ orientation: `${front}_${front === "down" ? BACK[look] : front === "up" ? (name === "crafter" ? look : BACK[look]) : "up"}` })];
    }
    if (FACED.test(name)) return [one({ facing: wall ? away : look })];
    if (FAMILY(name) === "chest") return [one({ type: "new", alone: sneaking })];
    if (name === "bell") return [one(wall ? { attachment: "single_wall", facing: BACK[away] } : normal[1] < 0 ? { attachment: "ceiling", facing: look } : { facing: look })];
    if (/lantern$/.test(name)) return [one(), one({ hanging: String(normal[1] >= 0) })];
    if (/^(pointed_dripstone|sulfur_spike)$/.test(name)) { const first = wall ? (pitch > 0 ? "down" : "up") : wish.vertical_direction; return [one({ vertical_direction: first }), one({ vertical_direction: BACK[first] })]; }
    return [one(LOOKING.test(name) ? { facing: look } : {})];
  }

  // ---------- Joining ----------
  const FAMILY = (name) => (/_stairs$/.test(name) ? "stairs" : /(^|_)fence$/.test(name) ? "fence" : /(^|_)pane$|_bars$/.test(name) ? "pane" : /_wall$/.test(name) && !/^(wa|shoji)_/.test(name) ? "wall"
    : /(^|_)rail$/.test(name) && name !== "towel_rail" ? "rail" : name === "redstone_wire" ? "wire" : name === "tripwire" ? "string" : /chest$/.test(name) && name !== "ender_chest" ? "chest"
      : HUNG.test(name) ? "creeper" : name === "chorus_plant" ? "chorus" : /^(pointed_dripstone|sulfur_spike)$/.test(name) ? "spike" : STEMS[name] || STEM[name] ? "stem" : name === "bamboo" ? "bamboo" : name === "pale_hanging_moss" ? "moss" : null);
  const JOIN = {
    stairs(name, at, props) { // they turn round a corner
      const beside = (side) => { const there = plus(at, side); return /_stairs$/.test(nameAt(there) ?? "") && (propsAt(there).half ?? "bottom") === (props.half ?? "bottom") ? propsAt(there).facing : null; };
      const across = (facing) => facing && facing !== props.facing && facing !== BACK[props.facing], front = beside(props.facing), behind = beside(BACK[props.facing]);
      if (across(front) && beside(BACK[front]) !== props.facing) return { shape: front === LEFT[props.facing] ? "outer_left" : "outer_right" };
      if (across(behind) && beside(behind) !== props.facing) return { shape: behind === LEFT[props.facing] ? "inner_left" : "inner_right" };
      return { shape: "straight" };
    },
    // A fence, a pane or a wall joins its own kind and every whole side of a block (glass, the back of stairs) on its four
    // sides; panes and walls join each other, fences of wood and of nether brick do not, and a gate is joined at its ends.
    sides(name, at, family) {
      return Object.fromEntries(DIRS.map(([side]) => {
        const there = plus(at, side), other = nameAt(there), theirs = other && FAMILY(other);
        if (!other) return [side, false];
        const same = family === "fence" ? theirs === "fence" && /nether/.test(other) === /nether/.test(name) : theirs === "pane" || theirs === "wall";
        const gate = family !== "pane" && /fence_gate$/.test(other) && Boolean(STEP[propsAt(there).facing ?? "north"][0]) !== Boolean(STEP[side][0]);
        return [side, same || gate || (!ALOOF.test(other) && holds(there, BACK[side]))];
      }));
    },
    fence: (name, at) => Object.fromEntries(Object.entries(JOIN.sides(name, at, "fence")).map(([side, on]) => [side, String(on)])),
    pane: (name, at) => Object.fromEntries(Object.entries(JOIN.sides(name, at, "pane")).map(([side, on]) => [side, String(on)])),
    wall(name, at) { // under another block it reaches up to it; a straight run of it has no post, unless something stands on it
      const on = JOIN.sides(name, at, "wall"), above = plus(at, "up"), over = nameAt(above), covered = Boolean(over) && holds(above, "down"), wallOver = over && FAMILY(over) === "wall", bits = DIRS.map(([side]) => on[side]).join();
      const straight = /^(true,false,true,false|false,true,false,true)$/.test(bits), post = !straight || (over && !covered && !(wallOver && propsAt(above).up === "false"));
      return { ...Object.fromEntries(DIRS.map(([side]) => [side, on[side] ? (covered || (wallOver && /low|tall/.test(propsAt(above)[side])) ? "tall" : "low") : "false"])), up: String(Boolean(post)) };
    },
    rail(name, at, props) { // straight by the way one looks; then towards the rails beside it, round a corner or up a slope
      const isRail = (cell) => FAMILY(nameAt(cell) ?? "") === "rail", ends = (shape) => (shape ?? "north_south").replace("ascending_", "").split("_"), axis = (side) => (/north|south/.test(side) ? "north_south" : "east_west");
      const next = (from, side) => { const there = plus(from, side); return [there, plus(there, "up"), plus(there, "down")].find(isRail) ?? null; };
      const both = (shape) => (/^ascending/.test(shape ?? "") ? axis(ends(shape)[0]).split("_") : ends(shape));
      const free = (side) => { const other = next(at, side); if (!other) return false; const theirs = both(propsAt(other).shape); return theirs.includes(BACK[side]) || theirs.some((end) => !next(other, end)); };
      const open = DIRS.map(([side]) => side).filter(free), was = both(props.shape);
      let two = open.filter((side) => was.includes(side)).length === 2 ? was : null;
      if (!two && open.length) {
        const pair = open.length > 1 && open.find((side) => open.includes(BACK[side]));
        two = pair ? axis(pair).split("_") : open.length > 1 && name === "rail" ? open.slice(0, 2) : axis(open.find((side) => was.includes(side)) ?? open[0]).split("_");
      }
      two ??= axis(was[0]).split("_");
      if (two[1] !== BACK[two[0]]) return { shape: `${two.find((side) => /north|south/.test(side))}_${two.find((side) => /east|west/.test(side))}` };
      const uphill = two.find((side) => isRail(plus(plus(at, side), "up")));
      return { shape: uphill ? `ascending_${uphill}` : axis(two[0]) };
    },
    wire(name, at) { // dust runs to more dust and to what gives or takes a signal; alone it is a cross
      const TAKES = /^(redstone_(wire|block|torch|wall_torch|lamp)|repeater|comparator|observer|lever|target|(sticky_)?piston|dispenser|dropper|detector_rail)$|_button$|_pressure_plate$|copper_bulb$/, open = !world.opaqueAt(...plus(at, "up"));
      const on = DIRS.map(([side]) => side).filter((side) => { const there = plus(at, side); return TAKES.test(nameAt(there) ?? "") || (open && nameAt(plus(there, "up")) === name) || (!world.opaqueAt(...there) && nameAt(plus(there, "down")) === name); });
      const all = on.length ? on.length === 1 ? [on[0], BACK[on[0]]] : on : DIRS.map(([side]) => side);
      return Object.fromEntries(DIRS.map(([side]) => [side, all.includes(side) ? "side" : "none"]));
    },
    string: (name, at) => Object.fromEntries(DIRS.map(([side]) => { const there = plus(at, side); return [side, String(nameAt(there) === name || (nameAt(there) === "tripwire_hook" && propsAt(there).facing === BACK[side]))]; })),
    chest(name, at, { facing, type, alone }) { // two side by side that face the same way are one long chest
      const twin = (side) => { const there = plus(at, side); return nameAt(there) === name && propsAt(there).facing === facing ? propsAt(there).type ?? "single" : null; };
      const [a, b] = [twin(RIGHT[facing]), twin(LEFT[facing])]; // the left half has its other half on the right hand of its front
      if (a === "right") return { type: "left" };
      if (b === "left") return { type: "right" };
      return { type: alone || type !== "new" ? "single" : a === "single" ? "left" : b === "single" ? "right" : "single" };
    },
    spike(name, at, { vertical_direction: way = "up" }) { // a point, its neck, and thicker towards the root; two points that meet are one
      const same = (cell) => nameAt(cell) === name && (propsAt(cell).vertical_direction ?? "up") === way, next = plus(at, way);
      if (nameAt(next) === name && !same(next)) return { thickness: "tip_merge" };
      return { thickness: !same(next) ? "tip" : !same(plus(next, way)) ? "frustum" : same(plus(at, BACK[way])) ? "middle" : "base" };
    },
    bamboo(name, at) { const high = nameAt(plus(at, "up")) !== name; return { age: undefined, leaves: high ? "large" : nameAt(plus(plus(at, "up"), "up")) !== name ? "small" : undefined }; },
    // What has lost one of the sides it held on to keeps the others; with none it stays as it is, and falls.
    creeper(name, at, props) {
      const on = Object.keys(STEP).filter((side) => props[side] === "true" && clings(name, at, side));
      return on.length ? Object.fromEntries(Object.keys(STEP).map((side) => [side, String(on.includes(side))])) : {};
    },
    chorus: (name, at) => Object.fromEntries(Object.keys(STEP).map((side) => { const other = nameAt(plus(at, side)) ?? ""; return [side, String(CHORUS.test(other) || (side === "down" && other === "end_stone"))]; })),
    moss: (name, at) => ({ tip: String(nameAt(plus(at, "down")) !== name) })
  };
  function joined(name, at, props) {
    const family = FAMILY(name);
    if (family === "stem") { // the end of a vine is another block than the rest of it
      const end = kin(name), on = plus(at, /^(cave|weeping)/.test(end) ? "down" : "up");
      return choose(kin(nameAt(on) ?? "") === end ? STEMS[end] : end, props);
    }
    return choose(name, family ? { ...props, ...JOIN[family](name, at, props) } : props);
  }
  function near(at) {
    const cells = Object.keys(STEP).map((side) => plus(at, side));
    for (const [side] of DIRS) for (const level of ["up", "down"]) { const there = plus(plus(at, side), level); if (/^(rail|wire|chorus)$/.test(FAMILY(nameAt(there) ?? ""))) cells.push(there); }
    for (const level of ["up", "down"]) for (let there = plus(plus(at, level), level), i = 0; i < 2 && /^(spike|bamboo|wall)$/.test(FAMILY(nameAt(there) ?? "")); i += 1, there = plus(there, level)) cells.push(there);
    return cells;
  }

  const more = (name, props) => { const key = countOf(name), n = Number(props[key] ?? 1); return key && n < COUNTED[key] ? choose(name, { ...props, [key]: String(n + 1) }) : null; };
  function switched(name, props) {
    if (/(_door|_trapdoor|_fence_gate)$/.test(name)) return { ...props, open: String(props.open !== "true") };
    if (name === "lever") return { ...props, powered: String(props.powered !== "true") };
    if (/golem_statue$/.test(name)) return { ...props, pose: POSES[(POSES.indexOf(props.pose) + 1) % POSES.length] };
    return null;
  }
  // What one block does to another when it is put on it: a flower into its pot, a candle on a cake.
  function into(name, there) {
    if (there === "flower_pot") return [`potted_${name}`, `potted_${name}_bush`].find(knows) ?? null;
    return there === "cake" && /(^|_)candle$/.test(name) && knows(`${name}_cake`) ? `${name}_cake` : null;
  }
  return { forms, stands, joined, near, more, vacant, switched, into, joins: (name) => Boolean(FAMILY(name)), kin: (name) => (HEADS[name] ? name : kin(name)) };
}
