/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The great moments of the stages: the floor that gives way (stage 1) and the dark that hunts (stage 2),
 * with the coffins that stand in the way. Nothing here is random for the player: random numbers only move dust and stones.
 */
'use strict';
const CAVE = { creak: 1.5, gravity: 1900, fall: 850 };      // s of warning, then how the pieces of the floor fall
const CHASE = {
  wake: 0.9,            // s the dark stands still when it opens its eyes
  start: 360,           // px behind Candle at that moment
  speed: 204,           // px/s; Candle runs at 215
  cap: 340, catchUp: 330,   // it never stays further behind than `cap`: then it moves at `catchUp`
  hurt: 2
};
let cave = null, chase = null, coffins = [], debris = [];

function setMoments() {                            // at the start of a stage
  const q = L.collapse; cave = q ? { ...q, st: 'wait', t: 0 } : null; debris = []; setLift(); setBridge();
  if (cave && P.y > cave.low * T) { cave.st = 'done'; L.fell = true; }          // started below
  chase = L.chase ? { ...L.chase, st: 'wait', t: 0, x: 0, px: 0, y: 0, k: 0 } : null;
  if (chase) for (let c = chase.x0 - 1; c < L.chase.gate; c += 4) {             // the way ahead is lit from the start
    let r = 1; while (r < L.h && !(L.tile(c, r) === 1 && L.tile(c, r - 1) !== 1)) r++;
    if (r < L.h && !L.coffins.some(o => o[0] === c)) vigils.push({ x: (c + 0.5) * T, y: r * T, k: 1, path: true });
  }
}
function resetMoments(x0) {                        // from fill(): the start, or back at a torch
  coffins = coffins.filter(o => o.x <= x0).concat((L.coffins || []).map(([c, r]) => ({ x: (c + 0.5) * T, y: r * T, c, r, hp: 2, hot: 0 })).filter(o => o.x > x0));
  resetSilk(x0); solidCoffins(); G = makeSnuffer(); GB = makeGreat(); BM = makeMother(); L.hole = false; resetLift(); resetBridge();
  if (chase) { const past = P.check.x > chase.gate * T; chase.st = past ? 'done' : 'wait'; chase.k = 0; if (past) L.bars = [chase.gate]; for (const v of vigils) if (v.path) { v.dark = past; v.k = past ? 0 : 1; } }
}
function solidCoffins() { L.solid.clear(); for (const o of coffins) if (o.hp > 0) for (const d of [1, 2]) L.solid.add((o.r - d) * L.w + o.c); solidSilk(); }
function hitCoffin(o, n, b) {
  o.hp -= n; o.hot = 0.07; puff(b.x, b.y, '#ffcf5a', 4); if (o.hp > 0) { snd(260, 0.07, 'square', 0.03, 150); return; }
  solidCoffins(); kick(0.25); hitStop = Math.max(hitStop, 0.02); snd(170, 0.2, 'square', 0.05, 60); Sound.hiss(0.16, 0.08, 1500);
  for (let i = 0; i < 16; i++) part(o.x + rnd(-16, 16), o.y - rnd(6, 90), rnd(-60, 230), rnd(-260, -30), rnd(0.4, 0.8), ['#4d301c', '#2c1a12', '#7a5a34'][i % 3], rnd(4, 9), 900);
}

const falling = () => !!cave && cave.st === 'fall' && !P.ground && P.y > cave.y * T + 4;
const chasing = () => !!chase && (chase.st === 'wake' || chase.st === 'run');
/* which rows of the map the picture may show */
const camTop = () => cave && cave.st === 'done' ? cave.low : lift && lift.st === 'done' ? lift.low : 0;
const camBottom = () => cave && (!L.fell || (cave.st === 'fall' && P.x < cave.x0 * T)) ? L.zones[0].rows : lift && lift.st !== 'done' ? lift.rows : L.h;

function moveMoments(dt) {
  for (const o of coffins) o.hot -= dt;
  if (cave) moveCave(dt); if (chase) moveChase(dt);
}

/* ---------- 1. the floor gives way: it creaks, cracks, and falls with Candle. No wax is lost ---------- */
function moveCave(dt) {
  const q = cave; q.t += dt;
  if (q.st === 'wait') { if (P.warp <= 0 && P.ground && P.x > q.at * T && P.y <= q.y * T + 1) { q.st = 'creak'; q.t = 0; snd(90, 0.5, 'sawtooth', 0.06, 140); Sound.hiss(0.3, 0.08, 900); kick(0.3); } }
  else if (q.st === 'creak') {
    const k = q.t / CAVE.creak; kick(0.16 + 0.24 * k);
    if (Math.floor(q.t * 5) !== Math.floor((q.t - dt) * 5)) { snd(rnd(70, 130), 0.2, 'sawtooth', 0.03 + 0.03 * k, 60); Sound.hiss(0.12, 0.05, 1400); }
    if (Math.random() < dt * 70 * k) { const x = rnd(q.x0, q.x1 + 1) * T; part(x, q.y * T - 2, rnd(-30, 30), rnd(-120, -30), rnd(0.3, 0.7), '#8d7f86', rnd(2, 5), 700); }
    if (Math.random() < dt * 40) part(rnd(q.x0, q.x1 + 1) * T, cam.y, rnd(-8, 8), rnd(60, 160), rnd(0.6, 1.2), 'rgba(190,170,190,.6)', rnd(2, 5), 300);
    if (q.t >= CAVE.creak) breakFloor(q);
  } else if (q.st === 'fall') {
    if (q.more > 0 && P.y > q.y * T + 60 && q.t > q.next) {       // stones and beams come down with him
      q.more--; q.next = q.t + 0.07; const beam = q.more % 5 === 0, x = rnd(q.x0 + 0.7, q.x1 + 0.3) * T;
      debris.push({ k: beam ? 'beam' : 'stone', x, y: P.y - rnd(230, 330), px: x, py: P.y - 300, vx: rnd(-30, 30), vy: rnd(620, 800), a: rnd(0, 6), va: rnd(-3, 3), s: beam ? rnd(100, 150) : rnd(9, 20), wait: 0 });
    }
    if (P.ground && P.y > q.low * T) {
      q.st = 'done'; kick(0.9); hitStop = Math.max(hitStop, 0.06); snd(60, 0.6, 'square', 0.1, 28); Sound.hiss(0.5, 0.2, 500); dust(P.x, P.y, 16);
      const t = torches.find(o => o.x === (q.torch + 0.5) * T); if (t && !t.lit) lightTorch(t); P.safe = { ...P.check };
      banner = { t: 'The Hanging Galleries', d: 'There is no way back up', l: 2.4, ml: 2.4 };
    }
  }
  for (const o of debris) {
    if ((o.wait -= dt) > 0) continue;
    o.vy = Math.min(CAVE.fall, o.vy + CAVE.gravity * dt); o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.va * dt; o.x = lim(o.x, q.x0 * T + 26, (q.x1 + 1) * T - 26);
    if (o.y > q.land * T - 14) { o.gone = true; for (let i = 0; i < 5; i++) part(o.x + rnd(-20, 20), q.land * T - 6, rnd(-150, 150), rnd(-220, -40), rnd(0.3, 0.7), i % 2 ? '#6b626e' : '#8d7f86', rnd(3, 7), 800); if (o.k !== 'stone') { kick(0.35); snd(75, 0.2, 'square', 0.04, 35); } }
  }
  debris = debris.filter(o => !o.gone);
}
function breakFloor(q) {
  q.st = 'fall'; q.t = 0; q.more = 22; q.next = 0; L.fell = true; P.safe = { x: (q.torch + 0.5) * T, y: q.land * T };
  kick(1); snd(55, 1.1, 'sawtooth', 0.12, 26); snd(140, 0.4, 'square', 0.06, 40); Sound.hiss(0.6, 0.24, 350);
  const n = (q.x1 - q.x0 + 1) / 2, h = q.thick * T / 2;
  for (let i = 0; i < n; i++) for (const r of [0, 1]) {             // two columns wide, in two layers; the lower one goes first
    const x = (q.x0 + i * 2 + 1) * T, y = q.y * T + (r + 0.5) * h, off = Math.abs(x - P.x) / T;
    debris.push({ k: 'slab', i, r, x, y, px: x, py: y, vx: rnd(-14, 14), vy: 0, a: 0, va: rnd(-0.7, 0.7), wait: r ? off * 0.012 : 0.03 + off * 0.022 });
  }
  for (let i = 0; i < 40; i++) part(rnd(q.x0, q.x1 + 1) * T, q.y * T + rnd(-4, 30), rnd(-140, 140), rnd(-280, 40), rnd(0.4, 1), i % 2 ? '#8d7f86' : '#54361f', rnd(3, 8), 900);
}
function breakDebris(o) { o.gone = true; for (let i = 0; i < 7; i++) part(o.x, o.y, rnd(-150, 150), o.vy * 0.6 + rnd(-160, 60), rnd(0.3, 0.6), i % 2 ? '#8a8290' : '#ffcf5a', rnd(3, 6), 600); snd(150, 0.12, 'square', 0.04, 60); }

/* ---------- 2. the dark that hunts: the candles go out behind him. One mistake is forgiven, two are not ---------- */
function moveChase(dt) {
  const q = chase; q.t += dt; q.k = lim(q.k + (q.st === 'shut' || q.st === 'done' ? 7 : -7) * dt, 0, 1);
  if (q.st === 'wait') {
    if (P.warp <= 0 && P.x > q.x0 * T) { q.st = 'wake'; q.t = 0; q.x = q.px = P.x - CHASE.start; kick(0.5); snd(48, 1.4, 'sawtooth', 0.11, 90); Sound.hiss(0.7, 0.12, 250); banner = { t: 'Run!', d: 'The dark is coming', l: 1.5, ml: 1.5 }; }
    return;
  }
  if (q.st === 'done' || q.st === 'ate') return;
  if (q.st === 'wake') { if (q.t >= CHASE.wake) q.st = 'run'; }
  else if (q.st === 'run') {
    if (P.warp > 0) q.x = Math.min(q.x, P.safe.x - 190);             // he fell in a pit: that was the one mistake
    else q.x += (P.x - q.x > CHASE.cap ? CHASE.catchUp : CHASE.speed) * dt;
    if (Math.floor(q.t * 2.2) !== Math.floor((q.t - dt) * 2.2)) { snd(52, 0.22, 'sine', 0.12, 38); kick(0.13); }
    if (P.warp <= 0 && P.x - 8 < q.x) {
      q.st = 'ate'; hurt(CHASE.hurt);
      if (!P.out) { P.back = true; P.warp = 1.3; P.vx = P.vy = 0; banner = { t: 'The dark caught you', d: 'Back to the torch', l: 2, ml: 2 }; }
      return;
    }
    if (P.x > (q.gate + 1.4) * T) { q.st = 'shut'; q.t = 0; L.bars = [q.gate]; kick(0.8); hitStop = Math.max(hitStop, 0.05); snd(80, 0.5, 'square', 0.1, 32); Sound.hiss(0.3, 0.2, 700); dust((q.gate + 0.5) * T, q.y * T, 14); }
  } else if (q.st === 'shut') { q.x = Math.min(q.x + 420 * dt, q.gate * T + 6); if (q.t > 3.2) q.st = 'done'; }
  for (const v of vigils) if (v.path && !v.dark && v.x < q.x + 46) { v.dark = true; for (let i = 0; i < 4; i++) part(v.x + rnd(-14, 14), v.y - 30, rnd(-6, 20), rnd(-60, -20), rnd(0.5, 0.9), '#8a8090', rnd(3, 5)); snd(rnd(300, 380), 0.12, 'triangle', 0.03, 90); }
  foes = foes.filter(e => e.x > q.x || e.x < (q.x0 - 2) * T);         // it swallows whatever it reaches
}

/* ---------- drawing ---------- */
function drawMoments(c, seen, a) {                 // under the darkness
  if (cave && !L.fell && seen((cave.x0 + cave.x1) / 2 * T, 500)) { const j = cave.st === 'creak' ? cave.t / CAVE.creak * 1.6 : 0, s = getSlab(), k = sliceK(); c.drawImage(s, cave.x0 * T + rnd(-j, j), cave.y * T + rnd(0, j), s.width / k, s.height / k); }
  for (const o of debris) {
    c.save(); c.translate(mix(o.px, o.x, a), mix(o.py, o.y, a)); c.rotate(o.a);
    if (o.k === 'slab') { const s = getSlab(), k = sliceK(), w = 2 * T, h = cave.thick * T / 2; c.drawImage(s, o.i * w * k, o.r * h * k, w * k, h * k, -w / 2, -h / 2, w, h); } else Art.debris(c, o.k, o.s);
    c.restore();
  }
  if (GB && GB.k > 0) for (const x of [L.great.x0, L.great.x1]) if (seen(x * T)) Art.bars(c, x * T, L.great.y * T, GB.k, 420);
  if (BM && BM.k > 0) for (const x of [L.mother.x0, L.mother.x1]) if (seen(x * T)) Art.bars(c, x * T, L.mother.y * T, BM.k, 420);
  for (const o of coffins) if (o.hp > 0 && seen(o.x)) Art.coffin(c, o.x, o.y, o.hot > 0);
  if (chase && chase.k > 0 && seen(chase.gate * T)) Art.bars(c, chase.gate * T, chase.y * T, chase.k, 420);
  if (G && G.k > 0) for (const x of [L.snuffer.x0, L.snuffer.x1]) if (seen(x * T)) Art.bars(c, x * T, L.snuffer.y * T, G.k, 420);
}
function momentHoles(hole, cx, cy) {
  if (cave && cave.st === 'creak') hole((cave.x0 + 7) * T - cx, cave.y * T - cy, 330, 0.55 * cave.t / CAVE.creak);
  if (falling()) hole(P.x - cx, P.y - 40 - cy, 300, 0.75);           // the way down can be seen
}
function drawMomentSigns(c, cx, cy, a) {           // above the darkness
  if (cave && cave.st === 'creak') Art.crackedFloor(c, cave.x0 * T, (cave.x1 + 1) * T, cave.y * T, cave.t / CAVE.creak);
  if (chase && chase.st !== 'wait' && chase.st !== 'done') {
    const k = chase.st === 'wake' ? Math.min(1, chase.t / 0.6) : chase.st === 'shut' ? lim((3.2 - chase.t) / 1.4, 0, 1) : 1;
    Art.darkWall(c, mix(chase.px, chase.x, a), cx, cy, VIEW_H, k, now, chase.st === 'shut' ? chase.gate * T + 10 : 1e9);
  }
}
