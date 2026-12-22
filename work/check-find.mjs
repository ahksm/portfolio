// Asks the search of the block inventory (src/find.js) what visitors would type, and looks at what comes first.
// Every line: what is typed | what must be among the first blocks (a pattern) | how many of the first ones must fit it.
// usage: node work/check-find.mjs [a word to try]
import fs from "node:fs/promises";
import { BLOCKS, called } from "../src/creative.js";
import { find } from "../src/find.js";
const hand = JSON.parse(await fs.readFile(new URL("../assets/imported/hand.json", import.meta.url), "utf8").catch(() => "{}"));
if (hand.names) called(hand.names);
if (process.argv[2]) { const { list, read } = find(process.argv.slice(2).join(" ")); console.log(list.length, read && `read as: ${read}`); for (const one of list.slice(0, 24)) console.log(" ", one.name, "|", one.ru, "|", one.en); process.exit(); }
const ASKED = `
стекло | glass | 5
cntrkj | glass | 5
СТЕКЛО | glass | 5
steklo | glass | 5
glass | glass | 5
пдфыы | glass | 5
гласс | glass | 5
стикло | glass | 5
стеклянный | glass | 5
красное стекло | ^red_stained_glass | 2
red стекло | ^red_stained_glass | 2
rhfcyjt cntrkj | ^red_stained_glass | 2
krasnoe steklo | ^red_stained_glass | 2
кирпич | brick | 5
kirpich | brick | 5
rbhgbx | brick | 5
кирпчи | brick | 5
brick | brick | 5
иксл | . | 0
икшсл | brick | 5
дуб | oak | 5
lubovye doski | . | 0
dubovye doski | ^oak_planks$ | 1
дубовые доски | ^oak_planks$ | 1
доски дуб | ^oak_planks$ | 1
le,jdst ljcrb | ^oak_planks$ | 1
oak planks | ^oak_planks$ | 1
oak доски | ^oak_planks$ | 1
щфл здфтлы | ^oak_planks$ | 1
кровать | ^bed_ | 5
krovat | ^bed_ | 5
rhjdfnm | ^bed_ | 5
красная кровать | ^bed_red | 1
на чем спать | ^bed_\|^futon | 5
чтобы сидеть | chair\|cushion\|stool\|bench\|kotatsu | 6
стул | chair\|cushion\|stool\|bench\|kotatsu | 6
диван | chair\|cushion\|stool\|bench\|kotatsu | 6
chair | chair\|cushion\|stool | 3
светильник | lantern\|torch\|lamp\|andon\|chochin\|toro\|light\|bulb\|candle\|beacon\|end_rod\|glow | 6
cdtn | shoji_lit\|daylight\|lantern\|torch\|lamp\|andon\|chochin\|toro\|light\|bulb\|candle\|beacon\|end_rod\|glow\|light | 5
лампочка | bulb\|lamp\|lantern\|light\|torch\|andon\|candle\|chochin | 5
фонарь | lantern\|chochin\|andon\|toro\|yukimi | 5
fonar | lantern\|chochin\|andon\|toro\|yukimi | 5
окно | glass\|window\|shoji | 5
дверь | _door$ | 5
dver | _door$ | 5
ldthm | _door$ | 5
вкщщк | . | 0
вщщк | _door$ | 5
ступеньки | _stairs$ | 5
stupenki | _stairs$ | 5
лестница | ladder\|_stairs$ | 5
lestnica | ladder\|_stairs$ | 5
забор | fence\|_wall$ | 5
pf,jh | fence\|_wall$ | 5
полублок | _slab$ | 5
цветы | . | 5
cvety | . | 5
wdtns | . | 5
роза | rose | 2
сакура | cherry | 5
cfrehf | cherry | 5
новый год | wreath\|^ny_\|^bulb_\|snow\|spruce\|cake\|candle\|red_wool\|gold_block | 6
new year | wreath\|^ny_\|^bulb_\|snow\|spruce\|cake\|candle\|red_wool\|gold_block | 6
кухня | . | 8
kitchen | . | 8
для ванной | onsen\|towel\|bucket\|cauldron\|basin\|water\|tub\|quartz\|composter | 5
картина | _painting$ | 5
kartina | _painting$ | 5
компьютер | screen_ | 1
чай | tea\|cup | 3
булыжник | cobble | 3
bulyzhnik | cobble | 3
обса | obsidian | 1
j,cblbfy | obsidian | 1
незер | nether | 3
дипслейт | deepslate | 5
тёмный дуб | dark_oak | 5
темный дуб | dark_oak | 5
дверь тёмный дуб | ^dark_oak_door$ | 1
голубая шерсть | ^light_blue_wool$ | 1
goluboy beton | ^light_blue_concrete | 1
белый бетон | ^white_concrete$ | 1
white concrete | ^white_concrete$ | 1
цршеу сщтскуеу | ^white_concrete$ | 1
сундук | chest | 3
ceyler | chest | 3
sunduk | chest | 3
верстак | ^crafting_table$ | 1
dthcnfr | ^crafting_table$ | 1
печка | furnace\|stove\|smoker\|campfire\|fire | 3
огонь | fire | 3
динамит | tnt | 2
tnt | ^tnt$ | 1
ете | ^tnt$ | 1
факел | torch | 3
afrtk | torch | 3
рельсы | rail | 3
снег | snow | 3
cytu | snow | 3
вода | water | 1
лава | lava | 1
кактус | cactus | 1
череп | skull\|_head | 2
тории | ^torii | 5
седзи | shoji | 4
сёдзи | shoji | 4
shoji | shoji | 4
татами | tatami | 4
котацу | kotatsu | 3
kotatsu | kotatsu | 3
люк | trapdoor | 5
кнопка | _button$ | 4
зеленый ковер | ^(green\|lime)_carpet$\|moss_carpet | 1
стекло -красный | ^(?!red_).*glass | 8
мебель для кухни | . | 1
мебель | table\|chair\|cushion\|stool\|bench\|tansu\|shelf\|futon\|kotatsu\|chabudai | 8
vt,tkm | table\|chair\|cushion\|stool\|bench\|tansu\|shelf\|futon\|kotatsu\|chabudai | 8
mebel | table\|chair\|cushion\|stool\|bench\|tansu\|shelf\|futon\|kotatsu\|chabudai | 8
украшения | . | 5
что-нибудь красное | red\|crimson\|brick | 5
кварц | quartz | 5
rdfhw | quartz | 5
шалкер | shulker | 3
розовый | rose\|pink\|cherry\|peony\|magenta | 6
`.trim().split("\n").map((line) => { const [text, test, count] = line.split(/ \| /); return [text, new RegExp(test.replace(/\\\|/g, "|")), Number(count)]; });
let wrong = 0, slowest = 0;
for (const [text, test, count] of ASKED) {
  const start = performance.now(), { list, read } = find(text), took = performance.now() - start; slowest = Math.max(slowest, took);
  const first = list.slice(0, Math.max(count, 1)), fit = first.filter(({ name }) => test.test(name)).length;
  if (count && fit < count) { wrong += 1; console.log(`"${text}"${read ? ` (read as ${read})` : ""}: ${fit} of the first ${count} fit; first are ${list.slice(0, 8).map(({ name }) => name).join(", ") || "nothing"}`); }
}
for (const block of BLOCKS) for (const name of [block.ru, block.en]) if (find(name).list.slice(0, 12).every((one) => one.name !== block.name && one.ru !== block.ru)) { wrong += 1; console.log(`the full name "${name}" does not bring ${block.name}`); } // whoever knows the name finds the block
console.log(`${ASKED.length} requests and ${BLOCKS.length * 2} full names asked, ${wrong} answered badly, the slowest took ${slowest.toFixed(0)} ms`);
process.exit(wrong ? 1 : 0);
