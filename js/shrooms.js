/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The great mushrooms of the Caverns: whoever falls on the cap is thrown high up, always to the same height.
 * They are never solid: Candle runs past the stem, so he can not be stuck on one. Every mushroom with a wide, pale green cap does this;
 * the small amber ones are only to look at (js/places.js) and never look like these.
 *
 *   L.mushrooms  [[x, row], ...]   standing on the floor whose top is `row`
 */
'use strict';
const SHROOM = {
  half: 46,             // px from the middle to where the cap still throws him
  high: 30,             // px from the floor to the top of the cap
  up: 860               // px/s: about 5.7 tiles above the floor. The stages ask for 5 at most
};
let shrooms = [];

function setShrooms() { shrooms = (L.mushrooms || []).map(([c, r]) => ({ x: (c + 0.5) * T, y: r * T, k: 0 })); }
/* did his feet come down through the top of a cap in this step? */
function shroomUnder(x, y0, y1) { for (const m of shrooms) if (Math.abs(x - m.x) < SHROOM.half && y0 <= m.y - SHROOM.high + 0.5 && y1 >= m.y - SHROOM.high) return m; return null; }
function bounceOn(m) {
  P.y = m.y - SHROOM.high; P.vy = -SHROOM.up; P.cut = true;      // cut: letting go of Jump changes nothing, the height is always the same
  P.ground = false; P.coy = 0; P.buf = 0; P.squash = -0.4; m.k = 1;
  for (let i = 0; i < 14; i++) part(m.x + rnd(-40, 40), P.y - 2, rnd(-60, 60), rnd(-190, -50), rnd(0.4, 0.9), i % 3 ? '#a8f0c8' : '#e8fff0', rnd(1.8, 3.6));
  snd(170, 0.28, 'sine', 0.11, 560); snd(340, 0.2, 'triangle', 0.04, 1100);
}
function moveShrooms(dt) { for (const m of shrooms) m.k = Math.max(0, m.k - dt * 1.7); }

/* ---------- drawing ---------- */
const bend = m => m.k * Math.cos((1 - m.k) * 21);    // the cap swings after a throw
function drawShrooms(c, seen) { for (const m of shrooms) if (seen(m.x, 90)) Art.shroom(c, m.x, m.y, bend(m), now); }
function drawShroomSigns(c, seen) {                // above the darkness: the cap he can use
  for (const m of shrooms) if (seen(m.x, 90)) { const y = m.y - SHROOM.high + bend(m) * 9; c.strokeStyle = `rgba(168,240,200,${0.5 + 0.14 * Math.sin(now * 2.4 + m.x)})`; c.lineWidth = 2.4; c.beginPath(); c.moveTo(m.x - 43, y + 11); c.quadraticCurveTo(m.x, y - 9, m.x + 43, y + 11); c.stroke(); }
}
