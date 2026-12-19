---
title: "Engine architecture & tools"
description: "JavaScript, C++, editor design, scripting and platform ports."
section: "Programming"
nav_order: 10
permalink: /topics/engine/
---
## Entity component systems

The [rover workshop]({{ '/topics/ecs/' | relative_url }}) shows how component queries select moving and illuminated objects. [ECS in a playable RPG]({{ '/topics/ecs-gameplay/' | relative_url }}) follows the same ideas through collision, map routes and saves.

## Separate the project from the editor

An architecture explored in our cross-platform discussions stores maps, dialogue, scripts and assets in a portable project folder. A SwiftUI editor on iPad and Mac can host [CodeMirror](https://codemirror.net/docs/guide/) inside [WKWebView](https://developer.apple.com/documentation/webkit/wkwebview) alongside a Canvas preview. Keep file access in the host. Give game scripts a small interface for input, time and drawing.

## Moving parts to native code

First identify a measurable bottleneck. With a stable script interface, a native host can provide [SDL](https://wiki.libsdl.org/SDL3/FrontPage) and [QuickJS](https://bellard.org/quickjs/) while a browser build can use [Emscripten](https://emscripten.org/docs/getting_started/index.html) for C++. Browser APIs such as the DOM need a host-specific implementation.

For handheld targets, check the device OS, controller mapping and deployment format early. A native Linux build and an emulated cartridge have different constraints. [GBDK](https://gbdk.org/) documents a cartridge-oriented toolchain. For a comparison with an integrated map and event editor, see [RPG Maker](https://www.rpgmakerweb.com/).

## Engine case study

Golden Sun HTML5 illustrates how one fan project organizes a JavaScript RPG. Its implementation is independent of the original game's engine.

- **[Golden Sun HTML5 Engine](https://github.com/jjppof/goldensun_html5)** — A fan-built Phaser 2, JavaScript and TypeScript reference implementation. Study systems and architecture rather than copying game assets.

- **[Playable demo](https://gshtml5.org/)** — See the reference implementation in action.

- **[Engine documentation](https://github.com/jjppof/goldensun_html5/wiki)** — Index of the engine’s map and development documentation.

- **[Introduction for developers](https://github.com/jjppof/goldensun_html5/wiki/Introduction-for-developers)** — Internal engine organization.
