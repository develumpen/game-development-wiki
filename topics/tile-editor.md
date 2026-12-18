---
title: Tile Map Editor
description: Edit layered maps, uploaded sprite sheets, entities and collision data.
section: Experiments
permalink: /topics/tile-editor/
---
A tile map represents a level as a grid of reusable artwork references. Visual layers determine what is drawn; collision determines where actors can move. Keeping these independent allows a tree canopy to overlap a character without blocking every cell beneath it.

## Interactive editor

Choose a map from the Maps section, or create a new one. The palette uses the uploaded Willowbrook artwork, including terrain, buildings, trees, animals and character sprite sheets. Select an atlas and a source cell, then paint the map. The atlas cell size is independent of the map's logical tile size.

<div id="rpg-editor"></div>
<link rel="stylesheet" href="{{ '/games/editor/editor.css' | relative_url }}?v={{ site.time | date: '%s' }}">
<script type="module" src="{{ '/games/editor/editor.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>

## Layers and collision

- Base terrain defines default terrain and movement rules.
- Background adds ground artwork without changing collision.
- Objects adds decorative props.
- Foreground adds artwork above the ground and objects.
- Events contains NPCs, interactive objects, exits and the player spawn. Inspect a cell to edit these records.
- Collision overrides the underlying movement rules. Blocked and Walkable brushes set explicit values; Erase restores the terrain default.

Select **Move collision**, drag a blocked cell to a walkable destination, or tap the source and then the destination. The source becomes walkable and the destination becomes blocked without moving artwork. Player spawn and gate destinations are protected. Use Undo to reverse edits, Pan to navigate on a phone, and layer checkboxes to inspect individual layers.

## Testing and persistence

Choose Willowbrook or any tilemap study from **Game / example**. Save as new, update, load or delete named map versions using the existing browser-local storage. Unsaved map drafts remain in memory when switching maps. Reset collision restores the original overrides. To test a saved version, open the matching game or study, enable debug map versions in Console settings, select the version and restart. Study maps must retain their original dimensions and contain no events to be saved. Export JSON for Willowbrook uses a separate project ID to isolate game saves. Local versions do not sync across devices.

## Implementation

The original [CodePen experiment](https://codepen.io/develumpen/pen/VYpXVZY) introduced the tile selection and map editing workflow. This expanded wiki edition uses the shared RPG map studio and engine map format rather than maintaining a second incompatible map format. The earlier Web Component prototype remains in the repository history. The shared implementation uses the project's uploaded artwork, map renderer and JSON schema.

See [RPG Game Editor]({{ '/topics/rpg-editor/' | relative_url }}) for project configuration and [Maps and events]({{ '/topics/maps-events/' | relative_url }}) for map concepts.
