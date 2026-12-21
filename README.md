# Candle Crypt: Run

© 2026 Zengrove Games. All rights reserved. This is not open-source software: see [LICENSE](LICENSE).

A side-scrolling run-and-gun for the browser, set in the world of Candle Crypt.
Plain HTML, CSS and JavaScript: no libraries, no build step, no external requests.

## Files

```
index.html          page markup, loads the files below in order
css/style.css       menus and touch controls
fonts/              Alegreya SC 700 (SIL Open Font License, see OFL-Alegreya-SC.txt)
js/storage.js Save  progress and settings, one localStorage record: "candlecryptrun.save.v1"
js/audio.js   Sound synthesized effects and music
js/input.js   Input keyboard and touch
js/levels.js        the stages, designed by hand
js/art.js     Art   everything that is drawn
js/foes.js          the enemies: behaviour and numbers (FOE)
js/game.js          physics, weapons, torches, sparks, camera, screens; all feel numbers are in FEEL at the top
tests/run_all.js    automated tests (not part of the game)
```

## Controls

| | Keyboard | Touch |
|---|---|---|
| Run | ← → or A D | direction pad |
| Aim (8 directions) | ↑ ↓ or W S | direction pad |
| Jump | Space | Jump |
| Throw sparks | J (hold) | Fire (hold) |
| Throw a flare | K | Flare |
| Duck / drop through planks | ↓ / ↓ + Space | pad down / pad down + Jump |
| Pause | P | pause button |

## Running and testing

```
python3 -m http.server 8000      # then open http://localhost:8000
node tests/run_all.js            # needs Playwright with Chromium
```
