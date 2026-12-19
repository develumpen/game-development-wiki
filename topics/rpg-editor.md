---
title: RPG Game Editor
description: Design data-driven RPG projects.
section: Experiments
permalink: /topics/rpg-editor/
---
Build RPG maps visually, configure game rules and events, and export a project JSON for the [RPG player]({{ '/topics/willowbrook/' | relative_url }}). Use a unique project ID to isolate saves. The editor supports existing engine mechanics, not arbitrary scripts.

Choose a map, select a tileset and a tile, then paint directly on the canvas. Use **Base terrain** for the underlying engine tiles, **Background**, **Objects** and **Foreground** for decorative artwork, and **Collision** for explicit movement rules. Use **Inspect** or right-click to open cell properties. Select **Pan** to move around larger maps on a touchscreen. The eye checkboxes control visibility without changing map data.

## How an edit becomes game data

The editor and [Willowbrook]({{ '/topics/willowbrook/' | relative_url }}) share an entity component system (ECS). An **entity** is a stable ID. A **component** holds one aspect of that entity, such as its position. A **system** reads the components it needs to perform a task.

For example, an exit needs a location and a destination. In a project with maps named `town` and `farm`, a gate could have this record in the project's `entities` array.

```json
{
    "id": "town-gate",
    "components": {
        "position": { "mapId": "town", "x": 1, "y": 2 },
        "interaction": {
            "pass": true,
            "to": { "map": "farm", "x": 1, "y": 1 }
        }
    }
}
```

Moving the gate changes its position while keeping its ID. The world map reads both components to draw a route. The collision tool uses them to protect the gate and its landing cell. Both cells must exist, and the landing cell must be walkable.

## Choosing what to save

- **Save as new** in Maps stores one map's terrain, layers and local entities. A version 2 map snapshot contains `version`, `map` and `entities`. Loading it replaces that map's entities and leaves the other maps intact.
- **Save cartridge** stores a complete project in this browser. Use it to keep changes to the player's spawn, starting inventory and stats alongside the maps.
- **Export JSON** downloads a version 2 RPG project. Use **Full project** to inspect the records and **Validate** to check them. Older projects with embedded map event arrays cannot be imported.

<div id="rpg-editor"></div>
<link rel="stylesheet" href="{{ '/games/editor/editor.css' | relative_url }}?v={{ site.time | date: '%s' }}">
<script type="module" src="{{ '/games/editor/editor.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>
