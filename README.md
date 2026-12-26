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
js/audio.js   Sound synthesized effects, and a tune for every place, the chase and the four bosses
js/input.js   Input keyboard, touch and gamepad
js/levels.js        the stages, designed by hand
js/art.js     Art   characters, props, the Warden, the HUD
js/places.js        the places of both worlds: palette, backdrop, the way down between stages
js/foes.js          the eight enemies: behaviour and numbers (FOE)
js/boss.js          The Warden: attacks and numbers (WARDEN)
js/snuffer.js       The Great Snuffer: attacks and numbers (SNUFFER)
js/allies.js        freed candles that fight beside him (PAL), chandeliers (FALL)
js/moments.js       the floor that gives way (CAVE), the chase (CHASE), coffins in the way
js/water.js         black water and the coffins that sink in it (RAFT)
js/shrooms.js       the great mushrooms that throw him up (SHROOM)
js/silk.js          webs that burn, silk that holds his feet, the shadow of the one who spun it (SILK)
js/lift.js          the platform that goes down the shaft with him, and the foes that come on the way (LIFT)
js/greatblob.js     The Great Blob: attacks and numbers (GREAT)
js/bridge.js        the bridge of silk: the fire, her legs, the ropes (SPAN)
js/mother.js        The Brood Mother: attacks and numbers (MOTHER), and the end of the nest (DAWN)
js/motherart.js     their pictures
js/progress.js      the bookmark (go on from the last torch) and the one to three flames of each stage
js/hard.js          hard mode: every number that differs (HARD), and its own flames and bookmark
js/title.js         the picture behind the title, and the candle of the result
js/game.js          physics, weapons, torches, sparks, camera, screens; all feel numbers are in FEEL at the top
tests/run_all.js    automated tests (not part of the game)
tests/bots.js       the players: whole stages, careful and blind for the four bosses, the chase
tools/make_itch_zip.py       the package for itch.io, without test buttons: dist/candle-crypt-run-itch-bNN.zip
tools/make_itch_pictures.js  cover and screenshots, taken out of the game: itch/
itch/PAGE.md        text and settings for the itch.io page
```

## Stages

1. The Broken Stairs: chapel, the floor gives way, hanging galleries, The Great Snuffer
2. The Warden's Stair: catacomb, the flooded part of it, the chase, The Warden
3. The Rootway (The Caverns): mushrooms, the first Wax Blob, the first Gloom, an ambush, the great climb, the shaft, The Great Blob
4. The Silk Nest (The Caverns): webs that burn, eggs, the tunnel, her shadow, the hollow, the larder, the bridge of silk, an ambush, The Brood Mother

Enemies: Bat, Skull, Spider, Charger, Snuffer (a cap in front of him) Shade (only hurt in the light),
Wax Blob (hops, and falls apart into two) and Gloom (swallows the light, a flare dissolves it),
Egg (opens when he stays near: break or burn it first) and the two Mites that crawl out of it.
Relics, about 12 seconds of fire each: Triple Spark, Piercing Flame, Crystal Prism, Ember Breath. Up to two freed candles stay and fight.

Flares, the relic weapon and friends come along to the next stage. The title screen lists every stage, with shortcuts
to the great moments (`jumps` in js/levels.js), while `ALL_STAGES` in js/game.js is true. On GitHub Pages (https://stra4.github.io/run/, served from `main`)
it is false, so players only see the stages they have reached. `tools/make_itch_zip.py` sets it to false inside the package.

Hard mode is a button on the title once the game has been finished (always there in test builds): bosses rest less, strike faster and rage at two thirds
of their health, and a torch gives 1 wax. No boss has more health, and every warning is still 0.9 s or longer. It keeps its own flames (blue), times and bookmark.

## Controls

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Run | ← → or A D | stick or D-pad | direction pad |
| Aim (8 directions) | ↑ ↓ or W S | stick or D-pad | direction pad |
| Jump | Space | A | Jump |
| Throw sparks | J (hold) | X, RB or RT (hold) | Fire (hold) |
| Throw a flare | K | B, LB or LT | Flare |
| Duck / drop through planks | ↓ / ↓ + Space | stick down / stick down + A | pad down / pad down + Jump |
| Pause | P | Start | pause button |

## Running and testing

```
python3 -m http.server 8000      # then open http://localhost:8000
node tests/run_all.js            # needs Playwright with Chromium
ONLY='no picture paints' node tests/run_all.js    # only the tests whose code matches
```
