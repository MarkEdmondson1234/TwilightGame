# Shared harvests, shop sales and imported paintings

status: PROPOSED — awaiting Mark's approval

Source review of `72bde57` on 2 January 2027. These scenarios are proposed regression tests and have not been playtested. The remaining roadmap item F4 is covered by PRs #267 and #271.

## 1. Protect a new planting when an earlier harvest loses a race

`utils/farmManager.ts:832–862` updates the plot immediately and starts an asynchronous claim. If another player won, lines 937–946 restore the old ripe plot and clear its pending write by coordinate. A player who tills and replants while waiting can lose the new planting and the seed it cost.

**Scope** — Limit rollback to the plot revision produced by that harvest. Keep the existing immediate reward and handle the losing player's inventory separately from plot restoration.

**Acceptance** — In `tests/sharedFarmHarvestClaim.test.ts`, defer the claim, replant, then resolve it as lost. The new crop survives locally and reaches the next shared flush. The original reward is reversed once. A loss without intervening edits still restores the original plot.

## 2. Sell the cooked food the player selected

`components/ShopUI.tsx:247–259` shows each stack's mastery bonus but drops mastery from the trade. `utils/ShopManager.ts:239–259,415–418` prices and validates the first matching item ID. `utils/inventoryManager.ts:268–287` removes from the front. Selecting a later, more valuable stack can sell a different meal or reject a valid quantity.

**Scope** — Carry the selected mastery level through the quote, validation and removal. Preserve the existing shop price rules and ordinary item sales.

**Acceptance** — Put one level-one and two level-three portions of the same dish in the bag. Select the second stack and sell both. The displayed total matches the gold received and the level-one portion remains. Repeat in reverse order and check that a stale selection cannot sell another level.

## 3. Protect imported artwork before the first brush stroke

Import a picture into a fresh easel and give it a name. `hooks/usePaintingLayers.ts:241–266` adds or removes image layers without updating `isDirty`, although undo and clear count images as content at lines 357–387. `minigames/painting-easel/PaintingEaselGame.tsx:94–106,602` uses that flag for both the close warning and Save. The player can lose the import on closing and cannot save it without drawing.

**Scope** — Recalculate content after import and deletion. Wait for the image to reach the canvas before enabling export (`hooks/usePaintingLayers.ts:513–526`).

**Acceptance** — With a blank canvas in the bag, a named image alone enables Save after loading, exports the picture and prompts before discard. Removing the only content restores the empty state. A failed import leaves Save disabled on an empty easel.
