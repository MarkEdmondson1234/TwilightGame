// Centralized asset loader - Vite will bundle all imported assets
// This ensures assets work in production with the correct base path

// Tile assets - Use optimized versions for better performance
export const tileAssets = {
  grass_1: '/TwilightGame/assets-optimized/tiles/grass_1.png',
  rock_1: '/TwilightGame/assets-optimized/tiles/rock_1.png',
  rock_2: '/TwilightGame/assets-optimized/tiles/rock_2.png',
  door_1: '/TwilightGame/assets-optimized/tiles/door_1.png',
  crate: '/TwilightGame/assets-optimized/tiles/crate.png',
  rock_wall: '/TwilightGame/assets-optimized/tiles/rock_wall.png',
  mushrooms: '/TwilightGame/assets-optimized/tiles/mushrooms.png',
  stump: '/TwilightGame/assets-optimized/tiles/stump.png',
  sakura_tree_spring: '/TwilightGame/assets-optimized/tiles/sakura_tree_spring.png',
  sakura_tree_summer: '/TwilightGame/assets-optimized/tiles/sakura_tree_summer.png',
  sakura_tree_autumn: '/TwilightGame/assets-optimized/tiles/sakura_tree_autumn.png',
  sakura_tree_winter: '/TwilightGame/assets-optimized/tiles/sakura_tree_winter.png',
  bricks_1: '/TwilightGame/assets-optimized/tiles/bricks_1.png',
  path_horizontal: '/TwilightGame/assets-optimized/tiles/path_horizontal.png',
  path_curve_bottom_to_right: '/TwilightGame/assets-optimized/tiles/path_curve_bottom_to_right.png',
  path_curve_left_to_bottom: '/TwilightGame/assets-optimized/tiles/path_curve_left_to_bottom.png',
  path_curve_left_to_top: '/TwilightGame/assets-optimized/tiles/path_curve_left_to_top.png',
  path_curve_top_to_right: '/TwilightGame/assets-optimized/tiles/path_curve_top_to_right.png',
  path_end_left: '/TwilightGame/assets-optimized/tiles/path_end_left.png',
  path_end_right: '/TwilightGame/assets-optimized/tiles/path_end_right.png',
  stepping_stones_1: '/TwilightGame/assets-optimized/tiles/stepping_stones_1.png',
  stepping_stones_2: '/TwilightGame/assets-optimized/tiles/stepping_stones_2.png',
  stepping_stones_3: '/TwilightGame/assets-optimized/tiles/stepping_stones_3.png',
  stepping_stones_4: '/TwilightGame/assets-optimized/tiles/stepping_stones_4.png',
  cottage_wooden: '/TwilightGame/assets-optimized/tiles/cottage_small_spring.png',
  cottage_small_summer: '/TwilightGame/assets-optimized/tiles/cottage_small_summer.png',
  cottage_small_autumn: '/TwilightGame/assets-optimized/tiles/cottage_small_autumn.png',
  cottage_small_winter: '/TwilightGame/assets-optimized/tiles/cottage_small_winter.png',
  cottage_medium_spring: '/TwilightGame/assets-optimized/tiles/cottage_medium_spring.png',
  cottage_medium_summer: '/TwilightGame/assets-optimized/tiles/cottage_medium_summer.png',
  cottage_medium_autumn: '/TwilightGame/assets-optimized/tiles/cottage_medium_autumn.png',
  cottage_medium_winter: '/TwilightGame/assets-optimized/tiles/cottage_medium_winter.png',
  old_cottage: '/TwilightGame/assets-optimized/tiles/old_cottage.png',
  old_cottage_winter: '/TwilightGame/assets-optimized/tiles/old_cottage_winter.png',

  home_spring: '/TwilightGame/assets-optimized/tiles/home_spring.png',
  home_summer: '/TwilightGame/assets-optimized/tiles/home_summer.png',
  home_autumn: '/TwilightGame/assets-optimized/tiles/home_autumn.png',
  home_winter: '/TwilightGame/assets-optimized/tiles/home_winter.png',
  shop_spring: '/TwilightGame/assets-optimized/tiles/shop/shop_spring.png',
  shop_summer: '/TwilightGame/assets-optimized/tiles/shop/shop_summer.png',
  shop_autumn: '/TwilightGame/assets-optimized/tiles/shop/shop_autumn.png',
  shop_winter: '/TwilightGame/assets-optimized/tiles/shop/shop_winter.png',
  garden_shed_spring: '/TwilightGame/assets-optimized/tiles/shed/garden_shed_spring.png',
  garden_shed_summer: '/TwilightGame/assets-optimized/tiles/shed/garden_shed_summer.png',
  garden_shed_autumn: '/TwilightGame/assets-optimized/tiles/shed/garden_shed_autumn.png',
  garden_shed_winter: '/TwilightGame/assets-optimized/tiles/shed/garden_shed_winter.png',
  greenhouse: '/TwilightGame/assets-optimized/tiles/greenhouse/greenhouse.png',
  floor_1: '/TwilightGame/assets-optimized/tiles/floor_1.png',
  floor_light: '/TwilightGame/assets-optimized/tiles/floor_light.png',
  floor_dark: '/TwilightGame/assets-optimized/tiles/floor_dark.png',
  wooden_wall_poor: '/TwilightGame/assets-optimized/tiles/wooden_wall_poor.png',
  wooden_wall: '/TwilightGame/assets-optimized/tiles/wooden_wall.png',
  wooden_wall_posh: '/TwilightGame/assets-optimized/tiles/wooden_wall_posh.png',
  rug_cottagecore: '/TwilightGame/assets-optimized/tiles/rug_cottagecore.png',
  cottage_bed: '/TwilightGame/assets-optimized/tiles/bed-cottage-square.png',
  sofa_01: '/TwilightGame/assets-optimized/tiles/sofa_01.png',
  sofa_02: '/TwilightGame/assets-optimized/tiles/sofa_02.png',
  sofa_table: '/TwilightGame/assets-optimized/tiles/sofa_table.png',
  chimney: '/TwilightGame/assets-optimized/tiles/chimney.png',
  stove: '/TwilightGame/assets-optimized/tiles/stove.png',
  mine_entrance: '/TwilightGame/assets-optimized/tiles/mine_entrance.png',
  entrance_wizard_trials: '/TwilightGame/assets-optimized/tiles/wizardTrials/entrance_wizard_trials.png',
  // PLACEHOLDERS until drawn: composited from our own rock art by scripts/build-mine-art.mjs
  mine_wall: '/TwilightGame/assets-optimized/tiles/mine/mine_wall.png',
  cracked_wall: '/TwilightGame/assets-optimized/tiles/mine/cracked_wall.png',
  mine_lift: '/TwilightGame/assets-optimized/tiles/mine/mine_lift.png',
  // Forest thicket: a picture that repeats, and a 3x3 sheet of the bushes along its edge
  thicket_spring: '/TwilightGame/assets-optimized/tiles/thicket/thicket_spring.png',
  thicket_summer: '/TwilightGame/assets-optimized/tiles/thicket/thicket_summer.png',
  thicket_autumn: '/TwilightGame/assets-optimized/tiles/thicket/thicket_autumn.png',
  thicket_winter: '/TwilightGame/assets-optimized/tiles/thicket/thicket_winter.png',
  thicket_edge_spring: '/TwilightGame/assets-optimized/tiles/thicket/thicket_edge_spring.png',
  thicket_edge_summer: '/TwilightGame/assets-optimized/tiles/thicket/thicket_edge_summer.png',
  thicket_edge_autumn: '/TwilightGame/assets-optimized/tiles/thicket/thicket_edge_autumn.png',
  thicket_edge_winter: '/TwilightGame/assets-optimized/tiles/thicket/thicket_edge_winter.png',
  waystone: '/TwilightGame/assets-optimized/tiles/waystone.png',
  wall_stones: '/TwilightGame/assets-optimized/tiles/mine/wall_stones.png',
  ore_coal: '/TwilightGame/assets-optimized/tiles/mine/ore_coal.png',
  ore_copper: '/TwilightGame/assets-optimized/tiles/mine/ore_copper.png',
  ore_iron: '/TwilightGame/assets-optimized/tiles/mine/ore_iron.png',
  ore_gold: '/TwilightGame/assets-optimized/tiles/mine/ore_gold.png',
  mine_floor: '/TwilightGame/assets-optimized/tiles/mine_floor.png',
  lava_floor_tileable: '/TwilightGame/assets-optimized/tiles/lava_floor_tileable.png',
  stone_column: '/TwilightGame/assets-optimized/tiles/stone_column.png',
  torch01: '/TwilightGame/assets-optimized/tiles/torch01.png',
  chest: '/TwilightGame/assets-optimized/items/furniture/chest.png',
  torch02: '/TwilightGame/assets-optimized/tiles/torch02.png',
  cave_lake: '/TwilightGame/assets-optimized/tiles/cave_lake.png',
  mine_crystal: '/TwilightGame/assets-optimized/tiles/mine_crystal.png',
  lava_rock_tileable: '/TwilightGame/assets-optimized/tiles/lava/lava_rock_tileable.png',
  lava_sea_tileable: '/TwilightGame/assets-optimized/tiles/lava/lava_sea_tileable.png',
  lava_bridge: '/TwilightGame/assets-optimized/tiles/lava/lava_bridge.png',
  mine_entrance_crystal: '/TwilightGame/assets-optimized/tiles/lava/mine_entrance_crystal.png',
  lava_lake_01: '/TwilightGame/assets-optimized/tiles/lava_lake01.png',
  lava_lake_02: '/TwilightGame/assets-optimized/tiles/lava_lake02.png',
  // Garden lamp post — seasonal day/night variants
  garden_lamp_day: '/TwilightGame/assets-optimized/lights/lamp_post_day.png',
  garden_lamp_night: '/TwilightGame/assets-optimized/lights/lamp_post_night.png',
  garden_lamp_day_winter: '/TwilightGame/assets-optimized/lights/lamp_post_day_winter.png',
  garden_lamp_night_winter: '/TwilightGame/assets-optimized/lights/lamp_post_night_winter.png',
  wreath_base: '/TwilightGame/assets-optimized/items/wreath_base.png',
  // Lake tiles (directional edges for proper water rendering)
  water_center: '/TwilightGame/assets-optimized/tiles/lake/water_middle.png',
  water_left: '/TwilightGame/assets-optimized/tiles/lake/water_left.png',
  water_right: '/TwilightGame/assets-optimized/tiles/lake/lake_right.png',
  water_top: '/TwilightGame/assets-optimized/tiles/lake/lake_top.png',
  water_bottom: '/TwilightGame/assets-optimized/tiles/lake/lake_bottom.png',
  // Well assets (2x2 multi-tile sprite with seasonal variation)
  well: '/TwilightGame/assets-optimized/tiles/well.png',
  well_winter: '/TwilightGame/assets-optimized/tiles/well_in_winter.png',
  forest_fern3: '/TwilightGame/assets-optimized/tiles/forest_fern3.png',
  // Tuft grass assets (seasonal and style variations)
  tuft_01: '/TwilightGame/assets-optimized/tiles/tuft/tuft_01.png',
  tuft_02: '/TwilightGame/assets-optimized/tiles/tuft/tuft_02.png',
  tuft_sparse: '/TwilightGame/assets-optimized/tiles/tuft/tuft_sparse.png',
  tuft_spring: '/TwilightGame/assets-optimized/tiles/tuft/tuft_spring.png',
  tuft_autumn: '/TwilightGame/assets-optimized/tiles/tuft/tuft_autumn.png',
  tuft_winter: '/TwilightGame/assets-optimized/tiles/tuft/tuft_winter.png',
  village_green: '/TwilightGame/assets-optimized/tiles/village_green.png',
  village_ground_texture: '/TwilightGame/assets-optimized/tiles/village/village_ground_texture.png',
  forest_floor_texture: '/TwilightGame/assets-optimized/tiles/forest/forest_floor_texture.png',
  // Hawthorn bush assets (seasonal variations)
  hawthorn_spring: '/TwilightGame/assets-optimized/tiles/hawthorn_bush/hawthorn_spring.png',
  hawthorn_summer: '/TwilightGame/assets-optimized/tiles/hawthorn_bush/hawthorn_summer.png',
  hawthorn_autumn: '/TwilightGame/assets-optimized/tiles/hawthorn_bush/hawthorn_autumn.png',
  hawthorn_winter: '/TwilightGame/assets-optimized/tiles/hawthorn_bush/hawthorn_winter.png',
  // Oak tree assets (seasonal variations)
  oak_tree_spring: '/TwilightGame/assets-optimized/tiles/oak_tree_spring.png',
  oak_tree_summer: '/TwilightGame/assets-optimized/tiles/oak_tree_summer.png',
  oak_tree_autumn: '/TwilightGame/assets-optimized/tiles/oak_tree_autumn.png',
  oak_tree_winter: '/TwilightGame/assets-optimized/tiles/oak_tree_winter.png',
  // Fairy oak assets (seasonal variations)
  fairy_oak_spring: '/TwilightGame/assets-optimized/tiles/fairy_oak_spring.png',
  fairy_oak_summer: '/TwilightGame/assets-optimized/tiles/fairy_oak_summer.png',
  fairy_oak_autumn: '/TwilightGame/assets-optimized/tiles/fairy_oak_autumn.png',
  fairy_oak_winter: '/TwilightGame/assets-optimized/tiles/fairy_oak_winter.png',
  // Celestia's flower bud (animated, 2 frames)
  celestia_flower_bud_01: '/TwilightGame/assets-optimized/tiles/forest/celestia_flower_bud_01.png',
  celestia_flower_bud_02: '/TwilightGame/assets-optimized/tiles/forest/celestia_flower_bud_02.png',
  // Birch tree assets (seasonal variations)
  birch_spring: '/TwilightGame/assets-optimized/tiles/birch_spring.png',
  birch_summer: '/TwilightGame/assets-optimized/tiles/birch_summer.png',
  birch_autumn: '/TwilightGame/assets-optimized/tiles/birch_autumn.png',
  birch_winter: '/TwilightGame/assets-optimized/tiles/birch_winter.png',
  // Spruce tree assets (evergreen with winter variation)
  spruce_tree: '/TwilightGame/assets-optimized/tiles/spruce_tree.png',
  spruce_tree_winter: '/TwilightGame/assets-optimized/tiles/spruce_tree_winter.png',
  // Willow tree assets (seasonal variations)
  willow_tree: '/TwilightGame/assets-optimized/tiles/willow/willow_tree.png',
  willow_tree_autumn: '/TwilightGame/assets-optimized/tiles/willow/willow_tree_autumn.png',
  willow_tree_winter: '/TwilightGame/assets-optimized/tiles/willow/willow_tree_winter.png',
  // Lilac tree assets (seasonal variations - flowering shrub/small tree)
  // Optimized at 768x768 with SHOWCASE_QUALITY (keyword: lilac in optimize-assets.js)
  lilac_tree_spring: '/TwilightGame/assets-optimized/tiles/village/lilac_spring.png',
  lilac_tree_summer: '/TwilightGame/assets-optimized/tiles/village/lilac_summer.png',
  lilac_tree_autumn: '/TwilightGame/assets-optimized/tiles/village/lilac_autumn.png',
  lilac_tree_winter: '/TwilightGame/assets-optimized/tiles/village/lilac_winter.png',
  // Wild iris assets (seasonal variations - grows near water)
  // Optimized at 768x768 with SHOWCASE_QUALITY (keyword: iris in optimize-assets.js)
  wild_iris_spring: '/TwilightGame/assets-optimized/tiles/wild_iris/iris_spring.png',
  wild_iris_summer: '/TwilightGame/assets-optimized/tiles/wild_iris/iris_summer.png',
  wild_iris_autumn: '/TwilightGame/assets-optimized/tiles/wild_iris/iris_autumn.png',
  wild_iris_winter: '/TwilightGame/assets-optimized/tiles/wild_iris/iris_winter.png',
  // Village flowers assets (seasonal variations - decorative flowers in village)
  // Optimized at 768x768 with SHOWCASE_QUALITY
  village_flowers_spring: '/TwilightGame/assets-optimized/tiles/village/flowers_village_spring.png',
  village_flowers_summer: '/TwilightGame/assets-optimized/tiles/village/flowers_village_summer.png',
  village_flowers_autumn: '/TwilightGame/assets-optimized/tiles/village/flowers_village_autumn.png',
  village_flowers_winter: '/TwilightGame/assets-optimized/tiles/village/flowers_village_winter.png',
  // Rosebush sprites (2x2, village only)
  rosebush_pink: '/TwilightGame/assets-optimized/tiles/village/rosebush_pink.png',
  rosebush_red: '/TwilightGame/assets-optimized/tiles/village/rosebush_red.png',
  rosebush_autumn: '/TwilightGame/assets-optimized/tiles/village/rosebush_autumn.png',
  rosebush_winter: '/TwilightGame/assets-optimized/tiles/village/rosebush_winter.png',
  // Pond flowers assets (seasonal variations - spring/summer use same sprite)
  pond_flowers_spring_summer: '/TwilightGame/assets-optimized/tiles/pond_flowers_spring_summer.png',
  pond_flowers_autumn: '/TwilightGame/assets-optimized/tiles/pond_flowers_autumn.png',
  pond_flowers_winter: '/TwilightGame/assets-optimized/tiles/pond_flowers_winter.png',
  // Brambles assets (seasonal variations - thorny obstacles)
  brambles_spring: '/TwilightGame/assets-optimized/tiles/brambles/brambles_spring.png',
  brambles_summer: '/TwilightGame/assets-optimized/tiles/brambles/brambles_summer.png',
  brambles_autumn: '/TwilightGame/assets-optimized/tiles/brambles/brambles_autumn.png',
  brambles_winter: '/TwilightGame/assets-optimized/tiles/brambles/brambles_winter.png',
  // Hazel bush assets (seasonal variations - wild forageable bushes)
  hazel_bush_spring: '/TwilightGame/assets-optimized/tiles/forest/hazel_bush_spring.png',
  hazel_bush_summer: '/TwilightGame/assets-optimized/tiles/forest/hazel_bush_summer.png',
  hazel_bush_autumn: '/TwilightGame/assets-optimized/tiles/forest/hazel_bush_autumn.png',
  hazel_bush_winter: '/TwilightGame/assets-optimized/tiles/forest/hazel_bush_winter.png',
  // Blueberry bush assets (seasonal variations - wild forageable bushes, 3x3)
  blueberry_bush_spring: '/TwilightGame/assets-optimized/tiles/forest/blueberry_bush_spring.png',
  blueberry_bush_summer: '/TwilightGame/assets-optimized/tiles/forest/blueberry_bush_summer.png',
  blueberry_bush_autumn: '/TwilightGame/assets-optimized/tiles/forest/blueberry_bush_autumn.png',
  blueberry_bush_winter: '/TwilightGame/assets-optimized/tiles/forest/blueberry_bush_winter.png',
  // Meadow grass assets (seasonal ground cover)
  meadow_grass_spring: '/TwilightGame/assets-optimized/tiles/forest/meadow_grass_spring.png',
  meadow_grass_summer: '/TwilightGame/assets-optimized/tiles/forest/meadow_grass_summer.png',
  meadow_grass_autumn: '/TwilightGame/assets-optimized/tiles/forest/meadow_grass_autumn.png',
  meadow_grass_winter: '/TwilightGame/assets-optimized/tiles/forest/meadow_grass_winter.png',
  // Wild strawberry assets (seasonal variations - forageable in forest)
  wild_strawberry_spring:
    '/TwilightGame/assets-optimized/tiles/wild_strawberry/wild_strawberry_spring.png',
  wild_strawberry_summer:
    '/TwilightGame/assets-optimized/tiles/wild_strawberry/wild_strawberry_summer.png',
  wild_strawberry_autumn:
    '/TwilightGame/assets-optimized/tiles/wild_strawberry/wild_strawberry_autumn.png',
  // Deep Forest plants (sacred grove exclusives)
  moonpetal_spring_summer_day:
    '/TwilightGame/assets-optimized/tiles/deep_forest/moonpetal_spring_summer_day.png',
  moonpetal_spring_summer_night:
    '/TwilightGame/assets-optimized/tiles/deep_forest/moonpetal_spring_summer_night.png',
  moonpetal_autumn: '/TwilightGame/assets-optimized/tiles/deep_forest/moonpetal_autumn.png',
  // Addersmeat (night-blooming magical flower, dormant in winter)
  addersmeat_spring_summer_day:
    '/TwilightGame/assets-optimized/tiles/deep_forest/addersmeat_spring-summer_day.png',
  addersmeat_spring_summer_night:
    '/TwilightGame/assets-optimized/tiles/deep_forest/addersmeat_spring-summer_night.png',
  addersmeat_autumn: '/TwilightGame/assets-optimized/tiles/deep_forest/addersmeat_autumn.png',
  // Wolfsbane (2x2 forageable magical plant)
  wolfsbane: '/TwilightGame/assets-optimized/tiles/wolfsbane.png',
  tree_mushrooms_spring_summer_autumn:
    '/TwilightGame/assets-optimized/tiles/deep_forest/tree_mushrooms_spring-summer-autumn.png',
  tree_mushrooms_winter:
    '/TwilightGame/assets-optimized/tiles/deep_forest/tree_mushrooms_winter.png',
  // Mushroom Forest plants (mushroom forest exclusives)
  luminescent_toadstool:
    '/TwilightGame/assets-optimized/tiles/mushroomMap/luminecent_toadstool.png',
  // Mushroom house assets (animated 6x6 building with subtle animation)
  mushroom_house_01: '/TwilightGame/assets-optimized/tiles/mushroomMap/mushroom_house01.png',
  mushroom_house_02: '/TwilightGame/assets-optimized/tiles/mushroomMap/mushroom_house02.png',
  // Branch (walkable ground decoration)
  branch: '/TwilightGame/assets-optimized/tiles/mushroomMap/branch.png',
  // Mushroom cluster (2x2 decorative mushrooms for mushroom forest and procedural forests)
  mushroom_cluster: '/TwilightGame/assets-optimized/tiles/mushroomMap/mushroom.png',
  // Mushroom forest floor background texture (tileable)
  mushroom_floor_texture:
    '/TwilightGame/assets-optimized/tiles/mushroomMap/mushroom_floor_texture.png',
  // Common forageable plants
  forest_mushrooms: '/TwilightGame/assets-optimized/tiles/forest/forest_mushrooms.png',
  mustard_flower: '/TwilightGame/assets-optimized/tiles/mustard_flower.png',
  shrinking_violet: '/TwilightGame/assets-optimized/tiles/forest/shrinking_violet.png',
  heather_spring_summer: '/TwilightGame/assets-optimized/tiles/forest/heather_spring-summer.png',
  heather_autumn: '/TwilightGame/assets-optimized/tiles/forest/heather_autumn.png',
  pile_of_leaves: '/TwilightGame/assets-optimized/items/decoration/pile_of_leaves.png',
  frost_flower_bloom: '/TwilightGame/assets-optimized/tiles/ruins/frost_flower_bloom.png',
  // Ruins entrance assets (seasonal variations - 8x8 multi-tile sprite)
  ruins_entrance_spring_summer:
    '/TwilightGame/assets-optimized/tiles/ruins/ruins_entrance_spring-summer.png',
  ruins_entrance_autumn: '/TwilightGame/assets-optimized/tiles/ruins/ruins_entrance_autumn.png',
  ruins_entrance_winter: '/TwilightGame/assets-optimized/tiles/ruins/ruins_entrance_winter.png',
  // Witch hut assets (seasonal variants)
  witch_hut: '/TwilightGame/assets-optimized/witchhut/witch_hut.png',
  witch_hut_spring_summer: '/TwilightGame/assets-optimized/witchhut/witch_hut_spring-summer.png',
  witch_hut_autumn: '/TwilightGame/assets-optimized/witchhut/witch_hut_autumn.png',
  witch_hut_winter: '/TwilightGame/assets-optimized/witchhut/witch_hut_winter.png',
  // Cauldron animation frames
  cauldron_1: '/TwilightGame/assets-optimized/cauldron/cauldron_1.png',
  cauldron_2: '/TwilightGame/assets-optimized/cauldron/cauldron_2.png',
  cauldron_3: '/TwilightGame/assets-optimized/cauldron/cauldron_3.png',
  cauldron_4: '/TwilightGame/assets-optimized/cauldron/cauldron_4.png',
  cauldron_5: '/TwilightGame/assets-optimized/cauldron/cauldron_5.png',
  cauldron_6: '/TwilightGame/assets-optimized/cauldron/cauldron_6.png',
  cauldron_7: '/TwilightGame/assets-optimized/cauldron/cauldron_7.png',
  cauldron_8: '/TwilightGame/assets-optimized/cauldron/cauldron_8.png',
  cauldron_9: '/TwilightGame/assets-optimized/cauldron/cauldron_9.png',
  // Stream animation frames (flowing water for forest levels)
  stream_1: '/TwilightGame/assets-optimized/animations/stream/stream1.png',
  stream_2: '/TwilightGame/assets-optimized/animations/stream/stream2.png',
  stream_3: '/TwilightGame/assets-optimized/animations/stream/stream3.png',
  // Giant mushroom assets (magical mushrooms for witch hut area)
  giant_mushroom: '/TwilightGame/assets-optimized/tiles/giant_mushroom.png',
  giant_mushroom_winter: '/TwilightGame/assets-optimized/tiles/giant_mushroom_winter.png',
  // Sambuca bush assets (seasonal bushes for witch hut area)
  sambuca_bush_spring: '/TwilightGame/assets-optimized/tiles/sambuca_bush_spring.png',
  sambuca_bush_summer: '/TwilightGame/assets-optimized/tiles/sambuca_bush_summer.png',
  sambuca_bush_autumn: '/TwilightGame/assets-optimized/tiles/sambuca_bush_autumn.png',
  sambuca_bush_winter: '/TwilightGame/assets-optimized/tiles/sambuca_bush_winter.png',
  // Dead spruce tree assets (barren tree for forest areas)
  dead_spruce: '/TwilightGame/assets-optimized/tiles/forest/dead_spruce.png',
  dead_spruce_winter: '/TwilightGame/assets-optimized/tiles/forest/dead_spruce_winter.png',
  // Small fir tree assets (walkable underbrush for forest areas)
  fir_tree_small: '/TwilightGame/assets-optimized/tiles/forest/fir_tree_small.png',
  fir_tree_small_winter: '/TwilightGame/assets-optimized/tiles/forest/fir_tree_small_winter.png',
  // Small spruce tree assets (solid obstacle for forest areas)
  spruce_tree_small: '/TwilightGame/assets-optimized/tiles/forest/spruce_tree_small.png',
  spruce_tree_small_winter:
    '/TwilightGame/assets-optimized/tiles/forest/spruce_tree_small_winter.png',
  // Forest pond assets (6x6 multi-tile sprite for random forests, seasonal variations)
  forest_pond_spring_summer:
    '/TwilightGame/assets-optimized/tiles/forest_lake/pond_forest_spring-summer.png',
  forest_pond_autumn: '/TwilightGame/assets-optimized/tiles/forest_lake/pond_forest_autumn.png',
  forest_pond_winter: '/TwilightGame/assets-optimized/tiles/forest_lake/pond_forest_winter.png',
  // Magical lake asset (12x12 multi-tile sprite for forest lake scene)
  // Optimized at 2048px with showcase quality (97%, compression level 3)
  magical_lake: '/TwilightGame/assets-optimized/tiles/lake/magical_lake.png',
  // Bear house assets (seasonal variations for bear cave clearing)
  // Use original high-res 2100x2100 sprites for sharp rendering (multi-tile structure)
  bear_house_spring_summer:
    '/TwilightGame/assets-optimized/tiles/bear_cave/bear_cave_spring-summer.png',
  bear_house_autumn: '/TwilightGame/assets-optimized/tiles/bear_cave/bear_cave_autumn.png',
  bear_house_winter: '/TwilightGame/assets-optimized/tiles/bear_cave/bear_cave_winter.png',
  // Bee hive asset (no seasonality, appears in bear cave area)
  bee_hive: '/TwilightGame/assets-optimized/tiles/bear_cave/bee_hive.png',
};

// Farming assets - Use optimized versions for better performance
export const farmingAssets = {
  fallow: '/TwilightGame/assets-optimized/farming/fallow01.png',
  tilled: '/TwilightGame/assets-optimized/farming/tilled01.png',
  tilled_wet: '/TwilightGame/assets-optimized/farming/tilled_wet.png',
  seedling: '/TwilightGame/assets-optimized/farming/seedling.png',
  plant_pea_young: '/TwilightGame/assets-optimized/farming/plant_pea_young.png',
  plant_pea_adult: '/TwilightGame/assets-optimized/farming/plant_pea_adult.png',
  // Magic bean reuses the pea's young-stage art; only the adult stalk has unique art
  plant_magic_bean_young: '/TwilightGame/assets-optimized/farming/plant_pea_young.png',
  plant_magic_bean_adult: '/TwilightGame/assets-optimized/farming/plant_magic_bean_adult.png',
  plant_salad_young: '/TwilightGame/assets-optimized/farming/salad_young.png',
  plant_salad_adult: '/TwilightGame/assets-optimized/farming/salad_adult.png',
  plant_strawberry_young: '/TwilightGame/assets-optimized/farming/plant_strawberry_young.png',
  plant_strawberry_adult: '/TwilightGame/assets-optimized/farming/plant_strawberry_adult.png',
  plant_sunflower_young: '/TwilightGame/assets-optimized/farming/sunflower_young.png',
  plant_sunflower_adult: '/TwilightGame/assets-optimized/farming/sunflower_adult.png',
  plant_tomato_young: '/TwilightGame/assets-optimized/farming/tomato_young.png',
  plant_tomato_adult: '/TwilightGame/assets-optimized/farming/tomato_adult.png',
  plant_chili_young: '/TwilightGame/assets-optimized/farming/chili_young.png',
  plant_chili_adult: '/TwilightGame/assets-optimized/farming/chili_adult.png',
  plant_spinach_young: '/TwilightGame/assets-optimized/farming/spinach_young.png',
  plant_spinach_adult: '/TwilightGame/assets-optimized/farming/spinach_adult.png',
  plant_broccoli_young: '/TwilightGame/assets-optimized/farming/broccoli_young.png',
  plant_broccoli_adult: '/TwilightGame/assets-optimized/farming/broccoli_adult.png',
  plant_cauliflower_young: '/TwilightGame/assets-optimized/farming/cauliflower_young.png',
  plant_cauliflower_adult: '/TwilightGame/assets-optimized/farming/cauliflower_adult.png',
  plant_fairy_bluebell_seed: '/TwilightGame/assets-optimized/farming/fairy_bluebell_seed.png',
  plant_fairy_bluebell_young: '/TwilightGame/assets-optimized/farming/fairy_bluebell_young.png',
  plant_fairy_bluebell_adult: '/TwilightGame/assets-optimized/farming/fairy_bluebell_adult.png',
  plant_onion_young: '/TwilightGame/assets-optimized/farming/onion_young.png',
  plant_onion_adult: '/TwilightGame/assets-optimized/farming/onion_adult.png',
  plant_pumpkin_young: '/TwilightGame/assets-optimized/farming/pumpkin_young.png',
  plant_pumpkin_adult: '/TwilightGame/assets-optimized/farming/pumpkin_adult.png',
  plant_carrot_young: '/TwilightGame/assets-optimized/farming/carrot_young.png',
  plant_carrot_adult: '/TwilightGame/assets-optimized/farming/carrot_adult.png',
  plant_potato_young: '/TwilightGame/assets-optimized/farming/potato_young.png',
  plant_potato_adult: '/TwilightGame/assets-optimized/farming/potato_adult.png',
  plant_radish_young: '/TwilightGame/assets-optimized/farming/radishes_young.png',
  plant_radish_adult: '/TwilightGame/assets-optimized/farming/radishes_adult.png',
  plant_corn_young: '/TwilightGame/assets-optimized/farming/plant_corn_young.png',
  plant_corn_adult: '/TwilightGame/assets-optimized/farming/plant_corn_adult.png',
  plant_melon_young: '/TwilightGame/assets-optimized/farming/melon_young.png',
  plant_melon_adult: '/TwilightGame/assets-optimized/farming/melon_adult.png',
  plant_cucumber_young: '/TwilightGame/assets-optimized/farming/plant_cucumber_young.png',
  plant_cucumber_adult: '/TwilightGame/assets-optimized/farming/plant_cucumber_adult.png',
  wilted_plant: '/TwilightGame/assets-optimized/farming/wilted_plant.png',
  farm_fence: '/TwilightGame/assets-optimized/farming/farm_fence.png',
  farm_fence_side: '/TwilightGame/assets-optimized/farming/farm_fence_side.png',
  // Herbs — adult sprites used on the tile (shared key pattern: plant_<cropId>_adult)
  plant_thyme_adult: '/TwilightGame/assets-optimized/herbs/plant_thyme.png',
  plant_lavender_adult: '/TwilightGame/assets-optimized/herbs/lavender_bush.png',
  plant_lavender_winter: '/TwilightGame/assets-optimized/herbs/lavender_winter.png',
  plant_mint_adult: '/TwilightGame/assets-optimized/herbs/mint_bush.png',
};

/**
 * Look up a farming asset by a dynamically-built key (crop names arrive at
 * runtime from save data). Returns undefined for keys that don't exist so
 * callers can fall back to the generic sprite.
 */
export function lookupFarmingAsset(key: string): string | undefined {
  // The `in` check guarantees the keyof cast only hits real farmingAssets keys.
  return key in farmingAssets ? farmingAssets[key as keyof typeof farmingAssets] : undefined;
}

// Orchard assets — fruit tree sprites (seasonal + state-based)
export const orchardAssets = {
  apple_tree_spring: '/TwilightGame/assets-optimized/farming/orchard/apple_tree_spring.png',
  apple_tree_summer: '/TwilightGame/assets-optimized/farming/orchard/apple_tree_summer.png',
  apple_tree_autumn_sparse:
    '/TwilightGame/assets-optimized/farming/orchard/apple_tree_autumn_sparse.png',
  apple_tree_autumn_abundant:
    '/TwilightGame/assets-optimized/farming/orchard/apple_tree_autumn_abundant.png',
  apple_tree_after_harvest:
    '/TwilightGame/assets-optimized/farming/orchard/apple_tree_after_harvest.png',
  apple_tree_winter: '/TwilightGame/assets-optimized/farming/orchard/apple_tree_winter.png',
  apple_crop: '/TwilightGame/assets-optimized/farming/orchard/apple_crop.png',
};

// Herb assets — inventory sprites for herb seeds and harvested crops
export const herbAssets = {
  thyme_seeds: '/TwilightGame/assets-optimized/herbs/thyme_seeds.png',
  thyme_plant: '/TwilightGame/assets-optimized/herbs/plant_thyme.png',
  thyme_crop: '/TwilightGame/assets-optimized/herbs/thyme_bunch.png',
  lavender_seeds: '/TwilightGame/assets-optimized/herbs/lavender_seeds.png',
  lavender_plant: '/TwilightGame/assets-optimized/herbs/lavender_bush.png',
  lavender_crop: '/TwilightGame/assets-optimized/herbs/lavender_bunch.png',
  lavender_sprig: '/TwilightGame/assets-optimized/herbs/lavender_sprig.png',
  mint_seeds: '/TwilightGame/assets-optimized/herbs/mint_seeds.png',
  mint_plant: '/TwilightGame/assets-optimized/herbs/mint_bush.png',
  mint_crop: '/TwilightGame/assets-optimized/herbs/mint_bunch.png',
  mint_sprig: '/TwilightGame/assets-optimized/herbs/mint_sprig.png',
};

// Cooking assets - Prepared food items (cooked dishes)
export const cookingAssets = {
  apple_cobbler: '/TwilightGame/assets-optimized/cooking/apple_cobbler.png',
  chocolate_cake: '/TwilightGame/assets-optimized/cooking/chocolate_cake.png',
  cookies: '/TwilightGame/assets-optimized/cooking/cookies.png',
  corn_bread: '/TwilightGame/assets-optimized/cooking/corn_bread.png',
  corn_flour: '/TwilightGame/assets-optimized/cooking/corn_flour.png',
  crepes: '/TwilightGame/assets-optimized/cooking/crepes.png',
  cup_of_tea: '/TwilightGame/assets-optimized/cooking/cup_of_tea.png',
  french_toast: '/TwilightGame/assets-optimized/cooking/french_toast.png',
  garden_salad: '/TwilightGame/assets-optimized/cooking/garden_salad.png',
  ice_cream: '/TwilightGame/assets-optimized/cooking/ice_cream.png',
  marzipan_chocolates: '/TwilightGame/assets-optimized/cooking/marzipan_chocolates.png',
  melon_granita: '/TwilightGame/assets-optimized/cooking/melon_granita.png',
  pickled_onion: '/TwilightGame/assets-optimized/cooking/pickled_onion.png',
  potato_pizza: '/TwilightGame/assets-optimized/cooking/potato_pizza.png',
  pumpkin_pie: '/TwilightGame/assets-optimized/cooking/pumpkin_pie.png',
  roast_dinner: '/TwilightGame/assets-optimized/cooking/roast_dinner.png',
  spaghetti_dish: '/TwilightGame/assets-optimized/cooking/spaghetti_dish.png',
  cucumber_sandwich: '/TwilightGame/assets-optimized/cooking/cucumber_sandwich.png',
};

// Grocery assets - Cooking ingredients (raw items from shop)
export const groceryAssets = {
  allspice: '/TwilightGame/assets-optimized/items/grocery/allspice.png',
  baking_powder: '/TwilightGame/assets-optimized/items/grocery/baking_powder.png',
  basil: '/TwilightGame/assets-optimized/items/grocery/basil.png',
  bread: '/TwilightGame/assets-optimized/items/grocery/bread.png',
  butter: '/TwilightGame/assets-optimized/items/grocery/butter.png',
  buttermilk: '/TwilightGame/assets-optimized/items/grocery/buttermilk.png',
  canned_tomato: '/TwilightGame/assets-optimized/items/grocery/canned_tomato.png',
  canned_tuna: '/TwilightGame/assets-optimized/items/grocery/canned_tuna.png',
  carrot_bunch: '/TwilightGame/assets-optimized/items/grocery/carrot_bunch.png',
  chocolate_bar: '/TwilightGame/assets-optimized/items/grocery/chocolate_bar.png',
  chili_crop: '/TwilightGame/assets-optimized/items/grocery/chili_crop.png',
  chili_seeds: '/TwilightGame/assets-optimized/items/grocery/chili_seeds.png',
  cinnamon: '/TwilightGame/assets-optimized/items/grocery/cinnamon.png',
  cocoa_powder: '/TwilightGame/assets-optimized/items/grocery/cocoa_powder.png',
  corn_crop: '/TwilightGame/assets-optimized/items/grocery/corn_crop.png',
  cucumber_crop: '/TwilightGame/assets-optimized/items/grocery/cucumber_crop.png',
  cream: '/TwilightGame/assets-optimized/items/grocery/cream.png',
  curry: '/TwilightGame/assets-optimized/items/grocery/curry.png',
  dried_spaghetti: '/TwilightGame/assets-optimized/items/grocery/dried_spaghetti.png',
  egg: '/TwilightGame/assets-optimized/items/grocery/egg.png',
  fertiliser: '/TwilightGame/assets-optimized/items/grocery/fertiliser.png',
  flour: '/TwilightGame/assets-optimized/items/grocery/flour.png',
  gravy: '/TwilightGame/assets-optimized/items/grocery/gravy.png',
  whole_grain_wheat: '/TwilightGame/assets-optimized/items/grocery/whole_grain_wheat.png',
  hazelnuts: '/TwilightGame/assets-optimized/items/grocery/hazelnuts.png',
  honey: '/TwilightGame/assets-optimized/items/grocery/honey.png',
  lemon: '/TwilightGame/assets-optimized/items/grocery/lemon.png',
  meat: '/TwilightGame/assets-optimized/items/grocery/meat.png',
  melon_crop: '/TwilightGame/assets-optimized/items/grocery/melon_crop.png',
  milk: '/TwilightGame/assets-optimized/items/grocery/milk.png',
  minced_meat: '/TwilightGame/assets-optimized/items/grocery/minced_meat.png',
  rice: '/TwilightGame/assets-optimized/items/grocery/rice.png',
  rosemary: '/TwilightGame/assets-optimized/items/grocery/rosemary.png',
  sack_of_potatoes: '/TwilightGame/assets-optimized/items/grocery/sack_of_potatoes.png',
  salt: '/TwilightGame/assets-optimized/items/grocery/salt.png',
  sugar: '/TwilightGame/assets-optimized/items/grocery/sugar.png',
  tea: '/TwilightGame/assets-optimized/items/grocery/tea.png',
  thyme: '/TwilightGame/assets-optimized/items/grocery/thyme.png',
  tomato: '/TwilightGame/assets-optimized/items/grocery/tomato.png',
  vanilla_pods: '/TwilightGame/assets-optimized/items/grocery/vanilla_pods.png',
  yeast: '/TwilightGame/assets-optimized/items/grocery/yeast.png',
  olive_oil: '/TwilightGame/assets-optimized/items/grocery/olive_oil.png',
  sunflower_oil: '/TwilightGame/assets-optimized/items/grocery/sunflower_oil.png',
  strawberry_jam: '/TwilightGame/assets-optimized/items/grocery/strawberry_jam.png',
  cheese: '/TwilightGame/assets-optimized/items/grocery/cheese.png',
  spinach_bundle: '/TwilightGame/assets-optimized/items/grocery/spinach_bundle.png',
  almonds: '/TwilightGame/assets-optimized/items/grocery/almonds.png',
  salad_head: '/TwilightGame/assets-optimized/items/grocery/salad_head.png',
  broccoli_head: '/TwilightGame/assets-optimized/items/grocery/broccoli_head.png',
  cauliflower_crop: '/TwilightGame/assets-optimized/items/grocery/cauliflower_crop.png',
  blueberries_crop: '/TwilightGame/assets-optimized/items/grocery/blueberries_crop.png',
  onion_bunch: '/TwilightGame/assets-optimized/items/grocery/onion_bunch.png',
  onion_sets: '/TwilightGame/assets-optimized/items/grocery/onion_sets.png',
  seed_potatoes: '/TwilightGame/assets-optimized/items/grocery/seed_potatoes.png',
  pumpkin: '/TwilightGame/assets-optimized/items/grocery/pumpkin.png',
  pumpkin_seeds: '/TwilightGame/assets-optimized/items/grocery/pumpkin_seeds.png',
  pepper: '/TwilightGame/assets-optimized/items/grocery/pepper.png',
  vinegar: '/TwilightGame/assets-optimized/items/grocery/vinegar.png',
  terracotta_pot: '/TwilightGame/assets-optimized/items/grocery/terracotta_pot.png',
  vase: '/TwilightGame/assets-optimized/items/grocery/vase.png',
  pea_seeds: '/TwilightGame/assets-optimized/items/grocery/pea_seeds.png',
  pea_crop: '/TwilightGame/assets-optimized/items/grocery/pea_crop.png',
};

// Magical ingredient assets (for witch shop - sellable but not purchasable)
export const magicalAssets = {
  dragonfly_wings: '/TwilightGame/assets-optimized/items/magical/forageable/dragonfly_wings.png',
  moonpetal_flower: '/TwilightGame/assets-optimized/items/magical/forageable/moonpetal_flower.png',
  addersmeat_flower:
    '/TwilightGame/assets-optimized/items/magical/forageable/addersmeat_flower.png',
  luminescent_toadstool:
    '/TwilightGame/assets-optimized/items/magical/forageable/luminescent_toadstool_ingredient.png',
  eye_of_newt: '/TwilightGame/assets-optimized/items/magical/forageable/eye_of_newt.png',
  wolfsbane_ingredient:
    '/TwilightGame/assets-optimized/items/magical/forageable/wolfsbane_ingredient.png',
  shrinking_violet_ingredient:
    '/TwilightGame/assets-optimized/items/magical/forageable/shrinking_violet_ingredient.png',
  frost_flower: '/TwilightGame/assets-optimized/items/magical/forageable/frost_flower.png',
  ghost_lichen: '/TwilightGame/assets-optimized/items/magical/forageable/ghost_lichen.png',
  giant_mushroom_cap:
    '/TwilightGame/assets-optimized/items/magical/forageable/giant_mushroom_cap.png',
  sakura_petal: '/TwilightGame/assets-optimized/items/magical/forageable/sakura_petals.png',
  feather: '/TwilightGame/assets-optimized/items/magical/forageable/feather.png',
  forest_mushroom:
    '/TwilightGame/assets-optimized/items/magical/forageable/forest_mushroom_ingredient.png',
  phoenix_ash: '/TwilightGame/assets-optimized/items/magical/shop/phoenix_ash.png',
  shadow_essence: '/TwilightGame/assets-optimized/items/magical/shop/shadow_essence.png',
  rose_crop: '/TwilightGame/assets-optimized/items/rose_crop.png',
  rose_red_crop: '/TwilightGame/assets-optimized/items/rose_red_crop.png',
  heather_sprig: '/TwilightGame/assets-optimized/items/decoration/heather_sprig.png',
  red_berries: '/TwilightGame/assets-optimized/items/decoration/red_berries.png',
  spruce_sprig: '/TwilightGame/assets-optimized/items/decoration/spruce_sprig.png',
  maple_leaf: '/TwilightGame/assets-optimized/items/decoration/maple_leaf.png',
  woodland_wreath: '/TwilightGame/assets-optimized/items/decoration/woodland_wreath.png',
  mushras_wreath: '/TwilightGame/assets-optimized/items/decoration/mushras_wreath.png',
  history_book: '/TwilightGame/assets-optimized/items/magical/quest/history_book.png',
  golden_apple: '/TwilightGame/assets-optimized/items/magical/quest/golden_apple.png',
  hearthstone: '/TwilightGame/assets-optimized/items/magical/quest/hearthstone.png',
};

// Potion assets - Brewed magical potions (results from brewing recipes)
// These are produced via the MagicManager brewing system, similar to how food is produced via cooking
export const potionAssets = {
  friendship_elixir: '/TwilightGame/assets-optimized/items/magical/potions/friendship_elixir.png',
  bitter_grudge: '/TwilightGame/assets-optimized/items/magical/potions/bitter_grudge.png',
  glamour_draught: '/TwilightGame/assets-optimized/items/magical/potions/glamour_draught.png',
  beastward_balm: '/TwilightGame/assets-optimized/items/magical/potions/beastward_balm.png',
  wakefulness_brew: '/TwilightGame/assets-optimized/items/magical/potions/wakefulness_brew.png',
  revealing_tonic: '/TwilightGame/assets-optimized/items/magical/potions/revealing_tonic.png',
  raincaller: '/TwilightGame/assets-optimized/items/magical/potions/raincaller.png',
  sunburst: '/TwilightGame/assets-optimized/items/magical/potions/sunburst.png',
  snowglobe: '/TwilightGame/assets-optimized/items/magical/potions/snowglobe.png',
  cherry_blossom: '/TwilightGame/assets-optimized/items/magical/potions/cherry_blossom.png',
  mistweaver: '/TwilightGame/assets-optimized/items/magical/potions/mistweaver.png',
  verdant_surge: '/TwilightGame/assets-optimized/items/magical/potions/verdant_surge.png',
  beast_tongue: '/TwilightGame/assets-optimized/items/magical/potions/beast_tongue.png',
  healing_salve: '/TwilightGame/assets-optimized/items/magical/potions/healing_salve.png',
  drink_me: '/TwilightGame/assets-optimized/items/magical/potions/drink_me.png',
  eat_me: '/TwilightGame/assets-optimized/items/magical/potions/eat_me.png',
  // Level 3: Full Witch potions
  dawns_herald: '/TwilightGame/assets-optimized/items/magical/potions/dawns_herald.png',
  harvest_moon: '/TwilightGame/assets-optimized/items/magical/potions/harvest_moon.png',
  homeward: '/TwilightGame/assets-optimized/items/magical/potions/homeward.png',
  quality_blessing: '/TwilightGame/assets-optimized/items/magical/potions/quality_blessing.png',
  time_skip: '/TwilightGame/assets-optimized/items/magical/potions/time_skip.png',
  elixir_of_flight: '/TwilightGame/assets-optimized/items/magical/potions/elixir_of_flight.png',
  // Quest potions (received as gifts, not brewed)
  fairy_form_potion: '/TwilightGame/assets-optimized/items/magical/quest/fairy_form_potion.png',
};

// NPC assets - Use optimized versions (1024px, 97% quality) for in-game, originals for portraits
export const npcAssets = {
  mary_stand: '/TwilightGame/assets-optimized/npcs/mary/mary_stand.png',
  mary_portrait: '/TwilightGame/assets-optimized/npcs/mary/mary_portrait.png',
  // Mary, the little girl, skipping (drawn facing left)
  mary_skip_1: '/TwilightGame/assets-optimized/npcs/mary/mary_skip_1.png',
  mary_skip_2: '/TwilightGame/assets-optimized/npcs/mary/mary_skip_2.png',
  mary_skip_3: '/TwilightGame/assets-optimized/npcs/mary/mary_skip_3.png',
  // ...and from behind, walking up
  mary_up_1: '/TwilightGame/assets-optimized/npcs/mary/mary_up_1.png',
  mary_up_2: '/TwilightGame/assets-optimized/npcs/mary/mary_up_2.png',
  mary_up_stand: '/TwilightGame/assets-optimized/npcs/mary/mary_up_stand.png',
  // ...and towards us, walking down
  mary_down_1: '/TwilightGame/assets-optimized/npcs/mary/mary_down_1.png',
  mary_down_2: '/TwilightGame/assets-optimized/npcs/mary/mary_down_2.png',
  mary_down_3: '/TwilightGame/assets-optimized/npcs/mary/mary_down_3.png',
  // Cat assets: Using originals (in subfolder, not auto-optimized by script)
  cat_sleeping_01: '/TwilightGame/assets-optimized/npcs/cat/cat_sleeping_01.png',
  cat_sleeping_02: '/TwilightGame/assets-optimized/npcs/cat/cat_sleeping_02.png',
  cat_sleeping_angry: '/TwilightGame/assets-optimized/npcs/cat/cat_sleeping_angry.png',
  cat_stand_01: '/TwilightGame/assets-optimized/npcs/cat/cat_stand_01.png',
  cat_stand_02: '/TwilightGame/assets-optimized/npcs/cat/cat_stand_02.png',
  cat_portrait: '/TwilightGame/assets-optimized/npcs/cat/cat_sleeping_01.png',
  elderly_01: '/TwilightGame/assets-optimized/npcs/elderly_01.png',
  elderly_02: '/TwilightGame/assets-optimized/npcs/elderly_02.png',
  elderly_portrait: '/TwilightGame/assets-optimized/npcs/elderly_01.png',
  old_woman_01: '/TwilightGame/assets-optimized/npcs/old_woman_knitting_01.png',
  old_woman_02: '/TwilightGame/assets-optimized/npcs/old_woman_knitting_02.png',
  old_woman_portrait: '/TwilightGame/assets-optimized/npcs/old_woman_knitting_02.png',
  // Fox shopkeeper (fox_shopkeeper/ subfolder)
  shopkeeper_fox_01: '/TwilightGame/assets-optimized/npcs/fox_shopkeeper/shop_keeper_fox_01.png',
  shopkeeper_fox_02: '/TwilightGame/assets-optimized/npcs/fox_shopkeeper/shop_keeper_fox_02.png',
  shopkeeper_fox_portrait:
    '/TwilightGame/assets-optimized/npcs/fox_shopkeeper/shop_keeper_fox_01.png',
  // Walk animation frames (4-frame cycle)
  shopkeeper_fox_walk_01: '/TwilightGame/assets-optimized/npcs/fox_shopkeeper/fox_walk_01.png',
  shopkeeper_fox_walk_02: '/TwilightGame/assets-optimized/npcs/fox_shopkeeper/fox_walk_02.png',
  shopkeeper_fox_walk_03: '/TwilightGame/assets-optimized/npcs/fox_shopkeeper/fox_walk_03.png',
  shopkeeper_fox_walk_04: '/TwilightGame/assets-optimized/npcs/fox_shopkeeper/fox_walk_04.png',
  dog_01: '/TwilightGame/assets-optimized/npcs/dog_01.png',
  dog_02: '/TwilightGame/assets-optimized/npcs/dog_02.png',
  dog_portrait: '/TwilightGame/assets-optimized/npcs/dog_01.png',
  mum_01: '/TwilightGame/assets-optimized/npcs/mum_01.png',
  mum_02: '/TwilightGame/assets-optimized/npcs/mum_02.png',
  mum_portrait: '/TwilightGame/assets-optimized/npcs/mum_01.png',
  // Mordecai's magical projection (Wizard Trials cutscenes only — not a walkable NPC)
  mordecai_projection: '/TwilightGame/assets-optimized/npcs/mordecai/mordecai_projection.png',
  // Mordecai's time bubble and freed wizard form (Wizard Trials epilogue — walkable NPC)
  wizard_timebubble: '/TwilightGame/assets-optimized/npcs/mordecai/wizard_timebubble.png',
  wizard_mordecai: '/TwilightGame/assets-optimized/npcs/mordecai/wizard_mordecai.png',
  spring_periwinkle_01:
    '/TwilightGame/assets-optimized/npcs/spring_periwinkle/spring_periwinkle.png',
  spring_periwinkle_02:
    '/TwilightGame/assets-optimized/npcs/spring_periwinkle/spring_periwinkle1.png',
  spring_periwinkle_portrait:
    '/TwilightGame/assets-optimized/npcs/spring_periwinkle/spring_periwinkle.png',
  // Umbra Wolf assets (forest creature)
  umbrawolf_standing1: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_standing1.png',
  umbrawolf_standing2: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_standing2.png',
  umbrawolf_sitting_01: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_sitting_01.png',
  umbrawolf_sitting_02: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_sitting_02.png',
  umbrawolf_front: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_front.png',
  umbrawolf_back: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_back.png',
  umbrawolf_portrait: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_front.png',
  // Walking animation frames (facing right - flip for left)
  umbrawolf_walk1: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf1.png',
  umbrawolf_walk2: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf2.png',
  umbrawolf_walk3: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf3.png',
  umbrawolf_walk4: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf4.png',
  umbrawolf_walk5: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf5.png',
  umbrawolf_walk6: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf6.png',
  // Combat action sprites (used in fight UI)
  umbrawolf_attacking: '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_attacking.png',
  umbrawolf_attacking_block:
    '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_attacking_block.png',
  umbrawolf_attacking_duck:
    '/TwilightGame/assets-optimized/npcs/umbra_wolf/umbrawolf_attacking_duck.png',
  // King Lava Frog (boss of the lava caverns)
  king_lava_frog_01: '/TwilightGame/assets-optimized/npcs/king_lava_frog/king_lava_frog01.png',
  king_lava_frog_02: '/TwilightGame/assets-optimized/npcs/king_lava_frog/king_lava_frog02.png',
  king_lava_frog_portrait:
    '/TwilightGame/assets-optimized/npcs/king_lava_frog/king_lava_frog01.png',
  // Lava Frog Workers (wander the procedural lava levels)
  lava_frog_worker_01:
    '/TwilightGame/assets-optimized/npcs/king_lava_frog/lava_frog/lava_frog_worker01.png',
  lava_frog_worker_02:
    '/TwilightGame/assets-optimized/npcs/king_lava_frog/lava_frog/lava_frog_worker02.png',
  // Goblin (mine creature - spawns every 5th cave level)
  goblin_idle: '/TwilightGame/assets-optimized/npcs/mine/goblin_idle.png',
  goblin_walk1: '/TwilightGame/assets-optimized/npcs/mine/goblin_walk1.png',
  goblin_walk2: '/TwilightGame/assets-optimized/npcs/mine/goblin_walk2.png',
  goblin_portrait: '/TwilightGame/assets/npcs/mine/goblin01.gif',
  // Small mine creatures (PLACEHOLDERS until drawn: scripts/build-mine-art.mjs)
  // 1 stands; 2-4 step with one foot, 5-7 with the other
  grumblestone_1: '/TwilightGame/assets-optimized/npcs/mine_creatures/grumblestone_1.png',
  grumblestone_2: '/TwilightGame/assets-optimized/npcs/mine_creatures/grumblestone_2.png',
  grumblestone_3: '/TwilightGame/assets-optimized/npcs/mine_creatures/grumblestone_3.png',
  grumblestone_4: '/TwilightGame/assets-optimized/npcs/mine_creatures/grumblestone_4.png',
  grumblestone_5: '/TwilightGame/assets-optimized/npcs/mine_creatures/grumblestone_5.png',
  grumblestone_6: '/TwilightGame/assets-optimized/npcs/mine_creatures/grumblestone_6.png',
  grumblestone_7: '/TwilightGame/assets-optimized/npcs/mine_creatures/grumblestone_7.png',
  shardling_idle: '/TwilightGame/assets-optimized/npcs/mine_creatures/shardling_idle.png',
  shardling_blink: '/TwilightGame/assets-optimized/npcs/mine_creatures/shardling_blink.png',
  shardling_walk1: '/TwilightGame/assets-optimized/npcs/mine_creatures/shardling_walk1.png',
  shardling_walk2: '/TwilightGame/assets-optimized/npcs/mine_creatures/shardling_walk2.png',
  toadgrump_idle: '/TwilightGame/assets-optimized/npcs/mine_creatures/toadgrump_idle.png',
  toadgrump_blink: '/TwilightGame/assets-optimized/npcs/mine_creatures/toadgrump_blink.png',
  toadgrump_walk1: '/TwilightGame/assets-optimized/npcs/mine_creatures/toadgrump_walk1.png',
  toadgrump_walk2: '/TwilightGame/assets-optimized/npcs/mine_creatures/toadgrump_walk2.png',
  // Goddess of Eyes
  goddess_of_eyes_open: '/TwilightGame/assets-optimized/npcs/goddess_of_eyes/goddess_of_eyes1.png',
  goddess_of_eyes_closed:
    '/TwilightGame/assets-optimized/npcs/goddess_of_eyes/goddess_of_eyes2.png',
  // Ghost Queen / Queen Avaricia assets
  ghost_invisible: '/TwilightGame/assets-optimized/npcs/ghost_queen/ghost_invisible.png',
  queen_avaricia_open_eyes:
    '/TwilightGame/assets-optimized/npcs/queen_avaricia/queen_avaricia_open_eyes.png',
  queen_avaricia_closed_eyes:
    '/TwilightGame/assets-optimized/npcs/queen_avaricia/queen_avaricia_closed_eyes.png',
  queen_avaricia_portrait:
    '/TwilightGame/assets-optimized/npcs/queen_avaricia/queen_avaricia_open_eyes.png',
  // Witch Wolf assets (rare forest creature with blinking animation)
  witch_wolf_01: '/TwilightGame/assets-optimized/npcs/witch/witch_wolf_01.png',
  witch_wolf_02: '/TwilightGame/assets-optimized/npcs/witch/witch_wolf_02.png',
  witch_wolf_portrait: '/TwilightGame/assets-optimized/npcs/witch/witch_wolf_01.png',
  // Chill Bear assets (peaceful forest creature drinking tea)
  chill_bear_01: '/TwilightGame/assets-optimized/npcs/bear/chill_bear_tea_01.png',
  chill_bear_02: '/TwilightGame/assets-optimized/npcs/bear/chill_bear_tea_02.png',
  chill_bear_portrait: '/TwilightGame/assets-optimized/npcs/bear/chill_bear_tea_01.png',
  // Stella assets (fairy of the deep forest)
  stella_01: '/TwilightGame/assets-optimized/npcs/stella/stella_01.png',
  stella_02: '/TwilightGame/assets-optimized/npcs/stella/stella_02.png',
  stella_portrait: '/TwilightGame/assets-optimized/npcs/stella/stella_01.png',
  // Morgan assets (fairy companion)
  morgan_01: '/TwilightGame/assets-optimized/npcs/morgan/morgan_01.png',
  morgan_02: '/TwilightGame/assets-optimized/npcs/morgan/morgan_02.png',
  morgan_portrait: '/TwilightGame/assets-optimized/npcs/morgan/morgan_01.png',
  // Bunnyfly assets (forest creature - butterfly-bunny hybrid)
  // Using originals (1000x1000) for maximum quality - small creatures need crisp detail
  bunnyfly_01: '/TwilightGame/assets-optimized/npcs/bunnyfly_01.png',
  bunnyfly_02: '/TwilightGame/assets-optimized/npcs/bunnyfly_02.png',
  bunnyfly_portrait: '/TwilightGame/assets-optimized/npcs/bunnyfly_01.png',
  // Sparrow assets (forest bird - animated takeoff/landing/flight)
  // Using originals for maximum quality - small creatures need crisp detail
  sparrow_sitting: '/TwilightGame/assets-optimized/npcs/sparrow/sparrow_sitting.png',
  sparrow_takeoff_01: '/TwilightGame/assets-optimized/npcs/sparrow/sparrow_takeoff01.png',
  sparrow_takeoff_02: '/TwilightGame/assets-optimized/npcs/sparrow/sparrow_takeoff02.png',
  sparrow_takeoff_03: '/TwilightGame/assets-optimized/npcs/sparrow/sparrow_takeoff03.png',
  sparrow_takeoff_04: '/TwilightGame/assets-optimized/npcs/sparrow/sparrow_takeoff04.png',
  sparrow_flight_wings_up:
    '/TwilightGame/assets-optimized/npcs/sparrow/sparrow_flight_wings_up.png',
  sparrow_flight_wings_down:
    '/TwilightGame/assets-optimized/npcs/sparrow/sparrow_flight_wings_down.png',
  sparrow_portrait: '/TwilightGame/assets-optimized/npcs/sparrow/sparrow_sitting.png',
  // Nigel the bat (tool pedlar - in the cave, or the village at night)
  nigel_waiting_1: '/TwilightGame/assets-optimized/npcs/nigel/nigel_waiting_1.png',
  nigel_waiting_2: '/TwilightGame/assets-optimized/npcs/nigel/nigel_waiting_2.png',
  nigel_waiting_blink: '/TwilightGame/assets-optimized/npcs/nigel/nigel_waiting_blink.png',
  nigel_left_1: '/TwilightGame/assets-optimized/npcs/nigel/nigel_left_1.png',
  nigel_left_2: '/TwilightGame/assets-optimized/npcs/nigel/nigel_left_2.png',
  nigel_right_1: '/TwilightGame/assets-optimized/npcs/nigel/nigel_right_1.png',
  nigel_right_2: '/TwilightGame/assets-optimized/npcs/nigel/nigel_right_2.png',
  nigel_portrait: '/TwilightGame/assets-optimized/npcs/nigel/nigel_left_1.png',
  // Mr Acorn, the travelling salesman (a red squirrel): standing, and a blink as his bell swings
  mr_acorn_01: '/TwilightGame/assets-optimized/npcs/mr_acorn/mr_acorn_01.png',
  mr_acorn_02: '/TwilightGame/assets-optimized/npcs/mr_acorn/mr_acorn_02.png',
  // Eugene the owl (forest bird - asleep by day, awake at night)
  eugene_asleep_1: '/TwilightGame/assets-optimized/npcs/eugene/eugene_asleep_1.png',
  eugene_asleep_2: '/TwilightGame/assets-optimized/npcs/eugene/eugene_asleep_2.png',
  eugene_awake_1: '/TwilightGame/assets-optimized/npcs/eugene/eugene_awake_1.png',
  eugene_awake_2: '/TwilightGame/assets-optimized/npcs/eugene/eugene_awake_2.png',
  eugene_portrait: '/TwilightGame/assets-optimized/npcs/eugene/eugene_awake_1.png',
  // The lost kitten (village well discovery quest — by the well until the
  // player decides; in the upstairs bedroom once adopted)
  kitten: '/TwilightGame/assets-optimized/npcs/kitten/kitten.png',
  kitten_portrait: '/TwilightGame/assets-optimized/npcs/kitten/kitten.png',
  // Duck assets (pond creature)
  duck_01: '/TwilightGame/assets-optimized/npcs/duck_01.png',
  duck_02: '/TwilightGame/assets-optimized/npcs/duck_02.png',
  duck_portrait: '/TwilightGame/assets-optimized/npcs/duck_01.png',
  // Cow assets (farm animal - gives milk)
  cow_01: '/TwilightGame/assets-optimized/npcs/cow/cow_01.png',
  cow_02: '/TwilightGame/assets-optimized/npcs/cow/cow_02.png',
  cow_portrait: '/TwilightGame/assets-optimized/npcs/cow/cow_01.png',
  // Mother Sea assets (spirit of the sea - at the Sea Side in winter)
  mother_sea_01: '/TwilightGame/assets-optimized/npcs/mother_sea/mother-sea_01.png',
  mother_sea_02: '/TwilightGame/assets-optimized/npcs/mother_sea/mother-sea_02.png',
  mother_sea_portrait: '/TwilightGame/assets-optimized/npcs/mother_sea/mother-sea_01.png',
  // Mushra assets (friendly mushroom creature)
  mushra_01: '/TwilightGame/assets-optimized/npcs/mushra/mushra_01.png',
  mushra_02: '/TwilightGame/assets-optimized/npcs/mushra/mushra_02.png',
  mushra_portrait: '/TwilightGame/assets-optimized/npcs/mushra/mushra_01.png',
  // Deer assets (forest creature)
  deer_01: '/TwilightGame/assets-optimized/npcs/deer/deer_01.png',
  deer_02: '/TwilightGame/assets-optimized/npcs/deer/deer_02.png',
  deer_03: '/TwilightGame/assets-optimized/npcs/deer/deer_03.png',
  deer_portrait: '/TwilightGame/assets-optimized/npcs/deer/deer_01.png',
  // Puffle assets (cute forest creature, always appears with Suffle)
  puffle_01: '/TwilightGame/assets-optimized/npcs/puffle/puffle_01.png',
  puffle_02: '/TwilightGame/assets-optimized/npcs/puffle/puffle_02.png',
  puffle_portrait: '/TwilightGame/assets-optimized/npcs/puffle/puffle_01.png',
  // Suffle assets (cute forest creature, always appears with Puffle)
  suffle_01: '/TwilightGame/assets-optimized/npcs/suffle/suffle_01.png',
  suffle_02: '/TwilightGame/assets-optimized/npcs/suffle/suffle_02.png',
  suffle_portrait: '/TwilightGame/assets-optimized/npcs/suffle/suffle_01.png',
  // Professor Birdimen assets (scholarly bird character)
  professor_birdimen_01:
    '/TwilightGame/assets-optimized/npcs/professor_birdimen/professor_birdimen_01.png',
  professor_birdimen_02:
    '/TwilightGame/assets-optimized/npcs/professor_birdimen/professor_birdimen_02.png',
  professor_birdimen_portrait:
    '/TwilightGame/assets-optimized/npcs/professor_birdimen/professor_birdimen_01.png',
  // Possum assets (forest creature - plays dead when approached)
  possum_walking_01: '/TwilightGame/assets-optimized/npcs/possum/possum_walking01.png',
  possum_walking_02: '/TwilightGame/assets-optimized/npcs/possum/possum_walking02.png',
  possum_walking_03: '/TwilightGame/assets-optimized/npcs/possum/possum_walking03.png',
  possum_sitting: '/TwilightGame/assets-optimized/npcs/possum/possum_sitting.png',
  possum_dead: '/TwilightGame/assets-optimized/npcs/possum/possum_dead.png',
  possum_portrait: '/TwilightGame/assets-optimized/npcs/possum/possum_dead.png',
  // Queen Celestia assets (fairy queen of the deep forest)
  celestia: '/TwilightGame/assets-optimized/npcs/celestia/celistia.png',
  celestia_portrait: '/TwilightGame/assets-optimized/npcs/celestia/celistia.png',
  // Davead the Flamingo (mushroom forest expat)
  davead_01: '/TwilightGame/assets-optimized/npcs/flamingo/davead_the_flamingo01.png',
  davead_02: '/TwilightGame/assets-optimized/npcs/flamingo/davead_the_flamingo02.png',
  davead_portrait: '/TwilightGame/assets-optimized/npcs/flamingo/davead_the_flamingo01.png',
  // Shella assets (food truck vendor - Sea Side, summer only)
  shella_food_truck_1: '/TwilightGame/assets-optimized/npcs/shella/food_truck1.png',
  shella_food_truck_2: '/TwilightGame/assets-optimized/npcs/shella/food_truck2.png',
  shella_portrait: '/TwilightGame/assets-optimized/npcs/shella/food_truck1.png',
};

// Player assets (add your custom sprites here when ready)
export const playerAssets = {
  // Example: down_0: '/TwilightGame/assets/player/down_0.png',
};

// Fairy transformation assets - Used when player is transformed into a fairy
// Directional sprites with 2-frame animation per direction
// Right-facing sprites use flipped left sprites (handled in sprite rendering)
export const fairyAssets = {
  // Down-facing
  down_01: '/TwilightGame/assets-optimized/character1/fairy/down_fairy_spell01.png',
  down_02: '/TwilightGame/assets-optimized/character1/fairy/down_fairy_spell02.png',
  // Up-facing
  up_01: '/TwilightGame/assets-optimized/character1/fairy/up_fairy_spell01.png',
  up_02: '/TwilightGame/assets-optimized/character1/fairy/up_fairy_spell02.png',
  // Left-facing (also used for right with horizontal flip)
  left_01: '/TwilightGame/assets-optimized/character1/fairy/left_fairy_spell01.png',
  left_02: '/TwilightGame/assets-optimized/character1/fairy/left_fairy_spell02.png',
};

// Animation assets - Animated GIFs for environmental effects
// Note: Most GIFs are optimized by the asset pipeline (resized to 512x512 with gifsicle)
// Some GIFs use original size when specified (e.g., dragonfly_stream)
export const animationAssets = {
  cave_drip: '/TwilightGame/assets/effects/cave-drip/atlas.png',
  // Sprite sheets built from the source GIFs by scripts/optimize-assets.js; each
  // has a `.sheet.json` sidecar with the frame delays (utils/pixi/AnimationLayer.ts).
  cherry_spring_petals: '/TwilightGame/assets-optimized/animations/cherry_spring_petals.sheet.png',
  dragonfly_stream: '/TwilightGame/assets-optimized/animations/dragonfly_stream.sheet.png',
  bees: '/TwilightGame/assets-optimized/animations/bees.sheet.png',
  fire: '/TwilightGame/assets-optimized/animations/fire/fire.sheet.png',
  // Future animations:
  // rain: '/TwilightGame/assets-optimized/animations/rain.gif',
  // snow: '/TwilightGame/assets-optimized/animations/snow.gif',
  fireflies: '/TwilightGame/assets-optimized/animations/fireflies.sheet.png',
};

// Pre-rendered Blender weather instrument. Order: base, turning arrow, weather signs.
export const weatherVaneAssets = {
  base: '/TwilightGame/assets/effects/weather-vane/base.png',
  rotor: '/TwilightGame/assets/effects/weather-vane/rotor-atlas.png',
  signs: '/TwilightGame/assets/effects/weather-vane/sign-atlas.png',
};

// Particle assets - PNG sprites for weather particle systems
export const particleAssets = {
  rain: '/TwilightGame/assets/particles/rain.png',
  snow: '/TwilightGame/assets/particles/snow.png',
  cherry_blossom: '/TwilightGame/assets/particles/cherry_blossom.png',
  fog: '/TwilightGame/assets/particles/fog.png',
  mist: '/TwilightGame/assets/particles/mist.png',
};

// UI assets - Interface elements (bookshelf, wallet, etc.)
export const uiAssets = {
  bookshelf_base: '/TwilightGame/assets-optimized/ui/bookshelf_base.png',
  book_recipes: '/TwilightGame/assets-optimized/ui/book_recipes.png',
  book_magic: '/TwilightGame/assets-optimized/ui/book_magic.png',
  book_journal: '/TwilightGame/assets-optimized/ui/book_journal.png',
  book_photo_album: '/TwilightGame/assets-optimized/ui/book_photo_album.png',
  wallet: '/TwilightGame/assets-optimized/ui/wallet.png',
  satchel: '/TwilightGame/assets-optimized/ui/satchel.png',
  // Pieces of the conversation box and bookshelf, cut by scripts/build-panel-art.mjs
  panel_frame: '/TwilightGame/assets-optimized/ui/panel_frame.png',
  panel_sign: '/TwilightGame/assets-optimized/ui/panel_sign.png',
  panel_arrow: '/TwilightGame/assets-optimized/ui/panel_arrow.png',
  panel_shelf: '/TwilightGame/assets-optimized/ui/panel_shelf.png',
  // Open book UI - cottagecore book backgrounds for recipe/magic menus
  openbook_ui: '/TwilightGame/assets-optimized/ui/openbook_ui.png',
  magicbook_ui: '/TwilightGame/assets-optimized/ui/magicbook_ui.png',
};

// Dialogue UI assets - Animated dialogue window frames
export const dialogueAssets = {
  // Animation frames for dialogue window (subtle animation effect)
  frame_01: '/TwilightGame/assets-optimized/dialogue/dialog_01.png',
  frame_02: '/TwilightGame/assets-optimized/dialogue/dialog_02.png',
  frame_03: '/TwilightGame/assets-optimized/dialogue/dialog_03.png',
  frame_04: '/TwilightGame/assets-optimized/dialogue/dialog_04.png',
  frame_05: '/TwilightGame/assets-optimized/dialogue/dialog_05.png',
  frame_06: '/TwilightGame/assets-optimized/dialogue/dialog_06.png',
};

// Dialogue character sprites - Special artwork for dialogue scenes (larger, more expressive)
// These are optional - NPCs will fall back to portraitSprite > sprite if not defined
// Organised by NPC with expression variants (default, smile, happy, thinky, etc.)
export const dialogueSpriteAssets = {
  // Mum dialogue expressions (default, happy, smile)
  mum: {
    default: '/TwilightGame/assets-optimized/npcs/mum/dialogue/mum_default.png',
    happy: '/TwilightGame/assets-optimized/npcs/mum/dialogue/mum_happy.png',
    smile: '/TwilightGame/assets-optimized/npcs/mum/dialogue/mum_smile.png',
  },
  // Mushra dialogue expressions (default, smile)
  mushra: {
    default: '/TwilightGame/assets-optimized/npcs/mushra/dialogue/mushra_default.png',
    smile: '/TwilightGame/assets-optimized/npcs/mushra/dialogue/mushra_smile.png',
  },
  // Shella dialogue expressions (default, serious)
  shella: {
    default: '/TwilightGame/assets-optimized/npcs/shella/shella_talk.png',
    serious: '/TwilightGame/assets-optimized/npcs/shella/shella_talk_2.png',
  },
  // Add more NPCs as artwork becomes available
  // shopkeeper: { default: '...', happy: '...', etc. },
};

// Item assets - Inventory items, tools, seeds, resources
export const itemAssets = {
  hoe: '/TwilightGame/assets-optimized/items/hoe.png',
  watering_can: '/TwilightGame/assets-optimized/items/watering_can.png',
  // Mining (PLACEHOLDERS until drawn: scripts/build-mine-art.mjs)
  stone: '/TwilightGame/assets-optimized/items/minerals/stone.png',
  coal: '/TwilightGame/assets-optimized/items/minerals/coal.png',
  copper_ore: '/TwilightGame/assets-optimized/items/minerals/copper.png',
  iron_ore: '/TwilightGame/assets-optimized/items/minerals/iron.png',
  gold_ore: '/TwilightGame/assets-optimized/items/minerals/gold.png',
  quartz: '/TwilightGame/assets-optimized/items/minerals/quartz.png',
  amethyst: '/TwilightGame/assets-optimized/items/minerals/amethyst.png',
  crystal_garden: '/TwilightGame/assets-optimized/items/minerals/crystal_garden.png',
  pickaxe: '/TwilightGame/assets-optimized/items/minerals/pickaxe.png',
  pickaxe_copper: '/TwilightGame/assets-optimized/items/minerals/pickaxe_copper.png',
  pickaxe_iron: '/TwilightGame/assets-optimized/items/minerals/pickaxe_iron.png',
  skis: '/TwilightGame/assets-optimized/items/skis.png',
  wood_poor: '/TwilightGame/assets-optimized/items/wood_poor.png',
  wood_medium: '/TwilightGame/assets-optimized/items/wood_medium.png',
  wood_fine: '/TwilightGame/assets-optimized/items/wood_fine.png',
  water: '/TwilightGame/assets-optimized/items/water.png',
  carrot_seeds: '/TwilightGame/assets-optimized/items/carrot_seeds.png',
  radish_seeds: '/TwilightGame/assets-optimized/items/radish_seeds.png',
  tomato_seeds: '/TwilightGame/assets-optimized/items/tomato_seeds.png',
  salad_seeds: '/TwilightGame/assets-optimized/items/salad_seeds.png',
  spinach_seeds: '/TwilightGame/assets-optimized/items/spinach_seeds.png',
  sunflower_seeds: '/TwilightGame/assets-optimized/items/sunflower_seeds.png',
  broccoli_seeds: '/TwilightGame/assets-optimized/items/broccoli_seeds.png',
  cauliflower_seeds: '/TwilightGame/assets-optimized/items/cauliflower_seeds.png',
  cucumber_seeds: '/TwilightGame/assets-optimized/items/cucumber_seeds.png',
  melon_seeds: '/TwilightGame/assets-optimized/items/melon_seeds.png',
  wild_seeds: '/TwilightGame/assets-optimized/items/wild_seeds.png',
  fairy_bluebell_seeds: '/TwilightGame/assets-optimized/farming/fairy_bluebell_seed.png',
  magic_bean_seeds: '/TwilightGame/assets-optimized/farming/magic_bean_seed.png',
  radishes: '/TwilightGame/assets-optimized/items/radishes.png',
  blackberries: '/TwilightGame/assets-optimized/items/blackberries.png',
  strawberry: '/TwilightGame/assets-optimized/items/strawberry.png',
  // Special handmade items
  sourdough_starter: '/TwilightGame/assets-optimized/items/sourdough_starter.png',
  // Tools - Quest and special items
  feather_duster: '/TwilightGame/assets-optimized/items/quest/feather_duster.png',
  picnic_blanket_folded: '/TwilightGame/assets-optimized/items/quest/picnic_blanket_folded.png',
  picnic_blanket: '/TwilightGame/assets-optimized/items/quest/picnic_blanket.png',
  picnic_basket: '/TwilightGame/assets-optimized/items/quest/picnic_basket.png',
  letter_from_althea: '/TwilightGame/assets-optimized/items/quest/letter_to_juniper.png',
  // Mushra's Shop items
  velvet_bow: '/TwilightGame/assets-optimized/items/mushras_shop/velvet_bow.png',
  camera: '/TwilightGame/assets-optimized/items/mushras_shop/camera.png',
  polka_dress: '/TwilightGame/assets-optimized/items/clothing/polka_dress.png',
  sunflower_bouquet:
    '/TwilightGame/assets-optimized/items/mushras_shop/decoration_sunflower_bouquet.png',
  easel: '/TwilightGame/assets-optimized/items/mushras_shop/easel.png',
  // Decorations
  antique_painting: '/TwilightGame/assets-optimized/items/furniture/antique_painting.png',
  hanging_plant: '/TwilightGame/assets-optimized/items/decoration/hanging_plant.png',
  monstera_plant: '/TwilightGame/assets-optimized/items/decoration/monstera_plant.png',
  sunflower_crop: '/TwilightGame/assets-optimized/items/decoration/sunflower_crop.png',
  straw: '/TwilightGame/assets-optimized/items/decoration/straw.png',
  crafting_table: '/TwilightGame/assets-optimized/items/crafting/crafting_table.png',
  // Shella's Shop items (Sea Side food truck)
  ice_cream_cone: '/TwilightGame/assets-optimized/items/ice_cream_cone.png',
  decoration_conch: '/TwilightGame/assets-optimized/items/decoration/conch.png',
  decoration_coral: '/TwilightGame/assets-optimized/items/decoration/coral.png',
  decoration_shell: '/TwilightGame/assets-optimized/items/decoration/shell.png',
  decoration_starfish: '/TwilightGame/assets-optimized/items/decoration/starfish.png',
  decoration_white_sea_shell: '/TwilightGame/assets-optimized/items/decoration/white_sea_shell.png',
};

// Furniture assets - Placeable furniture items with utility effects
export const furnitureAssets = {
  bed_inventory: '/TwilightGame/assets-optimized/items/furniture/bed_starter.png',
  bed_background: '/TwilightGame/assets-optimized/items/furniture/bed_starter_back.png',
  bed_foreground: '/TwilightGame/assets-optimized/items/furniture/bed_starter_front.png',
  garden_bench: '/TwilightGame/assets-optimized/items/furniture/garden_bench.png',
  mahogany_bookshelf: '/TwilightGame/assets-optimized/items/furniture/mahogany_book_shelf.png',
  comfy_armchair: '/TwilightGame/assets-optimized/items/furniture/comfy_armchair.png',
  cosy_rug: '/TwilightGame/assets-optimized/items/furniture/cosy_rug.png',
  cosy_rug_blue: '/TwilightGame/assets-optimized/items/furniture/cosy_rug_blue.png',
  cosy_rug_green: '/TwilightGame/assets-optimized/items/furniture/cosy_rug_green.png',
  catalogue: '/TwilightGame/assets-optimized/items/furniture/furniture_catalogue.png',
  strawberry_wallpaper: '/TwilightGame/assets-optimized/items/furniture/strawberry_wallpaper.png',
  strawberry_wallpaper_thumbnail:
    '/TwilightGame/assets-optimized/items/furniture/strawberry_wallpaper_thumbnail.png',
  stripey_curtains: '/TwilightGame/assets-optimized/items/furniture/stripey_curtains.png',
  stripey_curtains_thumbnail:
    '/TwilightGame/assets-optimized/items/furniture/stripey_curtains_thumbnail.png',
  // PLACEHOLDER (#157): composited from the hand-drawn fire animation (animations/fire) and
  // the fine wood item. Replace public/assets/items/furniture/campfire.png with real art.
  campfire: '/TwilightGame/assets-optimized/items/furniture/campfire.png',
};

// Audio assets - Sound effects, music, and ambient sounds
// Note: Add audio files to /public/assets/audio/ and they will be auto-served
// Recommended format: OGG (best compression) or MP3 (wide compatibility)
import type { AudioAssetConfig } from './utils/AudioManager';
import { lavaLeapAudioAssets } from './minigames/lava-leap/audioAssets';

export const audioAssets: Record<string, AudioAssetConfig> = {
  ...lavaLeapAudioAssets,
  // === Sound Effects - Farming ===
  sfx_till: {
    url: '/TwilightGame/assets/audio/sfx/farming/digging.mp3',
    category: 'sfx',
  },
  sfx_hoe: {
    url: '/TwilightGame/assets/audio/sfx/farming/hoeing.mp3',
    category: 'sfx',
  },
  sfx_watering: {
    url: '/TwilightGame/assets/audio/sfx/farming/watering.mp3',
    category: 'sfx',
  },
  sfx_harvest: {
    url: '/TwilightGame/assets/audio/sfx/farming/harvest.mp3',
    category: 'sfx',
  },

  // === Sound Effects - Cooking ===
  sfx_frying: {
    url: '/TwilightGame/assets/audio/sfx/cooking/frying.mp3',
    category: 'sfx',
  },

  // === Sound Effects - Camera ===
  sfx_camera_shutter: {
    url: '/TwilightGame/assets/audio/sfx/shuttersound.mp3',
    category: 'sfx',
  },

  // === Sound Effects - Transitions ===
  sfx_door_open: {
    url: '/TwilightGame/assets/audio/sfx/transitions/door_opening.mp3',
    category: 'sfx',
  },
  sfx_cash_register: {
    url: '/TwilightGame/assets/audio/sfx/transitions/cash_register.mp3',
    category: 'sfx',
  },

  // === Sound Effects - Magic ===
  sfx_magic_transition: {
    url: '/TwilightGame/assets/audio/sfx/magic/mixkit-magic-transition-sweep-presentation-2638.m4a',
    category: 'sfx',
  },
  sfx_potion_making: {
    url: '/TwilightGame/assets/audio/sfx/magic/potion_making.mp3',
    category: 'sfx',
  },

  // === Sound Effects - NPCs ===
  sfx_ducks_quack: {
    url: '/TwilightGame/assets/audio/sfx/npcs/ducks-quack-362421.mp3',
    category: 'sfx',
  },
  sfx_meow_01: {
    url: '/TwilightGame/assets/audio/sfx/npcs/meow01.mp3',
    category: 'sfx',
  },
  sfx_meow_02: {
    url: '/TwilightGame/assets/audio/sfx/npcs/meow02.mp3',
    category: 'sfx',
  },
  sfx_meow_03: {
    url: '/TwilightGame/assets/audio/sfx/npcs/meow03.mp3',
    category: 'sfx',
  },
  // Dog barks (extensible for more bark variations)
  sfx_bark_01: {
    url: '/TwilightGame/assets/audio/sfx/npcs/bark01.mp3',
    category: 'sfx',
  },
  // Umbra Wolf howl
  sfx_umbra_wolf: {
    url: '/TwilightGame/assets/audio/sfx/npcs/umbra_wolf.mp3',
    category: 'sfx',
  },
  // Cow moo
  sfx_bessie: {
    url: '/TwilightGame/assets/audio/sfx/npcs/bessie.mp3',
    category: 'sfx',
  },
  // Mum
  sfx_mum: {
    url: '/TwilightGame/assets/audio/sfx/npcs/mum.mp3',
    category: 'sfx',
  },
  // Little Girl humming
  sfx_girl_humming: {
    url: '/TwilightGame/assets/audio/sfx/npcs/girl_humming.mp3',
    category: 'sfx',
  },
  // Mr. Fox shopkeeper
  sfx_mr_fox: {
    url: '/TwilightGame/assets/audio/sfx/npcs/mr_fox.mp3',
    category: 'sfx',
  },

  // === Sound Effects - Seasonal ===
  sfx_yule_bells: {
    url: '/TwilightGame/assets/seasonal/freesound_community-ding-dong.mp3',
    category: 'sfx',
  },

  // === Music - Map Themes ===
  // Each map can have its own background music with crossfade transitions
  music_village: {
    url: '/TwilightGame/assets/audio/music/twilight_gardening.mp3',
    category: 'music',
    loop: true,
  },
  music_village_autumn: {
    url: '/TwilightGame/assets/audio/music/twilight_autumn.mp3',
    category: 'music',
    loop: true,
  },
  music_village_summer: {
    url: '/TwilightGame/assets/audio/music/summer_atmo.mp3',
    category: 'music',
    loop: true,
  },
  music_village_winter: {
    url: '/TwilightGame/assets/audio/music/winter_atmo.mp3',
    category: 'music',
    loop: true,
  },
  music_forest: {
    url: '/TwilightGame/assets/audio/music/twilight-forest.m4a',
    category: 'music',
    loop: true,
  },
  music_cave: {
    url: '/TwilightGame/assets/audio/music/crystals_singing.mp3',
    category: 'music',
    loop: true,
  },
  music_goblin_battle: {
    url: '/TwilightGame/assets/audio/music/goblin_war.mp3',
    category: 'music',
    loop: true,
    // The source file is mastered quieter than the other music tracks, so it
    // needs a gain boost to match their perceived loudness. Tune by ear.
    baseVolume: 1.8,
  },
  music_farm: {
    url: '/TwilightGame/assets/audio/music/farming_the_land.mp3',
    category: 'music',
    loop: true,
  },
  music_yule_celebration: {
    url: '/TwilightGame/assets/seasonal/yule_celebration.mp3',
    category: 'music',
    loop: true,
  },
  music_harvest_feast_gathering: {
    url: '/TwilightGame/assets/seasonal/good_b_music-celtic-violin-song-wave-8781.mp3',
    category: 'music',
    loop: true,
  },
  music_spring: {
    url: '/TwilightGame/assets/audio/music/cutscene_spring.mp3',
    category: 'music',
    loop: true,
  },
  music_winter: {
    url: '/TwilightGame/assets/audio/music/cutscene_winter.mp3',
    category: 'music',
    loop: true,
  },

  // === Ambient - Environmental Sounds ===
  // Looping background ambiance for atmosphere
  ambient_rain_light: {
    url: '/TwilightGame/assets/audio/ambient/mixkit-light-rain-loop-2393.m4a',
    category: 'ambient',
    loop: true,
  },
  ambient_rain_thunder: {
    url: '/TwilightGame/assets/audio/ambient/mixkit-rain-and-thunder-storm-2390.m4a',
    category: 'ambient',
    loop: true,
  },
  ambient_thunderstorm: {
    url: '/TwilightGame/assets/audio/ambient/mixkit-thunderstorm-and-rain-loop-2402.m4a',
    category: 'ambient',
    loop: true,
  },
  ambient_blizzard: {
    url: '/TwilightGame/assets/audio/ambient/mixkit-blizzard-cold-winds-1153.m4a',
    category: 'ambient',
    loop: true,
  },
  ambient_birds: {
    url: '/TwilightGame/assets/audio/ambient/mixkit-little-birds-singing-in-the-trees-17.m4a',
    category: 'ambient',
    loop: true,
  },
  ambient_running_stream: {
    url: '/TwilightGame/assets/audio/ambient/running_stream.mp3',
    category: 'ambient',
    loop: true,
  },
  ambient_countryside_summer: {
    url: '/TwilightGame/assets/audio/ambient/alex_jauk-countryside-ambience-207588.mp3',
    category: 'ambient',
    loop: true,
  },
  ambient_cave_wind: {
    url: '/TwilightGame/assets/audio/ambient/cave_wind_ambience.mp3',
    category: 'ambient',
    loop: true,
  },
  ambient_lava: {
    url: '/TwilightGame/assets/audio/ambient/lava_ambience.mp3',
    category: 'ambient',
    loop: true,
  },
  ambient_countryside_autumn: {
    url: '/TwilightGame/assets/audio/ambient/autumn_ambience.mp3',
    category: 'ambient',
    loop: true,
  },
  sfx_crow: {
    url: '/TwilightGame/assets/audio/ambient/crow.mp3',
    category: 'sfx',
  },
  sfx_owl: {
    url: '/TwilightGame/assets/audio/ambient/owl.mp3',
    category: 'sfx',
  },
  sfx_geese_flyby: {
    url: '/TwilightGame/assets/audio/ambient/geese_flyby.mp3',
    category: 'sfx',
  },
  ambient_cave_dripping_water: {
    url: '/TwilightGame/assets/audio/ambient/cave_dripping_water.mp3',
    category: 'ambient',
    loop: false,
  },
  ambient_spring_summer: {
    url: '/TwilightGame/assets/audio/ambient/spring-summer-ambience.mp3',
    category: 'ambient',
    loop: true,
  },

  // === Sound Effects - Footsteps ===
  footstep_village_grass: {
    url: '/TwilightGame/assets/audio/sfx/movement/walking_through_grass.mp3',
    category: 'sfx',
    baseVolume: 0.6,
  },
  footstep_snow: {
    url: '/TwilightGame/assets/audio/sfx/movement/walking_through_snow.mp3',
    category: 'sfx',
    baseVolume: 0.6,
  },
  footstep_inside: {
    url: '/TwilightGame/assets/audio/sfx/movement/walking_inside.mp3',
    category: 'sfx',
    baseVolume: 0.6,
  },
  footstep_stone: {
    url: '/TwilightGame/assets/audio/sfx/movement/walking_on_stone.mp3',
    category: 'sfx',
    baseVolume: 0.6,
  },
  footstep_leaves: {
    url: '/TwilightGame/assets/audio/sfx/movement/walking_through_leaves.mp3',
    category: 'sfx',
    baseVolume: 0.6,
    fadeIn: 120,
    fadeOut: 120,
  },
};
