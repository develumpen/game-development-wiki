---
title: Home
description: A reference library for creating original 2D, GBA-inspired role-playing games.
permalink: /
home: true
---
<div class="topic-grid">
{% assign topics = site.pages | where_exp: "item", "item.nav_order" | sort: "nav_order" %}
{% for topic in topics %}
<a class="topic-card" href="{{ topic.url | relative_url }}">
  <h2>{{ topic.title | escape }}</h2>
  <p>{{ topic.description | escape }}</p>
  <span class="topic-arrow" aria-hidden="true">→</span>
</a>
{% endfor %}
</div>

## Where to start

1. [SLYNYRD's top-down pixel art tutorials]({{ '/topics/pixel-art/' | relative_url }}) — establish a consistent visual style.
2. [Deconstructing Zelda: Movement Mechanics]({{ '/topics/movement/' | relative_url }}) — study movement and collision assistance.
3. [MDN Scrolling Tilemaps]({{ '/topics/camera-rendering/' | relative_url }}) — design a camera and tile renderer.
4. [Larold’s Retro Gameyard]({{ '/topics/camera-rendering/' | relative_url }}) and the [movement tutorials]({{ '/topics/movement/' | relative_url }}) — explore approaches to retro engine constraints.
5. [Golden Sun HTML5]({{ '/topics/golden-sun/' | relative_url }}) — see how RPG systems are assembled.

All references are curated from the original saved tutorial list. Links are preserved as collected; their availability can change over time.
