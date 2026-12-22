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
js/art.js     Art   characters, props, the Warden, the HUD
js/places.js        what each stage looks like: palette, backdrop, the way down between stages
js/foes.js          the enemies: behaviour and numbers (FOE)
js/boss.js          The Warden: attacks and numbers (WARDEN)
js/game.js          physics, weapons, torches, sparks, camera, screens; all feel numbers are in FEEL at the top
tests/run_all.js    automated tests (not part of the game)
tests/bots.js       careful and blind players for the fight with the Warden
```

## Stages

1. The Broken Stairs
2. The Hanging Galleries
3. The Warden's Stair
4. The Warden's Hall (boss)

Flares and the relic weapon come along to the next stage. The title screen lists every stage while
`ALL_STAGES` in js/game.js is true; set it to false for a release, then only reached stages are listed.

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
