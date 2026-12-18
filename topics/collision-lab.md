---
title: Willowbrook Collision Lab
description: Drag collision tiles around the real Willowbrook maps and test the results.
section: Experiments
nav_order: 17
permalink: /topics/collision-lab/
---
Collision determines where a player can walk independently of the map artwork. This experiment loads the same project and terrain renderer as [Willowbrook]({{ '/topics/willowbrook/' | relative_url }}), so changing a collision tile leaves the scenery exactly where it was.

## Experiment

Choose a map and drag a red square onto a walkable cell with your mouse or finger. The original cell becomes walkable and the destination becomes blocked. Green previews indicate valid destinations; occupied collision cells, gates and the player spawn cannot receive a new block. The boxes snap to the game's tile grid.

On a phone, choose a larger zoom to make the tiles easier to grab. Enable **Pan map** to scroll around at that zoom, then disable it to drag boxes again. Turn off **Show collision** to inspect the artwork without the overlay.

<link rel="stylesheet" href="{{ '/games/willowbrook/collision-lab.css' | relative_url }}">
<div class="collision-lab" data-collision-lab>
    <div class="collision-toolbar">
        <label>Map <select data-map disabled aria-label="Map"></select></label>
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

Edits stay in memory until you reload the page. Switch between maps without losing changes, or reset the selected map to its original collision. Export the edited project and import it on the [Willowbrook game page]({{ '/topics/willowbrook/' | relative_url }}) to try walking through the changed terrain. The exported project uses a separate save ID to protect the original game's saves.

The engine represents terrain collision as one boolean override per tile. Moving a box writes a walkable override at the source and a blocked override at the destination. Characters and their separate movement collisions are not editable here; sprites are shown at their initial positions instead of running the game simulation. See [RPG Game Editor]({{ '/topics/rpg-editor/' | relative_url }}) for broader map editing.
