/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Hard mode: opens when the game has been finished once. The stages are the same; the bosses rest less, strike faster and rage sooner,
 * and a torch gives back less wax. Nobody has more health, and every warning is still 0.9 s or longer.
 * Everything that differs stands in HARD: the same names as in the tables of the game, whose numbers it replaces while hard mode is on.
 * It has flames, times and a bookmark of its own.
 */
'use strict';
const HARD = {
  feel: { torchWax: 1 },
  warden: { turn: 0.67, stuck: 1.05, heat: { after: 0.9 }, 1: { rest: 0.95, slam: 1.0, waves: 2, waveV: 315, stones: 5 }, 2: { rest: 0.75, slam: 0.9, quake: 0.9, waveV: 345, stones: 6 } },
  snuffer: { turn: 0.67, speed: 345, glow: 2.9, run: 620, dizzy: 1.2, 1: { rest: 0.5, leap: 1.0, dash: 0.95 }, 2: { rest: 0.3, leap: 0.9, dash: 0.9 } },
  great: { wave: 285, lead: 0.6, 3: { crouch: 1.0, swell: 1.0, open: 1.7, rest: 0.35 }, 2: { crouch: 0.95, swell: 0.95, open: 1.4, rest: 0.25 }, 1: { crouch: 0.9, swell: 0.9, open: 1.25, rest: 0.15 } },
  mother: { turn: 0.67, egg: 2.6, 1: { fan: 0.92, dash: 0.92, brood: 0.92, balls: 7, shot: 245, speed: 620, bare: 2.1, down: 2.6, climb: 0.95, cool: 0.25 }, 2: { fan: 0.9, dash: 0.9, brood: 0.9, shot: 285, speed: 640, open: 1.75, cool: 0.15 } }
};
let hard = false, plain = null;                    // plain: the numbers of the ordinary game, kept from the first call
const hardTables = () => ({ feel: FEEL, warden: WARDEN, snuffer: SNUFFER, great: GREAT, mother: MOTHER });
function laid(over, under) { for (const k in over) if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k])) laid(over[k], under[k]); else under[k] = over[k]; }
function setHard(on) {
  const all = hardTables(); if (!plain) plain = JSON.parse(JSON.stringify(all));
  laid(plain, all); if (on) laid(HARD, all); hard = !!on;
}
const hardOpen = () => ALL_STAGES || !!Save.get('hard');
/* what is saved for a stage, and the bookmark, are kept apart */
const keyOf = id => id + (hard ? '!' : ''), markKey = () => hard ? 'hardMark' : 'mark';
