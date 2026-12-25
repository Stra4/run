/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The Great Blob — the end of the Rootway. All the wax that ever ran down here, in one piece: 1 -> 2 -> 4.
 * A hard cold crust covers every piece. It cracks when a piece has struck, and the soft wax inside glows:
 *   open      every spark counts in full
 *   crust     only a little gets through
 * So: get out of the way first, strike afterwards. The attacks follow a fixed list (`order`), the pieces take turns, nothing is random:
 *   leap    sinks down; the mark follows you, stops (turns bright); it comes down on it. Run out of the mark
 *   wave    swells up, bursts down: molten wax runs along the floor to both sides. Jump over it
 * 0.9 s of warning or more, drawn above the darkness. Only one piece strikes at a time, so the small ones never all leap together.
 */
'use strict';
const GREAT = {
  3: { hp: 48, r: 72, crouch: 1.25, swell: 1.25, air: 0.85, high: 210, reach: 84, open: 2.1, rest: 0.55 },
  2: { hp: 25, r: 48, crouch: 1.1, swell: 1.1, air: 0.75, high: 170, reach: 60, open: 1.7, rest: 0.4 },
  1: { hp: 13, r: 30, crouch: 0.95, swell: 0.95, air: 0.65, high: 130, reach: 42, open: 1.45, rest: 0.25 },
  order: { 3: ['leap', 'wave', 'leap', 'leap', 'wave'], 2: ['leap', 'leap', 'wave', 'leap', 'wave'], 1: ['leap', 'leap', 'leap', 'wave'] },
  lock: 0.35, lead: 0.4, crust: 0.15, relic: { triple: 0.5, pierce: 0.55, bounce: 0.65, blaze: 0.55, pal: 0.15 }, flare: 5, scorch: 2.5,
  wave: 235, low: 26, above: 120, born: 0.7, throw: 150, room: 80, wake: 2.0, die: 2.4,
  // on its way up a piece hurts nobody either: only where the mark is, coming down
  soft: 1.0             // s: a half that has just landed hurts nobody it touches, so there is time to step away
};
let GB = null;                                     // the Great Blob, or null

const greatAll = n => n === 1 ? GREAT[1].hp : GREAT[n].hp + 2 * greatAll(n - 1), GREAT_HP = greatAll(3);
function makeGreat() {
  const q = L.great; if (!q) return null; const x = (q.x0 + q.x1 + 1) / 2 * T + 200;
  return { floor: q.y * T, lo: (q.x0 + 1) * T, hi: q.x1 * T, st: 'sleep', t: 0, n: 0, turn: 0, cool: 0, phase: 1, hp: GREAT_HP, k: 0, waves: [], parts: [greatPart(3, x, q.y * T - 620)] };
}
const greatPart = (size, x, y) => ({ size, x, y, px: x, py: y, hp: GREAT[size].hp, st: 'idle', t: 0, tx: x, from: x, to: x, hot: 0, scorch: 0, soft: 0, clock: size + x * 0.01, face: -1, crack: 0 });
const greatUp = () => !!GB && GB.st !== 'sleep' && GB.st !== 'gone';
const greatFights = () => greatUp() && GB.st === 'fight';
const greatIn = (x, r) => lim(x, GB.lo + r + 4, GB.hi - r - 4);
const greatBusy = q => q.st === 'crouch' || q.st === 'air' || q.st === 'swell';
function greatAim(q) { q.tx = greatIn(P.x + (GB.phase === 2 ? P.vx * GREAT.lead : 0), GREAT[q.size].r); q.face = q.tx < q.x ? -1 : 1; }      // the mark: right from its first moment

function greatNext() {                             // whose turn is it, and what does it do?
  const all = GB.parts; for (let i = 0; i < all.length; i++) {
    const q = all[(GB.turn + i) % all.length]; if (q.st !== 'idle') continue;
    GB.turn = (GB.turn + i + 1) % all.length; const o = GREAT.order[q.size], a = o[GB.n++ % o.length]; q.t = 0;
    if (a === 'leap') { q.st = 'crouch'; greatAim(q); snd(110, 0.7, 'sine', 0.09, 60); } else { q.st = 'swell'; snd(70, 0.9, 'sine', 0.1, 190); } return;
  }
}
function moveGreat(dt) {
  if (!GB) return; const B = GREAT, away = P.warp > 0; GB.t += dt; GB.k = lim(GB.k + (greatUp() ? 6 : -3) * dt, 0, 1);
  if (GB.st === 'sleep') {
    if (!away && P.x > (L.great.x0 + 3.5) * T) { GB.st = 'wake'; GB.t = 0; L.bars = [L.great.x0, L.great.x1]; kick(0.5); snd(60, 0.8, 'sine', 0.12, 30); Sound.hiss(0.4, 0.12, 400); banner = { t: 'The Great Blob', d: 'All the wax that ever ran down here', l: 2.2, ml: 2.2 }; }
    return;
  }
  if (GB.st === 'gone') return;
  for (const q of GB.parts) { q.clock += dt; q.hot -= dt; q.scorch -= dt; q.soft -= dt; q.crack = lim(q.crack + (q.st === 'open' ? 7 : -5) * dt, 0, 1); }
  if (GB.st === 'wake') {                          // all of it comes down from above
    const q = GB.parts[0], y0 = q.y; q.y = Math.min(GB.floor, GB.floor - 620 + 1500 * GB.t * GB.t); if (y0 < GB.floor && q.y === GB.floor) { kick(0.9); splat(q.x, 34, 1); snd(50, 0.6, 'square', 0.12, 24); }
    if (GB.t > B.wake) { GB.st = 'fight'; GB.cool = 0.2; } return;
  }
  if (GB.st === 'die') {
    if (Math.random() < dt * 50) { const a = rnd(3.4, 6), s = rnd(120, 420); part(rnd(GB.lo, GB.hi), GB.floor - 6, Math.cos(a) * 40, Math.sin(a) * s, rnd(0.5, 1.1), ['#fff2c0', '#ffcf5a', '#ff8a3e'][Math.floor(rnd(0, 3))], rnd(2, 5), 300); }
    if (GB.t > B.die) { GB.st = 'gone'; L.bars = []; snd(392, 0.9, 'triangle', 0.07, 784); snd(523, 1.1, 'triangle', 0.05, 1046); drop('wax', GB.last - 30, GB.floor - 60); drop('flares', GB.last + 30, GB.floor - 60); } return;
  }
  if (!GB.parts.some(greatBusy) && !away && (GB.cool -= dt) <= 0) greatNext();
  for (const q of GB.parts) {
    const F = B[q.size]; q.t += dt; if (!greatBusy(q)) q.face = P.x < q.x ? -1 : 1;
    if (q.st === 'born') {                         // half of a larger one, thrown aside
      const u = Math.min(1, q.t / B.born); q.x = q.from + (q.to - q.from) * u; q.y = GB.floor - 4 * 90 * u * (1 - u); if (u >= 1) { q.st = 'idle'; q.t = 0; q.soft = B.soft; splat(q.x, 8, 0.2); }
    } else if (q.st === 'crouch') {
      if (away) { q.st = 'idle'; continue; } if (q.t < F.crouch - B.lock) greatAim(q);
      if (q.t >= F.crouch) { q.st = 'air'; q.t = 0; q.from = q.x; snd(130, 0.5, 'sine', 0.1, 420); dust(q.x, GB.floor, 10); }
    } else if (q.st === 'air') {
      const u = Math.min(1, q.t / F.air); q.x = q.from + (q.tx - q.from) * u; q.y = GB.floor - 4 * F.high * u * (1 - u);
      if (u >= 1) {
        greatOpen(q); splat(q.x, 8 + q.size * 6, 0.25 + q.size * 0.18); snd(80 - q.size * 10, 0.45, 'square', 0.1, 28);
        if (Math.abs(P.x - q.x) < F.reach && P.y > GB.floor - B.above) hurt(1, q.x + (P.x <= q.x ? 1 : -1)); crushPals(q.x, GB.floor, F.reach);
      }
    } else if (q.st === 'swell') {
      if (away) { q.st = 'idle'; continue; }
      if (q.t >= F.swell) { greatOpen(q); kick(0.3 + q.size * 0.12); splat(q.x, 14, 0.4); snd(70, 0.5, 'square', 0.09, 34); Sound.hiss(0.4, 0.14, 700); for (const d of [-1, 1]) GB.waves.push({ x: q.x + d * F.r * 0.7, px: q.x + d * F.r * 0.7, d, t: 0 }); }
    } else if (q.st === 'open') { if (q.t > F.open) { q.st = 'idle'; q.t = 0; } }
    if (GB.st === 'fight' && q.st !== 'born' && !(q.st === 'air' ? q.t < F.air / 2 : q.soft > 0) && !away && touches(q.x, q.y - F.r * 0.78, F.r * 0.74)) hurt(1, q.x);
  }
  for (const v of GB.waves) {
    v.x += v.d * B.wave * dt; v.t += dt; if (Math.random() < dt * 40) part(v.x, GB.floor - rnd(4, 26), -v.d * 30, rnd(-120, -30), rnd(0.25, 0.5), '#ffb14a', rnd(2, 4), 500);
    if (!away && Math.abs(P.x - v.x) < 15 && P.y > GB.floor - B.low) hurt(1, v.x);
  }
  GB.waves = GB.waves.filter(v => v.x > GB.lo && v.x < GB.hi);
}
function greatOpen(q) { q.st = 'open'; q.t = 0; q.y = GB.floor; GB.cool = GREAT[q.size].open * (GB.parts.length > 1 ? 0.55 : 1) + GREAT[q.size].rest; }      // the others do not wait until it has closed again
function splat(x, n, k) { kick(k); for (let i = 0; i < n; i++) part(x + rnd(-40, 40), GB.floor - 4, rnd(-240, 240), rnd(-300, -50), rnd(0.35, 0.8), ['#b08a34', '#7a5a1e', '#ffcf5a'][i % 3], rnd(3, 7), 900); dust(x - 40, GB.floor, 6, -1); dust(x + 40, GB.floor, 6, 1); }

const greatHit = (q, x, y, r) => { const R = GREAT[q.size].r; return ((x - q.x) / (R + r)) ** 2 + ((y - q.y + R * 0.8) / (R * 0.85 + r)) ** 2 < 1; };
const greatAt = (x, y, r) => greatFights() && GB.parts.some(q => q.st !== 'born' && greatHit(q, x, y, r));
function shotAtGreat(b) {                          // true if the spark is used up
  if (!greatFights()) return false; const q = GB.parts.find(q => q.st !== 'born' && !b.hit.has(q) && greatHit(q, b.x, b.y, b.r)); if (!q) return false;
  const open = q.st === 'open'; b.hit.add(q); hitGreat(q, b.dmg * (GREAT.relic[b.k] || 1) * (open ? 1 : GREAT.crust), b, open); return b.k !== 'pierce' && b.k !== 'blaze';
}
function blastGreat(x, y) {
  if (greatFights()) for (const q of [...GB.parts]) if (q.st !== 'born' && greatHit(q, x, y, 46)) { const full = q.st === 'open' && q.scorch <= 0; if (full) q.scorch = GREAT.scorch; hitGreat(q, full ? GREAT.flare : 1, { x, y }, full); }
}
function hitGreat(q, n, b, open) {
  if (P.warp > 0 || q.hp <= 0) return; q.hp -= n; puff(b.x, b.y, open ? '#ffcf5a' : '#a08a5a', open ? 5 : 2);
  if (open) { q.hot = 0.07; snd(280, 0.07, 'sine', 0.05, 150); hitStop = Math.max(hitStop, 0.01); } else snd(700, 0.04, 'square', 0.012, 500);
  if (q.hp <= 0) breakGreat(q); greatSum();
}
function greatSum() { GB.hp = GB.parts.reduce((n, q) => n + Math.max(0, q.hp) + (q.size > 1 ? 2 * greatAll(q.size - 1) : 0), 0); }
function breakGreat(q) {
  GB.parts = GB.parts.filter(o => o !== q); GB.last = q.x; kick(0.5 + q.size * 0.12); hitStop = Math.max(hitStop, 0.08); splat(q.x, 22, 0.5); puff(q.x, q.y - GREAT[q.size].r, '#ffb12e', 20, 280); snd(220, 0.5, 'sine', 0.1, 70); snd(420, 0.3, 'triangle', 0.05, 900);
  if (q.size > 1) for (const s of [-1, 1]) {
    const o = greatPart(q.size - 1, q.x, q.y); o.st = 'born'; o.from = q.x; const near = (P.x - q.x) * s > 0 ? Math.max(0, Math.abs(P.x - q.x) - GREAT[o.size].r - GREAT.room) : 1e9;      // never right beside him: he would be shut in against the bars
    o.to = greatIn(q.x + s * Math.min(GREAT.throw, near), GREAT[o.size].r); GB.parts.push(o); }
  if (q.size === 3) { GB.phase = 2; GB.n = 0; } GB.cool = Math.max(GB.cool, 1);
  if (!GB.parts.length) { GB.st = 'die'; GB.t = 0; GB.waves = []; score.foes++; kick(0.9); hitStop = Math.max(hitStop, 0.12); snd(170, 1.2, 'sawtooth', 0.08, 50); }
}
function greatHoles(hole, cx, cy, a) {
  if (!greatUp()) return; for (const q of GB.parts) { const R = GREAT[q.size].r; hole(mix(q.px, q.x, a) - cx, mix(q.py, q.y, a) - R * 0.8 - cy, R * 1.9 + 40, 0.55 + 0.35 * q.crack); }
  for (const v of GB.waves) hole(v.x - cx, GB.floor - 14 - cy, 90, 0.8); if (GB.st === 'die') hole((GB.lo + GB.hi) / 2 - cx, GB.floor - 110 - cy, 200 + 380 * GB.t, 0.9 * lim(GB.t, 0, 1)); hole((GB.lo + GB.hi) / 2 - cx, GB.floor - 130 - cy, 460, 0.4);
}
