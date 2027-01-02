import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

// §2 of docs/PENDING_CLEANUP.md: console.log is migrating to the category-
// gated utils/debugLog.ts helper. Files listed here have completed the
// migration; extend this list as each subsystem converts. console.warn and
// console.error stay permitted everywhere — they carry player-relevant
// failure diagnostics and are deliberately ungated.
//
// Deliberately NOT on this list:
//   utils/EventBus.ts          — has its own working setDebug() gate
//   hooks/useMultiplayerController.ts — one log is deliberately always-on so
//     bug reports show presence working as well as failing (see the comment
//     above it in that file)
//   utils/testUtils.ts         — test infrastructure
const debugLogMigrated = [
  'utils/debugLog.ts',
  'utils/dialogueHandlers.ts',
  'GameState.ts',
  'GameStatePersistence.ts',
  'utils/farmManager.ts',
  'utils/FriendshipManager.ts',
  'utils/actionHandlers.ts',
  'utils/forageHandlers.ts',
  'utils/CookingManager.ts',
  'utils/MagicManager.ts',
  'utils/CutsceneManager.ts',
  'components/DevTools.tsx',
  'NPCManager.ts',
  'data/questHandlers/*.ts',
  'utils/gameInitializer.ts',
  'maps/procedural.ts',
  'utils/inventoryManager.ts',
  'utils/AudioManager.ts',
  'App.tsx',
  'hooks/useCharacterSprites.ts',
  'hooks/useCutsceneController.ts',
  'hooks/useEnvironmentController.ts',
  'hooks/useInteractionController.ts',
  'hooks/useKeyboardControls.ts',
  'hooks/useMouseHover.ts',
  'hooks/usePixiRenderer.ts',
  'hooks/useSharedPlacedItemsController.ts',
  'hooks/useTouchControls.ts',
  'hooks/useVFX.ts',
  'maps/index.ts',
  'minigames/skiing/SkiingGame.tsx',
  'minigames/wreath-making/WreathMakingGame.tsx',
  'multiplayer/RemotePlayerManager.ts',
  'services/aiChatHistory.ts',
  'services/anthropicClient.ts',
  'services/diaryService.ts',
  'utils/assetPreloader.ts',
  'utils/CharacterData.ts',
  'utils/DecorationManager.ts',
  'utils/deskManager.ts',
  'utils/EventChainManager.ts',
  'utils/GlobalEventManager.ts',
  'utils/interactions/providers/farming.ts',
  'utils/keyHandlers/debugKeys.ts',
  'utils/MagicEffects.ts',
  'utils/performanceTier.ts',
  'utils/photoAlbumManager.ts',
  'utils/pixi/BackgroundImageLayer.ts',
  'utils/pixi/DarknessLayer.ts',
  'utils/pixi/TileLayer.ts',
  'utils/pixi/WeatherLayer.ts',
  'utils/SeasonalEventManager.ts',
  'utils/TextureManager.ts',
  'utils/TimeManager.ts',
  'utils/WeatherManager.ts',
  'utils/YuleCelebrationManager.ts',
  'components/CutscenePlayer.tsx',
  'components/DebugOverlay.tsx',
  'components/dialogue/UnifiedDialogueBox.tsx',
  'components/FarmActionAnimation.tsx',
  'components/PlacedItems.tsx',
  'utils/WreathWorkshopManager.ts',
  'utils/StaminaManager.ts',
  'utils/pixi/SpriteLayer.ts',
  'utils/pixi/ShadowLayer.ts',
  'utils/paintingImageService.ts',
  'utils/inventoryUIHelper.ts',
  'utils/eventChainLoader.ts',
  'utils/errorReporting.ts',
];

export default tseslint.config(
  // Base configs
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // React plugin
  {
    plugins: {
      react,
      'react-hooks': reactHooks,
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      // React rules
      'react/react-in-jsx-scope': 'off', // Not needed with React 17+
      'react/prop-types': 'off', // Using TypeScript for prop validation
      'react/jsx-uses-react': 'off',
      'react/jsx-uses-vars': 'error',

      // React Hooks rules
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },

  // TypeScript-specific rules
  {
    rules: {
      // Allow unused vars with underscore prefix
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],

      // Type-only imports must say so. esbuild drops them either way, but written as
      // value imports they read as runtime dependencies — to people, agents and cycle
      // checkers alike (several "import cycles" were only ever types).
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'inline-type-imports', disallowTypeAnnotations: false },
      ],

      // Allow explicit any in some cases (warn instead of error)
      '@typescript-eslint/no-explicit-any': 'warn',

      // Allow empty functions (useful for default callbacks)
      '@typescript-eslint/no-empty-function': 'off',

      // Allow non-null assertions (common in game code)
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },

  // Prettier must be last to override other formatting rules
  prettier,

  // §2 of docs/PENDING_CLEANUP.md: console.log is migrating to the category-
  // gated utils/debugLog.ts helper. Files listed here have completed the
  // migration; extend this list as each subsystem converts. console.warn and
  // console.error stay permitted everywhere — they carry player-relevant
  // failure diagnostics and are deliberately ungated.
  {
    files: debugLogMigrated,
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    },
  },

  // The helper itself is the single sanctioned console.log site.
  {
    files: ['utils/debugLog.ts'],
    rules: {
      'no-console': 'off',
    },
  },

  // Ignore patterns
  {
    ignores: [
      'node_modules/',
      'dist/',
      'dist-preview*/',
      'build/',
      'public/assets-optimized/',
      '*.config.js',
      '*.config.ts',
      'scripts/',
      // Agent tooling, not game source — same reasoning as scripts/ above.
      // These are Node scripts and would need a separate env to lint cleanly.
      '.claude/',
      'validate-build.js',
      'public/sw.js',
    ],
  }
);
