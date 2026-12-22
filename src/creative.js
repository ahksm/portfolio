// The blocks a visitor can build with on the plot by hand (src/features/creative.js): every block of the game (26.3) that
// has an item and can be seen (not air, barriers, light and structure voids), and the things made for this map, less what
// belongs to its projects. What the game draws as creatures (beds, signs, banners, chests, shulker boxes, heads, pots)
// has its models from work/bundle-made.mjs and work/creatures.mjs. The map asks the world to know them all (work/map/93-builds.mjs), the Worker
// takes no other names in a build that is saved (worker/builds.js). Names in Russian are made of words: "oak_stairs" is
// "Дубовые ступени", the adjective agreeing with the noun; the game's own names come with the list of blocks (called()).
const VANILLA = (
  "acacia_leaves acacia_sapling acacia_shelf acacia_planks acacia_log acacia_wood acacia_stairs acacia_slab acacia_fence acacia_fence_gate acacia_door " +
  "acacia_trapdoor allium amethyst_block amethyst_cluster ancient_debris andesite andesite_stairs andesite_slab andesite_wall anvil azalea_leaves azalea " +
  "azure_bluet bamboo_block bamboo_mosaic bamboo_mosaic_stairs bamboo_mosaic_slab bamboo_sapling bamboo_shelf bamboo bamboo_planks bamboo_stairs " +
  "bamboo_slab bamboo_fence bamboo_fence_gate bamboo_door bamboo_trapdoor barrel basalt beacon bedrock bee_nest beehive bell big_dripleaf birch_leaves " +
  "birch_sapling birch_shelf birch_planks birch_log birch_wood birch_stairs birch_slab birch_fence birch_fence_gate birch_door birch_trapdoor blackstone " +
  "blackstone_stairs blackstone_slab blackstone_wall blast_furnace blue_ice blue_orchid bone_block bookshelf brain_coral_block brain_coral_fan " +
  "brain_coral brewing_stand bricks brick_stairs brick_slab brick_wall brown_mushroom_block brown_mushroom bubble_coral_block bubble_coral_fan " +
  "bubble_coral bush cactus_flower cactus cake calcite campfire candle_cake candle white_candle light_gray_candle gray_candle black_candle brown_candle " +
  "red_candle orange_candle yellow_candle lime_candle green_candle cyan_candle light_blue_candle blue_candle purple_candle magenta_candle pink_candle " +
  "white_carpet light_gray_carpet gray_carpet black_carpet brown_carpet red_carpet orange_carpet yellow_carpet lime_carpet green_carpet cyan_carpet " +
  "light_blue_carpet blue_carpet purple_carpet magenta_carpet pink_carpet cartography_table carved_pumpkin cauldron cave_vines cherry_leaves " +
  "cherry_sapling cherry_shelf cherry_planks cherry_log cherry_wood cherry_stairs cherry_slab cherry_fence cherry_fence_gate cherry_door cherry_trapdoor " +
  "chipped_anvil chiseled_bookshelf chiseled_copper chiseled_deepslate chiseled_nether_bricks chiseled_polished_blackstone chiseled_quartz_block " +
  "chiseled_red_sandstone chiseled_resin_bricks chiseled_sandstone chiseled_stone_bricks chiseled_tuff_bricks chiseled_tuff chorus_flower chorus_plant " +
  "clay closed_eyeblossom coal_block coal_ore coarse_dirt cobbled_deepslate cobbled_deepslate_stairs cobbled_deepslate_slab cobbled_deepslate_wall " +
  "cobblestone cobblestone_stairs cobblestone_slab cobblestone_wall cobweb composter white_concrete_powder light_gray_concrete_powder " +
  "gray_concrete_powder black_concrete_powder brown_concrete_powder red_concrete_powder orange_concrete_powder yellow_concrete_powder " +
  "lime_concrete_powder green_concrete_powder cyan_concrete_powder light_blue_concrete_powder blue_concrete_powder purple_concrete_powder " +
  "magenta_concrete_powder pink_concrete_powder white_concrete light_gray_concrete gray_concrete black_concrete brown_concrete red_concrete " +
  "orange_concrete yellow_concrete lime_concrete green_concrete cyan_concrete light_blue_concrete blue_concrete purple_concrete magenta_concrete " +
  "pink_concrete copper_block copper_bulb copper_chain copper_grate copper_lantern copper_ore copper_torch copper_door copper_trapdoor copper_bars " +
  "cornflower cracked_deepslate_bricks cracked_deepslate_tiles cracked_nether_bricks cracked_polished_blackstone_bricks cracked_stone_bricks " +
  "crafting_table crimson_fungus crimson_nylium crimson_roots crimson_shelf crimson_planks crimson_hyphae crimson_stairs crimson_slab crimson_fence " +
  "crimson_fence_gate crimson_door crimson_trapdoor crying_obsidian cut_copper cut_copper_stairs cut_copper_slab cut_red_sandstone cut_red_sandstone_slab " +
  "cut_sandstone cut_sandstone_slab damaged_anvil dandelion dark_oak_leaves dark_oak_sapling dark_oak_shelf dark_oak_planks dark_oak_log dark_oak_wood " +
  "dark_oak_stairs dark_oak_slab dark_oak_fence dark_oak_fence_gate dark_oak_door dark_oak_trapdoor dark_prismarine dark_prismarine_stairs " +
  "dark_prismarine_slab dead_brain_coral_block dead_brain_coral_fan dead_brain_coral dead_bubble_coral_block dead_bubble_coral_fan dead_bubble_coral " +
  "dead_bush dead_fire_coral_block dead_fire_coral_fan dead_fire_coral dead_horn_coral_block dead_horn_coral_fan dead_horn_coral dead_tube_coral_block " +
  "dead_tube_coral_fan dead_tube_coral deepslate_bricks deepslate_brick_stairs deepslate_brick_slab deepslate_brick_wall deepslate_coal_ore " +
  "deepslate_copper_ore deepslate_diamond_ore deepslate_emerald_ore deepslate_gold_ore deepslate_iron_ore deepslate_lapis_ore deepslate_redstone_ore " +
  "deepslate_tiles deepslate_tile_stairs deepslate_tile_slab deepslate_tile_wall deepslate diamond_block diamond_ore diorite diorite_stairs diorite_slab " +
  "diorite_wall dirt_path dirt dragon_egg dried_kelp_block dripstone_block emerald_block emerald_ore enchanting_table end_portal_frame end_rod " +
  "end_stone_bricks end_stone_brick_stairs end_stone_brick_slab end_stone_brick_wall end_stone exposed_chiseled_copper exposed_copper_bulb " +
  "exposed_copper_chain exposed_copper_grate exposed_copper_lantern exposed_copper exposed_copper_door exposed_copper_trapdoor exposed_copper_bars " +
  "exposed_cut_copper exposed_cut_copper_stairs exposed_cut_copper_slab farmland fern fire_coral_block fire_coral_fan fire_coral firefly_bush " +
  "fletching_table flower_pot flowering_azalea_leaves flowering_azalea furnace gilded_blackstone glass glass_pane white_glazed_terracotta " +
  "light_gray_glazed_terracotta gray_glazed_terracotta black_glazed_terracotta brown_glazed_terracotta red_glazed_terracotta orange_glazed_terracotta " +
  "yellow_glazed_terracotta lime_glazed_terracotta green_glazed_terracotta cyan_glazed_terracotta light_blue_glazed_terracotta blue_glazed_terracotta " +
  "purple_glazed_terracotta magenta_glazed_terracotta pink_glazed_terracotta glow_item_frame glowstone gold_block gold_ore granite granite_stairs " +
  "granite_slab granite_wall grass_block gravel grindstone hanging_roots hay_block honey_block honeycomb_block horn_coral_block horn_coral_fan " +
  "horn_coral ice iron_block iron_chain iron_ore iron_door iron_trapdoor iron_bars item_frame jack_o_lantern jukebox jungle_leaves jungle_sapling " +
  "jungle_shelf jungle_planks jungle_log jungle_wood jungle_stairs jungle_slab jungle_fence jungle_fence_gate jungle_door jungle_trapdoor kelp ladder " +
  "lantern lapis_block lapis_ore large_amethyst_bud large_fern leaf_litter lectern lilac lily_of_the_valley lily_pad lodestone loom magma_block " +
  "mangrove_leaves mangrove_propagule mangrove_roots mangrove_shelf mangrove_planks mangrove_log mangrove_wood mangrove_stairs mangrove_slab " +
  "mangrove_fence mangrove_fence_gate mangrove_door mangrove_trapdoor medium_amethyst_bud melon moss_block mossy_cobblestone mossy_cobblestone_stairs " +
  "mossy_cobblestone_slab mossy_cobblestone_wall mossy_stone_bricks mossy_stone_brick_stairs mossy_stone_brick_slab mossy_stone_brick_wall moss_carpet " +
  "mud_bricks mud_brick_stairs mud_brick_slab mud_brick_wall muddy_mangrove_roots mud mycelium nether_bricks nether_brick_stairs nether_brick_slab " +
  "nether_brick_wall nether_brick_fence nether_gold_ore nether_quartz_ore nether_sprouts nether_wart_block nether_wart netherite_block netherrack " +
  "note_block oak_leaves oak_sapling oak_shelf oak_planks oak_log oak_wood oak_stairs oak_slab oak_fence oak_fence_gate oak_door oak_trapdoor obsidian " +
  "ochre_froglight open_eyeblossom orange_tulip oxeye_daisy oxidized_chiseled_copper oxidized_copper_bulb oxidized_copper_chain oxidized_copper_grate " +
  "oxidized_copper_lantern oxidized_copper oxidized_copper_door oxidized_copper_trapdoor oxidized_copper_bars oxidized_cut_copper " +
  "oxidized_cut_copper_stairs oxidized_cut_copper_slab packed_ice packed_mud pale_hanging_moss pale_moss_block pale_moss_carpet pale_oak_leaves " +
  "pale_oak_sapling pale_oak_shelf pale_oak_planks pale_oak_log pale_oak_wood pale_oak_stairs pale_oak_slab pale_oak_fence pale_oak_fence_gate " +
  "pale_oak_door pale_oak_trapdoor pearlescent_froglight peony pink_petals pink_tulip pitcher_plant podzol pointed_dripstone polished_andesite " +
  "polished_andesite_stairs polished_andesite_slab polished_basalt polished_blackstone_bricks polished_blackstone_brick_stairs " +
  "polished_blackstone_brick_slab polished_blackstone_brick_wall polished_blackstone polished_blackstone_stairs polished_blackstone_slab " +
  "polished_blackstone_wall polished_deepslate polished_deepslate_stairs polished_deepslate_slab polished_deepslate_wall polished_diorite " +
  "polished_diorite_stairs polished_diorite_slab polished_granite polished_granite_stairs polished_granite_slab polished_tuff polished_tuff_stairs " +
  "polished_tuff_slab polished_tuff_wall poppy potted_acacia_sapling potted_allium potted_azalea_bush potted_azure_bluet potted_bamboo " +
  "potted_birch_sapling potted_blue_orchid potted_brown_mushroom potted_cactus potted_cherry_sapling potted_closed_eyeblossom potted_cornflower " +
  "potted_crimson_fungus potted_crimson_roots potted_dandelion potted_dark_oak_sapling potted_dead_bush potted_fern potted_flowering_azalea_bush " +
  "potted_jungle_sapling potted_lily_of_the_valley potted_mangrove_propagule potted_oak_sapling potted_open_eyeblossom potted_orange_tulip " +
  "potted_oxeye_daisy potted_pale_oak_sapling potted_pink_tulip potted_poppy potted_red_mushroom potted_red_tulip potted_spruce_sapling " +
  "potted_torchflower potted_warped_fungus potted_warped_roots potted_white_tulip potted_wither_rose prismarine_bricks prismarine_brick_stairs " +
  "prismarine_brick_slab prismarine prismarine_stairs prismarine_slab prismarine_wall pumpkin purpur_block purpur_pillar purpur_stairs purpur_slab " +
  "quartz_block quartz_bricks quartz_pillar quartz_stairs quartz_slab raw_copper_block raw_gold_block raw_iron_block red_mushroom_block red_mushroom " +
  "red_nether_bricks red_nether_brick_stairs red_nether_brick_slab red_nether_brick_wall red_sandstone red_sandstone_stairs red_sandstone_slab " +
  "red_sandstone_wall red_sand red_tulip redstone_block redstone_lamp redstone_ore resin_block resin_bricks resin_brick_stairs resin_brick_slab " +
  "resin_brick_wall respawn_anchor rooted_dirt rose_bush sandstone sandstone_stairs sandstone_slab sandstone_wall sand sculk sea_lantern sea_pickle " +
  "seagrass short_dry_grass short_grass shroomlight slime_block small_amethyst_bud small_dripleaf smithing_table smoker smooth_basalt smooth_quartz " +
  "smooth_quartz_stairs smooth_quartz_slab smooth_red_sandstone smooth_red_sandstone_stairs smooth_red_sandstone_slab smooth_sandstone " +
  "smooth_sandstone_stairs smooth_sandstone_slab smooth_stone smooth_stone_slab snow_block snow soul_campfire soul_lantern soul_sand soul_soil soul_torch " +
  "sponge spore_blossom spruce_leaves spruce_sapling spruce_shelf spruce_planks spruce_log spruce_wood spruce_stairs spruce_slab spruce_fence " +
  "spruce_fence_gate spruce_door spruce_trapdoor white_stained_glass_pane light_gray_stained_glass_pane gray_stained_glass_pane black_stained_glass_pane " +
  "brown_stained_glass_pane red_stained_glass_pane orange_stained_glass_pane yellow_stained_glass_pane lime_stained_glass_pane green_stained_glass_pane " +
  "cyan_stained_glass_pane light_blue_stained_glass_pane blue_stained_glass_pane purple_stained_glass_pane magenta_stained_glass_pane " +
  "pink_stained_glass_pane white_stained_glass light_gray_stained_glass gray_stained_glass black_stained_glass brown_stained_glass red_stained_glass " +
  "orange_stained_glass yellow_stained_glass lime_stained_glass green_stained_glass cyan_stained_glass light_blue_stained_glass blue_stained_glass " +
  "purple_stained_glass magenta_stained_glass pink_stained_glass stone_bricks stone_brick_stairs stone_brick_slab stone_brick_wall stonecutter stone " +
  "stone_stairs stone_slab stripped_acacia_log stripped_acacia_wood stripped_bamboo_block stripped_birch_log stripped_birch_wood stripped_cherry_log " +
  "stripped_cherry_wood stripped_crimson_hyphae stripped_dark_oak_log stripped_dark_oak_wood stripped_jungle_log stripped_jungle_wood " +
  "stripped_mangrove_log stripped_mangrove_wood stripped_oak_log stripped_oak_wood stripped_pale_oak_log stripped_pale_oak_wood stripped_spruce_log " +
  "stripped_spruce_wood stripped_warped_hyphae sugar_cane sunflower suspicious_gravel suspicious_sand tall_dry_grass tall_grass terracotta " +
  "white_terracotta light_gray_terracotta gray_terracotta black_terracotta brown_terracotta red_terracotta orange_terracotta yellow_terracotta " +
  "lime_terracotta green_terracotta cyan_terracotta light_blue_terracotta blue_terracotta purple_terracotta magenta_terracotta pink_terracotta " +
  "tinted_glass tnt torchflower torch tube_coral_block tube_coral_fan tube_coral tuff_bricks tuff_brick_stairs tuff_brick_slab tuff_brick_wall tuff " +
  "tuff_stairs tuff_slab tuff_wall twisting_vines verdant_froglight warped_fungus warped_nylium warped_roots warped_shelf warped_wart_block warped_planks " +
  "warped_hyphae warped_stairs warped_slab warped_fence warped_fence_gate warped_door warped_trapdoor waxed_chiseled_copper waxed_copper_block " +
  "waxed_copper_bulb waxed_copper_chain waxed_copper_grate waxed_copper_lantern waxed_copper_door waxed_copper_trapdoor waxed_copper_bars " +
  "waxed_cut_copper waxed_cut_copper_stairs waxed_cut_copper_slab waxed_exposed_chiseled_copper waxed_exposed_copper_bulb waxed_exposed_copper_chain " +
  "waxed_exposed_copper_grate waxed_exposed_copper_lantern waxed_exposed_copper waxed_exposed_copper_door waxed_exposed_copper_trapdoor " +
  "waxed_exposed_copper_bars waxed_exposed_cut_copper waxed_exposed_cut_copper_stairs waxed_exposed_cut_copper_slab waxed_oxidized_chiseled_copper " +
  "waxed_oxidized_copper_bulb waxed_oxidized_copper_chain waxed_oxidized_copper_grate waxed_oxidized_copper_lantern waxed_oxidized_copper " +
  "waxed_oxidized_copper_door waxed_oxidized_copper_trapdoor waxed_oxidized_copper_bars waxed_oxidized_cut_copper waxed_oxidized_cut_copper_stairs " +
  "waxed_oxidized_cut_copper_slab waxed_weathered_chiseled_copper waxed_weathered_copper_bulb waxed_weathered_copper_chain waxed_weathered_copper_grate " +
  "waxed_weathered_copper_lantern waxed_weathered_copper waxed_weathered_copper_door waxed_weathered_copper_trapdoor waxed_weathered_copper_bars " +
  "waxed_weathered_cut_copper waxed_weathered_cut_copper_stairs waxed_weathered_cut_copper_slab weathered_chiseled_copper weathered_copper_bulb " +
  "weathered_copper_chain weathered_copper_grate weathered_copper_lantern weathered_copper weathered_copper_door weathered_copper_trapdoor " +
  "weathered_copper_bars weathered_cut_copper weathered_cut_copper_stairs weathered_cut_copper_slab weeping_vines wet_sponge white_tulip wildflowers " +
  "wither_rose white_wool light_gray_wool gray_wool black_wool brown_wool red_wool orange_wool yellow_wool lime_wool green_wool cyan_wool light_blue_wool " +
  "blue_wool purple_wool magenta_wool pink_wool " +
  // What does something in the game and only stands here; what grows, full grown; what holds something.
  "ender_chest trapped_chest purple_shulker_box spawner trial_spawner vault sculk_sensor calibrated_sculk_sensor sculk_shrieker sculk_catalyst sculk_vein vine " +
  "glow_lichen resin_clump creaking_heart command_block chain_command_block repeating_command_block structure_block jigsaw reinforced_deepslate " +
  "powder_snow budding_amethyst water_cauldron lava_cauldron powder_snow_cauldron wheat carrots potatoes beetroots sweet_berry_bush cocoa melon_stem " +
  "pumpkin_stem torchflower_crop turtle_egg sniffer_egg frogspawn dried_ghast fire soul_fire lava nether_portal redstone_wire " +
  "white_candle_cake light_gray_candle_cake gray_candle_cake black_candle_cake brown_candle_cake red_candle_cake orange_candle_cake yellow_candle_cake " +
  "lime_candle_cake green_candle_cake cyan_candle_cake light_blue_candle_cake blue_candle_cake purple_candle_cake magenta_candle_cake pink_candle_cake " +
  // Redstone-looking things: they stand as the game draws them and do nothing, as everything on this island.
  "crimson_stem warped_stem stripped_crimson_stem stripped_warped_stem mushroom_stem water scaffolding lever stone_button polished_blackstone_button oak_button spruce_button birch_button jungle_button acacia_button dark_oak_button mangrove_button cherry_button pale_oak_button bamboo_button crimson_button warped_button stone_pressure_plate polished_blackstone_pressure_plate light_weighted_pressure_plate heavy_weighted_pressure_plate oak_pressure_plate spruce_pressure_plate birch_pressure_plate jungle_pressure_plate acacia_pressure_plate dark_oak_pressure_plate mangrove_pressure_plate cherry_pressure_plate pale_oak_pressure_plate bamboo_pressure_plate crimson_pressure_plate warped_pressure_plate repeater comparator redstone_torch observer piston sticky_piston dispenser dropper crafter hopper target daylight_detector rail powered_rail detector_rail activator_rail tripwire_hook lightning_rod exposed_lightning_rod weathered_lightning_rod oxidized_lightning_rod waxed_lightning_rod waxed_exposed_lightning_rod waxed_weathered_lightning_rod waxed_oxidized_lightning_rod " +
  // What came into the game after 1.21.10 (its files: work/fetch-minecraft-assets.py), and what looks like something else in it.
  "poplar_planks poplar_log poplar_wood poplar_stairs poplar_slab poplar_fence poplar_fence_gate poplar_door " +
  "poplar_trapdoor poplar_button poplar_pressure_plate poplar_shelf poplar_sapling stripped_poplar_log " +
  "stripped_poplar_wood red_poplar_leaves orange_poplar_leaves yellow_poplar_leaves potted_poplar_sapling cinnabar " +
  "cinnabar_stairs cinnabar_slab cinnabar_wall polished_cinnabar polished_cinnabar_stairs polished_cinnabar_slab " +
  "polished_cinnabar_wall cinnabar_bricks cinnabar_brick_stairs cinnabar_brick_slab cinnabar_brick_wall " +
  "chiseled_cinnabar sulfur sulfur_stairs sulfur_slab sulfur_wall polished_sulfur polished_sulfur_stairs " +
  "polished_sulfur_slab polished_sulfur_wall sulfur_bricks sulfur_brick_stairs sulfur_brick_slab sulfur_brick_wall " +
  "chiseled_sulfur potent_sulfur sulfur_spike golden_dandelion potted_golden_dandelion red_shrub shelf_mushroom " +
  "heavy_core tripwire infested_stone infested_cobblestone infested_stone_bricks infested_mossy_stone_bricks " +
  "infested_cracked_stone_bricks infested_chiseled_stone_bricks infested_deepslate petrified_oak_slab test_block " +
  "test_instance_block"
).split(" ").concat(["concrete", "wool"].flatMap((stuff) => ["stairs", "slab"].flatMap((shape) => "white light_gray gray black brown red orange yellow lime green cyan light_blue blue purple magenta pink".split(" ").map((c) => `${c}_${stuff}_${shape}`))));
const FURNITURE = (
  "andon andon_mat armor_stand armor_stand_bare ball_gold ball_red ball_white barber_chair bell_frame boards_carpet boards_wa_carpet bonsai bonsai_mat " +
  "bowl brush_rack byobu_panel cake_layer candy candy_stick chabudai_cups chabudai_cups_mat chabudai_ink_mat chabudai_paper_mat chabudai_tea " +
  "chabudai_tea_mat chochin_red chochin_white coin_box counter_lattice cup cup_basin cup_book cup_bottles cup_brushes cup_combs cup_dyes_a cup_dyes_b " +
  "cup_dyes_c cup_film_cans cup_manga cup_manga_mat cup_mine_map cup_popcorn cup_popcorn_mat cup_spots cup_tea cup_toolbox cup_towels cup_umbrellas " +
  "cup_vase cup_wa_cake cup_wa_drip cup_wa_geta cup_wa_ink cup_wa_ink_low cup_wa_kettles cup_wa_ledger cup_wa_ledger_low cup_wa_mikan cup_wa_mikan_low " +
  "cup_wa_mill cup_wa_rolled cup_wa_rolled_low cup_wa_set cup_wa_set_low cup_wa_siphon cup_wa_tea cup_wa_tea_low cup_wires cushion_cinema " +
  "cushion_cinema_low cushion_indigo cushion_indigo_mat cushion_moss cushion_moss_mat cushion_ochre cushion_ochre_mat cushion_plum cushion_plum_mat " +
  "cushion_rust cushion_rust_mat cushion_teal cushion_teal_mat cushion_wa_green cushion_wa_indigo cushion_wa_indigo_low cushion_wa_ochre " +
  "cushion_wa_ochre_low cushion_wa_red cushion_wa_red_low daruma daruma_wish deer easel ema_a ema_b ema_c ema_d fish fox_statue futon_foot futon_head " +
  "gift_blue gift_gold gift_green gift_red gift_white globe head_creeper head_pumpkin icicle_long icicle_short kotatsu_bare kotatsu_fruit kotatsu_snacks " +
  "kotatsu_tea kotatsu_wa_red manga_a manga_b manga_c manga_d mask_demon mask_fox mask_old mine_barrow mine_bench mine_boxes mine_crate_gold " +
  "mine_crate_iron mine_crate_tnt mine_helmets mine_lamp mine_pipe mine_plunger mine_sacks mine_shelf mine_stool mine_stove mine_table mine_timber " +
  "mine_tools mine_tub_coal mine_tub_gems mine_tub_gold onsen_bucket onsen_buckets onsen_geta onsen_geta_red onsen_noren_left onsen_noren_right " +
  "onsen_ropes onsen_shelf onsen_shishi_down onsen_shishi_up onsen_towels onsen_umbrella party_cake pickaxes present_gold present_green present_red ranma " +
  "rug_blue rug_red sack scratcher shoe_shelf shoji_screen shoji_screen_foot shoji_wall stool taiko taiko_mat tansu_doors tansu_drawers tatami_carpet " +
  "tatami_wa_carpet tatami_wa_deck tatami_wa_half_carpet tatami_wa_half_deck toro_head toro_low towel_rail vat_indigo vat_plum vat_rust vat_teal " +
  "wa_alcove wa_alcove_cherry wa_andon wa_andon_low wa_bar wa_barbell wa_bokken wa_bonsai wa_bonsai_low wa_broom wa_camera wa_cart wa_cask " +
  "wa_chochin_dusk wa_chochin_moon wa_chochin_paper wa_chochin_red wa_chochin_sconce wa_chochin_sun wa_clock_a wa_clock_b wa_clock_c wa_dumbbells " +
  "wa_geta_stone_carpet wa_horn_left wa_horn_right wa_kadomatsu wa_kamidana wa_kettle wa_kettlebells wa_koshi wa_koto wa_map wa_neko wa_neko_low wa_panel " +
  "wa_panel_light wa_paper_stage wa_post wa_projector wa_records_crate wa_reel wa_sack wa_sack_tied wa_shelf_books wa_shelf_cups wa_shelf_jars " +
  "wa_shelf_letters wa_shelf_records_a wa_shelf_records_b wa_shelf_records_c wa_shelf_tins wa_shoji wa_shoji_box wa_shoji_lit wa_shoji_lit_round " +
  "wa_shutter wa_speaker wa_speaker_top wa_stool wa_table wa_table_end wa_table_mid wa_taiko wa_tansu wa_tansu_low wa_toko wa_tools wa_toro wa_tsukubai " +
  "wa_turntable wa_vase_cherry wa_vase_cherry_low wa_vase_pine wa_vending_cream_low wa_vending_cream_top wa_vending_green_low wa_vending_green_top " +
  "wa_vending_popcorn_low wa_vending_popcorn_top wa_vending_red_low wa_vending_red_top wa_window wa_window_moon wa_window_old wishing_well wreath"
).split(" ");
const WORDS = (
  "poplar=//тополевый;cinnabar=киноварь/f/киноварный;sulfur=сера/f/серный;potent=//активный;spike=шип/m;golden=//золотой;shrub=куст/m;shelf_mushroom=трутовик/m;infested=//заражённый;petrified=//окаменевший;" +
  "button=кнопка/f;pressure_plate=нажимная плита/f;lever=рычаг/m;stem=стебель/m;mushroom_stem=ножка гриба/f;water=вода/f;" +
  "scaffolding=подмостки/p;repeater=повторитель/m;comparator=компаратор/m;observer=наблюдатель/m;piston=поршень/m;sticky=//липкий;" +
  "dispenser=раздатчик/m;dropper=выбрасыватель/m;crafter=автокрафтер/m;hopper=воронка/f;target=мишень/f;" +
  "daylight_detector=датчик дневного света/m;rail=рельсы/p;powered_rail=энергорельсы/p;detector_rail=нажимные рельсы/p;" +
  "activator_rail=активирующие рельсы/p;tripwire_hook=крюк/m;lightning_rod=громоотвод/m;light_weighted=//лёгкий;heavy_weighted=//тяжёлый;" +
  "fence_gate=калитка/f;crafting_table=верстак/m;light_blue=//голубой;light_gray=//светло-серый;jack_o_lantern=светильник Джека/m;" +
  "lily_of_the_valley=ландыш/m;lily_pad=кувшинка/f;sea_lantern=морской фонарь/m;note_block=нотный блок/m;end_stone=эндерняк/m;" +
  "end_stone_bricks=кирпичи из эндерняка/p;end_stone_brick=//+из эндерняка;end_rod=стержень Края/m;end_portal_frame=рамка портала Края/f;" +
  "sugar_cane=сахарный тростник/m;oxeye_daisy=нивяник/m;azure_bluet=хаустония/f;blast_furnace=плавильная печь/f;brewing_stand=варочная стойка/f;" +
  "cartography_table=стол картографа/m;fletching_table=стол лучника/m;smithing_table=стол кузнеца/m;enchanting_table=стол зачарований/m;" +
  "respawn_anchor=якорь возрождения/m;spore_blossom=спороцвет/m;pointed_dripstone=сталактит/m;leaf_litter=опавшие листья/p;dirt_path=тропинка/f;" +
  "item_frame=рамка/f;glow_item_frame=светящаяся рамка/f;armor_stand=стойка для брони/f;bee_nest=пчелиное гнездо/n;dragon_egg=яйцо дракона/n;" +
  "slime_block=блок слизи/m;honey_block=блок мёда/m;honeycomb_block=блок сот/m;bone_block=костный блок/m;hay_block=сноп сена/m;" +
  "sea_pickle=морской огурец/m;short_grass=трава/f;tall_grass=высокая трава/f;short_dry_grass=сухая трава/f;tall_dry_grass=высокая сухая трава/f;" +
  "barber_chair=кресло парикмахера/n;coin_box=копилка/f;wishing_well=колодец желаний/m;shoe_shelf=обувница/f;towel_rail=полотенцесушитель/m;" +
  "pitcher_plant=кувшиночник/m;mangrove_propagule=росток мангра/m;wither_rose=роза иссушения/f;ancient_debris=древние обломки/p;" +
  "crying_obsidian=плачущий обсидиан/m;magma_block=блок магмы/m;nether_wart_block=блок незерского нароста/m;warped_wart_block=блок искажённого нароста/m;" +
  "heavy_core=тяжёлое ядро/n;big_dripleaf=большой каплелист/m;small_dripleaf=малый каплелист/m;snow_block=снежный блок/m;packed_ice=плотный лёд/m;" +
  "blue_ice=синий лёд/m;packed_mud=утрамбованная грязь/f;concrete_powder=сухой бетон/m;nether_bricks=незерские кирпичи/p;" +
  "nether_brick=//+из незерского кирпича;red_nether_bricks=красные незерские кирпичи/p;red_nether_brick=//+из красного незерского кирпича;" +
  "nether_gold_ore=незерская золотая руда/f;nether_quartz_ore=незерская кварцевая руда/f;quartz_block=кварцевый блок/m;quartz_bricks=кварцевые кирпичи/p;" +
  "quartz_pillar=кварцевая колонна/f;purpur_block=пурпурный блок/m;purpur_pillar=пурпурная колонна/f;lapis_block=лазуритовый блок/m;" +
  "redstone_block=блок редстоуна/m;redstone_lamp=лампа на редстоуне/f;redstone_ore=редстоуновая руда/f;coal_block=угольный блок/m;" +
  "iron_block=железный блок/m;gold_block=золотой блок/m;diamond_block=алмазный блок/m;emerald_block=изумрудный блок/m;netherite_block=незеритовый блок/m;" +
  "copper_block=медный блок/m;raw_iron_block=блок сырого железа/m;raw_copper_block=блок сырой меди/m;raw_gold_block=блок сырого золота/m;" +
  "amethyst_block=аметистовый блок/m;amethyst_cluster=аметистовая друза/f;dried_kelp_block=блок сушёной ламинарии/m;melon=арбуз/m;pumpkin=тыква/f;" +
  "carved_pumpkin=вырезанная тыква/f;flower_pot=цветочный горшок/m;cave_vines=пещерные лозы/p;twisting_vines=вьющиеся лозы/p;" +
  "weeping_vines=плакучие лозы/p;firefly_bush=куст светлячков/m;rose_bush=розовый куст/m;sweet_berry=//+сладкой ягоды;chorus_flower=цветок хоруса/m;" +
  "chorus_plant=растение хоруса/n;nether_sprouts=незерские ростки/p;torchflower=факелоцвет/m;cactus_flower=цветок кактуса/m;moss_block=блок мха/m;" +
  "pale_moss_block=блок бледного мха/m;moss_carpet=ковёр мха/m;pale_moss_carpet=ковёр бледного мха/m;pale_hanging_moss=бледный висячий мох/m;" +
  "sculk=скалк/m;soul_sand=песок душ/m;soul_soil=почва душ/f;soul_lantern=фонарь душ/m;soul_campfire=костёр душ/m;soul_torch=факел душ/m;" +
  "resin_block=блок смолы/m;resin_bricks=смоляные кирпичи/p;resin_brick=//+из смоляного кирпича;mud_bricks=кирпичи из грязи/p;" +
  "mud_brick=//+из кирпичей из грязи;tnt=динамит/m;dead_bush=сухой куст/m;open_eyeblossom=раскрытый глазоцвет/m;closed_eyeblossom=закрытый глазоцвет/m;" +
  "copper_bulb=медная лампа/f;heavy_core=тяжёлое ядро/n;chiseled_bookshelf=резная книжная полка/f;jukebox=проигрыватель/m;lodestone=магнетит/m;" +
  "acacia=//акациевый;alcove=ниша/f;allium=лук/m;amethyst=//аметистовый;anchor=якорь/m;ancient=//древний;andesite=андезит/m/андезитовый;andon=андон/m;" +
  "anvil=наковальня/f;armor=доспехи/p;azalea=азалия/f/азалиевый;ball=шар/m;bamboo=бамбук/m/бамбуковый;bar=барная стойка/f;barbell=штанга/f;" +
  "barber=//+парикмахера;bare=//пустой;barrel=бочка/f;barrow=тачка/f/+-тачка;bars=прутья/p;basalt=базальт/m;basin=таз/m/+с тазом;beacon=маяк/m;" +
  "bedrock=бедрок/m;bee=//пчелиный;beehive=улей/m;bell=колокол/m/+колокола;bench=скамья/f/+-скамья;big=//большой;birch=//берёзовый;black=//чёрный;" +
  "blackstone=чернит/m/чернитовый;blast=//плавильный;block=блок/m;blossom=цветение/n;blue=//синий;bluet=хаустония/f;boards=дощатый настил/m;" +
  "bokken=боккэн/m;bone=//костный;bonsai=бонсай/m;book=книга/f/+с книгой;books=книги/p/+с книгами;bookshelf=книжная полка/f;bottles=бутылки/p;" +
  "bowl=миска/f;box=ящик/m/+-ящик;boxes=ящики/p/+с ящиками;brain=//мозговой;brick=//кирпичный;bricks=кирпичи/p;broom=метла/f;brown=//коричневый;" +
  "brush=кисть/f;brushes=кисти/p;bubble=//пузырчатый;bucket=ведро/n/+с ведром;buckets=вёдра/p/+с вёдрами;bud=росток/m;bulb=лампа/f;bush=куст/m;" +
  "byobu=ширма бёбу/f;cactus=кактус/m/+кактуса;cake=торт/m/+с тортом;calcite=кальцит/m;camera=камера/f;campfire=костёр/m;candle=свеча/f/+со свечой;" +
  "candy=конфета/f;cane=тростник/m;cans=//+с банками;carpet=ковёр/m/+-ковёр;cart=тележка/f;cartography=//+картографа;carved=//вырезанный;cask=бочонок/m;" +
  "cauldron=котёл/m;cave=//пещерный;chabudai=столик тябудай/m;chain=цепь/f;chair=//+-кресло;cherry=//вишнёвый;chipped=//надколотый;chiseled=//резной;" +
  "chochin=фонарик/m;chorus=//+хоруса;cinema=//+из кинозала;clay=глина/f;clock=часы/p;closed=//закрытый;cluster=друза/f;coal=//угольный;" +
  "coarse=//каменистый;cobbled=//колотый;cobblestone=булыжник/m/булыжный;cobweb=паутина/f;coin=монета/f;combs=гребни/p;composter=компостер/m;" +
  "concrete=бетон/m/бетонный;copper=медь/f/медный;coral=коралл/m/коралловый;core=ядро/n;cornflower=василёк/m;counter=прилавок/m;cracked=//потрескавшийся;" +
  "crafting=//+для крафта;crate=//+-ящик;cream=//кремовый;creeper=//+крипера;crimson=//багровый;crying=//плачущий;cups=//+с чашками;cushion=подушка/f;" +
  "cut=//резаный;cyan=//бирюзовый;daisy=ромашка/f;damaged=//повреждённый;dandelion=одуванчик/m;dark=//тёмный;daruma=дарума/f;dead=//мёртвый;" +
  "debris=обломки/p;deck=//+настил;deepslate=глубинный сланец/m/+из глубинного сланца;deer=олень/m;demon=//+демона;diamond=//алмазный;" +
  "diorite=диорит/m/диоритовый;dirt=земля/f/земляной;door=дверь/f;doors=//+с дверцами;down=//+вниз;dragon=//+дракона;drawers=//+с ящиками;dried=//сушёный;" +
  "drip=пуровер/m;dripleaf=каплелист/m;dripstone=натёчный камень/m/+из натёчного камня;dry=//сухой;dumbbells=гантели/p;dusk=//+сумерки;" +
  "dyes=красители/p/+с красителями;easel=мольберт/m;egg=яйцо/n;ema=табличка эма/f;emerald=//изумрудный;enchanting=//+зачарований;end=//+Края;" +
  "exposed=//потемневший;eyeblossom=глазоцвет/m;fan=веер/m/+-веер;farmland=грядка/f;fence=забор/m/+забора;fern=папоротник/m;film=плёнка/f;fire=//огненный;" +
  "firefly=//+светлячков;fish=рыба/f;fletching=//+лучника;flower=цветок/m/цветочный;flowering=//цветущий;foot=//+(изножье);fox=лиса/f/+-лиса;" +
  "frame=рамка/f/+рамы;froglight=жабосвет/m;fruit=//+с фруктами;fungus=гриб/m;furnace=печь/f;futon=футон/m;gate=калитка/f;gems=//+с самоцветами;" +
  "geta=гэта/p/+гэта;gift=подарок/m;gilded=//позолоченный;glass=стекло/n/стеклянный;glazed=//глазурованный;globe=глобус/m;glow=//светящийся;" +
  "glowstone=светокамень/m;gold=золото/n/золотой;granite=гранит/m/гранитный;grass=трава/f/травяной;grate=сетка/f;gravel=гравий/m;gray=//серый;" +
  "green=//зелёный;grindstone=точило/n;half=//+половина;hanging=//висячий;hay=//+сена;head=голова/f/+(изголовье);heavy=//тяжёлый;helmets=//+с касками;" +
  "honey=//медовый;honeycomb=//+сот;horn=рог/m/роговой;hyphae=гифы/p;ice=лёд/m;icicle=сосулька/f;indigo=//+цвета индиго;ink=тушь/f/+с тушью;" +
  "iron=//железный;item=//+для предметов;jack=//+Джека;jars=//+с банками;jungle=//тропический;kadomatsu=кадомацу/n;kamidana=полка камидана/f;" +
  "kelp=ламинария/f/+ламинарии;kettle=чайник/m;kettlebells=гири/p;kettles=чайники/p;koshi=решётка коси/f;kotatsu=котацу/n;koto=кото/n;ladder=лестница/f;" +
  "lamp=лампа/f/+с лампой;lantern=фонарь/m;lapis=//лазуритовый;large=//большой;lattice=//решётчатый;layer=//+слой;leaf=//лиственный;leaves=листва/f;" +
  "lectern=кафедра/f;ledger=книга учёта/f;left=//левый;letters=//+с письмами;light=//светлый;lilac=сирень/f;lily=//+лилии;lime=//лаймовый;lit=//горящий;" +
  "litter=подстилка/f;log=бревно/n;long=//длинный;loom=ткацкий станок/m;low=//низкий;magenta=//пурпурный;magma=//+магмы;manga=манга/f;" +
  "mangrove=//мангровый;map=карта/f/+с картой;mask=маска/f;mat=//+на циновке;medium=//средний;mid=//+(середина);mikan=мандарины/p;mill=кофемолка/f;" +
  "moon=//+луна;mosaic=мозаика/f/мозаичный;moss=мох/m/моховой;mossy=//замшелый;mud=грязь/f/+из грязи;muddy=//грязный;mushroom=гриб/m/грибной;" +
  "mycelium=мицелий/m;neko=манэки-нэко/m;nest=гнездо/n;nether=//незерский;netherite=//незеритовый;netherrack=незерак/m;noren=//+норэн;note=//нотный;" +
  "nylium=нилий/m;o=//;oak=//дубовый;obsidian=обсидиан/m;ochre=//охристый;of=//;old=//старый;onsen=онсэн/m;open=//открытый;orange=//оранжевый;" +
  "orchid=орхидея/f;ore=руда/f;oxeye=//;oxidized=//окисленный;packed=//плотный;pad=//;pale=//бледный;pane=панель/f;panel=панель/f/+-панель;" +
  "paper=бумага/f/бумажный;party=//праздничный;path=тропа/f;pearlescent=//перламутровый;peony=пион/m;petals=лепестки/p;pickaxes=кирки/p;pickle=огурец/m;" +
  "pillar=колонна/f;pine=//+с сосной;pink=//розовый;pipe=//+с трубой;pitcher=//;planks=доски/p;plant=растение/n;plum=//сливовый;plunger=//+с детонатором;" +
  "podzol=подзол/m;pointed=//острый;polished=//полированный;popcorn=попкорн/m/+с попкорном;poppy=мак/m;portal=//+портала;post=столб/m;pot=горшок/m;" +
  "potted=//+в горшке;powder=//сухой;present=подарок/m;prismarine=призмарин/m/призмариновый;projector=проектор/m;propagule=росток/m;" +
  "pumpkin=тыква/f/тыквенный;purple=//фиолетовый;purpur=//пурпурный;quartz=кварц/m/кварцевый;rack=//+-стойка;ranma=рамма/f;raw=//сырой;" +
  "records=пластинки/p/+с пластинками;red=//красный;redstone=//редстоуновый;reel=катушка/f;resin=//смоляной;respawn=//+возрождения;right=//правый;" +
  "rod=стержень/m;rolled=свиток/m;rooted=//корнистый;roots=корни/p;ropes=//+с верёвками;rose=роза/f;round=//круглый;rug=коврик/m;rust=//ржавый;" +
  "sack=мешок/m;sacks=//+с мешками;sand=песок/m;sandstone=песчаник/m/песчаниковый;sapling=саженец/m;sconce=//настенный;scratcher=когтеточка/f;" +
  "screen=//+-ширма;sculk=скалк/m;sea=//морской;seagrass=морская трава/f;set=набор/m;shelf=полка/f/+-полка;shishi=//+сиси;shoe=обувь/f;shoji=сёдзи/n;" +
  "short=//низкий;shroomlight=грибосвет/m;shutter=ставни/p;siphon=сифон/m;slab=плита/f;slime=//+слизи;small=//малый;smithing=//+кузнеца;" +
  "smoker=коптильня/f;smooth=//гладкий;snacks=//+с закусками;snow=снег/m/снежный;soil=почва/f;soul=//+душ;speaker=колонка/f;sponge=губка/f;spore=//;" +
  "spots=пятна/p;sprouts=ростки/p;spruce=//еловый;stage=//+для сцены;stained=//окрашенный;stairs=ступени/p;stand=стойка/f/+-стойка;statue=//+-статуя;" +
  "stick=//+на палочке;stone=камень/m/каменный;stonecutter=камнерез/m;stool=табурет/m/+-табурет;stove=//+-печка;stripped=//обтёсанный;sugar=//сахарный;" +
  "sun=//+солнце;sunflower=подсолнух/m;suspicious=//подозрительный;table=стол/m/+-стол;taiko=барабан тайко/m;tall=//высокий;tansu=комод тансу/m;" +
  "tatami=татами/n;tea=чай/m/+с чаем;teal=//сине-зелёный;terracotta=терракота/f;the=//;tied=//завязанный;tile=//+из плитки;tiles=плитка/f;timber=//+-брус;" +
  "tins=//+с жестянками;tinted=//тонированный;tnt=динамит/m/+с динамитом;toko=ниша токонома/f;toolbox=ящик с инструментами/m;" +
  "tools=инструменты/p/+с инструментами;top=//+(верх);torch=факел/m;toro=фонарь торо/m;towel=полотенце/n;towels=полотенца/p/+с полотенцами;trapdoor=люк/m;" +
  "tsukubai=цукубаи/n;tub=//+-кадка;tube=//трубчатый;tuff=туф/m/туфовый;tulip=тюльпан/m;turntable=проигрыватель/m;twisting=//вьющийся;umbrella=//+-зонт;" +
  "umbrellas=зонты/p;up=//+вверх;valley=//;vase=ваза/f;vat=чан/m;vending=автомат/m;verdant=//зелёный;vines=лозы/p;wall=стена/f/+-стена;" +
  "warped=//искажённый;wart=нарост/m/+нароста;waxed=//вощёный;weathered=//выветренный;weeping=//плакучий;well=//;wet=//мокрый;white=//белый;" +
  "wildflowers=полевые цветы/p;window=окно/n;wires=провода/p;wish=//+желаний;wishing=колодец желаний/m;wither=//+иссушения;wood=древесина/f;wool=шерсть/f/шерстяной;" +
  "wreath=венок/m;yellow=//жёлтый;a=//+A;b=//+B;c=//+C;d=//+D;lily=//;pale_oak=//+из бледного дуба;dark_oak=//+из тёмного дуба;wa=//;cup=//"
);

// "word=noun/gender/modifier": the noun when the word names the thing, the masculine adjective when it says what kind;
// "+..." stands after the noun as it is ("в горшке"), "+-..." is joined to it ("Татами-ковёр").
const DICTIONARY = new Map(WORDS.split(";").filter(Boolean).map((entry) => { const [key, rest] = entry.split("="); const [noun, gender, modifier] = rest.split("/"); return [key, { noun, gender, modifier }]; }));
const LONGEST = Math.max(...[...DICTIONARY.keys()].map((key) => key.split("_").length));
const SETS = new Set(["wa", "cup", "mine", "onsen"]); // the furniture's own prefixes: what set a thing is from, not what it is

const ENDINGS = { f: ["ая", "яя", "ая"], n: ["ое", "ее", "ое"], p: ["ые", "ие", "ие"] }; // after a hard, a soft, a к/г/х/ж/ш/щ/ч
function agree(adjective, gender) {
  if (!ENDINGS[gender]) return adjective;
  if (/ийся$/.test(adjective)) return adjective.slice(0, -4) + { f: "аяся", n: "ееся", p: "иеся" }[gender]; // "потрескавшийся"
  const at = adjective.lastIndexOf("-") + 1, word = adjective.slice(at), stem = word.slice(0, -2), end = word.slice(-2);
  if (!/^(ый|ий|ой)$/.test(end)) return adjective;
  if (gender === "n" && end === "ий" && /[жшщч]$/.test(stem)) return `${adjective.slice(0, at)}${stem}ее`; // "горящее", but "большое"
  const hush = /[кгхжшщч]$/.test(stem), kind = end === "ий" && !hush ? 1 : hush ? 2 : 0;
  return adjective.slice(0, at) + stem + ENDINGS[gender][kind];
}

// ---------- Things with models of their own (work/bundle-made.mjs, work/creatures.mjs), and a few of the map's, with their names ----------
const DYES = [
  ["white", "белый"], ["light_gray", "светло-серый"], ["gray", "серый"], ["black", "чёрный"], ["brown", "коричневый"], ["red", "красный"], ["orange", "оранжевый"], ["yellow", "жёлтый"],
  ["lime", "лаймовый"], ["green", "зелёный"], ["cyan", "бирюзовый"], ["light_blue", "голубой"], ["blue", "синий"], ["purple", "фиолетовый"], ["magenta", "пурпурный"], ["pink", "розовый"]
];
export const COLOURS = DYES.map(([name]) => name);
export const WOODS = ["oak", "spruce", "birch", "jungle", "acacia", "dark_oak", "mangrove", "cherry", "pale_oak", "poplar", "bamboo", "crimson", "warped"];
const words = (name) => name.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const big = (text) => text.replace(/^./, (a) => a.toUpperCase());
const OF = { oak: "из дуба", spruce: "из ели", birch: "из берёзы", jungle: "из тропического дерева", acacia: "из акации", dark_oak: "из тёмного дуба", mangrove: "из мангра", cherry: "из вишни", pale_oak: "из бледного дуба", poplar: "из тополя", bamboo: "из бамбука", crimson: "из багрового гриба", warped: "из искажённого гриба" };
// Of the map: "name|English|Russian".
const STREET = (
  "lucky_block|Lucky Block|Лаки-блок;bulb_white|White String Lights|Белая гирлянда;bulb_gold|Gold String Lights|Золотая гирлянда;bulb_red|Red String Lights|Красная гирлянда;" +
  "bulb_green|Green String Lights|Зелёная гирлянда;bulb_blue|Blue String Lights|Синяя гирлянда;bulb_pink|Pink String Lights|Розовая гирлянда;bulb_star|Star Lamp|Звезда на ёлку;" +
  "bulb_marquee_gold|Gold Marquee Bulb|Золотая лампа вывески;bulb_marquee_white|White Marquee Bulb|Белая лампа вывески;string_bamboo|Bamboo Pole|Бамбуковая жердь;string_rope|Straw Rope|Соломенная верёвка;" +
  "ny_snowman|Snowman|Снеговик;ny_kadomatsu|New Year Kadomatsu|Новогодний кадомацу;ny_kagami|Rice Cakes with a Mandarin|Моти с мандарином;ny_yukimi|Snow Lantern|Снежный фонарь;" +
  "ny_lit_lamp|Street Lamp|Уличная лампа;ny_postbox|Red Postbox|Красный почтовый ящик;ny_umbrella|Paper Umbrella|Бумажный зонт;ny_tub|Wooden Tub|Деревянная кадка;ny_usu|Rice Mortar|Ступа для риса;" +
  "ny_steamer|Rice Steamer|Пароварка для риса;ny_hokora|Small Shrine|Маленькое святилище;ny_kamakura|Snow Hut|Снежный домик;ny_keg_red|Red Sake Cask|Красная бочка саке;ny_keg_indigo|Blue Sake Cask|Синяя бочка саке;" +
  "ny_keg_pine|Green Sake Cask|Зелёная бочка саке;ny_bench_left|Bench, Left End|Скамья, левый край;ny_bench_mid|Bench, Middle|Скамья, середина;ny_bench_right|Bench, Right End|Скамья, правый край;" +
  "ny_fence|Bamboo Fence|Бамбуковая ограда;ny_fence_post|Bamboo Fence Post|Столб бамбуковой ограды;ny_petals_a_deep_carpet|Fallen Petals|Опавшие лепестки;ny_stones_carpet|Stepping Stones|Садовые камни;" +
  "torii_foot|Torii, Foot|Тории, основание;torii_post|Torii, Post|Тории, столб;torii_tie|Torii, Lower Beam|Тории, нижняя балка;torii_tie_left|Torii, Lower Beam, Left|Тории, нижняя балка, слева;" +
  "torii_tie_right|Torii, Lower Beam, Right|Тории, нижняя балка, справа;torii_tie_post|Torii, Post with a Beam|Тории, столб с балкой;torii_top|Torii, Top|Тории, верх;torii_top_left|Torii, Top, Left|Тории, верх, слева;" +
  "torii_top_right|Torii, Top, Right|Тории, верх, справа;cloth_red|Red Tablecloth|Красная скатерть;cloth_white|White Tablecloth|Белая скатерть;cloth_wa_chair|Low Armchair|Низкое кресло;" +
  "cloth_banner_flag|Festival Flag|Праздничный флаг;cloth_banner_short_indigo|Short Blue Curtain|Короткая синяя занавеска;cloth_banner_short_red|Short Red Curtain|Короткая красная занавеска;" +
  "cloth_banner_short_green|Short Green Curtain|Короткая зелёная занавеска;cloth_banner_short_ochre|Short Ochre Curtain|Короткая охристая занавеска;cloth_banner_noren_cream|Cream Noren|Кремовый норэн;" +
  "cloth_banner_noren_indigo|Blue Noren|Синий норэн;cloth_banner_curtain_rust|Rust Curtain|Ржавая штора;cloth_banner_curtain_green|Green Curtain|Зелёная штора;cloth_banner_curtain_black|Black Curtain|Чёрная штора;" +
  "cloth_banner_scroll_mountain|Scroll with a Mountain|Свиток с горой;cloth_banner_scroll_branch|Scroll with a Branch|Свиток с веткой;noren_wa_indigo_banner|Indigo Doorway Curtain|Норэн цвета индиго;" +
  "noren_wa_red_banner|Red Doorway Curtain|Красный норэн;noren_wa_green_banner|Green Doorway Curtain|Зелёный норэн;noren_wa_brown_banner|Brown Doorway Curtain|Коричневый норэн;noren_wa_rope_banner|Rope Curtain|Занавеска из верёвок;" +
  "noren_wa_indigo_paw_banner|Doorway Curtain with a Paw|Норэн с лапкой;scroll_wa_cat_banner|Scroll with a Cat|Свиток с котом;scroll_wa_enso_banner|Scroll with a Circle|Свиток с кругом;scroll_wa_pine_banner|Scroll with a Pine|Свиток с сосной;" +
  "scroll_wa_blank_banner|Blank Scroll|Пустой свиток;string_print_wave|Print with a Wave|Гравюра с волной;string_print_mountain|Print with a Mountain|Гравюра с горой;string_print_crane|Print with a Crane|Гравюра с журавлём;" +
  "string_print_sketch|Sketch on a String|Набросок на верёвке;screen_code|Monitor with Code|Монитор с кодом;screen_site|Monitor with a Website|Монитор с сайтом;screen_table|Monitor with a Table|Монитор с таблицей;" +
  "mirror_left|Mirror, Left|Зеркало, слева;mirror_mid|Mirror, Middle|Зеркало, середина;mirror_right|Mirror, Right|Зеркало, справа;scroll_rack|Scroll Rack|Стойка со свитками;wa_board_cat|Board with a Cat|Доска с котом;" +
  "savanna_grass_8|Low Savanna Ground|Низкая земля саванны;savanna_grass_8_tall|Savanna Ground with Grass|Земля саванны с травой;savanna_grass_9_red|Savanna Ground with Flowers|Земля саванны с цветами;" +
  "savanna_grass_7_bush|Savanna Ground with a Bush|Земля саванны с кустом;savanna_rock_8|Savanna Rock|Камень саванны;savanna_mud_3_reeds|Mud with Reeds|Грязь с тростником;savanna_dry_6_hearth|Hearth on Dry Ground|Очаг на сухой земле;" +
  "savanna_trunk|Acacia Trunk|Ствол маленькой акации;savanna_trunk_fork|Forked Trunk|Развилка ствола;savanna_crown|Acacia Crown|Крона маленькой акации"
).split(";").map((entry) => entry.split("|"));
// The furniture of the map whose names say little by themselves: "name|English|Russian".
const ROOM = (
  "armor_stand|Armor Stand with Elytra|Стойка для брони с элитрами;armor_stand_bare|Armor Stand|Стойка для брони;ball_gold|Gold Bauble|Золотой ёлочный шар;ball_red|Red Bauble|Красный ёлочный шар;ball_white|White Bauble|Белый ёлочный шар;barber_chair|Barber's Chair|Кресло парикмахера;" +
  "bell_frame|Bell in a Frame|Колокол в раме;boards_carpet|Floorboards|Половицы;boards_wa_carpet|Dark Floorboards|Тёмные половицы;bowl|Cat Bowl|Кошачья миска;brush_rack|Brush Rack|Стойка с кистями;byobu_panel|Folding Screen|Складная ширма;" +
  "cake_layer|Cake Tier|Ярус торта;candy_stick|White Pole|Белый столбик;chabudai_cups|Low Table with Cups|Столик тябудай с чашками;chabudai_ink_mat|Low Table with Ink (on tatami)|Столик тябудай с тушью (на татами);" +
  "chabudai_paper_mat|Low Table with Paper (on tatami)|Столик тябудай с бумагой (на татами);chabudai_tea|Low Table with Tea|Столик тябудай с чаем;counter_lattice|Counter with a Lattice|Прилавок с решёткой;cup|Paper Cup of Coffee|Стаканчик кофе;" +
  "cup_basin|Wash Basin|Таз;cup_book|Open Book|Книга;cup_bottles|Bottles|Бутылки;cup_brushes|Brushes|Кисти;cup_combs|Combs|Гребни;cup_dyes_a|Dyes 1|Красители 1;cup_dyes_b|Dyes 2|Красители 2;cup_dyes_c|Dyes 3|Красители 3;" +
  "cup_film_cans|Film Cans|Коробки с плёнкой;cup_manga|Pile of Manga|Стопка манги;cup_mine_map|Miner's Map|Карта шахтёра;cup_popcorn|Popcorn|Попкорн;cup_spots|Paint Spots|Пятна краски;cup_tea|Tea|Чай;cup_toolbox|Toolbox|Ящик с инструментами;" +
  "cup_towels|Towels|Полотенца;cup_umbrellas|Umbrella Stand|Подставка с зонтами;cup_vase|Vase|Ваза;cup_wa_cake|Slice of Cake|Кусочек торта;cup_wa_drip|Pour-Over Coffee|Пуровер;cup_wa_geta|Wooden Sandals|Гэта;cup_wa_ink|Ink and Brush|Тушь и кисть;" +
  "cup_wa_kettles|Kettles|Чайники;cup_wa_ledger|Account Book|Книга учёта;cup_wa_mikan|Mandarins|Мандарины;cup_wa_mill|Coffee Mill|Кофемолка;cup_wa_rolled|Rolled Paper|Свёрнутая бумага;cup_wa_set|Tea Set|Чайный набор;" +
  "cup_wa_siphon|Coffee Siphon|Кофейный сифон;cup_wa_tea|Cup of Tea|Чашка чая;cup_wires|Coils of Wire|Мотки провода;cushion_cinema|Cinema Seat|Кресло кинозала;daruma|Daruma|Дарума;daruma_wish|Daruma with One Eye|Дарума с одним глазом;" +
  "ema_a|Wish Tablet 1|Табличка эма 1;ema_b|Wish Tablet 2|Табличка эма 2;ema_c|Wish Tablet 3|Табличка эма 3;ema_d|Wish Tablet 4|Табличка эма 4;fish|Plate of Fish|Тарелка с рыбой;fox_statue|Stone Fox|Каменная лиса;" +
  "futon_foot|Futon|Футон;futon_head|Futon, Head|Футон, изголовье;head_creeper|Creeper Head|Голова крипера;head_pumpkin|Pumpkin Mask|Тыквенная маска;icicle_short|Short Icicles|Короткие сосульки;icicle_long|Long Icicles|Длинные сосульки;" +
  "kotatsu_bare|Kotatsu|Котацу;manga_a|Manga Shelf 1|Полка манги 1;manga_b|Manga Shelf 2|Полка манги 2;manga_c|Manga Shelf 3|Полка манги 3;manga_d|Manga Shelf 4|Полка манги 4;mask_fox|Fox Mask|Маска лисы;mine_barrow|Wheelbarrow|Тачка;" +
  "mine_bench|Workbench with Tools|Верстак с инструментами;mine_boxes|Stacked Boxes|Ящики друг на друге;mine_crate_gold|Crate of Gold|Ящик с золотом;mine_crate_iron|Crate of Iron|Ящик с железом;mine_crate_tnt|Crate of Dynamite|Ящик с динамитом;" +
  "mine_helmets|Miners' Helmets|Каски шахтёров;mine_lamp|Miner's Lamp|Шахтёрская лампа;mine_pipe|Pipe with a Valve|Труба с вентилем;mine_plunger|Detonator|Детонатор;mine_sacks|Sacks|Мешки;mine_shelf|Miners' Shelf|Полка шахтёров;" +
  "mine_stool|Rough Stool|Грубый табурет;mine_stove|Iron Stove|Железная печка;mine_table|Rough Table|Грубый стол;mine_timber|Stacked Timber|Штабель брёвен;mine_tools|Miners' Tools|Инструменты шахтёров;mine_tub_coal|Tub of Coal|Вагонетка с углём;" +
  "mine_tub_gems|Tub of Gems|Вагонетка с самоцветами;mine_tub_gold|Tub of Gold|Вагонетка с золотом;onsen_bucket|Bath Bucket|Ведёрко для бани;onsen_buckets|Bath Buckets|Ведёрки для бани;onsen_geta|Sandals by the Bath|Гэта у бани;" +
  "onsen_geta_red|Red Sandals|Красные гэта;onsen_noren_left|Bath Curtain, Left|Занавес бани, слева;onsen_noren_right|Bath Curtain, Right|Занавес бани, справа;onsen_ropes|Shrine Rope|Священная верёвка;onsen_shelf|Clothes Shelf|Полка для одежды;" +
  "onsen_shishi_down|Bamboo Fountain, Down|Бамбуковый фонтанчик, внизу;onsen_shishi_up|Bamboo Fountain, Up|Бамбуковый фонтанчик, вверху;onsen_towels|Bath Towels|Полотенца для бани;onsen_umbrella|Large Red Umbrella|Большой красный зонт;" +
  "pickaxes|Crossed Pickaxes|Скрещённые кирки;present_gold|Large Gold Present|Большой золотой подарок;present_green|Large Green Present|Большой зелёный подарок;present_red|Large Red Present|Большой красный подарок;ranma|Carved Transom|Резная фрамуга;" +
  "rug_blue|Blue Rug|Синий коврик;rug_red|Red Rug|Красный коврик;scratcher|Scratching Post|Когтеточка;shoji_screen|Paper Screen|Ширма сёдзи;shoji_screen_foot|Paper Screen, Lower Part|Ширма сёдзи, низ;shoji_wall|Paper Wall|Стена сёдзи;" +
  "tansu_doors|Cabinet with Doors|Комод с дверцами;tansu_drawers|Chest of Drawers|Комод с ящиками;tatami_carpet|Tatami|Татами;tatami_wa_carpet|Tatami, Light|Светлые татами;tatami_wa_deck|Tatami Block|Блок с татами;" +
  "tatami_wa_half_carpet|Half Tatami|Половина татами;tatami_wa_half_deck|Half Tatami Block|Блок с половиной татами;toro_head|Stone Lantern, Head|Каменный фонарь, верх;toro_low|Low Stone Lantern|Низкий каменный фонарь;towel_rail|Towel Rail|Вешалка для полотенец;" +
  "vat_indigo|Vat of Indigo Dye|Чан с краской индиго;vat_plum|Vat of Plum Dye|Чан со сливовой краской;vat_rust|Vat of Rust Dye|Чан с рыжей краской;vat_teal|Vat of Teal Dye|Чан с бирюзовой краской;wa_alcove|Alcove|Ниша в стене;" +
  "wa_alcove_cherry|Alcove with Cherry|Ниша с веткой вишни;wa_andon|Paper Floor Lamp|Бумажный светильник;wa_bar|Bar Counter|Барная стойка;wa_bokken|Wooden Sword|Деревянный меч;wa_camera|Film Camera|Кинокамера;wa_cart|Hand Cart|Ручная тележка;" +
  "wa_chochin_dusk|Paper Lantern, Dusk|Фонарик цвета заката;wa_chochin_moon|Paper Lantern with a Moon|Фонарик с луной;wa_chochin_red|Red Paper Lantern|Красный бумажный фонарик;wa_chochin_sun|Paper Lantern with a Sun|Фонарик с солнцем;" +
  "wa_clock_a|Clock, Top|Часы, верх;wa_clock_b|Clock, Middle|Часы, середина;wa_clock_c|Clock, Bottom|Часы, низ;wa_geta_stone_carpet|Shoe Stone with Sandals|Камень с гэта у входа;wa_horn_left|Gable Horn, Left|Рог конька, слева;" +
  "wa_horn_right|Gable Horn, Right|Рог конька, справа;wa_kadomatsu|Kadomatsu|Кадомацу;wa_kamidana|Household Shrine|Домашнее святилище;wa_koshi|Wooden Lattice|Деревянная решётка;wa_koto|Koto|Кото;wa_map|Wall Map|Карта на стене;" +
  "wa_neko|Lucky Cat|Манэки-нэко;wa_panel|Wooden Panel|Деревянная панель;wa_panel_light|Paper Panel with Light|Светящаяся панель;wa_paper_stage|Paper Theatre|Бумажный театр;wa_records_crate|Crate of Records|Ящик с пластинками;" +
  "wa_reel|Film Reel|Катушка с плёнкой;wa_sack_tied|Tied Sack|Завязанный мешок;wa_shelf_records_a|Shelf of Records 1|Полка с пластинками 1;wa_shelf_records_b|Shelf of Records 2|Полка с пластинками 2;" +
  "wa_shelf_records_c|Shelf of Records 3|Полка с пластинками 3;wa_shoji|Shoji|Сёдзи;wa_shoji_box|Shoji Lamp Box|Короб сёдзи;wa_shoji_lit|Lit Shoji|Сёдзи со светом;wa_shoji_lit_round|Lit Shoji with a Round Window|Сёдзи со светом и круглым окном;" +
  "wa_shutter|Wooden Shutter|Деревянная ставня;wa_speaker|Speaker|Колонка;wa_speaker_top|Speaker, Top|Колонка, верх;wa_table|Table|Стол;wa_table_end|Long Table, End|Длинный стол, край;wa_table_mid|Long Table, Middle|Длинный стол, середина;" +
  "wa_taiko|Taiko Drum|Барабан тайко;taiko|Large Taiko Drum|Большой барабан тайко;wa_tansu|Dark Cabinet|Тёмный комод;wa_tansu_low|Low Dark Cabinet|Низкий тёмный комод;wa_toko|Tokonoma Alcove|Ниша токонома;wa_tools|Garden Tools|Садовые инструменты;" +
  "wa_toro|Garden Stone Lantern|Садовый каменный фонарь;wa_tsukubai|Stone Basin|Каменная чаша цукубаи;wa_turntable|Record Player|Проигрыватель пластинок;wa_vase_cherry|Vase with Cherry|Ваза с веткой вишни;wa_vase_pine|Vase with Pine|Ваза с сосной;" +
  "wa_vending_cream_low|Cream Vending Machine, Bottom|Кремовый автомат, низ;wa_vending_cream_top|Cream Vending Machine, Top|Кремовый автомат, верх;wa_vending_green_low|Green Vending Machine, Bottom|Зелёный автомат, низ;" +
  "wa_vending_green_top|Green Vending Machine, Top|Зелёный автомат, верх;wa_vending_popcorn_low|Popcorn Machine, Bottom|Автомат с попкорном, низ;wa_vending_popcorn_top|Popcorn Machine, Top|Автомат с попкорном, верх;" +
  "wa_vending_red_low|Red Vending Machine, Bottom|Красный автомат, низ;wa_vending_red_top|Red Vending Machine, Top|Красный автомат, верх;wa_window|Lattice Window|Окно с решёткой;wa_window_moon|Round Window|Круглое окно;wa_window_old|Old Window|Старое окно;" +
  "wreath|New Year Wreath|Новогодний венок"
).split(";").map((entry) => entry.split("|"));
// Of the game, what it draws as creatures: beds (two blocks: the head follows the foot), chests, shulker boxes, signs, banners, heads.
const RUST = [["", "", ""], ["exposed_", "Exposed ", "потемневший "], ["weathered_", "Weathered ", "состаренный "], ["oxidized_", "Oxidized ", "окисленный "]];
const COPPER = (name, en, ru, gender) => ["", "waxed_"].flatMap((wax) => RUST.map(([age, old, said]) => [`${wax}${age}${name}`, `${wax && "Waxed "}${old}${en}`, big([wax && "вощёный", said.trim()].filter(Boolean).map((word) => agree(word, gender)).concat(ru).join(" "))]));
// The paintings of the game by their size in blocks. They are no blocks there either, but hang on a wall like a sign.
export const PAINTINGS = {
  "1x1": "kebab aztec aztec2 alban bomb plant wasteland meditative", "2x1": "pool courbet sea sunset creebet", "1x2": "wanderer graham prairie_ride",
  "2x2": "match bust stage void skull_and_roses wither baroque humble earth wind water fire", "3x3": "bouquet cavebird cotan dennis endboss fern owlemons sunflowers tides", "3x4": "backyard pond",
  "4x2": "fighters changing finding lowmist passage", "4x3": "skeleton donkey_kong", "4x4": "pointer pigscene burning_skull orb unpacked"
};
const MADE = [
  ...DYES.map(([c, ru]) => [`bed_${c}_foot`, `${words(c)} Bed`, big(`${agree(ru, "f")} кровать`)]), ["bed_straw_foot", "Straw Bed", "Соломенная кровать"],
  ["shulker_box", "Shulker Box", "Шалкеровый ящик"], ...DYES.filter(([c]) => c !== "purple").map(([c, ru]) => [`${c}_shulker_box`, `${words(c)} Shulker Box`, big(`${ru} шалкеровый ящик`)]),
  ...DYES.map(([c, ru]) => [`${c}_banner`, `${words(c)} Banner`, big(`${agree(ru, "n")} знамя`)]),
  ...DYES.map(([c, ru]) => [`${c}_cushion`, `${words(c)} Cushion`, big(`${agree(ru, "f")} подушка`)]),
  ...WOODS.flatMap((wood) => [[`${wood}_sign`, `${words(wood)} Sign`, big(`табличка ${OF[wood]}`)], [`${wood}_hanging_sign`, `${words(wood)} Hanging Sign`, big(`подвесная табличка ${OF[wood]}`)]]),
  ["chest", "Chest", "Сундук"], ...COPPER("copper_chest", "Copper Chest", "медный сундук", "m"), ...COPPER("copper_golem_statue", "Copper Golem Statue", "статуя медного голема", "f"),
  ["skeleton_skull", "Skeleton Skull", "Череп скелета"], ["wither_skeleton_skull", "Wither Skeleton Skull", "Череп визер-скелета"], ["zombie_head", "Zombie Head", "Голова зомби"], ["player_head", "Player Head", "Голова игрока"],
  ["creeper_head", "Creeper Head", "Голова крипера"], ["piglin_head", "Piglin Head", "Голова пиглина"], ["dragon_head", "Dragon Head", "Голова дракона"],
  ["decorated_pot", "Decorated Pot", "Декоративный горшок"], ["conduit", "Conduit", "Проводник"],
  ...Object.entries(PAINTINGS).flatMap(([size, names]) => names.split(" ").map((name) => [`${name}_painting`, `Painting ${words(name)}, ${size}`, `Картина ${words(name)}, ${size.replace("x", "×")}`])) // their titles come with the game's own names
];
const OWN = [...MADE, ...STREET].map(([name]) => name);
// Names the words below would not make right.
const NAMED = new Map([...MADE, ...STREET, ...ROOM, ...(
  "trapped_chest|Trapped Chest|Сундук-ловушка;heavy_core|Heavy Core|Навершие булавы;tripwire|String|Нить;test_block|Test Block|Блок-тестер;test_instance_block|Test Instance Block|Блок-тестер экземпляра;ender_chest|Ender Chest|Эндер-сундук;purple_shulker_box|Purple Shulker Box|Фиолетовый шалкеровый ящик;spawner|Monster Spawner|Рассадник монстров;trial_spawner|Trial Spawner|Рассадник испытаний;vault|Vault|Хранилище;" +
  "sculk_sensor|Sculk Sensor|Скалк-сенсор;calibrated_sculk_sensor|Calibrated Sculk Sensor|Калиброванный скалк-сенсор;sculk_shrieker|Sculk Shrieker|Скалк-крикун;sculk_catalyst|Sculk Catalyst|Скалк-катализатор;" +
  "sculk_vein|Sculk Vein|Скалковая жила;vine|Vines|Лианы;glow_lichen|Glow Lichen|Светящийся лишайник;resin_clump|Resin Clump|Комок смолы;creaking_heart|Creaking Heart|Сердце скрипуна;command_block|Command Block|Командный блок;" +
  "chain_command_block|Chain Command Block|Цепной командный блок;repeating_command_block|Repeating Command Block|Повторяющий командный блок;structure_block|Structure Block|Структурный блок;jigsaw|Jigsaw Block|Блок-пазл;" +
  "reinforced_deepslate|Reinforced Deepslate|Укреплённый глубинный сланец;powder_snow|Powder Snow|Рыхлый снег;budding_amethyst|Budding Amethyst|Растущий аметист;water_cauldron|Cauldron with Water|Котёл с водой;" +
  "lava_cauldron|Cauldron with Lava|Котёл с лавой;powder_snow_cauldron|Cauldron with Snow|Котёл со снегом;wheat|Wheat|Пшеница;carrots|Carrots|Морковь;potatoes|Potatoes|Картофель;beetroots|Beetroots|Свёкла;" +
  "sweet_berry_bush|Sweet Berry Bush|Куст сладких ягод;cocoa|Cocoa Beans|Какао-бобы;melon_stem|Melon Stem|Стебель арбуза;pumpkin_stem|Pumpkin Stem|Стебель тыквы;torchflower_crop|Torchflower Sprout|Росток факелоцвета;" +
  "turtle_egg|Turtle Eggs|Черепашьи яйца;sniffer_egg|Sniffer Egg|Яйцо нюхача;frogspawn|Frogspawn|Лягушачья икра;dried_ghast|Dried Ghast|Высохший гаст;fire|Fire|Огонь;" +
  "soul_fire|Soul Fire|Огонь душ;lava|Lava|Лава;nether_portal|Nether Portal|Портал в Незер;redstone_wire|Redstone Dust|Редстоуновая пыль;candle_cake|Cake with a Candle|Торт со свечой;" +
  "potted_dark_oak_sapling|Potted Dark Oak Sapling|Саженец тёмного дуба в горшке;potted_pale_oak_sapling|Potted Pale Oak Sapling|Саженец бледного дуба в горшке;dark_oak_sapling|Dark Oak Sapling|Саженец тёмного дуба;" +
  "pale_oak_sapling|Pale Oak Sapling|Саженец бледного дуба;dark_oak_leaves|Dark Oak Leaves|Листва тёмного дуба;pale_oak_leaves|Pale Oak Leaves|Листва бледного дуба;allium|Allium|Лук-аллиум;potted_allium|Potted Allium|Лук-аллиум в горшке;" +
  "copper_grate|Copper Grate|Медная сетка;copper_bars|Copper Bars|Медные прутья;iron_bars|Iron Bars|Железные прутья"
).split(";").map((entry) => entry.split("|")), ...DYES.map(([c, ru]) => [`${c}_candle_cake`, `Cake with a ${words(c)} Candle`, `Торт ${/^с/.test(ru) ? "со" : "с"} ${ru.replace(/ый$|ой$/, "ой").replace(/ий$/, "ей")} свечой`])].map(([name, ...said]) => [name, said]));

// The words of a name, the longest known pieces first: "dark_oak_fence_gate" -> dark_oak, fence_gate.
function pieces(name) {
  const words = name.split("_"), found = [];
  for (let i = 0; i < words.length;) {
    let n = Math.min(LONGEST, words.length - i);
    while (n > 1 && !DICTIONARY.has(words.slice(i, i + n).join("_"))) n -= 1;
    found.push(words.slice(i, i + n).join("_"));
    i += n;
  }
  return found;
}
function russian(name, furniture) {
  if (NAMED.has(name)) return NAMED.get(name)[1];
  const [, whole, how] = FURNISHED.has(name) ? /^(.+)_(mat|low)$/.exec(name) ?? [] : []; // the same thing on a mat, or sunk to stand on a slab
  if (whole && FURNISHED.has(whole)) return `${russian(whole, true)} (${how === "mat" ? "на татами" : "на плиту"})`;
  if (DICTIONARY.get(name)?.noun) return DICTIONARY.get(name).noun.replace(/^./, (a) => a.toUpperCase());
  let words = pieces(name);
  if (furniture) while (words.length > 1 && SETS.has(words[0])) words = words.slice(1);
  // Blocks of the game say what kind first ("oak_stairs"), the furniture of the map says what it is first ("cushion_red").
  const at = furniture ? words.findIndex((w) => DICTIONARY.get(w)?.noun) : words.findLastIndex((w) => DICTIONARY.get(w)?.noun);
  const head = DICTIONARY.get(words[at]);
  if (!head) return words.join(" ");
  const before = [], after = [];
  words.forEach((word, i) => {
    if (i === at || SETS.has(word)) return;
    const one = DICTIONARY.get(word), said = one?.modifier || (one?.noun ? `+${one.noun}` : /^\d+$/.test(word) ? `+${word}` : "");
    if (said.startsWith("+")) after.push(said.slice(1)); else if (said) before.push(agree(said, head.gender));
  });
  const text = [...before, head.noun].join(" ") + after.map((bit) => (bit.startsWith("-") ? bit : ` ${bit}`)).join("");
  return text.replace(/^./, (a) => a.toUpperCase());
}
const english = (name, furniture) => {
  if (NAMED.has(name)) return NAMED.get(name)[0];
  const [, whole, how] = FURNISHED.has(name) ? /^(.+)_(mat|low)$/.exec(name) ?? [] : [];
  if (whole && FURNISHED.has(whole)) return `${english(whole, true)} (${how === "mat" ? "on tatami" : "for a slab"})`;
  let words = name.split("_");
  if (furniture) words = words.filter((w) => !SETS.has(w));
  return (words.length ? words : name.split("_")).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
};

const COLOR = /^(white|light_gray|gray|black|brown|red|orange|yellow|lime|green|cyan|light_blue|blue|purple|magenta|pink)_(?!sand|mushroom|nether|ice|orchid|tulip|petals|poplar|shrub)/;
const NATURE = /(^|_)(grass_block|dirt|podzol|mycelium|sand|gravel|clay|mud|ore|debris|leaves|sapling|propagule|flower|tulip|orchid|allium|bluet|daisy|poppy|dandelion|cornflower|lily|rose|lilac|peony|sunflower|fern|grass|bush|mushroom|fungus|roots|coral|coral_block|coral_fan|ice|snow|snow_block|moss|moss_block|moss_carpet|dripleaf|vines|kelp|seagrass|cactus|bamboo|sugar_cane|pumpkin|melon|hay_block|netherrack|nylium|obsidian|bedrock|magma_block|calcite|amethyst_block|amethyst_cluster|bud|dripstone|sponge|nest|shroomlight|glowstone|petals|wildflowers|eyeblossom|azalea|blossom|chorus_plant|chorus_flower|egg|litter|cobweb|pickle|hanging_moss|bone_block|sprouts|torchflower|pitcher_plant|farmland|path|wart_block|sculk|soul_sand|soul_soil|froglight|honeycomb_block|honey_block|slime_block|dried_kelp_block|resin_block)$/;
const USE = /(crafting_table|furnace|smoker|lantern|torch|campfire|anvil|bookshelf|lectern|bell|barrel|chain|ladder|flower_pot|^potted_|candle|enchanting|brewing|jukebox|note_block|loom|cartography|fletching|smithing|stonecutter|grindstone|composter|beacon|respawn_anchor|lodestone|redstone_lamp|end_rod|sea_lantern|bulb|cake|beehive|end_portal_frame|tnt|heavy_core|shelf|jack_o_lantern|bars|item_frame|cauldron|copper_grate|iron_chain)/;
const FURNISHED = new Set([...FURNITURE, ...OWN]);
// What a kind of wood is called by itself: a search for "тополь" finds "Тополевые доски".
const TREES = {
  oak: "дуб", spruce: "ель елка", birch: "береза", jungle: "джунгли тропическое дерево", acacia: "акация", dark_oak: "темный дуб", mangrove: "мангр", cherry: "вишня сакура", pale_oak: "бледный дуб",
  poplar: "тополь", bamboo: "бамбук", crimson: "багровый гриб", warped: "искаженный гриб"
};
const nouns = (name) => pieces(name).map((word) => TREES[word] ?? DICTIONARY.get(word)?.noun).filter(Boolean);
const WOOD = /^(stripped_)?(oak|spruce|birch|jungle|acacia|dark_oak|mangrove|cherry|pale_oak|poplar|bamboo|crimson|warped)_(planks|log|wood|stem|hyphae|stairs|slab|fence|fence_gate|door|trapdoor|block|mosaic|mosaic_stairs|mosaic_slab)$|^bamboo_mosaic$/;
const STONE = /stone|cinnabar|sulfur|cobble|brick|andesite|diorite|granite|deepslate|tuff|basalt|prismarine|quartz|purpur|calcite|obsidian|^(polished|chiseled|cut|cracked|mossy|smooth)_/;
const LIGHTS = /(^|_)(lantern|torch|lamp|andon|chochin|toro|glowstone|froglight|shroomlight|end_rod|candle|campfire|bulb|beacon|sea_pickle|sconce)($|_)|^wa_andon|^wa_chochin|^wa_panel_light|^wa_shoji_lit/;
const REDSTONE = /_button$|_pressure_plate$|^lever$|^repeater$|^comparator$|^redstone_(torch|block|lamp)$|^observer$|piston$|^dispenser$|^dropper$|^crafter$|^hopper$|^target$|^daylight_detector$|(^|_)rail$|^tripwire_hook$|lightning_rod$|^note_block$|^tnt$/;
/** Which tab a block is in (TABS). */
export function tabOf(name) {
  if (/^bed_|_shulker_box$|^shulker_box$|_banner$|_cushion$/.test(name) && COLOURS.some((c) => name.startsWith(c) || name.startsWith(`bed_${c}`))) return "colors";
  if (/^savanna_|^potted_|^sulfur_spike$|_shrub$|^shelf_mushroom$|^torchflower|^(turtle_egg|sniffer_egg|frogspawn|dried_ghast|vine|glow_lichen|sculk_vein|resin_clump|budding_amethyst|wheat|carrots|potatoes|beetroots|cocoa|melon_stem|pumpkin_stem|powder_snow)$/.test(name)) return "nature";
  if (/command_block$|^(structure_block|jigsaw|test_block|test_instance_block|tripwire|redstone_wire|sculk_sensor|calibrated_sculk_sensor|sculk_shrieker)$/.test(name)) return "redstone";
  if (/^(fire|soul_fire|lava)$/.test(name)) return "lights";
  if (/^(spawner|trial_spawner|vault|nether_portal|creaking_heart|sculk_catalyst|conduit)$/.test(name)) return "useful";
  if (/copper_(grate|bars|chain)$|^iron_(bars|chain)$/.test(name)) return "metal";
  if (/_sign$|^decorated_pot$|chest$|_box$|_(skull|head|golem_statue)$|^bed_straw/.test(name) && !/^(wa|coin|toro|futon)_/.test(name)) return "useful";
  if (/_painting$/.test(name)) return "furniture";
  if (/^infested_|^petrified_/.test(name)) return /oak/.test(name) ? "wood" : "stone";
  if (FURNISHED.has(name)) return LIGHTS.test(name) || /^bulb_|lamp/.test(name) ? "lights" : "furniture";
  if (REDSTONE.test(name)) return "redstone";
  if (LIGHTS.test(name)) return "lights";
  if (USE.test(name) || name === "scaffolding") return "useful";
  if (/glass/.test(name)) return "glass";
  if (COLOR.test(name) || name === "terracotta") return "colors";
  if (NATURE.test(name) || /^water$|mushroom_(block|stem)$|^lily_|^nether_wart$/.test(name)) return "nature";
  if (WOOD.test(name)) return "wood";
  if (STONE.test(name) && !/copper/.test(name)) return "stone";
  return "metal";
}
// In the order of the creative screen, each with the block on its tab.
export const TABS = ["stone", "wood", "glass", "colors", "metal", "nature", "lights", "useful", "redstone", "furniture"];
export const TAB_ICONS = { metal: "copper_block", wood: "oak_log", stone: "bricks", glass: "light_blue_stained_glass", colors: "red_wool", nature: "grass_block", lights: "lantern", useful: "crafting_table", redstone: "redstone_lamp", furniture: "wa_tansu" };

// The order of a tab, near to the game's: what is asked for most comes first; within a line as in the lists above.
const ORDER = {
  stone: [/^stone(_(stairs|slab))?$/, /^smooth_stone/, /^(mossy_)?cobblestone/, /^(chiseled_|cracked_|mossy_)?stone_brick/, /granite/, /diorite/, /andesite/, /^bricks$|^brick_/, /deepslate/, /tuff/, /blackstone/, /basalt/, /sandstone/, /quartz/, /prismarine|sea_lantern/, /nether|end_|purpur/, /mud_|resin_/, /cinnabar/, /sulfur/],
  wood: [...WOODS.map((wood) => new RegExp(`^(stripped_)?${wood}_`)), /^bamboo/],
  glass: [/glass$/],
  metal: [/^iron_/, /^(gold|diamond|emerald|lapis|netherite|coal|raw_\w+)_block$/, /^(?!waxed)/],
  colors: [/_wool$/, /_wool_/, /_concrete$/, /_concrete_(stairs|slab)$/, /_terracotta$|^terracotta$/, /_carpet$/, /_concrete_powder$/, /_banner$/, /^bed_/, /_cushion$/, /shulker_box$/],
  nature: [/^(grass_block|dirt|coarse_dirt|rooted_dirt|podzol|mycelium|dirt_path|farmland|mud|clay|gravel|sand|red_sand|snow|snow_block|ice|packed_ice|blue_ice|moss_block|moss_carpet|water)$/, /_leaves$|^(flowering_)?azalea$/, /_sapling$|propagule$/, /grass|fern|bush$/, /dandelion|poppy|orchid|allium|bluet|tulip|daisy|cornflower|lily|torchflower$|rose|sunflower|lilac|peony|petals|wildflowers|eyeblossom/, /_ore$/, /mushroom|fungus|wart|nylium|roots/, /^potted_/, /coral/],
  lights: [/lantern$|^torch$|lamp$|glowstone|shroomlight|froglight|_bulb$|campfire|end_rod/, /_candle$|^candle$/],
  useful: [/^(crafting_table|furnace|smoker|blast_furnace|chest|barrel|ladder|bookshelf|chiseled_bookshelf|lectern|bell|flower_pot|cauldron|scaffolding)$/, /^bed_/, /table$|loom|grindstone|stonecutter|anvil|composter|brewing_stand|jukebox/, /_shelf$/, /_sign$/, /chest$/, /_(skull|head)$/, /statue$/],
  furniture: [/stool|cushion|chair|bench/, /chabudai|kotatsu|_table|counter|wa_bar$|easel/, /futon|tansu|shelf|coin_box|crate/, /shoji|window|koshi|byobu|wa_panel|ranma|shutter|alcove|toko$/, /tatami|boards|rug/, /andon|chochin|toro|lamp/, /vending|speaker|turntable|projector|screen|camera/, /noren|cloth|scroll|curtain/, /^cup|^wa_vase|bonsai|manga/, /^mine_/, /^onsen_/, /^ny_/, /^torii/, /_painting$/]
};
const place = ({ name, tab }) => { const i = (ORDER[tab] ?? []).findIndex((test) => test.test(name)); return TABS.indexOf(tab) * 100 + (i < 0 ? 99 : i); };

/** Every block of the catalogue, in its order: { name, tab, en, ru, words } (words: what a search looks in). The words are
 *  made when somebody reads them: the Worker needs only the names, and pays for this file at every start. */
const GAME = new Map(); // name -> [en, ru] as the game says it, where the words above say it otherwise
export const BLOCKS = [...VANILLA, ...FURNITURE, ...OWN].filter((name) => name !== "futon_head").map((name) => { // that comes with its foot, see HEADS
  const furniture = FURNISHED.has(name), made = {}, once = (key, make) => ({ enumerable: true, get: () => (made[key] ??= make()) }), one = { name, tab: tabOf(name) };
  const own = once("own", () => [english(name, furniture), russian(name, furniture)]);
  return Object.defineProperties(one, {
    own: { ...own, enumerable: false }, en: { enumerable: true, get: () => GAME.get(name)?.[0] || one.own[0] }, ru: { enumerable: true, get: () => GAME.get(name)?.[1] || one.own[1] },
    words: { enumerable: true, get: () => (made[GAME.size] ??= [name.replace(/_/g, " "), ...one.own, ...(GAME.get(name) ?? []), ...nouns(name)].join(" ").toLowerCase().replace(/ё/g, "е")) }
  });
}).map((one) => [place(one), one]).sort((a, b) => a[0] - b[0]).map(([, one]) => one);
export const NAMES = new Set(BLOCKS.map(({ name }) => name));
export const FURNITURE_NAMES = FURNISHED;
/** The names of the game itself, { name: [en, ru] }, from its language files (assets/imported/hand.json). A search knows both. */
export const called = (names) => { for (const [name, said] of Object.entries(names ?? {})) GAME.set(name, said); };
// A torch, a sign, a banner, a head or a fan of coral put on the side of a block is another block of the game, turned away
// from that side.
export const WALLED = {
  torch: "wall_torch", soul_torch: "soul_wall_torch", redstone_torch: "redstone_wall_torch", copper_torch: "copper_wall_torch",
  ...Object.fromEntries(WOODS.flatMap((wood) => [[`${wood}_sign`, `${wood}_wall_sign`], [`${wood}_hanging_sign`, `${wood}_wall_hanging_sign`]])), ...Object.fromEntries(COLOURS.map((c) => [`${c}_banner`, `${c}_wall_banner`])),
  ...Object.fromEntries(MADE.map(([name]) => name).filter((name) => /_(skull|head)$/.test(name)).map((name) => [name, name.replace(/_(skull|head)$/, "_wall_$1")])),
  ...Object.fromEntries(VANILLA.filter((name) => /_coral_fan$/.test(name)).map((name) => [name, name.replace("_fan", "_wall_fan")]))
};
// A bed is two blocks: its head goes behind its foot, seen from whoever puts it down.
export const HEADS = { ...Object.fromEntries([...COLOURS, "straw"].map((c) => [`bed_${c}_foot`, `bed_${c}_head`])), futon_foot: "futon_head" };
// What grows on: the older part of a vine, of kelp or of a tall dripleaf is another block than its end.
export const STEMS = { kelp: "kelp_plant", cave_vines: "cave_vines_plant", weeping_vines: "weeping_vines_plant", twisting_vines: "twisting_vines_plant", big_dripleaf: "big_dripleaf_stem" };
// What the AI builder puts that is not offered here: a build started from an AI build may hold it. worker/builds.js takes
// these names and no others; work/check-worker.mjs checks that they cover the builder.
export const BUILT = [];
export const ALLOWED = new Set([...NAMES, ...BUILT, ...Object.values(WALLED), ...Object.values(HEADS), ...Object.values(STEMS)]);
/** The blocks whose names have every word of a search in them, in English or Russian. */
export function search(text, from = BLOCKS) {
  const words = `${text}`.toLowerCase().replace(/ё/g, "е").split(/\s+/).filter(Boolean);
  return words.length ? from.filter((block) => words.every((word) => block.words.includes(word))) : from;
}
// What the hotbar holds before the visitor picks anything.
export const FIRST = ["oak_planks", "stone_bricks", "glass", "oak_log", "white_concrete", "bricks", "oak_stairs", "oak_slab", "lantern"];
