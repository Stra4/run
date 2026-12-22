// Two ways to fight the Warden, for tests/run_all.js. Both use the real keys.
// A careful player who reacts after `react` seconds. style 'near': steps in to strike when the heart opens, steps out again. 'plank': strikes from the planks
window.fight = (style, wp, react = 0.2) => {
  const K = {}, set = (c, v) => { if (!!K[c] !== v) { K[c] = v; key(c, v); } }, o = { hits: [], two: false }; if (wp) { P.weapon = wp; P.ammo = FEEL[wp]; } P.x = 18 * T; let hp = P.hp, t = 0, seen = '', since = 0;
  const front = W.x - WARDEN.half;
  while (state === 'play' && t < 260 && W.st !== 'die') {
    t += 1 / 60; if (W.st !== seen) { seen = W.st; since = 0; } since += 1 / 60;
    let to = style === 'near' ? (heartOpen() && W.near < 0.9 ? front - 14 : front - 200) : 25.2 * T, up = style === 'near' && P.x > front - 60, jump = false, down = false;
    const v = W.waves.find(v => (P.x - v.x) * v.d > 0 && Math.abs(P.x - v.x) < 70);
    if (!L.shut) to = P.x + 50;
    else if (since > react || W.stones.length) {
      if (W.st === 'heat') { if (P.x > front - 150) to = front - 200; up = false; }
      else if (W.st === 'slam' && W.t > 0.4 || W.st === 'fall') { to = W.tx - W.left < 170 ? W.tx + 90 : W.tx - 90; up = false; }
      if (W.stones.length) { let bd = 1e9, best = P.x; for (let x = W.left + 20; x < front - 12; x += 6) if (W.stones.every(s => Math.abs(s.x - x) > 46) && Math.abs(x - P.x) < bd) { bd = Math.abs(x - P.x); best = x; } to = best; up = up && Math.abs(best - P.x) < 9; }
    }
    if (v && P.ground && P.y > 9.5 * T) jump = true;
    if (style === 'plank' && P.ground && P.y > 9.5 * T && Math.abs(to - P.x) < 40 && !W.stones.length && W.st !== 'slam' && W.st !== 'fall') jump = true;
    if (style === 'near' && heartOpen() && P.ground && !up && P.x < front - 60 && P.x > front - 330 && Math.abs(to - P.x) < 12) jump = true;
    let dir = Math.abs(to - P.x) < 9 ? 0 : Math.sign(to - P.x); if (!dir && P.face < 0) dir = 1;
    if (dir < 0) up = false;
    set('ArrowRight', dir > 0 || up); set('ArrowLeft', dir < 0); set('ArrowUp', up); set('KeyJ', true);
    if (P.ground) { set('Space', false); if (jump) set('Space', true); } else if (P.vy > 0) set('Space', false);
    if (L.shut && !o.t0) o.t0 = t; advance(1 / 60); if (P.hp < hp) o.hits.push(W.phase + W.st + (W.waves.length ? '~' : '') + (W.stones.length ? 'o' : '')); hp = P.hp; if (W.phase === 2) o.two = true;
  }
  for (const k in K) set(k, false); o.won = W.st === 'die'; o.sec = +(t - o.t0).toFixed(0); o.deaths = score.deaths; o.left = +W.hp.toFixed(0); return o;
};
// Plays blind: always right and fire, a jump every `every` seconds, sometimes aiming up or throwing every flare. Looks at nothing.
window.blind = (wp, up, fl, every) => {
  if (wp) { P.weapon = wp; P.ammo = FEEL[wp]; } P.x = 16.5 * T; let t = 0, j = 0; key('ArrowRight'); key('KeyJ'); if (up) key('ArrowUp');
  while (state === 'play' && t < 150 && !score.deaths && W.st !== 'die') { if (every && (j += 1 / 60) > every) { j = 0; key('Space', false); key('Space'); } if (fl) { key('KeyK'); key('KeyK', false); } advance(1 / 60); t += 1 / 60; }
  for (const c of ['ArrowRight', 'KeyJ', 'ArrowUp', 'Space']) key(c, false); return { won: W.st === 'die', left: W.hp };
};
