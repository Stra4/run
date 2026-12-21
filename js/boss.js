/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The Warden — stone guardian of the crypt. He stands at the end of his hall and never walks.
 * Three attacks in a fixed order, each with a clear warning above the darkness:
 *   slam    the fist follows you, stops (the mark turns bright), falls. Stuck in the floor it can be hurt
 *   quake   both arms go up, a wave of rubble runs along the floor: jump it, or stand on the planks
 *   stones  marks on the floor, then stones fall there: stand between them, or shoot them to pieces
 * At half health: phase 2. Slams send out waves and come in pairs, quakes too, and he rests less.
 * Full damage: the burning heart, and a fist stuck in the floor. Stone skin takes a third.
 */
'use strict';
const WARDEN = {
  hp: 130, skin: 0.35, flare: 8, flareSkin: 5, heart: { dx: -14, dy: -122, r: 38 }, half: 104, tall: 246, fist: 42,
  1: { rest: 1.25, slam: 1.15, quake: 1.0, waves: 1, waveV: 285, stones: 4, order: ['slam', 'quake', 'stones', 'slam', 'stones', 'quake'] },
  2: { rest: 0.85, slam: 0.95, quake: 0.9, waves: 2, waveV: 310, stones: 5, order: ['slam', 'stones', 'quake', 'slam', 'quake', 'stones'] },
  lock: 0.42, stuck: 1.3, stoneWarn: 1.0, stoneV: 600, wake: 2.0, die: 3.4
};
let W = null;                                      // the Warden, or null in ordinary stages

function makeBoss() {
  if (!L.boss) return null;
  const x = L.boss.x * T, y = 10 * T; L.shut = false;
  return { x, y, hp: WARDEN.hp, st: 'sleep', t: 0, n: 0, phase: 1, hot: 0, clock: 0, lift: 0, again: 0,
    fist: { x: x - 150, y: y - 196, px: x - 150, py: y - 196 }, tx: 0, waves: [], stones: [], left: (L.boss.gate + 1) * T };
}
const bossUp = () => W && W.st !== 'sleep' && W.st !== 'gone';
const bossFights = () => bossUp() && W.st !== 'die' && W.st !== 'wake';
function bossGo(st) { W.st = st; W.t = 0; }

function moveBoss(dt) {
  if (!W || W.st === 'gone') return;
  const B = WARDEN, F = W.fist, C = B[W.phase], hx = W.x - 150, hy = W.y - 196;   // resting: fist raised, the heart in the open
  W.t += dt; W.clock += dt; W.hot -= dt;
  const glide = (x, y, k) => { F.x += (x - F.x) * Math.min(1, dt * k); F.y += (y - F.y) * Math.min(1, dt * k); };
  if (W.st === 'sleep') {
    if (P.warp <= 0 && P.x > L.boss.wake * T) {
      L.shut = true; bossGo('wake'); kick(0.6); snd(60, 1.2, 'sawtooth', 0.09, 34); Sound.hiss(0.5, 0.15, 400);
      banner = { t: 'The Warden', d: 'Stone guardian of the crypt', l: 2.4, ml: 2.4 };
    }
    return;
  }
  P.x = Math.min(P.x, W.x - B.half - HW - 2);      // he is a wall: touching him is not a trap
  if (P.warp > 0 && W.st !== 'die') { glide(hx, hy, 4); W.lift *= 1 - 5 * dt; if (W.st !== 'wake') bossGo('rest'); }
  W.lift += ((W.st === 'quake' ? 1 : 0) - W.lift) * Math.min(1, dt * (W.st === 'quake' ? 5 : 16));

  if (W.st === 'wake') { if (Math.random() < dt * 30) dust(W.x + rnd(-100, 100), W.y - rnd(0, 230), 1); if (W.t > B.wake) bossGo('rest'); }
  else if (W.st === 'rest') {
    glide(hx, hy + Math.sin(W.clock * 2) * 5, 5);
    if (W.t > C.rest && P.warp <= 0) {
      const a = C.order[W.n++ % C.order.length]; bossGo(a); W.again = W.phase === 2 && a === 'slam' ? 1 : 0;
      if (a === 'stones') {                        // one where you stand, the rest at even steps around it
        const step = 146; for (let i = 0; i < C.stones; i++) {
          let x = P.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * step; const lo = W.left + 20, hi = W.x - B.half - 24; if (x < lo || x > hi) x = P.x + (x < lo ? 1 : -1) * (Math.floor(C.stones / 2) + 1) * step;
          if (x >= lo && x <= hi && !W.stones.some(s => Math.abs(s.x - x) < 70)) W.stones.push({ x, y: W.y - 330, px: x, py: W.y - 330, t: 0, hp: 3, i });
        }
        kick(0.35); snd(75, 0.8, 'sawtooth', 0.08, 50);
      } else snd(a === 'slam' ? 150 : 90, 0.6, 'sawtooth', 0.05, a === 'slam' ? 260 : 180);
    }
  } else if (W.st === 'slam') {                    // the mark follows you, then stops: walk away
    if (W.t < C.slam - B.lock) W.tx = lim(P.x, W.left + 40, W.x - B.half - 46);
    glide(W.tx, W.y - 262, 9); if (W.t >= C.slam) { F.x = W.tx; F.v = 500; bossGo('fall'); }
  } else if (W.st === 'fall') {
    F.v += 5200 * dt; F.y += F.v * dt;
    if (P.warp <= 0 && Math.abs(P.x - F.x) < B.fist + 4 && P.y - tall() < F.y + 30 && P.y > F.y - 30) hurt(1, F.x + (P.x <= F.x ? 1 : -1));
    if (F.y >= W.y - B.fist + 6) {
      F.y = W.y - B.fist + 6; bossGo('stuck'); kick(0.75); hitStop = Math.max(hitStop, 0.05); snd(70, 0.45, 'square', 0.1, 30); Sound.hiss(0.35, 0.16, 500); dust(F.x - 30, W.y, 10, -1); dust(F.x + 30, W.y, 10, 1);
      if (W.phase === 2) for (const d of [-1, 1]) wave(F.x + d * 52, d, 235);
    }
  } else if (W.st === 'stuck') { if (W.t > (W.again ? 0.8 : B.stuck)) { if (W.again) { W.again = 0; bossGo('slam'); snd(150, 0.5, 'sawtooth', 0.05, 260); } else bossGo('rest'); } }
  else if (W.st === 'quake') { glide(hx + 20, hy - 45, 6); if (W.t >= C.quake) { W.sent = 0; bossGo('pound'); } }
  else if (W.st === 'pound') {
    glide(hx - 6, W.y - B.fist, 26);
    if (W.sent < C.waves && W.t > 0.08 + W.sent * 0.85) { W.sent++; wave(W.x - B.half - 30, -1, C.waveV); kick(0.6); snd(65, 0.5, 'square', 0.1, 30); Sound.hiss(0.4, 0.14, 400); dust(W.x - 130, W.y, 12, -1); }
    if (W.sent >= C.waves && W.t > 0.7 + (C.waves - 1) * 0.85) bossGo('rest');
  } else if (W.st === 'stones') { glide(hx, hy - 20, 5); if (W.t > 1.9) bossGo('rest'); }
  else if (W.st === 'die') {
    if (Math.random() < dt * 16) { const x = W.x + rnd(-100, 90), y = W.y - rnd(20, 230); puff(x, y, '#ffb12e', 9, 220); puff(x, y, '#8a8290', 6, 160); booms.push({ x, y, l: 0.3 }); kick(0.4); snd(rnd(60, 130), 0.25, 'square', 0.05, 35); }
    glide(hx, W.y - B.fist, 3);
    if (W.t > B.die) { bossGo('gone'); kick(1); for (let i = 0; i < 70; i++) part(W.x + rnd(-100, 100), W.y - rnd(0, 230), rnd(-260, 200), rnd(-420, -40), rnd(0.6, 1.4), ['#6e6676', '#8a8290', '#4f4856'][i % 3], rnd(5, 14), 900); snd(50, 1.4, 'sawtooth', 0.12, 25); Sound.hiss(0.5, 0.25, 300); W.end = 2.4; }
    return;
  }

  for (const v of W.waves) { v.x += v.d * v.v * dt; if (Math.random() < dt * 45) part(v.x, W.y - 4, rnd(-40, 40), rnd(-170, -60), rnd(0.25, 0.5), '#8a8290', rnd(3, 6), 700); if (touches(v.x, W.y - 11, 12)) hurt(1, v.x - v.d); if (v.x < W.left + 6 || v.x > W.x - B.half) v.off = true; }
  W.waves = W.waves.filter(v => !v.off);
  for (const s of W.stones) {
    s.t += dt; if (s.t < B.stoneWarn + s.i * 0.07) continue;
    s.y += B.stoneV * dt; if (touches(s.x, s.y, 19)) { hurt(1, s.x + (P.x <= s.x ? 1 : -1)); s.hp = 0; }
    if (s.y > W.y - 16) s.hp = 0; if (s.hp <= 0) breakStone(s);
  }
  W.stones = W.stones.filter(s => s.hp > 0);
}
function wave(x, d, v) { W.waves.push({ x, px: x, y: W.y, py: W.y, d, v }); }
function breakStone(s) { for (let i = 0; i < 9; i++) part(s.x, s.y, rnd(-150, 150), rnd(-230, -40), rnd(0.3, 0.7), i % 2 ? '#8a8290' : '#5b5362', rnd(3, 7), 900); snd(130, 0.15, 'square', 0.04, 60); kick(0.15); }

/* where does this point touch him? 'soft' = full damage, 'skin', or '' */
function bossPart(x, y, r) {
  const B = WARDEN, h = B.heart, F = W.fist;
  if (Math.hypot(x - F.x, y - F.y) < B.fist + r) return W.st === 'stuck' ? 'soft' : 'skin';
  if (Math.hypot(x - W.x - h.dx, y - W.y - h.dy) < h.r + r) return 'soft';
  return Math.abs(x - W.x) < B.half + r && y > W.y - B.tall - r ? 'skin' : '';
}
function shotAtBoss(b) {                           // true if the spark is used up
  for (const s of W.stones) if (s.hp > 0 && s.t >= WARDEN.stoneWarn && Math.hypot(b.x - s.x, b.y - s.y) < 22 + b.r) { s.hp -= b.dmg; puff(b.x, b.y, '#ffcf5a', 4); if (s.hp <= 0) breakStone(s); return b.k !== 'pierce'; }
  const p = bossPart(b.x, b.y, b.r); if (!p) return false;
  // the heart glows through the skin: a spark that is on its way to it is not stopped at the edge
  if (p === 'skin' && Math.abs(b.x - W.x) < WARDEN.half && Math.abs(b.y - W.y - WARDEN.heart.dy) < WARDEN.heart.r && b.vx > 0 && Math.hypot(b.x - W.fist.x, b.y - W.fist.y) >= WARDEN.fist + b.r) return false;
  hitBoss(p === 'soft' ? b.dmg : b.dmg * WARDEN.skin, p, b); return true;
}
function hitBoss(n, p, b) {
  if (!bossFights() || P.warp > 0) return;
  W.hp -= n; if (p === 'soft') { W.hot = 0.07; puff(b.x, b.y, '#ffcf5a', 5); snd(320, 0.07, 'square', 0.03, 180); hitStop = Math.max(hitStop, 0.01); }
  else { puff(b.x, b.y, '#a59db0', 3); snd(1700, 0.04, 'square', 0.01, 1500); }
  if (W.hp <= 0) {
    W.hp = 0; W.waves = []; W.stones = []; eb = []; bossGo('die'); hitStop = 0.25; kick(1); snd(90, 1, 'sawtooth', 0.1, 30); banner = { t: 'The Warden falls', d: '', l: 3, ml: 3 };
  } else if (W.phase === 1 && W.hp <= WARDEN.hp / 2) {
    W.phase = 2; W.n = 0; W.again = 0; W.waves = []; W.stones = []; bossGo('wake'); hitStop = 0.12; kick(0.9); snd(55, 1.3, 'sawtooth', 0.1, 90); puff(W.x - 14, W.y - 122, '#ff6a3a', 40, 320);
    banner = { t: 'The stone cracks', d: 'He is angry now', l: 2, ml: 2 }; drop('wax', W.left + 200, W.y - 200); drop('flares', W.left + 330, W.y - 200);
  }
}
