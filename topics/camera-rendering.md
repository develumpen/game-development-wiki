---
title: "Camera & rendering"
description: "World coordinates, viewports, scrolling, visible tiles, and map memory."
nav_order: 4
permalink: /topics/camera-rendering/
---
Distinguish loading texture assets from drawing tiles into the viewport. A renderer can reuse a loaded tileset, calculate which map cells intersect the camera and draw only those tiles. Culling draw calls does not necessarily unload the underlying texture.

## References

- **[MDN — Square tilemaps: Scrolling maps](https://developer.mozilla.org/en-US/docs/Games/Techniques/Tilemaps/Square_tilemaps_implementation:_Scrolling_maps)** — JavaScript Canvas implementation of scrolling, camera positioning and visible-tile drawing.

- **[Scroll Back — The Theory and Practice of Cameras in Side-Scrollers](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers)** — Itay Keren’s treatment of camera locks, dead zones, smoothing and look-ahead. Though focused on side-scrollers, many concepts apply to top-down RPGs.

- **[Drawing Large Maps in GBDK](https://laroldsretrogameyard.com/tutorials/gb/drawing-large-maps-in-gbdk/)** — How retro systems update background tiles as the camera moves, using limited tilemap memory.

