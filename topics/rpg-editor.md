---
title: RPG Game Editor
description: Design data-driven RPG projects.
section: Experiments
permalink: /topics/rpg-editor/
---
Build RPG maps visually, configure game rules and events, and export a project JSON for the [RPG player]({{ '/topics/willowbrook/' | relative_url }}). Use a unique project ID to isolate saves. The editor supports existing engine mechanics, not arbitrary scripts.

Choose a map, select a tileset and a tile, then paint directly on the canvas. Use **Base terrain** for the underlying engine tiles, **Background**, **Objects** and **Foreground** for decorative artwork, and **Collision** for explicit movement rules. Use **Inspect** or right-click to open cell properties. Select **Pan** to move around larger maps on a touchscreen. The eye checkboxes control visibility without changing map data.

<div id="rpg-editor"></div>
<link rel="stylesheet" href="{{ '/games/editor/editor.css' | relative_url }}?v={{ site.time | date: '%s' }}">
<script type="module" src="{{ '/games/editor/editor.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>
