// The pictures in the shaft of the dropper (src/features/dropper.js), from the top down.
// y: the height they hang at, fall: the fastest one falls (blocks per tick), air: how well one steers in the air.
// One letter for a block, "." is the hole. Rows from north to south, columns from west to east, 11 x 11 around the middle of the shaft.
export const PAINT = {
  g: "green_wool", r: "red_wool", y: "yellow_wool", w: "white_wool", b: "light_blue_wool", p: "pink_wool", n: "brown_wool",
  o: "orange_wool", k: "black_wool", h: "ochre_froglight", O: "obsidian", P: "purple_stained_glass", e: "lime_concrete", t: "orange_terracotta", W: "white_concrete"
};
// The numbers are measured: work/check-dropper.mjs falls through every level with slow and sloppy hands.
export const LEVELS = [
  { name: { en: "New Year", ru: "Новый год" }, fall: 0.28, air: 3.4, rings: [
    { y: 40, art: ["ggrgggggggg", "gggggggrggg", "grggggggggg", "ggg.....ggr", "ggg.....ggg", "rgg.....ggg", "ggg.....grg", "ggg.....ggg", "grggrrrgggg", "gggrrhrrgrg", "ggrrgggrrgg"] }, // a wreath with a bow
    { y: 33, art: ["kkkkkyykkkk", "kkrrrrrrrkk", "krrww...rrk", "krwwr...rrk", "rrwrr...rrr", "yyyyyyyyyyy", "hyhyhyhyhyh", "yyyyyyyyyyy", "krrrrrrrrrk", "kkrrrrrrrkk", "kkkrrrrrkkk"] }, // a ball from the tree
    { y: 26, art: ["bbbbbwbbbbb", "bwbbwwwbbwb", "bbwbbwbbwbb", "bbbwbwbwbbb", "bwbbwwwbbwb", "www...wwwww", "bwb...wbbwb", "bbb...wwbbb", "bbwbbwbbwbb", "bwbbwwwbbwb", "bbbbbwbbbbb"] } // a snowflake
  ] },
  { name: { en: "Lunch Break", ru: "Обеденный перерыв" }, fall: 0.31, air: 3.8, rings: [
    { y: 40, art: ["nnnnnnnnnnn", "nnppppppppn", "npwppyppbpn", "npppppppppn", "nppp...pwpn", "npyp...pppn", "nppp...pppn", "npppppppypn", "nbppwpppppn", "nnppppbppnn", "nnnnnnnnnnn"] }, // a donut
    { y: 33, art: ["nnnnnnnnnnn", "noooooooonn", "noyryyyryon", "noyyyyyyyon", "noyyyry...n", "norygyy...n", "noyyyyy...n", "noyyrygyyon", "noyyyyyryon", "nnoooooooon", "nnnnnnnnnnn"] }, // a pizza, one piece is missing
    { y: 26, art: ["WWWWWWWWWWW", "WnnnnnnnnnW", "WntnnnntnnW", "Wnnn...nnnW", "Wnnn...ntnW", "Wtnn...nnnW", "WnnntnnnnnW", "WnnnnnnntnW", "WntnnnnnnnW", "WnnnnntnnnW", "WWWWWWWWWWW"] } // coffee, seen by somebody who falls into it
  ] },
  { name: { en: "2011", ru: "2011 год" }, fall: 0.34, air: 4.2, rings: [
    { y: 40, art: ["eeeeeeeeeee", "eeeeeeeeeee", "ekkkeeekkke", "ekkkeeekkke", "ekkkeeekkke", "eeee...eeee", "eeek...keee", "eeek...keee", "eeekkkkkeee", "eeekeeekeee", "eeeeeeeeeee"] }, // you know who
    { y: 33, art: ["WWWWWWWWWWW", "WWrWWWWWrWW", "WWWWWWrWWWW", "WWWWWWWWWWW", "W...WWWWWrW", "W...WWrWWWW", "W...WWWWWWW", "WWWWWrWWWWW", "WWrWWWWWrWW", "WWWWWWWWWWW", "WWWWrWWWWWW"] }, // a cake, one slice is gone
    { y: 26, art: ["OOOOOOOOOOO", "OOOOOOOOOOO", "OOOPPPPPOOO", "OOOPPPPPOOO", "OOOP...POOO", "OOOP...POOO", "OOOP...POOO", "OOOPPPPPOOO", "OOOPPPPPOOO", "OOOOOOOOOOO", "OOOOOOOOOOO"] } // a portal
  ] }
];
