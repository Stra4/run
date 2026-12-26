/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The Brood Mother — the end of the Silk Nest, as in Candle Crypt: black, six red eyes, the red hourglass. Here she fills the hall.
 * She hangs from four threads. After every attack she lets her legs sink and the threads lie bare (they shine): sparks burn one through,
 * she falls on her back, the hourglass shows, and every spark counts in full. Anywhere else her shell stops nearly all of it.
 * The attacks follow a fixed list, nothing is random; 0.9 s of warning or more, drawn above the darkness:
 *   fan     five balls of silk towards him. Sparks burn them, and there is room between them
 *   dash    to the wall on one side (a mark shows where), down on the floor, then across the whole hall. Jump over her
 *   brood   two marks on the floor, two eggs. They open by themselves after a while: break or burn them first
 * Below half her web gives way for good: she fights on the floor, faster, several attacks in a row, and then she needs a moment (`open`).
 * In the end her fire takes the whole web, and the candles she had wrapped in it burn again.
 */
'use strict';
const MOTHER = {
  hp: 130, turn: 0.5, wake: 3.4, height: 205, size: 2.5, half: 56, tall: 74,       // half, tall: her body on the floor. Her legs hurt nobody
  shell: 0.1, relic: { triple: 0.42, pierce: 0.48, bounce: 0.65, blaze: 0.5, pal: 0.15 }, flare: 6, scorch: 2.5,
  thread: 3, top: 430, near: 15,        // sparks it takes, px above the floor where it is tied, how close a spark must pass
  1: { fan: 1.0, dash: 1.1, brood: 1.0, balls: 5, gap: 0.25, shot: 215, speed: 540, bare: 2.5, down: 3.1, climb: 1.15, cool: 0.45 },
  2: { fan: 0.92, dash: 0.92, brood: 0.95, balls: 7, gap: 0.23, shot: 250, speed: 610, open: 2.3, cool: 0.2 },
  order: ['fan', 'dash', 'brood', 'dash', 'fan', 'dash'],
  rage: [['dash', 'dash'], ['fan', 'dash'], ['brood', 'dash', 'fan'], ['fan', 'fan', 'dash']],
  egg: 3.1, most: 4,                    // s until an egg of hers opens by itself, and how many mites there may ever be
  slots: [0.5, 0.3, 0.7],               // where she hangs, one after the other
  roar: 1.3, soft: 0.6                  // soft: s after a dash or a leap in which touching her hurts nobody: he has time to step away
};
/* the end: s after she fell */
const DAWN = { fire: 1.0, speed: 250, each: 0.24, crack: 6.4, look: 7.2, end: 11 };
let BM = null;                                     // the Brood Mother, or null

function makeMother() {
  const q = L.mother; if (!q) return null; const lo = (q.x0 + 1) * T, hi = q.x1 * T, x = lo + (hi - lo) * 0.5, floor = q.y * T;
  return { floor, lo, hi, st: 'sleep', t: 0, n: 0, slot: 0, cool: 0, phase: 1, hp: MOTHER.hp, k: 0, x, y: floor - 640, px: x, py: floor - 640, face: -1, hot: 0, scorch: 0, soft: 0, bare: 0, belly: 0, flip: 0, walk: 0, eggs: [], combo: 0,
    threads: tieThreads(), teach: { t: -1 }, fire: 0, open: 0, cocoons: q.cocoons.map(([c, r, s]) => ({ x: (c + 0.5) * T, y: r * T, s, lit: 0, t: -1 })) };
}
const tieThreads = () => [-250, -95, 95, 250].map((d, i) => ({ d, i, hp: MOTHER.thread, t: -1 }));      // t: s since it caught fire
const motherUp = () => !!BM && BM.st !== 'sleep' && BM.st !== 'gone';
const motherFights = () => motherUp() && BM.st !== 'wake' && BM.st !== 'die';
const motherIn = x => lim(x, BM.lo + 74, BM.hi - 74);
const motherLow = () => BM.phase === 2 || BM.st === 'crouch' || BM.st === 'dash' || BM.st === 'back';
function motherGo(st) { BM.st = st; BM.t = 0; }
const threadLine = (o, B = BM) => { const x = (B.lo + B.hi) / 2 + (B.x - (B.lo + B.hi) / 2) * 0.55; return [B.x + o.d * 0.1, B.y - 30, x + o.d, B.floor - MOTHER.top]; };

function motherAct(a) {                            // begins to warn
  const B = BM; B.act = a;
  if (a === 'brood' && foes.filter(e => e.k === 'mite').length + 2 * foes.filter(e => e.k === 'egg').length > MOTHER.most - 4) a = B.act = 'fan';      // never more than four of them
  if (a === 'dash') { const d = P.x > B.x ? 1 : -1; B.from = B.x; B.fromY = B.y; B.side = -d; B.face = d; B.to = d > 0 ? B.lo + 74 : B.hi - 74; motherGo('side'); snd(110, 0.5, 'sawtooth', 0.05, 70); return; }
  if (a === 'brood') { const m = lim(P.x, B.lo + 190, B.hi - 190); B.eggs = [m - 135, m + 135]; }
  motherGo('aim'); snd(a === 'fan' ? 420 : 200, 0.8, 'triangle', 0.05, a === 'fan' ? 900 : 90);
}
function motherNext() { const B = BM; if (B.phase === 1) motherAct(MOTHER.order[B.n++ % MOTHER.order.length]); else { const c = MOTHER.rage[B.n % MOTHER.rage.length]; motherAct(c[B.combo]); B.combo++; } }
function motherDone() {                            // an attack is over
  const B = BM; if (B.phase === 1) { B.slot++; motherGo('bare'); return; }
  if (B.combo < MOTHER.rage[B.n % MOTHER.rage.length].length) { motherGo('idle'); B.cool = MOTHER[2].cool; } else { B.combo = 0; B.n++; motherGo('open'); snd(150, 0.7, 'sine', 0.08, 60); }
}
const slotX = () => BM.lo + (BM.hi - BM.lo) * MOTHER.slots[BM.slot % 3], ease = u => u * u * (3 - 2 * u);

function moveMother(dt) {
  const B = BM; if (!B) return; const F = MOTHER[B.phase], away = P.warp > 0, up = B.floor - MOTHER.height, low = B.floor - 58; B.t += dt; B.hot -= dt; B.scorch -= dt; B.soft -= dt;
  B.k = lim(B.k + (motherUp() && B.st !== 'die' ? 6 : -3) * dt, 0, 1); B.bare = lim(B.bare + (B.st === 'bare' ? 5 : -6) * dt, 0, 1); B.belly = lim(B.belly + (B.st === 'back' || B.st === 'open' || B.st === 'die' ? 5 : -5) * dt, 0, 1);
  B.flip = lim(B.flip + (B.st === 'back' || B.st === 'fall' || B.st === 'open' || B.st === 'die' ? 5 : -4) * dt, 0, 1); B.walk += Math.abs(B.x - B.px) * 0.05 + dt * 2;
  for (const o of B.threads) if (o.t >= 0) o.t += dt;
  if (B.st === 'sleep') {
    if (!away && P.x > (L.mother.x0 + 4) * T) { motherGo('wake'); L.bars = [L.mother.x0, L.mother.x1]; kick(0.5); snd(48, 1.8, 'sawtooth', 0.09, 80); Sound.hiss(0.5, 0.12, 400); banner = { t: 'The Brood Mother', d: 'She has waited for a last light', l: 2.2, ml: 2.2 }; }
    return;
  }
  if (B.st === 'gone') return; if (B.st === 'die') { moveDawn(dt); return; }
  if (B.st === 'wake') {                           // she comes down on five threads. The one in the middle passes a candle that still glows, and burns: that is how she can fall
    B.y = mix(B.floor - 640, up, ease(lim(B.t / 1.3, 0, 1)));
    if (B.teach.t < 0 && B.t > 1.45) { B.teach.t = 0; snd(700, 0.5, 'triangle', 0.05, 1500); Sound.hiss(0.6, 0.12, 2000); }
    if (B.teach.t >= 0) { const was = B.teach.t; B.teach.t += dt; const u = B.teach.t; if (was < 0.9 && u >= 0.9) { kick(0.6); snd(300, 0.6, 'sawtooth', 0.07, 90); puff(B.x, B.y - 60, '#ffb12e', 18, 200); } if (u > 0.9) { const w = u - 0.9; B.y = up + 46 * Math.exp(-w * 3.2) * Math.abs(Math.sin(w * 9)); B.lean = 0.3 * Math.exp(-w * 2.6) * Math.sin(w * 11); } }
    if (B.t > MOTHER.wake) { B.lean = 0; motherGo('hang'); B.cool = 0.2; } return;
  }
  if (away && (B.st === 'aim' || B.st === 'crouch' || B.st === 'side')) { if (B.phase === 1) motherGo('climb'); else { motherGo('idle'); B.cool = 1; } B.from = B.x; B.fromY = B.y; return; }
  if (B.st === 'hang' || B.st === 'idle') { B.y += ((B.phase === 1 ? up : low) - B.y) * Math.min(1, dt * 8); if (B.phase === 2) B.face = P.x < B.x ? -1 : 1; if (!away && B.t > B.cool) motherNext(); }
  else if (B.st === 'aim') {
    if (B.act === 'fan') { B.face = P.x < B.x ? -1 : 1; if (B.t < F.fan - 0.3) B.aim = Math.atan2(P.y - 20 - (B.y + 20), P.x - B.x); if (B.t >= F.fan) { for (let i = 0; i < F.balls; i++) { const a = B.aim + (i - (F.balls - 1) / 2) * F.gap; eb.push({ x: B.x + Math.cos(a) * 40, y: B.y + 20 + Math.sin(a) * 30, px: B.x, py: B.y, vx: Math.cos(a) * F.shot, vy: Math.sin(a) * F.shot, g: 0, l: 5, r: 9, silk: true }); } kick(0.25); snd(520, 0.3, 'square', 0.05, 160); Sound.hiss(0.25, 0.12, 2600); motherDone(); } }
    else if (B.t >= F.brood) { B.eggs.forEach((x, i) => { const e = makeFoe(['egg', Math.floor(x / T), L.mother.y], i); e.x = e.px = x; e.x0 = x; e.small = true; e.timer = MOTHER.egg + i * 0.5; e.lo = B.lo + 12; e.hi = B.hi - 12; foes.push(e); puff(x, B.floor - 14, '#efeaf5', 12, 150); }); B.eggs = []; snd(170, 0.25, 'sine', 0.08, 70); motherDone(); }
  } else if (B.st === 'side') {                    // to the wall, down to the floor
    const n = B.phase === 1 ? 0.85 : 0.55, u = ease(lim(B.t / n, 0, 1)); B.x = mix(B.from, B.to, u); B.y = B.phase === 1 ? mix(B.fromY, low, u * u) : low - 560 * u * (1 - u); if (u >= 1) { B.soft = MOTHER.soft; motherGo('crouch'); dust(B.x, B.floor, 10); kick(0.3); snd(95, 0.8, 'sawtooth', 0.07, 210); }
  } else if (B.st === 'crouch') { if (Math.random() < dt * 30) dust(B.x - B.face * 40, B.floor, 1, -B.face); if (B.t >= F.dash) { motherGo('dash'); kick(0.45); snd(130, 0.5, 'square', 0.09, 50); Sound.hiss(0.4, 0.14, 700); } }
  else if (B.st === 'dash') {
    B.x += B.face * F.speed * dt; if (Math.random() < dt * 60) dust(B.x - B.face * 50, B.floor, 1, -B.face); crushPals(B.x, B.floor, 52);
    if (B.face > 0 ? B.x >= B.hi - 74 : B.x <= B.lo + 74) { B.x = motherIn(B.x); B.soft = MOTHER.soft; kick(0.5); snd(80, 0.3, 'square', 0.08, 36); if (B.phase === 1) { B.from = B.x; B.fromY = B.y; B.slot++; motherGo('climb'); B.after = true; } else motherDone(); }
  } else if (B.st === 'climb') { const u = ease(lim(B.t / F.climb, 0, 1)); B.x = mix(B.from, slotX(), u); B.y = mix(B.fromY, up, u); if (u >= 1) { if (B.after) { B.after = false; motherGo('bare'); } else { motherGo('hang'); B.cool = F.cool; } } }
  else if (B.st === 'bare') { B.x += (slotX() - B.x) * Math.min(1, dt * 1.6); B.y = up + Math.sin(B.t * 2.4) * 7; if (B.t > F.bare) { motherGo('hang'); B.cool = F.cool; } }
  else if (B.st === 'fall') { B.vy += 1900 * dt; B.y += B.vy * dt; if (B.y >= low) { B.y = low; kick(0.95); hitStop = Math.max(hitStop, 0.07); snd(48, 0.7, 'square', 0.13, 24); Sound.hiss(0.4, 0.2, 500); dust(B.x - 40, B.floor, 12, -1); dust(B.x + 40, B.floor, 12, 1); motherGo('back'); } }
  else if (B.st === 'back') { if (B.t > F.down) { if (!B.threads.some(o => o.t < 0)) B.threads = tieThreads(); B.from = B.x; B.fromY = B.y; B.after = false; motherGo('climb'); snd(180, 0.5, 'sawtooth', 0.05, 420); } }
  else if (B.st === 'open') { B.y += (low - B.y) * Math.min(1, dt * 9); if (B.t > F.open) { motherGo('idle'); B.cool = 0.25; } }
  else if (B.st === 'roar') { B.y += (low - B.y) * Math.min(1, dt * 6); kick(0.25); if (B.t > MOTHER.roar) { motherGo('idle'); B.cool = 0; } }
  for (const e of foes) if (e.timer !== undefined && e.k === 'egg' && (e.timer -= dt) <= 0) { if (e.st === 'idle') go(e, 'wind'); e.timer = undefined; }
  if (away || B.soft > 0 || B.st === 'side' || B.st === 'climb' || B.st === 'fall' || B.st === 'back' || B.st === 'open') return;
  if (B.y > B.floor - 110 ? Math.abs(P.x - B.x) < MOTHER.half + 6 && P.y > B.floor - MOTHER.tall : touches(B.x, B.y, 50)) hurt(1, B.x);
}

/* ---------- what sparks and flares do ---------- */
function motherAt(x, y, r) { if (!motherFights()) return false; const w = 64, h = 60; return ((x - BM.x) / (w + r)) ** 2 + ((y - BM.y) / (h + r)) ** 2 < 1; }
const motherOpen = () => BM.st === 'back' || BM.st === 'open';
function threadNear(x, y, r) {
  if (y > BM.y - 34) return null; for (const o of BM.threads) if (o.t < 0) { const [a, b, c, d] = threadLine(o), u = lim((y - b) / (d - b), 0, 1); if (Math.abs(a + (c - a) * u - x) < r) return o; } return null;
}
function shotAtMother(b) {                         // true if the spark is used up
  if (!motherFights() || b.hit.has(BM)) return false;
  if (BM.phase === 1 && BM.st !== 'fall' && BM.st !== 'back') {
    const o = threadNear(b.x, b.y, MOTHER.near + b.r); if (o && !b.hit.has(o)) { b.hit.add(o); if (BM.st !== 'bare') { puff(b.x, b.y, '#a597b2', 2, 60); return false; } burnThread(o, b.k === 'pal' ? b.dmg : Math.max(1, b.dmg * 0.75), b.x, b.y); return true; }
  }
  if (!motherAt(b.x, b.y, b.r)) return false; b.hit.add(BM); hitMother(b.dmg * (MOTHER.relic[b.k] || 1) * (motherOpen() ? 1 : MOTHER.shell), b, motherOpen()); return b.k !== 'pierce' && b.k !== 'blaze';
}
function burnThread(o, n, x, y) {
  o.hp -= n; puff(x, y, '#ffb12e', 6, 130); snd(900, 0.08, 'triangle', 0.03, 1500); if (o.hp > 0) return; o.t = 0;
  Sound.hiss(0.5, 0.16, 1800); snd(500, 0.4, 'sawtooth', 0.05, 1200); BM.vy = 0; BM.eggs = []; motherGo('fall'); BM.slot++; kick(0.4); hitStop = Math.max(hitStop, 0.05);
}
function blastMother(x, y) {
  if (!motherFights()) return; if (BM.st === 'bare') { const o = threadNear(x, y, 85); if (o) { burnThread(o, 9, x, y); return; } }
  if (motherAt(x, y, 46)) { const full = motherOpen() && BM.scorch <= 0; if (full) BM.scorch = MOTHER.scorch; hitMother(full ? MOTHER.flare : 0.6, { x, y }, full); }
}
function hitMother(n, b, open) {
  const B = BM; if (P.warp > 0 || !motherFights()) return; B.hp -= n; puff(b.x, b.y, open ? '#ffcf5a' : '#6a5a76', open ? 5 : 2);
  if (open) { B.hot = 0.07; snd(300, 0.07, 'sine', 0.05, 150); hitStop = Math.max(hitStop, 0.01); } else snd(760, 0.04, 'square', 0.012, 520);
  if (B.hp <= 0) { B.hp = 0; motherGo('die'); eb = []; picks = picks.filter(k => k.x < B.lo - T); for (const e of foes) puff(e.x, e.y, '#efeaf5', 8); foes = []; for (const o of B.threads) if (o.t < 0) o.t = 0; P.inv = 99; score.foes++; kick(1); hitStop = Math.max(hitStop, 0.16); snd(230, 1.6, 'sawtooth', 0.09, 40); Sound.hiss(0.8, 0.2, 600); return; }
  if (B.phase === 1 && B.hp <= MOTHER.hp * MOTHER.turn) {     // her web gives way for good
    B.phase = 2; B.n = 0; B.combo = 0; for (const o of B.threads) if (o.t < 0) o.t = 0; motherGo('roar'); kick(0.9); hitStop = Math.max(hitStop, 0.1); snd(90, 1.2, 'sawtooth', 0.12, 240); Sound.hiss(0.7, 0.2, 900); banner = { t: 'Her web is burning', d: 'Now she comes herself', l: 1.5, ml: 1.5 };
    drop('wax', B.lo + 70, B.floor - 60); drop('flares', B.hi - 70, B.floor - 60);
  }
}

/* ---------- the end: the fire takes the whole web, the wrapped candles burn again, and the floor opens on something blue ---------- */
const burnR = () => BM && (BM.st === 'die' || BM.st === 'gone') ? Math.max(0, BM.t - DAWN.fire) * DAWN.speed : 0;
const bright = () => BM && (BM.st === 'die' || BM.st === 'gone') ? lim(BM.cocoons.reduce((n, q) => n + q.lit, 0) / BM.cocoons.length, 0, 1) : 0;
const deepLook = () => BM && BM.open ? ease(lim((BM.t - DAWN.crack - 0.4) / 1.1, 0, 1)) : 0;
function moveDawn(dt) {
  const B = BM, R = burnR(); B.y += (B.floor - 58 - B.y) * Math.min(1, dt * 7);
  if (B.t < DAWN.fire + 2.4 && Math.random() < dt * 40) part(B.x + rnd(-50, 50), B.y + rnd(-30, 30), rnd(-20, 20), rnd(-160, -60), rnd(0.5, 1.1), Math.random() < 0.5 ? '#ffb12e' : '#ff7a2e', rnd(2, 4));
  if (R > 0 && Math.floor(B.t * 5) !== Math.floor((B.t - dt) * 5) && B.t < 5.5) Sound.hiss(0.4, 0.09, 700 + Math.floor(B.t * 5) * 90 % 800);
  let last = -9; for (const q of B.cocoons) if (q.t >= 0) last = Math.max(last, q.at);
  const next = B.cocoons.filter(q => q.t < 0 && Math.hypot(q.x - B.x, q.y - B.y) < R).sort((a, b) => Math.hypot(a.x - B.x, a.y - B.y) - Math.hypot(b.x - B.x, b.y - B.y))[0];
  if (next && B.t - last > DAWN.each) { next.t = 0; next.at = B.t; const n = B.cocoons.filter(q => q.t >= 0).length; puff(next.x, next.y + 40, '#ffcf5a', 14, 150); snd(392 * 2 ** ([0, 2, 4, 7, 9][n % 5] / 12 + Math.floor(n / 5) * 0.5), 0.6, 'triangle', 0.05, 392 * 2 ** ([0, 2, 4, 7, 9][n % 5] / 12 + Math.floor(n / 5) * 0.5)); }
  for (const q of B.cocoons) if (q.t >= 0) { q.t += dt; q.lit = Math.min(1, q.t / 0.5); }
  if (!B.open && B.t > DAWN.crack) { B.open = 1; L.hole = true; kick(1); snd(52, 1.2, 'sawtooth', 0.13, 26); snd(660, 2.4, 'sine', 0.05, 990); Sound.hiss(0.7, 0.2, 400); const [a, b] = L.mother.hole; for (let i = 0; i < 40; i++) part(rnd(a, b + 1) * T, B.floor + rnd(0, 40), rnd(-90, 90), rnd(-220, 60), rnd(0.5, 1.1), i % 2 ? '#5a4a66' : '#8fd8ff', rnd(3, 8), 900); }
  if (B.t > DAWN.end || (B.open && P.y > B.floor + 240)) { B.st = 'gone'; P.inv = 1; clearStage(); }
}

/* ---------- light ---------- */
function motherHoles(hole, cx, cy, a) {
  const B = BM; if (!B || B.st === 'sleep') return; const x = mix(B.px, B.x, a) - cx, y = mix(B.py, B.y, a) - cy, mid = (B.lo + B.hi) / 2 - cx;
  hole(mid, B.floor - 150 - cy, 560, 0.42); hole(x, y, 210, 0.55 + 0.35 * B.belly); if (B.bare) hole(x, y - 110, 220, 0.8 * B.bare);
  if (B.teach.t >= 0 && B.teach.t < 1.4) hole(x, y - 120, 170, 0.9); if (B.st === 'crouch' || B.st === 'dash') hole(x + B.face * 150, B.floor - 30 - cy, 230, 0.6);
  const R = burnR(); if (R) { hole(B.x - cx, B.y - cy, R * 1.25 + 60, 0.95); for (const q of B.cocoons) if (q.lit) hole(q.x - cx, q.y + 40 - cy, 230, 0.95 * q.lit); } if (B.open) hole(mid, B.floor + 40 - cy, 420, deepLook());
}
