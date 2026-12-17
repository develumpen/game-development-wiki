# Game Development Wiki

A portable Markdown reference library for original 2D RPG development, with a lightweight Jekyll wiki layout.

## Read

- [Topic files](topics/)
- [Website](https://develumpen.github.io/game-development-wiki/) (available after Pages is enabled and successfully built)

## Maintain

Pages live under `topics/`. Each page has a title, description, navigation order, and permalink in YAML front matter. Append references with their title, URL, and a short explanation. Check for duplicates before adding links. New pages appear in the navigation and search automatically.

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
