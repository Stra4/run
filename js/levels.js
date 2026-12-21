/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Levels — designed by hand, never random. All numbers are tiles (48 px); row 0 is the top.
 *
 *   ground  [x0, x1, top]        solid floor from column x0 to x1 (inclusive), down to the bottom. Gaps are pits.
 *   ceil    [x0, x1, bottom]     solid ceiling from row 0 to `bottom` (inclusive)
 *   ledges  [x, row, width]      wooden planks: jump up through them, Down + Jump to drop
 *   urns    [x, row]             breakable, standing on the floor whose top is `row`
 *   signs   [x, row, text, touchText]   carved on the wall, readable in the dark
 *   decor   [kind, x, row, size]
 *
 * What Candle can do (tests/level.js checks every level against it):
 *   jump up 2 tiles comfortably, never ask for 3 · cross 3 empty tiles (2 when landing higher).
 */
window.LEVELS = [
  {
    id: 'crypt-1', name: 'The Broken Stairs', world: 'The Crypt', w: 240, h: 14,
    start: [3, 10], exit: 235,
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
      // 7. the last hall
      [186, 200, 10], [201, 204, 9], [205, 208, 8], [211, 216, 8], [217, 239, 10]
    ],
    ceil: [[113, 122, 7]],
    ledges: [
      [45, 5, 4],
      [66, 8, 4], [72, 6, 5], [79, 8, 4], [85, 6, 5],
      [131, 8, 2], [126, 6, 4], [131, 4, 3],
      [161, 10, 5], [167, 9, 3], [172, 8, 3], [177, 9, 3], [182, 10, 4],
      [191, 8, 4], [221, 8, 4], [226, 6, 4]
    ],
    urns: [
      [16, 9], [21, 10], [29, 10], [30, 10], [33, 10], [41, 8], [47, 5], [49, 7], [57, 7],
      [68, 8], [74, 6], [75, 6], [81, 8], [87, 6], [71, 10], [78, 10], [92, 10], [93, 10],
      [100, 10], [106, 9], [116, 10], [120, 10], [128, 6], [137, 4], [139, 4], [147, 8], [155, 10],
      [173, 8], [188, 10], [193, 8], [197, 10], [207, 8], [214, 8], [223, 8], [228, 6], [229, 6], [231, 10]
    ],
    signs: [
      [6, 8, 'A D  or  ← →  to run', 'Left pad to run'],
      [12, 6, 'Space to jump', 'Jump button'],
      [20, 7, 'Hold J to throw sparks', 'Hold Fire to throw sparks'],
      [46, 3, 'Hold ↑ to aim up', 'Push the pad up to aim up'],
      [66, 5, 'Aim ↑ + → for diagonals', 'Push the pad diagonally'],
      [136, 2, 'In the air, ↓ aims down', 'In the air, pad down aims down'],
      [192, 6, '↓ + Space drops through planks', 'Pad down + Jump drops through planks']
    ],
    decor: [
      ['grave', 8, 10], ['bones', 11, 10], ['banner', 15, 4, 3], ['web', 0, 0, 2], ['coffin', 27, 10], ['chain', 32, 0, 5],
      ['grave', 37, 9], ['banner', 44, 2, 3], ['bones', 54, 7], ['grave', 56, 7],
      ['column', 64, 10, 10], ['banner', 70, 3, 3], ['coffin', 77, 10], ['column', 84, 10, 10], ['bones', 89, 10], ['chain', 82, 0, 4], ['column', 94, 10, 10],
      ['grave', 99, 10], ['chain', 103, 0, 5], ['bones', 106, 9], ['coffin', 112, 10], ['web', 123, 0, 2], ['bones', 118, 10], ['grave', 125, 10],
      ['banner', 138, 0, 3], ['grave', 143, 6], ['column', 151, 10, 8], ['coffin', 153, 10], ['bones', 158, 10],
      ['chain', 164, 0, 6], ['chain', 170, 0, 4], ['chain', 176, 0, 5], ['chain', 183, 0, 6],
      ['column', 187, 10, 10], ['grave', 195, 10], ['banner', 203, 3, 3], ['coffin', 213, 8], ['column', 218, 10, 10], ['bones', 224, 10], ['column', 232, 10, 10], ['column', 238, 10, 10]
    ]
  }
];
