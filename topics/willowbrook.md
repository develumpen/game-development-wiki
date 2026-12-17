---
title: "Willowbrook"
description: "A data-driven pixel-art fantasy RPG with exploration, quests and turn-based combat."
section: "Experiments"
nav_order: 16
permalink: /topics/willowbrook/
---
Willowbrook demonstrates how a reusable RPG engine can support a rural fantasy adventure. Explore the village, farm, forest and ruins, help villagers and fight monsters.

## Play

Use the D-pad or arrow keys to move, A (X) to interact, B (Z) for inventory, Select (Shift) for the quest journal and Start (Enter) for save and load. Speak to the mayor north of the starting position. The farmer west of town offers an optional quest. The journal contains hints, recorded dialogue and defeated enemy statistics. The inventory contains a world map; exploration includes a minimap. Saves are local to this browser and separate from the previous Willowbrook scenario.

{% include console-demo.html title="Willowbrook" src="/games/willowbrook/game.js" %}

## Implementation

The shared engine handles movement, collision, quests, inventory, combat and saves. JSON defines the maps, dialogue, terrain and animation clips. Animation frames are selected by elapsed time rather than display refresh rate. The current art combines the uploaded terrain and animal sheets with legacy character and scenery sprites pending replacement.

[Engine]({{ '/games/engine/rpg.js' | relative_url }}) · [Animation module]({{ '/games/engine/animation.js' | relative_url }}) · [RPG Game Editor]({{ '/topics/rpg-editor/' | relative_url }})
