/**
 * Season Change Cutscenes
 *
 * Triggered automatically when seasons change
 * Show the beauty of each season transition with:
 * - Layered parallax backgrounds
 * - Character appearances
 * - Atmospheric narration
 */

import { type CutsceneDefinition } from '../../types';

// Asset paths for cutscene characters (using optimized NPC sprites)
const characterSprites = {
  mum: '/TwilightGame/assets/npcs/mum_01.png',
  littleGirl: '/TwilightGame/assets/npcs/mary/mary_stand.png',
  elder: '/TwilightGame/assets/npcs/elderly_01.png',
  cat: '/TwilightGame/assets/npcs/cat/cat_sleeping_01.png',
  dog: '/TwilightGame/assets/npcs/dog_01.png',
  fox: '/TwilightGame/assets/npcs/shop_keeper_fox_01.png',
  bear: '/TwilightGame/assets/npcs/bear/chill_bear_tea_01.png',
  witch: '/TwilightGame/assets/npcs/witch/witch_wolf_01.png',
  morgan: '/TwilightGame/assets/npcs/morgan/morgan_front.png',
  mushra: '/TwilightGame/assets/npcs/mushra/mushra_01.png',
};

export const springCutscene: CutsceneDefinition = {
  id: 'season_change_spring',
  name: 'Spring Awakening',
  canSkip: true,
  canReplay: false,
  playOnce: false, // Can repeat each year

  trigger: {
    type: 'season_change',
    season: 'spring',
  },

  onComplete: {
    action: 'return',
  },

  audio: {
    music: 'music_spring',
  },

  scenes: [
    // Scene 1: Cherry blossoms over the village — 3-layer parallax reveal
    {
      id: 'spring_blossoms',
      backgroundLayers: [
        // Meadow and cottage — sits behind the framing trees, kept near its native framing so the
        // house reads as distant; only a very gentle zoom (can't go below 1.0 without letterboxing,
        // since that's the native "cover" framing of the source art)
        {
          image: 'cutscene_spring_background.webp',
          zIndex: 0,
          animation: {
            type: 'zoom',
            duration: 7000,
            zoomFrom: 1.0,
            zoomTo: 1.03,
            easing: 'ease-in-out',
          },
        },
        // Daffodil meadow foreground — sits above the background, zooms in slightly faster for parallax depth
        {
          image: 'cutscene_spring_middleground.webp',
          zIndex: 1,
          animation: {
            type: 'zoom',
            duration: 7000,
            zoomFrom: 1.0,
            zoomTo: 1.1,
            easing: 'ease-in-out',
          },
        },
        // Blossom tree flush against the left edge — pans further left/off-canvas to open the view
        {
          image: 'cutscene_spring_left.webp',
          zIndex: 2,
          animation: {
            type: 'pan',
            duration: 7000,
            panFrom: 'center',
            panTo: 'right', // NB: 'right' maps to negative translateX — see getPanOffset — so this drifts further left, off-canvas
            panAmount: 20,
            easing: 'ease-in-out',
          },
        },
        // Blossom tree flush against the right edge — pans further right/off-canvas to open the view
        {
          image: 'cutscene_spring_right.webp',
          zIndex: 3,
          animation: {
            type: 'pan',
            duration: 7000,
            panFrom: 'center',
            panTo: 'left', // NB: 'left' maps to positive translateX — see getPanOffset — so this drifts further right, off-canvas
            panAmount: 20,
            easing: 'ease-in-out',
          },
        },
      ],
      weatherEffect: {
        type: 'cherry_blossoms',
        intensity: 'medium',
        opacity: 0.8,
      },
      dialogue: {
        speaker: 'Season Narrator',
        text: 'Spring has arrived! Cherry blossoms dance in the gentle breeze, painting the sky pink.',
        autoAdvance: {
          delay: 4000,
        },
      },
      transitionOut: {
        type: 'crossfade',
        duration: 1000,
      },
    },
    // Scene 2: Characters enjoying the spring
    {
      id: 'spring_village',
      backgroundLayers: [
        {
          image: 'cutscene_spring_background.webp',
          zIndex: 0,
          animation: {
            type: 'zoom',
            duration: 6000,
            zoomFrom: 1.03,
            zoomTo: 1.06,
            easing: 'ease-in-out',
          },
        },
        // Continues the parallax zoom from scene 1
        {
          image: 'cutscene_spring_middleground.webp',
          zIndex: 1,
          animation: {
            type: 'zoom',
            duration: 6000,
            zoomFrom: 1.1,
            zoomTo: 1.2,
            easing: 'ease-in-out',
          },
        },
        // Held static at the resting position it lands on at the end of slide 1's pan (translateX -20%)
        {
          image: 'cutscene_spring_left.webp',
          zIndex: 2,
          offsetX: -20,
          animation: {
            type: 'static',
            duration: 0,
          },
        },
        // Held static at the resting position it lands on at the end of slide 1's pan (translateX +20%)
        {
          image: 'cutscene_spring_right.webp',
          zIndex: 3,
          offsetX: 20,
          animation: {
            type: 'static',
            duration: 0,
          },
        },
      ],
      characters: [
        {
          characterId: 'little_girl',
          spriteUrl: characterSprites.littleGirl,
          position: { x: 25, y: 55 },
          scale: 1.8,
          entrance: {
            type: 'slide',
            from: 'left',
            duration: 800,
          },
        },
        {
          characterId: 'mum',
          spriteUrl: characterSprites.mum,
          position: { x: 70, y: 50 },
          scale: 1.6,
          entrance: {
            type: 'fade',
            duration: 1000,
          },
        },
      ],
      weatherEffect: {
        type: 'cherry_blossoms',
        intensity: 'light',
        opacity: 0.6,
      },
      dialogue: {
        text: 'New life awakens across the land. The villagers emerge from their winter slumber, ready to plant and grow.',
        autoAdvance: {
          delay: 4500,
        },
      },
      transitionOut: {
        type: 'fade',
        duration: 1200,
      },
    },
  ],
};

export const summerCutscene: CutsceneDefinition = {
  id: 'season_change_summer',
  name: 'Summer Warmth',
  canSkip: true,
  canReplay: false,
  playOnce: false,

  trigger: {
    type: 'season_change',
    season: 'summer',
  },

  onComplete: {
    action: 'return',
  },

  scenes: [
    // Scene 1: Panoramic summer landscape
    {
      id: 'summer_panorama',
      backgroundLayers: [
        // Meadow and cottage backdrop — gentle zoom, mirrors spring's background treatment
        {
          image: 'cutscene_summer_background.webp',
          zIndex: 0,
          animation: {
            type: 'zoom',
            duration: 7000,
            zoomFrom: 1.0,
            zoomTo: 1.03,
            easing: 'ease-in-out',
          },
        },
        // Fence post flush against the left edge — pans further left/off-canvas to open the view
        {
          image: 'cutscene_summer_front_left.webp',
          zIndex: 1,
          animation: {
            type: 'pan',
            duration: 7000,
            panFrom: 'center',
            panTo: 'right', // NB: 'right' maps to negative translateX — see getPanOffset — so this drifts further left, off-canvas
            panAmount: 20,
            easing: 'ease-in-out',
          },
        },
        // Fence post flush against the right edge — pans further right/off-canvas to open the view
        {
          image: 'cutscene_summer_front_right.webp',
          zIndex: 2,
          animation: {
            type: 'pan',
            duration: 7000,
            panFrom: 'center',
            panTo: 'left', // NB: 'left' maps to positive translateX — see getPanOffset — so this drifts further right, off-canvas
            panAmount: 20,
            easing: 'ease-in-out',
          },
        },
      ],
      dialogue: {
        speaker: 'Season Narrator',
        text: 'Summer\'s warmth embraces the village. The land bursts with vibrant life beneath endless blue skies.',
        autoAdvance: {
          delay: 4500,
        },
      },
      transitionOut: {
        type: 'crossfade',
        duration: 1000,
      },
    },
    // Scene 2: Village life in summer
    {
      id: 'summer_village',
      backgroundLayers: [
        // Continues the parallax zoom from scene 1
        {
          image: 'cutscene_summer_background.webp',
          zIndex: 0,
          animation: {
            type: 'zoom',
            duration: 6000,
            zoomFrom: 1.03,
            zoomTo: 1.06,
            easing: 'ease-in-out',
          },
        },
        // Held static at the resting position it lands on at the end of slide 1's pan (translateX -20%)
        {
          image: 'cutscene_summer_front_left.webp',
          zIndex: 1,
          offsetX: -20,
          animation: {
            type: 'static',
            duration: 0,
          },
        },
        // Held static at the resting position it lands on at the end of slide 1's pan (translateX +20%)
        {
          image: 'cutscene_summer_front_right.webp',
          zIndex: 2,
          offsetX: 20,
          animation: {
            type: 'static',
            duration: 0,
          },
        },
      ],
      characters: [
        {
          characterId: 'elder',
          spriteUrl: characterSprites.elder,
          position: { x: 30, y: 50 },
          scale: 1.5,
          entrance: {
            type: 'fade',
            duration: 800,
          },
        },
        {
          characterId: 'cat',
          spriteUrl: characterSprites.cat,
          position: { x: 65, y: 70 },
          scale: 1.2,
          entrance: {
            type: 'fade',
            duration: 1200,
          },
        },
      ],
      weatherEffect: {
        type: 'fireflies',
        intensity: 'light',
        opacity: 0.9,
      },
      dialogue: {
        text: 'The villagers bask in the long golden days, whilst even the laziest cats find sunny spots to doze.',
        autoAdvance: {
          delay: 4500,
        },
      },
      transitionOut: {
        type: 'fade',
        duration: 1200,
      },
    },
  ],
};

export const autumnCutscene: CutsceneDefinition = {
  id: 'season_change_autumn',
  name: 'Autumn Harvest',
  canSkip: true,
  canReplay: false,
  playOnce: false,

  trigger: {
    type: 'season_change',
    season: 'autumn',
  },

  onComplete: {
    action: 'return',
  },

  scenes: [
    // Scene 1: Approaching the mushroom house — 3-layer parallax
    {
      id: 'autumn_arrival',
      backgroundLayers: [
        // Stays subtly in place — same gentle zoom pacing as spring/summer's background layer
        {
          image: 'cutscene_autumn_background.webp',
          zIndex: 0,
          animation: {
            type: 'zoom',
            duration: 7000,
            zoomFrom: 1.0,
            zoomTo: 1.03,
            easing: 'ease-in-out',
          },
        },
        // Zooms in faster than the background for parallax depth (mirrors spring's middleground)
        {
          image: 'cutscene_autumn_middleground.webp',
          zIndex: 1,
          animation: {
            type: 'zoom',
            duration: 7000,
            zoomFrom: 1.0,
            zoomTo: 1.1,
            easing: 'ease-in-out',
          },
        },
        // Drifts left throughout, giving the sense of walking past it towards the mushroom house
        // NB: panTo: 'right' maps to negative translateX — see getPanOffset — so this drifts left
        {
          image: 'cutscene_autumn_foreground.webp',
          zIndex: 2,
          animation: {
            type: 'pan',
            duration: 7000,
            panFrom: 'center',
            panTo: 'right',
            panAmount: 20,
            easing: 'ease-in-out',
          },
        },
      ],
      weatherEffect: {
        type: 'falling_leaves',
        intensity: 'medium',
        opacity: 0.8,
      },
      dialogue: {
        speaker: 'Season Narrator',
        text: 'Autumn arrives in a blaze of gold and crimson. The trees shed their summer garments in graceful spirals.',
        autoAdvance: {
          delay: 4000,
        },
      },
      transitionOut: {
        type: 'crossfade',
        duration: 1000,
      },
    },
    // Scene 2: Harvest time with villagers — continues scene 1's parallax
    {
      id: 'autumn_village',
      backgroundLayers: [
        {
          image: 'cutscene_autumn_background.webp',
          zIndex: 0,
          animation: {
            type: 'zoom',
            duration: 6000,
            zoomFrom: 1.03,
            zoomTo: 1.06,
            easing: 'ease-in-out',
          },
        },
        {
          image: 'cutscene_autumn_middleground.webp',
          zIndex: 1,
          animation: {
            type: 'zoom',
            duration: 6000,
            zoomFrom: 1.1,
            zoomTo: 1.2,
            easing: 'ease-in-out',
          },
        },
        // Carries forward the -20% resting position from scene 1, then continues drifting left to -40%
        {
          image: 'cutscene_autumn_foreground.webp',
          zIndex: 2,
          offsetX: -20,
          animation: {
            type: 'pan',
            duration: 6000,
            panFrom: 'center',
            panTo: 'right',
            panAmount: 20,
            easing: 'ease-in-out',
          },
        },
      ],
      characters: [
        {
          characterId: 'mushra',
          spriteUrl: characterSprites.mushra,
          position: { x: 25, y: 50 },
          scale: 1.6,
          entrance: {
            type: 'slide',
            from: 'left',
            duration: 900,
          },
        },
        {
          characterId: 'dog',
          spriteUrl: characterSprites.dog,
          position: { x: 70, y: 60 },
          scale: 1.4,
          entrance: {
            type: 'fade',
            duration: 1000,
          },
        },
      ],
      weatherEffect: {
        type: 'falling_leaves',
        intensity: 'light',
        opacity: 0.6,
      },
      dialogue: {
        text: 'The harvest season brings abundance and gratitude. Villagers gather the fruits of their labour with joyful hearts.',
        autoAdvance: {
          delay: 4500,
        },
      },
      transitionOut: {
        type: 'fade',
        duration: 1200,
      },
    },
  ],
};

export const winterCutscene: CutsceneDefinition = {
  id: 'season_change_winter',
  name: 'Winter\'s Rest',
  canSkip: true,
  canReplay: false,
  playOnce: false,

  trigger: {
    type: 'season_change',
    season: 'winter',
  },

  onComplete: {
    action: 'return',
  },

  audio: {
    music: 'music_winter',
    musicOneShot: true, // 12s track outlasts the cutscene's ~10.2s dialogue-driven runtime — let it finish naturally
  },

  scenes: [
    // Scene 1: Snow-covered landscape — 4-layer parallax panorama
    {
      id: 'winter_snowfall',
      backgroundLayers: [
        // Winter sky
        {
          image: 'cutscene_winter_sky.webp',
          zIndex: 0,
          animation: {
            type: 'static',
            duration: 0,
          },
        },
        // Village rooftops — sits behind the hill layers, peeking out as they drift
        {
          image: 'cutscene_winter_village.webp',
          zIndex: 1,
          animation: {
            type: 'static',
            duration: 0,
          },
        },
        // Distant snowy background — zooms in (hill draws closer) while drifting down/left to reveal more village
        {
          image: 'cutscene_winter_background.webp',
          zIndex: 2,
          animation: {
            type: 'pan-and-zoom',
            duration: 7000,
            zoomFrom: 1.0,
            zoomTo: 1.1,
            panFrom: 'center',
            panTo: 'top-right', // NB: 'top-right' maps to negative translateX + positive translateY — see getPanOffset — so this drifts down/left
            easing: 'ease-in-out',
          },
        },
        // Snowy foreground — closest layer, same zoom-in + down/left drift
        {
          image: 'cutscene_winter_foreground.webp',
          zIndex: 3,
          animation: {
            type: 'pan-and-zoom',
            duration: 6000,
            zoomFrom: 1.0,
            zoomTo: 1.12,
            panFrom: 'center',
            panTo: 'top-right',
            easing: 'ease-in-out',
          },
        },
      ],
      weatherEffect: {
        type: 'snow',
        intensity: 'heavy',
        opacity: 0.85,
      },
      dialogue: {
        speaker: 'Season Narrator',
        text: 'Winter\'s peace settles gently over the village. Snowflakes drift like whispered secrets from the sky.',
        autoAdvance: {
          delay: 4000,
        },
      },
      transitionOut: {
        type: 'crossfade',
        duration: 1200,
      },
    },
    // Scene 2: Cosy village life
    {
      id: 'winter_village',
      backgroundLayers: [
        {
          image: 'cutscene_winter_sky.webp',
          zIndex: 0,
          animation: {
            type: 'static',
            duration: 0,
          },
        },
        {
          image: 'cutscene_winter_village.webp',
          zIndex: 1,
          animation: {
            type: 'zoom',
            duration: 6000,
            zoomFrom: 1.0,
            zoomTo: 1.1,
            easing: 'ease-in-out',
          },
        },
        // Distant snowy background — held static at the resting position it lands on at the end
        // of slide 1's zoom + down/left drift (scale 1.1, translate(-5%, 5%)), so the hill still
        // partially obscures the village here rather than sitting behind it
        {
          image: 'cutscene_winter_background.webp',
          zIndex: 2,
          offsetX: -5,
          offsetY: 5,
          animation: {
            type: 'zoom',
            duration: 0,
            zoomFrom: 1.1,
            zoomTo: 1.1,
          },
        },
        // Snowy foreground — held static at the resting position it lands on at the end of
        // slide 1's zoom + down/left drift (scale 1.12, translate(-6%, 6%)), so the village
        // still reads as partially obscured by the hill here
        {
          image: 'cutscene_winter_foreground.webp',
          zIndex: 3,
          offsetX: -6,
          offsetY: 6,
          animation: {
            type: 'zoom',
            duration: 0,
            zoomFrom: 1.12,
            zoomTo: 1.12,
          },
        },
      ],
      characters: [
        {
          characterId: 'bear',
          spriteUrl: characterSprites.bear,
          position: { x: 30, y: 50 },
          scale: 1.8,
          entrance: {
            type: 'fade',
            duration: 1000,
          },
        },
        {
          characterId: 'witch',
          spriteUrl: characterSprites.witch,
          position: { x: 68, y: 52 },
          scale: 1.5,
          entrance: {
            type: 'slide',
            from: 'right',
            duration: 900,
          },
        },
      ],
      weatherEffect: {
        type: 'snow',
        intensity: 'medium',
        opacity: 0.7,
      },
      dialogue: {
        text: 'The villagers gather by warm hearths, sharing stories and steaming cups of tea. Even the forest creatures find shelter.',
        autoAdvance: {
          delay: 5000,
        },
      },
      transitionOut: {
        type: 'fade',
        duration: 1500,
      },
    },
  ],
};
