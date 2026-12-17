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
