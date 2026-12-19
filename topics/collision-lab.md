---
title: Collision Lab
description: Collision editing has moved into the unified Tile Map Editor.
permalink: /topics/collision-lab/
---
The Collision Lab is now part of the [Tile Map Editor]({{ '/topics/tile-editor/' | relative_url }}). It shares version 2 map snapshots with Willowbrook and the tilemap studies.

<a id="open-map-editor" href="{{ '/topics/tile-editor/' | relative_url }}">Open the unified editor</a>
<script>
const destination = new URL(document.getElementById('open-map-editor').href);
destination.search = location.search;
destination.searchParams.set('layer','collision');
document.getElementById('open-map-editor').href = destination.href;
location.replace(destination.href);
</script>
