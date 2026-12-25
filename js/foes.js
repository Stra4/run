/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Foes — how each enemy behaves. No randomness: the same stage always plays the same.
 * Rule for all: warn first (state 'wind', drawn above the darkness), then strike. Being shot never makes them faster.
 * x, y is the centre of the body. Uses the game's P, L, T, eb, snd, kick, dust, puff.
 * The blob hops towards him and falls apart into two small ones when beaten; they stay on the floor they know.
 * Some ask for more than sparks:
 *   shade     sparks pass through it in the dark, only light makes it solid (litAt). Duck when it rushes through
 *   snuffer   its cap stops whatever comes from the front. It hunts friends first; when the cap hits the floor it is stuck, and open
 *   egg       trembles when he comes near, then two mites crawl out. Broken or burnt before that, nothing does
 *   mite      a very small spider: scuttles to him, crouches, hops. Never two at the same moment from the same egg
 *   gloom     a slow cloud that swallows the light around it. The light of a flare dissolves it at once
 */
'use strict';
const FOE = {
  bat: { hp: 2, r: 13, sight: 290, wind: 0.6, dive: 1.0, rest: 1.7 },
  skull: { hp: 4, r: 17, sight: 400, wind: 0.6, rest: 2.0, flight: 1.0, g: 760 },
  spider: { hp: 3, r: 13, sight: 125, wind: 0.55, drop: 420, hang: 1.7, climb: 150, rest: 1.2 },
  charger: { hp: 5, r: 15, sight: 300, wind: 0.6, walk: 38, speed: 325, reach: 430, rest: 1.1 },
  shade: { hp: 3, r: 19, sight: 330, wind: 0.7, lock: 0.25, drift: 120, flee: 225, speed: 320, gap: 46, high: 38.6, rest: 1.5 },      // gap: px it keeps from the edge of his light · high: a duck goes under it, a spark thrown standing hits it
  snuffer: { hp: 5, r: 17, sight: 400, wind: 0.8, lock: 0.3, lift: 0.3, walk: 60, turn: 0.45, leap: 0.5, up: 84, far: 190, reach: 30, stuck: 1.15, rest: 0.9 },
  blob: { hp: 5, r: 17, sight: 380, wind: 0.6, leap: 0.6, up: 78, far: 165, rest: 0.8 },
  mini: { hp: 2, r: 11, sight: 420, wind: 0.5, leap: 0.45, up: 50, far: 120, rest: 0.65 },       // half a blob
  egg: { hp: 2, r: 15, sight: 185, wind: 1.1 },
  mite: { hp: 1, r: 9, sight: 420, wind: 0.5, leap: 0.4, up: 34, far: 100, walk: 78, rest: 0.8 },
  gloom: { hp: 4, r: 17, sight: 400, speed: 46, dark: 135, melt: 175 }        // dark: how far it swallows the light · melt: a flare this near dissolves it
};
const GLOW = 0.62;                                 // the part of a light that is bright enough for a Shade (its edge is almost dark)

function makeFoe([k, col, row], i) {
  const F = FOE[k], x = (col + 0.5) * T, y = row * T;
  const e = { k, x, y, hp: F.hp, r: F.r, st: 'idle', t: 0, cool: 0.5, clock: i * 1.7, hot: 0, face: -1 };
  if (k === 'skull') e.y -= 17; if (k === 'charger') e.y -= 14;
  if (k === 'blob' || k === 'egg' || k === 'mite') { e.y -= e.r; e.floor = y; }
  if (k === 'gloom') { e.y -= 70; e.floor = y; }
  if (k === 'snuffer') { e.y -= 17; e.floor = y; e.tx = x; e.back = 0; e.blocked = 0; }
  if (k === 'shade') { e.y -= 62; e.floor = y; e.sag = 9; e.lit = false; e.passed = 0; }     // sag: its cloak hangs lower than its middle, and sparks find that too
  if (k === 'shade' || k === 'snuffer' || k === 'blob' || k === 'gloom' || k === 'egg' || k === 'mite') {          // the ground it knows: as far as the stone goes on without a pit or a high step
    const ok = c => (k === 'shade' || k === 'gloom' ? [row - 1, row, row + 1] : [row]).some(r => L.tile(c, r) === 1 && L.tile(c, r - 1) !== 1); let a = col, b = col;
    while (a > 0 && ok(a - 1)) a--; while (b < L.w - 1 && ok(b + 1)) b++; e.lo = (a + 0.5) * T; e.hi = (b + 0.5) * T;
  }
  if (k === 'spider') { e.y += 8; let r = row; while (r < L.h && !L.at(col, r)) r++; e.low = r * T - 38; }
  e.px = e.x; e.py = e.y; e.hx = e.x; e.hy = e.y; return e;
}
const go = (e, st) => { e.st = st; e.t = 0; };

const ACT = {
  bat(e, F, dt, dx, dy) {                            // hovers, folds its wings, swoops through where you stood
    if (e.st === 'idle') {
      e.x = e.hx + Math.sin(e.clock * 1.3) * 16; e.y = e.hy + Math.sin(e.clock * 2.6) * 7;
      if (e.cool <= 0 && Math.abs(dx) < F.sight && dy > 10 && dy < 330) { go(e, 'wind'); snd(900, 0.12, 'triangle', 0.03, 1300); }
    } else if (e.st === 'wind') {
      e.y -= 22 * dt;
      if (e.t >= F.wind) {
        const ex = e.x + lim(2 * dx, -300, 300), free = !L.at(Math.floor(ex / T), Math.floor(e.y / T));
        e.path = { x: e.x, y: e.y, tx: P.x, ty: P.y - 20, ex: free ? ex : e.x }; go(e, 'dive'); snd(700, 0.3, 'triangle', 0.03, 200);
      }
    } else {
      const u = Math.min(1, e.t / F.dive), a = e.path, v = 1 - u;   // a curve that touches the target half way
      e.x = v * v * a.x + 2 * u * v * (2 * a.tx - (a.x + a.ex) / 2) + u * u * a.ex;
      e.y = v * v * a.y + 2 * u * v * (2 * a.ty - a.y) + u * u * a.y;
      if (u >= 1) { e.hx = e.x; e.clock = 0; e.cool = F.rest; go(e, 'idle'); }
    }
  },
  skull(e, F, dt, dx, dy) {                          // stands still and lobs a slow ball at you: shoot it down or step aside
    if (e.st === 'idle') { if (e.cool <= 0 && Math.abs(dx) < F.sight && Math.abs(dy) < 270) go(e, 'wind'); }
    else if (e.t >= F.wind) {
      const f = F.flight; eb.push({ x: e.x, y: e.y - 12, px: e.x, py: e.y - 12, vx: lim(dx / f, -330, 330), vy: (dy + 12 - 0.5 * F.g * f * f) / f, g: F.g, r: 7, l: 4 });
      snd(180, 0.18, 'square', 0.035, 90); e.cool = F.rest; go(e, 'idle');
    }
  },
  spider(e, F, dt, dx) {                             // the thread shakes, it drops, hangs, climbs back
    if (e.st === 'idle') { if (e.cool <= 0 && Math.abs(dx) < F.sight && P.y > e.y) { go(e, 'wind'); snd(1100, 0.1, 'square', 0.012, 800); } }
    else if (e.st === 'wind') { if (e.t >= F.wind) go(e, 'drop'); }
    else if (e.st === 'drop') { e.y += F.drop * dt; if (e.y >= e.low) { e.y = e.low; go(e, 'hang'); } }
    else if (e.st === 'hang') { e.y = e.low + Math.sin(e.t * 5) * 4 * Math.min(1, e.t); if (e.t >= F.hang) go(e, 'climb'); }
    else { e.y -= F.climb * dt; if (e.y <= e.hy) { e.y = e.hy; e.cool = F.rest; go(e, 'idle'); } }
  },
  charger(e, F, dt, dx, dy) {                        // strolls; sees you, digs in, runs. Jump over it
    const row = Math.floor(e.y / T);
    const blocked = d => { const c = Math.floor((e.x + d * 18) / T); return L.at(c, row) === 1 ? 'wall' : !L.at(c, row + 1) ? 'edge' : ''; };
    if (e.st === 'idle') {
      if (blocked(e.face) || Math.abs(e.x - e.hx) > 90 && Math.sign(e.x - e.hx) === e.face) e.face *= -1;
      e.x += e.face * F.walk * dt;
      let clear = Math.abs(dx) < F.sight && Math.abs(P.y - (e.y + 14)) < 60;
      for (let c = Math.floor(Math.min(P.x, e.x) / T); clear && c <= Math.floor(Math.max(P.x, e.x) / T); c++) if (L.at(c, row) === 1) clear = false;
      if (clear && e.cool <= 0) { e.face = Math.sign(dx) || 1; go(e, 'wind'); snd(140, 0.4, 'sawtooth', 0.04, 260); }
    } else if (e.st === 'wind') { if (e.t >= F.wind) { e.from = e.x; go(e, 'charge'); } }
    else if (e.st === 'charge') {
      const b = blocked(e.face);
      if (b || Math.abs(e.x - e.from) > F.reach) { if (b === 'wall') { kick(0.25); snd(70, 0.2, 'square', 0.05); dust(e.x, e.y + 14, 8); } go(e, 'rest'); }
      else { e.x += e.face * F.speed * dt; if (Math.floor(e.t * 14) !== Math.floor((e.t - dt) * 14)) dust(e.x - e.face * 12, e.y + 14, 1, -e.face); }
    } else if (e.t >= F.rest) { e.hx = e.x; e.cool = 0.4; go(e, 'idle'); }
  },
  shade(e, F, dt, dx) {                              // stays where his light ends, backs away before it, then rushes through to the other side
    const R = lightBase() * GLOW + F.gap, here = P.x > e.lo - 70 && P.x < e.hi + 70 && Math.abs(P.y - e.floor) < 150 && Math.abs(dx) < F.sight, sway = Math.sin(e.clock * 2.1) * 7;
    const to = (x, y, v) => { const a = lim(x, e.lo, e.hi) - e.x, b = y - e.y, d = Math.hypot(a, b); if (d > 1) { const m = Math.min(d, v * dt) / d; e.x += a * m; e.y += b * m; } };
    if (e.st === 'idle') {
      if (!here) e.cool = Math.max(e.cool, 0.9);    // its eyes come first, the rush later
      if (here) to(P.x - (Math.sign(dx) || 1) * R, P.y - F.high - 12 + sway, Math.abs(dx) < R ? F.flee : F.drift); else to(e.hx, e.hy + sway, F.drift * 0.5);
      if (here && e.cool <= 0 && Math.abs(dx) < R + 40) { e.dir = Math.sign(dx) || 1; go(e, 'wind'); snd(150, 0.6, 'sine', 0.06, 420); }
    } else if (e.st === 'wind') {
      if (e.t < F.wind - F.lock) { e.y += lim(P.y - F.high - e.y, -230 * dt, 230 * dt); e.goal = P.x; e.dir = Math.sign(dx) || e.dir; e.x = lim(e.x - e.dir * (Math.abs(dx) < R ? F.flee : 26) * dt, e.lo, e.hi); }
      if (e.t >= F.wind) { e.goal = lim(e.goal + e.dir * R, e.lo, e.hi); go(e, 'dash'); snd(420, 0.5, 'sine', 0.07, 110); Sound.hiss(0.3, 0.05, 900); }
    } else {
      e.x += e.dir * F.speed * dt; if (Math.random() < dt * 40) part(e.x - e.dir * 14, e.y + rnd(-14, 18), -e.dir * 20, rnd(-14, 14), rnd(0.25, 0.5), e.lit ? '#6b5a90' : '#2a2238', rnd(3, 6));
      if ((e.x - e.goal) * e.dir >= 0) { e.cool = F.rest; go(e, 'idle'); }
    }
  },
  snuffer(e, F, dt) {                                // comes with the cap before it, raises it, leaps. Leave the mark, then strike while it is stuck
    let q = P; for (const f of pals) if (!f.join && Math.abs(f.y - e.floor) < 50 && Math.abs(f.x - e.x) < F.sight && (q === P || Math.abs(f.x - e.x) < Math.abs(q.x - e.x))) q = f;     // a friend of his is what it wants most
    const dx = q.x - e.x, near = Math.abs(dx) < F.sight && Math.abs(q.y - e.floor) < 130 && q.x > e.lo - 90 && q.x < e.hi + 90;
    const aim = () => { const p = pals.includes(e.prey) ? e.prey : P; e.tx = lim(p.x, Math.max(e.lo, e.x - F.far - 30), Math.min(e.hi, e.x + F.far + 30)); if (Math.abs(e.tx - e.x) > 4) e.face = Math.sign(e.tx - e.x); };     // the mark
    if (e.st === 'idle') {
      e.go = false; if (!near) return;
      if ((dx > 0) !== (e.face > 0) && Math.abs(dx) > 6) { e.back += dt; if (e.back > F.turn) { e.face *= -1; e.back = 0; } return; } e.back = 0;       // slow to turn around
      if (Math.abs(dx) > 100) { const x = e.x + e.face * F.walk * dt; if (x > e.lo && x < e.hi) { e.x = x; e.go = true; } }
      if (e.cool <= 0 && Math.abs(dx) < F.far && Math.abs(q.y - e.floor) < 60) { e.prey = q; go(e, 'wind'); aim(); snd(170, 0.6, 'sawtooth', 0.035, 330); }
    } else if (e.st === 'wind') {
      if (e.t < F.wind - F.lock) aim();
      if (e.t >= F.wind) { e.from = e.x; go(e, 'leap'); snd(260, 0.3, 'triangle', 0.045, 520); dust(e.x, e.floor, 5); }
    } else if (e.st === 'leap') {
      const u = Math.min(1, e.t / F.leap); e.x = e.from + (e.tx - e.from) * u; e.y = e.floor - 17 - 4 * F.up * u * (1 - u);
      if (u >= 1) {
        e.y = e.floor - 17; go(e, 'stuck'); kick(0.22); snd(120, 0.25, 'square', 0.06, 45); snd(1500, 0.16, 'triangle', 0.03, 700); dust(e.x - 20, e.floor, 4, -1); dust(e.x + 20, e.floor, 4, 1);
        if (Math.abs(P.x - e.x) < F.reach && P.y > e.floor - 60) hurt(1, e.x + (P.x <= e.x ? 1 : -1)); else crushPals(e.x, e.floor, F.reach);
      }
    } else if (e.t >= F.stuck) { e.cool = F.rest; go(e, 'idle'); }
  },
  blob(e, F, dt, dx) {                             // sinks down flat, then hops to where he stands, never further than one hop
    const flat = e.floor - e.r;
    if (e.st === 'born') {                         // half of a larger one, thrown aside
      const u = Math.min(1, e.t / 0.4); e.x = lim(e.from + e.side * 44 * u, e.lo, e.hi); e.y = flat - 130 * u * (1 - u); if (u >= 1) go(e, 'idle');
    } else if (e.st === 'idle') {
      e.y = flat; if (e.cool <= 0 && Math.abs(dx) < F.sight && Math.abs(P.y - e.floor) < 150 && P.x > e.lo - 160 && P.x < e.hi + 160) { go(e, 'wind'); snd(150, 0.35, 'sine', 0.05, 90); }
    } else if (e.st === 'wind') {
      if (e.t >= F.wind) { e.from = e.x; e.tx = lim(e.x + lim(dx, -F.far, F.far), e.lo, e.hi); go(e, 'hop'); snd(120, 0.25, 'sine', 0.07, 330); dust(e.x, e.floor, 4); }
    } else {
      const u = Math.min(1, e.t / F.leap); e.x = e.from + (e.tx - e.from) * u; e.y = flat - 4 * F.up * u * (1 - u);
      if (u >= 1) { e.y = flat; e.cool = F.rest; go(e, 'idle'); dust(e.x, e.floor, 4); snd(90, 0.14, 'sine', 0.06, 50); }
    }
  },
  egg(e, F, dt, dx) {                              // sits still. The longer he stays near, the harder it shakes
    if (e.st === 'idle') { if (Math.abs(dx) < F.sight && Math.abs(P.y - e.floor) < 130 && P.warp <= 0) { go(e, 'wind'); snd(620, 0.1, 'triangle', 0.03, 900); } }
    else { if (Math.floor(e.t / 0.28) !== Math.floor((e.t - dt) / 0.28)) snd(500 + e.t * 400, 0.05, 'square', 0.014, 300); if (e.t >= F.wind) hatch(e); }
  },
  mite(e, F, dt, dx) {
    const flat = e.floor - e.r;
    if (e.st === 'born') { const u = Math.min(1, e.t / 0.4); e.x = lim(e.from + e.side * 40 * u, e.lo, e.hi); e.y = flat - 120 * u * (1 - u); if (u >= 1) go(e, 'idle'); }
    else if (e.st === 'idle') {
      e.y = flat; if (Math.abs(dx) > F.sight || Math.abs(P.y - e.floor) > 150) return;
      if (Math.abs(dx) > 70) e.x = lim(e.x + Math.sign(dx) * F.walk * dt, e.lo, e.hi);
      if (e.cool <= 0 && Math.abs(dx) < F.far + 20 && Math.abs(P.y - e.floor) < 100) { go(e, 'wind'); snd(1300, 0.08, 'square', 0.012, 900); }
    } else if (e.st === 'wind') { if (e.t >= F.wind) { e.from = e.x; e.tx = lim(e.x + lim(dx, -F.far, F.far), e.lo, e.hi); go(e, 'hop'); snd(700, 0.1, 'triangle', 0.025, 1100); } }
    else { const u = Math.min(1, e.t / F.leap); e.x = e.from + (e.tx - e.from) * u; e.y = flat - 4 * F.up * u * (1 - u); if (u >= 1) { e.y = flat; e.cool = F.rest; go(e, 'idle'); } }
  },
  gloom(e, F, dt, dx, dy) {                        // drifts after him, slower than he walks, and never leaves its own ground
    if (flareNear(e.x, e.y, F.melt)) { melt(e); return; }
    const near = Math.abs(dx) < F.sight && Math.abs(P.y - e.floor) < 230 && P.warp <= 0, d = Math.hypot(dx, dy) || 1;
    if (e.st === 'idle') { e.y += (e.hy + Math.sin(e.clock * 1.4) * 9 - e.y) * Math.min(1, dt * 2); if (near) go(e, 'hunt'); }
    else if (e.st === 'full') { e.x -= (Math.sign(dx) || e.face) * 85 * dt; e.y -= 45 * dt; if (e.t > 1.3) go(e, 'hunt'); }        // it has had a bite: it backs away for a moment
    else {
      e.x += (dx / d + Math.sin(e.clock * 2) * 0.4) * F.speed * dt; e.y += (dy / d + Math.cos(e.clock * 2) * 0.4) * F.speed * dt; if (!near) { e.hx = e.x; e.hy = e.y; go(e, 'idle'); }
    }
    e.x = lim(e.x, e.lo, e.hi); e.y = lim(e.y, e.floor - 170, e.floor - 20);
  }
};
const flareNear = (x, y, r) => glows.some(g => !g.bare && (g.x - x) ** 2 + (g.y - y) ** 2 < r * r);
function melt(e) { hitFoe(e, 99, { x: e.x, y: e.y, vx: 0 }); puff(e.x, e.y, '#ffcf5a', 22, 260); say(e.x, e.y - 34, 'Dissolved', '#ffe38a'); }
/* a beaten blob: two halves. They wait here until every foe has been looked at, so that the blow that split it never strikes them too */
let born = [];
function split(e) {
  for (const s of [-1, 1]) {
    const q = { ...e, r: FOE.mini.r, hp: FOE.mini.hp, small: true, side: s, from: e.x, st: 'born', t: 0, hot: 0, cool: s < 0 ? 0.45 : 1.05, clock: e.clock + s }; q.px = q.x; q.py = q.y; born.push(q);      // they never hop together
  }
  snd(300, 0.25, 'sine', 0.08, 620);
}

/* the egg opens: two mites, thrown to its sides, harmless until they stand */
function hatch(e) {
  for (const s of [-1, 1]) { const q = { ...e, k: 'mite', r: FOE.mite.r, hp: FOE.mite.hp, small: true, side: s, from: e.x, st: 'born', t: 0, hot: 0, cool: s < 0 ? 0.35 : 0.95, clock: e.clock + s }; q.px = q.x; q.py = q.y; born.push(q); }
  e.hp = 0; score.hatched = (score.hatched || 0) + 1; puff(e.x, e.y, '#efeaf5', 14, 190); snd(420, 0.16, 'square', 0.04, 140); Sound.hiss(0.14, 0.06, 2400);
}

/* is there real light here? Candle's own, torches, flares, chandeliers, candles that woke. Never sparks: they only pass */
function litAt(x, y) {
  const by = (a, b, r) => (x - a) ** 2 + (y - b) ** 2 < r * r;
  return (P.warp <= 0 && by(P.x, P.y - 30, lightBase() * GLOW)) || torches.some(q => q.lit && by(q.x, q.y - 66, 150)) || glows.some(g => by(g.x, g.y, 112 * Math.min(1, g.l))) || booms.some(b => by(b.x, b.y, 200)) || fires.some(q => by((q.c + 0.5) * T, (q.r + 0.5) * T, 95)) ||
    flares.some(f => by(f.x, f.y, 72)) || chands.some(o => by(o.x, o.y - 14, 112)) || vigils.some(v => v.k > 0.6 && by(v.x, v.y - (v.path ? 50 : 22), v.path ? 125 : 54)) || (!!G && G.lamps.some(q => q.lit && by(q.x, q.y - 92, 190)));
}
/* does the cap of a Snuffer stop this spark? Only from the front, and only while it holds the cap before it: steep sparks, and sparks from behind, find it */
function capStops(e, b) {
  if (e.k !== 'snuffer' || (e.st === 'wind' && e.t > FOE.snuffer.lift) || e.st === 'leap' || e.st === 'stuck' || b.vx * e.face > -60 || Math.abs(b.vy) > Math.abs(b.vx) * 0.6) return false;
  const d = (b.x - e.x) * e.face; return d > 4 && d < 40 + b.r && Math.abs(b.y - e.y) < 25 + b.r;
}
function blockSpark(e, b) {
  if (b.n > 0) { b.n--; b.vx *= -1; } else b.l = 0;  // the prism comes back
  puff(b.x, b.y, '#e6c878', 3); snd(1900, 0.05, 'square', 0.014, 1600); if (++e.blocked > 4 && e.clock > (e.said || 0)) { say(e.x, e.y - 50, 'Get behind it!', '#ffcf5a'); e.said = e.clock + 3; }
}
function passThrough(e, b) {
  b.hit.add(e); puff(b.x, b.y, '#3a2f55', 2, 70); if (++e.passed > 2 && e.clock > (e.said || 0)) { say(e.x, e.y - 46, 'Only in the light!', '#d8c8ff'); e.said = e.clock + 3; }
}

function moveFoe(e, dt) {
  e.hot -= dt; if (Math.abs(e.x - cam.x - VW / 2) > VW / 2 + 90 || (lifting() && !e.trap)) return;       // asleep until almost on screen
  e.clock += dt; e.t += dt; if (e.st === 'idle') e.cool -= dt;
  const F = e.small && e.k === 'blob' ? FOE.mini : FOE[e.k], calm = P.warp > 0;                                          // nobody attacks a flame that is out
  if (calm && e.st === 'idle') e.cool = Math.max(e.cool, 0.8);
  ACT[e.k](e, F, dt, P.x - e.x, P.y - 20 - e.y);
  if (e.hp <= 0) return;
  if (e.trap) e.x = lim(e.x, (e.trap.x0 + 1) * T + e.r, e.trap.x1 * T - e.r);      // an ambush stays between its bars
  if (e.k !== 'charger' && e.k !== 'snuffer') e.face = e.st === 'dash' || (e.k === 'shade' && e.st === 'wind') ? e.dir : P.x < e.x ? -1 : 1;
  if (e.k === 'shade') { const was = e.lit; e.lit = litAt(e.x, e.y); if (e.lit && !was) { puff(e.x, e.y, '#8a78b8', 6, 90); Sound.hiss(0.16, 0.035, 2600); } }
  if (e.k !== 'egg' && !(e.k === 'mite' && e.st === 'born') && touches(e.x, e.y, e.r * 0.78)) { hurt(1, e.x); if (e.k === 'gloom') go(e, 'full'); }
}
/* does a circle touch the hero? (a little smaller than drawn, on purpose) */
function touches(x, y, r) {
  const h = tall() - 3, nx = lim(x, P.x - 8, P.x + 8), ny = lim(y, P.y - h, P.y);
  return (x - nx) ** 2 + (y - ny) ** 2 < r * r;
}
