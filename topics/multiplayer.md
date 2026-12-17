---
title: "Card games & multiplayer"
description: "Hidden information, turn phases, drag and drop, and synchronization."
section: "Programming"
nav_order: 9
permalink: /topics/multiplayer/
---
## Who owns the move?

Our two-player prototype used two 30-card decks, a five-card opening hand and a shared play area. Track the deck, hand and table as separate zones. The client can preview a drag. The game authority checks the turn, ownership and destination before committing the move.

A card’s back is a visual state. Keep hidden identities out of the opposing client’s updates. A flip animation can narrow a sprite horizontally, swap faces at the midpoint and expand again. Decide what happens if the server rejects the move while the animation is running.

## Sources

- [PixiJS events](https://pixijs.com/8.x/guides/components/events) and [GSAP tweens](https://gsap.com/docs/v3/GSAP/gsap.to/) cover the interaction and animation primitives.
- [Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees) explains message ordering and recovery considerations.
- [Game theory]({{ '/topics/game-theory/' | relative_url }}) covers information and strategic decisions. The deck sizes and interaction sketch come from our earlier card-game discussion.
