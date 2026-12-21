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
 *   signs   [x, row, text, touchText]   carved on the wall, readable in the dark
 *   decor   [kind, x, row, size]
 *
 * What Candle can do (tests/level.js checks every level against it):
 *   jump up 2 tiles comfortably, never ask for 3 · cross 3 empty tiles (2 when landing higher).
 */
window.LEVELS = [
  {
    id: 'crypt-1', name: 'The Broken Stairs', world: 'The Crypt', w: 324, h: 14,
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
    signs: [
      [6, 8, 'A D  or  ← →  to run', 'Left pad to run'],
      [12, 6, 'Space to jump', 'Jump button'],
      [20, 7, 'Hold J to throw sparks', 'Hold Fire to throw sparks'],
      [28, 7, 'Hold ↑ to aim up', 'Push the pad up to aim up'],
      [35, 6, 'Free the caged candles', 'Free the caged candles'],
      [54, 4, 'K throws a flare', 'Flare button throws a flare'],
      [75, 8, 'Jump over the beetles', 'Jump over the beetles'],
      [66, 5, 'Aim ↑ + → for diagonals', 'Push the pad diagonally'],
      [136, 2, 'In the air, ↓ aims down', 'In the air, pad down aims down'],
      [276, 6, '↓ + Space drops through planks', 'Pad down + Jump drops through planks']
    ],
    decor: [
      ['grave', 8, 10], ['bones', 11, 10], ['banner', 15, 4, 3], ['web', 0, 0, 2], ['coffin', 27, 10], ['chain', 32, 0, 5],
      ['grave', 37, 9], ['banner', 44, 2, 3], ['bones', 54, 7], ['grave', 56, 7],
      ['column', 64, 10, 10], ['banner', 70, 3, 3], ['coffin', 77, 10], ['column', 84, 10, 10], ['bones', 89, 10], ['chain', 82, 0, 4], ['column', 94, 10, 10],
      ['grave', 99, 10], ['chain', 103, 0, 5], ['bones', 106, 9], ['coffin', 112, 10], ['web', 123, 0, 2], ['bones', 118, 10], ['grave', 125, 10],
      ['banner', 138, 0, 3], ['grave', 143, 6], ['column', 151, 10, 8], ['coffin', 153, 10], ['bones', 158, 10],
      ['chain', 164, 0, 6], ['chain', 170, 0, 4], ['chain', 176, 0, 5], ['chain', 183, 0, 6],
      ['column', 189, 10, 10], ['grave', 194, 10], ['banner', 206, 1, 3], ['bones', 209, 7], ['coffin', 213, 7], ['grave', 218, 7], ['banner', 223, 2, 3], ['chain', 229, 0, 4], ['bones', 238, 8], ['bones', 243, 10], ['coffin', 247, 10], ['bones', 251, 10], ['web', 253, 0, 2], ['column', 261, 10, 10], ['grave', 266, 10],
      ['column', 271, 10, 10], ['grave', 279, 10], ['banner', 287, 3, 3], ['coffin', 297, 8], ['column', 302, 10, 10], ['bones', 308, 10], ['column', 316, 10, 10], ['column', 322, 10, 10]
    ]
  }
];
