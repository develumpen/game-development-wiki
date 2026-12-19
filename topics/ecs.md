---
title: "How an ECS works"
description: "Build three rovers from components and change which systems act on them while the game runs."
section: "Entity component systems"
nav_order: 1
permalink: /topics/ecs/
---
Imagine three maintenance rovers. One patrols a lane, one sits still with its lamp on, and one does both. A player can fit or remove a motor or lamp at any time. How many kinds of rover does the game need?

An **entity component system (ECS)** lets the game describe each rover by the data it has right now. Giving a parked rover a velocity lets the same movement code drive it alongside the others.

## Three ideas and a query

- An **entity** is an identity. The rover called `mint` keeps that ID even if every part changes.
- A **component** holds one aspect of an entity. A position stores coordinates. A lamp can be an empty object when its presence alone means the light is on.
- A **system** performs a task. The drive system updates positions. The drawing system paints bodies and lights.

A **world** stores the entities and their components. A **query** asks the world for every entity with all the requested components. A rover can match several queries at once.

| Rover | Position and body | Velocity | Lamp | What you will see |
| --- | --- | --- | --- | --- |
| Mint | Yes | Yes | No | Moving, dark |
| Amber | Yes | No | Yes | Parked, lit |
| Lilac | Yes | Yes | Yes | Moving, lit |

## Rover workshop

Try to **park all three rovers with their lamps on**. The bright lane border and small pointer mark your selection. The readout below the controls lists the results of the two queries.

Use **↑ / ↓** to select a lane, **A** (X) to add or remove velocity, and **B** (Z) to toggle the lamp. **Start** (Enter) pauses movement. **Select** (Shift) restores the initial setup.

{% include console-demo.html title="Rover workshop" src="/examples/ecs/rovers.js" %}

With the initial setup, press **A**, then **B** on Mint. Move down twice to Lilac and press **A**. The drive query should match no rovers. All three still have positions and bodies, so they remain visible.

Now pause and give Amber a velocity. Its name appears in the drive query immediately. It stays put until you resume because the simulation receives zero elapsed time while paused. **Matching a query and changing a value are separate steps.**

## Build a rover in code

This small example uses the wiki's [World implementation]({{ '/games/engine/ecs.js' | relative_url }}). The module path below assumes a file in the same folder as the rover demo.

```js
import { World } from '../../games/engine/ecs.js';

const world = new World();
const rover = world.create('mint');
world.set(rover, 'position', { x: 34, y: 22 });
world.set(rover, 'velocity', { x: 30 });
```

The position is measured in logical pixels and the velocity in pixels per second. The next function handles horizontal motion on an open track. The [full demo source]({{ '/examples/ecs/rovers.js' | relative_url }}) also reverses direction at each bumper.

```js
function drive(world, { dt }) {
    for (const id of world.query('position', 'velocity')) {
        const position = world.get(id, 'position');
        const velocity = world.get(id, 'velocity');
        position.x += velocity.x * dt;
    }
}

drive(world, { dt: 0.05 });
console.log(world.get(rover, 'position').x); // 35.5
```

At 30 pixels per second, 0.05 seconds advances the rover by 1.5 pixels. Keep that fraction in the component. Round only when drawing so small movements accumulate correctly.

```js
world.remove(rover, 'velocity');
world.set(rover, 'lamp', {});
drive(world, { dt: 0.05 });
console.log(world.get(rover, 'position').x); // Still 35.5
```

Removing velocity changes the next query result. Calling `world.destroy(rover)` would remove the entity and all of its components. That distinction matters for a parked vehicle the player might drive again.

## When composition helps

A single moving title-screen icon may need only two coordinates and a short update function. An ECS earns its complexity when many objects share behaviors in different combinations. A pickup can glow, a gate can glow, and a moving rover can glow. The lamp drawing pass only needs a position and a lamp.

The tradeoff is that a behavior can span several files. When a rover seems stuck, inspect its components, check the query, then inspect the time step and system order. These checks also work in the [RPG examples]({{ '/topics/ecs-gameplay/' | relative_url }}).

## Further reading

- [Programming patterns]({{ '/topics/patterns/' | relative_url }}) explains how the game loop schedules work and how commands represent player actions.
- [Console Wrapper]({{ '/topics/console-wrapper/' | relative_url }}) shows how the workshop gets keyboard and touch input.
