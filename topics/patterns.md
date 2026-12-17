---
title: "Programming patterns"
description: "Game loops, state machines, commands and events."
section: "Programming"
nav_order: 5
permalink: /topics/patterns/
---
## Picking a pattern by the problem

- **Game loop.** Separate input, simulation and display. A pause menu still needs to process input and draw while world updates are suspended.
- **State.** Express the transitions between exploration, dialogue and menus. Decide which layer receives a button press when an overlay is visible.
- **Command.** Map a key, click or tap to an action that can be validated by the same game rules.
- **Observer and event queue.** A quest can respond to an inventory change without the inventory managing the dialogue UI. Use a queue when the timing of delivery matters.

## Sources

Robert Nystrom, *Game Programming Patterns* — [Game Loop](https://gameprogrammingpatterns.com/game-loop.html), [State](https://gameprogrammingpatterns.com/state.html), [Command](https://gameprogrammingpatterns.com/command.html), [Observer](https://gameprogrammingpatterns.com/observer.html) and [Event Queue](https://gameprogrammingpatterns.com/event-queue.html).

The pause and quest applications summarize our engine discussions. For broader C++ coverage see Sanjay Madhav, *Game Programming Algorithms and Techniques*.
