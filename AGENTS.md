# Game Development Wiki — editorial and contributor guidelines

These are standing instructions for every contributor, including AI assistants. Read and apply them before creating, editing, expanding, or reviewing any wiki page.

## Purpose and audience

- Treat the wiki as an interconnected, standalone educational resource about game development, not a collection of personal conversation notes or bookmarks.
- Write for a reader who has never seen the author's previous conversations and may arrive directly at any page.
- Make each article coherent on its own. Do not assume familiarity with a project, prototype, example, or terminology that has not been introduced.
- Never refer to "our discussion", "our prototype", "previous conversations", or similar private context as an explanation or source. If a previous discussion yields a useful example, restate it as a self-contained example and identify it as illustrative.
- Explain general principles before narrowing to a specific genre, game, tool, or implementation. Use clear transitions explaining why each example belongs.

## Article structure

Use the following progression, adapting the headings and omitting genuinely unnecessary sections rather than forcing a rigid template:

1. **Introduction:** Define the topic in plain language, distinguish related concepts, and explain its relevance to game development.
2. **Fundamentals:** Introduce the vocabulary, assumptions, and prerequisite ideas needed to understand the topic.
3. **Explanation:** Develop concepts in a logical order, from simple to complex; explain how and why they work, not just what to do.
4. **Illustrated examples:** Introduce a concrete problem, explain the example's setup, and show how it demonstrates the concept. Prefer useful diagrams and small interactive demonstrations where appropriate.
5. **Implementation:** Translate the concepts into algorithms, patterns, or code when useful. Explain the decisions and tradeoffs rather than merely presenting code.
6. **References and further reading:** Link to reliable primary sources, articles, books, and tutorials. Explain what each resource contributes. Cross-link related wiki pages where useful.

## Examples and interactive demos

- Games are embedded-only: never create standalone HTML entry pages, independent playable routes, or iframe hosts under `games/`. Keep game modules and assets there; mount only through the shared console-demo include in wiki articles.

- An example reinforces a concept already introduced; it must not become an unexplained jump to a new subject. For instance, explain strategic interaction and information before introducing a hidden-hand card-game example.
- Clearly distinguish a general principle from a game-specific observation, a design suggestion, and a hypothetical example.
- Prefer small, focused, framework-independent examples. Use JavaScript and Canvas for runnable examples when practical.
- Embed playable examples directly in the relevant wiki article using the shared Jekyll console-demo include. Render consoles directly in the article DOM, never in an iframe. Game entry modules export mount(container) and keep state instance-local. Do not require the reader to navigate to a separate page to play.
- Reuse the existing Console Wrapper in examples/console-wrapper/ for games that need controls. Mount the game object with ConsoleWrapper.mount(game); the wrapper creates the canvas and connects touch and keyboard input. Do not duplicate control implementations or require a physical keyboard.
- Preserve source attribution, licenses, and original code when adapting external examples; describe any local modifications honestly.

## Editorial checklist before publishing

- Can a new reader explain what the topic is and why it matters after reading the introduction?
- Are all important terms defined before they are used? Are prerequisites explained or linked?
- Does every section follow naturally from the preceding one?
- Is each example motivated and understandable without private context?
- Do diagrams, runnable examples, and code support the explanation rather than replace it?
- Are sources attributed, links useful, and factual claims distinguishable from suggestions?
- Are interactive examples visible in the article and usable on a phone as well as a desktop?
- When revising existing articles, retain useful verified material, remove unexplained personal references, and reorganize for comprehension instead of merely appending more notes.

These guidelines apply to the whole repository and all future wiki edits, not just the game-theory page.

## Pixel-art rendering requirements

- Pixel-art games must use an explicit native logical resolution, integer-coordinate drawing, nearest-neighbor sampling, and integer device-pixel presentation scaling wherever the viewport permits. Never use filtered resizing or CSS transforms on the game canvas.
- Use bitmap glyphs for in-game text; do not rely on antialiased browser fonts at native pixel resolution.
- Inspect actual rendered screenshots at desktop and mobile sizes and compare against supplied visual references before claiming visual fidelity or pixel-perfect output. Disclose any untested rendering paths.
- For Willowbrook, use a muted Game Boy Advance-inspired palette and detailed original art, not monochrome placeholder graphics. Reference: https://www.reddit.com/r/PixelArt/comments/18kiacb/call_of_cthulhu_game_boy_mockup/ (inspiration only).

- For free-roaming JRPGs, use continuous time-based movement with normalized diagonals and collision; keep fractional simulation positions and snap only the rendered coordinates to logical pixels. Do not implement tile-by-tile stepping unless explicitly requested.

- For games with persistent progress, keep versioned save snapshots separate from rendering and storage, namespace saves by stable game ID, validate before restoring, handle storage failures without crashing, and provide confirmation before destructive save replacement or loading over unsaved progress.

## Educational source-code readability (mandatory)

- Optimize source code for human learning before brevity. Never commit minified or compressed hand-written source.
- Use four-space indentation, consistent spacing, blank lines between logical steps, and one statement per line.
- Choose descriptive names for variables, functions, parameters and constants. Conventional coordinates such as x and y are acceptable when their meaning is obvious.
- Prefer explicit branches and named intermediate results over nested ternaries and dense expressions. Use braces for control-flow bodies.
- Explain why algorithms work, their invariants and tradeoffs; avoid comments that merely repeat syntax.
- Keep reusable logic independent of game-specific content. Prefer small focused functions and named constants for meaningful configuration.
- Preserve public interfaces and behavior during readability-only refactors. Run regression tests and disclose unverified paths.
- Apply these rules to all engine modules, games, editors, tests and wiki code examples, including future contributions.
