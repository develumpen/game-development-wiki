---
title: Tile Map Editor
description: Explore reactive tile editing with native Web Components and Canvas.
section: Experiments
permalink: /topics/tile-editor/
---
A tile map represents a level as a rectangular grid of references to images in a tileset. A tileset is an atlas containing reusable square graphics. Editing the references rather than copying pixels keeps the map independent of its visual presentation.

## Interactive editor

Choose a tile size, tap a complete tile in the atlas, then tap a cell in the map. The selected tile preview displays the source region at twice its native size. Scroll the atlas or map to reach cells outside the visible area. Changing tile size clears existing placements after confirmation because the source coordinates acquire a different meaning.

<div id="tile-editor-demo"></div>
<script type="module">
    import { mount } from "{{ '/examples/tile-editor/editor.mjs' | relative_url }}";
    mount(document.getElementById("tile-editor-demo"));
</script>

## Architecture

The editor uses a reducer and an observable Store to implement unidirectional data flow. A pointer interaction dispatches an action, the reducer validates it and returns a new immutable snapshot, and subscribed Web Components render that snapshot. Hover is transient local state. The image resource is owned by the application rather than stored in the model.

The three custom elements separate the atlas, selection preview and map. Each owns a Shadow DOM and a canvas. Subscriptions are removed when elements disconnect, and animation-frame scheduling coalesces redraws. Canvas dimensions change only when necessary.

Map cells use row-major indexing: the index is the row multiplied by the column count plus the column. Empty cells contain null. Tile references contain integer atlas coordinates. Incomplete edge tiles cannot be selected.

## Implementation and verification

This is a refactor of the [original CodePen tile editor](https://codepen.io/develumpen/pen/VYpXVZY). The original is unchanged. The wiki version uses the repository's existing example tileset instead of depending on a remote image. See the [example asset license]({{ '/examples/LICENSE.txt' | relative_url }}).

- [State model](https://github.com/develumpen/game-development-wiki/blob/main/examples/tile-editor/store.mjs)
- [Components and application](https://github.com/develumpen/game-development-wiki/blob/main/examples/tile-editor/editor.mjs)
- [Regression tests](https://github.com/develumpen/game-development-wiki/blob/main/examples/tile-editor/store.test.mjs)

Run the model tests from the repository root with `node --test examples/tile-editor/store.test.mjs`. Browser interaction, mobile rendering and deployment still require verification; the existence of tests is not evidence that they have passed.

## Further reading

See [RPG Game Editor]({{ '/topics/rpg-editor/' | relative_url }}) for a larger data-driven editor and [Design patterns]({{ '/topics/patterns/' | relative_url }}) for reusable architectural concepts.
