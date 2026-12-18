# Games

Games are embedded-only: never create standalone HTML entry pages, independent playable routes, or iframe hosts under `games/`. Keep game modules and assets there; mount only through the shared console-demo include in wiki articles.

Each game owns scenario data, assets and rendering. Shared systems live in `engine/`. Mount through the existing ConsoleWrapper. RPG event nodes are evaluated in order; conditions support flag, not and item. Effects support item/n, flag, quest/status, heal and end. Map gates use to: {map,x,y}; pass marks a walk-on event. Combat rewards apply only after victory. Add a new scenario by supplying maps, spawn, solid tiles, items, enemies, quests and player stats. No external assets are used by Willowbrook.

## Gameplay patterns

Each TileRPG instance owns an observer bus. Use `const off = game.bus.subscribe(event => { /* update UI or track progress */ });` and call `off()` on teardown. Notifications are synchronous: inventory events contain id/count, quest events contain id/status, and victory events contain the enemy id. Victory is announced before the victory dialogue and its reward effects; do not grant rewards twice. Listeners should not mutate the runtime during notification. Combat action IDs resolve to commands; existing scenario effects remain the authoritative quest and reward rules.

See [Game Programming Patterns — JavaScript](../books/game-programming-patterns/index.md).

## Willowbrook art and movement

The original raster atlas lives at `willowbrook/atlas.png` (24px sprite cells; 16px terrain cells). The game renderer uses nearest-neighbor sampling, a scrolling camera, depth ordering, and directional walk cycles. Simulation positions are fractional tile units; the renderer rounds to native pixels. Configure movement with `moveSpeed` (tiles per second). Run `node games/engine/rpg.test.cjs` for a deterministic story and engine regression test; it is not a substitute for a timed human playthrough.

## Save and load

`TileRPG.snapshot()` returns a versioned, detached exploration-state record. `validateSnapshot(record)` checks scenario references, inventory, health, position/collision, flags, quests and facing; `restore(record)` applies a validated copy and emits a load event. The engine never accesses browser storage. `engine/save.js` supplies `RPGSaveStore(gameId, storageProvider)`, with one game-specific slot and structured ready/empty/error results. The default provider uses localStorage; other games can inject a compatible backend. Save only in world mode, after dialogue and battle rewards finish. Preserve the game ID across compatible updates and migrate or reject incompatible format versions. 

Run `node games/engine/save.test.cjs` for persistence and corruption regression tests.

## Quest journal and enemy records

`questDetails(id)` exposes quest status, the first matching scenario hint (`questHints[id]`, ordered conditions), and recorded conversations. Quest-effect dialogue is recorded automatically; optional node `journalTitle` and `journalQuests` label related clues. Replay is read-only and must never execute dialogue effects. `enemyRecords()` exposes defeated counts and enemy definitions; victories increment the count once. Snapshot version 2 persists both records. Version 1 saves migrate provable quest milestones and encounter counts from flags; optional conversations not previously stored cannot be recovered. Run `node games/engine/journal.test.cjs`.

## Cartography

`engine/maps.js` exports read-only world and local map projections. World layout coordinates are scenario-defined; connections and lock state derive from gate records. Local markers derive from currently eligible events and continuous player position. The world map is an always-available inventory tool, not a consumable or saved item.

## JSON worlds

`maps.json` defines named maps, tile rows, events, gates, tileset IDs and world coordinates. `tilesets.json` defines tile size, collision, minimap palette indices, atlas source rectangles and decorations. `scenario.json` defines RPG rules and story metadata. `compileWorld` validates and derives collision and world layout; `loadWorld` fetches JSON. `drawTerrain`, `drawMinimap` and `drawWorldMap` are shared renderers. World coordinates are logical screen positions for the 240x160 map panel. Keep map IDs stable for save compatibility. Terrain images are loaded from the JSON images registry relative to the scenario URL; additional terrain image IDs need no host code changes. Run `node games/engine/world.test.cjs`.
