---
title: "Movement & collision"
description: "Grid and free movement, hitboxes, corner correction and pathfinding."
section: "Programming"
nav_order: 7
permalink: /topics/movement/
---
The art grid, collision footprint and movement coordinates need not be the same. For free movement, smaller foot-level collision bounds and assisted alignment can make narrow doors comfortable to navigate.

## References

- **[Deconstructing Zelda — Movement Mechanics](https://troygilbert.com/deconstructing-zelda/movement-mechanics/)** — Movement assistance, corner correction and positioning at narrow openings.

- **[A Link to the Past — Movement](https://www.zsr.gg/alttp/tech/movement)** — Observed movement behavior in the original game.

- **[A Link to the Past — The Grid](https://www.zsr.gg/alttp/tech/the-grid)** — Tile properties and collision grids.

- **[RPG Style Movement in GBDK](https://laroldsretrogameyard.com/tutorials/gb/rpg-style-movement-in-gbdk/)** — Grid-based and free character movement, direction and animation.

- **[Smooth Movement Using Sub-Pixel Resolution](https://laroldsretrogameyard.com/tutorials/gb/smooth-movement-using-sub-pixel-resolution/)** — Fractional position and speed with integer-pixel rendering.

- **[Tilemap Collision Detection in Game Boy Games](https://laroldsretrogameyard.com/tutorials/gb/tilemap-collision-detection-in-game-boy-games/)** — Collision between a character and map tiles.


## Narrow doors

A two-tile-tall sprite can use a small footprint at its feet. Keep its world position at subpixel precision and round the final screen position. For a nearly aligned doorway, test a small sideways correction against solid tiles before moving forward. Compare entry from both sides and check that a diagonal approach cannot skip a wall.

## Navigation

[Red Blob Games’ A* introduction](https://www.redblobgames.com/pathfinding/a-star/introduction.html) explains how a graph describes possible routes. A character still needs local collision checks as it follows a route. The doorway test comes from our movement notes.

[Run the collision example]({{ '/topics/code-examples/#character-collision-and-camera-follow' | relative_url }}).
