/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Foes — how each enemy behaves. No randomness: the same stage always plays the same.
 * Rule for all: warn first (state 'wind', drawn above the darkness), then strike. Being shot never makes them faster.
 * x, y is the centre of the body. Uses the game's P, L, T, eb, snd, kick, dust, puff.
 */
'use strict';
const FOE = {
  bat: { hp: 2, r: 13, sight: 290, wind: 0.6, dive: 1.0, rest: 1.7 },
  skull: { hp: 4, r: 17, sight: 400, wind: 0.6, rest: 2.0, flight: 1.0, g: 760 },
  spider: { hp: 3, r: 13, sight: 125, wind: 0.55, drop: 420, hang: 1.7, climb: 150, rest: 1.2 },
  charger: { hp: 5, r: 15, sight: 300, wind: 0.6, walk: 38, speed: 325, reach: 430, rest: 1.1 }
};

function makeFoe([k, col, row], i) {
  const F = FOE[k], x = (col + 0.5) * T, y = row * T;
  const e = { k, x, y, hp: F.hp, r: F.r, hit: F.r * HITBOX, st: 'idle', t: 0, cool: 0.5, clock: i * 1.7, hot: 0, face: -1 };
  if (k === 'skull') e.y -= 17; if (k === 'charger') e.y -= 14;
  if (k === 'spider') { e.y += 8; let r = row; while (r < L.h && !L.at(col, r)) r++; e.low = r * T - 38; }
  e.px = e.x; e.py = e.y; e.hx = e.x; e.hy = e.y; return e;
}
/* Foes are drawn a quarter larger than the circle that hurts (r); sparks and flares meet what you see. */
const HITBOX = 1.25;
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
  }
};

function moveFoe(e, dt) {
  e.hot -= dt; if (Math.abs(e.x - cam.x - VW / 2) > VW / 2 + 90) return;       // asleep until almost on screen
  e.clock += dt; e.t += dt; if (e.st === 'idle') e.cool -= dt;
  const F = FOE[e.k], calm = P.warp > 0;                                          // nobody attacks a flame that is out
  if (calm && e.st === 'idle') e.cool = Math.max(e.cool, 0.8);
  ACT[e.k](e, F, dt, P.x - e.x, P.y - 20 - e.y);
  if (e.k !== 'charger') e.face = P.x < e.x ? -1 : 1;
  if (touches(e.x, e.y, e.r * 0.78)) hurt(1, e.x);
}
/* does a circle touch the hero? (a little smaller than drawn, on purpose) */
function touches(x, y, r) {
  const h = tall() - 3, nx = lim(x, P.x - 8, P.x + 8), ny = lim(y, P.y - h, P.y);
  return (x - nx) ** 2 + (y - ny) ** 2 < r * r;
}
