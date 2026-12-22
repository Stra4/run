/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Levels — designed by hand, never random. All numbers are tiles (48 px); row 0 is the top.
 *
 *   ground  [x0, x1, top]        solid floor from column x0 to x1 (inclusive), down to the bottom. Gaps are pits.
 *   ceil    [x0, x1, bottom]     solid ceiling from row 0 to `bottom` (inclusive)
 *   ledges  [x, row, width]      wooden planks: jump up through them, Down + Jump to drop
 *   urns    [x, row, gift]       breakable, standing on the floor whose top is `row`; gift: 'wax' or nothing
 *   foes    [kind, x, row]       skull, charger: floor whose top is `row` · bat: height it hovers at · spider: ceiling it hangs from
 *   torches [x, row]             checkpoints
 *   cages   [x, row, gift]       a small candle to free; gift: 'triple', 'pierce', 'flares' or 'wax'
 *   relics  [kind, x, row]       a weapon lying in the open
 *   exit    column of the gate, or null in the boss hall
 *   hints   [x0, x1, text, touchText]   advice at the bottom of the picture while Candle is between x0 and x1; {Space}, {left}, {padup}... are drawn as keys
 *   ambush  { x0, x1, y, gift, waves }   bars drop at columns x0 and x1 (floor `y`) once Candle is between them, and rise
 *                                when every wave (a list of foes) is beaten. Keep a torch just before x0, no pits inside
 *   place   how it looks: chapel, galleries, catacomb or hall (js/places.js)
 *   decor   [kind, x, row, size]      only to look at
 *   vigils  [x, row]             old candles that wake when Candle passes; only to look at
 *
 * What Candle can do (tests/level.js checks every level against it):
 *   jump up 2 tiles comfortably, never ask for 3 · cross 3 empty tiles (2 when landing higher).
 */
window.LEVELS = [
  {
    id: 'crypt-1', name: 'The Broken Stairs', place: 'chapel', world: 'The Crypt', w: 324, h: 14,
    start: [3, 10], exit: 319,
    ground: [
      // 1. waking up: move, jump, throw sparks
      [0, 13, 10], [14, 17, 9], [18, 23, 10], [26, 34, 10],
      // 2. the broken stairs
      [35, 38, 9], [39, 42, 8], [43, 50, 7], [53, 58, 7],
      // 3. the long hall, with two floors of planks
      [59, 62, 9], [63, 95, 10],
      // 4. islands, then a low tunnel
      [98, 102, 10], [105, 107, 9], [111, 133, 10],
      // 5. the climb and the way down
      [134, 140, 4], [141, 144, 6], [145, 148, 8], [149, 160, 10],
      // 6. plank bridge over the pit (ledges only)
      // 7. the bone galleries: up to the balconies, then down into the cellar
      [186, 196, 10], [197, 199, 9], [200, 202, 8], [203, 214, 7], [217, 226, 7], [230, 238, 8], [239, 262, 10], [265, 269, 10],
      // 8. the last hall
      [270, 284, 10], [285, 288, 9], [289, 292, 8], [295, 300, 8], [301, 323, 10]
    ],
    ceil: [[113, 122, 7], [241, 252, 6]],
    ledges: [
      [45, 5, 4],
      [66, 8, 4], [72, 6, 5], [79, 8, 4], [85, 6, 5],
      [131, 8, 2], [126, 6, 4], [131, 4, 3],
      [161, 10, 5], [167, 9, 3], [172, 8, 3], [177, 9, 3], [182, 10, 4],
      [205, 5, 4], [210, 3, 4], [219, 5, 4], [232, 6, 4], [255, 8, 3], [258, 6, 4],
      [275, 8, 4], [305, 8, 4], [310, 6, 4]
    ],
    urns: [
      [16, 9], [21, 10], [29, 10], [30, 10], [41, 8], [47, 5], [49, 7], [57, 7, 'wax'],
      [68, 8], [74, 6], [75, 6], [81, 8], [87, 6], [71, 10], [78, 10], [92, 10, 'wax'],
      [100, 10], [106, 9], [116, 10], [120, 10], [128, 6], [137, 4], [147, 8, 'wax'], [155, 10],
      [173, 8], [193, 10], [205, 5], [208, 5, 'wax'], [220, 5], [221, 5], [224, 7], [232, 6], [240, 10], [254, 10], [267, 10], [274, 10], [277, 8], [281, 10], [291, 8, 'wax'], [298, 8], [307, 8], [313, 6], [315, 10]
    ],
    foes: [
      // each one alone first, then in pairs
      ['bat', 30, 6], ['bat', 41, 4], ['bat', 48, 3], ['skull', 56, 7],
      ['bat', 69, 5], ['charger', 78, 10], ['skull', 88, 6], ['charger', 89, 10],
      ['bat', 100, 6], ['bat', 107, 5], ['spider', 116, 8], ['spider', 121, 8],
      ['bat', 128, 3], ['skull', 140, 4], ['bat', 146, 4], ['charger', 157, 10],
      ['bat', 169, 5], ['bat', 176, 5],
      ['skull', 195, 10], ['bat', 199, 4], ['skull', 207, 5], ['charger', 211, 7], ['bat', 222, 3], ['skull', 225, 7],
      ['bat', 228, 4], ['spider', 235, 2], ['charger', 237, 8], ['spider', 244, 7], ['spider', 250, 7], ['skull', 256, 8], ['bat', 264, 5],
      ['skull', 278, 8], ['charger', 282, 10], ['spider', 287, 3], ['bat', 291, 4], ['skull', 299, 8],
      ['charger', 308, 10], ['skull', 312, 6], ['charger', 315, 10]
    ],
    torches: [[60, 9], [94, 10], [135, 4], [159, 10], [187, 10], [231, 8], [272, 10]],
    cages: [[33, 10, 'flares'], [73, 6, 'triple'], [124, 10, 'wax'], [153, 10, 'pierce'], [178, 9, 'flares'], [212, 3, 'flares'], [259, 6, 'wax'], [303, 10, 'triple']],
    relics: [['triple', 46, 5], ['pierce', 234, 6], ['pierce', 276, 8]],
    hints: [
      [0, 13, '{left}{right} or {A}{D} Run    {Space} Jump', '{padlr} Run    {Jump}'],
      [16, 32, '{J} Throw sparks    {up} Aim up', '{Fire} Throw sparks    {padup} Aim up'],
      [50, 62, '{K} Throw a flare', '{Flare} Throw a flare'],
      [272, 284, '{down} + {Space} Drop through planks', '{paddown} + {Jump} Drop through planks']
    ],
    decor: [
      ['grave', 8, 10], ['bones', 11, 10], ['roots', 15, 0, 7], ['web', 0, 0, 2], ['beam', 27, 10, 3], ['roots', 32, 0, 5],
      ['rubble', 37, 9], ['roots', 44, 0, 5], ['bones', 54, 7], ['grave', 56, 7],
      ['column', 64, 10, 10], ['roots', 70, 0, 6], ['pew', 77, 10], ['column', 84, 10, 10], ['bones', 89, 10], ['chain', 82, 0, 4], ['column', 94, 10, 10],
      ['rubble', 99, 10], ['roots', 103, 0, 5], ['bones', 106, 9], ['beam', 112, 10, 3], ['web', 123, 0, 2], ['bones', 118, 10], ['grave', 125, 10],
      ['roots', 138, 0, 3], ['rubble', 143, 6], ['column', 151, 10, 8], ['pew', 153, 10], ['bones', 158, 10],
      ['chain', 164, 0, 6], ['roots', 170, 0, 4], ['chain', 176, 0, 5], ['roots', 183, 0, 6],
      ['column', 189, 10, 10], ['grave', 194, 10], ['roots', 206, 0, 4], ['bones', 209, 7], ['beam', 213, 7, 3], ['rubble', 218, 7], ['roots', 223, 0, 5], ['chain', 229, 0, 4], ['bones', 238, 8], ['bones', 243, 10], ['pew', 247, 10], ['bones', 251, 10], ['web', 253, 0, 2], ['column', 261, 10, 10], ['grave', 266, 10],
      ['column', 271, 10, 10], ['rubble', 279, 10], ['roots', 287, 0, 6], ['beam', 297, 8, 3], ['column', 302, 10, 10], ['bones', 308, 10], ['column', 316, 10, 10], ['column', 322, 10, 10]
    ]
  },
  {
    id: 'crypt-2', name: 'The Hanging Galleries', place: 'galleries', world: 'The Crypt', w: 300, h: 14,
    start: [3, 10], exit: 295,
    ground: [
      // 1. up to the first balcony
      [0, 12, 10], [13, 15, 9], [16, 24, 8], [27, 34, 8],
      // 2. the spiders' corridor
      [35, 58, 10], [59, 66, 9],
      // 3. the hanging bridge: up and over (ledges only)
      // 4. the ossuary
      [99, 118, 9], [119, 121, 8], [122, 136, 7], [140, 150, 8],
      // 5. the shaft: climb, then down the far side into a low passage
      [151, 161, 10], [162, 174, 4], [175, 178, 6], [179, 182, 8], [183, 196, 10],
      // 6. three islands
      [199, 201, 10], [204, 206, 9],
      // 7. the great gallery
      [210, 228, 10], [229, 231, 9], [232, 234, 8], [235, 250, 7], [253, 262, 8],
      // 8. last planks, last stand
      [281, 299, 10]
    ],
    ceil: [[37, 56, 6], [186, 195, 7]],
    ledges: [
      [67, 9, 4], [72, 8, 3], [77, 7, 3], [82, 6, 4], [87, 7, 3], [92, 8, 3], [96, 9, 3],
      [102, 7, 4], [107, 5, 5], [113, 7, 4],
      [159, 8, 2], [154, 6, 4], [159, 4, 3],
      [213, 8, 4], [218, 6, 5], [224, 8, 4],
      [263, 8, 4], [268, 7, 3], [273, 7, 3], [277, 8, 4]
    ],
    urns: [
      [8, 10], [9, 10], [21, 8], [29, 8], [40, 10], [45, 10, 'wax'], [50, 10], [64, 9], [65, 9], [88, 7], [103, 7], [108, 5], [111, 5, 'wax'], [118, 9],
      [127, 7], [128, 7], [148, 8], [156, 10], [157, 10, 'wax'], [167, 4], [181, 8], [191, 10], [200, 10], [214, 8], [221, 6, 'wax'], [222, 6], [230, 9], [244, 7], [259, 8, 'wax'], [274, 7], [284, 10], [285, 10]
    ],
    foes: [
      ['bat', 20, 4], ['charger', 31, 8], ['bat', 29, 4],
      ['spider', 42, 7], ['spider', 47, 7], ['spider', 52, 7], ['charger', 49, 10], ['charger', 56, 10],
      ['bat', 74, 3], ['bat', 84, 2], ['bat', 93, 4],
      ['charger', 105, 9], ['skull', 110, 5], ['bat', 113, 3], ['charger', 115, 9],
      ['spider', 125, 2], ['charger', 130, 7], ['skull', 134, 7], ['bat', 143, 4], ['charger', 146, 8],
      ['bat', 157, 3], ['bat', 167, 0], ['skull', 172, 4], ['bat', 177, 3], ['spider', 188, 8], ['spider', 193, 8], ['charger', 191, 10],
      ['bat', 200, 6],
      ['skull', 215, 8], ['charger', 217, 10], ['skull', 220, 6], ['charger', 226, 10],
      ['spider', 238, 2], ['charger', 242, 7], ['skull', 248, 7], ['bat', 246, 3], ['bat', 257, 4], ['skull', 260, 8],
      ['bat', 270, 3], ['skull', 287, 10], ['bat', 289, 6], ['charger', 291, 10]
    ],
    torches: [[36, 10], [61, 9], [100, 9], [141, 8], [164, 4], [184, 10], [211, 10], [254, 8], [282, 10]],
    cages: [[18, 8, 'flares'], [58, 10, 'triple'], [83, 6, 'wax'], [114, 7, 'pierce'], [169, 4, 'flares'], [205, 9, 'wax'], [225, 8, 'triple'], [261, 8, 'flares']],
    relics: [['pierce', 39, 10], ['triple', 155, 6], ['pierce', 236, 7]],
    hints: [[36, 46, '{down} Duck under the spiders', '{paddown} Duck under the spiders'], [62, 72, 'Mind the gaps', 'Mind the gaps']],
    decor: [
      ['web', 0, 0, 2], ['column', 5, 10, 10], ['coffin', 11, 10], ['chain', 18, 0, 4], ['bones', 23, 8], ['coffin', 28, 8], ['column', 33, 8, 8],
      ['bones', 43, 10], ['bones', 49, 10], ['rubble', 54, 10], ['web', 57, 0, 2], ['coffin', 63, 9],
      ['chain', 71, 0, 6], ['chain', 75, 0, 4], ['chain', 80, 0, 5], ['chain', 86, 0, 3], ['chain', 91, 0, 5], ['chain', 95, 0, 6],
      ['column', 101, 9, 9], ['coffin', 104, 9], ['bones', 108, 9], ['chain', 109, 0, 4], ['coffin', 112, 9], ['column', 117, 9, 9], ['rubble', 123, 7], ['chain', 130, 0, 4], ['bones', 132, 7], ['coffin', 143, 8], ['chain', 138, 0, 4],
      ['column', 152, 10, 10], ['bones', 155, 10], ['chain', 158, 0, 3], ['chain', 166, 0, 3], ['coffin', 171, 4], ['rubble', 180, 8], ['bones', 190, 10], ['web', 196, 0, 2],
      ['chain', 198, 0, 5], ['chain', 203, 0, 6], ['chain', 208, 0, 4], ['column', 212, 10, 10], ['coffin', 216, 10], ['chain', 219, 0, 4], ['bones', 222, 10], ['column', 227, 10, 10], ['coffin', 237, 7], ['chain', 240, 0, 4], ['coffin', 246, 7], ['rubble', 256, 8],
      ['chain', 267, 0, 5], ['chain', 272, 0, 4], ['chain', 276, 0, 5], ['column', 283, 10, 10], ['bones', 288, 10], ['column', 292, 10, 10], ['column', 298, 10, 10]
    ]
  },
  {
    id: 'crypt-3', name: "The Warden's Stair", place: 'catacomb', world: 'The Crypt', w: 320, h: 20,
    start: [3, 6], exit: 314,
    ground: [
      // 1. stepping stones, down
      [0, 14, 6], [15, 30, 8], [33, 40, 9], [44, 46, 10], [50, 52, 11],
      // 2. a corridor, then the stair under fire
      [56, 72, 12], [73, 75, 11], [76, 78, 10], [79, 81, 9], [82, 84, 8], [85, 98, 7],
      // 3. planks, then the pillared hall
      [118, 132, 9], [133, 168, 11],
      // 4. the tower: up, and a long way down
      [169, 182, 5], [183, 186, 7], [187, 190, 9], [191, 194, 11], [195, 198, 13], [199, 214, 15],
      // 5. the deep islands
      [218, 220, 15], [223, 225, 14], [229, 231, 15],
      // 6. the barracks
      [234, 252, 14], [253, 255, 13], [256, 270, 12],
      // 7. the antechamber
      [291, 319, 14]
    ],
    ceil: [[58, 70, 8], [201, 212, 12]],
    ledges: [
      [99, 8, 3], [104, 9, 3], [109, 10, 3], [114, 9, 3],
      [137, 9, 4], [142, 7, 5], [149, 9, 4], [155, 7, 4],
      [166, 9, 2], [161, 7, 4], [166, 5, 3],
      [237, 12, 4], [242, 10, 5], [248, 12, 4],
      [271, 12, 3], [276, 11, 3], [281, 12, 3], [286, 13, 3],
      [296, 12, 4], [303, 12, 4]
    ],
    urns: [
      [8, 6], [17, 8], [18, 8], [38, 9, 'wax'], [45, 10], [61, 12], [68, 12, 'wax'], [74, 11], [90, 7], [91, 7], [105, 9], [122, 9], [123, 9, 'wax'], [138, 9], [145, 7], [146, 7, 'wax'], [159, 11], [163, 7],
      [177, 5], [185, 7], [193, 11], [206, 15, 'wax'], [219, 15], [230, 15], [240, 12], [246, 10, 'wax'], [254, 13], [262, 12], [277, 11, 'wax'], [298, 12], [306, 12], [310, 14, 'wax']
    ],
    foes: [
      ['bat', 11, 2], ['skull', 22, 8], ['bat', 25, 3], ['charger', 27, 8], ['bat', 37, 5], ['bat', 45, 6], ['bat', 51, 7],
      ['spider', 60, 9], ['spider', 64, 9], ['spider', 69, 9], ['charger', 71, 12], ['bat', 79, 4], ['skull', 83, 8], ['bat', 91, 2], ['charger', 92, 7], ['skull', 97, 7],
      ['bat', 100, 4], ['bat', 110, 5], ['bat', 125, 4], ['charger', 126, 9], ['skull', 131, 9],
      ['skull', 157, 7], ['bat', 164, 3],
      ['bat', 175, 1], ['charger', 176, 5], ['skull', 181, 5], ['bat', 188, 4], ['skull', 193, 11], ['bat', 196, 8], ['spider', 204, 13], ['spider', 209, 13], ['charger', 212, 15],
      ['bat', 219, 10],
      ['spider', 260, 6], ['bat', 263, 7], ['charger', 265, 12], ['skull', 269, 12],
      ['bat', 273, 7], ['bat', 283, 7]
    ],
    ambush: [
      { x0: 136, x1: 153, y: 11, gift: 'wax', waves: [[['charger', 150, 11], ['skull', 144, 7], ['bat', 147, 4]]] },
      { x0: 236, x1: 252, y: 14, gift: 'wax', waves: [[['charger', 249, 14], ['skull', 244, 10], ['bat', 241, 8]], [['charger', 239, 14], ['skull', 250, 12], ['bat', 246, 7]]] },
      { x0: 293, x1: 311, y: 14, gift: 'wax', waves: [[['charger', 308, 14], ['skull', 298, 12], ['bat', 302, 9]], [['charger', 296, 14], ['skull', 305, 12], ['spider', 301, 8], ['bat', 299, 8]]] }
    ],
    torches: [[34, 9], [57, 12], [86, 7], [119, 9], [134, 11], [171, 5], [200, 15], [235, 14], [257, 12], [292, 14]],
    cages: [[20, 8, 'triple'], [66, 12, 'wax'], [94, 7, 'flares'], [110, 10, 'wax'], [151, 9, 'pierce'], [173, 5, 'flares'], [224, 14, 'wax'], [243, 10, 'triple'], [268, 12, 'flares']],
    relics: [['pierce', 59, 12], ['triple', 162, 7], ['pierce', 238, 12], ['triple', 294, 14]],
    hints: [[4, 13, 'He never let anyone leave', 'He never let anyone leave'], [291, 299, 'The Warden is near', 'The Warden is near']],
    vigils: [[22, 8], [51, 11], [70, 12], [80, 9], [96, 7], [125, 9], [141, 11], [156, 11], [165, 11], [175, 5], [196, 13], [208, 15], [248, 14], [264, 12], [296, 14], [304, 14]],
    decor: [
      ['web', 0, 0, 2], ['wax', 6, 6], ['niche', 10, 0, 3], ['wax', 13, 6], ['column', 16, 8, 8], ['skulls', 25, 8], ['column', 29, 8, 8], ['chain', 31, 0, 5], ['wax', 36, 9], ['chain', 42, 0, 6], ['chain', 48, 0, 7], ['chain', 54, 0, 8],
      ['skulls', 63, 12], ['skulls', 67, 12], ['niche', 88, 1, 3], ['wax', 89, 7], ['niche', 95, 1, 3], ['chain', 103, 0, 5], ['chain', 108, 0, 6], ['chain', 113, 0, 5],
      ['coffin', 121, 9], ['skulls', 128, 9], ['column', 136, 11, 11], ['wax', 139, 11], ['niche', 143, 3, 3], ['column', 148, 11, 11], ['skulls', 150, 11], ['wax', 154, 11], ['column', 160, 11, 11],
      ['niche', 174, 0, 3], ['wax', 179, 5], ['skulls', 189, 9], ['skulls', 203, 15], ['wax', 211, 15], ['chain', 216, 0, 11], ['chain', 221, 0, 10], ['chain', 227, 0, 9], ['chain', 232, 0, 10],
      ['column', 236, 14, 13], ['coffin', 239, 14], ['niche', 243, 6, 3], ['skulls', 246, 14], ['column', 251, 14, 13], ['wax', 259, 12], ['niche', 263, 7, 3], ['wax', 266, 12],
      ['chain', 274, 0, 9], ['chain', 279, 0, 8], ['chain', 284, 0, 9], ['column', 293, 14, 13], ['niche', 299, 7, 3], ['column', 302, 14, 13], ['niche', 306, 7, 3], ['column', 311, 14, 13], ['column', 318, 14, 13]
    ]
  },
  {
    // boss: he stands at column x; crossing column `wake` drops the gate at column `gate` behind you
    id: 'crypt-boss', name: "The Warden's Hall", place: 'hall', world: 'The Crypt', w: 36, h: 14,
    start: [2, 10], exit: null, boss: { x: 32, gate: 14, wake: 17 },
    ground: [[0, 35, 10]], ceil: [], ledges: [[18, 8, 3], [24, 8, 3]],
    urns: [[4, 10], [12, 10, 'wax']], foes: [],
    torches: [[6, 10]], cages: [[9, 10, 'triple'], [11, 10, 'flares']], relics: [],
    hints: [[6, 15, 'Strike the heart when it opens', 'Strike the heart when it opens']],
    decor: [['column', 1, 10, 10], ['banner', 5, 3, 3], ['bones', 7, 10], ['column', 13, 10, 10], ['banner', 17, 2, 3], ['column', 21, 10, 10], ['bones', 23, 10], ['banner', 25, 2, 3], ['column', 28, 10, 10], ['chain', 23, 0, 4], ['bones', 27, 10], ['column', 35, 10, 10]]
  }
];
