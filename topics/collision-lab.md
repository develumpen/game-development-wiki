---
title: Collision Lab
description: Edit, save and test collision maps for Willowbrook and the tilemap examples.
section: Experiments
nav_order: 17
permalink: /topics/collision-lab/
---
Collision determines where a player can walk independently of the map artwork. This experiment loads the same project and terrain renderer as [Willowbrook]({{ '/topics/willowbrook/' | relative_url }}), so changing a collision tile leaves the scenery exactly where it was. The [tilemap studies]({{ '/topics/code-examples/' | relative_url }}) also use this renderer and the same version format; select a study to edit its independent map.

## Experiment

Choose a game or example, a map and a tool: **Move** drags a red square onto a walkable cell, **Add** creates a collision tile with a tap or click, and **Remove** clears an existing tile. Moving a tile makes the original cell walkable and the destination blocked. Green previews indicate valid destinations; occupied collision cells, gates and the player spawn cannot receive a new block. The boxes snap to the game's tile grid.

On a phone, choose a larger zoom to make the tiles easier to grab. Enable **Pan map** to scroll around at that zoom, then disable it to drag boxes again. Turn off **Show collision** to inspect the artwork without the overlay.

<link rel="stylesheet" href="{{ '/games/willowbrook/collision-lab.css' | relative_url }}">
<div class="collision-lab" data-collision-lab>
    <div class="collision-toolbar">
        <label>Game / example <select data-game disabled></select></label>
        <label>Map <select data-map disabled aria-label="Map"></select></label>
        <label>Tool
            <select data-tool disabled>
                <option value="move">Move</option>
                <option value="add">Add</option>
                <option value="remove">Remove</option>
            </select>
        </label>
        <label>Zoom
            <select data-zoom disabled>
                <option value="fit">Fit width</option>
                <option value="1">1×</option>
                <option value="2">2×</option>
                <option value="3">3×</option>
            </select>
        </label>
        <label><input type="checkbox" data-overlay checked disabled> Show collision</label>
        <label><input type="checkbox" data-pan disabled> Pan map</label>
    </div>
    <div class="collision-toolbar">
        <label>Saved version <select data-version disabled></select></label>
        <label>New name <input data-version-name type="text" maxlength="64" placeholder="e.g. Open forest" disabled></label>
        <button type="button" data-save-new disabled>Save as new</button>
        <button type="button" data-update-version disabled>Update selected</button>
        <button type="button" data-delete-version disabled>Delete selected</button>
    </div>
    <p data-version-status role="status"></p>
    <div class="collision-viewport" data-viewport>
        <canvas aria-label="Map with draggable terrain collision tiles"></canvas>
    </div>
    <p class="collision-status" data-status role="status">Loading Willowbrook artwork…</p>
    <div class="collision-toolbar">
        <button type="button" data-reset disabled>Reset this map</button>
        <button type="button" data-download disabled>Export edited project</button>
    </div>
</div>
<script type="module" src="{{ '/games/willowbrook/collision-lab.js' | relative_url }}"></script>

## Test the results

Use **Save as new** to create a named version of the current map. Select a saved version to load it, then use **Update selected** to overwrite it or **Delete selected** to remove it. Unsaved drafts stay in memory when switching maps; save each draft before reloading.

Versions are stored in this browser's local storage under the game ID, map ID and version name. On the matching [Willowbrook game page]({{ '/topics/willowbrook/' | relative_url }}) or [code example]({{ '/topics/code-examples/' | relative_url }}), open **Console settings**, enable debug map versions, choose a version for each map and apply to restart. Original maps are always available. Debug play uses temporary game saves, separate from ordinary story saves. Deleting an active version clears its selection for the next restart.

Local storage does not sync between devices. Willowbrook maps can also be exported as an RPG project with a separate save ID. The tilemap studies are not RPG scenarios and use local versions only.

The engine represents terrain collision as one boolean override per tile. Moving a box writes a walkable override at the source and a blocked override at the destination. Characters and their separate movement collisions are not editable here; sprites are shown at their initial positions instead of running the game simulation. See [RPG Game Editor]({{ '/topics/rpg-editor/' | relative_url }}) for broader map editing.

The character collision and input studies use the edited collision grid for movement. The depth study deliberately ignores collision to demonstrate occlusion, while atlas and camera-only studies have no moving character. Their collision data can still be displayed and edited independently of art.
