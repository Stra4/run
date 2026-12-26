/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Silk — the webs of the nest, and the fire that eats them. Everything here is made of cells, one for each tile:
 *   web     closes the way like a wall until it has burnt
 *   sheet   hangs in the open. Sparks fly through it and light it
 *   strand  lies on the floor and holds his feet: he runs at half speed, his jump stays the same
 * A spark or a flare lights a cell; after SILK.spread seconds the fire goes on to the eight cells around it, always in the same way.
 * Fire burns the foes it touches and never Candle. Sparks never run out, so a web can never shut him in.
 *
 *   L.webs, L.sheets  [[x, row, w, h], ...]   tiles
 *   L.strands         [[x, row, w], ...]      on the floor whose top is `row`
 *   L.watch           [[at, x, row], ...]     past column `at` six red eyes open in the dark, look at him, and close
 *   L.shadow          { at, row }             past column `at` she walks by, far behind the webs. She does not attack
 */
'use strict';
const SILK = {
  slow: 0.5,            // of his speed on a strand
  high: 26,             // px above the floor where a spark still lights a strand: any level spark does
  spread: 0.11,         // s until the fire reaches the next cell
  open: 0.3,            // s until a burning web lets him through
  burn: 0.75,           // s until nothing is left
  hit: 4, again: 0.4,   // what the fire does to a foe, and how soon it does it again
  watch: 2.6,           // s the eyes stay open
  walk: 430, far: 760   // px/s of the shadow, and how far from him she comes and goes
};
let silk = new Map(), fires = [], webs = [], watchers = [], shade = null, silkPics = new Map(), crackle = 0;
const silkKey = (c, r) => r * L.w + c, silkCell = (x, y) => silk.get(silkKey(Math.floor(x / T), Math.floor(y / T)));

function setSilk() {                               // at the start of a stage
  silk = new Map(); fires = []; webs = []; crackle = 0;
  const lay = (k, c, r, w, h) => { const o = { k, c, r, w, h, left: 0 }; webs.push(o); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const key = silkKey(c + i, r + j); if (silk.has(key)) continue; silk.set(key, { k, web: o, c: c + i, r: r + j, t: -1, gone: false }); } };
  for (const q of L.webs || []) lay('web', ...q); for (const q of L.sheets || []) lay('sheet', ...q); for (const [c, r, w] of L.strands || []) lay('strand', c, r - 1, w, 1);
  watchers = (L.watch || []).map(([at, c, r]) => ({ at: at * T, x: (c + 0.5) * T, y: r * T, t: -1 }));
  shade = L.shadow ? { ...L.shadow, st: 'wait', x: 0, px: 0, t: 0 } : null;
}
function resetSilk(x0) {                           // from resetMoments(): whatever is ahead of the torch is whole again
  fires = []; for (const q of silk.values()) { if ((q.c + 0.5) * T > x0) { q.t = -1; q.gone = false; } else if (q.t >= 0) q.gone = true; }
  for (const w of watchers) if (w.at > x0) w.t = -1; if (shade && shade.at * T > x0) shade.st = 'wait'; countSilk();
}
function clearSilk(x) { for (const q of silk.values()) if ((q.c + 0.5) * T <= x) q.gone = true; for (const w of watchers) if (w.at <= x) w.t = SILK.watch; if (shade && shade.at * T <= x) shade.st = 'done'; countSilk(); solidCoffins(); }      // begun at a torch: burnt behind him
function countSilk() { for (const w of webs) w.left = 0; for (const q of silk.values()) if (!q.gone) q.web.left++; }
function solidSilk() { for (const [k, q] of silk) if (q.k === 'web' && !q.gone && q.t < SILK.open) L.solid.add(k); }      // from solidCoffins()

function light(q) {
  if (q.gone || q.t >= 0) return false; q.t = 0; fires.push(q);
  if (now > crackle) { crackle = now + 0.09; Sound.hiss(0.22, 0.07, 1500 + (q.c * 131 + q.r * 71) % 900); snd(150, 0.12, 'sawtooth', 0.018, 60); }
  return true;
}
/* a spark at b: true if a web stops it here */
function shotAtSilk(b) {
  const q = silkCell(b.x, b.y); if (!q || q.gone || (q.k === 'strand' && b.y < (q.r + 1) * T - SILK.high - b.r)) return false;
  if (q.t < 0) { light(q); puff(b.x, b.y, '#ffb12e', 6, 130); }
  return q.k === 'web' && q.t < SILK.open;
}
function burnAround(x, y, R) { for (const q of [...silk.values()]) if (Math.hypot((q.c + 0.5) * T - x, (q.r + 0.5) * T - y) < R) light(q); }      // a flare
const onSilk = () => { if (!P.ground || P.raft) return false; const q = silkCell(P.x, P.y - 4); return !!q && q.k === 'strand' && !q.gone && q.t < 0; };

function moveSilk(dt) {
  if (fires.length) {
    let open = false;
    for (const q of fires.slice()) {
      const was = q.t; q.t += dt;
      if (was < SILK.spread && q.t >= SILK.spread) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const o = (i || j) && silk.get(silkKey(q.c + i, q.r + j)); if (o) light(o); }
      if (q.k === 'web' && was < SILK.open && q.t >= SILK.open) open = true;
      const x = (q.c + 0.5) * T, y = (q.r + 0.5) * T;
      if (q.t < SILK.burn * 0.8) for (const e of foes) if (e.hp > 0 && !(e.singed > now) && Math.abs(e.x - x) < T / 2 + e.r * 0.7 && Math.abs(e.y - y) < T / 2 + e.r * 0.7) { e.singed = now + SILK.again; hitFoe(e, SILK.hit, { x: e.x, y: e.y, vx: 0, k: 'blaze' }); }
      if (Math.random() < dt * 5) part(x + rnd(-20, 20), y + rnd(-10, 20), rnd(-15, 15), rnd(-110, -40), rnd(0.4, 0.9), Math.random() < 0.6 ? '#ffb12e' : '#ff7a2e', rnd(1.6, 3.2));
      if (q.t >= SILK.burn) { q.gone = true; q.web.left--; }
    }
    fires = fires.filter(q => !q.gone); if (open) solidCoffins();
  }
  if (P.warp > 0) return;
  for (const w of watchers) if (w.t < 0 ? P.x > w.at : w.t < SILK.watch) { if (w.t < 0) { w.t = 0; snd(74, 1.4, 'sine', 0.07, 58); } w.t += dt; }
  if (shade && shade.st === 'wait' && P.x > shade.at * T) { shade.st = 'walk'; shade.x = shade.px = P.x - SILK.far; shade.t = 0; shade.step = 0; snd(52, 2.2, 'sine', 0.12, 40); }
  if (shade && shade.st === 'walk') {
    shade.t += dt; shade.x += SILK.walk * dt * (0.75 + 0.25 * Math.sin(shade.t * 5)); if (shade.x > P.x + SILK.far) shade.st = 'done';
    if (Math.floor(shade.t / 0.42) !== shade.step) { shade.step = Math.floor(shade.t / 0.42); const k = lim(1 - Math.abs(shade.x - P.x) / SILK.far, 0, 1); kick(0.1 + 0.2 * k); snd(58, 0.2, 'sine', 0.05 + 0.08 * k, 38); if (shade.step % 2) for (let i = 0; i < 3; i++) dust(P.x + (i - 1) * 170 + shade.step % 5 * 20, camTop() * T + 100, 1); }
  }
}

/* ---------- drawing ---------- */
function silkPic(w) {                              // each web is painted once
  const id = [w.k, w.c, w.r].join(); let p = silkPics.get(id); if (!p) { if (silkPics.size > 14) silkPics.delete(silkPics.keys().next().value); p = piece(w.w * T, w.h * T, c => Art.web(c, w.k, w.w * T, w.h * T, w.c * 7 + w.r), sliceK()); silkPics.set(id, p); } return p;
}
const webAhead = (a, b) => { for (const w of webs) if (w.left && w.c < (b + 1) * SL && w.c + w.w > a * SL && !silkPics.has([w.k, w.c, w.r].join())) { silkPic(w); return true; } return false; };      // the next web that will come into view, between two columns of pieces
function eachWeb(c, seen, f) { for (const w of webs) if (w.left && seen((w.c + w.w / 2) * T, w.w * T / 2 + 40)) f(w); }
function drawWeb(c, w) {
  const p = silkPic(w), z = sliceK(); if (w.left === w.w * w.h && !fires.length) { c.drawImage(p, w.c * T, w.r * T, p.width / z, p.height / z); return; }
  for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) { const q = silk.get(silkKey(w.c + i, w.r + j)); if (!q || q.gone || q.web !== w) continue; if (q.t >= 0) c.globalAlpha = lim(1 - q.t / SILK.open, 0, 1); c.drawImage(p, i * T * z, j * T * z, T * z, T * z, q.c * T, q.r * T, T, T); c.globalAlpha = 1; }
}
function drawSilk(c, seen) { eachWeb(c, seen, w => drawWeb(c, w)); }
function drawShadow(c, a) { if (shade && shade.st === 'walk') Art.brood(c, mix(shade.px, shade.x, a), shade.row * T, 4.6, shade.t); }
function drawSilkSigns(c, seen, a) {               // above the darkness: the webs in his way, the fire, and whoever watches
  c.globalAlpha = 0.3; eachWeb(c, seen, w => drawWeb(c, w)); c.globalAlpha = 1;
  if (fires.length) Art.blaze(c, fires.filter(q => seen((q.c + 0.5) * T)).map(q => [(q.c + 0.5) * T, (q.k === 'strand' ? q.r + 1 : q.r + 0.85) * T, lim(q.t / 0.12, 0, 1) * lim((SILK.burn - q.t) / 0.35, 0, 1), q.c * 3 + q.r]), now);
  for (const w of watchers) if (w.t >= 0 && w.t < SILK.watch && seen(w.x)) Art.broodEyes(c, w.x, w.y, 2.6, lim(Math.min(w.t / 0.25, (SILK.watch - w.t) / 0.25), 0, 1));
  if (shade && shade.st === 'walk') Art.broodEyes(c, mix(shade.px, shade.x, a), shade.row * T, 4.6, 1);
}
function silkHoles(hole, cx, my, a) {
  if (fires.length) {                              // one light for each few burning cells
    const by = new Map(); for (const q of fires) { const k = (q.c >> 1) + ',' + (q.r >> 1); if (!by.has(k)) by.set(k, q); }
    for (const q of by.values()) hole((q.c + 0.5) * T - cx, (q.r + 0.5) * T - my, 135, 0.85 * lim((SILK.burn - q.t) / 0.3, 0, 1));
  }
  if (shade && shade.st === 'walk') { const x = mix(shade.px, shade.x, a) - cx; hole(x, shade.row * T - my, 420, 0.8); hole(x, shade.row * T - my, 330, 0.5); }
}
