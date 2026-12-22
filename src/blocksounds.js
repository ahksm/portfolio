// What every block sounds like: the SoundType the game gives it, as a list of rules, the first match wins.
// A material is the middle of the game's own names: block.<material>.step, .break, .place, .hit and .fall.
const COLOURS = "(white|orange|magenta|light_blue|yellow|lime|pink|gray|light_gray|cyan|purple|blue|brown|green|red|black)";
const WOODS = "(stripped_)?(oak|spruce|birch|jungle|acacia|dark_oak|pale_oak|mangrove|poplar)";
const SHAPES = "(_(block|stairs|slab|wall|fence|fence_gate|door|trapdoor|button|pressure_plate|sign|wall_sign|planks|log|wood|mosaic(_stairs|_slab)?))?";

const RULES = [
  ["stone", "potted_\\w+|dead_\\w+_coral(_block|_fan|_wall_fan)?"],
  // not from the game: the things work/map/ adds to the island
  ["wool", "cloth_\\w+|string_\\w+|\\w+_carpet_\\w+|cushion_\\w+|kotatsu_\\w+|cup_towels|towel_rail|chochin_\\w+|andon(_mat)?"], ["bamboo_wood", "tatami_carpet|scroll_\\w+|byobu_panel|shoji_\\w+|ema_\\w+|cup_(book|manga|spots|popcorn)|manga_\\w+"],
  ["wood", "ranma|kanban_\\w+|chabudai_\\w+|barber_\\w+|counter_lattice|tansu_\\w+|brush_rack|easel|stool(_mat)?|mask_\\w+|taiko|coin_box|shoe_shelf|cup_(combs|brushes|basin)"], ["glass", "mirror_\\w+|cup_bottles"], ["decorated_pot", "cup_\\w+|daruma|bonsai(_mat)?"],
  ["glass", "icicle_\\w+|globe|bulbs?_\\w+|ball_\\w+|screen_\\w+"], ["wool", "(gift|present|rug|cushion)_\\w+|scratcher|deer|candy|cloth_\\w+"], ["wood", "head_\\w+"], ["decorated_pot", "cup|bowl"], ["grass", "wreath"], ["slime_block", "fish"], ["wood", "armor_stand(_bare)?|bed_\\w+|warning|notice_sign|lucky_block"], ["metal", "pickaxes|bell_frame"], ["wool", "party_cake"], ["stone", "wishing_well|toro_\\w+"],
  // the furniture of work/map/01-furniture-wa.mjs
  ["wool", "tatami_wa_\\w*carpet|noren_wa_\\w+|scroll_wa_\\w+|kotatsu_wa_\\w+|wa_(sack\\w*|byobu_\\w)"], ["wood", "boards_wa_\\w*carpet|cup_wa_(geta|ledger|mill)"], ["decorated_pot", "cup_wa_\\w+"], ["anvil", "wa_(dumbbells|barbell|kettlebells|kettle)"], ["iron", "wa_vending_\\w+"], ["stone", "wa_(toro|tsukubai)"], ["wood", "wa_\\w+"],
  // what the miners left standing about (work/map/01-furniture-mine.mjs)
  ["wool", "mine_(sacks|cot_\\w+)|cup_mine_rope"], ["iron", "mine_(tub_\\w+|stove|pipe|lamp|helmets|buckets)"], ["wood", "mine_\\w+|cup_mine_map"],
  // the hot spring (work/map/87-garden.mjs)
  ["snow", "ny_(snowman|kamakura|petals\\w*)"], ["iron", "ny_(postbox|steamer)"], ["stone", "ny_(yukimi|stones_carpet)|fox_statue|savanna_rock\\w*|test_(instance_)?block"], ["mud", "savanna_mud\\w*"],
  ["wood", "ny_\\w+|torii_\\w+|taiko_mat|daruma_wish|savanna_trunk\\w*|boards_carpet|vat_\\w+"], ["wool", "futon_\\w+|cake_layer|candy_stick|sack"], ["bamboo_wood", "tatami_wa_\\w*deck"],
  ["wool", "onsen_(noren_\\w+|towels|ropes)"], ["wood", "onsen_(shelf|buckets?|geta\\w*|umbrella)"], ["bamboo_wood", "onsen_shishi_\\w+"],
  // silence
  ["", "air|cave_air|void_air|water|lava|bubble_column(_up|_down)?|light|barrier|structure_void"],
  // wood and its relatives
  ["bamboo_wood_hanging_sign", "bamboo_(wall_)?hanging_sign"], ["cherry_wood_hanging_sign", "cherry_(wall_)?hanging_sign"],
  ["nether_wood_hanging_sign", "(crimson|warped)_(wall_)?hanging_sign"], ["hanging_sign", `${WOODS}_(wall_)?hanging_sign`], ["wood", "petrified_oak_slab|\\w*item_frame|\\w+_painting"],
  ["shelf", "(\\w+_)?shelf"], ["chiseled_bookshelf", "chiseled_bookshelf"],
  ["poplar_leaves", "(red|orange|yellow)_poplar_leaves"], ["shelf_mushroom", "shelf_mushroom"], ["straw_bed", "bed_straw_(foot|head)"],
  ["cherry_leaves", "cherry_leaves"], ["cherry_sapling", "cherry_sapling"], ["cherry_wood", `(stripped_)?cherry${SHAPES}`],
  ["bamboo", "bamboo"], ["bamboo_sapling", "bamboo_sapling"], ["bamboo_wood", `(stripped_)?bamboo${SHAPES}`],
  ["stem", "(stripped_)?(crimson|warped)_(stem|hyphae)"], ["nylium", "(crimson|warped)_nylium"], ["fungus", "(crimson|warped)_fungus"],
  ["roots", "(crimson|warped)_roots"], ["nether_wood", `(crimson|warped)${SHAPES}`],
  ["mangrove_roots", "mangrove_roots"], ["muddy_mangrove_roots", "muddy_mangrove_roots"],
  ["grass", `${WOODS}_(leaves|sapling)|mangrove_propagule`],
  ["wood", `${WOODS}_\\w+|bookshelf|(wall_)?torch|(redstone|soul|copper)_(wall_)?torch|note_block|jukebox|chest|trapped_chest|crafting_table|barrel|lectern|loom|composter|beehive|bee_nest|(cartography|fletching|smithing)_table`],
  ["wood", `${COLOURS}_(bed|(wall_)?banner)|carved_pumpkin|jack_o_lantern|pumpkin|melon|(attached_)?(pumpkin|melon)_stem|mushroom_stem|(brown|red)_mushroom_block|cocoa|campfire|soul_campfire|daylight_detector|chorus_(plant|flower)|tripwire_hook|end_rod`],
  ["ladder", "ladder"], ["scaffolding", "scaffolding"],
  // ground
  ["grass", "grass_block|mycelium|dirt_path|hay_block|dried_kelp_block|target|tnt"],
  ["grass", "savanna_(grass|dry|crown)\\w*|golden_dandelion|(short|tall)_grass|(large_)?fern|dead_bush|bush|(short|tall)_dry_grass|dandelion|torchflower|poppy|blue_orchid|allium|azure_bluet|\\w+_tulip|oxeye_daisy|cornflower|wither_rose|lily_of_the_valley|(brown|red)_mushroom|sugar_cane|sunflower|lilac|rose_bush|peony|(open|closed)_eyeblossom"],
  ["gravel", "dirt|coarse_dirt|podzol|gravel|farmland|clay"], ["rooted_dirt", "rooted_dirt"],
  ["sand", `sand|red_sand|${COLOURS}_concrete_powder`],
  ["suspicious_sand", "suspicious_sand"], ["suspicious_gravel", "suspicious_gravel"],
  ["snow", "snow|snow_block"], ["powder_snow", "powder_snow"],
  ["mud", "mud"], ["packed_mud", "packed_mud"], ["mud_bricks", "mud_brick(s|_\\w+)"],
  ["moss_carpet", "(pale_)?moss_carpet|pale_hanging_moss"], ["moss", "(pale_)?moss_block"],
  ["soul_sand", "soul_sand"], ["soul_soil", "soul_soil"],
  // cloth, glass, metal
  ["wool", `${COLOURS}_(wool(_stairs|_slab)?|carpet|cushion)|fire|soul_fire|cactus|cake|(${COLOURS}_)?candle_cake`],
  ["glass", `glass|glass_pane|tinted_glass|${COLOURS}_stained_glass(_pane)?|ice|(packed|blue|frosted)_ice|glowstone|sea_lantern|redstone_lamp|nether_portal|end_portal_frame`],
  ["iron", "iron_(block|bars|door|trapdoor)|heavy_weighted_pressure_plate"], ["chain", "(\\w+_)?chain"],
  ["metal", "(powered_|detector_|activator_)?rail|(gold|diamond|emerald|redstone)_block|hopper|light_weighted_pressure_plate|turtle_egg|sniffer_egg"],
  ["anvil", "(chipped_|damaged_)?anvil|bell"],
  ["copper_bulb", "\\w*copper_bulb"], ["copper_grate", "\\w*copper_grate"], ["copper_golem_statue", "\\w*copper_golem_statue"],
  ["copper", "(waxed_)?((exposed|weathered|oxidized)_)?((cut|chiseled)_)?copper(_(block|stairs|slab|door|trapdoor|chest|bars))?|lightning_rod|((waxed_)?(exposed|weathered|oxidized)|waxed)_lightning_rod"],
  ["lantern", "(soul_)?lantern|((waxed_)?((exposed|weathered|oxidized)_)?copper)_lantern"], ["candle", `(${COLOURS}_)?candle`],
  ["netherite_block", "netherite_block"], ["ancient_debris", "ancient_debris"], ["lodestone", "lodestone"], ["heavy_core", "heavy_core"],
  ["spawner", "spawner"], ["trial_spawner", "trial_spawner"], ["vault", "vault"],
  // stones with a voice of their own
  ["deepslate_bricks", "(cracked_)?deepslate_brick(s|_\\w+)|chiseled_deepslate"], ["deepslate_tiles", "(cracked_)?deepslate_tile(s|_\\w+)"],
  ["polished_deepslate", "polished_deepslate\\w*"], ["deepslate", "deepslate(_\\w+_ore)?|cobbled_deepslate\\w*|infested_deepslate|reinforced_deepslate"],
  ["tuff_bricks", "tuff_brick(s|_\\w+)|chiseled_tuff_bricks"], ["polished_tuff", "polished_tuff\\w*"], ["tuff", "(chiseled_)?tuff\\w*"],
  ["cinnabar", "\\w*cinnabar\\w*"], ["potent_sulfur", "potent_sulfur"], ["sulfur_spike", "sulfur_spike"], ["sulfur", "\\w*sulfur\\w*"],
  ["calcite", "calcite"], ["dripstone_block", "dripstone_block"], ["pointed_dripstone", "pointed_dripstone"],
  ["amethyst_block", "amethyst_block|budding_amethyst"], ["amethyst_cluster", "amethyst_cluster|\\w+_amethyst_bud"],
  ["basalt", "(polished_|smooth_)?basalt"], ["bone_block", "bone_block"], ["coral_block", "\\w+_coral_block|honeycomb_block"],
  ["nether_bricks", "((red|chiseled|cracked)_)?nether_brick(s|_\\w+)"], ["netherrack", "netherrack"],
  ["nether_ore", "nether_quartz_ore"], ["nether_gold_ore", "nether_gold_ore"], ["gilded_blackstone", "gilded_blackstone"],
  ["wart_block", "(nether|warped)_wart_block"], ["shroomlight", "shroomlight"], ["froglight", "\\w+_froglight"],
  ["resin_bricks", "(chiseled_)?resin_brick(s|_\\w+)"], ["resin", "resin_(clump|block)"], ["decorated_pot", "decorated_pot"],
  // soft, sticky and growing things
  ["slime_block", "slime_block|sea_pickle"], ["honey_block", "honey_block"], ["sponge", "sponge"], ["wet_sponge", "wet_sponge"], ["cobweb", "cobweb"],
  ["wet_grass", "(tall_)?seagrass|kelp(_plant)?|\\w+_coral(_fan|_wall_fan)?"], ["lily_pad", "lily_pad"], ["frogspawn", "frogspawn"],
  ["vine", "vine|glow_lichen"], ["cave_vines", "cave_vines(_plant)?"], ["weeping_vines", "(weeping|twisting)_vines(_plant)?"],
  ["sweet_berry_bush", "sweet_berry_bush|firefly_bush"], ["crop", "wheat|carrots|potatoes|beetroots|torchflower_crop|pitcher_(crop|plant)"],
  ["nether_wart", "nether_wart"], ["nether_sprouts", "nether_sprouts"], ["pink_petals", "pink_petals|wildflowers"], ["red_shrub", "red_shrub"], ["leaf_litter", "leaf_litter"],
  ["azalea_leaves", "(flowering_)?azalea_leaves"], ["flowering_azalea", "flowering_azalea"], ["azalea", "azalea"], ["cactus_flower", "cactus_flower"], ["spore_blossom", "spore_blossom"],
  ["big_dripleaf", "big_dripleaf(_stem)?"], ["small_dripleaf", "small_dripleaf"], ["hanging_roots", "hanging_roots"],
  ["sculk_sensor", "(calibrated_)?sculk_sensor"], ["sculk_catalyst", "sculk_catalyst"], ["sculk_shrieker", "sculk_shrieker"], ["sculk_vein", "sculk_vein"], ["sculk", "sculk"],
  ["creaking_heart", "creaking_heart"], ["dried_ghast", "dried_ghast"],
  // Everything below is stone in the game as well. The list is here to tell it from a forgotten block.
  ["stone", "(\\w+_)?stone(_\\w+)?|\\w*cobblestone\\w*|\\w*bricks?(_(stairs|slab|wall))?|\\w*(granite|diorite|andesite|blackstone|sandstone|prismarine|quartz|purpur)\\w*"],
  ["stone", `\\w+_ore|(coal|lapis|raw_iron|raw_gold|raw_copper)_block|${COLOURS}_(concrete(_stairs|_slab)?|(glazed_)?terracotta)|terracotta|bedrock|obsidian|crying_obsidian|magma_block`],
  ["stone", "furnace|blast_furnace|smoker|grindstone|stonecutter|dispenser|dropper|observer|crafter|(sticky_)?piston(_head)?|lever|repeater|comparator|redstone_wire|tripwire|ender_chest|enchanting_table|brewing_stand|(\\w+_)?cauldron|beacon|conduit|respawn_anchor|dragon_egg|end_portal|end_gateway|flower_pot|(\\w+_)?shulker_box|\\w+_(wall_)?(skull|head)|\\w*command_block|structure_block|jigsaw"]
].map(([material, names]) => [material, new RegExp(`^(${names})$`)]);

// SoundTypes that are louder, quieter, higher or lower than their recordings.
const VOLUME = { anvil: 0.3 }, PITCH = { metal: 1.5, twisting_vines: 0.5 };
// Where a material has no recording of its own for an action, the game borrows one.
const BORROWED = {
  bamboo_sapling: { step: "bamboo", fall: "bamboo" }, sweet_berry_bush: { step: "grass", hit: "grass", fall: "grass" },
  red_shrub: { step: "grass", hit: "grass", fall: "grass" },
  crop: { step: "grass", hit: "grass", fall: "grass" }, nether_wart: { step: "stone", hit: "stone", fall: "stone" },
  lily_pad: { break: "big_dripleaf", step: "big_dripleaf", hit: "big_dripleaf", fall: "big_dripleaf" }
};
const PLANTED = { crop: "item.crop.plant", nether_wart: "item.nether_wart.plant" };
// How loud and how high each action is (Entity.playStepSound, LivingEntity.playBlockFallSound, MultiPlayerGameMode).
const ACTIONS = {
  step: (v, p) => [v * 0.15, p], fall: (v, p) => [v * 0.5, p * 0.75],
  hit: (v, p) => [(v + 1) / 8, p * 0.5], break: (v, p) => [(v + 1) / 2, p * 0.8], place: (v, p) => [(v + 1) / 2, p * 0.8]
};

const known = new Map();
// The material of a block; "" for silent ones, null for a name no rule knows.
export function materialOf(block) {
  if (!known.has(block)) known.set(block, RULES.find(([, names]) => names.test(block))?.[0] ?? null);
  return known.get(block);
}

/** { event, volume, pitch } for an action ("step", "fall", "dig" or "hit", "break", "place") with a block, or null. */
export function blockSoundOf(block, action) {
  const material = materialOf(block) ?? "stone", act = action === "dig" ? "hit" : action;
  if (!material || !ACTIONS[act]) return null;
  const [volume, pitch] = ACTIONS[act](VOLUME[material] ?? 1, PITCH[block.replace(/_plant$/, "")] ?? PITCH[material] ?? 1);
  const event = act === "place" && PLANTED[material] || `block.${BORROWED[material]?.[act] ?? material}.${act}`;
  return { event, volume, pitch };
}
