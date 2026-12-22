// Runs every test against the game in the repo root:   node tests/run_all.js
// Needs Playwright with Chromium. Time is driven by hand, so results never depend on the machine.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.dirname(__dirname), PORT = 8766, URL_ = `http://localhost:${PORT}/`;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }); r.end(b); });
});
let fails = 0;
const ok = (c, m, x = '') => { console.log((c ? 'ok    ' : 'FAIL  ') + m + (x !== '' ? '   [' + x + ']' : '')); if (!c) fails++; };

(async () => {
  const jobs = [];                                // independent tests, all at once
  await new Promise(r => srv.listen(PORT, r));
  const br = await chromium.launch(); const problems = [];
  async function open(opt = {}) {
    const c = await br.newContext({ viewport: { width: 960, height: 600 }, ...opt }), p = await c.newPage();
    p.on('pageerror', e => problems.push(String(e))); p.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
    p.on('request', q => { if (!q.url().startsWith(URL_) && !q.url().startsWith('data:')) problems.push('external: ' + q.url()); });
    if (!opt.live) await p.addInitScript(() => {
      window.requestAnimationFrame = () => 0;      // the tests call advance() themselves
      window.key = (code, on = true) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
      window.run = (sec, hz = 60) => { for (let i = 0; i < Math.round(sec * hz); i++) advance(1 / hz); };
    });
    await p.goto(URL_); await p.evaluate(paint => { if (!paint) window.draw = () => {}; return document.fonts.ready; }, !!(opt.hasTouch || opt.live)); return p;
  }
  const play = p => p.evaluate(() => { document.querySelector('.main').click(); });

  jobs.push(async () => { // levels: shape of the pits, things stand on something
    const p = await open();
    const r = await p.evaluate(() => LEVELS.map(d => {
      const L = loadLevel(d), bad = [];
      for (const [x, r] of [...d.urns, ...d.torches, ...d.cages, ...d.relics.map(q => q.slice(1)), ...d.foes.filter(f => f[0] === 'skull' || f[0] === 'charger').map(f => f.slice(1)), d.start, [d.exit || 5, d.ground.at(-1)[2]]]) if (!L.at(x, r) || L.at(x, r - 1) === 1) bad.push('floating ' + [x, r]);
      let run = 0, widest = 0; for (let x = 0; x < d.w; x++) { const f = d.ground.some(g => x >= g[0] && x <= g[1]) || d.ledges.some(g => x >= g[0] && x < g[0] + g[2]); run = f ? 0 : run + 1; widest = Math.max(widest, run); }
      return { id: d.id, bad, widest };
    }));
    for (const l of r) { ok(!l.bad.length, l.id + ': everything stands on floor', l.bad.join(' ')); ok(l.widest <= 3, l.id + ': widest pit is at most 3 tiles', l.widest); }
    await p.context().close();
  });
  // a simple bot plays each stage with the real keys. climbs: where the way up is a zigzag, [from column, to column, points to reach]
  for (const [n, name, climbs, most] of [[0, 'stage 1', [[127, 137, [[132, 8], [128.6, 6], [132, 4], [136, 4]]]], 1], [1, 'stage 2', [[155, 165, [[160, 8], [156.6, 6], [160, 4], [164, 4]]]], 2], [2, 'stage 3', [[162, 172, [[167, 9], [163.6, 7], [167, 5], [171, 5]]]], 3]]) jobs.push(async () => {
    const p = await open(); await p.click(`[data-a=stage][data-i="${n}"]:not(.main)`);
    const r = await p.evaluate(climbs => {
      const K = {}; const set = (c, v) => { if (!!K[c] !== v) { K[c] = v; key(c, v); } };
      const near = (e, a, b) => (e.x - P.x) > a && (e.x - P.x) < b && Math.abs(e.y - P.y) < 70; const zone = climbs[0], climb = zone[2]; let ci = 0; const climbing = () => P.x / T > zone[0] - 1 && P.x / T < zone[1]; let hp = P.hp, falls = [], hits = [], t = 0;
      while (state === 'play' && t < 300) {
        t += 1 / 60; const c = P.x / T; let dir = 1, jump = false;
        if (c < zone[0] - 3) ci = 0;
        if (c > zone[0] && c < zone[1] && ci < climb.length) {
          const [gx, gr] = climb[ci]; if (P.ground && Math.round(P.y / T) === gr && Math.abs(c - gx) < 1.6) ci++;
          const [tx] = climb[Math.min(ci, climb.length - 1)]; dir = Math.abs(tx - c) < 0.15 ? 0 : Math.sign(tx - c); jump = Math.abs(tx - c) < 2.3;
        } else {
          const r = Math.round(P.y / T), wall = L.at(Math.floor(c + 0.75), r - 1) === 1, a = Math.floor((P.x + 22) / T);
          let pit = true; for (let y = r; y < L.h; y++) if (L.at(a, y)) pit = false; jump = wall || pit;
        }
        // like a careful beginner: stop and shoot what is ahead, aim up at what flies, jump over a running beetle
        const ahead = foes.filter(e => near(e, 0, 230)), high = foes.some(e => e.y < P.y - 70 && Math.abs(Math.abs(e.x - P.x) - (P.y - 20 - e.y)) < 40 && e.x > P.x);
        if (ahead.length && P.ground && !climbing()) { dir = 0; jump = ahead.some(e => e.st === 'charge' && e.x - P.x < 95); if (P.face < 0) dir = 1; }
        let up = high && !ahead.length; const amb = ambushes.find(a => a.st === 'on');
        if (amb) {                                 // locked in: go for the nearest one, from below if it is high up
          jump = false; const e = foes.filter(e => e.trap === amb).sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x))[0]; dir = 0; up = false;
          if (e) { const dx = e.x - P.x, dy = P.y - 20 - e.y; if (dy < 42) dir = Math.abs(dx) > 230 || Math.sign(dx) !== P.face ? Math.sign(dx) : 0; else { up = Math.abs(dx) < 26; dir = Math.abs(dx) < 14 ? 0 : Math.sign(dx); } }
          jump = foes.some(e => e.st === 'charge' && Math.abs(e.x - P.x) < 95 && Math.sign(e.x - P.x) !== e.face && Math.abs(e.y - P.y) < 60);
        }
        set('ArrowUp', up);
        set('ArrowRight', dir > 0); set('ArrowLeft', dir < 0); set('KeyJ', true);
        if (P.ground) { set('Space', false); if (jump) set('Space', true); } else if (P.vy > 0) set('Space', false);
        advance(1 / 60); if (P.hp < hp) { (P.y > L.h * T ? falls : hits).push(c.toFixed(0)); } hp = P.hp;
      }
      return { state, t, runT, falls, hits, deaths: score.deaths, foes: foes.length, lit: torches.filter(q => q.lit).length, traps: ambushes.filter(a => a.st === 'done').length + '/' + ambushes.length, at: P.x / T, broken };
    }, climbs);
    ok(r.state === 'clear', name + ': a bot reaches the gate', `${r.runT.toFixed(0)} s, column ${r.at.toFixed(0)}`);
    ok(!r.falls.length, name + ': the bot never falls', r.falls.join(' '));
    ok(r.deaths <= most, name + `: fair, a simple bot loses its flame ${most} times at most`, `${r.deaths} times, hit at columns ${r.hits.join(' ')}, foes left ${r.foes}, torches ${r.lit}, ambushes ${r.traps}`);
    await p.context().close();
  });
  // the Warden: whoever heeds the warnings wins in 60 to 95 seconds, whoever plays blind loses, whatever they carry
  for (const style of ['near', 'plank']) jobs.push(async () => {
    const p = await open(); await p.addScriptTag({ path: path.join(__dirname, 'bots.js') });
    const r = await p.evaluate(style => [[null, 0.15], [null, 0.35], ['triple', 0.35], ['pierce', 0.35]].map(([w, react]) => { newGame(3); show('play'); return fight(style, w, react); }), style);
    ok(r.every(q => q.won && q.two && !q.deaths && q.hits.length <= 3), `the Warden falls to one who dodges (${style})`, r.map(q => `${q.sec} s, hit ${q.hits.length}`).join(' | ')); ok(r.every(q => q.sec >= 60 && q.sec <= 95), `the fight lasts 60 to 95 s (${style})`);
    await p.context().close();
  });
  for (const w of [null, 'triple', 'pierce']) jobs.push(async () => {
    const p = await open(); await p.addScriptTag({ path: path.join(__dirname, 'bots.js') });
    const r = await p.evaluate(w => { const o = []; for (const up of [0, 1]) for (const fl of [0, 1]) for (const e of [0, 0.5, 0.7, 0.9, 1.2, 1.6]) { newGame(3); show('play'); o.push({ ...blind(w, up, fl, e), up, fl, e }); } return o; }, w);
    ok(r.every(q => !q.won), `blind play never beats the Warden (${w || 'sparks'})`, `${r.filter(q => q.won).length} of ${r.length} won, he had ${Math.min(...r.map(q => q.left)).toFixed(0)} left at best`); await p.context().close();
  });
  jobs.push(async () => { // his attacks one by one
    const p = await open(); await play(p);
    const r = await p.evaluate(() => {
      const o = { each: {} };
      // standing still: hurt by each attack, but never without a warning. Both phases, and the heat for who stands close
      for (const ph of [1, 2]) for (const a of ['slam', 'quake', 'stones', 'heat']) { newGame(3); show('play'); cages = []; P.x = (a === 'heat' ? 29 : 21.5) * T; L.shut = true; W.phase = ph; W.st = 'rest'; W.t = 0; W.then = []; W.n = a === 'heat' ? 0 : WARDEN[ph].order.findIndex(q => q[0] === a); if (a === 'heat') W.near = 9; let warned = 0, hit = null; for (let i = 0; i < 500 && hit === null; i++) { advance(1 / 60); if (W.st !== 'rest') warned += 1 / 60; if (P.hp < 6) hit = +warned.toFixed(2); } o.each[a + ph] = hit; }
      const x0 = P.x; run(0.5); o.thrown = x0 - P.x; o.ground = P.ground;
      newGame(3); show('play'); P.x = 29 * T; L.shut = true; W.st = 'rest'; W.near = 9; run(0.6); o.heat = W.st; key('ArrowLeft'); run(0.8); key('ArrowLeft', false); o.away = P.hp;
      // the lids: shut while he prepares, open after the blow
      newGame(3); show('play'); P.x = 20 * T; L.shut = true; W.st = 'rest'; W.t = 0; W.lid = 1; run(0.4); const hx = W.x - 14, hy = W.y - 122; o.open = bossPart(hx, hy, 4); W.t = 9; run(0.5); o.shutLid = W.st + bossPart(hx, hy, 4);
      for (const q of [1, 2]) o['s' + q] = WARDEN[q].order.map(x => x.join('+')).join(' ');
      newGame(3); show('play'); P.x = 6.5 * T; run(0.1); P.x = 18 * T; run(0.1); o.shut = L.shut; P.inv = 0; P.hp = 1; hurt(1, P.x + 5); run(2); o.back = P.x / T; o.again = !L.shut && W.hp === WARDEN.hp && W.st === 'sleep';
      return o;
    });
    ok(Object.values(r.each).every(v => v >= 0.9), 'each attack hits who stands still, after 0.9 s of warning or more', JSON.stringify(r.each));
    ok(r.thrown > 120 && r.ground && r.heat === 'heat' && r.away === 6, 'the heat throws back who clings to him, and misses who walks away', JSON.stringify([r.thrown, r.away])); ok(r.open === 'soft' && r.shutLid === 'slamskin', 'the heart is open after a blow and closed before one', JSON.stringify([r.open, r.shutLid]));
    ok(r.shut && Math.abs(r.back - 6.5) < 0.2 && r.again, 'the gate shuts; after a defeat you are at the torch and he sleeps again', JSON.stringify([r.shut, r.back, r.again]));
    await p.context().close();
  });
  jobs.push(async () => { // ambushes
    const p = await open(); await play(p);
    const r = await p.evaluate(() => {
      const o = { bad: [], n: LEVELS.map(l => (l.ambush || []).length) }; newGame(2); show('play');
      for (const a of L.ambush) {
        for (let x = a.x0; x <= a.x1; x++) if (L.at(x, a.y) !== 1 || L.at(x, a.y - 1) === 1) o.bad.push('floor ' + x);
        if (!L.torches.some(q => q[0] < a.x0 && a.x0 - q[0] < 6)) o.bad.push('torch ' + a.x0); for (const [k, x] of a.waves.flat()) if (x <= a.x0 || x >= a.x1) o.bad.push(k + x); for (const [k, x] of a.waves[0]) if (k !== 'bat' && Math.abs(x - a.x0 - 2) < 2.5) o.bad.push('close ' + k + x);
        if (new Set(a.waves.flat().map(f => f[0])).size < 3) o.bad.push('kinds');
      }
      const a = ambushes[0]; foes = []; P.x = (a.x0 - 1.5) * T; P.y = a.y * T; run(0.2); o.lit = torches.some(q => q.lit); P.x = (a.x0 + 2.2) * T; P.inv = 9; run(0.1); o.on = a.st; o.omen = foes.length; run(0.7); o.still = foes.length; run(0.3); o.out = foes.length;
      key('ArrowLeft'); P.inv = 9; run(1); key('ArrowLeft', false); o.held = P.x / T > a.x0 + 1; foes = foes.filter(e => e.k !== 'bat'); P.inv = 0; P.hp = 1; hurt(1, P.x + 5); run(2); o.reset = a.st === 'wait' && !L.bars.length && !foes.some(e => e.trap) && P.x / T < a.x0;
      P.x = (a.x0 + 2.2) * T; run(1.1); for (const e of foes) e.hp = 0; run(0.1); o.done = a.st; o.free = !L.bars.length; o.gift = picks.some(k => k.k === 'wax');
      const over = LEVELS.slice(1).flatMap(d => { const l = loadLevel(d); return d.foes.filter(f => f[0] === 'bat').filter(f => { for (let y = f[2]; y < l.h; y++) if (l.at(f[1], y)) return false; return true; }).map(f => d.id + f[1]); }); o.over = over; return o;
    });
    ok(!r.bad.length && r.n.join() === '0,0,3,0', 'ambushes: stage 3 only, flat floor, a torch before, three kinds of foe', r.bad.join(' ')); ok(r.on === 'on' && r.omen === 0 && r.still === 0 && r.out === 3, 'an ambush shows its foes 0.9 s before they stand there', JSON.stringify([r.omen, r.still, r.out]));
    ok(r.held && r.lit && r.reset && r.done === 'done' && r.free && r.gift, 'the bars hold, open when all are beaten, and start again after a defeat', JSON.stringify(r)); ok(!r.over.length, 'no bats over pits', r.over.join(' '));
    await p.context().close();
  });
  for (const [n, o] of [['desktop', {}], ['phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['iPhone SE', { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true }], ['upright phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) jobs.push(async () => { // advice: whole, never on the title, the hero or under the thumbs
    const p = await open({ ...o, live: true });
    const r = await p.evaluate(() => {
      window.requestAnimationFrame = () => 0; const bad = [], real = Art.hint, step = s => { for (let i = 0; i < s * 60; i++) advance(1 / 60); }; let box = null, shown = 0, narrow = 1;
      Art.hint = (c, t, cx, y, w) => { const a = c.globalAlpha, W1 = real(c, t, cx, y, w); if (a > 0.05) box = [cx - W1 / 2, cx + W1 / 2, y - 20, y + 20]; return W1; };
      document.querySelector('.main').click(); const start = (P.x - 20 - cam.x), pad = freeSpace();
      for (let s = 0; s < LEVELS.length; s++) for (const h of LEVELS[s].hints) for (const at of [h[0] + 0.6, (h[0] + h[1]) / 2]) {
        newGame(s); foes = []; let row = 0; const c = Math.floor(at); while (row < L.h && !L.at(c, row)) row++; if (row >= L.h) continue; if (L.at(c, 0) === 1) { while (L.at(c, row) === 1) row++; while (!L.at(c, row)) row++; }
        P.x = P.px = at * T; P.y = P.py = row * T; moveCam(1); step(0.2); step(0.5); box = null; draw(1); if (!box) { bad.push('not shown ' + h[2]); continue; } shown++;
        const hx = P.x - cam.x, hy = P.y - cam.y; if (box[0] < pad.l || box[1] > pad.r) bad.push('cut ' + h[2]); if (banner && box[2] < 150) bad.push('on title'); if (hx > box[0] - 22 && hx < box[1] + 22 && hy > box[2]) bad.push('on hero ' + h[2]);
      }
      return { bad, shown, start, padR: pad.l, first: LEVELS[0].hints.length };
    });
    ok(!r.bad.length && r.shown > 10 && r.first <= 4, n + ': advice is whole and in nobody\'s way', `${r.shown} shown ${r.bad.join(' | ')}`); ok(r.start > r.padR, n + ': the hero does not start under the direction pad', `${r.start.toFixed(0)} > ${r.padR.toFixed(0)}`);
    await p.context().close();
  });
  jobs.push(async () => { // Candle: larger only as a picture, two eyes that blink, aim and narrow, a flame that answers
    const p = await open({ live: true });
    const r = await p.evaluate(() => {
      window.requestAnimationFrame = () => 0; document.querySelector('.main').click(); const o = { body: [HW, tall()], foe: makeFoe(['bat', 70, 5], 0).r === FOE.bat.r }, q = document.createElement('canvas'); q.width = q.height = 200; const c = q.getContext('2d', { willReadFrequently: true });
      const base = { x: 100, y: 150, face: 1, ax: 1, ay: 0, run: 0, step: 0, air: false, squash: 0, lean: 0, crouch: 0, recoil: 0, low: false, ouch: false, room: 999, now: 1 };
      const see = extra => { c.clearRect(0, 0, 200, 200); Art.candle(c, { ...base, ...extra }); const d = c.getImageData(0, 0, 200, 200).data; let n = 0, ey = 0, ex = 0, fire = 0, wide = 0; for (let y = 0; y < 200; y++) { let row = 0; for (let x = 0; x < 200; x++) { const i = (y * 200 + x) * 4; if (d[i] < 60 && d[i + 3] > 200 && y > 108) { n++; ey += y; ex += x; } if (d[i + 3] > 200 && d[i] > 200 && d[i + 2] < 60) fire++; if (d[i + 3] > 200 && y > 125 && y < 128) row++; } wide = Math.max(wide, row); } return { n, x: ex / n, y: ey / n, fire, wide }; };
      o.eyes = see({}); o.blink = see({ now: 3.4 + 0.075 }); o.ouch = see({ ouch: true }); o.up = see({ ax: 0, ay: -1 }); o.left = see({ face: -1, ax: -1 }); o.shot = see({ recoil: 1 }); o.low = see({ low: true }); o.land = see({ squash: 0.4 });
      foes = []; P.x = 80 * T; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' })); let drops = 0; for (let i = 0; i < 90; i++) { advance(1 / 60); drops = Math.max(drops, parts.filter(q => q.c === '#f3e6cc').length); } o.drops = drops; return o;
    });
    ok(r.body[0] === 10 && r.body[1] === 40 && r.foe, 'larger only as a picture: bodies as before', JSON.stringify(r.body));
    ok(r.blink.n < r.eyes.n * 0.5 && r.ouch.n < r.eyes.n * 0.7 && r.up.y < r.eyes.y - 1.5 && r.left.x < r.eyes.x - 5, 'his eyes blink, narrow when hit, look where he aims', JSON.stringify([r.eyes, r.blink, r.ouch].map(q => q.n)));
    ok(r.shot.fire > r.eyes.fire * 1.2 && r.low.fire < r.eyes.fire * 0.8, 'the flame swells with a spark and is small with little wax', JSON.stringify([r.eyes.fire, r.shot.fire, r.low.fire])); ok(r.drops > 0 && r.land.wide > r.eyes.wide, 'wax drips when he runs, spreads when he lands', JSON.stringify([r.drops, r.eyes.wide, r.land.wide]));
    await p.context().close();
  });
  jobs.push(async () => { // from stage to stage
    const p = await open(); await play(p);
    const r = await p.evaluate(() => { const o = []; take('triple'); P.ammo = 33; P.flares = 14; for (let i = 0; i < 3; i++) { P.x = (L.exit + 1) * T; P.y = L.ground.at(-1)[2] * T; run(0.1); o.push(state); ov.querySelector('.main').click(); key('KeyJ'); key('KeyJ', false); } return { o, stage, boss: !!W, fl: P.flares, w: P.weapon, am: P.ammo, saved: Save.get('stage'), hp: P.hp }; });
    ok(r.o.every(s => s === 'clear') && r.stage === 3 && r.boss && r.fl === 14 && r.w === 'triple' && r.am === 33 && r.saved === 3, 'stage 1, 2, 3, Warden: flares and relic come along, progress is saved', JSON.stringify(r));
    await p.context().close();
  });
  jobs.push(async () => { // same keys, different screens: same place
    const out = [];
    for (const hz of [30, 60, 144, 165, 240]) {
      const p = await open(); await play(p);
      out.push(await p.evaluate(hz => {
        const at = [[0.5, 'ArrowRight', 1], [1.5, 'Space', 1], [1.8, 'Space', 0], [2.5, 'Space', 1], [3, 'Space', 0], [3.5, 'ArrowRight', 0]]; let i = 0;
        for (let n = 0; n < 5 * hz; n++) { while (i < at.length && at[i][0] <= n / hz) { key(at[i][1], !!at[i][2]); i++; } advance(1 / hz); } return P.x;
      }, hz)); await p.context().close();
    }
    const d = Math.max(...out) - Math.min(...out); ok(d < 12, 'same result at 30/60/144/165/240 Hz', out.map(v => v.toFixed(1)).join(' '));
  });
  jobs.push(async () => { // jump, aim, sparks, urns, falling, keys
    const p = await open(); await play(p);
    const r = await p.evaluate(() => {
      foes = []; const o = {}, jump = hold => { const y = P.y; let top = y; key('Space'); for (let i = 0; i < 90; i++) { if (i === hold) key('Space', false); advance(1 / 60); top = Math.min(top, P.y); } key('Space', false); return (y - top) / T; };
      run(0.2); o.high = jump(60); o.low = jump(3);
      const dirs = {}; const aim = (n, ks) => { shots = []; ks.forEach(k => key(k)); key('KeyJ'); run(0.05); key('KeyJ', false); const b = shots.at(-1); dirs[n] = b ? Math.round(Math.atan2(b.vy, b.vx) / (Math.PI / 4)) : null; ks.forEach(k => key(k, false)); run(0.3); };
      aim('r', ['ArrowRight']); aim('ur', ['ArrowRight', 'ArrowUp']); aim('u', ['ArrowUp']); aim('ul', ['KeyA', 'KeyW']); aim('l', ['KeyA']); aim('duck', ['ArrowDown']);
      for (const [n, ks] of [['dl', ['KeyA', 'KeyS']], ['dr', ['KeyD', 'KeyS']], ['airdown', ['ArrowDown']]]) { key('Space'); run(0.2); aim(n, ks); key('Space', false); run(1); } o.dirs = dirs;
      const u = urns[2]; P.x = u.x - 150; P.y = u.y; P.vx = 0; P.face = 1; key('KeyJ'); run(1); key('KeyJ', false); o.urn = u.hp;
      const l0 = lightR(); P.x = 25 * T; P.y = 11 * T; P.ground = false; P.vy = 0; run(1.5); o.hp = P.hp; o.back = P.x / T; o.dim = lightR() < l0;
      key('Escape'); run(0.1); o.esc = state; key('KeyP'); o.p = state; const x = P.x; key('ArrowRight'); run(0.5); key('ArrowRight', false); o.frozen = P.x === x; key('KeyP'); o.p2 = state;
      for (let i = 0; i < 5; i++) { P.x = 25 * T; P.y = 13 * T; P.ground = false; run(2.4); } o.again = P.hp; o.start = P.x / T; o.deaths = score.deaths; return o;
    });
    ok(r.high > 2.4 && r.high < 2.95, 'full jump clears 2 tiles, not 3', r.high.toFixed(2)); ok(r.low < 1.2, 'a short press is a small jump', r.low.toFixed(2));
    for (const k in r.dirs) if (r.dirs[k] === -4) r.dirs[k] = 4;   // -180° and 180° are the same way
    ok(JSON.stringify(r.dirs) === JSON.stringify({ r: 0, ur: -1, u: -2, ul: -3, l: 4, duck: 4, dl: 3, dr: 1, airdown: 2 }), 'eight directions, duck fires level, down in the air', JSON.stringify(r.dirs));
    ok(r.urn <= 0, 'sparks break an urn'); ok(r.hp === 5 && r.back < 24, 'a fall costs one wax and brings you back before the pit', r.back.toFixed(1)); ok(r.dim, 'less wax, less light');
    ok(r.esc === 'play' && r.p === 'pause' && r.frozen && r.p2 === 'play', 'P pauses, Escape does nothing'); ok(r.again === 6 && r.deaths === 1 && Math.abs(r.start - 3.5) < 0.2, 'at zero wax you return to the start, full', JSON.stringify([r.again, r.deaths, r.start]));
    await p.context().close();
  });
  jobs.push(async () => { // a hit: no hop, he blinks from the first moment. And a slow device gets a softer picture
    const p = await open({ live: true });
    const r = await p.evaluate(() => {
      window.requestAnimationFrame = () => 0; const o = {}, step = s => { for (let i = 0; i < s * 60; i++) advance(1 / 60); }; newGame(0); show('play'); foes = []; step(0.2);
      const y = P.y; hurt(1, P.x + 9); let top = y, seen = '', D = Art.candle, drawn = false; Art.candle = () => { drawn = true; }; for (let i = 0; i < 30; i++) { drawn = false; advance(1 / 60); seen += drawn ? 1 : 0; top = Math.min(top, P.y); } Art.candle = D;
      o.hop = y - top; o.seen = seen; o.first = seen.indexOf('0');
      state = 'play'; P.vy = -400; P.ground = false; P.inv = 0; hurt(1, P.x + 9); o.air = P.vy;
      sharp = 0; for (let i = 0; i < 90; i++) pace(0.03); o.softer = sharp; for (let i = 0; i < 90; i++) pace(0.016); o.kept = sharp; for (let i = 0; i < 180; i++) pace(1 / 30); o.back = sharp; o.done = pacer.done;
      return o;
    });
    ok(r.hop === 0 && r.air === -400, 'a hit never makes him hop', JSON.stringify([r.hop, r.air])); ok(r.first >= 0 && r.first < 10 && (r.seen.match(/01/g) || []).length >= 2, 'he blinks at once when hit', r.seen);
    ok(r.softer === 1 && r.kept === 1 && r.back === 1 && r.done, 'the picture gets softer only where that helps', JSON.stringify(r)); await p.context().close();
  });
  jobs.push(async () => { // the way down: the scene between stages, the places, the candles that wake, the gate of the Warden
    const p = await open(); await play(p);
    const r = await p.evaluate(() => {
      const o = {}, L0 = LEVELS.map(l => l.place); o.places = new Set(L0).size === 4 && L0.every(q => Places[q]);
      const end = () => { P.x = (L.exit + 1) * T; P.y = L.ground.at(-1)[2] * T; run(0.1); ov.querySelector('.main').click(); };
      end(); o.scene = state; o.hidden = ov.hidden; let t = 0; while (state === 'descend' && t < 9) { run(0.05); t += 0.05; } o.sec = t; o.at = stage; o.st = state; o.same = Art.pal.bg === Places.galleries.pal.bg;
      end(); run(0.2); dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); o.tap = state === 'play' && stage === 2;
      o.stand = L.vigils.every(([x, y]) => L.at(x, y) === 1 && L.at(x, y - 1) === 0); o.near = [...L.torches, ...L.cages].every(q => L.vigils.every(v => v[0] !== q[0] || v[1] !== q[1])); o.dark = vigils.every(v => v.k === 0);
      foes = []; const v = vigils[2]; P.x = P.px = v.x - 60; P.y = v.y; P.inv = 9; run(1.2); o.woke = v.k === 1 && vigils.filter(q => q.k).length === 1;
      newGame(3); o.shut = opened() === 0; L.shut = true; bossGo('gone'); W.end = 2.4; run(2); o.open = opened(); o.play = state; run(1); o.done = state; return o;
    });
    ok(r.places, 'every stage has a place of its own'); ok(r.scene === 'descend' && r.hidden && r.sec > 1 && r.sec <= 3 && r.at === 1 && r.st === 'play' && r.same, 'Candle goes down between stages, 3 seconds at most', r.sec.toFixed(2)); ok(r.tap, 'one touch skips the way down');
    ok(r.stand && r.near && r.dark && r.woke, 'old candles stand on the floor and wake as he passes', JSON.stringify([r.stand, r.near, r.dark, r.woke])); ok(r.shut && r.open === 1 && r.play === 'play' && r.done === 'clear', 'the gate behind the Warden opens when he falls', JSON.stringify([r.shut, r.open, r.play, r.done]));
    await p.context().close();
  });
  for (const [n, o] of [['desktop', {}], ['phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }]]) jobs.push(async () => { // the real thing: real clock, real painting
    const p = await open({ ...o, live: true }); await p.waitForTimeout(300);
    const look = () => p.evaluate(() => { const d = ctx.getImageData(0, 0, cv.width, cv.height).data; let lit = 0; for (let i = 0; i < d.length; i += 400) if (d[i] + d[i + 1] + d[i + 2] > 90) lit++; return { lit: lit / (d.length / 400), runT, x: P.x }; });
    const a = await look(); await p.click('.main'); await p.keyboard.down('KeyD'); await p.waitForTimeout(1500); const b = await look();
    ok(a.lit > 0.02 && b.lit > 0.05 && b.runT > 0.2 && b.x > a.x + 20, n + ': live game paints and runs', JSON.stringify([a.lit, b.lit, b.runT, b.x]));
    await p.context().close();
  });
  jobs.push(async () => { // paint every part of the stage once
    const p = await open({ live: true });
    const bad = await p.evaluate(() => { window.requestAnimationFrame = () => 0; document.querySelector('.main').click(); const bad = [];
      for (let s = 0; s < LEVELS.length; s++) { newGame(s); for (let c = 3; c < L.w; c += 9) { P.x = P.px = c * T; moveCam(1); try { draw(0); draw(1); } catch (e) { bad.push(s + ':' + c + ' ' + e.message); } } }
      for (let s = 0; s < 3; s++) { newGame(s); descend(); for (let u = 0; u < 1; u += 0.09) { sceneT = u * DESCENT; try { drawDescent(); } catch (e) { bad.push('descent ' + e.message); } } } newGame(3); W.end = 1;
      L.shut = true; for (const phase of [1, 2]) for (const st of ['wake', 'rest', 'slam', 'fall', 'stuck', 'quake', 'pound', 'stones', 'die', 'gone']) { W.phase = phase; W.st = st; W.t = 0.3; W.tx = 900; W.waves = []; wave(900, -1, 200); W.stones = [{ x: 950, y: 200, px: 950, py: 200, t: phase, hp: 3, i: 0 }]; try { draw(1); } catch (e) { bad.push(st + ' ' + e.message); } }
      return bad; });
    ok(!bad.length, 'every part of the stage can be painted', bad.join(' | ')); await p.context().close();
  });
  jobs.push(async () => { // foes: warn, strike, can be avoided and killed
    const p = await open(); await play(p);
    const r = await p.evaluate(() => {
      const o = {}, arena = (k, x, row, px) => { newGame(0); urns = []; cages = []; picks = []; torches = []; P.x = px * T; P.y = 10 * T; P.safe = { x: P.x, y: P.y }; moveCam(1); foes = [makeFoe([k, x, row], 0)]; return foes[0]; };
      const watch = (e, sec, each) => { const seen = {}; let hit = null; for (let i = 0; i < sec * 60; i++) { advance(1 / 60); seen[e.st] = (seen[e.st] || 0) + 1 / 60; if (each) each(e); if (P.hp < 6 && hit === null) hit = { ...seen }; } return { seen, hit }; };
      let e = arena('bat', 74, 6, 71); o.bat = watch(e, 4);
      e = arena('bat', 74, 6, 71); key('ArrowLeft'); o.batRun = watch(e, 2.6).hit; key('ArrowLeft', false);
      e = arena('skull', 76, 10, 71); let ball = 0; o.skull = watch(e, 5, () => ball = Math.max(ball, eb.length)); o.ball = ball;
      e = arena('spider', 77, 3, 77.5); o.spider = watch(e, 5);
      e = arena('spider', 77, 3, 77.5); key('ArrowDown'); o.under = watch(e, 4).hit; key('ArrowDown', false);
      e = arena('charger', 76, 10, 71); o.charger = watch(e, 4);
      e = arena('charger', 76, 10, 71); o.jumped = watch(e, 3, () => { if (e.st === 'charge' && e.x - P.x < 90 && P.ground) key('Space'); if (P.vy > 0) key('Space', false); }).hit; key('Space', false);
      o.kills = {}; for (const [k, x, row] of [['skull', 75, 10], ['charger', 75, 10]]) { arena(k, x, row, 71); key('KeyJ'); run(1.2); key('KeyJ', false); o.kills[k] = foes.length; }
      e = arena('skull', 76, 10, 71); P.inv = 0; hurt(1, P.x + 10); hurt(1, P.x + 10); o.inv = P.hp; return o;
    });
    const warned = q => q.hit && q.hit.wind >= 0.5;
    ok(warned(r.bat) && !r.batRun, 'bat: warns, hits if you stand still, misses if you walk', JSON.stringify(r.bat.hit));
    ok(warned(r.skull) && r.ball > 0, 'skull: warns, then lobs', JSON.stringify(r.skull.hit)); ok(warned(r.spider) && r.spider.seen.climb > 0, 'spider: thread shakes, drops, climbs back', JSON.stringify(r.spider.seen)); ok(!r.under, 'spider: ducking is safe', JSON.stringify(r.under));
    ok(warned(r.charger) && !r.jumped, 'charger: digs in, runs, can be jumped', JSON.stringify(r.jumped)); ok(!r.kills.skull && !r.kills.charger, 'sparks kill them', JSON.stringify(r.kills)); ok(r.inv === 5, 'a moment of safety after a hit');
    await p.context().close();
  });
  jobs.push(async () => { // flares, relics, cages, torches, coming back
    const p = await open(); await play(p);
    const r = await p.evaluate(() => {
      const o = {}; cages = []; foes = [makeFoe(['charger', 32, 10], 0)]; urns = []; P.x = 28 * T; P.y = 10 * T; moveCam(1); foes[0].cool = 99;
      key('KeyK'); key('KeyK', false); o.left = P.flares; run(1.4); o.flare = foes.length; o.light = glows.length;
      cages = [{ x: 32 * T, y: 10 * T, hp: 3, hot: 0, gift: 'triple' }]; key('KeyJ'); run(1); key('KeyJ', false); o.freed = cages.length; o.friend = friends.length;
      run(1); P.x = 32 * T; run(0.3); o.weapon = P.weapon; o.ammo = P.ammo; shots = []; key('KeyJ'); run(0.05); key('KeyJ', false); o.fan = shots.length; o.used = P.ammo;
      take('pierce'); const row = [30, 31, 32].map(c => { const e = makeFoe(['skull', c, 10], 0); e.cool = 99; return e; }); foes = row; P.x = 27.5 * T; P.vx = 0; P.face = 1; run(0.3); shots = []; key('KeyJ'); run(0.03); key('KeyJ', false); run(0.6); o.pierced = row.map(e => e.hp);
      P.ammo = 1; key('KeyJ'); run(0.05); key('KeyJ', false); o.spent = P.weapon;
      newGame(0); foes = foes.filter(e => e.x < 0); P.hp = 3; P.x = 60.5 * T; P.y = 9 * T; moveCam(1); run(0.1); o.torch = torches[0].lit; o.wax = P.hp;
      P.x = 70 * T; P.y = 10 * T; const n = L.foes.filter(f => f[1] > 61).length; P.flares = 0; P.inv = 0; P.hp = 1; hurt(1, P.x + 5); run(0.5); o.out = P.warp > 0; run(1.6); o.back = P.x / T; o.full = P.hp; o.foes = foes.length === n; o.fl = P.flares; return o;
    });
    ok(r.left === 9 && r.flare === 0 && r.light === 1, 'a flare flies in an arc, kills, and leaves light', JSON.stringify([r.left, r.flare, r.light]));
    ok(!r.freed && r.friend === 1 && r.weapon === 'triple' && r.ammo === 60, 'a freed candle gives its relic', JSON.stringify([r.freed, r.friend, r.weapon, r.ammo]));
    ok(r.fan === 3 && r.used === 59, 'Triple Spark throws three for one', JSON.stringify([r.fan, r.used])); ok(r.pierced.every(h => h === 2), 'Piercing Flame goes through all of them', r.pierced.join(' ')); ok(r.spent === null, 'a spent relic returns you to sparks');
    ok(r.torch && r.wax === 5, 'a torch lights up and gives 2 wax', r.wax); ok(r.out && Math.abs(r.back - 60.5) < 0.2 && r.full === 6 && r.foes && r.fl === 5, 'at zero wax you return to the torch, foes ahead return too', JSON.stringify([r.out, r.back, r.full, r.foes, r.fl]));
    await p.context().close();
  });
  for (const [n, o] of [['iPhone SE sideways', { width: 667, height: 375 }], ['phone sideways', { width: 844, height: 390 }], ['phone upright', { width: 390, height: 844 }]]) jobs.push(async () => { // touch
    const p = await open({ viewport: o, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await play(p);
    const r = await p.evaluate(() => {
      const box = i => { const b = document.getElementById(i).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2, in: b.x >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }; };
      const F = box('bFire'), J = box('bJump'), D = box('dpad'), K = box('bFlare'), pz = box('pz'), apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r, o = { size: 2 * F.r, flare: 2 * K.r, gap: Math.min(apart(F, J), apart(F, K), apart(J, K), apart(K, pz)), in: F.in && J.in && D.in && K.in, mid: Math.hypot(D.x - J.x, D.y - J.y) - D.r - J.r };
      const L_ = document.getElementById('touch'), ev = (t, id, x, y) => L_.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
      const x0 = P.x; ev('pointerdown', 1, D.x + D.r * 0.7, D.y); run(0.5); o.moved = P.x - x0;
      ev('pointermove', 1, D.x + D.r * 0.5, D.y - D.r * 0.5); run(0.05); o.diag = P.ay < 0 && P.ax > 0;
      ev('pointerdown', 2, F.x, F.y); run(0.3); o.fired = shots.length; ev('pointermove', 2, J.x, J.y); run(0.1); o.both = P.vy < 0 && Input.fire();
      ev('pointerup', 2, J.x, J.y); ev('pointerdown', 3, K.x, K.y); ev('pointerup', 3, K.x, K.y); o.threw = P.flares === 9; ev('pointerup', 1, D.x, D.y); run(1); o.still = P.vx === 0 && !Input.fire(); return o;
    });
    ok(r.in && r.size >= 64 && r.flare >= 64 && r.gap >= 20 && r.mid >= 20, n + ': buttons are large and apart', `Fire ${r.size.toFixed(0)}px, gap ${r.gap.toFixed(0)}px, pad to Jump ${r.mid.toFixed(0)}px`);
    ok(r.moved > 60 && r.diag && r.fired > 0 && r.both && r.still && r.threw, n + ': pad, fire, slide from Fire to Jump, release', JSON.stringify(r));
    await p.context().close();
  });
  await Promise.all(jobs.map(j => j().catch(e => ok(false, String(e)))));
  ok(!problems.length, 'no errors, no external requests', problems.join(' | '));
  await br.close(); srv.close(); console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})();
