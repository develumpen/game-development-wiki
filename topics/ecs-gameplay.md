---
title: "ECS in a playable RPG"
description: "Trace a step into a wall, a gate on the world map and a player save through the wiki engine."
section: "Entity component systems"
nav_order: 2
permalink: /topics/ecs-gameplay/
---
A game needs to answer several questions about the same world. Can the hero move? Where does a gate lead? What should survive a reload? Each question needs a different selection of data.

In an [entity component system]({{ '/topics/ecs/' | relative_url }}), an entity has a stable ID, components hold its data, and systems use that data to do work. The following examples show three ways to access it.

## 1. Move one known player

In this study the game knows which entity the controller belongs to. It can fetch the player's position directly. It also tracks a camera and a session, each with a separate job.

| Entity ID | Components | Purpose |
| --- | --- | --- |
| `player` | `position`, `animation` | Track where the hero stands and which way they face |
| `camera` | `position` | Choose which part of the map is visible |
| `session` | `controls` | Remember pause, grid and collision display settings |

Press **A** (X) to show blocked cells and **Select** (Shift) to show the grid. Use the D-pad or arrow keys to walk diagonally into a straight wall. Try to keep one direction parallel to the wall. **B** (Z) resets the position and **Start** (Enter) pauses movement.

{% include console-demo.html title="ECS movement and collision study" src="/examples/square/logic-grid.inline.js" %}

When there is room along the wall, the hero slides. The [movement system]({{ '/examples/study-systems.js' | relative_url }}) normalizes the direction so diagonal movement has the same speed as horizontal movement. It then asks the [collision helper]({{ '/games/engine/collision-system.js' | relative_url }}) to try each axis separately.

Here is the key idea, simplified to show the order of the checks. The caller supplies the rule for whether a position is clear.

```js
function move(world, id, dx, dy, canMove) {
    const position = world.get(id, 'position');
    if (canMove(position.x + dx, position.y)) {
        position.x += dx;
    }
    if (canMove(position.x, position.y + dy)) {
        position.y += dy;
    }
}
```

The second check uses the position left by the first. If a wall blocks horizontal movement, vertical motion can still succeed. Reversing the checks can change how a character moves around a corner.

**Try a calculation.** At 64 pixels per second, a 0.05-second update requests 3.2 pixels of travel. For a diagonal, each axis gets about 2.26 pixels. If the wall blocks one axis, only the other displacement survives.

The map itself is a grid. Looking up the four corners of the hero's footprint is enough for this study. Making every ground tile an entity would add bookkeeping without helping that lookup.

## 2. Find every gate in a world

In [Willowbrook]({{ '/topics/willowbrook/' | relative_url }}), open the inventory with **B** and choose **World map**. A route connects two maps. A locked route still matters to a player planning where to go.

The map renderer needs gates from across the entire world, including places the player cannot currently reach. It starts with a query and then checks the values on each match.

```js
function* exits(world) {
    for (const id of world.query('position', 'interaction')) {
        const interaction = world.get(id, 'interaction');
        if (interaction.pass && interaction.to) {
            const position = world.get(id, 'position');
            yield { from: position.mapId, to: interaction.to.map };
        }
    }
}
```

A shopkeeper can match the query and still fail the exit check. The query tests which components exist. The condition tests what their data means. The [world map implementation]({{ '/games/engine/maps.js' | relative_url }}) also combines return trips into one line and evaluates the gates' conditions to distinguish open and locked routes.

Try opening **Full project** in the [RPG Game Editor]({{ '/topics/rpg-editor/' | relative_url }}). Find an interaction with a `to` field. Compare the entity's `position.mapId` with `interaction.to.map` to trace the same route in the data.

## 3. Choose what survives a reload

Saving starts with a design decision. Which facts would the player expect to find on returning? The wiki uses different records for three different tasks.

| Task | Data kept | Example |
| --- | --- | --- |
| Save a map version | Terrain, layers and map-local entities | A gate moved two cells east |
| Save a project cartridge | Project settings, maps and authored entities | The hero starts with a potion |
| Save game progress | Player position, health, inventory, progress and movement state | The hero drank the potion |

Suppose the hero drinks the last potion. Loading their progress should restore the empty bag. Starting a new game should still grant the original potion. The stable ID `player` identifies the same role in both records, while the two snapshots capture different moments.

The [save encoder]({{ '/games/engine/ecs-save.js' | relative_url }}) selects fields for a version 3 player snapshot. The [map version code]({{ '/games/engine/map-ecs.js' | relative_url }}) selects local entities for a version 2 map snapshot. These version numbers belong to separate formats. A map version cannot be loaded as player progress.

## Choosing an access pattern

Use a direct lookup when you already know the ID. Use a query when the membership can change. Select and copy the required fields when data needs to outlive a session. The [rover workshop]({{ '/topics/ecs/' | relative_url }}) lets you change query membership while the simulation runs.
