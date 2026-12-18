---
title: "Code examples"
description: "Five runnable tilemap studies using Willowbrook artwork, rendering and editable maps."
section: "Experiments"
nav_order: 15
permalink: /topics/code-examples/
---
A tilemap separates logical cells from the artwork drawn for each cell. These studies use the same 16-pixel tiles, terrain renderer, sprite animations and Console Wrapper as [Willowbrook]({{ '/topics/willowbrook/' | relative_url }}). Each has its own stable game ID and independent map versions.

Use the D-pad or arrow keys to move the character or camera where appropriate. A toggles collision outlines, B resets the position, Select toggles the grid, and Start pauses movement. Under each console, **Console settings** can select a saved map version and restart the study with that map. The [Collision Lab]({{ '/topics/collision-lab/' | relative_url }}) provides touch-friendly visual editing; the console also supports editing map JSON.

## Drawing a tile atlas

A tile ID selects an image and a source rectangle. The shared renderer draws this image at the corresponding grid position, using nearest-neighbor sampling. This 10 × 10 map shows paths, farmland, water and bridges at their native 16-pixel resolution.

{% include console-demo.html title="Drawing a tile atlas" src="/examples/square/no-scroll.inline.js" %}

[Edit this map]({{ '/topics/collision-lab/' | relative_url }}?game=example-square-no-scroll)

The renderer resolves the image ID and rectangle from the tileset rather than hard-coding an atlas filename in each example. A tile may have connected edges or a separate decoration. The draw call maps source pixels to world pixels minus the camera position.

```js
context.drawImage(image, ...tileSpec.rect,
    column * tileSize - cameraX,
    row * tileSize - cameraY,
    tileSize, tileSize);
```

## Layers and sprite depth

Walk around the trees with the D-pad. Ground is drawn first, trees and the player are sorted by their ground-contact depth, and foreground tiles are drawn last. Walking above a tree places the player behind it; walking below places the player in front. Collision is intentionally disabled here so occlusion can be explored independently.

{% include console-demo.html title="Layers and sprite depth" src="/examples/square/layers.inline.js" %}

[Edit this map]({{ '/topics/collision-lab/' | relative_url }}?game=example-square-layers)

```js
for (const item of depthSort(queue)) {
    item.draw();
}
```

## Scrolling a viewport

Use the D-pad to pan across a copy of Sunny Farm. The 240 × 160 viewport covers only part of the 384 × 288 map. Camera coordinates are maintained in fractional world pixels, then rounded for crisp rendering. The renderer calculates the visible cell range and culls offscreen tiles and decorations.

{% include console-demo.html title="Scrolling a viewport" src="/examples/square/scroll.inline.js" %}

[Edit this map]({{ '/topics/collision-lab/' | relative_url }}?game=example-square-scroll)

```js
const view = {
    x: Math.round(camera.x),
    y: Math.round(camera.y),
    w: width,
    h: height
};
drawTerrain(context, map, tileset, images,
    view.x, view.y, 0, {}, view);
```

## Character collision and camera follow

Explore a copy of Fernwood with the Willowbrook player sprite. Try walking into trees or water, then cross the bridge. Four samples around the player's small ground footprint query the shared collision grid. Horizontal and vertical movement are checked separately so the player can slide along obstacles. The camera follows the player but stops at the map bounds. Press A to inspect the blocked tiles.

{% include console-demo.html title="Character collision and camera follow" src="/examples/square/logic-grid.inline.js" %}

[Edit this map]({{ '/topics/collision-lab/' | relative_url }}?game=example-square-logic-grid)

```js
if (canOccupy(map, tileset, nextX, hero.y)) {
    hero.x = nextX;
}
if (canOccupy(map, tileset, hero.x, nextY)) {
    hero.y = nextY;
}
```

## Caching layers offscreen

This study starts with the same Sunny Farm map as the scrolling study but caches the rendered viewport into an offscreen canvas. When the rounded camera position changes, the cache is rebuilt; otherwise the previous pixels are reused. The counters below the console show rebuilds and reuses. This is a viewport cache, not the chunk cache used by the RPG.

{% include console-demo.html title="Caching layers offscreen" src="/examples/performance/offcanvas.inline.js" %}

[Edit this map]({{ '/topics/collision-lab/' | relative_url }}?game=example-performance-offcanvas)

```js
const key = view.x + ',' + view.y;
if (cachedView !== key) {
    paintScene(surfaceContext, map, tileset, images, view, null);
    cachedView = key;
}
context.drawImage(surface, 0, 0);
```

## Implementation and further reading

[Study map definitions]({{ '/examples/study-maps.js' | relative_url }}) · [Shared study runtime]({{ '/examples/tilemap-study.js' | relative_url }}) · [Terrain renderer]({{ '/games/engine/world.js' | relative_url }}) · [Console Wrapper]({{ '/topics/console-wrapper/' | relative_url }})

These studies were inspired by [Mozilla Developer Relations’ Canvas tilemap tutorials](https://github.com/mozdevs/gamedev-js-tiles/tree/6e25f5a891641cbe4d60bfbbaa11df01ff594add) and [MDN’s tilemap guide](https://developer.mozilla.org/en-US/docs/Games/Techniques/Tilemaps). The runnable code above now uses Willowbrook data and the shared engine instead of the historical numeric atlas examples. The original Mozilla source and [MPL-2.0 license]({{ '/examples/LICENSE.txt' | relative_url }}) remain in the repository; the original Kenney artwork is CC0 and is no longer loaded by these rewritten demos. Willowbrook artwork is reused from its existing asset registry.

[Camera & rendering]({{ '/topics/camera-rendering/' | relative_url }}) explains culling and caching in more depth. [Willowbrook]({{ '/topics/willowbrook/' | relative_url }}) combines these concepts into a complete playable RPG.
