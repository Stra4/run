/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The bridge of silk — the great moment of the Silk Nest. The torch at its foot lights it, and it burns away behind Candle.
 * She sits below it. Where the silk is about to be pierced it glows for `warn` seconds; then her legs come up through it.
 * The chase of stage 2 is a straight run. Here he reads which of the ropes glows, and changes height.
 *
 *   L.bridge  { x0, x1, at, y, ropes: [[x0, x1, row], ...], over: [[x0, x1, row], ...], strikes: [[at, x0, x1, row], ...] }
 *             ropes: the lowest way, solid like a floor · over: higher ropes, like planks · y: row of the abyss that swallows him
 *             a strike begins when he passes column `at` and takes the columns x0 to x1 of the rope at `row`
 * The fire never hurts him: it takes the silk away under his feet. Then he falls: 1 wax, and back to the torch, where the bridge is whole again.
 */
'use strict';
const SPAN = {
  warn: 0.95, up: 0.36, reach: 58,      // s of glow, s the legs stay, px above the silk that they hurt
  start: 400, speed: 198, cap: 390, catchUp: 330,      // the fire: px behind him at first, px/s (he runs at 215), never further behind than cap
  wake: 0.8,
  stuck: 0.9            // s at half speed after a hit, with silk around his feet: one is forgiven, many in a row are not
};
let bridge = null;

function setBridge() {                             // at the start of a stage: the silk of the bridge is no part of the painted stone
  const q = L.bridge; bridge = null; L.rope = null; if (!q) return; L.rope = new Map();
  for (const [a, b, r] of q.ropes) for (let c = a; c <= b; c++) L.rope.set(r * L.w + c, 1);
  for (const [a, b, r] of q.over) for (let c = a; c <= b; c++) L.rope.set(r * L.w + c, 2);
  bridge = { ...q, list: [] }; resetBridge();
}
function resetBridge() {                           // from resetMoments()
  if (!bridge) return; const past = P.check.x > bridge.x1 * T; Object.assign(bridge, { st: past ? 'done' : 'wait', t: 0, x: -1e4, px: -1e4, n: 0, eye: P.x, list: [] });
  L.burnt = past ? bridge.x1 + 1 : -1; if (past) bridge.x = bridge.px = 1e9;
}
const bridging = () => !!bridge && (bridge.st === 'wake' || bridge.st === 'run');

function moveBridge(dt) {
  const q = bridge; if (!q || q.st === 'done') return; q.t += dt; q.eye += (P.x + 40 - q.eye) * Math.min(1, dt * 3);
  if (q.st === 'wait') {
    if (P.warp <= 0 && P.x > q.at * T) { q.st = 'wake'; q.t = 0; q.x = q.px = P.x - SPAN.start; q.eye = P.x; kick(0.4); snd(66, 1.2, 'sawtooth', 0.08, 44); Sound.hiss(0.8, 0.14, 700); banner = { t: 'The silk burns', d: 'She is right below you', l: 1.6, ml: 1.6 }; }
    return;
  }
  if (q.st === 'wake') { if (q.t > SPAN.wake) q.st = 'run'; }
  else if (P.warp <= 0) q.x += (P.x - q.x > SPAN.cap ? SPAN.catchUp : SPAN.speed) * dt;
  if (Math.floor(q.t * 3) !== Math.floor((q.t - dt) * 3)) Sound.hiss(0.3, 0.05, 900 + (q.n * 170) % 600);
  const gone = Math.floor(q.x / T);
  if (gone !== L.burnt && gone >= q.x0) { L.burnt = gone; for (const [a, b, r] of [...q.ropes, ...q.over]) if (gone >= a && gone <= b) for (let i = 0; i < 5; i++) part((gone + Math.random()) * T, r * T + 6, rnd(-30, 30), rnd(-60, 60), rnd(0.5, 1), i % 2 ? '#ff8a3e' : '#cfc2dc', rnd(2, 5), 500); }
  while (P.warp <= 0 && q.n < q.strikes.length && P.x > q.strikes[q.n][0] * T) { const [, x0, x1, row] = q.strikes[q.n++]; q.list.push({ x0: x0 * T, x1: (x1 + 1) * T, y: row * T, row, t: 0, hit: false }); snd(240 + row * 20, 0.5, 'triangle', 0.05, 420); }
  for (const s of q.list) {
    const was = s.t; s.t += dt; if (was < SPAN.warn && Math.random() < dt * 60) part(rnd(s.x0, s.x1), s.y - 2, rnd(-10, 10), rnd(-70, -20), 0.4, '#ff9a6a', rnd(1.5, 3));
    if (was < SPAN.warn && s.t >= SPAN.warn) { kick(0.45); snd(90, 0.25, 'square', 0.09, 40); Sound.hiss(0.16, 0.12, 1700); for (let x = s.x0 + 20; x < s.x1; x += 40) puff(x, s.y, '#d8cde2', 3, 160); }
    if (s.t >= SPAN.warn && s.t < SPAN.warn + SPAN.up && P.warp <= 0 && P.x > s.x0 - 4 && P.x < s.x1 + 4 && P.y > s.y - SPAN.reach && P.y - tall() < s.y - 6) { if (P.inv <= 0) { P.stuck = SPAN.stuck; puff(P.x, P.y - 10, '#efeaf5', 14, 120); } hurt(1, P.x + 9); }
  }
  q.list = q.list.filter(s => s.t < SPAN.warn + SPAN.up + 0.45);
  if (P.warp <= 0 && P.x < (q.x1 + 1) * T && P.y > q.y * T) {        // the silk is gone, or he was: 1 wax, and the torch
    hurt(1); if (!P.out) { P.back = true; P.warp = 1.2; P.vx = P.vy = 0; banner = { t: 'The bridge is gone', d: 'Back to the torch', l: 1.8, ml: 1.8 }; } return;
  }
  if (P.ground && P.x > (q.x1 + 1.5) * T) { q.st = 'over'; }
  if (q.st === 'over') { q.x += 500 * dt; if (q.x > (q.x1 + 1) * T + 60) { q.st = 'done'; q.list = []; L.burnt = q.x1 + 1; snd(60, 1.1, 'sine', 0.12, 34); kick(0.4); } }
}

/* ---------- drawing ---------- */
function drawBridge(c, cx, seen, a) {              // under the dark: her shape, her legs, then the ropes in front of them
  const q = bridge; if (!q || q.st === 'done' || cx > (q.x1 + 14) * T || cx + VW < (q.x0 - 2) * T) return;
  const live = q.st !== 'wait', k = live ? lim(q.t / 0.8, 0, 1) : 0; if (k) Art.brood(c, q.eye, (q.y - 3) * T + (1 - k) * 200, 4, q.t * 1.4);
  for (const s of q.list) for (let i = 0, n = Math.max(2, Math.round((s.x1 - s.x0) / 66)); i < n; i++) {
    const x = s.x0 + (i + 0.5) * (s.x1 - s.x0) / n, u = s.t < SPAN.warn ? 0.34 * s.t / SPAN.warn + 0.02 * Math.sin(s.t * 40 + i) : s.t < SPAN.warn + SPAN.up ? 1 : lim(1 - (s.t - SPAN.warn - SPAN.up) / 0.4, 0, 1); Art.broodLeg(c, x, (q.y + 2) * T, mix((q.y - 0.4) * T, s.y - SPAN.reach, u), i % 2 ? 1 : -1);
  }
  const x0 = Math.max(0, Math.floor(cx / T) - 1), x1 = Math.ceil((cx + VW) / T), at = (x, y) => x < L.burnt ? 0 : L.rope.has(y * L.w + x) ? 2 : L.tile(x, y) ? 2 : 0;
  for (const list of [q.over, q.ropes]) for (const [a0, b0, r] of list) for (let x = Math.max(x0, a0, L.burnt + (live ? 0 : 1)); x <= Math.min(x1, b0); x++) { const hot = q.list.some(s => s.row === r && s.t < SPAN.warn && x * T >= s.x0 && x * T < s.x1); Art.silkPlank(c, at, x, r, x * T, r * T + (hot ? Math.sin(now * 60 + x) * 1.6 : 0)); }
  for (const [a0, b0, r] of q.over) for (const x of [a0, (a0 + b0 + 1) / 2, b0 + 1]) if (x >= L.burnt && seen(x * T, 200)) { c.strokeStyle = 'rgba(206,194,220,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x * T, r * T + 2); c.lineTo(x * T + (x % 2 ? 40 : -40), 0); c.stroke(); }      // what it hangs from
}
function drawBridgeSigns(c, seen, a) {             // above the dark
  const q = bridge; if (!q || q.st === 'done' || q.st === 'wait') return; const k = lim(q.t / 0.8, 0, 1); Art.broodEyes(c, q.eye, (q.y - 3) * T + (1 - k) * 200, 4, k);
  for (const s of q.list) {
    if (s.t < SPAN.warn) { const u = s.t / SPAN.warn, p = 0.5 + 0.5 * Math.sin(now * (14 + 14 * u)), g = c.createLinearGradient(0, s.y - 46, 0, s.y + 6); g.addColorStop(0, 'rgba(255,70,50,0)'); g.addColorStop(1, `rgba(255,80,50,${0.2 + 0.3 * u})`); c.fillStyle = g; c.fillRect(s.x0, s.y - 46, s.x1 - s.x0, 52); c.fillStyle = `rgba(255,120,70,${0.6 + 0.4 * p})`; c.fillRect(s.x0, s.y - 2, s.x1 - s.x0, 7); c.fillStyle = '#ffd2a0'; c.fillRect(s.x0, s.y - 2, s.x1 - s.x0, 2.5);
      for (let x = s.x0 + 34; x < s.x1; x += 66) { const y = s.y - 16 - Math.abs(Math.sin(now * 12)) * 6; c.fillStyle = '#ff6a4a'; c.beginPath(); c.moveTo(x, y - 11); c.lineTo(x - 9, y + 3); c.lineTo(x + 9, y + 3); c.fill(); } }
    else if (s.t < SPAN.warn + SPAN.up) for (let i = 0, n = Math.max(2, Math.round((s.x1 - s.x0) / 66)); i < n; i++) { c.globalAlpha = 0.55; Art.broodLeg(c, s.x0 + (i + 0.5) * (s.x1 - s.x0) / n, s.y + 6, s.y - SPAN.reach, i % 2 ? 1 : -1); c.globalAlpha = 1; }
  }
  const e = mix(q.px, q.x, a), list = []; for (const [a0, b0, r] of [...q.ropes, ...q.over]) for (let i = 0; i < 4; i++) { const x = e + 30 - i * 26; if (x > a0 * T - 10 && x < (b0 + 1) * T && seen(x)) list.push([x, r * T + 12, 1 - i * 0.22, r * 5 + i]); } if (list.length) Art.blaze(c, list, now);
}
function bridgeHoles(hole, cx, cy) {
  const q = bridge; if (!q || q.st === 'done') return; if (q.st === 'wait') return;
  for (const r of [q.ropes[0][2], q.over[0][2]]) hole(q.x - cx, r * T - cy, 190, 0.95); hole(q.eye - cx, (q.y - 3) * T - cy, 330, 0.7); hole(P.x + 200 - cx, P.y - 20 - cy, 330, 0.6);
  for (const s of q.list) hole((s.x0 + s.x1) / 2 - cx, s.y - 20 - cy, (s.x1 - s.x0) * 0.62, 0.85);
}
