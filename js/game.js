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
  wax: 6, inv: 1.4
};

const STEP = 1 / 120, T = Art.T, VIEW_H = 432;
const cv = document.getElementById('cv'), ctx = cv.getContext('2d'), ov = document.getElementById('ov');
const rnd = (a, b) => a + Math.random() * (b - a), lim = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
const snd = (f, d, t, v, to) => Sound.play(f, d, t, v, to);
let CALM = false; try { CALM = matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { /* old browser */ }

let state = 'title', L = null, P = null, now = 0, runT = 0, hitStop = 0, shake = 0, banner = null;
let shots = [], parts = [], urns = [], broken = 0;
const cam = { x: 0, y: 0, px: 0, py: 0 };

/* ---------- screen ---------- */
let VW = 720, S = 1, OX = 0, OY = 0, dpr = 1;     // VW: how much of the level is visible (height is always 432)
function resize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight); dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  VW = VIEW_H * lim(w / h, 4 / 3, 20 / 9); S = Math.min(w / VW, h / VIEW_H);
  OX = (w - VW * S) / 2; OY = (h - VIEW_H * S) * (h > w ? 0.2 : 0.5);   // portrait: picture up, thumbs below
  slices.clear(); layers = null;
  if (L) { moveCam(1); cam.px = cam.x; cam.py = cam.y; }
}

/* ---------- level ---------- */
function loadLevel(def) {
  const g = new Uint8Array(def.w * def.h), put = (x, y, v) => { if (x >= 0 && x < def.w && y >= 0 && y < def.h) g[y * def.w + x] = v; };
  for (const [a, b, top] of def.ground) for (let x = a; x <= b; x++) for (let y = top; y < def.h; y++) put(x, y, 1);
  for (const [a, b, bot] of def.ceil) for (let x = a; x <= b; x++) for (let y = 0; y <= bot; y++) put(x, y, 1);
  for (const [x, y, w] of def.ledges) for (let i = 0; i < w; i++) put(x + i, y, 2);
  // 0 air, 1 stone, 2 plank. The two ends of the level are walls; above and below it is open.
  const at = (x, y) => x < 0 || x >= def.w ? 1 : y < 0 || y >= def.h ? 0 : g[y * def.w + x];
  return { ...def, at };
}
function newGame(i = 0) {
  L = loadLevel(LEVELS[i]); slices.clear();
  const x = (L.start[0] + 0.5) * T, y = L.start[1] * T;
  P = { x, y, px: x, py: y, vx: 0, vy: 0, face: 1, ax: 1, ay: 0, hp: FEEL.wax, maxHp: FEEL.wax, ground: true, crouch: 0,
    coy: 0, buf: 0, cut: false, drop: 0, cd: 0, tap: 0, recoil: 0, inv: 0, warp: 0, squash: 0, lean: 0, step: 0, safe: { x, y } };
  shots = []; parts = []; broken = 0; runT = 0; hitStop = 0; shake = 0;
  urns = L.urns.map(([ux, row], k) => ({ x: (ux + 0.5) * T, y: row * T, hp: 2, hot: 0, seed: k }));
  moveCam(1); cam.px = cam.x; cam.py = cam.y;
  banner = { t: L.name, d: L.world, l: 2.6, ml: 2.6 };
}

/* ---------- effects ---------- */
function part(x, y, vx, vy, l, c, s, g = 0) { if (parts.length > 380) parts.shift(); parts.push({ x, y, px: x, py: y, vx, vy, l, ml: l, c, s, g }); }
function puff(x, y, c, n, sp = 150) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(0.25, 1) * sp; part(x, y, Math.cos(a) * s, Math.sin(a) * s, rnd(0.25, 0.6), c, rnd(2, 4.5)); } }
function dust(x, y, n, dir = 0) { for (let i = 0; i < n; i++) part(x + rnd(-9, 9), y - 2, rnd(-60, 60) + dir * 70, rnd(-55, -8), rnd(0.25, 0.5), 'rgba(190,170,190,.55)', rnd(2.5, 5)); }
function kick(k) { shake = Math.max(shake, CALM ? k * 0.25 : k); }

/* ---------- hero ---------- */
const HW = 10, tall = () => P.crouch > 0.5 ? 26 : 40;
function onFloor(x, y) {                           // stone or plank right under the feet?
  const r = Math.floor((y + 1) / T); if ((r * T) < y - 0.5) return false;
  for (const c of [Math.floor((x - HW + 1) / T), Math.floor((x + HW - 1) / T)]) { const v = L.at(c, r); if (v === 1 || (v === 2 && P.drop <= 0)) return true; }
  return false;
}
function jumpNow() {
  P.vy = -FEEL.jump; P.ground = false; P.coy = 0; P.buf = 0; P.cut = false; P.squash = -0.34;
  dust(P.x, P.y, 7); snd(260, 0.16, 'triangle', 0.06, 520);
}
function hurt(n) {
  P.hp = Math.max(0, P.hp - n); P.inv = FEEL.inv; kick(0.5); hitStop = Math.max(hitStop, 0.07);
  snd(130, 0.3, 'sawtooth', 0.07); puff(P.x, P.y - 20, '#ff4d6d', 12);
}
function movePlayer(dt) {
  if (P.warp > 0) {                                // fell in a pit: fade out, back to the last safe ground, fade in
    const was = P.warp; P.warp -= dt;
    if (was > 0.35 && P.warp <= 0.35) {
      if (P.hp <= 0) { P.hp = P.maxHp; banner = { t: 'Your flame went out', d: 'Rekindled', l: 2, ml: 2 }; }
      P.x = P.px = P.safe.x; P.y = P.py = P.safe.y; P.vx = P.vy = 0; P.ground = true; P.squash = 0;
      moveCam(1); cam.px = cam.x; cam.py = cam.y;
    }
    return;
  }
  const ix = Input.x(), iy = Input.y();
  // aim: eight directions; straight down only in the air. Down on the ground = duck and fire low.
  const duck = P.ground && iy > 0 && !ix;
  if (ix) P.face = ix;
  if (iy && !duck) { const k = ix ? Math.SQRT1_2 : 1; P.ax = ix * k; P.ay = iy * k; } else { P.ax = P.face; P.ay = 0; }
  P.crouch = lim(P.crouch + (duck ? 1 : -1) * dt * 14, 0, 1);

  // run
  const want = ix * FEEL.run, rate = ix && Math.sign(P.vx) !== -ix ? (P.ground ? FEEL.accel : FEEL.airAccel) : (P.ground ? FEEL.brake : ix ? FEEL.airAccel * 1.4 : FEEL.airBrake);
  P.vx += lim(want - P.vx, -rate * dt, rate * dt);

  // jump
  P.coy = P.ground ? FEEL.coyote : P.coy - dt; P.buf -= dt; P.drop -= dt;
  if (P.buf > 0 && P.coy > 0) {
    const r = Math.floor((P.y + 1) / T), cols = [Math.floor((P.x - HW + 1) / T), Math.floor((P.x + HW - 1) / T)];
    if (P.ground && iy > 0 && cols.every(c => L.at(c, r) !== 1)) { P.drop = 0.2; P.buf = 0; P.coy = 0; P.ground = false; P.vy = 60; }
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
  }
  if (P.ground && !onFloor(P.x, P.y)) P.ground = false;
  if (P.ground) {                                  // remember a safe place: a full tile away from any edge
    const c = Math.floor(P.x / T), r = Math.round(P.y / T);
    if ([c - 1, c, c + 1].every(q => L.at(q, r) && L.at(q, r - 1) !== 1)) { P.safe.x = (c + 0.5) * T; P.safe.y = P.y; }
  }
  if (P.y > L.h * T + 60) { hurt(1); P.warp = 0.7; P.buf = 0; return; }

  // the look of it
  const run = Math.abs(P.vx) / FEEL.run, s0 = Math.floor(P.step / Math.PI);
  if (P.ground) { P.step += Math.abs(P.vx) * dt * 0.072; if (run > 0.6 && Math.floor(P.step / Math.PI) !== s0) { dust(P.x - P.face * 6, P.y, 1); snd(120, 0.04, 'triangle', 0.018); } }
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
  P.cd = FEEL.fireRate; P.tap = 0; P.recoil = 1;
  const a = Math.atan2(P.ay, P.ax) + rnd(-FEEL.spread, FEEL.spread), dx = Math.cos(a), dy = Math.sin(a);
  const x = P.x + P.ax * 22, y = P.y - 16 + P.crouch * 5 + P.ay * 22;
  shots.push({ x, y, px: x, py: y, vx: dx * FEEL.shotSpeed, vy: dy * FEEL.shotSpeed, l: FEEL.shotLife });
  for (let i = 0; i < 3; i++) part(x, y, dx * rnd(60, 190) + rnd(-50, 50), dy * rnd(60, 190) + rnd(-50, 50), rnd(0.1, 0.22), '#ffe08a', rnd(1.5, 3));
  snd(rnd(760, 860), 0.07, 'triangle', 0.035, 300); Sound.hiss(0.04, 0.03, 4000);
}
function moveShots(dt) {
  for (const b of shots) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt;
    for (const u of urns) if (u.hp > 0 && Math.abs(b.x - u.x) < 17 && b.y > u.y - 36 && b.y < u.y + 3) { hitUrn(u, b); break; }
    if (b.l > 0 && L.at(Math.floor(b.x / T), Math.floor(b.y / T)) === 1) {
      b.l = 0; for (let i = 0; i < 6; i++) part(b.x - b.vx * dt, b.y - b.vy * dt, -b.vx * rnd(0, 0.3) + rnd(-90, 90), -b.vy * rnd(0, 0.3) + rnd(-90, 90), rnd(0.12, 0.32), i % 2 ? '#ffcf5a' : '#fff2c0', rnd(1.5, 3), 300);
      snd(1500, 0.03, 'square', 0.008);
    }
  }
  shots = shots.filter(b => b.l > 0);
}
function hitUrn(u, b) {
  b.l = 0; u.hp--; u.hot = 0.07; puff(b.x, b.y, '#ffcf5a', 5);
  if (u.hp > 0) { hitStop = Math.max(hitStop, 0.016); snd(420, 0.06, 'square', 0.025); return; }
  broken++; hitStop = Math.max(hitStop, FEEL.hitStop); kick(0.28);
  for (let i = 0; i < 14; i++) part(u.x + rnd(-8, 8), u.y - rnd(4, 28), b.vx * 0.22 + rnd(-130, 130), rnd(-260, -40), rnd(0.4, 0.8), ['#8a5f4a', '#6a4a3c', '#b98a6a'][i % 3], rnd(3, 7), 900);
  puff(u.x, u.y - 14, '#ffb12e', 8, 190);
  snd(300, 0.14, 'square', 0.05, 90); Sound.hiss(0.18, 0.09, 1800);
}

/* ---------- camera ---------- */
function moveCam(k) {
  const tx = P.x + P.face * 60 + P.vx * 0.18 - VW / 2, ty = P.y - VIEW_H * 0.64 + (P.ay && P.ground ? P.ay * 26 : 0);
  cam.x += (tx - cam.x) * Math.min(1, k * (k === 1 ? 1 : 4.2));
  // up and down it waits for you to land, unless you are about to leave the picture
  const off = P.y - cam.y, urgent = off > VIEW_H * 0.78 || off < VIEW_H * 0.34;
  if (k === 1) cam.y = ty; else if (P.ground || urgent) cam.y += (ty - cam.y) * Math.min(1, k * (urgent ? 8 : 4.5));
  cam.x = lim(cam.x, 0, L.w * T - VW); cam.y = lim(cam.y, 0, L.h * T - VIEW_H);
}

/* ---------- one physics step ---------- */
function update(dt) {
  for (const o of [P, cam, ...shots, ...parts]) { o.px = o.x; o.py = o.y; }
  now += dt; shake = Math.max(0, shake - dt * 1.7);
  if (hitStop > 0) { hitStop -= dt; return; }
  runT += dt;
  movePlayer(dt); shootSparks(dt); moveShots(dt); if (P.warp <= 0) moveCam(dt);
  for (const u of urns) u.hot -= dt;
  for (const p of parts) { p.l -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.g) { p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; } }
  parts = parts.filter(p => p.l > 0);
  if (banner && (banner.l -= dt) <= 0) banner = null;
  if (P.x > L.exit * T + 24 && P.ground) clearStage();
}

/* ---------- drawing ---------- */
const slices = new Map(), SL = 12; let layers = null;   // painted pieces of the level, kept at screen resolution
const lc = document.createElement('canvas'), lx = lc.getContext('2d');
const px = () => dpr * S;
function piece(w, h, f, k = px()) { const c = document.createElement('canvas'); c.width = Math.ceil(w * k) + 1; c.height = Math.ceil(h * k); const x = c.getContext('2d'); x.scale(k, k); f(x); return c; }
const sliceK = () => Math.ceil(px() * T) / T;             // a tile is a whole number of pixels: no seams between tiles
function getSlice(i) {
  let c = slices.get(i); if (c) return c;
  if (slices.size > 6) { let worst = null; for (const k of slices.keys()) if (worst === null || Math.abs(k - i) > Math.abs(worst - i)) worst = k; slices.delete(worst); }
  c = piece(SL * T, L.h * T, x => Art.slice(x, L, i, SL), sliceK()); slices.set(i, c); return c;
}
const lightR = () => (112 + P.hp * 28) * (1 + 0.03 * Math.sin(now * 9) + 0.012 * Math.sin(now * 23));   // less wax, less light

const FARW = 760, NEARW = 420, LAYH = 560;
function backdrop(cx, cy) {
  if (!layers) layers = [[piece(FARW, LAYH, c => Art.far(c, FARW, LAYH)), FARW, 0.3], [piece(NEARW, LAYH, c => Art.near(c, NEARW, LAYH)), NEARW, 0.6]];
  const k = px();
  for (const [c, w, f] of layers) for (let x = -((cx * f) % w); x < VW; x += w) ctx.drawImage(c, Math.round(x * k) / k, -cy * 0.5, c.width / k, c.height / k);
}
function darkness(cx, cy, hx, hy, a) {
  const w = Math.ceil(VW / 2), h = VIEW_H / 2; if (lc.width !== w || lc.height !== h) { lc.width = w; lc.height = h; }
  lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, w, h);
  lx.setTransform(0.5, 0, 0, 0.5, 0, 0); lx.fillStyle = `rgba(${Art.CRYPT.dark},${Art.CRYPT.night})`; lx.fillRect(0, 0, VW + 2, VIEW_H);
  lx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, k) => {
    if (x < -r || x > VW + r) return;
    const g = lx.createRadialGradient(x, y, r * 0.15, x, y, r); g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(0.6, `rgba(0,0,0,${k * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    lx.fillStyle = g; lx.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  // moonlight around the far windows
  for (let i = Math.floor(cx * 0.3 / (FARW / 2)) - 1; i < (cx * 0.3 + VW) / (FARW / 2) + 1; i++) hole((i + 0.5) * FARW / 2 - cx * 0.3, 210 - cy * 0.5, 170, 0.34);
  hole(hx - cx, hy - 30 - cy, lightR(), 1);
  for (const b of shots) hole(mix(b.px, b.x, a) - cx, mix(b.py, b.y, a) - cy, 62, 0.75);
  hole(L.exit * T + 24 - cx, exitY() - 70 - cy, 190, 0.95);
  ctx.drawImage(lc, 0, 0, VW, VIEW_H);
}
const exitY = () => { for (let y = 0; y < L.h; y++) if (L.at(L.exit, y) === 1) return y * T; return 0; };

function draw(a = 1) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#07040a'; ctx.fillRect(0, 0, cv.width, cv.height); if (!P) return;
  const k = px(), cx = Math.round(mix(cam.px, cam.x, a) * k) / k, cy = Math.round(mix(cam.py, cam.y, a) * k) / k, hx = mix(P.px, P.x, a), hy = mix(P.py, P.y, a);
  ctx.save(); ctx.setTransform(k, 0, 0, k, Math.round(dpr * OX), Math.round(dpr * OY)); ctx.beginPath(); ctx.rect(0, 0, VW, VIEW_H); ctx.clip();
  const sk = shake * shake * FEEL.shake * 2; if (sk > 0.05) ctx.translate(rnd(-sk, sk), rnd(-sk, sk));
  backdrop(cx, cy);

  ctx.save(); ctx.translate(-cx, -cy);
  const seen = (x, m = 60) => x > cx - m && x < cx + VW + m;
  for (let i = Math.floor(cx / (SL * T)); i <= Math.floor((cx + VW) / (SL * T)); i++) { const c = getSlice(i); ctx.drawImage(c, i * SL * T, 0, c.width / sliceK(), c.height / sliceK()); }
  if (seen(L.exit * T)) Art.gate(ctx, L.exit * T + 24, exitY(), true, now);
  for (const u of urns) if (u.hp > 0 && seen(u.x)) Art.urn(ctx, u.x + (u.hot > 0 ? rnd(-2, 2) : 0), u.y, u.seed, u.hot > 0);
  if (P.warp <= 0 && !(P.inv > 0 && Math.floor(P.inv * 14) % 2))
    Art.candle(ctx, { x: hx, y: hy, face: P.face, ax: P.ax, ay: P.ay, run: lim(Math.abs(P.vx) / FEEL.run, 0, 1), step: P.step, air: !P.ground, squash: P.squash + (P.ground ? 0 : lim(-Math.abs(P.vy) / 5200, -0.12, 0)), lean: P.lean, crouch: P.crouch, recoil: P.recoil, now });
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.l / p.ml); ctx.fillStyle = p.c; ctx.fillRect(mix(p.px, p.x, a) - p.s / 2, mix(p.py, p.y, a) - p.s / 2, p.s, p.s); } ctx.globalAlpha = 1;
  ctx.restore();

  darkness(cx, cy, hx, hy, a);

  // above the dark: sparks, warm light, the edges you can stand on, and the carvings
  ctx.save(); ctx.translate(-cx, -cy);
  ctx.globalCompositeOperation = 'lighter'; const R = lightR() * 0.8, w = ctx.createRadialGradient(hx, hy - 30, 0, hx, hy - 30, R);
  w.addColorStop(0, 'rgba(255,140,50,.13)'); w.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = w; ctx.fillRect(hx - R, hy - 30 - R, 2 * R, 2 * R); ctx.globalCompositeOperation = 'source-over';
  for (let ty = Math.max(1, Math.floor(cy / T)); ty <= Math.floor((cy + VIEW_H) / T); ty++) for (let tx = Math.max(0, Math.floor(cx / T)); tx <= Math.min(L.w - 1, Math.floor((cx + VW) / T)); tx++) {
    const v = L.at(tx, ty); if (!v || L.at(tx, ty - 1) === 1) continue;
    ctx.fillStyle = v === 1 ? 'rgba(190,165,215,.2)' : 'rgba(215,160,100,.24)'; ctx.fillRect(tx * T, ty * T, T, 2);
  }
  ctx.textAlign = 'center'; ctx.font = '700 19px "Alegreya SC",Georgia,serif';
  if (state !== 'title') for (const [x, row, t, tt] of L.signs) if (seen(x * T, 260)) { ctx.fillStyle = 'rgba(0,0,0,.6)'; const s = Input.touchy ? tt : t; ctx.fillText(s, x * T + 1, row * T + 2); ctx.fillStyle = 'rgba(240,205,150,.82)'; ctx.fillText(s, x * T, row * T); }
  for (const b of shots) {
    const x = mix(b.px, b.x, a), y = mix(b.py, b.y, a), n = Math.hypot(b.vx, b.vy);
    ctx.strokeStyle = 'rgba(255,150,40,.45)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - b.vx / n * 17, y - b.vy / n * 17); ctx.stroke();
    Art.glowDot(ctx, x, y, 4.6, '#ffcf5a', 'rgba(255,160,40,.3)');
  }
  ctx.restore();

  if (P.warp > 0) { ctx.fillStyle = `rgba(5,2,8,${lim(P.warp > 0.35 ? (0.7 - P.warp) / 0.25 : P.warp / 0.3, 0, 1)})`; ctx.fillRect(-20, -20, VW + 40, VIEW_H + 40); }
  if (state !== 'title') hud();
  ctx.restore();
}
function hud() {
  Art.waxBar(ctx, 16, 15, P.hp, P.maxHp, now);
  if (banner) {
    const k = lim(Math.min(banner.l / 0.5, (banner.ml - banner.l) / 0.25), 0, 1); ctx.globalAlpha = k; ctx.textAlign = 'center';
    ctx.font = '700 40px "Alegreya SC",Georgia,serif'; ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(banner.t, VW / 2 + 2, 118); ctx.fillStyle = '#ffb12e'; ctx.fillText(banner.t, VW / 2, 116);
    ctx.font = '700 20px "Alegreya SC",Georgia,serif'; ctx.fillStyle = '#efe3d0'; ctx.fillText(banner.d, VW / 2, 142); ctx.globalAlpha = 1;
  }
}

/* ---------- menus ---------- */
const time = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const KEYS = `<div class="keys"><b>A D or ← →</b><span>Run</span><b>↑ ↓ or W S</b><span>Aim (↓ on the ground: duck)</span><b>Space</b><span>Jump</span><b>J</b><span>Throw sparks (hold)</span><b>P</b><span>Pause</span></div>`;
const soundBtn = () => `<button data-a="sound">Sound: ${Sound.muted ? 'off' : 'on'}</button>`;
const fsBtn = () => document.fullscreenEnabled || document.webkitFullscreenEnabled ? '<button data-a="full">Full screen</button>' : '';
function show(s, html) {
  state = s; document.body.classList.toggle('play', s === 'play'); ov.hidden = s === 'play'; Input.reset();
  if (html) { ov.innerHTML = html; ov.querySelector('.main').focus({ preventScroll: true }); } else if (document.activeElement) document.activeElement.blur();
}
function showTitle() {
  newGame(0); banner = null;
  show('title', `<h1>Candle Crypt: Run</h1><p>The sun is dying. You are the last flame.</p><div class="row"><button class="main" data-a="start">Play</button>${soundBtn()}${fsBtn()}</div>${KEYS}<p class="small fortouch">Best held sideways.</p><p class="small">© 2026 Zengrove Games</p>`);
}
function togglePause() {
  if (state === 'pause') show('play');
  else if (state === 'play') show('pause', `<h2>Paused</h2><div class="row"><button class="main" data-a="resume">Resume</button><button data-a="start">Restart stage</button>${soundBtn()}${fsBtn()}</div>${KEYS}`);
}
function clearStage() {
  const bt = { ...Save.get('bestTimes') }, best = Math.min(bt[L.id] || 1e9, runT); bt[L.id] = best; Save.set('bestTimes', bt);
  snd(523, 0.5, 'triangle', 0.06, 784); snd(392, 0.7, 'triangle', 0.05, 587);
  show('clear', `<h2>Stage clear</h2><p>${L.name}</p><p>Time ${time(runT)} · Best ${time(best)} · Urns ${broken} of ${urns.length}</p><div class="row"><button class="main" data-a="start">Play again</button><button data-a="title">Title</button></div>`);
}
async function goFull() {
  const el = document.documentElement;
  try { if (document.fullscreenElement) { await document.exitFullscreen(); return; } await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen()); } catch (e) { return; }
  try { await screen.orientation.lock('landscape'); } catch (e) { /* not on this device */ }
}
ov.addEventListener('click', e => {
  const a = e.target.dataset && e.target.dataset.a; if (!a) return; Sound.init();
  if (a === 'start') { newGame(0); show('play'); } else if (a === 'resume') togglePause(); else if (a === 'title') showTitle(); else if (a === 'full') goFull();
  else if (a === 'sound') { Sound.setMuted(!Sound.muted); e.target.textContent = 'Sound: ' + (Sound.muted ? 'off' : 'on'); }
});
document.getElementById('pz').addEventListener('click', togglePause);

Input.playing = () => state === 'play';
Input.on('jump', () => { if (state === 'play') P.buf = FEEL.buffer; });
Input.on('fire', () => { if (state === 'play') P.tap = 0.1; });          // a quick tap always throws one spark
Input.on('pause', togglePause);
Input.on('blur', () => { if (state === 'play') togglePause(); });
Input.on('confirm', () => { const f = document.activeElement; if (state !== 'play' && !(f && ov.contains(f))) ov.querySelector('.main').click(); });
Input.bindTouch({ layer: document.getElementById('touch'), dpad: document.getElementById('dpad'), buttons: { jump: document.getElementById('bJump'), fire: document.getElementById('bFire') } });
addEventListener('pointerdown', () => { try { window.focus(); } catch (e) { /* framed */ } Sound.init(); });
addEventListener('keydown', () => Sound.init());

/* ---------- loop ---------- */
let acc = 0, last = 0;
function advance(dt) {                             // dt: real seconds since the last picture
  acc += Math.min(dt, 0.1);                        // after a long freeze, continue calmly instead of catching up
  while (acc >= STEP) { acc -= STEP; if (state === 'play') update(STEP); else now += STEP; }
  draw(state === 'play' ? acc / STEP : 1);
}
function frame(t) {
  advance(last ? (t - last) / 1000 : 0); last = t;
  Sound.music.set({ on: state === 'play', biome: 0, danger: P ? lim((3 - P.hp) / 3, 0, 1) * 0.8 : 0 });
  requestAnimationFrame(frame);
}
Save.load(); Sound.load(); resize(); addEventListener('resize', resize); showTitle(); requestAnimationFrame(frame);
