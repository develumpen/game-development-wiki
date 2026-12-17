---
title: "Console Wrapper"
description: "Reusable handheld-style canvas shell and touch/keyboard input for wiki demos."
section: "Experiments"
nav_order: 16
permalink: /topics/console-wrapper/
---
The Console Wrapper keeps input and presentation outside the game. It adds a responsive screen bezel, four-way D-pad, A/B and Select/Start buttons. It lives entirely inside this wiki and requires no framework, assets or build step.

[Try the scrolling demo]({{ '/examples/square/scroll.html' | relative_url }}) · [JavaScript]({{ '/examples/console-wrapper/console-wrapper.js' | relative_url }}) · [CSS]({{ '/examples/console-wrapper/console-wrapper.css' | relative_url }})

<details class="lab"><summary>Try the controller</summary>
<iframe loading="lazy" sandbox="allow-scripts" title="Console Wrapper scrolling example" src="{{ '/examples/square/scroll.html' | relative_url }}"></iframe>
</details>

## Use it in a new demo

Include the shared CSS and JavaScript once. Mount the controller after the canvas exists. These paths assume the demo is in a subfolder of `examples/`.

```html
<link rel="stylesheet" href="../console-wrapper/console-wrapper.css">
<canvas id="demo" width="160" height="144"></canvas>
<script src="../console-wrapper/console-wrapper.js"></script>
<script>
  const pad = ConsoleWrapper.mount(document.getElementById('demo'));
</script>
```

Read logical actions in the game loop, regardless of the input device.

```js
function update(dt) {
  if (pad.isDown('left'))  player.x -= speed * dt;
  if (pad.isDown('right')) player.x += speed * dt;
  if (pad.isDown('up'))    player.y -= speed * dt;
  if (pad.isDown('down'))  player.y += speed * dt;
}
```

The API reports held state, not a one-time press. For actions like opening a menu, compare the current state against the previous update and act only on the rising edge.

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
const pad = ConsoleWrapper.mount(canvas, {
  keys: { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }
});
```

Use `pad.reset()` to clear held input and `pad.destroy()` to remove the shell and listeners. Mount once per canvas; the default physical keyboard listener is window-wide, so use one active controller per document. Wiki demos each have their own iframe.

## How it works

Pointer events track each finger separately. Buttons capture their pointers while pressed, so releasing or cancelling clears the state even if the finger leaves the button. Multiple sources can hold one action; releasing one source does not clear the others. Input is cleared when the window loses focus or the document becomes hidden.

The shell changes the displayed CSS size only. Canvas drawing resolution, game rules and rendering remain the responsibility of the demo. Scrolling and zooming remain available outside the buttons.

## Existing demos

The [compatibility adapter]({{ '/examples/console-wrapper/mozilla-adapter.js' | relative_url }}) maps the original Mozilla `Keyboard.isDown(keyCode)` API to the wrapper. Load it after Mozilla's `common.js` and the wrapper. Original game JavaScript and assets remain unchanged. The two static demos and three movement demos use the same shell; A/B/Select/Start do not trigger existing demo actions.

For future wiki examples, always include this wrapper rather than copying its markup or styles. The standard embedded preview reserves space for a square canvas and controls; adjust the iframe height for other canvas aspect ratios. Prefer the direct action API for new games.
