// What the game draws as creatures and we as blocks: beds, signs, banners, chests, shulker boxes, heads, statues, pots, a
// conduit, item frames. Beds and signs have models of blocks in the later game (26.3), the rest is made by work/bundle-made.mjs. Here is
// which model stands for which state of the names in src/creative.js; work/build-map.mjs asks for it.
// Every state faces the way its front looks (facing=south: towards +z), as whoever puts it down sees it; what can stand
// in sixteen ways has rotation=0..15 for those in between, counted as in the game: 0 south, 4 west, 8 north, 12 east.
import { COLOURS, WOODS } from "../src/creative.js";

const TURN = { south: 0, west: 90, north: 180, east: 270 }, STEPS = { south: 0, west: 4, north: 8, east: 12 };
const BACK = { south: "north", north: "south", east: "west", west: "east" };
const LID = { down: [180, 0], north: [90, 0], east: [90, 90], south: [90, 180], west: [90, 270] }; // a shulker box that does not open upwards
const FLAT = { north: [0, 0], east: [0, 90], south: [0, 180], west: [0, 270], up: [270, 0], down: [90, 0] }; // a frame, whose model looks north
const wood = `(?:${WOODS.join("|")})`, colour = `(?:${COLOURS.join("|")})`;
const about = (props) => (props.rotation === undefined ? TURN[props.facing ?? "south"] : props.rotation * 22.5);
const made = (model, props, x = 0) => ({ parts: [{ model: `made/${model}`, x, y: about(props) }] });
const RULES = [
  [new RegExp(`^bed_(straw|${COLOURS.join("|")})_(foot|head)$`), ([, c, part], { facing = "south" }) => ({ state: `${c}_bed[facing=${BACK[facing]},part=${part}]` })],
  [new RegExp(`^${wood}_sign$`), ([name], { facing, rotation }) => ({ state: `${name}[rotation=${rotation ?? STEPS[facing ?? "south"]}]` })],
  [new RegExp(`^${wood}_hanging_sign$`), ([name], { facing, rotation, attached = "false" }) => ({ state: `${name}[attached=${attached},rotation=${rotation ?? STEPS[facing ?? "south"]}]` })],
  [new RegExp(`^${wood}_wall(_hanging)?_sign$`), ([name], { facing = "south" }) => ({ state: `${name}[facing=${facing}]` })],
  [new RegExp(`^${colour}(_wall)?_banner$`), ([, wall], props) => made(wall ? "wall_banner" : "banner", props)],
  [/^(?:waxed_)?(\w*chest)$/, ([, name], props) => (props.type || name !== "chest" ? made(`${name}${/left|right/.test(props.type) ? `_${props.type}` : ""}`, props) : null)], // a plain "chest" is src/features/presents.js's
  [new RegExp(`^(?:${colour}_)?shulker_box$`), ([name], props) => (LID[props.lid] ? { parts: [{ model: `made/${name}`, x: LID[props.lid][0], y: LID[props.lid][1] }] } : made(name, props))],
  [/^(skeleton|wither_skeleton|zombie|player|creeper|piglin|dragon)(_wall)?_(skull|head)$/, ([name], props) => made(name, props)],
  [/^(?:waxed_)?(\w*copper_golem_statue)$/, ([, name], props) => made(`${name}_${props.pose ?? "standing"}`, props)],
  [/^(decorated_pot|conduit)$/, ([name], props) => made(name, props)],
  [/^(?:glow_)?item_frame$/, ([name], { facing }) => (facing ? { parts: [{ model: `block/${name}`, x: FLAT[facing][0], y: FLAT[facing][1] }] } : null)], // without a side: of builds saved before
  [new RegExp(`^${colour}_cushion$|^\\w+_painting$`), ([name], props) => made(name, props)]
];
/** { parts: [{ model, x, y }] } or { state } of the game for a state of one of these; null for every other block. */
export function creature(name, props = {}) {
  for (const [test, answer] of RULES) { const found = test.exec(name); if (found) return answer(found, props); }
  return null;
}
