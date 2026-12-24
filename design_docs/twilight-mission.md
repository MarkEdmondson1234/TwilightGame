# TwilightGame Mission — Autonomous Polish, Mobile UX, Onboarding & Performance

**Status**: Active (`twilightgame-mission` in AILANG World)  
**Repo**: `MarkEdmondson1234/TwilightGame` (`main`)  
**Presets**: `twilightgame` (`agy`) → fallback `twilightgame-codex` (`codex`)  
**Cadence**: Scheduled confined World episodes (`auto_merge_on_green_ci`)

---

## 1. Mission North Star

Keep **Clover Village** cosy, fast on every family iPad and iPhone (down to `568 × 260` landscape browser tabs), clear and welcoming for 11–12-year-old players, and rock-solid in single-player and shared-world multiplayer — advancing one bounded, test-backed improvement per episode without ever touching external auth cutovers, unapproved artwork, or security rules.

---

## 2. Per-Episode Execution Protocol

1. **Read repo guardrails first**: Read [`CLAUDE.md`](../CLAUDE.md), [`docs/ARCHITECTURE_GOTCHAS.md`](../docs/ARCHITECTURE_GOTCHAS.md), and this file.
2. **Inspect live GitHub state**: Call `connector__github-read__list_pull_requests` (`state=open`) and `connector__github-read__list_issues` (`state=open`).
   - **Never duplicate an open PR** (e.g. if an open PR already references `#205`, skip `#205`).
   - If you verify an open issue is already fixed on `main`, note `ALREADY-FIXED: #<N> (<commit/file evidence>)` in your summary and move to the next item.
3. **Pick ONE bounded task (`<= 25 files`, `<= 2,000 changed lines`) in strict order**:
   1. **Open GitHub Issues** ordered by label:
      `priority:P0` → `priority:P1` → `priority:P2` → `priority:P3` → unlabeled concrete `bug`.
      *(Call `connector__github-read__get_issue` to read the full body and comments. Skip issues labeled `needs-design-approval` or `wontfix`, or anything in §4 Hard Exclusions.)*
   2. **Fallback Queue (§3.2 below)**: Only when no eligible open GitHub issue exists, pick the highest `[OPEN]` item in §3.2 and mark it `[DONE]` in this file in the same commit.
4. **Implement with TDD**:
   - Add or update a Vitest test in `tests/` first (`workspace-exec` → `test-file`), then implement the minimal, clean root-cause change.
5. **Run all verification gates via `workspace-exec`** (never run `npm test` watch mode):
   - `typecheck` (`tsc --noEmit`)
   - `test-file` on new/touched tests
   - `test` (full Vitest suite)
   - `lint` (`eslint . --ext .ts,.tsx` — zero errors, do not introduce warnings)
   - `build` (`vite build`)
6. **Commit & close cleanly**:
   - Leave **one** clean commit on the episode branch using the repo's prose-style commit subject (see `git log`), and include `Fixes #<N>` in the commit body whenever resolving a GitHub issue so auto-merge closes it automatically.

---

## 3. Prioritised Queue

### 3.1 Primary Queue — Open GitHub Issues

The live GitHub issue tracker is the primary queue. Initial seeded backlog (December 2026 audit):

#### Priority P1 (High — Hygiene, Correctness, Core Mobile UX, Onboarding & Frame Hitches)
- **#205** — Returning players no longer see the season-change cutscene *(check open PRs first — PR #211 in flight)*
- **#215** — Archive shipped design docs from `design_docs/planned/` to `design_docs/implemented/` and refresh `planned/README.md` + `docs/KNOWN_ISSUES.md`
- **#216** — Queue concurrent event-chain choice popups (`useEventChainUI`) and add automated NPC dialogue tree reference validation (`tests/npcDialogueIntegrity.test.ts`)
- **#217** — Mobile UX Phase 1: skip splash screen in installed Home Screen (`standalone`) mode with an existing save, plus `view.touch_tier`, `touch.dpad_hidden`, and `game.resume` diagnostics
- **#218** — Mobile UX Phase 2: aggregate top-right HUD menu sheet, compact status chip, anchored presence pill, and slim right-column footprint on `compact`/`tiny` touch screens
- **#219** — Quest onboarding: allow cooking domain tasters across Mum's domains without a 9-cook single-domain lock-in
- **#220** — Performance (§5 M3): warm GPU textures during map transition loading screens (`usePixiRenderer.ts`) to eliminate first-draw `texImage2D` stalls

#### Priority P2 (Medium — Mobile Zoom/Fade, Story Quest Guides & Boot/Render Speed)
- **#221** — Mobile UX Phase 4: persist pinch zoom per device (`world` / `interior`), add child-friendly `"See more"` camera setting, and reset double-tap zoom to tier default
- **#222** — Mobile UX Phase 3: default D-pad hidden for new tiny-screen sessions with `"Tap where you want to go"` hint, idle-fade touch controls, and compact tiny quick bar
- **#223** — Quest onboarding: extend structured next-step guides, `QuestConversationCue` readiness, and journal pinning to `mr_fox_picnic`, `estranged_sisters`, `lost_kitten`, `mysterious_lights`, and `eugene_and_shella`
- **#224** — Performance (§4 #14–15): trim boot critical path (non-blocking Firebase/event init, lazy procedural maps, dev-gated `debugNPCs`, single map validation)
- **#225** — Performance (§5 M5–M6): precompute per-map `SpriteLayer`/`ShadowLayer` anchor margins and optimise `TileLayer` opaque fill & coordinate-tagged culling

#### Priority P3 (Backlog — Save Payload Slimming & Bundle Splitting)
- **#226** — Performance (§5 M7–M8): extract camera photo `dataUrl` blobs out of main `GameState` save JSON (with seamless migration) and lazy-load heavy UI/SDK chunks (`HelpBrowser`, `DevTools`, `DebugOverlay`, Anthropic SDK)

---

### 3.2 Fallback Queue (used only when no eligible open GitHub issue remains)

Pick the first `[OPEN]` row below when §3.1 has zero eligible open issues:

- **[OPEN] F1 — Mobile UX Phase 5 (`design_docs/planned/MOBILE_UX_SMALL_SCREENS.md` §Phase 5)**: Compact tiny-screen forms (`<340px` height) for in-world `"Cook here"`, transition, and mini-game prompts; compact 2-line landscape dialogue layout at 260px height with horizontal choice row; replace hardcoded `DPAD_RESERVE = 200` in sliding-crate puzzle with `utils/touchLayout.ts`; upgrade the 3s iOS Home Screen toast (`hooks/useHomeScreenTip.ts`) to a dismissible card explaining Share → Add to Home Screen.
- **[OPEN] F2 — Performance §5 M11 (`design_docs/planned/PERFORMANCE_MOBILE_PLAN.md` §5 M11)**: Drop `preserveDrawingBuffer: true` in `hooks/usePixiRenderer.ts` to restore tile-based mobile GPU framebuffer discard, updating any canvas screenshot/capture caller to use Pixi's `renderer.extract` with unit test coverage.
- **[OPEN] F3 — Retained dirty-flagged TileLayer range updates (`design_docs/planned/PERFORMANCE_MOBILE_PLAN.md` §6B slice 1)**: Keep tile display entries keyed by coordinate on map load in `utils/pixi/TileLayer.ts` and toggle visibility for tiles entering/leaving `visibleRange` instead of rebuilding unchanged tiles on tile-boundary crossings.
- **[OPEN] F4 — Incremental `App.tsx` controller extraction (`docs/PENDING_CLEANUP.md` §5 slice 1)**: Extract one self-contained domain controller hook (cutscene wiring or farm-action animation state) out of `App.tsx` into `hooks/`, reducing `App.tsx` complexity with zero behaviour change and full `verify` + `lint` green.

---

## 4. Hard Exclusions & Attended-Only Boundaries (NEVER pick autonomously)

Do **not** implement or modify any of the following in an autonomous schedule run:

1. **External auth & production cutovers**: [`design_docs/planned/SUNHOLO_AUTH.md`](planned/SUNHOLO_AUTH.md) Steps 4–5 (production realm cutover, linking owner accounts, disabling Firebase Google auth).
2. **Tasks requiring new hand-drawn artwork or Sharp binary re-encoding**: [`design_docs/planned/ART_INTEGRATION_BACKLOG.md`](planned/ART_INTEGRATION_BACKLOG.md), [`SEASONAL_COTTAGE_SPRITES.md`](planned/SEASONAL_COTTAGE_SPRITES.md), `PERFORMANCE_MOBILE_PLAN.md` §5 M2/M4 asset resizing, and `docs/PENDING_CLEANUP.md` §4 art TODOs (`incoming-art/` is gitignored and `optimize-assets` is not part of the confined `twilightgame` exec profile).
3. **Already-shipped plans & historical notes**:
   - Already implemented (do not redo): `AI_CONVERSATIONS.md`, `CODEBASE_SIMPLIFICATION.md`, `COSTUMES_SPRINT.md`, `DEPTH_SORTING.md`, `FARMING_REFACTOR.md`, `FIREBASE_PERSISTENCE.md`, `IMPLEMENTATION_STATUS.md`, `NPC_GARDENS.md`, `NPC_GARDENS_SPRINT.md`, `PERFORMANCE_OPTIMISATIONS.md`, `PIXI_API_REFERENCE.md`, `PIXI_MIGRATION.md`, `SENTRY_LOGGING_GAPS.md`, and `docs/PENDING_CLEANUP.md` §§1–3.
   - `docs/KNOWN_ISSUES.md` entries from Dec 2025 are resolved historical notes, not open bugs.
4. **Unapproved early story sketches**: `events_cyclic.md`, `events_random.md`, `quest_bear.md`, `quest_fairy_queen.md`, `quest_ghost_boy.md`, `quest_witch_apprentice.md`, `system_cooking.md`, `system_farming.md`, and `game_design_story_sanne.md` (unless promoted into a concrete GitHub issue).
5. **Protected repo & deployment surfaces**: Never modify `.github/`, `.env*`, `firestore.rules`, `database.rules.json`, `firebase.json`, or credentials/secrets.

---

## 5. Non-Negotiable Craft Invariants

Every PR produced by this mission must uphold `CLAUDE.md`:

- **British English** in all player-facing dialogue, UI labels, item descriptions, and docs (`mum`, `colour`, `favourite`, `traveller`).
- **Hand-drawn art fidelity**: Linear scaling (`scaleMode: 'linear'`) everywhere; never `pixelated` / `NEAREST`, and no PixiJS `Filter` in world layers (`tests/pixiFilterBudget.test.ts`).
- **Touch + Keyboard parity**: Shared logic in `utils/actionHandlers.ts`; every touch control footprint lives in `utils/touchLayout.ts`; long-press uses `utils/longPress.ts` / `hooks/useLongPress.ts` + `no-touch-callout`.
- **Frame-rate safety**: Never put per-frame player/NPC/remote-player coordinates into React state (`tests/playerPosSnapshot.test.tsx`, `tests/hudMemo.test.tsx`).
- **Persistence & Multiplayer safety**: Import Firebase exclusively from `firebase/safe`; persist character domains via `characterData`; route non-GameState localStorage keys through `writeProgress()` in `utils/localProgress.ts`; guard shared writes with `isLookingOnly()`; keep procedural & shared-world simulation deterministic (`seededRandom`, never `Math.random()`).
