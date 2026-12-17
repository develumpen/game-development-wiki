---
title: "Tilemaps & world interaction"
description: "Map layers, door triggers, transitions and interactive objects."
section: "Art & worlds"
nav_order: 11
permalink: /topics/maps-events/
---
Keep terrain rendering, collision geometry and event triggers separate. Represent a door as a trigger with a destination map and spawn point, independently of its visible sprite.

## References

- **[Tiled — Working with Layers](https://docs.mapeditor.org/en/latest/manual/layers/)** — Tile layers, object layers, image layers and groups.

- **[Tiled — Working with Objects](https://doc.mapeditor.org/en/stable/manual/objects/)** — Object placement, collision shapes and gameplay metadata.

- **[Golden Sun HTML5 — Tile Events](https://github.com/jjppof/goldensun_html5/wiki/Tile-Events)** — Tile-triggered transitions and interactive map events.


## Case study inputs

- **[Creating a simple map](https://github.com/jjppof/goldensun_html5/wiki/Creating-a-simple-map)** — Tilesets, layers, collisions, jumping and climbing.

- **[Interactable objects](https://github.com/jjppof/goldensun_html5/wiki/Adding-Interactable-Objects-to-the-map)** — Movable objects and dynamic collisions.

- **[Animated tiles](https://github.com/jjppof/goldensun_html5/wiki/Animated-Tiles)** — Water and environmental animation.

For a visual demonstration of layer order, [run the layers example]({{ '/topics/code-examples/#layers-and-sprite-depth' | relative_url }}).
