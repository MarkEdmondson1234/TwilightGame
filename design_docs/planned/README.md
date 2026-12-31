# Planned Features — Design Documents

This directory contains active design documents, attended/blocked plans, and early story sketches for TwilightGame. Shipped plans are archived under [`../implemented/`](../implemented/) so contributors and autonomous mission runs do not mistake completed work for open tasks.

For the prioritised autonomous improvement queue and hard exclusions, see [`twilight-mission.md`](../twilight-mission.md).

---

## Active Plans

### Autonomous Mission Queue

**Status:** Active  
**Document:** [twilight-mission.md](../twilight-mission.md)

North-star goals, per-episode protocol, prioritised GitHub issue queue, fallback queue, hard exclusions, and non-negotiable craft invariants for scheduled improvement runs.

---

### Mobile UX on Small Screens

**Status:** In progress — Phase 0 and Phase 5 shipped; remaining phases tracked in GitHub Issues  
**Document:** [MOBILE_UX_SMALL_SCREENS.md](./MOBILE_UX_SMALL_SCREENS.md)

Small-screen usability down to `568 × 260` landscape iPhone browser tabs: straight-back-into-play resume in Home Screen standalone mode, compact HUD and right-column layout, tap-to-walk defaults with idle-fading touch controls, and per-device camera zoom persistence.

---

### Quest Onboarding and Feature Discovery

**Status:** In progress — activity invitations, village news, tea repair, initial quest guides, Crate Trail, and Tiny Wreath shipped; cooking domain tasters and wider quest guides remain  
**Document:** [QUEST_ONBOARDING_PLAN.md](./QUEST_ONBOARDING_PLAN.md)

Audit of quest chains and early-game onboarding for players aged 11–12: clearer next-step guidance, cooking tasters across Mum's domains, parallel beginner quests, and natural in-world discovery routes for mini-games and features.

---

### Performance on Every Device

**Status:** In progress — core frame-rate and memory fixes shipped; remaining mobile GPU, boot, and culling slices tracked in GitHub Issues  
**Documents:**

- [PERFORMANCE_MOBILE_PLAN.md](./PERFORMANCE_MOBILE_PLAN.md) — investigation, ranked optimisations, and progress log
- [PERFORMANCE_HANDOVER.md](./PERFORMANCE_HANDOVER.md) — **start here** in a fresh session: current state, how to measure, what is next, and known traps

Addresses mobile frame hitches, GPU texture warm-up, boot critical path, culling/fill efficiency, and save payload slimming on older iPads and iPhones.

---

### Multiplayer — Shared World

**Status:** Implemented (Phases 0–4). Inert until `VITE_FIREBASE_DATABASE_URL` is set.  
**Remaining:** Phase 5 — phrase book, shared decorations, mailbox gifting  
**Document:** [MULTIPLAYER.md](./MULTIPLAYER.md)

Shared-world multiplayer architecture: Realtime Database presence and chat, Firestore durable shared state and gifts, deterministic procedural maps, and shared battles.

---

### Ongoing Maintainability & Refactoring Notes

| File | Focus | Status |
|------|-------|--------|
| [AI_MAINTAINABILITY.md](./AI_MAINTAINABILITY.md) | Codebase navigation, modularity, and test coverage | Reference / ongoing |
| [APP_REFACTORING_ARCHITECTURE.md](./APP_REFACTORING_ARCHITECTURE.md) | Incremental extraction of domain controllers from `App.tsx` | Reference / ongoing |

---

## Attended / Blocked Plans (Do Not Pick Autonomously)

The plans below require external production setup, owner approval, or new hand-drawn artwork and are **Attended / Blocked** — autonomous mission loops must never pick them:

| File | Reason | Status |
|------|--------|--------|
| [SUNHOLO_AUTH.md](./SUNHOLO_AUTH.md) | Steps 4–5 require external production realm cutover, linking owner accounts, and disabling legacy Firebase Google auth | **Attended / Blocked** on external setup |
| [ART_INTEGRATION_BACKLOG.md](./ART_INTEGRATION_BACKLOG.md) | Living backlog awaiting new hand-drawn artwork and manual asset optimisation | **Attended / Blocked** on new art |
| [SEASONAL_COTTAGE_SPRITES.md](./SEASONAL_COTTAGE_SPRITES.md) | Requires new seasonal hand-drawn cottage artwork | **Attended / Blocked** on new art |

---

## Game Design Documents (Early Story & System Sketches)

Story, quests, and gameplay systems originally designed by Sanne. Unless promoted into a concrete GitHub issue, treat these as creative reference rather than ready-to-implement specs.

### Game Systems

| File | Description | Status |
|------|-------------|--------|
| [system_farming.md](./system_farming.md) | Kitchen garden, crops, seasons, selling produce | Partial / reference |
| [system_cooking.md](./system_cooking.md) | Cooking recipes, specialisations, food for friendship | Reference |
| [system_background_interiors.md](./system_background_interiors.md) | Background image rooms with walkmesh, parallax, windows | Phase 1 shipped / reference |

### Events

| File | Description | Status |
|------|-------------|--------|
| [events_cyclic.md](./events_cyclic.md) | Seasonal events, travelling salesman, book club | Draft sketch |
| [events_random.md](./events_random.md) | Weather, illness, plant pests, runaway dog | Draft sketch |

### Quests

| File | Description | Trigger |
|------|-------------|---------|
| [quest_ghost_boy.md](./quest_ghost_boy.md) | The ghost boy trapped by the warlock | Year 1, Spring, Day 5 |
| [quest_bear.md](./quest_bear.md) | The bear and the rotten truffles | Year 1, Autumn |
| [quest_fairy_queen.md](./quest_fairy_queen.md) | Fairies, becoming small, visiting the fairy realm | Old Man's task |
| [quest_witch_apprentice.md](./quest_witch_apprentice.md) | Learning magic from the Witch in the Woods | After Fairy Queen |

**Original combined document**: [game_design_story_sanne.md](./game_design_story_sanne.md)

---

## Archived Implemented Plans (`../implemented/`)

Shipped and superseded plans live in `design_docs/implemented/` for historical context:

- [AI_CONVERSATIONS.md](../implemented/AI_CONVERSATIONS.md) — AI NPC dialogue integration
- [CODEBASE_SIMPLIFICATION.md](../implemented/CODEBASE_SIMPLIFICATION.md) — Codebase simplification pass
- [COSTUMES_SPRINT.md](../implemented/COSTUMES_SPRINT.md) — Player costumes and wardrobe plumbing
- [DEPTH_SORTING.md](../implemented/DEPTH_SORTING.md) — Y-sorted PixiJS depth rendering
- [FARMING_REFACTOR.md](../implemented/FARMING_REFACTOR.md) — Farming refactor and `debugLog` migration
- [FIREBASE_PERSISTENCE.md](../implemented/FIREBASE_PERSISTENCE.md) — Cloud saves and Firestore persistence
- [IMPLEMENTATION_STATUS.md](../implemented/IMPLEMENTATION_STATUS.md) — Historical PixiJS migration status log
- [NPC_GARDENS.md](../implemented/NPC_GARDENS.md) & [NPC_GARDENS_SPRINT.md](../implemented/NPC_GARDENS_SPRINT.md) — Villager garden plots and sprint plan
- [PERFORMANCE_OPTIMISATIONS.md](../implemented/PERFORMANCE_OPTIMISATIONS.md) — Early performance audit (superseded by `PERFORMANCE_MOBILE_PLAN.md`)
- [PIXI_API_REFERENCE.md](../implemented/PIXI_API_REFERENCE.md) & [PIXI_MIGRATION.md](../implemented/PIXI_MIGRATION.md) — PixiJS v8 reference and migration plan
- [SENTRY_LOGGING_GAPS.md](../implemented/SENTRY_LOGGING_GAPS.md) — Production Sentry error reporting coverage
- [system_friendship.md](../implemented/system_friendship.md) — Befriending villagers and friendship levels

---

## Document Status Guide

- **Draft**: Early sketch, not ready for implementation
- **Planned / In Progress**: Active plan tracked in GitHub Issues
- **Attended / Blocked**: Requires manual production setup, owner sign-off, or new artwork
- **Implemented**: Archived under `../implemented/` once shipped

---

## Directory Layout

```text
design_docs/
├── twilight-mission.md   # Autonomous mission north star & queue
├── planned/              # Active plans, attended/blocked docs, story sketches
│   └── README.md         # You are here
├── implemented/          # Archived plans for shipped systems
└── blender/              # Blender asset notes
```
