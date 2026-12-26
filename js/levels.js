/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Levels — designed by hand, never random. All numbers are tiles (48 px); row 0 is the top.
 *
 *   ground  [x0, x1, top]        solid floor from column x0 to x1 (inclusive), down to the bottom. Gaps are pits.
 *   ceil    [x0, x1, bottom]     solid ceiling from row 0 to `bottom` (inclusive)
 *   ledges  [x, row, width]      wooden planks: jump up through them, Down + Jump to drop
 *   urns    [x, row, gift]       breakable, standing on the floor whose top is `row`; gift: 'wax' or nothing
 *   foes    [kind, x, row]       skull, charger, snuffer, shade, blob, gloom, egg: floor whose top is `row` · bat: height it hovers at · spider: ceiling it hangs from
 *                                shades, snuffers, blobs, glooms and mites keep to the ground they know: they never follow him over a pit or water
 *   torches [x, row]             checkpoints
 *   cages   [x, row, gift]       a small candle to free; gift: a relic, 'flares', 'wax', or 'friend': it stays and fights beside Candle (js/allies.js)
 *   relics  [kind, x, row]       a weapon lying in the open: 'triple', 'pierce', 'bounce' or 'blaze'
 *   chandeliers [x, row, top]    the ring hangs at `row` from a chain that begins at row `top`; a spark brings it down on the foes below
 *   below   the place the stairs before this stage lead to, if it is not the first of its zones
 *   exit    column of the gate, or null in the boss hall
 *   hints   [x0, x1, text, touchText]   advice at the bottom of the picture while Candle is between x0 and x1; {Space}, {left}, {padup}... are drawn as keys
 *   coffins [x, row]             two tiles high and solid until two sparks break them; a jump clears them too
 *   mushrooms [x, row]           a great mushroom: falling on its cap throws him up, always to the same height. Ask for 5 tiles at most (js/shrooms.js)
 *   water   { x0, x1, row, rafts }   black water from column x0 to x1, a little under the floor level `row`; rafts: middles of the coffins that
 *                                float on it (js/water.js), about 3 tiles long. Never a foe that can reach him there
 *   ambush  { x0, x1, y, gift, waves }   bars drop at columns x0 and x1 (floor `y`) once Candle is between them, and rise
 *                                when every wave (a list of foes) is beaten. Keep a torch just before x0, no pits inside
 *   webs, sheets [x, row, w, h] · strands [x, row, w]   silk that closes the way, hangs in the open, lies on the floor `row`; one spark
 *                                burns all that hangs together (js/silk.js). Foes on it burn too. A web fills its passage from floor to ceiling
 *   watch   [at, x, row] · shadow { at, row }   the one who spun it looks at him, walks by
 *   zones   the places of a stage in order (js/places.js). The first covers it all; the next begin at column `x`, or at row `y`.
 *           top, rows: the part of the map this place shows, for the camera and the backdrop
 *   decor   [kind, x, row, size]      only to look at
 *   vigils  [x, row]             old candles on the floor: every one of them wakes when Candle passes. Those in the walls (decor: niche) stay dark
 *   jumps   [name, column of a torch]   shortcuts on the title of a test build
 * The great moments (js/moments.js, js/lift.js, js/snuffer.js, js/greatblob.js, js/boss.js):
 *   collapse { x0, x1, y, thick, at, low, land, torch }   the floor (columns x0-x1, rows y and below) gives way when Candle passes column `at`;
 *                                he lands on row `land`, beside the torch at column `torch`; from there the picture starts at row `low`
 *   chase    { x0, gate, y }     past column x0 the dark comes after him, until the gate at column `gate` shuts behind him
 *   snuffer  { x0, x1, y, lamps }   the hall of the Great Snuffer: bars at x0 and x1, four torches
 *   lift     the platform that goes down the shaft with him: see js/lift.js
 *   great    { x0, x1, y }       the hall of the Great Blob: bars at x0 and x1 (js/greatblob.js)
 *   bridge   the silk that burns behind him while her legs come up through it: see js/bridge.js
 *   mother   { x0, x1, y, hole, cocoons: [[x, row, size], ...] }   the hall of the Brood Mother; hole: columns that open at the end (js/mother.js)
 *   boss     { x, gate, wake, y }   the Warden stands at column x; crossing `wake` drops the gate behind you
 *
 * What Candle can do (tests/run_all.js checks every level against it):
 *   jump up 2 tiles comfortably, never ask for 3 · cross 3 empty tiles (2 when landing higher).
 */
window.LEVELS = [
  {
    // chapel (rows 0-13) -> the floor gives way -> the hanging galleries (rows 28-41) -> the Great Snuffer
    id: 'crypt-a', name: 'The Broken Stairs', world: 'The Crypt', w: 379, h: 42, start: [3, 10], exit: 374,
    zones: [{ place: 'chapel', rows: 14 }, { place: 'galleries', y: 14, top: 28, rows: 14 }],
    collapse: { x0: 158, x1: 171, y: 10, thick: 4, at: 163, low: 28, land: 38, torch: 165 },
    snuffer: { x0: 341, x1: 368, y: 38, lamps: [345, 351, 357, 363] },
    ambush: [{ x0: 222, x1: 239, y: 37, gift: 'wax', waves: [[['charger', 236, 37], ['skull', 231, 33]], [['bat', 228, 32], ['bat', 235, 32]]] }],
    jumps: [['The fall', 155], ['The Great Snuffer', 339]],
    hints: [
      [0, 13, '{left}{right} or {A}{D} Run    {Space} Jump', '{padlr} Run    {Jump}'],
      [16, 32, '{J} Throw sparks    {up} Aim up', '{Fire} Throw sparks    {padup} Aim up'],
      [50, 62, '{K} Throw a flare', '{Flare} Throw a flare'],
      [337, 341, 'Light the torches again with sparks', 'Light the torches again with sparks']
    ],
    ground: [
      [0, 13, 10], [14, 17, 9], [18, 23, 10], [26, 34, 10], [35, 38, 9], [39, 42, 8], [43, 50, 7], [53, 58, 7], [59, 62, 9], [63, 95, 10], [98, 102, 10],
      [105, 107, 9], [111, 133, 10], [134, 140, 4], [141, 144, 6], [145, 148, 8], [149, 157, 10], [158, 179, 38], [180, 187, 37], [220, 239, 37],
      [240, 242, 36], [243, 257, 35], [261, 271, 36], [274, 276, 38], [279, 281, 37], [285, 303, 38], [304, 306, 37], [307, 309, 36], [310, 325, 35],
      [328, 337, 36], [338, 378, 38]
    ],
    ceil: [
      [113, 122, 7], [172, 178, 33]
    ],
    ledges: [
      [45, 5, 4], [66, 8, 4], [72, 6, 5], [79, 8, 4], [85, 6, 5], [126, 6, 4], [131, 8, 2], [131, 4, 3], [188, 37, 4], [193, 36, 3], [198, 35, 3],
      [203, 34, 4], [208, 35, 3], [213, 36, 3], [217, 37, 3], [223, 35, 4], [228, 33, 5], [234, 35, 4], [288, 36, 4], [293, 34, 5], [299, 36, 4]
    ],
    urns: [
      [16, 9], [21, 10], [29, 10], [30, 10], [41, 8], [47, 5], [49, 7], [57, 7, 'wax'], [68, 8], [71, 10], [74, 6], [75, 6], [78, 10], [81, 8], [87, 6],
      [92, 10, 'wax'], [100, 10], [106, 9], [116, 10], [120, 10], [128, 6], [137, 4], [147, 8, 'wax'], [176, 38, 'wax'], [177, 38], [184, 37], [209, 35],
      [224, 35], [229, 33], [232, 33, 'wax'], [239, 37], [248, 35], [249, 35], [269, 36], [275, 38], [289, 36], [296, 34, 'wax'], [297, 34], [305, 37],
      [319, 35], [334, 36, 'wax']
    ],
    foes: [
      ['bat', 30, 6], ['bat', 41, 4], ['bat', 48, 3], ['skull', 56, 7], ['bat', 69, 5], ['charger', 78, 10], ['skull', 88, 6], ['charger', 89, 10],
      ['bat', 100, 6], ['bat', 107, 5], ['spider', 116, 8], ['spider', 121, 8], ['bat', 128, 3], ['skull', 140, 4], ['bat', 146, 4], ['charger', 152, 10],
      ['bat', 195, 31], ['bat', 205, 30], ['bat', 214, 32], ['spider', 246, 30], ['charger', 251, 35], ['skull', 255, 35], ['snuffer', 269, 36],
      ['bat', 275, 34], ['skull', 290, 36], ['charger', 292, 38], ['skull', 295, 34], ['charger', 301, 38], ['spider', 313, 30], ['charger', 317, 35],
      ['snuffer', 321, 35], ['skull', 323, 35], ['snuffer', 332, 36], ['skull', 335, 36]
    ],
    torches: [
      [60, 9], [94, 10], [135, 4], [155, 10], [165, 38], [221, 37], [262, 36], [286, 38], [339, 38]
    ],
    cages: [
      [33, 10, 'flares'], [73, 6, 'friend'], [124, 10, 'wax'], [153, 10, 'pierce'], [204, 34, 'friend'], [235, 35, 'blaze'], [280, 37, 'friend'],
      [300, 36, 'triple'], [336, 36, 'flares']
    ],
    relics: [
      ['triple', 46, 5], ['bounce', 311, 35]
    ],
    chandeliers: [
      [56, 3, 0], [254, 31, 28], [323, 31, 28]
    ],
    decor: [
      ['web', 0, 0, 2], ['grave', 8, 10], ['bones', 11, 10], ['roots', 15, 0, 7], ['beam', 27, 10, 3], ['roots', 32, 0, 5], ['rubble', 37, 9],
      ['roots', 44, 0, 5], ['bones', 54, 7], ['grave', 56, 7], ['column', 64, 10, 10], ['roots', 70, 0, 6], ['pew', 77, 10], ['chain', 82, 0, 4],
      ['column', 84, 10, 10], ['bones', 89, 10], ['column', 94, 10, 10], ['rubble', 99, 10], ['roots', 103, 0, 5], ['bones', 106, 9], ['beam', 112, 10, 3],
      ['bones', 118, 10], ['web', 123, 0, 2], ['grave', 125, 10], ['roots', 138, 0, 3], ['rubble', 143, 6], ['column', 151, 10, 8], ['pew', 153, 10],
      ['rubble', 160, 38], ['beam', 168, 38, 3], ['rubble', 173, 38], ['coffin', 176, 38], ['bones', 183, 37], ['chain', 192, 28, 6], ['chain', 196, 28, 4],
      ['chain', 201, 28, 5], ['chain', 207, 28, 3], ['chain', 212, 28, 5], ['chain', 216, 28, 6], ['column', 222, 37, 9], ['coffin', 225, 37],
      ['bones', 229, 37], ['chain', 230, 28, 4], ['coffin', 233, 37], ['column', 238, 37, 9], ['rubble', 244, 35], ['chain', 251, 28, 4], ['bones', 253, 35],
      ['chain', 259, 28, 4], ['coffin', 264, 36], ['chain', 278, 28, 6], ['chain', 283, 28, 4], ['column', 287, 38, 10], ['coffin', 291, 38],
      ['chain', 294, 28, 4], ['bones', 297, 38], ['column', 302, 38, 10], ['coffin', 312, 35], ['chain', 315, 28, 4], ['coffin', 321, 35],
      ['rubble', 331, 36], ['column', 342, 38, 10], ['bones', 348, 38], ['column', 353, 38, 10], ['bones', 360, 38], ['column', 366, 38, 10],
      ['coffin', 371, 38], ['rubble', 376, 38]
    ]
  },
  {
    // the catacomb, half of it under black water -> the chase -> a quiet moment -> the hall of the Warden
    id: 'crypt-b', name: "The Warden's Stair", world: 'The Crypt', w: 441, h: 20, start: [3, 6], exit: null,
    zones: [{ place: 'catacomb' }, { place: 'flooded', x: 44 }, { place: 'catacomb', x: 120 }, { place: 'hall', x: 399, fade: 8 }],
    chase: { x0: 275, gate: 397, y: 14 },
    boss: { x: 437, gate: 419, wake: 422, y: 14 },
    water: [
      { x0: 48, x1: 58, row: 12, rafts: [51.1, 55.9] },
      { x0: 76, x1: 86, row: 12, rafts: [79, 84] },
      { x0: 90, x1: 106, row: 12, rafts: [93.1, 98.2, 103.3] }
    ],
    ambush: [
      { x0: 154, x1: 171, y: 11, gift: 'wax', waves: [[['charger', 168, 11], ['skull', 162, 7], ['snuffer', 164, 11]]] },
      { x0: 235, x1: 251, y: 14, gift: 'wax', waves: [[['charger', 248, 14], ['skull', 243, 10], ['bat', 240, 8]], [['charger', 238, 14], ['skull', 249, 12], ['shade', 245, 14]]] }
    ],
    jumps: [['The flood', 34], ['The chase', 272], ['The Warden', 411]],
    coffins: [[301, 13], [328, 14], [340, 12], [355, 14], [369, 13], [381, 14]],
    hints: [
      [3, 14, 'Shades are only hurt in the light    {K} Throw a flare', 'Shades are only hurt in the light    {Flare}'],
      [37, 57, 'A coffin sinks while you stand on it', 'A coffin sinks while you stand on it'],
      [256, 270, 'Something is putting out the candles', 'Something is putting out the candles'],
      [411, 420, 'Strike the heart when it opens', 'Strike the heart when it opens']
    ],
    ground: [
      [0, 14, 6], [15, 30, 8], [33, 40, 9], [41, 43, 10], [44, 47, 11], [59, 75, 12], [87, 89, 12], [107, 109, 12], [110, 112, 11], [113, 115, 10],
      [116, 118, 9], [119, 121, 8], [122, 135, 7], [136, 150, 9], [151, 186, 11], [187, 200, 5], [201, 204, 7], [205, 208, 9], [209, 212, 11], [213, 216, 13],
      [217, 232, 15], [233, 251, 14], [252, 254, 13], [255, 286, 12], [287, 292, 13], [295, 306, 13], [307, 310, 12], [311, 319, 13], [322, 331, 14],
      [332, 333, 13], [334, 345, 12], [348, 361, 14], [364, 373, 13], [374, 377, 12], [378, 385, 14], [388, 440, 14]
    ],
    ceil: [
      [219, 230, 12]
    ],
    ledges: [
      [155, 9, 4], [160, 7, 5], [167, 9, 4], [173, 7, 4], [179, 7, 4], [184, 9, 2], [184, 5, 3], [236, 12, 4], [241, 10, 5], [247, 12, 4], [423, 12, 3],
      [429, 12, 3]
    ],
    urns: [
      [5, 6], [17, 8], [18, 8], [38, 9, 'wax'], [64, 12], [65, 12], [108, 12, 'wax'], [111, 11], [127, 7], [128, 7], [140, 9], [141, 9, 'wax'], [156, 9],
      [163, 7], [164, 7, 'wax'], [177, 11], [181, 7], [195, 5], [203, 7], [211, 11], [224, 15, 'wax'], [239, 12], [245, 10, 'wax'], [253, 13], [261, 12],
      [409, 14], [417, 14, 'wax']
    ],
    foes: [
      ['shade', 13, 6], ['skull', 22, 8], ['snuffer', 26, 8], ['charger', 27, 8], ['skull', 67, 12], ['shade', 72, 12], ['bat', 116, 4], ['skull', 120, 8],
      ['charger', 128, 7], ['snuffer', 134, 7], ['charger', 139, 9], ['shade', 144, 9], ['skull', 149, 9], ['skull', 175, 7], ['bat', 193, 1],
      ['charger', 194, 5], ['skull', 199, 5], ['bat', 206, 4], ['skull', 211, 11], ['bat', 214, 8], ['spider', 222, 13], ['spider', 227, 13],
      ['charger', 230, 15], ['spider', 259, 6], ['shade', 262, 12], ['skull', 268, 12], ['skull', 316, 13], ['skull', 359, 14]
    ],
    torches: [
      [8, 6], [34, 9], [61, 12], [123, 7], [152, 11], [189, 5], [218, 15], [234, 14], [256, 12], [272, 12], [411, 14]
    ],
    cages: [
      [20, 8, 'bounce'], [88, 12, 'flares'], [131, 7, 'friend'], [169, 9, 'pierce'], [191, 5, 'friend'], [242, 10, 'triple'], [267, 12, 'friend'],
      [414, 14, 'triple'], [416, 14, 'flares']
    ],
    relics: [
      ['triple', 180, 7], ['blaze', 237, 12]
    ],
    chandeliers: [
      [23, 4, 0], [148, 4, 0]
    ],
    vigils: [
      [9, 6], [13, 6], [22, 8], [36, 9], [45, 11], [69, 12], [71, 12], [73, 12], [87, 12], [117, 9], [126, 7], [133, 7], [143, 9], [157, 11], [159, 11],
      [172, 11], [174, 11], [183, 11], [193, 5], [197, 5], [214, 13], [226, 15], [229, 15], [247, 14], [258, 12], [263, 12], [265, 12], [400, 14], [407, 14]
    ],
    decor: [
      ['web', 0, 0, 2], ['niche', 10, 0, 3], ['column', 16, 8, 8], ['skulls', 25, 8], ['column', 29, 8, 8],
      ['chain', 31, 0, 5], ['chain', 46, 0, 7], ['column', 53, 15, 15], ['chain', 57, 0, 6], ['skulls', 60, 12], ['niche', 63, 7, 3],
      ['column', 66, 12, 12], ['niche', 70, 7, 3], ['coffin', 72, 12], ['chain', 78, 0, 5], ['column', 81, 15, 15],       ['chain', 92, 0, 8], ['column', 95, 15, 15], ['chain', 100, 0, 6], ['chain', 105, 0, 7], ['skulls', 107, 12], ['niche', 125, 1, 3],       ['niche', 132, 1, 3], ['coffin', 139, 9], ['skulls', 146, 9], ['column', 154, 11, 11], ['column', 166, 11, 11],       ['column', 178, 11, 11], ['niche', 192, 0, 3], ['skulls', 207, 9], ['skulls', 221, 15], ['column', 235, 14, 13],
      ['coffin', 238, 14], ['column', 250, 14, 13], ['niche', 262, 7, 3], ['bones', 402, 14], ['column', 406, 14, 10],
      ['banner', 410, 7, 3], ['bones', 412, 14], ['column', 418, 14, 10], ['banner', 422, 6, 3], ['column', 426, 14, 10], ['bones', 428, 14],
      ['chain', 428, 0, 4], ['banner', 430, 6, 3], ['bones', 432, 14], ['column', 433, 14, 10], ['column', 440, 14, 10]
    ]
  },
  {
    // the second world. First half: the first mushroom -> the first Blob -> the first Gloom -> the high road -> an ambush -> the black hollow -> the great climb -> all of them ->
    // the shaft (rows 11 to 67) -> a short breath -> the Great Blob
    id: 'caverns-a', name: 'The Rootway', world: 'The Caverns', w: 340, h: 78, start: [3, 11], exit: 333,
    zones: [{ place: 'caverns', rows: 22 }, { place: 'caverns', y: 50, top: 56, rows: 22 }],
    lift: { x0: 256, x1: 267, y: 11, drop: 56, at: 259, rows: 22, low: 56, waves: [
      { t: 2, from: [['bat', 258, 7, 'left'], ['bat', 265, 7, 'right']] },
      { t: 8.5, from: [['blob', 264, 11, 'up'], ['spider', 259, 4, 'up']] },
      { t: 15.5, from: [['charger', 266, 11, 'right'], ['skull', 257, 11, 'up']] },
      { t: 27, from: [['spider', 258, 4, 'up'], ['spider', 265, 4, 'up'], ['blob', 261, 11, 'up']] },
      { t: 35, from: [['skull', 266, 11, 'up'], ['charger', 257, 11, 'left'], ['bat', 262, 6, 'right']] }] },
    great: { x0: 299, x1: 326, y: 67 },
    mushrooms: [[19, 11], [56, 11], [99, 13], [124, 13], [178, 17], [184, 13], [190, 9], [228, 11], [282, 67]],
    ambush: [{ x0: 135, x1: 151, y: 9, gift: 'wax', waves: [[['blob', 147, 9], ['skull', 141, 5], ['charger', 149, 9]], [['blob', 138, 9], ['charger', 148, 9], ['gloom', 143, 9]]] }],
    jumps: [['The climb', 176], ['The shaft', 250], ['The Great Blob', 296]],
    hints: [
      [11, 22, '{Space} Drop onto a great mushroom', '{Jump} Drop onto a great mushroom'],
      [77, 92, 'A flare dissolves a Gloom    {K}', 'A flare dissolves a Gloom    {Flare}']
    ],
    ground: [
      [0, 22, 11], [23, 44, 7], [45, 48, 9], [49, 70, 11], [73, 90, 11], [91, 94, 12], [95, 127, 13], [128, 153, 9], [154, 157, 11], [158, 180, 17],
      [181, 186, 13], [187, 192, 9], [193, 208, 5], [212, 216, 7], [217, 220, 9], [221, 255, 11], [256, 267, 68], [268, 339, 67]
    ],
    ceil: [
      [0, 9, 4], [161, 173, 11], [268, 339, 57]
    ],
    ledges: [
      [59, 7, 5], [65, 9, 3], [101, 8, 5], [108, 7, 5], [115, 8, 4], [121, 8, 4], [139, 7, 4], [146, 7, 3], [140, 5, 3], [231, 6, 6], [239, 8, 3], [284, 62, 5]
    ],
    urns: [
      [14, 11], [32, 7], [33, 7], [42, 7, 'wax'], [53, 11], [79, 11], [94, 12, 'wax'], [109, 7, 'wax'], [118, 8], [131, 9], [156, 11], [161, 17, 'wax'],
      [182, 13], [188, 9, 'wax'], [205, 5], [214, 7], [223, 11, 'wax'], [235, 6], [247, 11], [248, 11, 'wax'], [270, 67], [279, 67], [295, 67, 'wax'], [330, 67]
    ],
    foes: [
      ['blob', 37, 7], ['skull', 64, 11], ['charger', 66, 11], ['blob', 68, 11], ['bat', 67, 6], ['gloom', 86, 11], ['snuffer', 104, 13], ['charger', 106, 13], ['skull', 111, 7], ['gloom', 114, 13], ['blob', 119, 13],
      ['bat', 121, 9], ['spider', 165, 12], ['shade', 168, 17], ['gloom', 172, 17], ['spider', 173, 12], ['skull', 185, 13], ['charger', 199, 5], ['bat', 201, 1], ['blob', 203, 5],
      ['snuffer', 226, 11], ['bat', 232, 3], ['blob', 233, 11], ['blob', 236, 11], ['gloom', 238, 11], ['skull', 243, 11], ['charger', 246, 11],
      ['gloom', 288, 67], ['skull', 290, 67], ['charger', 292, 67]
    ],
    torches: [
      [6, 11], [26, 7], [52, 11], [75, 11], [97, 13], [130, 9], [159, 17], [176, 17], [195, 5], [222, 11], [250, 11], [271, 67], [296, 67]
    ],
    cages: [
      [61, 7, 'friend'], [77, 11, 'flares'], [117, 8, 'bounce'], [207, 5, 'friend'], [233, 6, 'triple'], [252, 11, 'flares'], [274, 67, 'pierce'], [287, 62, 'friend']
    ],
    relics: [
      ['pierce', 43, 7], ['blaze', 142, 7]
    ],
    chandeliers: [],
    vigils: [],
    decor: [
      ['giant', 4, 0, 6], ['amber', 9, 11, 1], ['spikes', 12, 11], ['roots', 21, 7, 3], ['giant', 28, 0, 5], ['amber', 30, 7, 1.2], ['spikes', 40, 7],
      ['amber', 47, 9, 0.9], ['giant', 54, 0, 8], ['amber', 63, 11, 1.1], ['spikes', 69, 11], ['spikes', 74, 11], ['giant', 82, 0, 7], ['amber', 90, 11, 1.2],
      ['spikes', 93, 12], ['giant', 104, 0, 6], ['amber', 103, 13, 1.3], ['spikes', 110, 13], ['amber', 116, 13, 1], ['giant', 120, 0, 6], ['spikes', 122, 13], ['amber', 133, 9, 1],
      ['giant', 137, 0, 5], ['giant', 150, 0, 6], ['amber', 153, 9, 1], ['spikes', 162, 17], ['amber', 170, 17, 0.8], ['spikes', 175, 17], ['giant', 179, 0, 9],
      ['amber', 181, 13, 1], ['spikes', 187, 9], ['giant', 197, 0, 3], ['amber', 201, 5, 1.2], ['spikes', 206, 5], ['amber', 213, 7, 1], ['giant', 219, 0, 6],
      ['spikes', 224, 11], ['giant', 236, 0, 5], ['amber', 241, 11, 1.2], ['spikes', 244, 11], ['amber', 254, 11, 1.4], ['spikes', 253, 11],
      ['spikes', 269, 67], ['amber', 276, 67, 1.3], ['giant', 279, 58, 7], ['spikes', 285, 67], ['amber', 293, 67, 1], ['giant', 298, 58, 5], ['amber', 303, 67, 1.1], ['roots', 308, 58, 3],
      ['giant', 313, 58, 4], ['amber', 322, 67, 1.3], ['spikes', 325, 67], ['giant', 329, 58, 6], ['amber', 336, 67, 1.4]
    ]
  },
  {
    // the nest, first half: the first web -> the first strand -> the first egg -> a hanging sheet and a floor of eggs -> the tunnel that burns -> her shadow -> up ->
    // the hollow of the Gloom -> up -> the larder. The second half (the bridge, the Brood Mother) comes next; the gate at the end is only for now
    id: 'caverns-b', name: 'The Silk Nest', world: 'The Caverns', w: 430, h: 22, start: [3, 11], exit: null, below: 'nest',
    zones: [{ place: 'caverns' }, { place: 'nest', x: 17, fade: 12 }],
    webs: [[21, 6, 2, 5], [98, 6, 2, 4], [177, 8, 2, 5], [221, 4, 2, 5]],
    sheets: [[56, 2, 9, 4], [100, 6, 10, 1], [205, 1, 7, 2], [230, 2, 9, 3]],
    strands: [[29, 11, 5], [65, 11, 7], [100, 10, 10], [184, 13, 4], [226, 9, 8]],
    watch: [[84, 93, 8], [177, 187, 10], [238, 245, 6]],
    shadow: { at: 123, row: 8 },
    mushrooms: [[146, 11], [195, 13]],
    bridge: {
      x0: 256, x1: 357, at: 258, y: 15,
      ropes: [[256, 287, 9], [288, 321, 10], [322, 357, 9]],
      over: [[260, 271, 7], [275, 286, 7], [289, 300, 8], [299, 309, 6], [304, 319, 8], [321, 331, 7], [335, 346, 7], [349, 357, 7]],
      strikes: [[261, 263, 271, 9], [271, 275, 283, 7], [287, 288, 297, 10], [298, 299, 309, 10], [298, 299, 306, 8], [304, 308, 319, 8], [323, 323, 331, 9], [331, 335, 343, 7], [340, 343, 355, 9]]
    },
    ambush: [{ x0: 367, x1: 386, y: 10, gift: 'wax', waves: [[['egg', 373, 10], ['egg', 381, 10], ['skull', 377, 6]], [['spider', 372, 4], ['charger', 383, 10], ['bat', 377, 4]], [['blob', 382, 10], ['egg', 371, 10], ['spider', 379, 4]]] }],
    mother: { x0: 404, x1: 426, y: 13, hole: [413, 417], cocoons: [[406, 6, 1.1], [407, 8, 0.8], [408, 5, 0.9], [409, 8, 1], [410, 6, 0.75], [411, 7, 1.2], [412, 5, 0.8], [413, 8, 0.85], [417, 8, 0.9], [418, 5, 0.8], [419, 7, 1.15], [420, 6, 0.8], [421, 8, 1], [422, 5, 0.9], [423, 8, 0.8], [424, 6, 1.1]] },
    jumps: [['Her shadow', 115], ['The bridge', 252], ['Brood Mother', 398]],
    hints: [
      [13, 22, '{J} Burn the webs', '{Fire} Burn the webs'],
      [26, 34, 'Silk on the floor holds your feet. Burn it too', 'Silk on the floor holds your feet. Burn it too'],
      [36, 47, 'Break an egg before it opens', 'Break an egg before it opens'],
      [248, 256, 'Leave the silk where it glows    {down} {Space} Drop down', 'Leave the silk where it glows    {paddown} {Jump} Drop down']
    ],
    ground: [
      [0, 34, 11], [35, 50, 9], [51, 74, 11], [77, 112, 10], [113, 148, 11], [149, 166, 6], [167, 170, 8], [171, 174, 10], [175, 196, 13], [197, 216, 8], [219, 255, 9], [358, 365, 9], [366, 388, 10], [389, 391, 11], [392, 394, 12], [395, 429, 13]
    ],
    ceil: [
      [0, 8, 4], [16, 30, 5], [96, 112, 5], [176, 191, 7], [219, 225, 3]
    ],
    ledges: [
      [60, 9, 3], [65, 7, 5], [85, 8, 3], [89, 6, 5], [126, 9, 3], [130, 7, 6], [158, 4, 5], [203, 6, 3], [207, 4, 4], [233, 7, 3], [237, 5, 4], [370, 8, 4], [375, 6, 5], [380, 8, 4]
    ],
    urns: [
      [12, 11], [25, 11, 'wax'], [41, 9], [53, 11, 'wax'], [72, 11], [80, 10], [90, 6, 'wax'], [118, 11], [131, 7], [140, 11, 'wax'], [156, 6], [172, 10, 'wax'], [180, 13], [201, 8, 'wax'], [215, 8], [225, 9], [238, 5, 'wax'], [242, 9], [249, 9], [364, 9, 'wax'], [390, 11], [400, 13, 'wax'], [402, 13]
    ],
    foes: [
      ['egg', 47, 9], ['spider', 58, 2], ['spider', 62, 2], ['egg', 66, 11], ['egg', 69, 11], ['charger', 73, 11], ['blob', 87, 10], ['skull', 92, 6], ['egg', 90, 10],
      ['egg', 102, 10], ['spider', 104, 6], ['egg', 106, 10], ['spider', 108, 6], ['egg', 109, 10], ['bat', 132, 3], ['egg', 135, 11], ['charger', 139, 11],
      ['blob', 155, 6], ['skull', 160, 4], ['egg', 162, 6], ['gloom', 184, 13], ['egg', 182, 13], ['egg', 186, 13], ['snuffer', 190, 13],
      ['spider', 206, 1], ['spider', 210, 1], ['skull', 208, 8], ['charger', 212, 8], ['egg', 214, 8], ['egg', 227, 9], ['egg', 229, 9], ['egg', 232, 9], ['bat', 233, 4], ['skull', 236, 9], ['blob', 239, 9], ['egg', 243, 9]
    ],
    torches: [[6, 11], [37, 9], [54, 11], [79, 10], [94, 10], [115, 11], [151, 6], [173, 10], [199, 8], [220, 9], [252, 9], [361, 9], [398, 13]],
    cages: [[68, 7, 'friend'], [93, 6, 'flares'], [134, 7, 'bounce'], [162, 4, 'wax'], [192, 13, 'flares'], [209, 4, 'friend'], [240, 5, 'triple'], [377, 6, 'friend'], [401, 13, 'bounce']],
    relics: [['blaze', 49, 9], ['pierce', 165, 6]],
    chandeliers: [],
    vigils: [],
    decor: [
      ['giant', 4, 0, 6], ['amber', 9, 11, 1.1], ['spikes', 14, 11], ['roots', 26, 6, 2], ['wheel', 33, 5, 3], ['cocoon', 38, 0, 3], ['cocoon', 42, 0, 4], ['giant', 45, 0, 4], ['wheel', 51, 5, 3.4],
      ['cocoon', 71, 0, 3], ['wheel', 78, 5, 3.4], ['cocoon', 82, 0, 4], ['cocoon', 85, 0, 2], ['wheel', 118, 5, 4], ['cocoon', 114, 0, 5], ['wheel', 126, 4, 4.4], ['cocoon', 137, 0, 3], ['wheel', 137, 6, 4], ['cocoon', 142, 0, 4],
      ['wheel', 153, 2, 3], ['cocoon', 156, 0, 1], ['cocoon', 169, 0, 4], ['wheel', 172, 5, 3.4], ['cocoon', 179, 8, 1], ['cocoon', 188, 8, 1.4], ['wheel', 200, 4, 3], ['cocoon', 214, 0, 3],
      ['wheel', 228, 5, 3], ['cocoon', 226, 0, 3], ['cocoon', 231, 0, 2], ['cocoon', 242, 0, 3], ['cocoon', 245, 0, 1.5], ['wheel', 243, 4, 4], ['cocoon', 250, 0, 4], ['cocoon', 254, 0, 2], ['wheel', 362, 4, 3.4], ['cocoon', 366, 0, 3], ['cocoon', 371, 0, 3], ['wheel', 377, 3, 4], ['cocoon', 383, 0, 4], ['cocoon', 390, 0, 5], ['wheel', 396, 6, 4], ['cocoon', 400, 0, 6], ['wheel', 409, 8, 4], ['wheel', 415, 7, 5], ['wheel', 421, 8, 4]
    ]
  }
];
