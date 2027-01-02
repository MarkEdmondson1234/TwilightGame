# Candidate Improvement Proposals — Shared-Device Isolation, Multiplayer Gifts, NPC Friendship & Quest Guides

- **Date:** 2027-01-02
- **Status:** `status: PROPOSED — awaiting Mark's approval`
- **Mode:** Dry-Queue Research Fallback (no unblocked open GitHub issues or unblocked fallback queue items remaining; no product code modified)

> **Queue audit summary (baseline `main` at `398d141`):**
> - **Already fixed on `main` (11 open issues that can be closed):** `#217`, `#219`, `#220`, `#224`, `#225`, `#226`, `#231`, `#233`, `#234`, `#235`, `#240`.
> - **Already covered by open PRs (4 open issues + F4):** `#215` (PR #255), `#218` (PR #246), `#239` (PR #270), `#241` (PR #269), and Fallback Queue F4 (PRs #267 & #271).
> - All four proposals below are deduplicated against open PRs and avoid §4 Hard Exclusions (no external auth cutovers, no new artwork/Sharp tasks, and no security rule edits).

---

## 1. Isolate AI diaries and NPC conversation memories across accounts on shared devices

- **Suggested priority:** `priority:P1` (State persistence / shared-device privacy & data integrity)
- **Status:** `status: PROPOSED — awaiting Mark's approval`

### Evidence
- `firebase/syncManager.ts:228-247` (`reset-foreign`) and `firebase/syncManager.ts:345-366` (`downloadAndReload`, including `download-foreign`) clear or stash `PROGRESS_KEYS` via `utils/localProgress.ts` and reset/replace `GameState`, but never clear or stash `diary_entries` (`services/diaryService.ts:20`) or the AI conversation keys `ai_chat_*`, `ai_memory_*`, and `ai_core_*` (`services/aiChatHistory.ts:18-20`).
- `services/diaryService.ts:145-173` (`syncDiaryFromFirestore`) merges remote entries onto existing `localStorage` and returns early if the arriving player has zero remote entries (`if (remote.length === 0) return`), leaving the previous player's entire diary visible in the Journal. If the new player then chats with the same NPC on the same game day, `recordConversation` (`services/diaryService.ts:267-281, 326`) appends onto the previous player's entry and saves it to the arriving player's `users/{uid}/diary/{entryId}` (`services/diaryService.ts:80-117`).
- `firebase/cloudSaveService.ts:401-406` calls `restoreConversationData()` (`services/aiChatHistory.ts:519-578`), which merges cloud data onto existing `localStorage` rather than replacing it on a foreign account switch. On `reset-foreign`, nothing clears `ai_chat_*` / `ai_memory_*` / `ai_core_*`, so the next `uploadToCloud()` (`firebase/cloudSaveService.ts:297-306`) uploads the previous child's private NPC chats and memories into the arriving child's cloud save.

### Why it matters
Family tablets are shared between siblings; `CLAUDE.md` treats shared-device save isolation (`leftBehindBy()`, `tests/localSaveOwner.test.ts`) as a core safety guarantee. Leaking private diaries and NPC memories across children breaks privacy and permanently cross-contaminates cloud saves.

### Bounded slice
- Add stash/clear/replace helpers for `diary_entries` and `ai_chat_*` / `ai_memory_*` / `ai_core_*` (stashed per `previousOwner`, mirroring `utils/localProgress.ts`).
- Call those helpers on `reset-foreign` and `download-foreign` in `firebase/syncManager.ts`, and pass replace-vs-merge intent into `restoreConversationData` / `syncDiaryFromFirestore` so foreign switches replace while same-account reloads continue to merge safely.

### Acceptance criteria
- Vitest tests verify: (a) Player A → Player B (`reset-foreign`) gives Player B an empty diary and empty NPC chat/memories while stashing Player A's; (b) Player A → Player B (`download-foreign`) loads only Player B's cloud diary and conversations without merging Player A's; (c) same-account sync continues to merge local + cloud entries; (d) `tests/localSaveOwner.test.ts` and `tests/cloudSyncDevices.test.ts` stay green.

---

## 2. Fix multiplayer gift delivery after async sign-in, teardown on sign-out, and full-bag gift loss

- **Suggested priority:** `priority:P1` (Multiplayer / shared-world reliability)
- **Status:** `status: PROPOSED — awaiting Mark's approval`

### Evidence
- `hooks/useGiftsController.ts:47-120` runs a single `useEffect(..., [])` with no `onAuthStateChange` / `authTick` retry. Because Firebase restores auth asynchronously after mount (and after PR #258 removed Firebase from the blocking boot path), `service.isAvailable()` (`firebase/giftService.ts:44-46`) can be `false` when the effect runs, causing line 110 (`if (!service.isAvailable()) return`) to bail permanently for the entire session. `tests/sharedWorldAuthRetry.test.ts:28-34` guards all five per-map room controllers against this exact failure mode but omits `hooks/useGiftsController.ts`.
- `hooks/useGiftsController.ts:116-119` cleanup removes only the JS callback (`unsubscribe?.()`) without calling `service.stopListening()`, while `firebase/giftService.ts:73-87` latches `this.listening = true` and captures `const uid = authService.getUserId()` once inside the `onSnapshot` callback — leaving a stale listener bound to the previous `uid` across sign-out or account switches.
- `firebase/giftService.ts:72-79` starts listening whenever `authService.isAuthenticated()` is true without checking `isLookingOnly(authService)`, whereas `consumeGift()` (`firebase/giftService.ts:169`) refuses to delete for looking-only accounts — allowing repeated duplicate deliveries on reload.
- `hooks/useGiftsController.ts:89-101` unconditionally calls `await getGiftService().consumeGift(gift.id)` even when `added === false` ("your bag is full"), permanently deleting the sender's item (including custom hand-drawn paintings or wreaths) from Firestore instead of leaving it pending until space is freed (contradicting `firebase/giftService.ts:164`: *"Consume a gift once its item is safely in the recipient's inventory"*).

### Why it matters
Player-to-player gifts carry durable, often one-of-a-kind items. Silently missing incoming gifts for a whole session or deleting an undelivered gift when the recipient's bag is full causes permanent item loss and breaks gifting between friends.

### Bounded slice
- Add `authTick` retry via `getAuthService().onAuthStateChange` and call `service.stopListening()` on cleanup/sign-out in `hooks/useGiftsController.ts`.
- Extend `tests/sharedWorldAuthRetry.test.ts` to cover `hooks/useGiftsController.ts`.
- Gate `giftService.startListening()` on `!isLookingOnly(authService)` in `firebase/giftService.ts`.
- In `hooks/useGiftsController.ts`, call `consumeGift(gift.id)` only when `added === true`; when the bag is full, leave the document unconsumed and track notified gift IDs so the warning toast fires once while allowing delivery once space opens.

### Acceptance criteria
- Vitest tests verify delayed sign-in retry, sign-out teardown (`stopListening()`), `isLookingOnly` no-op behaviour, non-consumption on a full bag with subsequent delivery once space is available, and updated `tests/sharedWorldAuthRetry.test.ts`.

---

## 3. Canonicalise multi-instance and festival NPC IDs in `FriendshipManager`

- **Suggested priority:** `priority:P2` (Gameplay & progression correctness)
- **Status:** `status: PROPOSED — awaiting Mark's approval`

### Evidence
- `utils/FriendshipManager.ts:188-205, 273-303` keys the `friendships` map by raw `npcId` with no alias normalisation, and `utils/dialogueHandlers.ts:106-108, 227-238` forwards raw instance IDs straight to `friendshipManager.recordDailyTalk(npcId, npc)`.
- Several villagers appear under distinct NPC IDs across rooms and seasonal festivals: Mushra (`mushra`, `mushra_shop`, `village_mushra`, `seed_shed_mushra`, `harvest_feast_mushra`, `festival_mushra` — `utils/npcs/forest/mushra.ts:20-22`), Mum (`mum_kitchen`, `harvest_feast_mum`, `festival_mum`), Althea (`old_woman_knitting`, `harvest_feast_old_woman_knitting`, `festival_old_woman_knitting`), Mary (`child`, `harvest_feast_child`, `festival_child`), and Mr Bear (`chill_bear`, `chill_bear_home`, `harvest_feast_chill_bear`, `festival_bear` — `data/yuleCelebration.ts:79-85`, `data/harvestFeast.ts:146-152`).
- Talking to or gifting Mushra in her shop (`mushra_shop` — now central to crafting, painting, and wreath-making after PRs #265, #268, and #272) or any villager at Harvest Feast / Yule creates a separate orphaned friendship entry that never advances the canonical villager's hearts, dialogue tier gates, or shared NPC garden (`FRIENDSHIP_LEVEL_CHANGED` at `utils/FriendshipManager.ts:293`).
- Additionally, `NPC_GIFTS` (`utils/FriendshipManager.ts:101-131`) uses legacy short keys `'old_woman'`, `'bear'`, and `'fairy'` that match no live NPC ID (`old_woman_knitting`, `chill_bear`, `fairy_attracted_*`).

### Why it matters
Players naturally expect talking to Mushra in her shop or gifting Althea at Harvest Feast to deepen their friendship with that villager and grow their village garden. Fragmenting points across hidden instance IDs makes daily talks and gifts feel ignored.

### Bounded slice
- Introduce a single canonical NPC identity helper (shared with `isMushraNpc` and festival definitions) and normalise IDs at `FriendshipManager` entry points (`getFriendship`, `getFriendshipLevel`, `getFriendshipHearts`, `getFriendshipTier`, `addPoints`, `recordDailyTalk`, `giveGift`, `meetsFriendshipRequirement`, `checkForNPCGift`).
- On `FriendshipManager.initialise()`, migrate any legacy fragmented save entries into the canonical ID (preserving the highest point/special-friend/rewards state without double-counting) and align `NPC_GIFTS` keys.

### Acceptance criteria
- Vitest tests verify that daily talks and gifts across all Mushra, Mum, Althea, Mary, and Mr Bear instance/festival IDs resolve to one canonical friendship entry, legacy fragmented saves merge cleanly on load without losing points or tier rewards, and `FRIENDSHIP_LEVEL_CHANGED` emits the canonical gardener ID.

---

## 4. Complete structured next-step guides, pinning, and NPC cues for the remaining multi-step story quests

- **Suggested priority:** `priority:P2` (Quest onboarding & player clarity)
- **Status:** `status: PROPOSED — awaiting Mark's approval`

### Evidence
- `utils/readQuestNextSteps.ts:54-130` currently implements `QuestNextStep` adapters (which drive Journal next-step cards, optional exploration pinning, and nearby NPC `QuestConversationCue` prompts) for 7 of the 16 YAML event chains (`gardening_quest`, `althea_chores`, `mr_fox_picnic`, `estranged_sisters`, `lost_kitten`, `mysterious_lights`, `eugene_and_shella`).
- Six multi-step exploration/collection chains still return `undefined` from `readQuestNextStep()` and fall back to generic stage prose with no pinning or NPC readiness cue: `witch_garden` (harvest 3 distinct crops in Juniper's garden, then pickled onions), `ghost_queen` (ask around about Nevarre → Mushra's book → return to the old house), `fairy_bluebells` (Elias Good Friends prerequisite + shrinking violet, hazelnuts, blueberries), `fairy_queen` (fairy friendship → shrinking potion → ancient oak at midnight), `davead_lava_cake` (cucumber & salmon sandwich → lava cake recipe), and `mushra_wreath_workshop` (autumn days 1–7, 23 materials across 4 types, 4 houses).
- Directly completes the remaining onboarding work catalogued in `design_docs/planned/QUEST_ONBOARDING_PLAN.md:163-180`.

### Why it matters
These six chains have the strictest hidden requirements in the game (harvesting from Juniper's specific garden plots, midnight oak timing, autumn-only window, exact ingredient and material counts). Giving 11–12-year-old players clear British English next steps and nearby hand-in cues prevents them from getting stuck between sessions.

### Bounded slice
- Add pure, read-only next-step formatters in `utils/questNextSteps.ts` and wire them in `utils/readQuestNextSteps.ts` for `witch_garden`, `ghost_queen`, `fairy_bluebells`, `fairy_queen`, `davead_lava_cake`, and `mushra_wreath_workshop`, displaying live counts, timing/season waiting states, and ready-delivery `QuestConversationCue`s only while each quest is active.

### Acceptance criteria
- Vitest unit tests cover every stage, missing-item vs ready-to-deliver transitions, seasonal/midnight waiting states, read-only invariants (no state or inventory mutation), and `readQuestConversations()` cue readiness for all six quests.
