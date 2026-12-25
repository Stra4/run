/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The shaft of the Rootway: an old wooden platform, hung from roots, goes down with Candle on it while foes come from above, from both sides
 * and on threads. Half way one of the roots snaps: it drops a little, leans, and goes on. Nothing here is random for the player.
 *
 *   L.lift  { x0, x1, y, drop, at, rows, low, waves: [{ t, from: [[kind, x, row, side], ...] }] }
 *           the platform: columns x0 to x1 at row y. It starts when Candle passes column `at` and stops `drop` rows further down.
 *           rows: the part of the map above it, low: the first row of the part below (for the camera)
 *           waves: t seconds after it started; side: 'up', 'left' or 'right', where the foe comes from
 *
 * How it works: during the ride the platform and everything on it stay where they are, and the picture of the cave moves up (`off`).
 * So nobody can fall off, sink in or get stuck. When it has arrived and all are beaten, everybody is put down `drop` rows lower, where the picture already is.
 */
'use strict';
const LIFT = {
  creak: 1.2,           // s of warning before it moves
  speed: 64.5,          // px/s on the way; with the stop in the middle the ride takes about 45 s
  gain: 70,             // px/s² at the start, and to slow down at the end
  drop: 0.22, burst: 260, still: 2.1,     // the root snaps: s and px/s of the fall, then s without moving
  lean: 0.062,          // rad; only the picture leans
  few: 2,               // the next foes wait while more than this many are left
  omen: 0.9, enter: 0.45                  // s: smoke and eyes show where each foe will stand, then it comes in. It hurts nobody until it is there
};
let lift = null;

function setLift() {                               // at the start of a stage
  const q = L.lift; lift = q ? { ...q, st: P.x > (q.x1 + 1) * T ? 'done' : 'wait' } : null; if (lift) resetLift();
}
function resetLift() {                             // at the start, or back at a torch
  if (!lift) return; const q = lift; if (q.st !== 'done') q.st = 'wait';
  Object.assign(q, { t: 0, off: 0, poff: 0, v: 0, n: 0, snap: -1, a: 0, pa: 0, k: 0, coming: [], trap: { x0: q.x0 - 1, x1: q.x1 + 1 } }); L.liftRow = q.y + (q.st === 'done' ? q.drop : 0);
}
const lifting = () => !!lift && ['creak', 'ride', 'hold'].includes(lift.st);
const liftOff = a => lift ? mix(lift.poff, lift.off, a) : 0;        // how far the cave has moved up
const liftMid = () => (lift.x0 + lift.x1 + 1) / 2 * T;

function nextGuests(q) {
  q.t2 = 0; q.coming = q.waves[q.n++].from.map(([k, x, r, side], i) => {
    const e = makeFoe([k, x, r], i); e.x0 = e.x; e.trap = q.trap; e.cool = 0.5; e.open = k === 'spider';
    if (e.floor) { e.lo = (q.x0 + 0.5) * T; e.hi = (q.x1 + 0.5) * T; }
    e.home = { x: e.x, y: e.y }; e.way = side === 'left' ? [-420, -60] : side === 'right' ? [420, -60] : [0, -420]; return e;
  });
}
function moveGuests(q, dt) {
  q.t2 += dt; const u = lim((q.t2 - LIFT.omen) / LIFT.enter, 0, 1), k = 1 - u;
  for (const e of q.coming) {
    e.px = e.x; e.py = e.y; e.x = e.home.x + e.way[0] * k; e.y = e.home.y + e.way[1] * (e.way[0] ? k : 1 - u * u); e.clock += dt; e.face = P.x < e.x ? -1 : 1;
    if (!u && Math.random() < dt * 26) part(e.home.x + rnd(-14, 14), e.home.y + rnd(-12, 12), 0, rnd(-50, -15), rnd(0.3, 0.7), '#6a5a72', rnd(3, 6));
  }
  if (u < 1) return;
  for (const e of q.coming) { e.x = e.home.x; e.y = e.home.y; foes.push(e); if (e.floor || e.k === 'charger' || e.k === 'skull') { dust(e.x, q.y * T, 9); kick(0.2); } }
  q.coming = []; snd(110, 0.18, 'square', 0.05, 60);
}
function moveLift(dt) {
  if (!lift || lift.st === 'done' || P.warp > 0) return; const q = lift, D = q.drop * T; q.t += dt;
  q.k = lim(q.k + (q.st === 'wait' ? -3 : 1.6) * dt, 0, 1);
  if (q.st === 'wait') {
    if (P.ground && P.x > q.at * T && P.x < (q.x1 + 1) * T && P.y === q.y * T) { q.st = 'creak'; q.t = 0; L.bars = [q.x0 - 1, q.x1 + 1]; kick(0.35); snd(80, 1.0, 'sawtooth', 0.06, 130); Sound.hiss(0.4, 0.08, 700); banner = { t: 'The Shaft', d: 'The roots let go', l: 2.2, ml: 2.2 }; }
    return;
  }
  if (q.st === 'creak') { kick(0.14); if (q.t < LIFT.creak) return; q.st = 'ride'; q.t = 0; }
  if (q.st === 'ride') {
    if (q.snap < 0 && q.off > D / 2) {             // one of the four roots snaps
      q.snap = 0; kick(0.9); hitStop = Math.max(hitStop, 0.05); snd(150, 0.5, 'sawtooth', 0.1, 40); snd(900, 0.12, 'square', 0.05, 200); Sound.hiss(0.4, 0.2, 900); say(liftMid(), q.y * T - 150, 'A root snapped!', '#ff8a6a');
      for (let i = 0; i < 26; i++) part((q.x1 + 0.6) * T + rnd(-24, 24), q.y * T - rnd(60, 260), rnd(-150, 90), rnd(-120, 160), rnd(0.5, 1), ['#5a3c22', '#8a6238', '#3c2614'][i % 3], rnd(3, 8), 800);
    }
    const s = q.snap; if (s >= 0) q.snap += dt;
    if (s >= 0 && s < LIFT.drop) q.v = LIFT.burst; else if (s >= 0 && s < LIFT.still) q.v = 0;
    else q.v = Math.min(q.v + LIFT.gain * dt, LIFT.speed, Math.sqrt(2 * LIFT.gain * Math.max(0, D - q.off)) + 3);
    q.off = Math.min(D, q.off + q.v * dt); if (q.v > 20 && Math.floor(q.t * 1.4) !== Math.floor((q.t - dt) * 1.4)) snd(rnd(64, 84), 0.3, 'sawtooth', 0.018, 58);
    if (q.off >= D) { q.st = 'hold'; q.v = 0; kick(0.6); snd(60, 0.5, 'square', 0.1, 28); Sound.hiss(0.3, 0.16, 500); for (let i = 0; i < 8; i++) dust(rnd(q.x0, q.x1 + 1) * T, q.y * T, 3); }
  }
  const lean = q.snap >= 0 && q.snap < 3.2; q.a += (q.st === 'hold' ? 0 : (lean ? LIFT.lean : q.snap >= 0 ? 0.008 : 0) + (q.v ? Math.sin(now * 1.3) * 0.004 : 0) - q.a) * Math.min(1, dt * (lean ? 9 : 2.2));
  if (q.coming.length) moveGuests(q, dt);
  else if (q.n < q.waves.length && (q.st === 'hold' || q.t >= q.waves[q.n].t) && !lean && foes.filter(e => e.trap === q.trap).length <= LIFT.few) nextGuests(q);
  else if (q.st === 'hold' && q.n >= q.waves.length && !foes.some(e => e.trap === q.trap) && !born.length) landLift(q, D);
}
/* the ride is over: everybody goes to where the picture already is */
function landLift(q, D) {
  const down = o => { o.y += D; if (o.py !== undefined) o.py += D; }; eb = [];
  for (const all of [[P, cam, P.safe], shots, parts, flares, booms, glows, texts, trail, pals, picks.filter(o => Math.abs(o.x - liftMid()) < 7 * T)]) for (const o of all) down(o); for (const f of pals) f.fy += D;
  q.st = 'done'; q.off = q.poff = q.a = q.pa = 0; L.liftRow = q.y + q.drop; L.bars = []; snd(392, 0.3, 'triangle', 0.05, 523); snd(120, 0.6, 'sawtooth', 0.04, 240);
}

/* ---------- drawing ---------- */
let rig = {}, shaftPic = null; const getShaft = () => shaftPic || (shaftPic = withPal({ place: 'caverns' }, () => piece(14 * T, SHAFT_H, c => Art.shaft(c, 14 * T, SHAFT_H), sliceK()))), SHAFT_H = 624;
const shaftFull = a => { const o = lifting() ? liftOff(a) : 0; return !!o && Math.min(o, lift.drop * T - o) >= 260; };      // nothing of the far backdrop can be seen: it is not drawn
function drawShaft(c, cy, a) {                     // the back of the shaft, half as fast as its walls. Coordinates of the platform
  if (!lift || lift.st === 'done') return; const o = liftOff(a), f = lim(Math.min(o, lift.drop * T - o) / 260, 0, 1); if (!f) return;
  const s = getShaft(), k = px(), z = sliceK(), x = (lift.x0 - 1) * T; c.globalAlpha = f; for (let y = cy - Math.round((o * 0.55) % SHAFT_H * k) / k; y < cy + VIEW_H; y += SHAFT_H) if (y + SHAFT_H > cy) c.drawImage(s, x, y, s.width / z, s.height / z); c.globalAlpha = 1;
}
function tiltLift(c, a) {                          // everything on the platform leans with it
  const t = lifting() ? mix(lift.pa, lift.a, a) : 0;     // only on the way: far from the platform even a tiny angle would draw everybody inside the floor
  if (!t) return; const x = liftMid(), y = L.liftRow * T; c.translate(x, y); c.rotate(t); c.translate(-x, -y);
}
function drawLift(c, seen, a) {
  if (!lift || !seen(liftMid(), 420)) return; const q = lift, x0 = q.x0 * T, x1 = (q.x1 + 1) * T, y = L.liftRow * T, torn = q.snap >= 0, k = q.k, z = sliceK();
  if (torn) Art.tornRoot(c, x1, y, q.snap, now);
  if (k > 0 && k < 1) Art.platform(c, x0, x1, y, k, torn); else {      // painted once, for as long as it looks the same
    const id = k + '' + torn; if (rig.id !== id || !rig.pic) rig = { id, pic: piece(x1 - x0 + 80, 480, d => Art.platform(d, 40, x1 - x0 + 40, 440, k, torn), z) }; c.drawImage(rig.pic, x0 - 40, y - 440, rig.pic.width / z, rig.pic.height / z);
  }
  if (q.coming.length && q.t2 >= LIFT.omen) for (const e of q.coming) Art.foe(c, e, mix(e.px, e.x, a), mix(e.py, e.y, a), e.clock);
}
function drawLiftSigns(c, seen, a) {
  if (!lift || !seen(liftMid(), 420)) return; const q = lift; c.fillStyle = 'rgba(225,170,105,.42)'; c.fillRect(q.x0 * T, L.liftRow * T, (q.x1 - q.x0 + 1) * T, 2.4);
  for (const e of q.coming) if (q.t2 < LIFT.omen) Art.omen(c, { x: e.home.x, y: e.home.y }, q.t2 / LIFT.omen, now); else Art.foeDark(c, e, mix(e.px, e.x, a), mix(e.py, e.y, a), e.clock);
}
function liftHoles(hole, cx, cy, my, a) {
  if (!lift || lift.st === 'done') return; const x = liftMid() - cx, o = liftOff(a);
  hole(x, lift.y * T - 90 - cy, 380, 0.3 + 0.32 * lift.k);                          // the fight on it can always be seen
  if (o) for (const [dx, y] of Art.SHAFT_LIGHTS) for (let v = y - (o * 0.55) % SHAFT_H; v < VIEW_H + 160; v += SHAFT_H) hole(x + dx, v, 150, 0.6 * lim(Math.min(o, lift.drop * T - o) / 260, 0, 1));
}
