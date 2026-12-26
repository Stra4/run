/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The game itself. Physics always runs in steps of 1/120 s, whatever the screen does; drawing
 * blends between the last two steps, so 60, 144 and 165 Hz play the same and all look smooth. */
'use strict';

/* ---------- FEEL: every number that decides how the game feels, in one place ---------- */
const FEEL = {
  run: 215, accel: 2100, brake: 2900, airAccel: 1700, airBrake: 900,  // px/s, px/s²
  jump: 625, gravity: 1500, fallGravity: 2050, maxFall: 720,          // full jump ≈ 2.7 tiles
  jumpCut: 0.45,        // letting go of Jump early keeps this much of the upward speed
  coyote: 0.09,         // s: you can still jump just after walking off an edge
  buffer: 0.13,         // s: a jump pressed just before landing still counts
  fireRate: 0.14, shotSpeed: 640, shotLife: 0.62, spread: 0.025,
  hitStop: 0.05, shake: 14,
  wax: 6, inv: 1.6,
  flares: 10, flareVx: 310, flareVy: 430, flareGravity: 1150, flareRadius: 100, flareDamage: 8, flareWait: 0.35,
  triple: 85, tripleFan: 0.21, pierce: 85, pierceDamage: 2,           // shots in a relic: about 12 s of fire
  bounce: 85, bounceDamage: 1.5, bounces: 4, bounceSpeed: 560, bounceLife: 1.5,      // Crystal Prism: off walls, floor and ceiling
  blaze: 160, blazeDamage: 2, blazeRate: 0.07, blazeSpeed: 540, blazeLife: 0.2,      // Ember Breath: about 130 px, through everybody
  torchWax: 2
};

const STEP = 1 / 120, T = Art.T, VIEW_H = 432;
const cv = document.getElementById('cv'), ctx = cv.getContext('2d', { alpha: false }), ov = document.getElementById('ov');
const rnd = (a, b) => a + Math.random() * (b - a), lim = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
const snd = (f, d, t, v, to) => Sound.play(f, d, t, v, to);
let CALM = false; try { CALM = matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { /* old browser */ }

let state = 'title', L = null, P = null, now = 0, runT = 0, hitStop = 0, shake = 0, banner = null;
let shots = [], parts = [], urns = [], broken = 0;
let foes = [], eb = [], flares = [], booms = [], glows = [], picks = [], cages = [], friends = [], torches = [], texts = [], score = null;
let hint = null;                                   // the line of advice
const cam = { x: 0, y: 0, px: 0, py: 0 };

/* ---------- screen ---------- */
let VW = 720, S = 1, OX = 0, OY = 0, dpr = 1;     // VW: how much of the level is visible (height is always 432)
const SHARP = [2, 1.5, 1.25, 1]; let sharp = matchMedia('(pointer:coarse)').matches ? 1 : 0;   // most pixels per CSS pixel: phones start lower, see pace()
function resize() { fit(); if (P) { moveCam(1); cam.px = cam.x; cam.py = cam.y; } }
function fit() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight); dpr = Math.min(SHARP[sharp], devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  VW = VIEW_H * lim(w / h, 4 / 3, 20 / 9); S = Math.min(w / VW, h / VIEW_H);
  OX = (w - VW * S) / 2; OY = (h - VIEW_H * S) * (h > w ? 0.2 : 0.5);   // portrait: picture up, thumbs below
  slices.clear(); halves.clear(); begun = null; layers.clear(); slabPic = null; shaftPic = null; silkPics.clear(); freed.clear(); rig = {}; thumbsKey = ''; if (prep) prepare(prep.stage, prep.torch);
}

/* the part of the picture that the thumbs leave free: { l, r } in game pixels (all of it with a keyboard, or on an upright phone) */
let thumbs = { l: 0, r: VW }, thumbsKey = '';
function freeSpace() {
  const key = Input.touchy + state + VW; if (key === thumbsKey) return thumbs; thumbsKey = key; thumbs = { l: 0, r: VW };
  if (!Input.touchy || state !== 'play') return thumbs;
  const p = document.getElementById('dpad').getBoundingClientRect(), j = document.getElementById('bJump').getBoundingClientRect();
  if (p.width && p.top < OY + VIEW_H * S - 20) thumbs = { l: (p.right - OX) / S, r: Math.min(VW, (j.left - OX) / S) };
  return thumbs;
}

/* ---------- level ---------- */
function loadLevel(def) {
  const g = new Uint8Array(def.w * def.h), put = (x, y, v) => { if (x >= 0 && x < def.w && y >= 0 && y < def.h) g[y * def.w + x] = v; };
  for (const [a, b, top] of def.ground) for (let x = a; x <= b; x++) for (let y = top; y < def.h; y++) put(x, y, 1);
  for (const [a, b, bot] of def.ceil) for (let x = a; x <= b; x++) for (let y = 0; y <= bot; y++) put(x, y, 1);
  for (const [x, y, w] of def.ledges) for (let i = 0; i < w; i++) put(x + i, y, 2);
  // 0 air, 1 stone, 2 plank. The two ends of the level are walls; above and below it is open.
  const lv = { ...def, shut: false, bars: [], fell: false, rope: null, burnt: -1, hole: false, solid: new Set() }, q = def.collapse;   // bars: closed columns · solid: tiles of whole coffins · fell: the floor has given way · rope: the silk bridge, burnt up to that column · hole: the floor of the last hall is open
  lv.slab = (x, y) => !!q && x >= q.x0 && x <= q.x1 && y >= q.y && y < q.y + q.thick;                // the floor that will give way
  lv.tile = (x, y) => lv.slab(x, y) ? (lv.fell ? 0 : 1) : x < 0 || x >= def.w ? 1 : y < 0 || y >= def.h ? 0 : g[y * def.w + x];   // the stone alone, for painting
  lv.at = (x, y) => x < 0 || x >= def.w || (lv.shut && x === def.boss.gate) || lv.bars.includes(x) || lv.solid.has(y * def.w + x) || (lv.rope && x > lv.burnt && lv.rope.get(y * def.w + x) === 1) || (def.lift && y === lv.liftRow && x >= def.lift.x0 && x <= def.lift.x1) || (!lv.fell && lv.slab(x, y)) ? 1 : y < 0 || y >= def.h || (lv.hole && x >= def.mother.hole[0] && x <= def.mother.hole[1]) ? 0 : (lv.rope && x > lv.burnt && lv.rope.get(y * def.w + x)) || g[y * def.w + x];
  return lv;
}
let stage = 0;                                     // index in LEVELS
function newGame(i = 0, keep = null, from = 0) {   // keep: the hero who comes from the stage before, with flares and relic. from: start at the torch of this column
  const with_ = keep ? pals.length : 0;            // friends come along to the next stage
  const same = !!L && stage === i && !L.fell; stage = i; L = loadLevel(LEVELS[i]); setPlaces(same); cold = true;
  vigils = (L.vigils || []).map(([c, r]) => ({ x: (c + 0.5) * T, y: r * T, k: 0 }));
  const at = L.torches.find(q => q[0] === from) || L.start, x = (at[0] + 0.5) * T, y = at[1] * T;
  P = { x, y, px: x, py: y, vx: 0, vy: 0, face: 1, ax: 1, ay: 0, hp: FEEL.wax, maxHp: FEEL.wax, ground: true, crouch: 0,
    coy: 0, buf: 0, cut: false, drop: 0, cd: -1, tap: 0, recoil: 0, inv: 0, warp: 0, squash: 0, lean: 0, step: 0, safe: { x, y }, raft: null,
    flares: FEEL.flares, flareCd: 0, weapon: null, ammo: 0, check: { x, y, pals: with_ }, out: false, ouch: 0, shove: 0, stuck: 0 };
  setPals(with_);
  if (keep) { P.flares = Math.max(FEEL.flares, keep.flares); P.weapon = keep.weapon; P.ammo = keep.ammo; }
  shots = []; parts = []; broken = 0; runT = 0; hitStop = 0; shake = 0;
  score = { foes: 0, deaths: 0, missed: 0, part: !!from }; marked = false; rank = null; torches = L.torches.map(([c, r]) => ({ x: (c + 0.5) * T, y: r * T, lit: false })); setMoments(); setWater(); setShrooms(); setSilk(); born = [];
  ambushes = (L.ambush || []).map(a => ({ ...a, st: 'wait', k: 0 })); urns = []; foes = []; cages = []; picks = []; chands = []; fill(-1);
  if (from) { for (const q of torches) if (q.x <= x) q.lit = true; foes = foes.filter(e => e.x > x); for (const a of ambushes) if (a.x0 * T < x) a.st = 'done'; clearSilk(x); }
  moveCam(1); cam.px = cam.x; cam.py = cam.y;
  banner = { t: L.name, d: L.world + (hard ? ' · Hard' : ''), l: 2.6, ml: 2.6 };
}

/* (re)place everything that stands to the right of x: the whole stage at the start, what is ahead of your torch after a defeat */
function fill(x0) {
  const ahead = o => o.x > x0, spot = (c, r) => ({ x: (c + 0.5) * T, y: r * T, px: (c + 0.5) * T, py: r * T }), put = (list, fresh) => list.filter(o => !ahead(o)).concat(fresh.filter(ahead));
  urns = put(urns, L.urns.map(([c, r, gift], i) => ({ ...spot(c, r), hp: 2, hot: 0, seed: i, gift })));
  cages = put(cages, L.cages.map(([c, r, gift]) => ({ ...spot(c, r), hp: 3, hot: 0, gift })));
  chands = put(chands, makeChands());
  picks = put(picks, L.relics.map(([k, c, r]) => ({ ...spot(c, r), k, vy: 0, rest: true, age: 1 })));
  foes = foes.filter(e => !(e.x0 > x0)).concat(L.foes.map((f, i) => { const e = makeFoe(f, i); e.x0 = e.x; e.open = e.k === 'spider' && !L.at(f[1], f[2] - 1); return e; }).filter(ahead));
  born = []; shots = []; eb = []; flares = []; booms = []; glows = []; friends = []; texts = []; hint = null; W = makeBoss();
  L.bars = []; resetMoments(x0); for (const a of ambushes) if (a.x0 * T > x0) a.st = 'wait';
}

/* ---------- ambushes: bars drop on both sides and stay until every wave is beaten ---------- */
let ambushes = [];
const OMEN = 0.9;                                  // s: smoke and eyes show where each foe will stand before it is there
function nextWave(a) {
  a.t = 0; a.out = false; a.coming = a.waves[a.n].map((f, i) => { const e = makeFoe(f, i); e.x0 = e.x; e.trap = a; e.cool = 0.4; e.open = e.k === 'spider' && !L.at(f[1], f[2] - 1); return e; });
}
function moveAmbush(dt) {
  for (const a of ambushes) {
    a.k = lim(a.k + (a.st === 'on' ? 6 : -3) * dt, 0, 1); if (P.warp > 0) continue;
    if (a.st === 'wait' && P.x > (a.x0 + 2) * T && P.x < (a.x1 - 1) * T) {
      a.st = 'on'; a.n = 0; L.bars = [a.x0, a.x1]; nextWave(a); kick(0.5); snd(70, 0.7, 'sawtooth', 0.08, 40); Sound.hiss(0.3, 0.14, 500); say(P.x, P.y - 72, 'Ambush!', '#ff8a6a');
      for (const x of L.bars) dust((x + 0.5) * T, a.y * T, 8);
    } else if (a.st === 'on') {
      a.t += dt;
      if (!a.out) { for (const e of a.coming) if (Math.random() < dt * 26) part(e.x + rnd(-14, 14), e.y + rnd(-12, 12), 0, rnd(-50, -15), rnd(0.3, 0.7), '#6a5a72', rnd(3, 6)); if (a.t >= OMEN) { a.out = true; foes.push(...a.coming); for (const e of a.coming) puff(e.x, e.y, '#8a7a92', 12); a.coming = []; snd(180, 0.2, 'square', 0.04, 90); } }
      else if (!foes.some(e => e.trap === a)) {
        if (++a.n < a.waves.length) nextWave(a);
        else { a.st = 'done'; L.bars = []; snd(392, 0.3, 'triangle', 0.05, 523); snd(120, 0.6, 'sawtooth', 0.04, 240); if (a.gift) drop(a.gift, (a.x0 + a.x1 + 1) / 2 * T, a.y * T - 60); }
      }
    }
  }
}

/* ---------- effects ---------- */
function part(x, y, vx, vy, l, c, s, g = 0) { if (parts.length > 380) parts.shift(); parts.push({ x, y, px: x, py: y, vx, vy, l, ml: l, c, s, g }); }
function puff(x, y, c, n, sp = 150) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(0.25, 1) * sp; part(x, y, Math.cos(a) * s, Math.sin(a) * s, rnd(0.25, 0.6), c, rnd(2, 4.5)); } }
function dust(x, y, n, dir = 0) { for (let i = 0; i < n; i++) part(x + rnd(-9, 9), y - 2, rnd(-60, 60) + dir * 70, rnd(-55, -8), rnd(0.25, 0.5), 'rgba(190,170,190,.55)', rnd(2.5, 5)); }
function kick(k) { shake = Math.max(shake, CALM ? k * 0.25 : k); }

/* ---------- hero ---------- */
const HW = 10, tall = () => P.crouch > 0.5 ? 26 : 40;
function onFloor(x, y) {                           // stone, plank or a floating coffin right under the feet?
  if (P.raft) { if (Math.abs(x - P.raft.x) < RAFT.half + 4) return true; P.raft = null; }
  const r = Math.floor((y + 1) / T); if ((r * T) < y - 0.5) return false;
  for (const c of [Math.floor((x - HW + 1) / T), Math.floor((x + HW - 1) / T)]) { const v = L.at(c, r); if (v === 1 || (v === 2 && P.drop <= 0)) return true; }
  return false;
}
function jumpNow() {
  if (P.raft) ripple(P.raft.x, 70); P.raft = null; P.vy = -FEEL.jump; P.ground = false; P.coy = 0; P.buf = 0; P.cut = false; P.squash = -0.34;
  dust(P.x, P.y, 7); snd(260, 0.16, 'triangle', 0.06, 520);
}
function say(x, y, t, c) { texts.push({ x, y, px: x, py: y, t, c, l: 1.3 }); }
function hurt(n, fromX) {                          // fromX: who did it (undefined: a fall, which always counts)
  if ((W && (W.st === 'die' || W.st === 'gone')) || (G && (G.st === 'die' || G.st === 'gone')) || (GB && GB.st === 'die') || (BM && (BM.st === 'die' || BM.st === 'gone')) || P.warp > 0 || (P.inv > 0 && fromX !== undefined)) return;
  if (fromX !== undefined && pals.length) { losePal(fromX); return; }
  if (fromX !== undefined) P.vx = (P.x < fromX ? -1 : 1) * 190;   // a nudge along the floor, never a hop: he blinks at once and stays in your hands
  P.hp = Math.max(0, P.hp - n); P.inv = FEEL.inv; P.ouch = 0.42; kick(0.5); hitStop = Math.max(hitStop, 0.07);
  Input.rumble(P.hp ? 0.6 : 1); snd(130, 0.3, 'sawtooth', 0.07); puff(P.x, P.y - 20, '#ff4d6d', 12);
  if (P.hp <= 0) {                                 // out: a moment of smoke, then back at the last torch
    P.out = true; P.warp = 1.7; P.vx = P.vy = 0; score.deaths++; noteMark(); puff(P.x, P.y - 30, '#7a7080', 22, 90); snd(200, 0.9, 'triangle', 0.06, 50); Sound.hiss(0.5, 0.08, 900);
    banner = { t: 'Your flame went out', d: 'Back to the last torch', l: 2.4, ml: 2.4 };
  }
}
function movePlayer(dt) {
  if (P.warp > 0) {
    if (P.out && P.warp > 0.7 && Math.random() < dt * 40) part(P.x + rnd(-5, 5), P.y - 20, rnd(-14, 14), rnd(-70, -30), rnd(0.5, 1), '#8a8090', rnd(3, 6));
    // fell in a pit, or out: fade out, back to safe ground or the torch, fade in
    const was = P.warp; P.warp -= dt;
    if (was > 0.35 && P.warp <= 0.35) {
      if (P.back && !P.out) { P.back = false; P.safe = { ...P.check }; P.inv = 2; fill(P.check.x + 1); }   // the dark caught him: back to the torch
      if (P.out) { P.out = P.back = false; P.hp = P.maxHp; P.flares = Math.max(P.flares, 5); P.safe = { ...P.check }; P.inv = 2; setPals(P.check.pals); fill(P.check.x + 1); }
      P.x = P.px = P.safe.x; P.y = P.py = P.safe.y; P.vx = P.vy = 0; P.ground = true; P.raft = null; P.squash = 0;
      moveCam(1); cam.px = cam.x; cam.py = cam.y;
    }
    return;
  }
  if (P.raft) P.y = P.raft.y;                      // the coffin under him carries him down
  const ix = Input.x(), iy = Input.y();
  // aim: eight directions; straight down only in the air. Down on the ground = duck and fire low.
  const duck = P.ground && iy > 0 && !ix;
  if (ix) P.face = ix;
  if (iy && !duck) { const k = ix ? Math.SQRT1_2 : 1; P.ax = ix * k; P.ay = iy * k; } else { P.ax = P.face; P.ay = 0; }
  P.crouch = lim(P.crouch + (duck ? 1 : -1) * dt * 14, 0, 1);

  // run
  const want = ix * FEEL.run * (onSilk() || (P.stuck -= dt) > 0 ? SILK.slow : 1), rate = ix && Math.sign(P.vx) !== -ix ? (P.ground ? FEEL.accel : FEEL.airAccel) : (P.ground ? FEEL.brake : ix ? FEEL.airAccel * 1.4 : FEEL.airBrake);
  P.vx += lim(want - P.vx, -rate * dt, rate * dt);
  if (P.shove > 0) { P.shove -= dt; P.vx = -560; }    // the heat of the Warden throws him back

  // jump
  P.coy = P.ground ? FEEL.coyote : P.coy - dt; P.buf -= dt; P.drop -= dt;
  if (P.buf > 0 && P.coy > 0) {
    const r = Math.floor((P.y + 1) / T), cols = [Math.floor((P.x - HW + 1) / T), Math.floor((P.x + HW - 1) / T)];
    if (P.ground && !P.raft && iy > 0 && cols.every(c => L.at(c, r) !== 1)) { P.drop = 0.2; P.buf = 0; P.coy = 0; P.ground = false; P.vy = 60; }
    else jumpNow();
  }
  if (P.vy < 0 && !P.cut && !Input.jump()) { P.vy *= FEEL.jumpCut; P.cut = true; }
  if (!P.ground) P.vy = Math.min(FEEL.maxFall, P.vy + (P.vy < 0 ? FEEL.gravity : FEEL.fallGravity) * dt);

  // sideways
  P.x += P.vx * dt;
  const d = Math.sign(P.vx), h = tall();
  if (d) {
    const c = Math.floor((P.x + d * HW) / T);
    for (let r = Math.floor((P.y - h + 2) / T); r <= Math.floor((P.y - 2) / T); r++) if (L.at(c, r) === 1) { P.x = d > 0 ? c * T - HW - 0.01 : (c + 1) * T + HW + 0.01; P.vx = 0; break; }
  }
  // up and down
  const y0 = P.y, c0 = Math.floor((P.x - HW + 1) / T), c1 = Math.floor((P.x + HW - 1) / T);
  if (P.vy < 0) {
    P.y += P.vy * dt; const r = Math.floor((P.y - h) / T);
    const a = L.at(c0, r) === 1, b = L.at(c1, r) === 1;
    if (a || b) {
      const over = a && !b ? (c0 + 1) * T - (P.x - HW) : b && !a ? (P.x + HW) - c1 * T : 99;
      if (over < 9) P.x += a ? over : -over;       // only a corner: slide past it instead of bumping your head
      else { P.y = (r + 1) * T + h; P.vy = 0; }
    }
  } else if (!P.ground) {
    P.y += P.vy * dt; const r = Math.floor(P.y / T);
    if (y0 <= r * T + 0.01) for (let c = c0; c <= c1; c++) { const v = L.at(c, r); if (v === 1 || (v === 2 && P.drop <= 0)) { land(r * T); break; } }
    const f = !P.ground && raftUnder(P.x, y0, P.y, RAFT.half + 4); if (f) { land(f.y); P.raft = f; f.y += 2; ripple(f.x, 72); snd(130, 0.12, 'square', 0.04, 60); }
  }
  if (!P.ground && P.vy > 0) { const m = shroomUnder(P.x, y0, P.y); if (m) bounceOn(m); }
  if (P.ground && !onFloor(P.x, P.y)) P.ground = false;
  if (P.ground) {                                  // remember a safe place: a full tile away from any edge
    const c = Math.floor(P.x / T), r = Math.round(P.y / T);
    if ([c - 1, c, c + 1].every(q => L.at(q, r) && L.at(q, r - 1) !== 1)) { P.safe.x = (c + 0.5) * T; P.safe.y = P.y; }
  }
  const wet = waterAt(P.x); if (wet && !P.raft && P.y > surface(wet) + 26) { splash(P.x, wet, true); hurt(1); P.vx = P.vy = 0; if (!P.out) P.warp = 0.7; P.buf = 0; return; }
  if (P.y > camBottom() * T + 60) { P.warp = 0; hurt(1); if (!P.out) P.warp = 0.7; P.buf = 0; return; }

  // the look of it
  const run = Math.abs(P.vx) / FEEL.run, s0 = Math.floor(P.step / Math.PI);
  if (P.ground) { P.step += Math.abs(P.vx) * dt * 0.072; if (run > 0.6 && Math.floor(P.step / Math.PI) !== s0) { dust(P.x - P.face * 6, P.y, 1); part(P.x - P.face * 13, P.y - 17, -P.vx * 0.12, rnd(-30, 10), 0.4, '#f3e6cc', rnd(2.6, 3.8), 800); snd(120, 0.04, 'triangle', 0.018); } }
  P.squash += -P.squash * Math.min(1, dt * 13);
  P.lean += (lim(-P.vx / FEEL.run, -1, 1) - P.lean) * Math.min(1, dt * 11);
  if (Math.random() < dt * 14) part(P.x + rnd(-3, 3) + P.lean * 8, P.y - 48, P.vx * 0.2 + rnd(-12, 12), rnd(-60, -25), rnd(0.3, 0.6), '#ffb12e', rnd(1.2, 2.2));
}
function land(y) {
  const v = P.vy; P.y = y; P.vy = 0; P.ground = true; P.squash = lim(v / 1500, 0.1, 0.42);
  dust(P.x, y, 3 + Math.round(v / 110)); snd(95, 0.08, 'triangle', 0.03 + v / 20000); if (v > 650) kick(0.1);
}

/* ---------- sparks ---------- */
function shootSparks(dt) {
  P.cd -= dt; P.tap -= dt; P.recoil = Math.max(0, P.recoil - dt * 9); P.inv = Math.max(0, P.inv - dt);
  if (P.cd > 0 || P.warp > 0 || !(Input.fire() || P.tap > 0)) return;
  P.cd = P.weapon === 'blaze' ? FEEL.blazeRate : FEEL.fireRate; P.tap = 0; P.recoil = 1;
  const w = P.weapon, x = P.x + P.ax * 22, y = P.y - 16 + P.crouch * 5 + P.ay * 22, base = Math.atan2(P.ay, P.ax);
  const own = { pierce: { v: FEEL.shotSpeed * 1.2, dmg: FEEL.pierceDamage, r: 6.5 }, bounce: { v: FEEL.bounceSpeed, dmg: FEEL.bounceDamage, r: 6, l: FEEL.bounceLife, n: FEEL.bounces }, blaze: { v: FEEL.blazeSpeed, dmg: FEEL.blazeDamage, r: 13, l: FEEL.blazeLife } }[w] || { v: FEEL.shotSpeed, dmg: 1, r: 4.6 };
  palsShoot();
  for (const f of w === 'triple' ? [-FEEL.tripleFan, 0, FEEL.tripleFan] : w === 'blaze' ? [rnd(-0.12, 0.12)] : [0]) {
    const a = base + f + (w ? 0 : rnd(-FEEL.spread, FEEL.spread)), dx = Math.cos(a), dy = Math.sin(a);
    shots.push({ x, y, px: x, py: y, vx: dx * own.v, vy: dy * own.v, l: own.l || FEEL.shotLife, k: w, dmg: own.dmg, r: own.r, n: own.n, hit: new Set() });
    for (let i = 0; i < 3; i++) part(x, y, dx * rnd(60, 190) + rnd(-50, 50), dy * rnd(60, 190) + rnd(-50, 50), rnd(0.1, 0.22), w === 'pierce' ? '#ff9be6' : w === 'bounce' ? '#d6fbff' : '#ffe08a', rnd(1.5, 3));
  }
  if (w && --P.ammo <= 0) { P.weapon = null; say(P.x, P.y - 70, 'Relic spent', '#d8c8bd'); }
  if (w === 'blaze') { snd(rnd(95, 130), 0.09, 'sawtooth', 0.03, 70); Sound.hiss(0.1, 0.06, 900); return; }
  if (w === 'bounce') { snd(1250, 0.12, 'triangle', 0.04, 1700); return; }
  snd(w === 'pierce' ? 1100 : rnd(760, 860), w ? 0.1 : 0.07, w === 'pierce' ? 'sawtooth' : 'triangle', w === 'pierce' ? 0.02 : 0.035, 300); Sound.hiss(0.04, 0.03, 4000);
}
function moveShots(dt) {
  for (const b of shots) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt;
    const box = (o, w, h) => o.hp > 0 && b.l > 0 && !b.hit.has(o) && Math.abs(b.x - o.x) < w && b.y > o.y - h && b.y < o.y + 3;
    const took = o => { if (b.k === 'pierce' || b.k === 'blaze') b.hit.add(o); else b.l = 0; };
    if (silk.size && shotAtSilk(b)) { b.l = 0; continue; }
    const wet = waterAt(b.x); if (wet && b.y > surface(wet)) { b.l = 0; if (b.k !== 'blaze') { ripple(b.x, 3); part(b.x, surface(wet) - 2, rnd(-10, 10), rnd(-50, -20), 0.4, 'rgba(200,214,222,.7)', 3); } continue; }
    for (const e of foes) {
      if (b.l <= 0 || b.hit.has(e)) continue; if (capStops(e, b)) { blockSpark(e, b); continue; }
      if (Math.hypot(b.x - e.x, b.y - e.y - (e.sag || 0)) < e.r + b.r) { if (e.k === 'shade' && !e.lit) passThrough(e, b); else { took(e); hitFoe(e, b.dmg, b); } }
    }
    for (const o of eb) if (b.l > 0 && o.l > 0 && Math.hypot(b.x - o.x, b.y - o.y) < o.r + b.r + 4) { took(o); o.l = 0; puff(o.x, o.y, o.silk ? '#efeaf5' : '#c47dff', 8); snd(620, 0.08, 'square', 0.02); }
    if (b.l > 0 && bossUp() && !b.hit.has(W) && shotAtBoss(b)) took(W);
    if (b.l > 0 && G && !b.hit.has(G) && shotAtSnuffer(b)) took(G);
    if (b.l > 0 && GB && shotAtGreat(b)) b.l = 0;
    if (b.l > 0 && BM && shotAtMother(b)) b.l = 0;
    for (const o of coffins) if (o.hp > 0 && b.l > 0 && !b.hit.has(o) && Math.abs(b.x - o.x) < 24 + b.r && b.y > o.y - 96 && b.y < o.y) { took(o); hitCoffin(o, b.dmg, b); }
    for (const o of debris) if (o.k === 'stone' && b.l > 0 && Math.hypot(b.x - o.x, b.y - o.y) < o.s + b.r) { b.l = 0; breakDebris(o); }
    for (const o of chands) if (b.l > 0 && shotAtChand(o, b)) { cutChand(o); took(o); }
    for (const u of urns) if (box(u, 17, 36)) { took(u); hitUrn(u, b); }
    for (const q of cages) if (box(q, 22, 52)) { took(q); hitCage(q, b.dmg, b); }
    if (b.l > 0 && L.at(Math.floor(b.x / T), Math.floor(b.y / T)) === 1) {
      if (b.n > 0) {                               // the prism: back the way it came, on the side it struck
        b.n--; const x0 = b.x - b.vx * dt, y0 = b.y - b.vy * dt, side = L.at(Math.floor(b.x / T), Math.floor(y0 / T)) === 1, flat = L.at(Math.floor(x0 / T), Math.floor(b.y / T)) === 1;
        if (side || !flat) b.vx *= -1; if (flat || !side) b.vy *= -1; b.x = x0; b.y = y0; puff(x0, y0, '#7fe0f0', 4, 90); snd(1900, 0.05, 'triangle', 0.014, 1500); continue;
      }
      b.l = 0; if (b.k === 'blaze') continue;
      for (let i = 0; i < 6; i++) part(b.x - b.vx * dt, b.y - b.vy * dt, -b.vx * rnd(0, 0.3) + rnd(-90, 90), -b.vy * rnd(0, 0.3) + rnd(-90, 90), rnd(0.12, 0.32), i % 2 ? '#ffcf5a' : '#fff2c0', rnd(1.5, 3), 300);
      snd(1500, 0.03, 'square', 0.008);
    }
  }
  shots = shots.filter(b => b.l > 0);
}
function hitFoe(e, n, b) {
  if (e.hp <= 0) return; e.hp -= n; e.hot = 0.07; puff(b.x, b.y, '#ffcf5a', 4);
  if (e.hp > 0) { if (b.k !== 'blaze' && b.k !== 'pal') hitStop = Math.max(hitStop, 0.014); snd(340, 0.06, 'square', 0.025, 200); return; }
  score.foes++; hitStop = Math.max(hitStop, FEEL.hitStop); kick(0.3);
  puff(e.x, e.y, { bat: '#bfae8a', skull: '#8a8090', spider: '#6a5a66', charger: '#7a6248', shade: '#6b5a90', snuffer: '#c9a046', blob: '#b08a34', gloom: '#3a2a4a', egg: '#d8cfe0', mite: '#5a4a5e' }[e.k], 16, 210); puff(e.x, e.y, '#ffb12e', 8, 160);
  for (let i = 0; i < 7; i++) part(e.x, e.y, b.vx * 0.2 + rnd(-140, 140), rnd(-240, -60), rnd(0.4, 0.8), '#3a3038', rnd(3, 6), 900);
  snd(160, 0.22, 'sawtooth', 0.05); Sound.hiss(0.15, 0.06, 1200); if (e.k === 'blob' && !e.small) split(e);
}
function hitCage(q, n, b) {
  if (q.hp <= 0) return; q.hp -= n; q.hot = 0.07; snd(900, 0.08, 'square', 0.02, 700); if (q.hp > 0) return;
  kick(0.2); hitStop = Math.max(hitStop, FEEL.hitStop); for (let i = 0; i < 12; i++) part(q.x + rnd(-16, 16), q.y - rnd(4, 44), rnd(-170, 170), rnd(-280, -60), rnd(0.4, 0.8), '#8a8090', rnd(2, 5), 900);
  if (q.gift === 'friend') joinPal(q); else { friends.push({ x: q.x, y: q.y, px: q.x, py: q.y, t: 0 }); drop(q.gift, q.x, q.y - 24); say(q.x, q.y - 62, 'Thank you!', '#ffe38a'); }
  snd(660, 0.14, 'triangle', 0.05, 880); snd(880, 0.3, 'triangle', 0.04, 1320);
}
function drop(k, x, y) { picks.push({ k, x, y, px: x, py: y, vy: -330, rest: false, age: 0 }); }

/* ---------- flares ---------- */
function throwFlare() {
  if (P.warp > 0 || P.flareCd > 0) return;
  if (P.flares <= 0) { say(P.x, P.y - 70, 'No flares', '#d8c8bd'); snd(150, 0.1, 'square', 0.03); P.flareCd = 0.5; return; }
  P.flares--; P.flareCd = FEEL.flareWait; P.recoil = 1; const up = P.ay < 0, down = P.ay > 0 && !P.ground, side = P.ax ? P.face : 0;
  const x = P.x + P.face * 8, y = P.y - 30;
  flares.push({ x, y, px: x, py: y, vx: side * FEEL.flareVx * (up ? 0.8 : 1) + P.vx * 0.35, vy: down ? 120 : -FEEL.flareVy * (up ? 1.4 : 1), a: 0 }); snd(320, 0.2, 'triangle', 0.05, 620);
}
function moveFlares(dt) {
  P.flareCd -= dt;
  for (const f of flares) {
    const y0 = f.y; f.vy += FEEL.flareGravity * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += dt * 11 * (f.vx < 0 ? -1 : 1);
    if (Math.random() < dt * 50) part(f.x, f.y, rnd(-20, 20), rnd(-40, 0), 0.3, '#ffb12e', 2.4);
    const c = Math.floor(f.x / T), r = Math.floor(f.y / T), v = L.at(c, r);
    const wet = waterAt(f.x); if (wet && f.y > surface(wet)) { f.gone = true; splash(f.x, wet, false); snd(900, 0.3, 'triangle', 0.03, 200); Sound.hiss(0.3, 0.07, 3000); continue; }
    if (v === 1 || (wet && raftUnder(f.x, y0, f.y)) || (bossUp() && bossPart(f.x, f.y, 4)) || (G && snufferPart(f.x, f.y, 4)) || (GB && greatAt(f.x, f.y, 4)) || (BM && (motherAt(f.x, f.y, 4) || (BM.st === 'bare' && threadNear(f.x, f.y, 14)))) || (v === 2 && f.vy > 0 && y0 <= r * T) || foes.some(e => e.hp > 0 && Math.hypot(e.x - f.x, e.y - f.y) < e.r + 8) || cages.some(q => q.hp > 0 && Math.abs(q.x - f.x) < 20 && f.y > q.y - 50 && f.y < q.y)) blast(f, v ? y0 : f.y);
    else if (f.y > L.h * T + 80) f.gone = true;
  }
  flares = flares.filter(f => !f.gone);
  for (const b of booms) b.l -= dt; booms = booms.filter(b => b.l > 0); for (const g of glows) g.l -= dt; glows = glows.filter(g => g.l > 0);
}
function blast(f, y) {
  f.gone = true; const R = FEEL.flareRadius, o = { x: f.x, y, vx: 0 }, near = (e, h = 0) => Math.hypot(e.x - f.x, e.y - h - y) < R + 10;
  booms.push({ x: f.x, y, l: 0.35 }); glows.push({ x: f.x, y: y - 6, l: 5 });   // the flash, then light that stays a while
  hitStop = Math.max(hitStop, 0.07); kick(0.6); burnAround(f.x, y, R + 20);
  for (const e of foes) if (near(e)) hitFoe(e, FEEL.flareDamage, o); for (const u of urns) if (u.hp > 0 && near(u, 15)) { u.hp = 1; hitUrn(u, o); } for (const q of cages) if (near(q, 22)) hitCage(q, 9, o); for (const q of chands) if (near(q)) cutChand(q);
  for (const b of eb) if (near(b)) b.l = 0;
  if (bossUp()) {
    const p = bossPart(f.x, y, 46); if (p) { const full = p === 'soft' && W.scorch <= 0; if (full) W.scorch = WARDEN.scorch; hitBoss(full ? WARDEN.flare : WARDEN.flareSkin, full ? 'soft' : 'skin', { x: f.x, y }); }
    for (const q of W.stones) if (q.t >= WARDEN.stoneWarn && near(q)) q.hp = 0;
  }
  for (const o of coffins) if (o.hp > 0 && near(o, 48)) hitCoffin(o, 9, o); if (G) blastSnuffer(f.x, y); if (GB) blastGreat(f.x, y); if (BM) blastMother(f.x, y);
  for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), s = rnd(120, 420); part(f.x, y, Math.cos(a) * s, Math.sin(a) * s, rnd(0.3, 0.65), ['#fff2c0', '#ffcf5a', '#ff8a3e'][i % 3], rnd(2, 4)); }
  snd(110, 0.5, 'sawtooth', 0.1, 34); Sound.hiss(0.45, 0.18, 500);
}

/* ---------- torches, pickups, freed candles ---------- */
function moveWorld(dt) {
  for (const e of foes) moveFoe(e, dt); foes = foes.filter(e => e.hp > 0); if (born.length) { foes.push(...born); born = []; }
  for (const b of eb) {
    b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt;
    if (L.at(Math.floor(b.x / T), Math.floor(b.y / T)) === 1) { b.l = 0; puff(b.x, b.y, b.silk ? '#efeaf5' : '#c47dff', 6); }
    if (b.l > 0 && touches(b.x, b.y, b.r)) { b.l = 0; hurt(1, b.x); }
  }
  eb = eb.filter(b => b.l > 0);
  for (const q of torches) if (!q.lit && P.warp <= 0 && Math.abs(P.x - q.x) < 34 && Math.abs(P.y - q.y) < 70) lightTorch(q);
  for (const k of picks) {
    k.age += dt;
    if (!k.rest) { const y0 = k.y; k.vy += 1100 * dt; k.y += k.vy * dt; const r = Math.floor(k.y / T); if (k.vy > 0 && L.at(Math.floor(k.x / T), r) && y0 <= r * T + 0.01) { k.y = r * T; k.rest = true; } }
    if (k.age > 0.45 && P.warp <= 0 && Math.abs(P.x - k.x) < 26 && P.y > k.y - 34 && P.y - 40 < k.y) { k.got = true; take(k.k); }
  }
  picks = picks.filter(k => !k.got && k.y < L.h * T + 100);
  for (const q of cages) q.hot -= dt; cages = cages.filter(q => q.hp > 0);
  for (const f of friends) { f.t += dt; if (f.t > 1.3) f.x -= 190 * dt; } friends = friends.filter(f => f.t < 2.6);
  for (const t of texts) { t.l -= dt; t.y -= 26 * dt; } texts = texts.filter(t => t.l > 0);
}
function lightTorch(q) {
  q.lit = true; P.check = { x: q.x, y: q.y, pals: pals.length }; heal(FEEL.torchWax); say(q.x, q.y - 108, 'Torch lit', '#ffcf5a');
  setMark(L.torches[torches.indexOf(q)][0]); puff(q.x, q.y - 66, '#ffb12e', 22, 200); snd(440, 0.3, 'triangle', 0.05, 880); Sound.hiss(0.35, 0.08, 1800);
}
function heal(n) { P.hp = Math.min(P.maxHp, P.hp + n); }
function take(k) {
  if (k === 'wax') heal(2); else if (k === 'flares') P.flares += 5;
  else { P.ammo = FEEL[k] + (P.weapon === k ? P.ammo : 0); P.weapon = k; }
  say(P.x, P.y - 72, Art.RELIC[k].n, Art.RELIC[k].c); puff(P.x, P.y - 24, Art.RELIC[k].c, 12); snd(660, 0.2, 'triangle', 0.05, 1320);
}
function hitUrn(u, b) {
  u.hp--; u.hot = 0.07; puff(b.x, b.y, '#ffcf5a', 5);
  if (u.hp > 0) { hitStop = Math.max(hitStop, 0.016); snd(420, 0.06, 'square', 0.025); return; }
  broken++; if (u.gift) drop(u.gift, u.x, u.y - 16); hitStop = Math.max(hitStop, FEEL.hitStop); kick(0.28);
  for (let i = 0; i < 14; i++) part(u.x + rnd(-8, 8), u.y - rnd(4, 28), b.vx * 0.22 + rnd(-130, 130), rnd(-260, -40), rnd(0.4, 0.8), ['#8a5f4a', '#6a4a3c', '#b98a6a'][i % 3], rnd(3, 7), 900);
  puff(u.x, u.y - 14, '#ffb12e', 8, 190);
  snd(300, 0.14, 'square', 0.05, 90); Sound.hiss(0.18, 0.09, 1800);
}

/* ---------- camera ---------- */
function moveCam(k) {
  // in the boss hall the picture leans towards him, but never leaves you behind
  const edge = freeSpace().l && thumbs.l + 34;     // on a phone he is never behind the direction pad
  const both = bossUp() ? W.x - 60 : snufferUp() ? G.x : motherUp() ? mix(BM.x, (BM.lo + BM.hi) / 2, deepLook()) : lifting() ? liftMid() : null, fall = falling();
  const tx = both !== null ? lim((P.x + both) / 2, P.x - VW / 2 + 110, P.x + VW / 2 - Math.max(110, edge)) - VW / 2 : P.x + (chasing() ? 20 : P.face * 60 + P.vx * 0.18) - VW / 2, ty = (motherUp() ? BM.floor : P.y) - VIEW_H * (motherUp() ? mix(BM.st === 'wake' && BM.t < 2.9 ? 0.955 : 0.8, 0.46, deepLook()) : fall ? 0.36 : 0.64) + (P.ay && P.ground ? P.ay * 26 : 0);
  cam.x += (tx - cam.x) * Math.min(1, k * (k === 1 ? 1 : 4.2));
  // up and down it waits for you to land, unless you are about to leave the picture
  const off = P.y - cam.y, urgent = fall || off > VIEW_H * 0.78 || off < VIEW_H * 0.34;
  if (k === 1) cam.y = ty; else if (P.ground || urgent) cam.y += (ty - cam.y) * Math.min(1, k * (fall ? 11 : urgent ? 8 : 4.5));
  cam.x = lim(cam.x, Math.min(0, edge && P.x - edge), L.w * T - VW); cam.y = lim(cam.y, camTop() * T, camBottom() * T - VIEW_H);
}

/* ---------- one physics step ---------- */
const stay = o => { o.px = o.x; o.py = o.y; };     // where it was, for the smooth picture between two steps
function update(dt) {
  stay(P); stay(cam); for (const all of [shots, parts, foes, eb, flares, picks, friends, pals, chands, texts, debris, rafts]) for (const o of all) stay(o);
  if (chase) stay(chase); if (G) { stay(G); stay(G.cap); } if (GB) { for (const o of GB.parts) stay(o); for (const o of GB.waves) stay(o); } if (shade) stay(shade); if (bridge) bridge.px = bridge.x; if (BM) stay(BM); if (lift) { lift.poff = lift.off; lift.pa = lift.a; } if (W) { stay(W.fist); for (const o of W.waves) stay(o); for (const o of W.stones) stay(o); }
  now += dt; shake = Math.max(0, shake - dt * 1.7);
  if (hitStop > 0) { hitStop -= dt; return; }
  runT += dt;
  moveWater(dt); moveShrooms(dt); moveSilk(dt); movePlayer(dt); movePals(dt); shootSparks(dt); moveShots(dt); moveFlares(dt); moveWorld(dt); moveChands(dt); moveAmbush(dt); moveBoss(dt); moveSnuffer(dt); moveGreat(dt); moveMother(dt); moveBridge(dt); moveMoments(dt); moveLift(dt); if (P.warp <= 0) moveCam(dt);
  for (const u of urns) u.hot -= dt;
  for (const v of vigils) if (v.dark) v.k = Math.max(0, v.k - dt * 5); else if (v.k || Math.abs(P.x - v.x) < 100) v.k = Math.min(1, v.k + dt * 1.4);     // old candles wake as he passes
  for (const p of parts) { p.l -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.g) { p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; } }
  parts = parts.filter(p => p.l > 0);
  if (banner && (banner.l -= dt) <= 0) banner = null;
  P.ouch -= dt;
  // advice: fades in where it is useful, and out of the way of the hero, the boss bar and a defeat
  const h = L.hints.find(q => P.x >= q[0] * T && P.x < (q[1] + 1) * T), low = P.y - cam.y > VIEW_H - 74;
  if (h && !hint) hint = { h, a: 0 };
  if (hint) { hint.a = lim(hint.a + (h === hint.h && !low && !bossUp() && !snufferUp() && !greatUp() && !motherUp() && P.warp <= 0 ? dt : -dt) * 4, 0, 1); if (!hint.a && h !== hint.h) hint = null; }
  if (L.exit !== null && P.x > L.exit * T + 24 && P.ground) clearStage();
  if (W && W.st === 'gone' && (W.end -= dt) <= 0) clearStage();
}

/* ---------- drawing ---------- */
const SL = 6, SR = 14, layers = new Map(), halves = new Map(); let slices = new Map(), wanted = new Set();   // painted pieces of the level (6 columns by 14 rows) and backdrops, kept at screen resolution. wanted: the pieces in sight or soon to be
let made = 0;                                      // pieces of any kind painted so far: the tests watch it
// A browser may only note down what is painted on a hidden canvas, and do the work when it is first shown. Using it once, on one pixel, gets it done now
const spot = document.createElement('canvas'), sx = spot.getContext('2d'); spot.width = spot.height = 1; const settle = c => { spot.width = 1; sx.drawImage(c, 0, 0, 1, 1); };
const lc = document.createElement('canvas'), lx = lc.getContext('2d');
const px = () => dpr * S;
function piece(w, h, f, k = px()) { made++; const c = document.createElement('canvas'); c.width = Math.ceil(w * k) + 1; c.height = Math.ceil(h * k); const x = c.getContext('2d'); x.scale(k, k); f(x); settle(c); return c; }
const sliceK = () => Math.ceil(px() * T) / T;             // a tile is a whole number of pixels: no seams between tiles
const sliceZone = (i, j) => placeAt((i + 0.5) * SL, (j + 0.5) * SR), sliceTall = j => Math.min(SR, L.h - j * SR), sliceIn = (z, i, j) => withPal(z, () => piece(SL * T, sliceTall(j) * T, x => Art.slice(x, L, i, SL, j, SR), sliceK()));
/* The stone of the caverns takes a while: ahead of time a piece is painted STEPR rows after another, over a few pictures if it is a heavy one */
const STEPR = 4; let begun = null, SPARE = 5;      // begun: the piece on the easel. SPARE: ms for it in each picture
function easel(z, i, j, all) {                     // the finished piece, or null: go on with the next picture
  if (!begun || begun.i !== i || begun.j !== j || begun.z !== z) { made++; const c = document.createElement('canvas'), k = sliceK(); c.width = Math.ceil(SL * T * k) + 1; c.height = Math.ceil(sliceTall(j) * T * k); begun = { z, i, j, c, x: c.getContext('2d'), row: 0 }; begun.x.scale(k, k); }
  const q = begun, end = performance.now() + SPARE; do { withPal(z, () => Art.slice(q.x, L, i, SL, j, SR, q.row, Math.min(SR, q.row + STEPR))); q.row += STEPR; settle(q.c); } while (q.row < sliceTall(j) && (all || performance.now() < end));
  if (q.row < sliceTall(j)) return null; begun = null; return q.c;
}
function getSlice(i, j, ready = null) {
  const key = i * 8 + j; let c = slices.get(key); if (c) return c;
  if (slices.size > 23) { let worst = null, far = -1; for (const k of slices.keys()) { const d = Math.abs((k >> 3) - i); if (d > far && !wanted.has(k)) { far = d; worst = k; } } if (worst !== null) slices.delete(worst); }      // never one that is needed now
  const z = sliceZone(i, j), was = sliceZone(i - 1, j); c = ready || (begun && begun.i === i && begun.j === j && begun.z === z ? easel(z, i, j, true) : sliceIn(z, i, j));
  if (z !== was) {                                 // the first piece of a new place: the colours of the old one melt into it
    const o = halves.get(key) || sliceIn(was, i, j), m = o.getContext('2d'), g = m.createLinearGradient(0, 0, SL * T, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); halves.delete(key);
    m.setTransform(sliceK(), 0, 0, sliceK(), 0, 0); m.globalCompositeOperation = 'destination-in'; m.fillStyle = g; m.fillRect(0, 0, SL * T, SR * T); const n = c.getContext('2d'); n.setTransform(1, 0, 0, 1, 0, 0); n.drawImage(o, 0, 0);
  }
  slices.set(key, c); return c;
}
/* which pieces a picture at (x, y) shows: columns a to b, rows c to d. more: px to look further up and down, but only as far as the camera may go */
function pieces(x, y, more = 0) {
  const up = lift ? lift.off : 0, top = lifting() ? 0 : camTop() * T, end = lifting() ? L.h * T : camBottom() * T, row = v => Math.floor(lim(v, top, end - 1) / (SR * T));
  return { a: Math.max(0, Math.floor(x / (SL * T))), b: Math.floor((Math.min(x + VW, L.w * T) - 1) / (SL * T)), c: row(y + up - more), d: row(y + up + VIEW_H - 1 + more) };
}
/* where the camera stands when he begins at (x, y) */
const camAt = (x, y) => [lim(x + P.face * 60 - VW / 2, 0, L.w * T - VW), lim(y - VIEW_H * 0.64, camTop() * T, camBottom() * T - VIEW_H)];
/* Paint what will soon be seen, one piece at a time, so that nothing stutters when it comes into view: the side he runs to, the rows
 * above and below as soon as the camera is LOOK px away from them, and the torch he returns to while his flame is out. */
const LOOK = 220;
function paintAhead() {
  const n = Math.ceil(L.w / SL), { a, b, c, d } = pieces(cam.x, cam.y), far = pieces(cam.x, cam.y, LOOK), list = [], add = (i, j) => { if (i >= 0 && i < n && j >= 0 && j * SR < L.h) list.push(i * 8 + j); };
  const right = P.face > 0, next = right ? b + 1 : a - 1, rows = [], extra = []; for (let j = far.c; j <= far.d; j++) (j >= c && j <= d ? rows : extra).push(j); if (lifting()) extra.push(d + 1);
  for (const j of rows) for (let i = a; i <= b; i++) add(i, j);
  if (P.warp > 0) { const q = P.out || P.back ? P.check : P.safe, [x, y] = camAt(q.x, q.y), v = pieces(x, y); for (let j = v.c; j <= v.d; j++) for (let i = v.a; i <= v.b; i++) add(i, j); }
  for (const j of rows) add(next, j);
  for (const j of extra) for (let i = 0; i <= b - a; i++) add(right ? b - i : a + i, j);
  for (const j of extra) add(next, j);
  for (const j of rows) { add(right ? b + 2 : a - 2, j); add(right ? a - 1 : b + 1, j); }
  const q = L.collapse, shaft = q && !L.fell && P.x > (q.x0 - 26) * T;       // the shaft under the floor, long before it opens
  if (shaft) for (let j = 1; j * SR < L.h; j++) for (let i = Math.floor(q.x0 / SL); i <= Math.floor(q.x1 / SL); i++) add(i, j);
  wanted = new Set(list);
  if (lift && lift.st !== 'done' && P.x > (lift.x0 - 20) * T && !shaftPic) { getShaft(); return; }
  if (webAhead(a - 1, b + 1)) return;
  for (const k of list) if (!slices.has(k)) { const i = k >> 3, j = k & 7, was = sliceZone(i - 1, j), z = sliceZone(i, j), first = z !== was && !halves.has(k), c = easel(first ? was : z, i, j); if (c) { if (first) halves.set(k, c); else getSlice(i, j, c); } return; }
  if (motherFights() && BM.phase === 2) for (let i = Math.floor(L.mother.x0 / SL) - 1; i <= Math.floor(L.mother.x1 / SL) + 1; i++) for (let j = c; j * SR < L.h; j++) if (i * SL < L.w && !freed.has(i * 8 + j)) { freeSlice(i, j); return; }
  if (shaft && !slabPic) getSlab();
}
/* The first picture of a stage needs a dozen pieces at once. They are painted one at a time while the title, the result or the way down is
 * on the screen (prep). Whatever is still missing when he begins (cold) is painted in the dark, before the stage starts to move. */
let prep = null, cold = false;
function coldStep(x, y) {                          // one more piece of the picture at (x, y). false: all of it is there
  for (const z of L.zones) if (layerStep(z.place)) return true;
  const { a, b, c, d } = pieces(x, y); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (!slices.has(i * 8 + j)) { getSlice(i, j); return true; } return false;
}
function prepare(i, torch = 0) { prep = i < LEVELS.length ? { stage: i, torch, L: loadLevel(LEVELS[i]), slices: new Map(), done: false } : null; }
function prepStep() {
  if (!prep || prep.done) return; const was = [L, slices, wanted, lift, cave]; L = prep.L; slices = prep.slices; wanted = new Set(); lift = cave = null;
  const at = L.torches.find(q => q[0] === prep.torch) || L.start, x = (at[0] + 0.5) * T, y = at[1] * T, z = L.zones.filter(z => z.top !== undefined && at[1] > z.y).at(-1), h = L.zones[0].rows || L.h, top = z ? z.top * T : 0, end = (z ? L.h : h) * T;
  prep.done = !coldStep(lim(x + 60 - VW / 2, 0, L.w * T - VW), lim(y - VIEW_H * 0.64, top, end - VIEW_H)); [L, slices, wanted, lift, cave] = was;
}
const freed = new Map();                           // the last hall as it is without the silk: painted while the fight goes on, shown where the fire has been
function freeSlice(i, j) {
  const key = i * 8 + j; let c = freed.get(key); if (c) return c; const plain = { ...L, decor: L.decor.filter(d => d[0] !== 'cocoon' && d[0] !== 'wheel') };
  c = withPal({ place: 'caverns' }, () => piece(SL * T, Math.min(SR, L.h - j * SR) * T, x => Art.slice(x, plain, i, SL, j, SR), sliceK())); freed.set(key, c); return c;
}
let slabPic = null;                                // the floor that will give way: painted alone, so that it can fall in pieces
const getSlab = () => slabPic || (slabPic = withPal(placeAt(L.collapse.x0, 0), () => piece((L.collapse.x1 - L.collapse.x0 + 1) * T, L.collapse.thick * T, x => Art.slab(x, L), sliceK())));
const lightBase = () => 92 + P.hp * 26 + pals.length * PAL.light;   // less wax, less light
const lightR = () => lightBase() * (1 + 0.03 * Math.sin(now * 9) + 0.012 * Math.sin(now * 23));

/* the places of the stage. Between two of them the backdrops melt into each other: { a, b, f }, f: how much of b */
const LAYH = 560; let vigils = [], mixed = null;
const placeAt = (x, y) => { let z = L.zones[0]; for (const q of L.zones) if (q.x <= x || q.y <= y) z = q; return z; };
function withPal(z, f) { const was = { ...Art.pal }; Object.assign(Art.pal, Places[z.place].pal); const r = f(); Object.assign(Art.pal, was); return r; }
function setPlaces(same) {                         // same: the stage he was in begins again, and its pieces are still good
  if (!same) slices.clear(); if (prep && prep.stage === stage) for (const [k, c] of prep.slices) slices.set(k, c); prep = begun = null; wanted = new Set(); halves.clear(); if (!same) { freed.clear(); slabPic = null; shaftPic = null; } rig = {}; mixed = null; for (const k of layers.keys()) if (!L.zones.some(z => z.place === k)) layers.delete(k); Object.assign(Art.pal, Places[L.zones[0].place].pal); }
function mixPlaces(cx, cy) {
  let k = 0, f = 1; L.zones.forEach((z, i) => { if (!i) return; const u = z.x !== undefined ? (cx + VW / 2) / T - z.x : (cy + VIEW_H / 2) / T - z.y - 3, w = lim(u / (z.fade || 6) + 0.5, 0, 1); if (w > 0) { k = i; f = w; } });
  mixed = { a: L.zones[Math.max(0, k - 1)], b: L.zones[k], f }; Object.assign(Art.pal, Places[(f > 0.5 ? mixed.b : mixed.a).place].pal);
}
const sink = (z, cy) => { const h = (z.rows || L.h) * T; return lim((cy - (z.top || 0) * T) * Math.min(0.5, 128 / (h - VIEW_H)), 0, LAYH - VIEW_H); };   // how far the backdrop follows up and down
/* a backdrop has up to three parts. layerStep paints one that is missing, and says if there was one */
function layerStep(id) {
  let l = layers.get(id); const p = Places[id]; if (!l) layers.set(id, l = { sky: null, far: null, near: null });
  const f = p.sky && !l.sky ? () => { l.sky = piece(VW, VIEW_H, c => p.sky(c, VW, VIEW_H)); } : !l.far ? () => { l.far = piece(p.farW, LAYH, c => p.far(c, p.farW, LAYH)); } : !l.near ? () => { l.near = piece(p.nearW, LAYH, c => p.near(c, p.nearW, LAYH)); } : null;
  if (f) withPal({ place: id }, f); return !!f;
}
function getLayers(id) { while (layerStep(id)); return layers.get(id); }
function backdropOf(id, cx, cy) { const k = px(), l = getLayers(id), p = Places[id], sy = sink(mixed.b, cy); for (const [c, w, v] of [[l.far, p.farW, 0.3], [l.near, p.nearW, 0.6]]) for (let x = -((cx * v) % w); x < VW; x += w) ctx.drawImage(c, Math.round(x * k) / k, -sy, c.width / k, c.height / k); p.moving(ctx, now, cx, VW, VIEW_H, sy); }
function backdrop(cx, cy) {
  for (const z of L.zones) getLayers(z.place);     // all of them at the start of the stage, none in the middle of it
  mixPlaces(cx, cy); const k = px();
  for (const [z, f] of mixed.f < 1 ? [[mixed.a, 1], [mixed.b, mixed.f]] : [[mixed.b, 1]]) {
    const l = getLayers(z.place), p = Places[z.place], sy = sink(z, cy), row = (c, w, v) => { for (let x = -((cx * v) % w); x < VW; x += w) ctx.drawImage(c, Math.round(x * k) / k, -sy, c.width / k, c.height / k); };
    ctx.globalAlpha = f; if (l.sky) ctx.drawImage(l.sky, 0, 0, l.sky.width / k, l.sky.height / k);
    row(l.far, p.farW, 0.3); if (p.moving && f === 1) p.moving(ctx, now, cx, VW, VIEW_H, sy); ctx.globalAlpha = f; row(l.near, p.nearW, 0.6); ctx.globalAlpha = 1;
  }
}
const HOLE = piece(256, 256, c => {                // one soft light, painted once and stretched to every size
  const g = c.createRadialGradient(128, 128, 128 * 0.15, 128, 128, 128); g.addColorStop(0, '#000'); g.addColorStop(0.6, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
}, 1);
function darkness(cx, cy, hx, hy, a, my) {
  const w = Math.ceil(VW / 2), h = VIEW_H / 2; if (lc.width !== w || lc.height !== h) { lc.width = w; lc.height = h; }
  lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 1; lx.clearRect(0, 0, w, h);
  lx.setTransform(0.5, 0, 0, 0.5, 0, 0); lx.fillStyle = `rgba(${Art.pal.dark},${Art.pal.night * (1 - 0.72 * bright())})`; lx.fillRect(0, 0, VW + 2, VIEW_H);
  lx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, k) => {
    if (x < -r || x > VW + r || y < -r || y > VIEW_H + r) return;
    lx.globalAlpha = Math.max(0, Math.min(1, k)); lx.drawImage(HOLE, x - r, y - r, 2 * r, 2 * r);
  };
  // where the far wall lets some light in
  for (const [z, f] of [[mixed.a, 1 - mixed.f], [mixed.b, mixed.f]]) if (f > 0) { const p = Places[z.place]; for (const [x, y, r, q] of p.lights) for (let i = Math.floor(cx * 0.3 / p.farW) - 1; i * p.farW < cx * 0.3 + VW + r; i++) hole(i * p.farW + x - cx * 0.3, y - sink(z, my), r, q * f); }
  momentHoles(hole, cx, cy); if (G) snufferHoles(hole, cx, cy, a); if (GB) greatHoles(hole, cx, my, a); liftHoles(hole, cx, cy, my, a); silkHoles(hole, cx, my, a); bridgeHoles(hole, cx, my); motherHoles(hole, cx, cy, a);
  for (const a of ambushes) if (a.k > 0) for (const x of [a.x0, a.x1]) hole((x + 0.5) * T - cx, a.y * T - 110 - cy, 170, 0.6 * a.k);
  for (const v of vigils) if (v.k) hole(v.x - cx, v.y - (v.path ? 50 : 22) - cy, (v.path ? 190 : 80) + Math.sin(now * 8 + v.x) * 2, (v.path ? 0.8 : 0.6) * v.k);
  if (L.boss) hole(L.boss.x * T - cx, L.boss.y * T - 20 - cy, 210 + opened() * 260, 0.45 + opened() * 0.5);
  if (P.warp <= 0) hole(hx - cx, hy - 30 - cy, lightR(), 1);
  for (const q of torches) hole(q.x - cx, q.y - 66 - my, q.lit ? 215 + Math.sin(now * 7 + q.x) * 6 : 34, q.lit ? 0.95 : 0.6);
  for (const b of booms) hole(b.x - cx, b.y - cy, 330, b.l / 0.35);
  for (const g of glows) hole(g.x - cx, g.y - cy, 150 + Math.sin(now * 23 + g.x) * 7, 0.9 * Math.min(1, g.l));
  for (const f of flares) hole(f.x - cx, f.y - cy, 95, 0.85);
  for (const f of eb) hole(f.x - cx, f.y - cy, 44, 0.6);
  for (const k of picks) hole(k.x - cx, k.y - 18 - cy, 62, 0.8);
  for (const q of cages) hole(q.x - cx, q.y - 22 - my, 66, 0.75);
  for (const f of pals) hole(f.x - cx, f.y - 20 - cy, 80, 0.8);
  for (const o of chands) hole(o.x - cx, o.y - 14 - cy, 150 + Math.sin(now * 6 + o.x) * 4, 0.85);
  for (const f of friends) hole(f.x - cx, f.y - 20 - cy, 70, 0.8);
  for (const b of shots) if (b.k !== 'pal') hole(mix(b.px, b.x, a) - cx, mix(b.py, b.y, a) - cy, 62, 0.75);
  if (W && W.st !== 'gone') { hole(W.x - 20 - cx, W.y - 130 - cy, 230, W.st === 'sleep' ? 0.3 : 0.8); if (W.st !== 'sleep') hole(W.fist.x - cx, W.fist.y - cy, 90, 0.75); for (const v of W.waves) hole(v.x - cx, v.y - 10 - cy, 80, 0.8); }
  if (L.exit !== null) hole(L.exit * T + 24 - cx, exitY() - 70 - my, 190, 0.95);
  for (const m of shrooms) hole(m.x - cx, m.y - 34 - my, 128 + Math.sin(now * 2.4 + m.x) * 5, 0.72);
  if (foes.some(e => e.k === 'gloom')) {           // a Gloom swallows all of that again. His own flame, the signs and the edges stay
    lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 0.86; for (const e of foes) if (e.k === 'gloom') { const r = FOE.gloom.dark + Math.sin(now * 1.7 + e.hx) * 7; lx.drawImage(HOLE, e.x - cx - r, e.y - cy - r, 2 * r, 2 * r); }
    lx.globalCompositeOperation = 'destination-out'; if (P.warp <= 0) hole(hx - cx, hy - 26 - cy, 74, 0.95);
  }
  ctx.drawImage(lc, 0, 0, VW, VIEW_H);
}
const opened = () => { const u = W && W.st === 'gone' ? lim((2.15 - W.end) / 1.5, 0, 1) : 0; return u * u * (3 - 2 * u); };   // the gate behind the Warden
const exitY = () => { for (let y = 0; y < L.h; y++) if (L.at(L.exit, y) === 1) return y * T; return 0; };

/* what the picture of the hero needs to know. He is drawn a little larger than his body in the game (HW, tall): beside a wall only the picture moves over */
function heroLook(x, y) {
  const w = 15, r = Math.floor((y - 20) / T), c = Math.floor(x / T); let x1 = x, room = 999;
  if (L.at(Math.floor((x + w) / T), r) === 1) x1 = Math.floor((x + w) / T) * T - w; else if (L.at(Math.floor((x - w) / T), r) === 1) x1 = (Math.floor((x - w) / T) + 1) * T + w;
  for (let q = r; q >= r - 2; q--) if (L.at(c, q) === 1) { room = y - (q + 1) * T; break; }
  return { x: x1, y, face: P.face, ax: P.ax, ay: P.ay, run: lim(Math.abs(P.vx) / FEEL.run, 0, 1), step: P.step, air: !P.ground, squash: P.squash + (P.ground ? 0 : lim(-Math.abs(P.vy) / 5200, -0.12, 0)), lean: P.lean, crouch: P.crouch, recoil: P.recoil, low: P.hp <= 2, ouch: P.ouch > 0, room, now };
}
function draw(a = 1) {
  if (state === 'title') { Art.titleScene(ctx, cv.width / dpr, cv.height / dpr, dpr, now); return; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#07040a'; ctx.fillRect(0, 0, cv.width, cv.height); if (!P) return;
  const k = px(), cx = Math.round(mix(cam.px, cam.x, a) * k) / k, cy = Math.round(mix(cam.py, cam.y, a) * k) / k, hx = mix(P.px, P.x, a), hy = mix(P.py, P.y, a);
  ctx.save(); ctx.setTransform(k, 0, 0, k, Math.round(dpr * OX), Math.round(dpr * OY)); ctx.beginPath(); ctx.rect(0, 0, VW, VIEW_H); ctx.clip();
  const sk = shake * shake * FEEL.shake * 2; if (sk > 0.05) ctx.translate(rnd(-sk, sk), rnd(-sk, sk));
  const up = Math.round(liftOff(a) * k) / k, my = cy + up;            // in the shaft: the cave moves up, the platform and all on it stay
  const burnt = burnR(), ash = burnt > 0 && Math.hypot(Math.max(BM.x - cx, cx + VW - BM.x), Math.max(BM.y - cy, cy + VIEW_H - BM.y)) + 12 < burnt,      // ash: nothing of the silk is left in sight, so it is not painted
    ring = f => { ctx.save(); ctx.beginPath(); ctx.arc(BM.x - (f ? 0 : cx), BM.y - (f ? 0 : cy), burnt, 0, 7); ctx.clip(); };      // the end of the nest: where the fire has been, the cave is as it was
  if (shaftFull(a) || ash) mixPlaces(cx, my); else backdrop(cx, my);
  if (ash) backdropOf('caverns', cx, my); else if (burnt) { ring(0); backdropOf('caverns', cx, my); ctx.restore(); }

  ctx.save(); ctx.translate(-cx, -cy);
  const seen = (x, m = 60) => x > cx - m && x < cx + VW + m;
  drawShaft(ctx, cy, a); ctx.save(); ctx.translate(0, -up);
  for (const q of ambushes) if (seen((q.x0 + q.x1) / 2 * T, 700)) Art.hush(ctx, q.x0 * T, (q.x1 + 1) * T, cy, VIEW_H);   // a calm wall behind an ambush: the foes stand out
  drawShadow(ctx, a);
  if (L.boss) Art.seal(ctx, L.boss.x * T, L.boss.y * T, opened(), now);
  if (burnt) { ctx.save(); ctx.beginPath(); ctx.rect(cx - 40, cy - 40, VW + 80, VIEW_H + 80); ctx.arc(BM.x, BM.y, burnt, 0, 7); ctx.clip('evenodd'); }
  if (!ash) for (let i = Math.max(0, Math.floor(cx / (SL * T))); i <= Math.floor((Math.min(cx + VW, L.w * T) - 1) / (SL * T)); i++) for (let j = Math.max(0, Math.floor(my / (SR * T))); j <= Math.floor((Math.min(my + VIEW_H, L.h * T) - 1) / (SR * T)); j++) { const c = getSlice(i, j); ctx.drawImage(c, i * SL * T, j * SR * T, c.width / sliceK(), c.height / sliceK()); }
  if (burnt) { ctx.restore(); if (ash) ctx.save(); else ring(1); for (let i = Math.max(0, Math.floor(cx / (SL * T))); i <= Math.floor((Math.min(cx + VW, L.w * T) - 1) / (SL * T)); i++) for (let j = Math.floor(my / (SR * T)); j <= Math.floor((Math.min(my + VIEW_H, L.h * T) - 1) / (SR * T)); j++) { const c = freeSlice(i, j); ctx.drawImage(c, i * SL * T, j * SR * T, c.width / sliceK(), c.height / sliceK()); } ctx.restore(); }
  if (BM && BM.open) Art.deep(ctx, L.mother.hole[0] * T, (L.mother.hole[1] + 1) * T, BM.floor, L.h * T - BM.floor, deepLook(), now);
  if (BM && seen((BM.lo + BM.hi) / 2, 700)) Art.wrapped(ctx, BM, now); drawBridge(ctx, cx, seen, a);
  drawMoments(ctx, seen, a); drawRafts(ctx, seen, a); drawShrooms(ctx, seen); drawSilk(ctx, seen);
  if (L.exit !== null && seen(L.exit * T)) Art.gate(ctx, L.exit * T + 24, exitY(), true, now);
  if (L.boss) Art.bars(ctx, L.boss.gate * T, L.boss.y * T, L.shut ? (W.phase === 1 && W.st === 'wake' ? Math.min(1, 0.12 + W.t * 5) : 1) : 0.12);
  for (const a of ambushes) if (a.k > 0) for (const x of [a.x0, a.x1]) if (seen(x * T)) Art.bars(ctx, x * T, a.y * T, a.k, 380);
  if (W && W.st !== 'gone') Art.warden(ctx, W, mix(W.fist.px, W.fist.x, a), mix(W.fist.py, W.fist.y, a), now);
  if (G) Art.snuffer(ctx, G, mix(G.px, G.x, a), mix(G.py, G.y, a), mix(G.cap.px, G.cap.x, a), mix(G.cap.py, G.cap.y, a), now);
  for (const v of vigils) if (seen(v.x)) Art.vigil(ctx, v.x, v.y, v.k, now);
  for (const u of urns) if (u.hp > 0 && seen(u.x)) Art.urn(ctx, u.x + (u.hot > 0 ? rnd(-2, 2) : 0), u.y, u.seed, u.hot > 0);
  for (const q of torches) if (seen(q.x)) Art.torch(ctx, q.x, q.y, q.lit, now);
  for (const q of cages) if (seen(q.x)) Art.cage(ctx, q.x + (q.hot > 0 ? rnd(-2, 2) : 0), q.y, now, q.hot > 0);
  if (lifting()) for (const e of foes) if (!e.trap && seen(e.x)) Art.foe(ctx, e, e.x, e.y, e.clock);
  ctx.restore(); tiltLift(ctx, a); drawLift(ctx, seen, a);
  for (const g of glows) { ctx.globalAlpha = Math.min(1, g.l); if (g.bare) Art.wreck(ctx, g.x, g.y + 6, now); else Art.flareStick(ctx, g.x, g.y, 1.5); if (!g.bare) Art.glowDot(ctx, g.x + 9, g.y - 2, 3 + Math.random() * 1.5, '#fff6d8', 'rgba(255,120,60,.5)'); ctx.globalAlpha = 1; }
  for (const o of chands) if (seen(o.x, 90)) Art.chandelier(ctx, mix(o.px, o.x, a), mix(o.py, o.y, a), o.st === 'hang' ? Math.max(o.top, cy - 20) : null, now);
  for (const f of [...pals].reverse()) Art.miniCandle(ctx, mix(f.px, f.x, a), mix(f.py, f.y, a) - Math.abs(Math.sin(f.t * 11)) * 5 * Math.min(1, f.go / 120), now, false);
  for (const f of friends) Art.miniCandle(ctx, mix(f.px, f.x, a), f.y - Math.abs(Math.sin(f.t * 9)) * 9, now, f.t < 1.3);
  if (greatUp()) Art.great(ctx, GB, GREAT, a, now);
  if (BM && BM.st !== 'gone') Art.mother(ctx, BM, a, now);
  for (const e of foes) if (seen(e.x) && (e.trap || !lifting())) Art.foe(ctx, e, mix(e.px, e.x, a), mix(e.py, e.y, a), e.clock);
  for (const f of flares) Art.flareStick(ctx, mix(f.px, f.x, a), mix(f.py, f.y, a), f.a);
  if (P.warp <= 0 && !(P.inv > 0 && Math.floor(P.inv * 14) % 2)) Art.candle(ctx, heroLook(hx, hy));
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.l / p.ml); ctx.fillStyle = p.c; ctx.fillRect(mix(p.px, p.x, a) - p.s / 2, mix(p.py, p.y, a) - p.s / 2, p.s, p.s); } ctx.globalAlpha = 1;
  ctx.restore();

  darkness(cx, cy, hx, hy, a, my);

  // above the dark: sparks, warm light, the edges you can stand on, and the carvings
  ctx.save(); ctx.translate(-cx, -cy);
  ctx.globalCompositeOperation = 'lighter'; const R = lightR() * 0.8, w = ctx.createRadialGradient(hx, hy - 30, 0, hx, hy - 30, R);
  w.addColorStop(0, 'rgba(255,140,50,.13)'); w.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = w; ctx.fillRect(hx - R, hy - 30 - R, 2 * R, 2 * R); ctx.globalCompositeOperation = 'source-over';
  if (L.boss) Art.sealLight(ctx, L.boss.x * T, L.boss.y * T, opened(), now, W && W.st !== 'gone');
  ctx.save(); ctx.translate(0, -up);
  for (let ty = Math.max(1, Math.floor(my / T)); ty <= Math.floor((my + VIEW_H) / T); ty++) for (let tx = Math.max(0, Math.floor(cx / T)); tx <= Math.min(L.w - 1, Math.floor((cx + VW) / T)); tx++) {
    const v = L.at(tx, ty); if (!v || L.at(tx, ty - 1) === 1 || (v === 1 && L.solid.has(ty * L.w + tx) && silk.has(ty * L.w + tx)) || (L.lift && ty === L.liftRow && tx >= L.lift.x0 && tx <= L.lift.x1)) continue;
    ctx.fillStyle = v === 1 ? (Art.pal.silk ? 'rgba(226,214,240,.3)' : Art.pal.rough ? 'rgba(240,200,140,.3)' : 'rgba(190,165,215,.2)') : 'rgba(215,160,100,.24)'; ctx.fillRect(tx * T, ty * T, T, 2);
  }
  {                                                // the sides of solid walls: never mistaken for the bricks far behind
    const x0 = Math.floor(cx / T), y0 = Math.floor(my / T);
    for (let ty = y0; ty <= y0 + VIEW_H / T + 1; ty++) for (let tx = x0; tx <= x0 + VW / T + 1; tx++) if (L.tile(tx, ty) === 1 && (ctx.fillStyle = Places[placeAt(tx, ty).place].pal.edge || 'rgba(0,0,0,0)')) { if (L.tile(tx - 1, ty) !== 1) ctx.fillRect(tx * T, ty * T, 3, T); if (L.tile(tx + 1, ty) !== 1) ctx.fillRect(tx * T + T - 3, ty * T, 3, T); if (L.tile(tx, ty + 1) !== 1 && ty < L.h - 1) ctx.fillRect(tx * T, ty * T + T - 3, T, 3); }
  }
  drawShroomSigns(ctx, seen); drawSilkSigns(ctx, seen, a); drawBridgeSigns(ctx, seen, a); ctx.restore(); tiltLift(ctx, a); drawLiftSigns(ctx, seen, a); if (greatUp()) Art.greatSigns(ctx, GB, GREAT, a, now);
  const here = e => seen(e.x) && (e.trap || !lifting());
  for (const e of foes) if (here(e)) Art.foeDark(ctx, e, mix(e.px, e.x, a), mix(e.py, e.y, a), e.clock);
  for (const e of foes) if (here(e)) Art.foeSigns(ctx, e, mix(e.px, e.x, a), mix(e.py, e.y, a), e.clock);
  for (const q of ambushes) if (q.st === 'on' && !q.out) for (const e of q.coming) Art.omen(ctx, e, q.t / OMEN, now);
  if (W && W.st !== 'gone') Art.wardenSigns(ctx, W, WARDEN, now, a);
  if (BM) { drawDawn(cx, cy); Art.motherSigns(ctx, BM, MOTHER, a, now); }
  drawRaftSigns(ctx, seen, a); drawMomentSigns(ctx, cx, cy, a); if (G) Art.snufferSigns(ctx, G, SNUFFER, mix(G.px, G.x, a), mix(G.py, G.y, a), now);
  for (const k of picks) Art.pickup(ctx, k.k, k.x, mix(k.py, k.y, a) - 18 + (k.rest ? Math.sin(now * 3 + k.x) * 3 : 0), now);
  for (const b of eb) Art.glowDot(ctx, mix(b.px, b.x, a), mix(b.py, b.y, a), b.r, b.silk ? '#efeaf5' : '#c47dff', b.silk ? 'rgba(226,214,240,.35)' : 'rgba(160,80,255,.35)');
  for (const b of booms) {
    const u = 1 - b.l / 0.35, r = FEEL.flareRadius, g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 30 + u * r); g.addColorStop(0, `rgba(255,240,190,${0.95 * (1 - u)})`); g.addColorStop(0.4, `rgba(255,160,50,${0.6 * (1 - u)})`); g.addColorStop(1, 'rgba(255,110,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, 30 + u * r, 0, 7); ctx.fill(); ctx.strokeStyle = `rgba(255,190,90,${0.85 * (1 - u)})`; ctx.lineWidth = 3 * (1 - u) + 1; ctx.beginPath(); ctx.arc(b.x, b.y, r * (0.35 + 0.65 * u), 0, 7); ctx.stroke();
  }
  for (const b of shots) {
    const x = mix(b.px, b.x, a), y = mix(b.py, b.y, a), n = Math.hypot(b.vx, b.vy);
    if (b.k === 'blaze') { const u = lim(1 - b.l / FEEL.blazeLife, 0, 1), r = 6 + u * 14; ctx.globalAlpha = 1 - u * 0.75; Art.circ(ctx, x, y, r, u < 0.5 ? '#ff8a2e' : '#e0481a'); if (u < 0.7) Art.circ(ctx, x, y, r * 0.55, '#ffe38a'); ctx.globalAlpha = 1; continue; }
    if (b.k === 'bounce') { ctx.strokeStyle = 'rgba(127,224,240,.5)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - b.vx / n * 22, y - b.vy / n * 22); ctx.stroke(); Art.glowDot(ctx, x, y, b.r, '#7fe0f0', 'rgba(127,224,240,.3)'); continue; }
    ctx.strokeStyle = b.k === 'pierce' ? 'rgba(255,90,209,.55)' : 'rgba(255,150,40,.45)'; ctx.lineWidth = b.r + 0.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - b.vx / n * (b.k === 'pierce' ? 34 : 17), y - b.vy / n * (b.k === 'pierce' ? 34 : 17)); ctx.stroke();
    Art.glowDot(ctx, x, y, b.r, b.k === 'pierce' ? '#ff9be6' : '#ffcf5a', b.k === 'pierce' ? 'rgba(255,90,209,.3)' : 'rgba(255,160,40,.3)');
  }
  ctx.textAlign = 'center'; ctx.font = '700 18px "Alegreya SC",Georgia,serif';
  for (const t of texts) { ctx.globalAlpha = Math.min(1, t.l * 2); ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillText(t.t, t.x + 1.5, t.y + 1.5); ctx.fillStyle = t.c; ctx.fillText(t.t, t.x, t.y); } ctx.globalAlpha = 1;
  ctx.restore();
  drawWater(ctx, cx, cy);

  if (P.warp > 0) { ctx.fillStyle = `rgba(5,2,8,${lim(P.warp > 0.35 ? (0.7 - P.warp) / 0.25 : P.warp / 0.3, 0, 1)})`; ctx.fillRect(-20, -20, VW + 40, VIEW_H + 40); }
  hud();
  ctx.restore();
}
function drawDawn(cx, cy) {                        // above the dark: the rim of the fire, the freed lights, the blue from below
  const R = burnR(); if (!R) return; const [a, b] = L.mother.hole;
  if (R < 1500) { const list = [], n = Math.min(48, Math.ceil(R / 6)); for (let i = 0; i < n && list.length < 24; i++) { const g = i / n * 6.283, x = BM.x + Math.cos(g) * R, y = BM.y + Math.sin(g) * R; if (x > cx - 20 && x < cx + VW + 20 && y > cy - 10 && y < Math.min(cy + VIEW_H, BM.floor) + 10) list.push([x, y + 16, 0.95, i]); } Art.blaze(ctx, list, now); }
  Art.freed(ctx, BM, now); if (BM.open) Art.deepLight(ctx, a * T, (b + 1) * T, BM.floor, deepLook(), now);
}
const PADKEYS = { '{left}{right} or {A}{D}': '{padlr}', '{up}': '{padup}', '{down}': '{paddown}', '{Space}': '{padA}', '{J}': '{padX}', '{K}': '{padB}' };
const padHint = t => { for (const k in PADKEYS) t = t.replace(k, PADKEYS[k]); return t; };
function hud() {
  Art.waxBar(ctx, 16, 15, P.hp, P.maxHp, now);
  const num = (t, x, c) => { ctx.textAlign = 'left'; ctx.font = '700 19px "Alegreya SC",Georgia,serif'; ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(t, x + 1.5, 31.5); ctx.fillStyle = c; ctx.fillText(t, x, 30); };
  Art.flareStick(ctx, 170, 26, 0.3); num(P.flares, 182, P.flares ? '#efe3d0' : '#ff6a4a');
  if (P.weapon) { Art.pickup(ctx, P.weapon, 226, 24, now, 0.8); num(P.ammo, 240, P.ammo <= 10 ? '#ff6a4a' : '#efe3d0'); }
  if (state !== 'play') return;                    // a menu is open: nothing is written behind it
  if (hint && hint.a > 0) { const f = freeSpace(); ctx.globalAlpha = hint.a; hint.w = Art.hint(ctx, Input.padded ? padHint(hint.h[2]) : hint.h[Input.touchy ? 3 : 2], (f.l + f.r) / 2, VIEW_H - 34, f.r - f.l - 20); ctx.globalAlpha = 1; }
  if (bossUp()) Art.bossBar(ctx, W, WARDEN.hp, VW, VIEW_H, 'The Warden', WARDEN.turn); else if (snufferUp()) Art.bossBar(ctx, G, SNUFFER.hp, VW, VIEW_H, 'The Great Snuffer', SNUFFER.turn); else if (greatUp()) Art.bossBar(ctx, GB, GREAT_HP, VW, VIEW_H, 'The Great Blob'); else if (motherFights()) Art.bossBar(ctx, BM, MOTHER.hp, VW, VIEW_H, 'The Brood Mother', MOTHER.turn);
  if (banner) {
    const k = lim(Math.min(banner.l / 0.5, (banner.ml - banner.l) / 0.25), 0, 1); ctx.globalAlpha = k; ctx.textAlign = 'center';
    ctx.font = '700 40px "Alegreya SC",Georgia,serif'; ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(banner.t, VW / 2 + 2, 118); ctx.fillStyle = '#ffb12e'; ctx.fillText(banner.t, VW / 2, 116);
    ctx.font = '700 20px "Alegreya SC",Georgia,serif'; ctx.fillStyle = '#efe3d0'; ctx.fillText(banner.d, VW / 2, 142); ctx.globalAlpha = 1;
  }
}

/* ---------- menus ---------- */
const time = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const KEYS = `<div class="keys"><b>A D or ← →</b><span>Run</span><b>↑ ↓ or W S</b><span>Aim (↓ on the ground: duck)</span><b>Space</b><span>Jump</span><b>J</b><span>Throw sparks (hold)</span><b>K</b><span>Throw a flare</span><b>P</b><span>Pause</span></div><div class="keys forpad"><b>Stick or pad</b><span>Run and aim</span><b>A</b><span>Jump</span><b>X or right trigger</b><span>Throw sparks (hold)</span><b>B or left trigger</b><span>Throw a flare</span><b>Start</b><span>Pause</span></div>`;
const KEYLINE = '<p class="keyline small"><b>A D</b> run · <b>W S</b> aim · <b>Space</b> jump · <b>J</b> sparks · <b>K</b> flare · <b>P</b> pause</p><p class="keyline forpad small"><b>Stick</b> run and aim · <b>A</b> jump · <b>X</b> sparks · <b>B</b> flare · <b>Start</b> pause</p>';
const soundBtn = () => `<button data-a="sound">Sound: ${Sound.muted ? 'off' : 'on'}</button>`;
const fsBtn = () => document.fullscreenEnabled || document.webkitFullscreenEnabled ? '<button data-a="full">Full screen</button>' : '';
function show(s, html) {
  const was = state; state = s; document.body.classList.toggle('play', s === 'play'); ov.hidden = s === 'play'; ov.className = s; Input.reset();
  if (s === 'play' && was !== 'pause') { moveCam(1); cam.px = cam.x; cam.py = cam.y; }
  if (html) { ov.innerHTML = html; ov.querySelector('.main').focus({ preventScroll: true }); } else if (document.activeElement) document.activeElement.blur();
}
/* TEST BUILDS: every stage can be picked from the title, except on GitHub Pages, where friends play. Set to false before release (CLAUDE.md). */
const ALL_STAGES = !/\.github\.io$/.test(location.hostname);
const stageName = i => 'Stage ' + (i + 1);
function showTitle() {
  setHard(hardOpen() && Save.getSetting('hard')); newGame(0); banner = null;
  const mark = readMark(), top = lim(Save.get('stage'), 0, LEVELS.length - 1), at = Save.get('wins') || hard ? 0 : top, last = ALL_STAGES || hard ? LEVELS.length - 1 : top;     // at: where Play begins when there is no bookmark
  const pick = last || mark ? `<div class="stages">${LEVELS.slice(0, last + 1).map((l, i) => `<div class="row"><button data-a="stage" data-i="${i}" aria-label="${stageName(i)} from the start, best result: ${bestFlames(i)} of 3 flames">${stageName(i)}${flameRow(bestFlames(i))}</button>${ALL_STAGES ? l.jumps.map(([n, x]) => `<button data-a="stage" data-i="${i}" data-x="${x}">${n}</button>`).join('') : ''}</div>`).join('')}</div>` : '';
  if (mark) prepare(mark.stage, mark.torch); else prepare(at);
  show('title', `<h1>Candle Crypt<span>Run</span></h1><p>The sun is dying. You are the last flame.</p><div class="row"><button class="main" data-a="${mark ? 'goon' : 'stage'}" data-i="${at}">${mark ? 'Continue · ' + stageName(mark.stage) : at ? 'Continue · ' + stageName(at) : 'Play'}</button></div>${pick}<div class="row last">${hardOpen() ? `<button data-a="hard" aria-pressed="${hard}">Hard mode: ${hard ? 'on' : 'off'}</button>` : ''}${soundBtn()}${fsBtn()}</div>${KEYLINE}<p class="small upright fortouch">Best held sideways.</p><p class="small">© 2026 Zengrove Games</p>`);
}
function togglePause() {
  if (state === 'pause') show('play');
  else if (state === 'play') { noteMark(); show('pause', `<h2>Paused${hard ? ' · Hard' : ''}</h2><div class="row"><button class="main" data-a="resume">Resume</button><button data-a="start">Restart stage</button>${soundBtn()}${fsBtn()}</div>${KEYS}`); }
}
function clearStage() {
  const bt = { ...Save.get('bestTimes') }, best = Math.min(bt[keyOf(L.id)] || 1e9, score.part ? 1e9 : runT); if (best < 1e9) { bt[keyOf(L.id)] = best; Save.set('bestTimes', bt); }     // part: begun in the middle with a test button, no record
  snd(523, 0.5, 'triangle', 0.06, 784); snd(392, 0.7, 'triangle', 0.05, 587);
  const next = stage + 1 < LEVELS.length, all = L.cages.length, freed = all - cages.length, n = flamesFor(freed, all, score.deaths); keepFlames(n); markNext();
  const opens = !next && !Save.get('hard'); if (hard) { /* every stage is open already */ } else if (next) Save.set('stage', Math.max(Save.get('stage'), stage + 1)); else { Save.set('wins', (Save.get('wins') || 0) + 1); Save.set('hard', true); }
  const met = L.foes.length + (L.ambush || []).reduce((n, a) => n + a.waves.flat().length, 0) + (L.lift ? L.lift.waves.reduce((n, w) => n + w.from.length, 0) : 0), beaten = met - foes.filter(e => !e.small).length - score.missed,
    goal = n === 3 ? 'Every candle is free, and your flame never went out.' : freed >= all ? 'Third flame: do it again without losing yours.' : n === 2 ? `Third flame: free all ${all} and never lose yours.` : `Second flame: free at least ${MOST(all)} candles.`,
    facts = `<canvas id="rank" role="img" aria-label="${n} of 3 flames"></canvas><p class="goal">${goal}</p><p>Candles freed ${freed} of ${all} · Flame lost ${score.deaths}</p><p class="small">Time ${time(runT)}${best < 1e9 ? ` · Best ${time(best)}` : ''}${met ? ` · Foes ${beaten} of ${met}` : ''}</p>`;
  rank = { n, t: 0 }; prepare(stage + 1);
  if (next) show('clear', `<h2>${L.boss ? 'The crypt is quiet' : 'Stage clear'}</h2><p>${L.boss ? 'The Warden has fallen, and the way down lies open.' : L.name}</p>${facts}<div class="row"><button class="main" data-a="next">Next stage</button><button data-a="start">Play again</button><button data-a="title">Title</button></div>`);
  else show('clear', `<h2>The lights are free</h2><p>Every candle she had wrapped burns again. Far below, something shines blue.</p>${opens ? '<p class="goal">Hard mode is open. You will find it on the title.</p>' : ''}${facts}<div class="row"><button class="main" data-a="title">Title</button><button data-a="start">Play again</button></div>`);
}
/* the way down: up to 3 seconds between two stages, any key or touch skips it */
const DESCENT = 2.8; let sceneT = 0;
function descend() { if (!prep) prepare(stage + 1); show('descend'); ov.hidden = true; sceneT = 0; }
function arrive() { if (state === 'descend') { newGame(stage + 1, P); marked = true; show('play'); } }
addEventListener('keydown', e => { if (!e.repeat) arrive(); });
addEventListener('pointerdown', arrive);
function drawDescent() {
  const k = px(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#07040a'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.save(); ctx.setTransform(k, 0, 0, k, Math.round(dpr * OX), Math.round(dpr * OY)); ctx.beginPath(); ctx.rect(0, 0, VW, VIEW_H); ctx.clip(); Art.descent(ctx, VW, VIEW_H, sceneT / DESCENT, L.zones.at(-1).place, LEVELS[stage + 1].below || LEVELS[stage + 1].zones[0].place, now); ctx.restore();
}
async function goFull() {
  const el = document.documentElement;
  try { if (document.fullscreenElement) { await document.exitFullscreen(); return; } await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen()); } catch (e) { return; }
  try { await screen.orientation.lock('landscape'); } catch (e) { /* not on this device */ }
}
/* arrows or stick in a menu: to the nearest button that way */
function moveFocus(dx, dy) {
  if (ov.hidden) return; const all = [...ov.querySelectorAll('button')].filter(b => b.offsetWidth), f = document.activeElement, mid = b => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; };
  if (!all.includes(f)) { ov.querySelector('.main').focus(); return; }
  const [x, y] = mid(f); let best = null, bd = 1e9; for (const b of all) if (b !== f) { const [a, c] = mid(b), along = (a - x) * dx + (c - y) * dy, off = Math.abs((a - x) * dy) + Math.abs((c - y) * dx), d = along + off * (dx ? 6 : 0.6); if (along > 8 && d < bd) { bd = d; best = b; } } if (best) best.focus();
}
ov.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'), a = b && b.dataset.a; if (!a) return; Sound.init();
  if (a === 'start') { newGame(stage); show('play'); } else if (a === 'next') descend(); else if (a === 'stage') { newGame(+b.dataset.i, null, +b.dataset.x || 0); show('play'); } else if (a === 'goon') { if (goOn()) show('play'); } else if (a === 'resume') togglePause(); else if (a === 'title') showTitle(); else if (a === 'full') goFull();
  else if (a === 'hard') { Save.setSetting('hard', !hard); showTitle(); ov.querySelector('[data-a=hard]').focus(); }
  else if (a === 'sound') { Sound.setMuted(!Sound.muted); b.textContent = 'Sound: ' + (Sound.muted ? 'off' : 'on'); }
});
document.getElementById('pz').addEventListener('click', togglePause);

Input.playing = () => state === 'play';
Input.on('jump', () => { if (state === 'play') P.buf = FEEL.buffer; });
Input.on('fire', () => { if (state === 'play') P.tap = 0.1; });          // a quick tap always throws one spark
Input.on('flare', () => { if (state === 'play') throwFlare(); });
Input.on('pause', togglePause);
addEventListener('pagehide', noteMark);
Input.on('blur', () => { if (state === 'play') togglePause(); });
Input.on('any', arrive);                           // a button of the gamepad
Input.on('back', () => { if (state === 'pause') togglePause(); });
Input.on('move', moveFocus);
Input.on('confirm', () => { const f = document.activeElement; if (state !== 'play' && !(f && ov.contains(f))) ov.querySelector('.main').click(); });
Input.bindTouch({ layer: document.getElementById('touch'), dpad: document.getElementById('dpad'), buttons: { jump: document.getElementById('bJump'), fire: document.getElementById('bFire'), flare: document.getElementById('bFlare') } });
addEventListener('pointerdown', () => { try { window.focus(); } catch (e) { /* framed */ } Sound.init(); });
addEventListener('keydown', () => Sound.init());

/* ---------- loop ---------- */
let acc = 0, last = 0;
function advance(dt) {                             // dt: real seconds since the last picture
  acc += Math.min(dt, 0.1);                        // after a long freeze, continue calmly instead of catching up
  while (acc >= STEP) { acc -= STEP; if (state === 'play') update(STEP); else { now += STEP; moveRank(STEP); if (state === 'descend' && (sceneT += STEP) >= DESCENT) arrive(); } }
  if (state === 'descend') drawDescent(); else { draw(state === 'play' ? acc / STEP : 1); drawRank(); }
}
/* On a slow device the picture gets a little softer until it runs smoothly. If that does not help (a phone that saves power shows
 * 30 pictures a second whatever we do), it goes back and stays sharp. */
const pacer = { n: 0, sum: 0, was: 0, done: false };
function pace(dt) {
  if (pacer.done || state !== 'play' || dt <= 0 || dt > 0.25) return;
  pacer.sum += dt; if (++pacer.n < 90) return;
  const mean = pacer.sum / pacer.n; pacer.n = pacer.sum = 0;
  if (pacer.was && mean > pacer.was * 0.93) { sharp--; pacer.done = true; fit(); return; }
  pacer.was = 0; if (mean > 0.0195) { if (sharp === SHARP.length - 1) pacer.done = true; else { pacer.was = mean; sharp++; fit(); } }
}
/* what should be playing now: the boss, the chase, or the place he is in */
const songNow = () => !P ? 'chapel' : state === 'descend' ? LEVELS[stage + 1].zones[0].place : snufferUp() && G.st !== 'die' ? 'snuffer' : bossUp() && W.st !== 'die' ? 'warden' : greatUp() && GB.st !== 'die' ? 'blob' : (motherUp() && BM.st !== 'die') || bridging() ? 'brood' : BM && BM.st === 'die' ? 'caverns' : chasing() ? 'chase' : placeAt(P.x / T, P.y / T).place;
const fighting = () => chasing() || lifting() || bridging() || motherFights() || foes.some(e => e.st !== 'idle' && Math.abs(e.x - P.x) < VW / 2 + 100);
function frame(t) {
  requestAnimationFrame(frame);                    // first, so that one bad picture can never freeze the game
  Input.poll(t);
  const dt = last ? (t - last) / 1000 : 0; last = t; 
  if (state === 'play' && cold) {                  // nothing moves until the first picture is complete
    const end = performance.now() + 9; while ((cold = coldStep(cam.x, cam.y)) && performance.now() < end); if (cold) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#07040a'; ctx.fillRect(0, 0, cv.width, cv.height); return; }
  }
  advance(dt); if (state === 'play') { paintAhead(); pace(dt); } else prepStep();
  Sound.music.set({ on: state === 'play' || state === 'descend', theme: songNow(), combat: !!P && fighting(), fury: !!(bossUp() && W.phase === 2 && W.st !== 'die') || (snufferUp() && G.phase === 2 && G.st !== 'die') || (greatFights() && GB.phase === 2) || (motherFights() && BM.phase === 2), danger: P ? lim((3 - P.hp) / 3, 0, 1) * 0.8 : 0 });
}
Save.load(); Sound.load(); resize(); addEventListener('resize', resize); showTitle(); requestAnimationFrame(frame);
