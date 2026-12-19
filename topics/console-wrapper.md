---
title: "Console Wrapper"
description: "Reusable handheld-style shell that mounts a game and connects touch and keyboard input."
section: "Experiments"
nav_order: 16
permalink: /topics/console-wrapper/
---
The Console Wrapper owns the canvas, handheld shell, D-pad, A/B and Select/Start controls. Give it a game object and it creates the screen, starts the game and connects every button. The game owns rendering, rules and its update loop. No dependencies or build step.

[JavaScript]({{ '/examples/console-wrapper/console-wrapper.js' | relative_url }}) · [CSS]({{ '/examples/console-wrapper/console-wrapper.css' | relative_url }})

{% include console-demo.html title="Console Wrapper input demo" src="/examples/console-wrapper/demo.js" %}

[Edit the input playground map]({{ '/topics/collision-lab/' | relative_url }}?game=example-input-playground)

## Game interface

A game exposes its drawing dimensions and a `start({ canvas, input })` method. The wrapper supplies both objects when it starts the game. No canvas markup or manual touch wiring is needed.

```js
const game = {
  width: 160,
  height: 144,

  start({ canvas, input }) {
    this.ctx = canvas.getContext('2d');
    this.input = input;
    // Load assets and start your game loop here.
  },

  update(dt) {
    if (this.input.isDown('left'))  this.x -= this.speed * dt;
    if (this.input.isDown('right')) this.x += this.speed * dt;
  },

  onButtonDown(button) {
    // Optional: one event per logical press.
    if (button === 'start') this.paused = !this.paused;
  },

  onButtonUp(button) {
    // Optional: one event per logical release.
  },

  stop() {
    // Optional: cancel your animation frame and release resources.
  }
};

const consoleInstance = ConsoleWrapper.mount(game);
```

`start` is required. The remaining methods are optional. `input.isDown(action)` is for continuous actions; `onButtonDown` and `onButtonUp` are for one-time actions. Physical keys and touch buttons share the same state and callbacks. Repeat events or two sources holding the same action do not trigger duplicate logical presses.

## Include and mount

For a new demo in a subfolder of `examples/`:

```html
<link rel="stylesheet" href="../console-wrapper/console-wrapper.css">
<div id="console"></div>
<script src="../console-wrapper/console-wrapper.js"></script>
<script src="game.js"></script>
<script>
  const instance = ConsoleWrapper.mount(game, {
    container: document.getElementById('console')
  });
</script>
```

The container defaults to `document.body`. Options `width` and `height` override the game's dimensions (default 160 × 144); `title` sets the accessible screen label. The returned instance exposes `canvas`, `input`, `reset()` and `destroy()`. Destroy clears held input, calls the game's optional stop method, removes listeners and removes the shell.

## Default controls

| Action | Keyboard |
| --- | --- |
| up / down / left / right | Arrow keys |
| a | X |
| b | Z |
| select | Left or right Shift |
| start | Enter |

Override or extend bindings with the optional `keys` map (using `KeyboardEvent.code`), or pass `keyboard: false` to disable physical keyboard handling.

```js
ConsoleWrapper.mount(game, {
  keys: { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }
});
```

Multiple consoles can coexist in one article. Click or focus a console to direct keyboard input to it; touch controls remain independent.

## Embed the game in a wiki article

Use the shared Jekyll include. The game appears directly in the article, without a separate page link or expandable panel.

{% raw %}
```liquid
{% include console-demo.html title="My game" src="/examples/my-game/game.js" %}
```
{% endraw %}

The module must export a `mount(container)` function that calls `ConsoleWrapper.mount(game, { container })`. The console is rendered directly in the article DOM and its height follows its contents. For future examples always use this shared include and game interface rather than copying the wrapper or implementing separate touch buttons.

## Existing Mozilla examples

The five [tilemap studies]({{ '/topics/code-examples/' | relative_url }}) and this input playground now use a shared Willowbrook study runtime. The historical Mozilla scripts, assets and adapter remain in the repository for reference. A toggles collision outlines, B resets position, Select toggles the grid and Start pauses movement. The input playground also displays the most recent logical button press.

Pointer capture preserves a held button until release or cancellation, and focus loss clears held actions. The console changes only the canvas display size, not its drawing resolution. The game remains responsible for its loop, including cleanup when stopped.

## Debug map versions

Give every game a stable `id` and register its JSON map data in `debugMaps`. Each descriptor declares a display name, format, default data and optional validation function. The wrapper supplies a detached map snapshot in `start({ canvas, input, debug })`. A game decides how to inject that data into its own engine.

```js
const game = {
    id: 'example-my-game',
    debugMaps: {
        town: {
            name: 'Town',
            format: 'my-map-v1',
            data: originalTown,
            validate: validateTown,
            editable: true // Optional JSON editing in Console settings.
        }
    },
    start({ canvas, input, debug }) {
        const town = debug.maps.town;
        // Start the engine with the chosen map.
    }
};
```

`ConsoleWrapper.mapVersions` is a shared local-storage repository. Its methods are `list(gameId, mapId)`, `get(gameId, mapId, version)`, `save(gameId, mapId, version, format, data, { replace })`, `remove(gameId, mapId, version)`, `settings(gameId)` and `configure(gameId, enabled, selections)`. A selection is an object with `mapId` and `version`. Saves replace only the named map version, not game progress.

Console settings selects one version per registered map and restarts the game. Debug is off by default; absent, incompatible or invalid versions fall back to the original with a diagnostic. Games that compile their maps before mounting can call `ConsoleWrapper.resolveMaps(id, descriptors)` and pass its result as the wrapper's `debugSession` option. Willowbrook uses that path and keeps normal gameplay saves separate from debug play. Map versions are local to the current browser and site origin.

The tilemap examples and Willowbrook share a version 2 map snapshot. Edit terrain under `map.tiles` and collision overrides under `map.layers.collision`. Keep the top-level `entities` array intact. Studies require an empty array and the original map dimensions. Willowbrook uses the array for map-local characters, objects and exits. The [RPG Game Editor]({{ '/topics/rpg-editor/' | relative_url }}) explains how those records work. Use the console's JSON editor or the [Collision Lab]({{ '/topics/collision-lab/' | relative_url }}) to edit each example's map. Earlier numeric Mozilla map versions remain in browser storage but are incompatible with the new Willowbrook format and are not offered in the new selector.
