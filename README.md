# Cosy Coast (working title)

A cosy pixel-art adventure about a kid leaving home to build his own life, solve a mystery, and make hard choices.
Built for phones first, as a web game (Phaser 3). Later it can be wrapped as an Android app.

## Play
Open the GitHub Pages link for this repo on your phone (see Settings > Pages).

Controls: touch and drag anywhere on the left to walk. **A** = talk / read / pet. **Feed** = feed your companion.
On a computer: arrow keys or WASD, **E** or Space for A, **F** to feed.

## Current state: look-and-feel slice
- Hometown scene, walking kid, dog or cat companion that follows you
- Three NPCs and a signpost with dialogue
- Day/evening/night colour tint (tap the clock to skip an hour)
- All art is generated in code (`src/art.js`), so there are no image files yet

## Layout
- `index.html` loads Phaser (vendored in `vendor/`) and `src/main.js`
- `src/art.js` pixel-art textures, `src/world.js` map, `src/scenes/` Title, World and UI scenes

## Run locally
`python3 -m http.server` in this folder, then open http://localhost:8000
