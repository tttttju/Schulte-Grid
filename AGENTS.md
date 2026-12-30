# Repository Guidelines

## Project Structure

Schulte Grid is a dependency-free HTML, CSS, and JavaScript game for iPad with offline PWA support.

- `index.html` defines the screens, `style.css` handles themes and layout, and `script.js` wires up the DOM, gameplay, and local storage.
- `core.js` holds DOM-free logic for puzzles, timers, scores, and word matching. `fx.js` handles Canvas effects and Web Audio.
- `words.js` contains the built-in word banks, and `word-icons.js` supplies inline SVGs. App icons live at the root alongside `manifest.json` and `sw.js`.
- Unit tests live in `tests/core.test.js`. Index planning and design notes in `doc/README.md` and track progress in `doc/NEXT_STEPS.md`.

## Plans and Documents

When asked to produce a plan, design, or proposal (方案/设计/计划), always write the full plan into a Markdown document under `doc/` (following the style of the existing `doc/*_PLAN.md` files: background, constraints, design, PR split, acceptance criteria), register it in `doc/README.md` and — for implementation items — `doc/NEXT_STEPS.md`, and give only a summary in the conversation. Answer solely in the conversation only when explicitly requested.

## Development Commands

Run these commands from the repository root. The app needs no dependency install or build step.

- `python3 -m http.server 8000` serves the app at `http://localhost:8000` for local play and service worker testing.
- `node --test tests/core.test.js` runs the unit suite with Node.js 18 or later.
- `node --check script.js` checks JavaScript syntax. Substitute the file you edited.

## Style and Compatibility

Use two-space indentation, double quotes and semicolons in JavaScript, camelCase for functions and variables, and UPPER_SNAKE_CASE for shared constants. Use kebab-case for CSS classes. Match surrounding code for formatting. Keep browser script load order in `index.html` and preserve the CommonJS export of `core.js` for tests. Preserve existing `localStorage` settings and scores when changing their format. Bump `CACHE` in `sw.js` when changing cached assets and add new offline assets to `ASSETS`.

## Testing

Use `node:test` and `node:assert/strict` in `*.test.js` files. Name tests for the behavior they verify and cover relevant edge cases and legacy data formats. For UI changes, play a round on iPad Safari in portrait and landscape. For cache changes, load once online and verify the app reloads offline.

## Commits and Pull Requests

Use concise, imperative commit subjects such as “Add English image-to-word matching mode.” In pull requests, summarize the change, link related issues when available, and list the checks you ran. Include screenshots for visible changes.
