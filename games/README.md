# Games

Each game owns scenario data, assets and rendering. Shared systems live in `engine/`. Mount through the existing ConsoleWrapper. RPG event nodes are evaluated in order; conditions support flag, not and item. Effects support item/n, flag, quest/status, heal and end. Map gates use to: {map,x,y}; pass marks a walk-on event. Combat rewards apply only after victory. Add a new scenario by supplying maps, spawn, solid tiles, items, enemies, quests and player stats. No external assets are used by Innsmouth.
