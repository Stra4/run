/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The Great Snuffer — the end of stage 1. In Candle Crypt the Snuffers put out your torches; this one has grown fat on it.
 * His hall has four burning torches. He runs from one to the next and takes their light: the hall gets darker, but he glows.
 *   glowing   every spark counts in full
 *   dark      his brass cap stops whatever comes from the front; from behind he takes half
 * Sparks light the torches again, so that he comes back for them. His steps follow a fixed list (`order`), nothing is random:
 *   steal   runs to the next burning torch and puts it out. Never hurts
 *   leap    crouches; the mark follows you, stops (turns bright); he comes down on it, cap first
 *   dash    lowers the cap; a line on the floor shows his way; he runs it to the wall and is dizzy, his back to you. Jump over him
 * 0.9 s of warning or more, drawn above the darkness. At half health he rests less, strikes twice in a row,
 * and leaps to where you are running (the mark goes ahead of you): stop or turn around.
 */
'use strict';
const SNUFFER = {
  hp: 90, turn: 0.5, half: 34, tall: 104, speed: 285, snuff: 0.55, glow: 3.4, back: 0.35, relic: { triple: 0.38, pierce: 0.53, bounce: 0.62, blaze: 0.52, pal: 0.12 }, flare: 6, scorch: 2.5,
  1: { rest: 0.75, leap: 1.15, dash: 1.1, order: ['steal', 'leap', 'steal', 'dash'] },
  2: { rest: 0.5, leap: 1.0, dash: 0.95, order: ['steal', 'leap', 'leap', 'steal', 'dash', 'dash'] },
  lock: 0.35, lead: 0.85, air: 0.75, high: 200, reach: 62, above: 140, run: 540, low: 74, stuck: 1.0, dizzy: 1.5, wake: 2.0, die: 2.6
};
const LAMPS = [1, 3, 0, 2];                        // the order in which he goes for them
let G = null;                                      // the Great Snuffer, or null

function makeSnuffer() {
  const q = L.snuffer; if (!q) return null; const x = (q.x0 + q.x1 + 1) / 2 * T, y = q.y * T;
  return { x, y: y - 460, px: x, py: y - 460, floor: y, lo: (q.x0 + 1) * T + 44, hi: q.x1 * T - 44, hp: SNUFFER.hp, st: 'sleep', t: 0, n: 0, at: -1, phase: 1, face: -1, glow: 0, hot: 0, scorch: 0, clock: 0, k: 0, tx: x, blocked: 0,
    cap: { x, y, px: x, py: y, a: Math.PI / 2 }, lamps: q.lamps.map(c => ({ x: (c + 0.5) * T, y, lit: true })) };
}
const snufferUp = () => !!G && G.st !== 'sleep' && G.st !== 'gone';
const snufferFights = () => snufferUp() && G.st !== 'wake' && G.st !== 'die';
function snuffGo(st) { G.st = st; G.t = 0; if (st === 'crouch') snuffAim(); }
function snuffAim() { const B = SNUFFER; G.tx = lim(P.x + (G.phase === 2 ? P.vx * B.lead : 0), G.lo, G.hi); }     // the mark on the floor: right from its first moment

function snufferNext() {
  const C = SNUFFER[G.phase];
  for (let i = 0; i < C.order.length; i++) {
    const a = C.order[G.n++ % C.order.length];
    if (a === 'leap') { snuffGo('crouch'); snd(120, 0.7, 'sawtooth', 0.05, 300); return; }
    if (a === 'dash') { snuffGo('aim'); G.face = P.x < G.x ? -1 : 1; snd(200, 0.8, 'sawtooth', 0.05, 90); return; }
    for (let j = 1; j <= 4; j++) { const q = LAMPS[(G.at + j) % 4]; if (G.lamps[q].lit) { G.at = (G.at + j) % 4; G.goal = G.lamps[q]; snuffGo('steal'); return; } }   // no light left to take: on to the next step
  }
}
function moveSnuffer(dt) {
  if (!G) return; const B = SNUFFER, C = B[G.phase], away = P.warp > 0;
  G.t += dt; G.clock += dt; G.hot -= dt; G.scorch -= dt; G.k = lim(G.k + (snufferUp() ? 6 : -3) * dt, 0, 1);
  if (G.st === 'sleep') {
    if (!away && P.x > (L.snuffer.x0 + 3.5) * T) {
      snuffGo('wake'); L.bars = [L.snuffer.x0, L.snuffer.x1]; kick(0.5); snd(70, 0.7, 'sawtooth', 0.08, 40); Sound.hiss(0.3, 0.14, 500);
      banner = { t: 'The Great Snuffer', d: 'He takes the light from everything', l: 2.2, ml: 2.2 };
    }
    return;
  }
  if (G.st === 'gone') return;
  G.glow = Math.max(0, G.glow - dt); if (!['steal', 'snuff', 'air', 'aim', 'dash', 'dizzy'].includes(G.st)) G.face = P.x < G.x ? -1 : 1;
  if (G.glow > 0 && Math.random() < dt * 26) part(G.x + rnd(-26, 26), G.y - rnd(20, 100), rnd(-10, 10), rnd(-80, -30), rnd(0.4, 0.8), '#ffcf5a', rnd(2, 4));

  if (G.st === 'wake') {                           // comes down from above
    const y0 = G.y; G.y = Math.min(G.floor, G.floor - 460 + 1500 * G.t * G.t); if (y0 < G.floor && G.y === G.floor) { kick(0.8); dust(G.x, G.floor, 16); snd(60, 0.4, 'square', 0.1, 30); }
    if (G.t > B.wake) snuffGo('rest');
  } else if (G.st === 'rest') { if (!away && G.t > C.rest) snufferNext(); }
  else if (G.st === 'steal') {
    const q = G.goal, dx = q.x - G.x; if (!q.lit) snuffGo('rest'); G.face = Math.sign(dx) || 1; if (Math.floor(G.t * 9) !== Math.floor((G.t - dt) * 9)) { dust(G.x, G.floor, 1); snd(90, 0.05, 'triangle', 0.03); }
    if (Math.abs(dx) > 40) G.x += G.face * B.speed * dt; else if (q.lit) snuffGo('snuff');
  } else if (G.st === 'snuff') {
    if (G.goal.lit && G.t > 0.35) { G.goal.lit = false; G.glow = B.glow; puff(G.goal.x, G.goal.y - 96, '#8a8090', 14); puff(G.goal.x, G.goal.y - 96, '#ffb12e', 10); snd(420, 0.5, 'triangle', 0.05, 110); Sound.hiss(0.3, 0.1, 2200); }
    if (G.t > B.snuff) snuffGo('rest');
  } else if (G.st === 'crouch') {
    if (G.t < C.leap - B.lock) snuffAim();
    if (away) snuffGo('rest'); else if (G.t >= C.leap) { G.from = G.x; snuffGo('air'); snd(240, 0.5, 'triangle', 0.06, 620); dust(G.x, G.floor, 10); }
  } else if (G.st === 'air') {
    const u = Math.min(1, G.t / B.air); G.x = G.from + (G.tx - G.from) * u; G.y = G.floor - 4 * B.high * u * (1 - u);
    if (u >= 1) {
      G.y = G.floor; snuffGo('stuck'); kick(0.7); hitStop = Math.max(hitStop, 0.04); snd(65, 0.45, 'square', 0.1, 30); Sound.hiss(0.3, 0.14, 500); dust(G.x - 40, G.floor, 9, -1); dust(G.x + 40, G.floor, 9, 1);
      if (Math.abs(P.x - G.x) < B.reach && P.y > G.floor - B.above) hurt(1, G.x + (P.x <= G.x ? 1 : -1)); crushPals(G.x, G.floor, B.reach);
    }
  } else if (G.st === 'stuck') { if (G.t > B.stuck) snuffGo('rest'); }
  else if (G.st === 'aim') { if (away) snuffGo('rest'); else if (G.t >= C.dash) { snuffGo('dash'); snd(110, 0.7, 'sawtooth', 0.08, 220); } }
  else if (G.st === 'dash') {
    G.x += G.face * B.run * dt; if (Math.random() < dt * 40) dust(G.x - G.face * 30, G.floor, 1, -G.face);
    if (Math.abs(P.x - G.x - G.face * 14) < 46 && P.y > G.floor - B.low) hurt(1, G.x);
    if (G.x < G.lo || G.x > G.hi) { G.x = lim(G.x, G.lo, G.hi); snuffGo('dizzy'); kick(0.6); snd(75, 0.35, 'square', 0.09, 32); Sound.hiss(0.2, 0.12, 600); dust(G.x + G.face * 30, G.floor, 10, -G.face); }
  } else if (G.st === 'dizzy') { if (G.t > B.dizzy) snuffGo('rest'); }
  else if (G.st === 'die') {                       // all the light he took comes out again
    G.y += (G.floor - G.y) * Math.min(1, dt * 9); G.glow = 1;
    if (Math.random() < dt * 60) { const a = rnd(0, 6.28), s = rnd(120, 460); part(G.x, G.y - 60, Math.cos(a) * s, Math.sin(a) * s, rnd(0.5, 1.1), ['#fff2c0', '#ffcf5a', '#ff8a3e'][Math.floor(rnd(0, 3))], rnd(2, 5)); }
    G.lamps.forEach((q, i) => { if (!q.lit && G.t > 0.5 + i * 0.3) relight(q); });
    if (G.t > B.die) { snuffGo('gone'); L.bars = []; kick(0.9); puff(G.x, G.y - 50, '#4a4048', 26, 260); puff(G.x, G.y - 50, '#ffb12e', 26, 320); snd(392, 0.9, 'triangle', 0.07, 784); snd(523, 1.1, 'triangle', 0.05, 1046); Sound.hiss(0.5, 0.2, 700); drop('wax', G.x - 30, G.floor - 60); drop('flares', G.x + 30, G.floor - 60); }
  }
  // the cap follows his hands
  const K = G.cap, f = G.face, side = f > 0 ? 0 : Math.PI; let to = [G.x + f * 46, G.y - 46, side];
  if (G.st === 'snuff') to = [G.goal.x, G.floor - 104 - Math.max(0, 0.35 - G.t) * 90, Math.PI / 2]; else if (G.st === 'crouch') to = [G.x, G.y - 128, Math.PI / 2]; else if (G.st === 'air' || G.st === 'stuck' || G.st === 'wake') to = [G.x, G.y - 30, Math.PI / 2];
  else if (G.st === 'aim') to = [G.x + f * 24, G.y - 34, side]; else if (G.st === 'dash') to = [G.x + f * 50, G.y - 32, side]; else if (G.st === 'dizzy') to = [G.x + f * 34, G.y - 30, side + f * 0.5]; else if (G.st === 'die') to = [G.x + f * 30, G.y - 120, -Math.PI / 2];
  const e = Math.min(1, dt * (G.st === 'air' || G.st === 'dash' || G.st === 'wake' ? 30 : 12)); K.x += (to[0] - K.x) * e; K.y += (to[1] - K.y) * e; K.a += (to[2] - K.a) * e;
}
function relight(q) { q.lit = true; puff(q.x, q.y - 92, '#ffb12e', 16, 180); snd(520, 0.25, 'triangle', 0.05, 900); Sound.hiss(0.2, 0.06, 1800); }

/* is this point on his body? */
const snufferPart = (x, y, r) => snufferFights() && Math.abs(x - G.x) < SNUFFER.half + r && y > G.y - SNUFFER.tall - r && y < G.y + r;
function shotAtSnuffer(b) {                        // true if the spark is used up
  if (G.st !== 'sleep' && G.st !== 'die') for (const q of G.lamps) if (!q.lit && Math.abs(b.x - q.x) < 20 + b.r && b.y > q.y - 122 && b.y < q.y - 60) { relight(q); return b.k !== 'pierce'; }
  if (!snufferPart(b.x, b.y, b.r)) return false;
  const front = b.vx * G.face < 60;
  if (G.glow <= 0 && front) {
    puff(b.x, b.y, '#e6c878', 3); snd(1900, 0.05, 'square', 0.014, 1600);
    if (++G.blocked % 14 === 8 && G.lamps.some(q => !q.lit)) say(G.x, G.y - 150, 'Light a torch!', '#ffcf5a'); return true;
  }
  hitSnuffer(b.dmg * (SNUFFER.relic[b.k] || 1) * (G.glow > 0 ? 1 : SNUFFER.back), b); return true;
}
function blastSnuffer(x, y) {
  for (const q of G.lamps) if (!q.lit && Math.hypot(q.x - x, q.y - 90 - y) < FEEL.flareRadius) relight(q);
  if (snufferPart(x, y, 46)) { const full = G.glow > 0 && G.scorch <= 0; if (full) G.scorch = SNUFFER.scorch; hitSnuffer(full ? SNUFFER.flare : 1.5, { x, y }); }
}
function hitSnuffer(n, b) {
  if (!snufferFights() || P.warp > 0) return;
  G.hp -= n; G.hot = 0.07; puff(b.x, b.y, '#ffcf5a', 5); snd(300, 0.07, 'square', 0.03, 170); hitStop = Math.max(hitStop, 0.01);
  if (G.phase === 1 && G.hp <= SNUFFER.hp * SNUFFER.turn) { G.phase = 2; G.n = 0; kick(0.4); snd(260, 0.6, 'sawtooth', 0.06, 90); }
  if (G.hp <= 0) { G.hp = 0; snuffGo('die'); score.foes++; kick(0.9); hitStop = Math.max(hitStop, 0.12); snd(180, 1.2, 'sawtooth', 0.09, 50); eb = []; }
}
const flood = () => !G ? 0 : G.st === 'die' ? lim((G.t - 0.4) / 1.8, 0, 1) : G.st === 'gone' ? 1 : 0;      // how much of the light is free again
function snufferHoles(hole, cx, cy, a) {
  const x = mix(G.px, G.x, a), y = mix(G.py, G.y, a);
  for (const q of G.lamps) hole(q.x - cx, q.y - 92 - cy, q.lit ? 290 + Math.sin(now * 7 + q.x) * 6 : 40, q.lit ? 0.95 : 0.6);
  if (snufferUp()) hole(x - cx, y - 60 - cy, G.glow > 0 ? 210 : 120, G.glow > 0 ? 0.9 : 0.5);
  const f = flood(); if (f) hole((L.snuffer.x0 + L.snuffer.x1 + 1) / 2 * T - cx, G.floor - 120 - cy, 200 + 900 * f, 0.95 * f);
}
