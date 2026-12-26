# Tests

```bash
make verify        # typecheck + all tests — run this before calling any change done
make test          # tests only
npm run test:run   # same, if make is unavailable
```

> ⚠️ **Never run `npm test`.** That is `vitest` with no arguments, which starts **watch mode**
> and never exits — it will hang your session.
>
> `.claude/hooks/guard-test-command.sh` blocks that one command and prints the alternatives. It is
> registered as a `PreToolUse` hook in `.claude/settings.json`, so Claude Code sessions are
> protected; other agents (Pi, Cursor, a human) are not.

## The baseline is green

Every test passes on `main`. **Any** failure is a real regression — do not wave one through as
"pre-existing".

This section used to document two permanent failures (`cropGrowth`, `eventChains`). Both turned
out to be bugs in the _tests_, not the game data, and are fixed:

- `cropGrowth.test.ts` judged every crop on a single harvest, which is the wrong model for a
  perennial. Mint (`isHerb: true`) breaks even on harvest one and profits from harvest two
  onwards — healthy, but it scored `profit === 0`. Annuals and perennials are now asserted
  separately.
- `eventChains.test.ts` kept its own copy of the valid chain-type list, which went stale when
  `romance` was added to the loader. It now imports `VALID_EVENT_TYPES` from
  `utils/eventChainLoader.ts` so the list cannot drift again.

The lesson worth keeping: a long-lived "known failure" is worth re-reading before trusting it —
both of these were masking a stale test, and a standing "treat N failed as green" rule will hide
the next real regression too.

To confirm something is genuinely pre-existing, run it against a clean tree:

```bash
git worktree add /tmp/baseline HEAD
ln -s "$PWD/node_modules" /tmp/baseline/node_modules
(cd /tmp/baseline && npx vitest run tests/thing.test.ts)
git worktree remove --force /tmp/baseline
```

## What each file guards

Most of these exist because the failure they catch is **invisible until someone plays the
game** — a mistyped asset path renders as nothing, an unmapped tile renders a wrong-coloured
box, an out-of-bounds transition dumps the player somewhere arbitrary. Nothing throws.

| File | Catches | You'll hit this when |
|---|---|---|
| `assetIntegrity.test.ts` | Asset paths that don't resolve to a real file, including case mismatches | Adding any sprite, icon, or audio file |
| `itemSSoT.test.ts` | Recipes/shops referencing items that don't exist; duplicate items; a quest recipe with an ingredient the shop does not sell all year | Adding an item, recipe, or shop entry |
| `tileRegistration.test.ts` | Tiles missing from `TILE_LEGEND` or `TILE_TYPE_TO_COLOR_KEY`; unrecognised grid codes | Adding a tile type or editing a map grid |
| `mapValidation.test.ts` | Out-of-bounds spawn points, NPCs, and transition targets | Adding or editing a map |
| `npcSpawnClear.test.ts` | A wandering NPC spawned inside collision, so it never moves (the duck on the well) | Placing a moving NPC, or changing a sprite's collision box |
| `spriteMetadata.test.ts` | Square artwork declared with non-square tile dimensions (visible stretching) | Adding a multi-tile sprite |
| `minigameRegistry.test.ts` | Duplicate ids, missing fields, trigger items **or NPCs** that don't exist | Adding a mini-game |
| `minigameRequirements.test.ts` | Required items not actually gating play; a game being unreachable | Adding a mini-game with requirements |
| `interactionProviders.test.ts` | Provider registry wiring and the `exclusive` short-circuit | Adding a click interaction |
| `farmContextMenu.test.ts` | A right-click farm action that is offered without the tool, or runs with the wrong one | Touching `providers/farming.ts` or `isContextMenu` |
| `longPress.test.ts` | Long press cancelling on finger drift, or failing to swallow its trailing tap | Touching `utils/longPress.ts` or adding a long-press surface |
| `radialMenuClamp.test.tsx` | A menu opening partly off-screen — most of a phone screen is near an edge | Touching `RadialMenu` positioning |
| `touchMenuPlacement.test.ts` | The touch action menu opening under the finger or off-screen | Touching `utils/touchMenuPlacement.ts` |
| `touchActionMenuLayering.test.tsx` | The touch action menu drawn behind the chat button / quick bar, or opened on top of the controls (#157) | Changing `Z_TOUCH_ACTION_MENU*`, HUD-level z-indexes, or `utils/touchLayout.ts` |
| `touchCameraOverscroll.test.ts` | An exit on the bottom or side edge of a map stuck under the quick bar / D-pad on a phone (#157) | Touching `computeCameraPosition` or the touch-control footprint |
| `smallTouchScreen.test.ts` | A short phone screen (568×260) stuck at the 50% zoom floor with the D-pad filling half the height; the tucked-away D-pad not being remembered; the Home Screen tip shown to the wrong devices | `getWorldMinZoom`, the touch layout tiers in `utils/touchLayout.ts`, `utils/dpadPreference.ts` |
| `guidanceCardClearance.test.ts` | The chat button painted over the news / quest cards (#157), or a card shrunk to nothing on a tiny screen | `components/ActivityInvitation.css` or the touch-control footprint |
| `touchSelectionDisabled.test.ts` | iOS's Copy / Look Up callout and text loupe appearing while holding the D-pad | The `@media (pointer: coarse)` block in `src/styles/global.css` |
| `touchActionTransition.test.ts` | The touch action handler no longer taking the exit the player stands at | Touching `useTouchControls.handleActionPress` |
| `quickSlotContextMenu.test.tsx` | The quick slot bar offering fewer actions than the same slot in the inventory | Touching `QuickSlotBar` |
| `remotePlayerInteractions.test.ts` | Player options leaking onto plain clicks, or naming the wrong person | Touching `providers/remotePlayers.ts` |
| `doorDestinationLabel.test.ts` | "Go to undefined" on a procedural map, or a size-blocked door losing its reason | Touching `providers/transition.ts` |
| `kitchenClickThrough.test.ts` | A click on furniture painted into a background-image room (Mum's Kitchen shelving, #159) falling through to a nearby door | Moving a room's stairs/doors, re-authoring its walkmesh, or touching `providers/transition.ts` |
| `shopClickQuantity.test.tsx` | A single click buying more than one, or the quantity picker becoming unreachable | Touching `ShopUI` slot handlers |
| `wreathWorkshop.test.ts` | Capture geometry, pointer maths under `transform: scale()`, decoration instance matching | Touching the wreath workshop or custom decorations |
| `roomProps.test.ts` | Scenery drawn as DOM in the world overlay (it covers the PixiJS player whatever its z-index — issue #158), or a room prop that no longer sorts behind a player standing in front of it | Adding scenery to a background-image room; touching `MiniGameLocationIndicators` |
| `animationSheets.test.ts` | A tile animation pointing at a GIF, a sprite sheet without its `.sheet.json` sidecar, or a sidecar that disagrees with the PNG — the layer then draws nothing, or frames cut from the wrong place, with no error | Adding or changing an animation; forgetting `npm run optimize-assets` |
| `jpegSourceManifest.test.ts` | A room JPEG with no entry in `scripts/jpeg-source-manifest.json` (it is re-encoded on the next run, and JPEG bytes differ between Windows and Linux/macOS, so every machine rewrites it), or room art changed without re-running the optimiser (the game still shows the old picture) | Changing room background art; forgetting to commit the manifest with the JPEGs |
| `domEffectBudget.test.ts` | A CSS blur or blend mode over the game world — a blurred DOM layer over the WebGL canvas makes the compositor redraw the whole canvas every frame (the cloud shadows and weather tint were exactly that, until they became Pixi layers) | Adding a visual effect as a DOM overlay |
| `pixiMaskSafety.test.ts` | Raw `.mask =` assignment outside `maskUtils` (guards the "this.mask is null" crash) | Adding/using a PixiJS mask (fog, lighting, spotlights) |
| `colorResolver.test.ts` | Colour resolution behaviour through map schemes | Touching tile colours or palettes |
| `palette.test.ts` | Palette definitions stay consistent | Changing the colour palette |
| `farmManager.test.ts` / `cropGrowth.test.ts` | Planting, watering, growth stages, crop economics | Touching farming |
| `walkAnimation.test.ts` | Frame sequencing and direction handling | Touching player movement or sprites |
| `hudMemo.test.tsx` | The HUD re-rendering on every App commit or every game-state commit again — the two SVG clocks cost more per commit than App itself, ~110 ms/s at 4× throttle while walking | Touching `HUD`, the clocks, `useGameState`, or handing a memoised child an inline arrow |
| `playerPosSnapshot.test.tsx` | The player position going back through React state per frame — 60 App commits a second while walking, ~19 ms each on an iPad. The ref must move every frame; React gets a snapshot on tile change, at most every `TIMING.PLAYER_SNAPSHOT_MS`, and on stopping | Touching `usePlayerMovement`, `useMovementController`, or anything that calls `setState` from the game loop |
| `deterministicWeather.test.ts` | Weather is reproducible from its seed | Touching weather |
| `globalEvents.test.ts` / `eventChains.test.ts` | Event and quest chain definitions load and validate | Adding events or quest chains |
| `combat.test.ts` | Combat resolution | Touching the combat mini-game |
| `mapUtils.test.ts` | Tile coordinate helpers | Touching coordinate maths |
| `firebasePaths.test.ts` | Firestore path construction | Touching cloud saves |
| `anthropicClient.test.ts` | AI dialogue client behaviour | Touching AI dialogue |
| `emoteVocabulary.test.ts` | **Safety-critical.** `multiplayer/emotes.ts` and `database.rules.json` listing different emotes — a hole in the closed vocabulary that is the whole reason player-to-player chat is safe | Adding or renaming an emote |
| `presenceProtocol.test.ts` | Wire encode/decode, publish throttling, staleness eviction, remote-player interpolation lifecycle | Touching presence, the wire format, or RemotePlayerManager |
| `remotePlayerInterpolation.test.ts` | The lerp/snap/hold maths that makes other players glide instead of teleport | Touching `multiplayer/interpolation.ts` |
| `festivalAuthRetry.test.ts` | Yule and the harvest feast never hearing what friends gave, after a late sign-in or a sign-out | Touching either festival's manager or service |
| `forestPictures.test.ts` | Bushes and ferns drawn across the forest's thicket, a tree hiding a door, the magic shop turning up near the village | Touching `maps/forest/` or a plant's sprite size |
| `presenceRoomChanges.test.ts` | A player nobody else can see: no character chosen, or a second map change before the server answered the first | Touching `enterRoom`/`leaveRoom` or what presence publishes |
| `multiplayerSafeStubs.test.ts` | A method on the real presence service missing from the `firebase/safe` stub — crashes **only** in a build without the `firebase` package | Adding a method to any Firebase service |
| `determinism.test.ts` | `Math.random()` creeping back into NPC wander or fairy spawning, which silently desyncs what two players see | Touching NPC movement, fairies, or `utils/seededRandom.ts` |
| `proceduralDeterminism.test.ts` | `Math.random()` or a clock read creeping back into `maps/procedural.ts`, so two players holding the same `forest_<seed>` id rebuild different worlds | Touching any procedural generator |
| `proceduralDepth.test.ts` | A forest/cave/lava depth counter that fails to reset on the way out — depth is half the map seed, so a drifted counter puts two players in different worlds | Adding a transition out of a procedural chain |
| `sharedMaps.test.ts` | The shared-world systems disagreeing about which maps other players exist on, or a random shop becoming shared | Changing `MULTIPLAYER.SHARED_MAPS` or `multiplayer/sharedMaps.ts` |
| `sharedWorldAuthRetry.test.ts` | A per-map room controller that never retries when the player signs in — Firebase signs in after the first map loads, so it silently joins nothing for the whole session | Adding a controller that joins a shared room |
| `sharedWorldObservability.test.ts` | A shared-world step failing quietly: the presence ghost check judged on the device clock (a tablet minutes fast drops every live player), dropped presence records or clock skew going unreported, a wreath/painting picture that never reached the cloud or could not be fetched with no reason recorded; signing out leaving a ghost of you behind (the record can only be deleted while signed in); a listener the server cancelled going silent | Touching presence, `multiplayer/serverClock.ts`, painting storage or placed-item hydration |
| `sharedFarmAuthRetry.test.ts` | The shared garden listener starting before sign-in or before the Firebase module has loaded, and never retrying — one player's plots flush, the other's never arrive, until they walk out of the village and back | Touching `startSharedSync`, `communityGardenService.startListening`, or any manager (not hook) that subscribes to a shared collection |
| `sunholoAuth.test.ts` | Coming back from the sign-in service: a used or planted ticket, a secret that leaves the browser, or a service that is down stopping the game from starting | Touching `firebase/sunholoAuth.ts` or startup order in `firebase/safe.ts` |
| `localSaveOwner.test.ts` | Signing in on a shared laptop uploading the previous player's local game over this account's cloud save because it was "newer" — a garden you never planted, an inventory that is not yours | Touching `syncManager.onSignIn`, the local save timestamp, or `decideSignInSync()` |
| `sharedBattle.test.ts` | The shared-battle wire, spectator rules (never watch your own fight, drop a stale one), and client/server parity on the battle security rules | Touching combat sharing, cheering, or `database.rules.json` |
| `sharedFarmHarvestClaim.test.ts` | Two players both harvesting one ripe crop; and the opposite error — confiscating a crop on a network blip | Touching harvesting or the shared farm |
| `multiplayerUI.test.tsx` | Render-time crashes in the emote wheel / presence indicator, which the headless probe does not reach (it does not click past the splash screen) | Touching multiplayer UI |
| `mapTextureBudget.test.ts` | A texture reference that 404s (renders as *nothing*, with no error), a filename whose case only matches on macOS, or a map whose resident textures exceed what a phone can hold — which kills the tab with no catchable error | Adding a map, NPC, or tile; changing `scripts/optimize-assets.js` |
| `textureManager.test.ts` | Unbounded texture fan-out at startup (mobile WebKit answers that by terminating requests as `TypeError: Load failed`), a render-loop miss retrying forever, or eviction destroying a texture still in use | Touching `utils/TextureManager.ts` or the loading policy |
| `webglContextRecovery.test.ts` | A lost WebGL context (iOS under memory pressure) leaving a permanent plain-green screen with only the HUD — the renderer rebuilt on the detached, force-lost canvas instead of a fresh one, or waited for a `webglcontextrestored` iOS never sends (issue #157) | Touching renderer initialisation/teardown in `hooks/usePixiRenderer.ts`, the world `<canvas>` in `App.tsx`, or `utils/pixi/contextRecovery.ts` |
| `errorReporting.test.ts` | Sentry reporting becoming a crash or a quota leak: helpers throwing when unconfigured, or the once-per-session dedupe stopping (repeats re-burning quota — the AbortError lesson) | Touching `utils/errorReporting.ts` |
| `sessionHeartbeat.test.ts` | An iOS memory kill leaving no trace — the heartbeat the next boot reports (map, operation in flight, texture MB) is the only witness to "it refreshed back to the title screen" | Touching `utils/sessionHeartbeat.ts` or the diagnostics start-up |
| `serviceWorkerVersion.test.ts` | A returning phone playing a build hours old: the SW cache name must come from the build stamp, and a new worker must reach the player (re-check on return, reload while hidden) | Touching `public/sw.js`, `scripts/stamp-sw.mjs`, `utils/serviceWorkerUpdates.ts` or the build script |
| `sessionDiagnostics.test.ts` | Bounded diagnostics growing a leak: logs sent while inactive/hidden, the log cap breaking, or slow-minute runtime context appearing on healthy minutes | Touching `utils/sessionDiagnostics.ts` |
| `persistenceReporting.test.ts` | A save/load failure or self-heal fallback that never reaches Sentry — silent data loss in production | Touching `CharacterData`, `CookingManager` self-heal, or the `reportErrorOnce` wiring |
| `mapSpawnReporting.test.ts` | A spawn fallback or validation failure that stops reporting — mis-authored transitions and trapped-player maps become invisible again | Touching `MapManager.transitionToMap`/`loadMap` reporting |
| `gifts.test.ts` | A gift opened by the wrong player (the transport hands every client every document, so recipient filtering is the codec's job), or a malformed record crashing mid-render instead of being ignored | Touching `multiplayer/gifts.ts` |
| `giftRules.test.ts` | The gift name cap or required-field shape in `firestore.rules` drifting from `multiplayer/gifts.ts` — the server-side rule is the one that holds, and a missing match block denies every send | Touching gift wire fields or `firestore.rules` |
| `characterSpriteScale.test.ts` | The player rendering at a third of its size. Custom art scales 3x and placeholders 1x, chosen by pattern-matching the sprite URL — move the artwork and the match breaks silently, with nothing thrown and no 404 | Moving character art, or touching `isCustomCharacterSprite()` |
| `cookingStations.test.ts`, `teaBook.test.tsx`, `teaInteraction.test.ts`, `cookingStationIndicators.test.tsx`, `campfireItem.test.ts` | Cooking working away from a fire again (#151/#157), the book's Cook button, the "Cook here" interaction/button and the station glow disagreeing about what "near a fire" means, or a placed campfire being carried off by the click meant to cook on it | Touching `utils/cookingStations.ts`, the recipe book, Mum's fireplace, or the campfire item |
| `forestJourney.test.ts` | A stretch of forest with no way through, a part cut off even once its brambles are cleared, a missing landmark or waystone, or a tap on brambles or a waystone being answered by the plant behind. Checks 200 generated forests | Touching `maps/forest/`, or adding a kind of wood, plant or animal to it |
| `plantCollision.test.ts` | A tree or bush that blocks empty grass beside it because its picture was redrawn or moved and its collision box was not | Changing a plant's art, size or offsets |
| `mines.test.ts` | A mine level with no way through, a goblin or ore vein sealed inside scenery, or the lava passage opening where nobody can reach it. Checks 225 generated mazes | Touching `maps/mine/`, or adding an ore, creature or level theme |
| `mining.test.ts` | Mined-out caves refilling when you step outside (endless gold), pickaxe tiers, Nigel's upgrades | Touching `utils/mining.ts`, `utils/mineProgress.ts` or `data/mining.ts` |
| `backgroundRoomLayout.test.ts` | An interior that doesn't fill the window (a band of background colour down one side, at some window sizes but not others), or one whose artwork stops following the player so they walk off the edge of the screen | Touching interior scaling/panning, or a map's centred image layer `width`/`height`/`scale` |

## Writing a new test

Follow `itemSSoT.test.ts`. The house style is:

1. **Collect every violation, then assert once.** Failing on the first one hides the other nine.
2. **The failure message must say how to fix it** — name the file, the key, and the change.
   An agent reading only the assertion output should be able to act without opening the test.
3. **Header comment explaining what breaks** if the test fails, so the stakes are obvious.
4. `/** @vitest-environment node */` for anything that doesn't need a DOM.

```typescript
const violations: string[] = [];
for (const [id, thing] of Object.entries(THINGS)) {
  if (!isValid(thing)) violations.push(`"${id}": <what's wrong>. FIX: <exact change>`);
}
if (violations.length > 0) console.error('...\n' + violations.join('\n'));
expect(violations).toEqual([]);
```

### Known-exception lists

Two tests carry a small, documented allowlist (`KNOWN_ASPECT_EXCEPTIONS`,
`KNOWN_UNKNOWN_GRID_CHARS`). These record real pre-existing debt that
needs a **product or art decision**, not a code fix, so the suite stays meaningfully green.

**Do not add to them to silence your own change.** Each entry explains why it is there and
what would remove it, and `spriteMetadata.test.ts` actively fails if a listed sprite is later
corrected but left on the list — so the lists cannot quietly rot.
