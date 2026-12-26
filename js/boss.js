/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The Warden — stone guardian of the crypt. He stands at the end of his hall and never walks.
 * His attacks come in a fixed order, each with 0.9 s of warning or more, drawn above the darkness:
 *   slam    the fist follows you, stops (the mark turns bright), falls. Stuck in the floor it can be hurt
 *   quake   both arms go up, a wave of rubble runs along the floor: jump it, or stand on the planks
 *   stones  marks on the floor, then stones fall there: stand between them, or shoot them to pieces
 *   heat    only for those who cling to him: the heart swells, then burns everything near. Walk away from it
 * The heart: stone lids close over it while he prepares a blow and open once the blow has fallen. Dodge, then strike.
 * At half health: phase 2. Blows follow each other without a rest (the lists in `order`), and slams send out waves.
 * Full damage: the open heart, and a fist stuck in the floor. Stone, and the closed lids, take a small part.
 */
'use strict';
const WARDEN = {
  hp: 105, turn: 0.5, skin: 0.2, heart: { dx: -14, dy: -122, r: 38 }, half: 104, tall: 246, fist: 42,
  flare: 8, flareSkin: 2, scorch: 2.5,             // a flare burns him in full once every `scorch` seconds, others count as flareSkin
  relic: { triple: 0.47, pierce: 0.55, bounce: 0.67, blaze: 0.32, pal: 0.12 },            // relics are made for crowds: each of their sparks does this part to him
  1: { rest: 1.25, slam: 1.15, quake: 1.0, waves: 1, waveV: 285, stones: 4, order: [['slam'], ['quake'], ['stones'], ['slam'], ['stones'], ['quake']] },
  2: { rest: 1.05, slam: 0.95, quake: 0.95, waves: 2, waveV: 310, stones: 5, order: [['slam', 'stones'], ['quake', 'slam'], ['stones', 'quake'], ['slam', 'slam', 'stones']] },
  heat: { reach: 115, after: 1.2, warn: 1.0, shove: 0.4 },   // px from his body, s near him before it starts, s of warning, s of being pushed
  lock: 0.42, stuck: 1.3, stoneWarn: 1.0, stoneV: 600, wake: 2.0, die: 3.4
};
let W = null;                                      // the Warden, or null in ordinary stages

function makeBoss() {
  if (!L.boss) return null;
  const x = L.boss.x * T, y = L.boss.y * T; L.shut = false;
  return { x, y, hp: WARDEN.hp, st: 'sleep', t: 0, n: 0, phase: 1, hot: 0, clock: 0, lift: 0, then: [], near: 0, lid: 1, burst: 0, scorch: 0,
    fist: { x: x - 150, y: y - 196, px: x - 150, py: y - 196 }, tx: 0, waves: [], stones: [], left: (L.boss.gate + 1) * T };
}
const bossUp = () => W && W.st !== 'sleep' && W.st !== 'gone';
const bossFights = () => bossUp() && W.st !== 'die' && W.st !== 'wake';
function bossGo(st) { W.st = st; W.t = 0; if (st === 'slam') slamAim(); }
function slamAim() { W.tx = lim(P.x, W.left + 40, W.x - WARDEN.half - 46); }     // the mark on the floor: right from its first moment

const nearHim = () => P.x > W.x - WARDEN.half - WARDEN.heat.reach;
/* the heart is open once a blow has fallen, and while he rests */
const heartOpen = () => W.st === 'rest' || W.st === 'stuck' || W.st === 'pound' || (W.st === 'stones' && W.t > WARDEN.stoneWarn) || (W.st === 'heat' && W.t > WARDEN.heat.warn);
const calmDown = () => { W.near = 0; W.then = []; };
function attack(a) {
  bossGo(a); if (a === 'stones') rain(); else snd(a === 'slam' ? 150 : 90, 0.6, 'sawtooth', 0.05, a === 'slam' ? 260 : 180);
}
function rain() {                                  // one stone where you stand, the rest at even steps around it
  const step = 146, n = WARDEN[W.phase].stones, lo = W.left + 20, hi = W.x - WARDEN.half - 24;
  for (let i = 0; i < n; i++) {
    let x = P.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * step; if (x < lo || x > hi) x = P.x + (x < lo ? 1 : -1) * (Math.floor(n / 2) + 1) * step;
    if (x >= lo && x <= hi && !W.stones.some(s => Math.abs(s.x - x) < 70)) W.stones.push({ x, y: W.y - 330, px: x, py: W.y - 330, t: 0, hp: 3, i });
  }
  kick(0.35); snd(75, 0.8, 'sawtooth', 0.08, 50);
}
/* after a blow: the next one of the list at once, or a rest */
const bossNext = () => { if (W.then.length && P.warp <= 0) attack(W.then.shift()); else bossGo('rest'); };

function moveBoss(dt) {
  if (!W || W.st === 'gone') return;
  const B = WARDEN, F = W.fist, C = B[W.phase], hx = W.x - 150, hy = W.y - 196;   // resting: fist raised, the heart in the open
  W.t += dt; W.clock += dt; W.hot -= dt; W.burst -= dt; W.scorch -= dt;
  const glide = (x, y, k) => { F.x += (x - F.x) * Math.min(1, dt * k); F.y += (y - F.y) * Math.min(1, dt * k); };
  if (W.st === 'sleep') {
    if (P.warp <= 0 && P.x > L.boss.wake * T) {
      L.shut = true; bossGo('wake'); kick(0.6); snd(60, 1.2, 'sawtooth', 0.09, 34); Sound.hiss(0.5, 0.15, 400);
      banner = { t: 'The Warden', d: 'Stone guardian of the crypt', l: 2.4, ml: 2.4 };
    }
    return;
  }
  P.x = Math.min(P.x, W.x - B.half - HW - 2);      // he is a wall: touching him is not a trap
  if (P.warp > 0 && W.st !== 'die') { glide(hx, hy, 4); W.lift *= 1 - 5 * dt; calmDown(); if (W.st !== 'wake') bossGo('rest'); }
  if (W.st !== 'wake' && W.st !== 'heat') W.near = nearHim() ? W.near + dt : Math.max(0, W.near - 2 * dt);
  W.lid = lim(W.lid + (heartOpen() ? -1 : 1) * dt * 7, 0, 1);
  W.lift += ((W.st === 'quake' ? 1 : 0) - W.lift) * Math.min(1, dt * (W.st === 'quake' ? 5 : 16));

  if (W.st === 'wake') { if (Math.random() < dt * 30) dust(W.x + rnd(-100, 100), W.y - rnd(0, 230), 1); if (W.t > B.wake) bossGo('rest'); }
  else if (W.st === 'rest') {
    glide(hx, hy + Math.sin(W.clock * 2) * 5, 5);
    if (P.warp > 0) W.t = Math.min(W.t, 0.3);
    else if (W.near > B.heat.after && W.t > 0.25 && !W.stones.length) { bossGo('heat'); W.blown = false; snd(110, 0.9, 'sawtooth', 0.07, 420); }
    else if (W.t > C.rest) { W.then = [...C.order[W.n++ % C.order.length]]; attack(W.then.shift()); }
  } else if (W.st === 'slam') {                    // the mark follows you, then stops: walk away
    if (W.t < C.slam - B.lock) slamAim();
    glide(W.tx, W.y - 262, 9); if (W.t >= C.slam) { F.x = W.tx; F.v = 500; bossGo('fall'); }
  } else if (W.st === 'fall') {
    F.v += 5200 * dt; F.y += F.v * dt;
    if (P.warp <= 0 && Math.abs(P.x - F.x) < B.fist + 4 && P.y - tall() < F.y + 30 && P.y > F.y - 30) hurt(1, F.x + (P.x <= F.x ? 1 : -1));
    if (F.y >= W.y - B.fist + 6) {
      F.y = W.y - B.fist + 6; bossGo('stuck'); kick(0.75); hitStop = Math.max(hitStop, 0.05); snd(70, 0.45, 'square', 0.1, 30); Sound.hiss(0.35, 0.16, 500); dust(F.x - 30, W.y, 10, -1); dust(F.x + 30, W.y, 10, 1); crushPals(F.x, W.y, B.fist + 8);
      if (W.phase === 2) for (const d of [-1, 1]) wave(F.x + d * 52, d, 235, 0.4);   // the floor cracks first, then it runs
    }
  } else if (W.st === 'stuck') {
    if (W.then[0] === 'stones' && W.t > 0.3) { W.then.shift(); rain(); }     // his fist is still in the floor when the stones come
    if (W.t > (W.then.length ? 0.8 : B.stuck)) bossNext();
  }
  else if (W.st === 'quake') { glide(hx + 20, hy - 45, 6); if (W.t >= C.quake) { W.sent = 0; bossGo('pound'); } }
  else if (W.st === 'pound') {
    glide(hx - 6, W.y - B.fist, 26);
    if (W.sent < C.waves && W.t > 0.08 + W.sent * 0.85) { W.sent++; wave(W.x - B.half - 30, -1, C.waveV); kick(0.6); snd(65, 0.5, 'square', 0.1, 30); Sound.hiss(0.4, 0.14, 400); dust(W.x - 130, W.y, 12, -1); }
    if (W.sent >= C.waves && W.t > 0.7 + (C.waves - 1) * 0.85) bossNext();
  } else if (W.st === 'stones') { glide(hx, hy - 20, 5); if (W.t > (W.then.length ? 1.2 : 1.9)) bossNext(); }
  else if (W.st === 'heat') {                       // the heart swells, then burns whoever is still near and throws them back
    glide(hx - 10, hy - 30, 4); if (W.t < B.heat.warn && Math.random() < dt * 40) part(W.x - 14 + rnd(-60, 60), W.y - 122 + rnd(-60, 60), 0, -40, 0.3, '#ff8a3e', rnd(2, 4));
    if (W.t >= B.heat.warn && !W.blown) {
      W.blown = true; W.burst = 0.45; kick(0.7); snd(80, 0.7, 'sawtooth', 0.1, 40); Sound.hiss(0.5, 0.2, 700);
      if (P.warp <= 0 && nearHim()) { hurt(1, W.x); if (P.warp <= 0) P.shove = B.heat.shove; crushPals(W.x, W.y, W.x - P.x + 90); }
    }
    if (W.t > B.heat.warn + 0.5) { W.blown = false; W.near = 0; bossGo('rest'); W.t = 0.3; }
  }
  else if (W.st === 'die') {
    if (Math.random() < dt * 16) { const x = W.x + rnd(-100, 90), y = W.y - rnd(20, 230); puff(x, y, '#ffb12e', 9, 220); puff(x, y, '#8a8290', 6, 160); booms.push({ x, y, l: 0.3 }); kick(0.4); snd(rnd(60, 130), 0.25, 'square', 0.05, 35); }
    glide(hx, W.y - B.fist, 3);
    if (W.t > B.die) { bossGo('gone'); kick(1); for (let i = 0; i < 70; i++) part(W.x + rnd(-100, 100), W.y - rnd(0, 230), rnd(-260, 200), rnd(-420, -40), rnd(0.6, 1.4), ['#6e6676', '#8a8290', '#4f4856'][i % 3], rnd(5, 14), 900); snd(50, 1.4, 'sawtooth', 0.12, 25); Sound.hiss(0.5, 0.25, 300); W.end = 2.4; }
    return;
  }

  for (const v of W.waves) { if ((v.wait -= dt) > 0) continue; v.x += v.d * v.v * dt; if (Math.random() < dt * 45) part(v.x, W.y - 4, rnd(-40, 40), rnd(-170, -60), rnd(0.25, 0.5), '#8a8290', rnd(3, 6), 700); if (touches(v.x, W.y - 11, 12)) hurt(1, v.x - v.d); if (v.x < W.left + 6 || v.x > W.x - B.half) v.off = true; }
  W.waves = W.waves.filter(v => !v.off);
  for (const s of W.stones) {
    s.t += dt; if (s.t < B.stoneWarn + s.i * 0.07) continue;
    s.y += B.stoneV * dt; if (touches(s.x, s.y, 19)) { hurt(1, s.x + (P.x <= s.x ? 1 : -1)); s.hp = 0; }
    if (s.y > W.y - 16) s.hp = 0; if (s.hp <= 0) breakStone(s);
  }
  W.stones = W.stones.filter(s => s.hp > 0);
}
function wave(x, d, v, wait = 0) { W.waves.push({ x, px: x, y: W.y, py: W.y, d, v, wait }); }
function breakStone(s) { for (let i = 0; i < 9; i++) part(s.x, s.y, rnd(-150, 150), rnd(-230, -40), rnd(0.3, 0.7), i % 2 ? '#8a8290' : '#5b5362', rnd(3, 7), 900); snd(130, 0.15, 'square', 0.04, 60); kick(0.15); }

/* where does this point touch him? 'soft' = full damage, 'skin', or '' */
function bossPart(x, y, r) {
  const B = WARDEN, h = B.heart, F = W.fist;
  if (Math.hypot(x - F.x, y - F.y) < B.fist + r) return W.st === 'stuck' ? 'soft' : 'skin';
  if (Math.hypot(x - W.x - h.dx, y - W.y - h.dy) < h.r + r) return W.lid > 0.5 ? 'skin' : 'soft';
  return Math.abs(x - W.x) < B.half + r && y > W.y - B.tall - r ? 'skin' : '';
}
function shotAtBoss(b) {                           // true if the spark is used up
  for (const s of W.stones) if (s.hp > 0 && s.t >= WARDEN.stoneWarn && Math.hypot(b.x - s.x, b.y - s.y) < 22 + b.r) { s.hp -= b.dmg; puff(b.x, b.y, '#ffcf5a', 4); if (s.hp <= 0) breakStone(s); return b.k !== 'pierce'; }
  const p = bossPart(b.x, b.y, b.r); if (!p) return false;
  // the heart glows through the skin: a spark that is on its way to it is not stopped at the edge
  if (p === 'skin' && Math.abs(b.x - W.x) < WARDEN.half && Math.abs(b.y - W.y - WARDEN.heart.dy) < WARDEN.heart.r && b.vx > 0 && Math.hypot(b.x - W.fist.x, b.y - W.fist.y) >= WARDEN.fist + b.r) return false;
  hitBoss(b.dmg * (WARDEN.relic[b.k] || 1) * (p === 'soft' ? 1 : WARDEN.skin), p, b); return true;
}
function hitBoss(n, p, b) {
  if (!bossFights() || P.warp > 0) return;
  W.hp -= n; if (p === 'soft') { W.hot = 0.07; puff(b.x, b.y, '#ffcf5a', 5); snd(320, 0.07, 'square', 0.03, 180); hitStop = Math.max(hitStop, 0.01); }
  else { puff(b.x, b.y, '#a59db0', 3); snd(1700, 0.04, 'square', 0.01, 1500); }
  if (W.hp <= 0) {
    W.hp = 0; W.waves = []; W.stones = []; eb = []; bossGo('die'); hitStop = 0.25; kick(1); snd(90, 1, 'sawtooth', 0.1, 30); banner = { t: 'The Warden falls', d: '', l: 3, ml: 3 };
  } else if (W.phase === 1 && W.hp <= WARDEN.hp * WARDEN.turn) {
    W.phase = 2; W.n = 0; calmDown(); W.blown = false; W.waves = []; W.stones = []; bossGo('wake'); hitStop = 0.12; kick(0.9); snd(55, 1.3, 'sawtooth', 0.1, 90); puff(W.x - 14, W.y - 122, '#ff6a3a', 40, 320);
    banner = { t: 'The stone cracks', d: 'He is angry now', l: 2, ml: 2 }; drop('wax', W.left + 200, W.y - 200); drop('flares', W.left + 330, W.y - 200);
  }
}
