/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Help on the way: the freed candles that stay and fight beside Candle, and the chandeliers that wait for a spark.
 * A cage with the gift 'friend' holds one that follows. They walk in his footsteps, so they can never be stuck or lost.
 * A foe that hits Candle puts one of them out instead of taking wax. Pits and the dark of the chase still cost wax.
 */
'use strict';
const PAL = {
  most: 2, lag: [22, 42], side: [30, 54],          // steps of 1/120 s behind him · px behind him when he stands
  rate: 0.3, dmg: 0.5, r: 3.6, life: 0.5,          // their small sparks, thrown when he throws his
  light: 14                                        // px that each adds to his light
};
const FALL = { gravity: 1900, reach: 54, dmg: 9, glow: 5 };   // a chandelier: reach is half its width
let pals = [], trail = [], chands = [];

function makePal(x, y, join = 0) { return { x, y, px: x, py: y, off: 0, cd: 0, join, fx: x, fy: y, t: pals.length * 1.7, go: 0 }; }
function setPals(n) { pals = []; trail = []; for (let i = 0; i < n; i++) pals.push(makePal(P.x, P.y)); }
function joinPal(q) {
  if (pals.length >= PAL.most) { drop('wax', q.x, q.y - 24); say(q.x, q.y - 62, 'Thank you!', '#ffe38a'); friends.push({ x: q.x, y: q.y, px: q.x, py: q.y, t: 0 }); return; }
  pals.push(makePal(q.x, q.y, 1)); say(q.x, q.y - 62, 'I will help you!', '#ffe38a');
}
function losePal(fromX) {                          // it takes the blow for him
  const f = pals.pop(); puff(f.x, f.y - 16, '#8a8090', 16, 90); puff(f.x, f.y - 20, '#ffb12e', 8, 160); say(f.x, f.y - 46, 'It took the blow', '#d8c8bd');
  P.vx = (P.x < fromX ? -1 : 1) * 190; P.inv = FEEL.inv; P.ouch = 0.42; kick(0.35); hitStop = Math.max(hitStop, 0.06); snd(520, 0.4, 'triangle', 0.05, 120); Sound.hiss(0.3, 0.08, 1600);
}
/* what comes down on him comes down on them too: a cap, a stone fist, the heat of a heart */
function crushPals(x, y, reach) { for (const f of [...pals]) if (!f.join && Math.abs(f.x - x) < reach && Math.abs(f.y - y) < 60) snuffPal(f); }
function snuffPal(f) {
  pals = pals.filter(q => q !== f); puff(f.x, f.y - 16, '#8a8090', 18, 90); say(f.x, f.y - 46, 'Snuffed out', '#d8c8bd'); hitStop = Math.max(hitStop, 0.05); snd(420, 0.5, 'triangle', 0.05, 110); Sound.hiss(0.3, 0.1, 2200);
}
function movePals(dt) {
  if (P.warp > 0) { trail = []; return; }          // he is out of the world for a moment: they wait, then stand beside him
  trail.push({ x: P.x, y: P.y, raft: P.raft }); if (trail.length > 60) trail.shift();
  pals.forEach((f, i) => {
    const s = trail[Math.max(0, trail.length - 1 - PAL.lag[i])], run = Math.min(1, Math.abs(P.vx) / FEEL.run), row = Math.floor((s.y + 1) / T), floor = L.at(Math.floor(s.x / T), row);
    const fits = o => { if (s.raft) return Math.abs(s.x + o - s.raft.x) < RAFT.half - 6; for (const d of [-7, 7]) { const c = Math.floor((s.x + o + d) / T); if (L.at(c, Math.floor((s.y - 4) / T)) === 1 || L.at(c, Math.floor((s.y - 22) / T)) === 1 || (floor && !L.at(c, row))) return false; } return true; };
    const want = -P.face * PAL.side[i] * (1 - run); f.off += lim(want - f.off, -170 * dt, 170 * dt); if (!fits(f.off)) f.off -= lim(f.off, -400 * dt, 400 * dt);
    let x = s.x + f.off, y = s.raft ? s.raft.y : s.y; f.join = Math.max(0, f.join - dt * 2.2);
    if (f.join) { const u = 1 - f.join; x = mix(f.fx, x, u); y = mix(f.fy, y, u) - 70 * u * (1 - u); }
    f.go = Math.abs(x - f.x) / dt; f.x = x; f.y = y; f.t += dt; f.cd -= dt;
  });
}
function palsShoot() {
  for (const f of pals) if (f.cd <= 0 && !f.join) {
    f.cd = PAL.rate; const x = f.x + P.ax * 9, y = f.y - 13 + P.ay * 9;
    shots.push({ x, y, px: x, py: y, vx: P.ax * FEEL.shotSpeed, vy: P.ay * FEEL.shotSpeed, l: PAL.life, k: 'pal', dmg: PAL.dmg, r: PAL.r, hit: new Set() });
  }
}

/* ---------- chandeliers: a spark on the chain or the ring brings one down on whoever stands below. Never on Candle ---------- */
const makeChands = () => (L.chandeliers || []).map(([c, r, top]) => ({ x: (c + 0.5) * T, y: r * T, px: (c + 0.5) * T, py: r * T, top: top * T, vy: 0, st: 'hang', hit: new Set() }));
function shotAtChand(o, b) { return o.st === 'hang' && ((Math.abs(b.x - o.x) < 44 + b.r && Math.abs(b.y - o.y) < 15 + b.r) || (Math.abs(b.x - o.x) < 5 + b.r && b.y > o.top && b.y < o.y)); }
function cutChand(o) { if (o.st !== 'hang') return; o.st = 'fall'; puff(o.x, o.y - 40, '#c9a046', 8); snd(1400, 0.18, 'square', 0.03, 500); snd(240, 0.4, 'triangle', 0.05, 80); }
function moveChands(dt) {
  for (const o of chands) if (o.st === 'fall') {
    o.vy = Math.min(900, o.vy + FALL.gravity * dt); o.y += o.vy * dt;
    for (const e of foes) if (e.hp > 0 && !o.hit.has(e) && Math.abs(e.x - o.x) < FALL.reach + e.r && Math.abs(e.y - o.y) < 34) { o.hit.add(e); hitFoe(e, FALL.dmg, { x: e.x, y: e.y, vx: 0 }); }
    if (L.at(Math.floor(o.x / T), Math.floor((o.y + 14) / T))) {
      o.st = 'gone'; const y = Math.floor((o.y + 14) / T) * T; glows.push({ x: o.x, y: y - 6, l: FALL.glow, bare: true }); kick(0.6); hitStop = Math.max(hitStop, 0.05); dust(o.x - 30, y, 8, -1); dust(o.x + 30, y, 8, 1);
      for (let i = 0; i < 20; i++) part(o.x + rnd(-46, 46), y - rnd(4, 20), rnd(-220, 220), rnd(-330, -60), rnd(0.4, 0.9), ['#8a6a26', '#f3e6cc', '#ffb12e', '#c9a046'][i % 4], rnd(3, 6), 900);
      snd(95, 0.4, 'square', 0.08, 40); snd(1900, 0.3, 'triangle', 0.03, 900); Sound.hiss(0.35, 0.16, 1500);
    }
  }
  chands = chands.filter(o => o.st !== 'gone');
}
