---
title: "The Bells of Innsmouth"
description: "A playable GBA-inspired JRPG demonstrating reusable dialogue, quests, inventory and turn-based combat."
section: "Experiments"
nav_order: 16
permalink: /topics/innsmouth/
---
A small role-playing game combines exploration, persistent world state and encounters. This original Lovecraft-inspired scenario demonstrates how those systems can share data without coupling the engine to a particular story.

## Play

Investigate a missing researcher and stop a ritual in Innsmouth. Use the D-pad or arrow keys to move, A (X) to interact or confirm, B (Z) for inventory, and Select (Shift) for the journal. Start restarts after an ending. Face a character or object before interacting. Medicine restores health; combat uses attack, guard and medicine.

{% include console-demo.html title="The Bells of Innsmouth" src="/games/innsmouth/index.html" %}

## Implementation

The shared engine owns state transitions, movement, conditions, effects, inventory and turn resolution. The scenario defines maps, event records, enemy statistics, quest names and dialogue. The renderer translates state into original integer-coordinate pixel art. This separation permits a new scenario to reuse the engine while replacing its content and presentation.

[Engine source]({{ '/games/engine/rpg.js' | relative_url }}) · [Scenario data]({{ '/games/innsmouth/data.js' | relative_url }}) · [Original pixel assets]({{ '/games/innsmouth/assets.js' | relative_url }})
