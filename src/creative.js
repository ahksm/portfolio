// The blocks a visitor can build with on the plot by hand (src/features/creative.js): every block of the game the world
// can draw, less the technical ones and those drawn as creatures (signs, banners, beds, chests), and the furniture made for
// this map, less what belongs to its projects. The map asks the world to know them all (work/map/93-builds.mjs), the Worker
// takes no other names in a build that is saved (worker/builds.js). Names in Russian are made of words: "oak_stairs" is
// "Дубовые ступени", the adjective agreeing with the noun.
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
  // Redstone-looking things: they stand as the game draws them and do nothing, as everything on this island.
  "crimson_stem warped_stem stripped_crimson_stem stripped_warped_stem mushroom_stem water scaffolding lever stone_button polished_blackstone_button oak_button spruce_button birch_button jungle_button acacia_button dark_oak_button mangrove_button cherry_button pale_oak_button bamboo_button crimson_button warped_button stone_pressure_plate polished_blackstone_pressure_plate light_weighted_pressure_plate heavy_weighted_pressure_plate oak_pressure_plate spruce_pressure_plate birch_pressure_plate jungle_pressure_plate acacia_pressure_plate dark_oak_pressure_plate mangrove_pressure_plate cherry_pressure_plate pale_oak_pressure_plate bamboo_pressure_plate crimson_pressure_plate warped_pressure_plate repeater comparator redstone_torch observer piston sticky_piston dispenser dropper crafter hopper target daylight_detector rail powered_rail detector_rail activator_rail tripwire_hook lightning_rod exposed_lightning_rod weathered_lightning_rod oxidized_lightning_rod waxed_lightning_rod waxed_exposed_lightning_rod waxed_weathered_lightning_rod waxed_oxidized_lightning_rod"
).split(" ");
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
  "item_frame=рамка/f;glow_item_frame=светящаяся рамка/f;armor_stand=стойка для доспехов/f;bee_nest=пчелиное гнездо/n;dragon_egg=яйцо дракона/n;" +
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
  "barber=//+парикмахера;bare=//пустой;barrel=бочка/f;barrow=тачка/f/+-тачка;bars=решётка/f;basalt=базальт/m;basin=таз/m/+с тазом;beacon=маяк/m;" +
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
  "glowstone=светокамень/m;gold=золото/n/золотой;granite=гранит/m/гранитный;grass=трава/f/травяной;grate=решётка/f;gravel=гравий/m;gray=//серый;" +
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
  "wildflowers=полевые цветы/p;window=окно/n;wires=провода/p;wish=//+желаний;wishing=колодец желаний/m;wither=//+иссушения;wood=древесина/f;wool=шерсть/f;" +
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
  const at = adjective.lastIndexOf("-") + 1, word = adjective.slice(at), stem = word.slice(0, -2), end = word.slice(-2);
  if (!/^(ый|ий|ой)$/.test(end)) return adjective;
  const hush = /[кгхжшщч]$/.test(stem), kind = end === "ий" && !hush ? 1 : hush ? 2 : 0;
  return adjective.slice(0, at) + stem + ENDINGS[gender][kind];
}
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
  let words = name.split("_");
  if (furniture) words = words.filter((w) => !SETS.has(w));
  return (words.length ? words : name.split("_")).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
};

const COLOR = /^(white|light_gray|gray|black|brown|red|orange|yellow|lime|green|cyan|light_blue|blue|purple|magenta|pink)_(?!sand|mushroom|nether|ice|orchid|tulip|petals)/;
const NATURE = /(^|_)(grass_block|dirt|podzol|mycelium|sand|gravel|clay|mud|ore|debris|leaves|sapling|propagule|flower|tulip|orchid|allium|bluet|daisy|poppy|dandelion|cornflower|lily|rose|lilac|peony|sunflower|fern|grass|bush|mushroom|fungus|roots|coral|coral_block|coral_fan|ice|snow|snow_block|moss|moss_block|moss_carpet|dripleaf|vines|kelp|seagrass|cactus|bamboo|sugar_cane|pumpkin|melon|hay_block|netherrack|nylium|obsidian|bedrock|magma_block|calcite|amethyst_block|amethyst_cluster|bud|dripstone|sponge|nest|shroomlight|glowstone|petals|wildflowers|eyeblossom|azalea|blossom|chorus_plant|chorus_flower|egg|litter|cobweb|pickle|hanging_moss|bone_block|sprouts|torchflower|pitcher_plant|farmland|path|wart_block|sculk|soul_sand|soul_soil|froglight|honeycomb_block|honey_block|slime_block|dried_kelp_block|resin_block)$/;
const USE = /(crafting_table|furnace|smoker|lantern|torch|campfire|anvil|bookshelf|lectern|bell|barrel|chain|ladder|flower_pot|^potted_|candle|enchanting|brewing|jukebox|note_block|loom|cartography|fletching|smithing|stonecutter|grindstone|composter|beacon|respawn_anchor|lodestone|redstone_lamp|end_rod|sea_lantern|bulb|cake|beehive|end_portal_frame|tnt|heavy_core|shelf|jack_o_lantern|bars|item_frame|cauldron|copper_grate|iron_chain)/;
const FURNISHED = new Set(FURNITURE);
const WOOD = /^(stripped_)?(oak|spruce|birch|jungle|acacia|dark_oak|mangrove|cherry|pale_oak|bamboo|crimson|warped)_(planks|log|wood|stem|hyphae|stairs|slab|fence|fence_gate|door|trapdoor|block|mosaic|mosaic_stairs|mosaic_slab)$|^bamboo_mosaic$/;
const STONE = /stone|cobble|brick|andesite|diorite|granite|deepslate|tuff|basalt|prismarine|quartz|purpur|calcite|obsidian|^(polished|chiseled|cut|cracked|mossy|smooth)_/;
const LIGHTS = /(^|_)(lantern|torch|lamp|andon|chochin|toro|glowstone|froglight|shroomlight|end_rod|candle|campfire|bulb|beacon|sea_pickle|sconce)($|_)|^wa_andon|^wa_chochin|^wa_panel_light|^wa_shoji_lit/;
const REDSTONE = /_button$|_pressure_plate$|^lever$|^repeater$|^comparator$|^redstone_(torch|block|lamp)$|^observer$|piston$|^dispenser$|^dropper$|^crafter$|^hopper$|^target$|^daylight_detector$|(^|_)rail$|^tripwire_hook$|lightning_rod$|^note_block$|^tnt$/;
/** Which tab a block is in (TABS). */
export function tabOf(name) {
  if (FURNISHED.has(name)) return LIGHTS.test(name) ? "lights" : "furniture";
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

/** Every block of the catalogue, in its order: { name, tab, en, ru, words } (words: what a search looks in). */
export const BLOCKS = [...VANILLA, ...FURNITURE].map((name) => {
  const furniture = FURNISHED.has(name), en = english(name, furniture), ru = russian(name, furniture);
  return { name, tab: tabOf(name), en, ru, words: `${name.replace(/_/g, " ")} ${en} ${ru}`.toLowerCase().replace(/ё/g, "е") };
});
export const NAMES = new Set(BLOCKS.map(({ name }) => name));
export const FURNITURE_NAMES = FURNISHED;
// What the AI builder puts that is not offered here (lava, a bed drawn as a creature, ...): a build started from an AI build
// may hold them. worker/builds.js takes these names and no others; work/check-worker.mjs checks that they cover the builder.
export const BUILT = ["lava", "red_bed", "cocoa", "sweet_berry_bush"];
// A torch put on the side of a block is another block of the game, turned away from that side.
export const WALLED = { torch: "wall_torch", soul_torch: "soul_wall_torch", redstone_torch: "redstone_wall_torch", copper_torch: "copper_wall_torch" };
export const ALLOWED = new Set([...NAMES, ...BUILT, ...Object.values(WALLED)]);
/** The blocks whose names have every word of a search in them, in English or Russian. */
export function search(text, from = BLOCKS) {
  const words = `${text}`.toLowerCase().replace(/ё/g, "е").split(/\s+/).filter(Boolean);
  return words.length ? from.filter((block) => words.every((word) => block.words.includes(word))) : from;
}
// What the hotbar holds before the visitor picks anything.
export const FIRST = ["oak_planks", "stone_bricks", "glass", "oak_log", "white_concrete", "bricks", "oak_stairs", "oak_slab", "lantern"];
