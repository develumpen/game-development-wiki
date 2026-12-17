# Game Development Wiki

A portable Markdown reference library for original 2D RPG development, with a lightweight Jekyll wiki layout.

## Read

- [Topic files](topics/)
- [Website](https://develumpen.github.io/game-development-wiki/) (available after Pages is enabled and successfully built)

## Maintain

Pages live under `topics/`. Each page has a title, description, section (from `_config.yml`), navigation order, and permalink in YAML front matter. Append references with their title, URL, and a short explanation. Check for duplicates before adding links. New pages appear in the navigation and search automatically.

## Publish on GitHub Pages

In Settings → Pages, select **Deploy from a branch**, then **main** and **/ (root)**. Save. GitHub builds Jekyll on pushes to the configured source. A personal private repository requires an eligible paid plan to publish; a Pages website may be publicly accessible even when source is private. Do not add secrets or private notes to these pages.

## Run locally

With Ruby and Bundler installed:

```sh
bundle install
bundle exec jekyll serve
```

Open the URL shown by Jekyll (typically http://localhost:4000/game-development-wiki/).

The theme uses only local CSS, vanilla JavaScript, and Jekyll's built-in Liquid templates. No third-party services or analytics are required.

## Topic index

- [Game theory & strategy](topics/game-theory.md)
- [Mechanics & game feel](topics/mechanics.md)
- [RPG & JRPG systems](topics/rpg.md)
- [Dialogue, quests & save data](topics/narrative.md)
- [Programming patterns](topics/patterns.md)
- [Input & user interfaces](topics/input.md)
- [Movement & collision](topics/movement.md)
- [Camera & rendering](topics/camera-rendering.md)
- [Card games & multiplayer](topics/multiplayer.md)
- [Engine architecture & tools](topics/engine.md)
- [Tilemaps & world interaction](topics/maps-events.md)
- [Pixel art & animation](topics/pixel-art.md)
- [Graphics & hardware](topics/gba-graphics.md)
- [Level design & map analysis](topics/reference-maps.md)
- [Code examples](topics/code-examples.md)
- [Console Wrapper](topics/console-wrapper.md)

## Example credits

The original tilemap demo JavaScript in examples/ is from [Mozilla Developer Relations](https://github.com/mozdevs/gamedev-js-tiles/tree/6e25f5a891641cbe4d60bfbbaa11df01ff594add), under [MPL 2.0](examples/LICENSE.txt). Art by Kenney (CC0). The preview HTML and shared Console Wrapper are local to this wiki. For every new canvas demo, use [the shared controller](topics/console-wrapper.md) rather than implementing separate touch buttons. Pass the game object to `ConsoleWrapper.mount(game)` and embed the playable example directly in the article with the shared console-demo include.
