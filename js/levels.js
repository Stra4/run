/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Levels — designed by hand, never random. All numbers are tiles (48 px); row 0 is the top.
 *
 *   ground  [x0, x1, top]        solid floor from column x0 to x1 (inclusive), down to the bottom. Gaps are pits.
 *   ceil    [x0, x1, bottom]     solid ceiling from row 0 to `bottom` (inclusive)
 *   ledges  [x, row, width]      wooden planks: jump up through them, Down + Jump to drop
 *   urns    [x, row, gift]       breakable, standing on the floor whose top is `row`; gift: 'wax' or nothing
 *   foes    [kind, x, row]       skull, charger: floor whose top is `row` · bat: height it hovers at · spider: ceiling it hangs from
 *   torches [x, row]             checkpoints
 *   cages   [x, row, gift]       a small candle to free; gift: a relic, 'flares', 'wax', or 'friend': it stays and fights beside Candle (js/allies.js)
 *   relics  [kind, x, row]       a weapon lying in the open: 'triple', 'pierce', 'bounce' or 'blaze'
 *   chandeliers [x, row, top]    the ring hangs at `row` from a chain that begins at row `top`; a spark brings it down on the foes below
 *   exit    column of the gate, or null in the boss hall
 *   hints   [x0, x1, text, touchText]   advice at the bottom of the picture while Candle is between x0 and x1; {Space}, {left}, {padup}... are drawn as keys
 *   coffins [x, row]             two tiles high and solid until two sparks break them; a jump clears them too
 *   ambush  { x0, x1, y, gift, waves }   bars drop at columns x0 and x1 (floor `y`) once Candle is between them, and rise
 *                                when every wave (a list of foes) is beaten. Keep a torch just before x0, no pits inside
 *   zones   the places of a stage in order (js/places.js). The first covers it all; the next begin at column `x`, or at row `y`.
 *           top, rows: the part of the map this place shows, for the camera and the backdrop
 *   decor   [kind, x, row, size]      only to look at
 *   vigils  [x, row]             old candles that wake when Candle passes; only to look at
 *   jumps   [name, column of a torch]   shortcuts on the title of a test build
 * The great moments (js/moments.js, js/snuffer.js, js/boss.js):
 *   collapse { x0, x1, y, thick, at, low, land, torch }   the floor (columns x0-x1, rows y and below) gives way when Candle passes column `at`;
 *                                he lands on row `land`, beside the torch at column `torch`; from there the picture starts at row `low`
 *   chase    { x0, gate, y }     past column x0 the dark comes after him, until the gate at column `gate` shuts behind him
 *   snuffer  { x0, x1, y, lamps }   the hall of the Great Snuffer: bars at x0 and x1, four torches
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
      ['bat', 195, 31], ['bat', 205, 30], ['bat', 214, 32], ['spider', 246, 30], ['charger', 251, 35], ['skull', 255, 35], ['bat', 264, 32],
      ['charger', 267, 36], ['bat', 275, 34], ['skull', 290, 36], ['charger', 292, 38], ['skull', 295, 34], ['charger', 301, 38], ['spider', 313, 30],
      ['charger', 317, 35], ['bat', 321, 31], ['skull', 323, 35], ['bat', 332, 32], ['skull', 335, 36]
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
    // the catacomb -> the chase -> a quiet moment -> the hall of the Warden
    id: 'crypt-b', name: "The Warden's Stair", world: 'The Crypt', w: 390, h: 20, start: [3, 6], exit: null,
    zones: [{ place: 'catacomb' }, { place: 'hall', x: 348, fade: 8 }],
    chase: { x0: 224, gate: 346, y: 14 },
    boss: { x: 386, gate: 368, wake: 371, y: 14 },
    ambush: [
      { x0: 103, x1: 120, y: 11, gift: 'wax', waves: [[['charger', 117, 11], ['skull', 111, 7], ['bat', 114, 4]]] },
      { x0: 184, x1: 200, y: 14, gift: 'wax', waves: [[['charger', 197, 14], ['skull', 192, 10], ['bat', 189, 8]], [['charger', 187, 14], ['skull', 198, 12], ['bat', 194, 7]]] }
    ],
    jumps: [['The chase', 221], ['The Warden', 360]],
    coffins: [[250, 13], [277, 14], [289, 12], [304, 14], [318, 13], [330, 14]],
    hints: [
      [4, 13, 'He never let anyone leave', 'He never let anyone leave'],
      [205, 219, 'Something is putting out the candles', 'Something is putting out the candles'],
      [360, 369, 'Strike the heart when it opens', 'Strike the heart when it opens']
    ],
    ground: [
      [0, 14, 6], [15, 30, 8], [33, 40, 9], [44, 46, 10], [50, 52, 11], [56, 58, 12], [59, 61, 11], [62, 64, 10], [65, 67, 9], [68, 70, 8], [71, 84, 7],
      [85, 99, 9], [100, 135, 11], [136, 149, 5], [150, 153, 7], [154, 157, 9], [158, 161, 11], [162, 165, 13], [166, 181, 15], [182, 200, 14],
      [201, 203, 13], [204, 235, 12], [236, 241, 13], [244, 255, 13], [256, 259, 12], [260, 268, 13], [271, 280, 14], [281, 282, 13], [283, 294, 12],
      [297, 310, 14], [313, 322, 13], [323, 326, 12], [327, 334, 14], [337, 389, 14]
    ],
    ceil: [
      [168, 179, 12]
    ],
    ledges: [
      [104, 9, 4], [109, 7, 5], [116, 9, 4], [122, 7, 4], [128, 7, 4], [133, 9, 2], [133, 5, 3], [185, 12, 4], [190, 10, 5], [196, 12, 4], [372, 12, 3],
      [378, 12, 3]
    ],
    urns: [
      [8, 6], [17, 8], [18, 8], [38, 9, 'wax'], [45, 10], [60, 11], [76, 7], [77, 7], [89, 9], [90, 9, 'wax'], [105, 9], [112, 7], [113, 7, 'wax'],
      [126, 11], [130, 7], [144, 5], [152, 7], [160, 11], [173, 15, 'wax'], [188, 12], [194, 10, 'wax'], [202, 13], [210, 12], [358, 14], [366, 14, 'wax']
    ],
    foes: [
      ['bat', 11, 2], ['skull', 22, 8], ['bat', 25, 3], ['charger', 27, 8], ['bat', 37, 5], ['bat', 45, 6], ['bat', 51, 7], ['bat', 65, 4], ['skull', 69, 8],
      ['bat', 77, 2], ['charger', 78, 7], ['skull', 83, 7], ['bat', 92, 4], ['charger', 93, 9], ['skull', 98, 9], ['skull', 124, 7], ['bat', 131, 3],
      ['bat', 142, 1], ['charger', 143, 5], ['skull', 148, 5], ['bat', 155, 4], ['skull', 160, 11], ['bat', 163, 8], ['spider', 171, 13],
      ['spider', 176, 13], ['charger', 179, 15], ['spider', 208, 6], ['bat', 211, 7], ['charger', 213, 12], ['skull', 217, 12], ['skull', 265, 13],
      ['skull', 308, 14]
    ],
    torches: [
      [34, 9], [57, 12], [72, 7], [101, 11], [138, 5], [167, 15], [183, 14], [205, 12], [221, 12], [360, 14]
    ],
    cages: [
      [20, 8, 'bounce'], [80, 7, 'friend'], [118, 9, 'pierce'], [140, 5, 'friend'], [191, 10, 'triple'], [216, 12, 'friend'], [363, 14, 'triple'],
      [365, 14, 'flares']
    ],
    relics: [
      ['triple', 129, 7], ['blaze', 186, 12]
    ],
    chandeliers: [
      [23, 4, 0], [97, 4, 0]
    ],
    vigils: [
      [22, 8], [51, 11], [66, 9], [82, 7], [92, 9], [108, 11], [123, 11], [132, 11], [142, 5], [163, 13], [175, 15], [196, 14], [212, 12], [349, 14],
      [356, 14]
    ],
    decor: [
      ['web', 0, 0, 2], ['wax', 6, 6], ['niche', 10, 0, 3], ['wax', 13, 6], ['column', 16, 8, 8], ['skulls', 25, 8], ['column', 29, 8, 8],
      ['chain', 31, 0, 5], ['wax', 36, 9], ['chain', 42, 0, 6], ['chain', 48, 0, 7], ['chain', 54, 0, 8], ['niche', 74, 1, 3], ['wax', 75, 7],
      ['niche', 81, 1, 3], ['coffin', 88, 9], ['skulls', 95, 9], ['column', 103, 11, 11], ['wax', 106, 11], ['column', 115, 11, 11], ['wax', 121, 11],
      ['column', 127, 11, 11], ['niche', 141, 0, 3], ['wax', 146, 5], ['skulls', 156, 9], ['skulls', 170, 15], ['wax', 178, 15], ['column', 184, 14, 13],
      ['coffin', 187, 14], ['column', 199, 14, 13], ['wax', 207, 12], ['niche', 211, 7, 3], ['wax', 214, 12], ['bones', 351, 14], ['column', 355, 14, 10],
      ['banner', 359, 7, 3], ['bones', 361, 14], ['column', 367, 14, 10], ['banner', 371, 6, 3], ['column', 375, 14, 10], ['bones', 377, 14],
      ['chain', 377, 0, 4], ['banner', 379, 6, 3], ['bones', 381, 14], ['column', 382, 14, 10], ['column', 389, 14, 10]
    ]
  }
];
