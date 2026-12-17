---
title: "The Bells of Innsmouth"
description: "A playable GBA-inspired JRPG demonstrating reusable dialogue, quests, inventory and turn-based combat."
section: "Experiments"
nav_order: 16
permalink: /topics/innsmouth/
---
A small role-playing game combines exploration, persistent world state and encounters. This original Lovecraft-inspired scenario demonstrates how those systems can share data without coupling the engine to a particular story.

## Play

Investigate a missing researcher and stop a ritual in Innsmouth. Use the D-pad or arrow keys to move, A (X) to interact or confirm, B (Z) for inventory, and Select (Shift) for the journal. Start (Enter) opens the pause menu, with Save game and Load game. On the title screen choose Continue to resume your saved progress; after an ending Start offers Load game or New game. Saves are stored in this browser, survive page reloads, and are available during exploration (not during dialogue or combat). One slot is available; overwriting or loading over current progress requires confirmation. Select (Shift) opens the journal. Choose a quest for a progress-sensitive hint and recorded conversations; A advances a replay, Left goes back a line, and B returns without repeating quest effects. Defeated enemies lists total and per-type victories, original HP and attack. The journal is included in saved progress; older saves recover identifiable milestones and defeated encounters from story flags. Open the inventory and choose World map to consult the six-area route diagram. Dotted routes are locked; the highlighted node is your location. The exploration minimap shows walls, water, exits (green), enemies (red), objects (gold), and your position (white). Face a character or object before interacting. Medicine restores health; combat uses attack, guard and medicine.

{% include console-demo.html title="The Bells of Innsmouth" src="/games/innsmouth/game.js" %}

## Implementation

The shared engine owns state transitions, movement, conditions, effects, inventory and turn resolution. The scenario defines maps, event records, enemy statistics, quest names and dialogue. The renderer uses an original raster sprite atlas, a scrolling camera and nearest-neighbor sampling at 240 × 160 native pixels. Movement is continuous, including diagonals; the simulation is not restricted to tiles. This separation permits a new scenario to reuse the engine while replacing its content and presentation.

[Engine source]({{ '/games/engine/rpg.js' | relative_url }}) · [Scenario data]({{ '/games/innsmouth/data.js' | relative_url }}) · [Original sprite atlas]({{ '/games/innsmouth/atlas.png' | relative_url }}) · [Rendering code]({{ '/games/innsmouth/assets.js' | relative_url }})

## Customize the game

Use the [RPG Game Editor]({{ '/topics/rpg-editor/' | relative_url }}) to export a project JSON and import it above the console.
