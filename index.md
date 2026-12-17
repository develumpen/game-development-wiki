---
title: Home
description: "Game design, RPG systems and the code behind them."
permalink: /
home: true
---
{% for section in site.sections %}
<h2>{{ section | escape }}</h2>
<div class="topic-grid">
{% assign topics = site.pages | where: "section", section | sort: "nav_order" %}
{% for topic in topics %}
<a class="topic-card" href="{{ topic.url | relative_url }}"><h2>{{ topic.title | escape }}</h2><p>{{ topic.description | escape }}</p><span class="topic-arrow" aria-hidden="true">→</span></a>
{% endfor %}
</div>
{% endfor %}
