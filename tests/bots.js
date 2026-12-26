// The players of tests/run_all.js. All of them use the real keys. Time is driven by hand, 60 pictures a second.
const HELD = {}, hold = (c, v) => { if (!!HELD[c] !== !!v) { HELD[c] = !!v; key(c, !!v); } };
window.release = () => { for (const c in HELD) hold(c, false); };
const steer = ({ dir = 0, up = false, jump = false, down = false }) => {
  hold('ArrowRight', dir > 0); hold('ArrowLeft', dir < 0); hold('ArrowUp', up); hold('ArrowDown', down); hold('KeyJ', true);
  if (P.ground) { hold('Space', false); if (jump) hold('Space', true); } else if (P.vy > 0) hold('Space', false);
};

// Against the Warden, reacting after `react` seconds. style 'near': steps in to strike when the heart opens, steps out again. 'plank': strikes from the planks
let seen = '', since = 0;
function wardenMove(style, react) {
  if (W.st !== seen) { seen = W.st; since = 0; } since += 1 / 60;
  const front = W.x - WARDEN.half, floor = W.y - 0.5 * T;
  let to = style === 'near' ? (heartOpen() && W.near < 0.9 ? front - 14 : front - 200) : W.x - 6.8 * T, up = style === 'near' && P.x > front - 60, jump = false;
  const v = W.waves.find(v => (P.x - v.x) * v.d > 0 && Math.abs(P.x - v.x) < 70);
  if (!L.shut) to = P.x + 50;
  else if (since > react || W.stones.length) {
    if (W.st === 'heat') { if (P.x > front - 150) to = front - 200; up = false; }
    else if (W.st === 'slam' && W.t > 0.4 || W.st === 'fall') { to = W.tx - W.left < 170 ? W.tx + 90 : W.tx - 90; up = false; }
    if (W.stones.length) { let bd = 1e9, best = P.x; for (let x = W.left + 20; x < front - 12; x += 6) if (W.stones.every(s => Math.abs(s.x - x) > 46) && Math.abs(x - P.x) < bd) { bd = Math.abs(x - P.x); best = x; } to = best; up = up && Math.abs(best - P.x) < 9; }
  }
  if (v && P.ground && P.y > floor) jump = true;
  if (style === 'plank' && P.ground && P.y > floor && Math.abs(to - P.x) < 40 && !W.stones.length && W.st !== 'slam' && W.st !== 'fall') jump = true;
  if (style === 'near' && heartOpen() && P.ground && !up && P.x < front - 60 && P.x > front - 330 && Math.abs(to - P.x) < 12) jump = true;
  let dir = Math.abs(to - P.x) < 9 ? 0 : Math.sign(to - P.x); if (!dir && P.face < 0) dir = 1; if (dir < 0) up = false; if (up) dir = 1;
  return { dir, up, jump };
}
// Against the Great Snuffer: out of the mark, over the dash, strikes while he glows or shows his back, lights the torches again
function snufferMove(react) {
  if (G.st !== seen) { seen = G.st; since = 0; } since += 1 / 60;
  const mid = (G.lo + G.hi) / 2, dx = G.x - P.x; let to = P.x, up = false, jump = false; const late = since < react;
  if (G.st === 'gone') return null;
  if ((G.st === 'crouch' && G.t > 0.4 || G.st === 'air') && !late) { if (Math.abs(P.x - G.tx) < 105) to = G.tx + (G.tx - G.lo < 150 ? 1 : G.hi - G.tx < 150 ? -1 : Math.sign(P.x - G.tx) || 1) * 125; }
  else if (G.st === 'dash') { if (Math.abs(dx) < 175 && Math.sign(dx) !== G.face) jump = true; }
  else if (G.glow > 0 || G.st === 'dizzy' || G.st === 'aim') { const far = P.weapon === 'blaze' && G.st !== 'aim' ? 115 : 240; to = Math.abs(dx) > far ? P.x + Math.sign(dx) * 40 : Math.abs(dx) < 90 ? P.x - (Math.sign(dx) || 1) * 40 : P.x; }     // Ember Breath wants him close
  else { const q = G.lamps.filter(q => !q.lit).sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x))[0]; if (q) { to = q.x; up = Math.abs(q.x - P.x) < 14; } }
  let dir = Math.abs(to - P.x) < 9 ? 0 : Math.sign(to - P.x); if (!dir && !up && Math.sign(dx) !== P.face) dir = Math.sign(dx);
  return { dir, up, jump };
}
// Against the Great Blob: out of the mark, over the wax, away from its body; strikes whatever has cracked open
function greatMove(react) {
  const act = GB.parts.find(greatBusy), key_ = act ? act.st + GB.n : 'none'; if (key_ !== seen) { seen = key_; since = 0; } since += 1 / 60;
  let to = P.x, jump = false, up = false; const R = q => GREAT[q.size].r, mid = (GB.lo + GB.hi) / 2;
  if (GB.st !== 'fight') return { dir: Math.abs(mid - 200 - P.x) < 12 ? 0 : Math.sign(mid - 200 - P.x) };
  const clear = x => x > GB.lo + 14 && x < GB.hi - 14 && GB.parts.every(q => q.st === 'air' || Math.abs(x - q.x) > R(q) + 34) && !(act && act.st !== 'swell' && since > react && Math.abs(x - act.tx) < GREAT[act.size].reach + 26);
  const goal = GB.parts.filter(q => q.st === 'open').sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x))[0] || GB.parts.slice().sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x))[0], far = P.weapon === 'blaze' ? 95 : 190;
  if (!clear(P.x)) { let bd = 1e9; for (let x = GB.lo + 15; x < GB.hi - 15; x += 8) if (clear(x) && Math.abs(x - P.x) < bd) { bd = Math.abs(x - P.x); to = x; } }
  else if (goal && goal.st === 'open' && Math.abs(goal.x - P.x) > R(goal) + far) { const x = P.x + Math.sign(goal.x - P.x) * 30; if (clear(x)) to = x; }
  const v = GB.waves.find(v => (P.x - v.x) * v.d > 0 && Math.abs(P.x - v.x) < 62); if (v && P.ground) jump = true;
  let dir = Math.abs(to - P.x) < 6 ? 0 : Math.sign(to - P.x); const body = dir && GB.parts.find(q => q.st !== 'air' && (q.x - P.x) * dir > 0 && Math.abs(q.x - P.x) < R(q) + 46 && Math.abs(to - P.x) > 40); if (body && body.size === 1 && P.ground) { if (body.st === 'crouch') to = P.x, dir = 0; else jump = true; }      // never over one that is about to leap
  if (!dir && goal && Math.sign(goal.x - P.x) !== P.face) dir = Math.sign(goal.x - P.x);
  return { dir, up, jump };
}
// On the bridge of silk: runs, and leaves the rope that glows: up if there is one above, else down, else he waits before it
function bridgeMove(react) {
  const r = Math.round(P.y / T), c = P.x / T, near = bridge.list.filter(s => s.t < SPAN.warn + SPAN.up && s.t > react && s.x1 > P.x - 20 && s.x0 < P.x + 150), bad = row => near.some(s => s.row === row);
  const rope = (x, row) => row < L.h && L.rope.get(row * L.w + Math.floor(x)) && x > L.burnt; let dir = 1, jump = false, down = false;
  const wall = L.at(Math.floor(c + 0.75), r - 1) === 1; if (wall) jump = true;
  if (P.ground && bad(r)) { const up = [0.6, 1.4, 2.2].some(d => rope(c + d, r - 2)) && !bad(r - 2), low = [r + 1, r + 2, r + 3, r + 4].find(q => rope(c + 0.3, q)); if (up) jump = true; else if (low && !bad(low)) { down = true; dir = 0; jump = true; } else if (!near.some(s => s.row === r && s.x0 < P.x + 12)) dir = 0; else if (rope(c + 0.5, r - 2) && !bad(r - 2)) jump = true; }
  else if (!P.ground && P.vy > 0 && near.some(s => s.x0 > P.x - 10 && s.x0 < P.x + 40 && s.y > P.y)) dir = 0;
  return { dir, jump, down };
}
// Against the Brood Mother: over her when she runs, out of the silk, breaks the eggs, burns a thread, strikes the hourglass
function motherMove(react) {
  if (BM.st + BM.act !== seen) { seen = BM.st + BM.act; since = 0; } since += 1 / 60; const B = BM, dx = B.x - P.x, near = Math.abs(dx); let to = P.x, up = false, jump = false, dir = 0;
  const face = x => { if (Math.sign(x - P.x) !== P.face) dir = Math.sign(x - P.x); };
  if (B.st === 'wake') return { dir: 0 };
  if (since > react && (B.st === 'crouch' || B.st === 'dash')) { if (B.st === 'dash') jump = (P.x - B.x) * B.face > 0 && near < Math.max(165, MOTHER[B.phase].speed * 0.27); if (B.st === 'crouch' && near < 260) to = lim(P.x + B.face * 60, B.lo + 14, B.hi - 14); }
  else if (B.st === 'side') { const away = lim(P.x + (P.x < B.to ? -1 : 1) * 50, B.lo + 14, B.hi - 14); if (Math.abs(P.x - B.to) < 300) to = away; }
  else {
    const egg = foes.filter(e => e.k === 'egg' || e.k === 'mite').sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x))[0], far = P.weapon === 'blaze' ? 115 : 200;
    if (motherOpen()) { if (near > far) to = P.x + Math.sign(dx) * 40; else if (near < 84) to = P.x - (Math.sign(dx) || 1) * 40; else face(B.x); }
    else if (egg) { const d = Math.abs(egg.x - P.x); if (d > far + 40) to = P.x + Math.sign(egg.x - P.x) * 40; else face(egg.x); if (egg.k === 'mite' && egg.st === 'hop' && d < 60) to = P.x - Math.sign(egg.x - P.x) * 60; }
    else if (B.st === 'bare' || B.phase === 1 && B.st === 'hang') { const side = P.x < B.x ? -1 : 1, goal = lim(B.x + side * 92, B.lo + 14, B.hi - 14); to = goal; up = true; }
    else if (B.phase === 2 && near < 230) to = lim(P.x - Math.sign(dx) * 50, B.lo + 14, B.hi - 14); else face(B.x);
  }
  const ball = eb.filter(b => b.silk && Math.hypot(b.x - P.x, b.y - P.y + 20) < 230 && (b.x - P.x) * b.vx + (b.y - P.y + 20) * b.vy < 0).map(b => { const t = Math.max(0, (P.y - 20 - b.y) / (b.vy || 1)); return b.x + b.vx * t; });
  if (ball.length && B.st !== 'dash' && since > react * 0.5) { const ok = x => ball.every(b => Math.abs(b - x) > 24) && x > B.lo + 12 && x < B.hi - 12; if (!ok(P.x)) { let bd = 1e9; for (let x = P.x - 160; x < P.x + 160; x += 6) if (ok(x) && Math.abs(x - P.x) < bd) { bd = Math.abs(x - P.x); to = x; } up = false; } }
  if (Math.abs(to - P.x) >= 7) dir = Math.sign(to - P.x); return { dir, up: up && Math.abs(to - P.x) < 12, jump };
}
// stands at one place of her hall, always turned to her, sparks level, up, to the side or at her; every: s between jumps
function camp(weapon, at, aim, every, flares, pals = 0) {
  enter('mother', weapon, flares ? 2 : pals); let t = 0, j = 0; key('KeyJ');
  while (state === 'play' && t < 150 && !score.deaths && BM.st !== 'die' && BM.st !== 'gone') {
    const d = mix(BM.lo, BM.hi, at) - P.x, high = BM.y < BM.floor - 100, turn = aim !== 'up' && (Math.sign(BM.x - P.x) !== P.face || aim === 'side' || aim === 'her' && high), s = Math.abs(d) > 14 ? Math.sign(d) : turn ? Math.sign(BM.x - P.x) : 0;
    hold('ArrowRight', s > 0); hold('ArrowLeft', s < 0); hold('ArrowUp', Math.abs(d) < 60 && (aim === 'up' || aim === 'side' || aim === 'her' && high)); if (every && (j += 1 / 60) > every) { j = 0; key('Space', false); key('Space'); } if (flares) { key('KeyK'); key('KeyK', false); }
    advance(1 / 60); t += 1 / 60;
  }
  release(); key('KeyJ', false); key('Space', false); return { won: BM.st === 'die' || BM.st === 'gone', left: BM.hp };
}
const before = (s, c) => LEVELS[s].torches.filter(q => q[0] < c).at(-1)[0];
window.AT = { warden: before(1, LEVELS[1].boss.gate), chase: before(1, LEVELS[1].chase.x0), x0: LEVELS[1].chase.x0, gate: LEVELS[1].chase.gate, snuffer: before(0, LEVELS[0].snuffer.x0), lift: before(2, LEVELS[2].lift.x0), blob: before(2, LEVELS[2].great.x0), bridge: before(3, LEVELS[3].bridge.x0), mother: before(3, LEVELS[3].mother.x0) };     // where the great moments are
const BOSS = { warden: { i: 1, from: AT.warden, up: () => W.st !== 'die', left: () => W.hp, enter: () => (L.boss.x - 14) * T, two: () => W.phase === 2 }, snuffer: { i: 0, from: 339, up: () => G.st !== 'die' && G.st !== 'gone', left: () => G.hp, enter: () => (L.snuffer.x0 + 3.7) * T, two: () => G.phase === 2 }, blob: { i: 2, from: AT.blob, up: () => GB.st !== 'die' && GB.st !== 'gone', left: () => GB.hp, enter: () => (L.great.x0 + 3.7) * T, two: () => GB.phase === 2 }, mother: { i: 3, from: AT.mother, up: () => BM.st !== 'die' && BM.st !== 'gone', left: () => BM.hp, enter: () => (L.mother.x0 + 4.2) * T, two: () => BM.phase === 2 } };
const enter = (who, wp, n = 0) => { const B = BOSS[who]; newGame(B.i, null, B.from); show('play'); if (wp) { P.weapon = wp; P.ammo = FEEL[wp]; } P.x = B.enter(); setPals(n); return B; };
window.fight = (who, style, wp, react = 0.2, n = 0) => {     // n: friends beside him
  const B = enter(who, wp, n), o = { hits: [], two: false }; let hp = P.hp, t = 0; seen = '';
  while (state === 'play' && t < 200 && B.up()) {
    t += 1 / 60; steer(who === 'warden' ? wardenMove(style, react) : who === 'blob' ? greatMove(react) : who === 'mother' ? motherMove(react) : snufferMove(react)); advance(1 / 60);
    if (P.hp < hp) o.hits.push(who === 'warden' ? W.phase + W.st : who === 'blob' ? GB.parts.length + (GB.parts.find(greatBusy) || { st: '-' }).st : who === 'mother' ? BM.phase + BM.st + BM.act : G.phase + G.st); hp = P.hp; o.two = o.two || B.two(); if (score.deaths) break;
  }
  release(); o.won = !B.up(); o.sec = +t.toFixed(0); o.deaths = score.deaths; o.left = +B.left().toFixed(0); return o;
};
// Plays blind: always right and fire, a jump every `every` seconds, sometimes aiming up or throwing every flare. Looks at nothing. dir: -1 goes left, 0 turns around every 2 s
window.blind = (who, wp, up, fl, every, way = 1, n = 0) => {
  const B = enter(who, wp, n); let t = 0, j = 0; hold('KeyJ', true); if (up) hold('ArrowUp', true);
  while (state === 'play' && t < 150 && !score.deaths && B.up()) {
    const d = way || (Math.floor(t / 2) % 2 ? -1 : 1); hold('ArrowRight', d > 0); hold('ArrowLeft', d < 0);
    if (every && (j += 1 / 60) > every) { j = 0; key('Space', false); key('Space'); } if (fl) { key('KeyK'); key('KeyK', false); } advance(1 / 60); t += 1 / 60;
  }
  release(); key('Space', false); return { won: !B.up(), left: B.left(), t };
};

// A simple player of whole stages. climbs: where the way up is a zigzag, [from column, to column, points to reach].
// o.stop: [[column, seconds], ...] places where he stands still for a while (mistakes in the chase). o.until: stop when it is true
window.playStage = (climbs, o = {}) => {
  let zi = 0, zone = climbs[0], climb = zone[2]; const near = (e, a, b) => (e.x - P.x) > a && (e.x - P.x) < b && Math.abs(e.y - P.y) < 70, climbing = () => P.x / T > zone[0] - 1 && P.x / T < zone[1];
  const falls = [], hits = [], when = {}, stop = (o.stop || []).map(q => [...q]); let ci = 0, hp = P.hp, t = 0; seen = '';
  while (state === 'play' && t < (o.max || 420) && !(o.until && o.until())) {
    t += 1 / 60; const c = P.x / T, run = chasing(); let dir = 1, jump = false, up = false, move = null;
    if (bossUp()) move = W.st === 'die' ? {} : wardenMove('plank', 0.25); else if (snufferUp()) move = G.st === 'die' ? {} : snufferMove(0.25); else if (greatUp()) move = GB.st === 'die' ? {} : greatMove(0.25); else if (motherUp()) move = BM.st === 'die' ? {} : motherMove(0.25); else if (bridging()) move = bridgeMove(0.2);
    if (!move) {
      const z = climbs.findIndex(q => c > q[0] - 3 && c < q[1]); if (z >= 0 && z !== zi) { zi = z; zone = climbs[z]; climb = zone[2]; ci = 0; }
      if (c < zone[0] - 3) ci = 0;
      if (c > zone[0] && c < zone[1] && ci < climb.length) {
        const [gx, gr] = climb[ci]; if (gr !== 'up' && ci && climb[ci - 1][1] === 'up' && P.ground && Math.round(P.y / T) > gr) ci--; else if (gr === 'up') { if (P.vy < -SHROOM.up * 0.8) ci++; } else if (P.ground && Math.round(P.y / T) === gr && Math.abs(c - gx) < 1.6) ci++;
        const [tx] = climb[Math.min(ci, climb.length - 1)]; dir = Math.abs(tx - c) < 0.15 ? 0 : Math.sign(tx - c); jump = Math.abs(tx - c) < 2.3;
      } else {
        const r = Math.round(P.y / T), wall = L.at(Math.floor(c + 0.75), r - 1) === 1, a = Math.floor((P.x + 22) / T);
        let pit = P.raft ? P.x + 22 > P.raft.x + RAFT.half : true; if (!P.raft) for (let y = r; y < L.h; y++) if (L.at(a, y)) pit = false; jump = (wall && !L.solid.has((r - 1) * L.w + Math.floor(c + 0.75))) || pit;
      }
      // like a careful beginner: stop and shoot what is ahead, aim up at what flies, jump over a running beetle
      const ahead = foes.filter(e => near(e, 0, 230)), high = foes.some(e => e.y < P.y - 70 && Math.abs(Math.abs(e.x - P.x) - (P.y - 20 - e.y)) < 40 && e.x > P.x);
      if (ahead.length && P.ground && !climbing() && !run && !P.raft) { dir = 0; jump = ahead.some(e => e.st === 'charge' && e.x - P.x < 95) || (L.at(Math.floor(c + 0.75), Math.round(P.y / T) - 1) === 1); if (P.face < 0) dir = 1; }
      up = high && !ahead.length && !run; const amb = lifting() ? lift.trap : ambushes.find(a => a.st === 'on');
      if (amb) {                                   // locked in: go for the nearest one, from below if it is high up
        const e = foes.filter(e => e.trap === amb).sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x))[0]; dir = 0; up = false;
        if (e) { const dx = e.x - P.x, dy = P.y - 20 - e.y; if (dy < 42) dir = Math.abs(dx) > 230 || Math.sign(dx) !== P.face ? Math.sign(dx) : 0; else { up = Math.abs(dx) < 26; dir = Math.abs(dx) < 14 ? 0 : Math.sign(dx); } }
        jump = foes.some(e => e.st === 'charge' && Math.abs(e.x - P.x) < 95 && Math.sign(e.x - P.x) !== e.face && Math.abs(e.y - P.y) < 60);
        if (e && e.y > P.y + 20 && P.ground && Math.abs(e.x - P.x) < 60) move = { down: true, jump: true };
      }
      // out from under the cap of a Snuffer, and strike while it is stuck; under a Shade that rushes at him
      const cap = !run && P.ground && !P.raft && foes.find(e => e.k === 'snuffer' && Math.abs(e.x - P.x) < 260 && Math.abs(e.floor - P.y) < 60), ghost = !run && P.ground && foes.find(e => e.k === 'shade' && e.st === 'dash' && (P.x - e.x) * e.dir > -50 && Math.abs(P.x - e.x) < 105);
      if (cap && (cap.st === 'wind' && cap.t > 0.45 || cap.st === 'leap') && Math.abs(cap.tx - P.x) < 62) { dir = P.x < cap.tx ? -1 : 1; if (!onFloor(P.x + dir * 40, P.y) || L.at(Math.floor((P.x + dir * 24) / T), Math.round(P.y / T) - 1) === 1) dir *= -1; jump = false; }
      else if (cap && cap.st === 'stuck') { dir = Math.sign(cap.x - P.x) === P.face ? 0 : Math.sign(cap.x - P.x); jump = false; }
      const lit = !run && P.ground && foes.find(e => e.k === 'shade' && e.lit && Math.abs(e.x - P.x) < 170 && Math.abs(e.y - P.y) < 70);
      const over = !run && P.ground && foes.find(e => (e.k === 'blob' || e.k === 'gloom') && Math.abs(e.x - P.x) < 44 && P.y - e.y < 100 && P.y - e.y > -10);     // too close: step back, then strike
      if (over && !ghost && !climbing()) { dir = P.x < over.x ? -1 : 1; if (!onFloor(P.x + dir * 40, P.y) || L.at(Math.floor((P.x + dir * 24) / T), Math.round(P.y / T) - 1) === 1) dir *= -1; jump = false; up = false; }
      if (ghost) move = { down: true }; else if (lit) { dir = Math.sign(lit.x - P.x) === P.face ? 0 : Math.sign(lit.x - P.x); jump = false; }
      const s = stop.find(q => q[1] > 0 && c > q[0] && P.ground); if (s) { s[1] -= 1 / 60; dir = 0; jump = false; }
      move = move || { dir, up, jump };
    }
    if (o.still) move = {}; if (o.stop && bridging()) { const s = stop.find(q => q[1] > 0 && c > q[0] && P.ground); if (s) { s[1] -= 1 / 60; move = {}; } }
    if (o.run && bridging()) move = { dir: 1, jump: L.at(Math.floor(c + 0.75), Math.round(P.y / T) - 1) === 1 }; steer(move); const st = [cave && cave.st, chase && chase.st, G && G.st, W && W.st].join(); advance(1 / 60);
    if (cave && !when.fall && L.fell) when.fall = t; if (chase && !when.chase && chasing()) when.chase = t; if (chase && !when.gate && chase.st === 'shut') when.gate = t; if (lift && !when.lift && lifting()) when.lift = t; if (lift && !when.down && lift.st === 'done') when.down = t; if (GB && !when.boss && greatUp() || G && !when.boss && snufferUp() || W && !when.boss && bossUp() || BM && !when.boss && motherUp()) when.boss = t; if (bridge && !when.bridge && bridging()) when.bridge = t; if (bridge && when.bridge && !when.over && bridge.st === 'done') when.over = t;
    if (P.hp < hp) (P.y > camBottom() * T ? falls : hits).push(c.toFixed(0) + (lifting() ? 'L' : greatUp() ? 'B' : motherUp() ? 'M' + BM.st : bridging() ? 'R' : G && snufferUp() ? 'S' : W && bossUp() ? 'W' : '')); hp = P.hp;
  }
  release(); for (const k in when) when[k] = +when[k].toFixed(0);
  return { state, t, runT, falls, hits, when, deaths: score.deaths, foes: foes.length, lit: torches.filter(q => q.lit).length, traps: ambushes.filter(a => a.st === 'done').length + '/' + ambushes.length, at: P.x / T, chase: chase && chase.st, back: P.back };
};
window.CLIMBS = [[[127, 137, [[132, 8], [128.6, 6], [132, 4], [136, 4]]]], [[180, 190, [[185, 9], [181.6, 7], [185, 5], [189, 5]]]],
  [[17, 23, [[19.5, 'up'], [23.6, 7]]], [121, 128, [[124.5, 'up'], [128.6, 9]]], [177, 193, [[178.5, 'up'], [181.7, 13], [184.5, 'up'], [187.7, 9], [190.5, 'up'], [193.6, 5]]]],
  [[143, 150, [[146.5, 'up'], [150.6, 6]]], [193, 198, [[195.5, 'up'], [198.6, 8]]]]];      // 'up': jump onto the mushroom there
// Puts Candle on the floor of column c of stage s, as if he had come there from the torch before it
window.put = (s, c) => {
  newGame(s, null, (LEVELS[s].torches.filter(q => q[0] <= c).sort((a, b) => b[0] - a[0])[0] || [0])[0]); show('play'); const top = camTop(); let r = top; const x = Math.floor(c);
  while (r < L.h && L.at(x, r) === 1) r++; while (r < L.h && !L.at(x, r)) r++; if (r >= L.h || r >= camBottom()) return false;
  P.x = P.px = c * T; P.y = P.py = r * T; P.vx = P.vy = 0; P.ground = true; moveCam(1); cam.px = cam.x; cam.py = cam.y; return true;
};
// The chase from its torch, until the gate or the dark
window.runChase = (stop, o = {}) => { newGame(1, null, AT.chase); show('play'); return playStage(CLIMBS[1], { stop, max: 60, until: () => chase.st === 'shut' || chase.st === 'ate', ...o }); };
