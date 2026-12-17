---
title: "Input & user interfaces"
description: "Mouse, touch, canvas buttons and drag interactions."
section: "Programming"
nav_order: 6
permalink: /topics/input/
---
## From a pointer to a game action

Map the pointer position from the canvas’s CSS rectangle into its drawing coordinates. Subtract the rectangle’s origin and scale each axis by the ratio between drawing size and displayed size. Test screen-space menus first. For world interactions, invert the camera transform.

A button can capture its pointer on press, show a pressed frame, then activate on release inside its bounds. Clear the state on cancellation. A touch user needs a recognizable resting state because hover may never occur. These are design decisions from our portrait RPG controls discussion.

## Runnable controls

The wiki's [Console Wrapper]({{ '/topics/console-wrapper/' | relative_url }}) is a reusable example of mapping pointer and keyboard input to held game actions.

## Sources

- [MDN, Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) covers event types, touch behavior and pointer capture.
- [Red Blob Games, Draggable objects](https://www.redblobgames.com/making-of/draggable/) explains coordinate systems and dragging.
- [PixiJS events](https://pixijs.com/8.x/guides/components/events) covers interactive objects and hit testing.
