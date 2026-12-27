# Zen Triangle (unified)

One codebase for desktop, phone and tablet, replacing `zen-triangle-web` and `zen-triangle-touch`.
A Chrome extension build from this same code comes later.

Run locally: `python3 -m http.server 8800` in this folder, then open http://localhost:8800.

## Files

- `js/geometry.js`: board holes, piece shapes, rotate/flip, snapping.
- `js/levels.js`: all stages and solutions as data, generated from the original `stages.js` / `solutions.js`.
- `js/game.js`: drawing and input (mouse, touch and pen through one pointer path).
- `js/main.js`: screens and flow: menu, options, help, tutorial, stage list, play, hints, solutions, back.
- `js/storage.js`: saved progress under the original keys, so players keep their progress.
- `tools/verify.mjs`: checks every piece, stage and solution against the original code.
  Run `node tools/verify.mjs`. It expects `../zen-triangle-web` next to this folder.

## Chrome extension

Built from the same code: `./tools/build-extension.sh`. The version is set in `extension/manifest.json`.
- `build/chrome-extension/`: load it with "Load unpacked" in chrome://extensions to test.
- `build/zentriangle-<version>.zip`: upload this to the Chrome Web Store.

Inside the extension, progress is saved in Chrome's extension storage under the same keys as 1.4/1.5, so players keep their progress. No analytics are sent from the extension.

## Controls

| | Mouse | Touch |
|---|---|---|
| Move | drag | drag |
| Rotate 90° | quick click | quick tap |
| Flip | right click | hold 1 s without moving |

## Where it deliberately differs from the originals

- The tutorial follows the web version's five steps. It uses mouse or touch wording depending on how you play, and each message hides once you've done the step.
- Flips and rotations are animated in 3D: a flip lifts the piece and turns it over (300 ms), a rotation lifts it slightly and turns it smoothly (200 ms). The originals flipped instantly and rotated in six 15° steps. The animation is only drawn: the piece's real position changes at once, and the win check waits for it to land.
- Clicking or tapping the red (plus) or yellow (square) piece spins it 90° in place and it ends where it started. Originally red didn't move at all; yellow turned around its corner ball and jumped on the web, and didn't move in the extension.
- Resizing the window keeps your game; the original reloaded the page.
- Loose pieces that would start off screen on narrow windows are moved just into view.
- The background fills tall windows.
- Hints: one more per day, up to 3. The web version meant to do this, but a date bug stopped it. The touch version refilled to 2 every 8 hours.
- After the tutorial, the hint button shows on stage 3.
- The board can't be moved while a hint is shown.
- Ball size uses the web version's formula everywhere. The touch version used width / 20.
- The touch version's bouncing balls on the opening menu are not included.
- Analytics: only the live site sends events; adds player IDs, hints, tutorial steps, abandons and active time per stage. See docs/ANALYTICS.md.
