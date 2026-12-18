---
title: "Camera & rendering"
description: "Viewports, scrolling, culling, chunk loading and memory."
section: "Programming"
nav_order: 8
permalink: /topics/camera-rendering/
---
Distinguish loading texture assets from drawing tiles into the viewport. A renderer can reuse a loaded tileset, calculate which map cells intersect the camera and draw only those tiles. Culling draw calls does not necessarily unload the underlying texture.

## References

- **[MDN — Square tilemaps: Scrolling maps](https://developer.mozilla.org/en-US/docs/Games/Techniques/Tilemaps/Square_tilemaps_implementation:_Scrolling_maps)** — JavaScript Canvas implementation of scrolling, camera positioning and visible-tile drawing.

- **[Scroll Back — The Theory and Practice of Cameras in Side-Scrollers](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers)** — Itay Keren’s treatment of camera locks, dead zones, smoothing and look-ahead. Though focused on side-scrollers, many concepts apply to top-down RPGs.

- **[Drawing Large Maps in GBDK](https://laroldsretrogameyard.com/tutorials/gb/drawing-large-maps-in-gbdk/)** — How retro systems update background tiles as the camera moves, using limited tilemap memory.


## Three different optimizations

In a 150 × 150 map, a tile layer has 22,500 cells. A tile-aligned 21 × 21 view contains 441. Include partially visible edge cells when scrolling. Our viewport study used 16-pixel tiles, so a 21-tile view spans 336 pixels.

- **Culling** skips offscreen draws. A mask can clip a viewport while the scene still contains every sprite. [PixiJS v8’s CullerPlugin](https://pixijs.com/8.x/guides/components/application/culler-plugin) is opt-in.
- **Caching** stores an already drawn surface for reuse. It trades memory for repeated rendering work. See [Boris Smus on canvas performance](https://web.dev/articles/canvas-performance).
- **Streaming** loads nearby map sections and discards distant ones. See [Dennis Smuda’s chunk-loading guide](https://dennissmuda.com/blog/godot-chunk-loading-tutorial/).

Compare the [scrolling and offscreen demos]({{ '/topics/code-examples/#scrolling-a-viewport' | relative_url }}). For a camera constrained to one map, see the case study below.

- **[General map properties](https://github.com/jjppof/goldensun_html5/wiki/General-properties)** — Camera bounds and map-level configuration.

## Reusable Canvas renderer

A camera rectangle is expressed in world pixels. For tile size 16, a camera at x=15 with width 16 intersects columns 0 and 1. Use floor for the first index and ceil for the exclusive end; clamp both to map bounds. Clipping is still needed for partial tiles.

```js
const view = { x: 15, y: 0, w: 240, h: 130 };
const bounds = tileBounds(view, 16, mapWidth, mapHeight);
for (let y = bounds.y0; y < bounds.y1; y++) {
  for (let x = bounds.x0; x < bounds.x1; x++) {
    // Draw a visible tile at x * 16 - view.x, y * 16 - view.y.
  }
}
```

Large trees and buildings can overlap the view even when their anchor is outside it. Expand the candidate search by the maximum sprite reach, then intersect actual sprite rectangles. Sort visible scenery and actors by their ground-contact depth, and draw foreground overlays last. This is a painter's algorithm, not a change to collision or simulation.

### Cache and prefetch

Static ground is composed into 8 × 8 tile canvases on demand. Visible chunks are drawn first; at most one missing adjacent chunk is prepared per frame. A least-recently-used cache holds up to 64 chunks and clears on map change. At 16 pixels per tile this is at most about 4 MiB of raw RGBA pixels, excluding browser overhead. Mutable terrain must invalidate the cache with clear() after edits. This is local raster prefetch, not network streaming: map JSON and images remain resident. Large worlds may instead fetch chunk data asynchronously, prioritize movement direction and cancel obsolete requests.

```js
const cache = createChunkCache({ chunkSize: 8, maxChunks: 64 });
cache.draw(ctx, map, 16, view, 0, (target, region) => {
  drawTerrain(target, map, tileset, images, region.x, region.y,
    0, { objects: false, foreground: false }, region);
});
```

### Example and measurement

[Willowbrook]({{ '/topics/willowbrook/' | relative_url }}) uses this shared renderer inside its wiki article. Open Rendering diagnostics to inspect visible tile/entity counts, chunk draws, cache hits, builds, prefetches and smoothed FPS. Solid tile outlines help identify collision mismatches. Compare stationary and scrolling views; FPS is not a controlled benchmark. Chunk caching trades memory and occasional construction cost for fewer repeated terrain draws.

[Shared rendering module]({{ '/games/engine/rendering.js' | relative_url }}) · [Terrain renderer]({{ '/games/engine/world.js' | relative_url }})

### Further reading: books and articles

- [Robert Nystrom, Game Programming Patterns — Spatial Partition](https://gameprogrammingpatterns.com/spatial-partition.html): organizing objects by location to avoid scanning every object.
- [Robert Nystrom, Game Programming Patterns — Dirty Flag](https://gameprogrammingpatterns.com/dirty-flag.html): invalidating derived data only when its source changes.
- [Boris Smus, Improving HTML5 Canvas performance](https://web.dev/articles/canvas-performance): pre-rendering and reducing repeated canvas work.
- [Glenn Fiedler, Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/): separating simulation timing from rendering performance.
