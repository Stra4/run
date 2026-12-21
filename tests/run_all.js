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
    await p.addInitScript(() => {
      window.requestAnimationFrame = () => 0;      // the tests call advance() themselves
      window.key = (code, on = true) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
      window.run = (sec, hz = 60) => { for (let i = 0; i < Math.round(sec * hz); i++) advance(1 / hz); };
    });
    await p.goto(URL_); await p.evaluate(paint => { if (!paint) window.draw = () => {}; return document.fonts.ready; }, !!opt.hasTouch); return p;
  }
  const play = p => p.evaluate(() => { document.querySelector('[data-a=start]').click(); });

  jobs.push(async () => { // levels: shape of the pits, things stand on something
    const p = await open();
    const r = await p.evaluate(() => LEVELS.map(d => {
      const L = loadLevel(d), bad = [];
      for (const [x, r] of [...d.urns, d.start, [d.exit, d.ground.at(-1)[2]]]) if (!L.at(x, r) || L.at(x, r - 1) === 1) bad.push('floating ' + [x, r]);
      let run = 0, widest = 0; for (let x = 0; x < d.w; x++) { let f = false; for (let y = 0; y < d.h; y++) if (L.at(x, y)) { if (y > 7 || L.at(x, y) === 2) f = true; } run = f ? 0 : run + 1; widest = Math.max(widest, run); }
      return { id: d.id, bad, widest };
    }));
    for (const l of r) { ok(!l.bad.length, l.id + ': urns, start and exit stand on floor', l.bad.join(' ')); ok(l.widest <= 3, l.id + ': widest pit is at most 3 tiles', l.widest); }
    await p.context().close();
  });
  jobs.push(async () => { // a simple bot plays the stage with the real keys
    const p = await open(); await play(p);
    const r = await p.evaluate(() => {
      const K = {}; const set = (c, v) => { if (!!K[c] !== v) { K[c] = v; key(c, v); } };
      const climb = [[132, 8], [128.6, 6], [132, 4], [136, 4]]; let ci = 0, lost = 0, hp = P.hp, falls = [], t = 0;
      while (state === 'play' && t < 400) {
        t += 1 / 60; const c = P.x / T; let dir = 1, jump = false;
        if (c > 127 && c < 137 && ci < climb.length) {
          const [gx, gr] = climb[ci]; if (P.ground && Math.round(P.y / T) === gr && Math.abs(c - gx) < 1.6) ci++;
          const [tx] = climb[Math.min(ci, climb.length - 1)]; dir = Math.abs(tx - c) < 0.15 ? 0 : Math.sign(tx - c); jump = Math.abs(tx - c) < 2.3;
        } else {
          const r = Math.round(P.y / T), wall = L.at(Math.floor(c + 0.75), r - 1) === 1, a = Math.floor((P.x + 22) / T);
          let pit = true; for (let y = r; y < L.h; y++) if (L.at(a, y)) pit = false; jump = wall || pit;
        }
        set('ArrowRight', dir > 0); set('ArrowLeft', dir < 0); set('KeyJ', true);
        if (P.ground) { set('Space', false); if (jump) set('Space', true); } else if (P.vy > 0) set('Space', false);
        advance(1 / 60); if (P.hp < hp) { falls.push(c.toFixed(1)); } hp = P.hp;
      }
      return { state, t, runT, falls, at: P.x / T, broken };
    });
    ok(r.state === 'clear', 'a bot reaches the gate', `${r.runT.toFixed(0)} s without stopping, column ${r.at.toFixed(0)}`);
    ok(!r.falls.length, 'the bot never falls', r.falls.join(' '));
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
      const o = {}, jump = hold => { const y = P.y; let top = y; key('Space'); for (let i = 0; i < 90; i++) { if (i === hold) key('Space', false); advance(1 / 60); top = Math.min(top, P.y); } key('Space', false); return (y - top) / T; };
      run(0.2); o.high = jump(60); o.low = jump(3);
      const dirs = {}; const aim = (n, ks) => { shots = []; ks.forEach(k => key(k)); key('KeyJ'); run(0.05); key('KeyJ', false); const b = shots.at(-1); dirs[n] = b ? Math.round(Math.atan2(b.vy, b.vx) / (Math.PI / 4)) : null; ks.forEach(k => key(k, false)); run(0.3); };
      aim('r', ['ArrowRight']); aim('ur', ['ArrowRight', 'ArrowUp']); aim('u', ['ArrowUp']); aim('ul', ['KeyA', 'KeyW']); aim('l', ['KeyA']); aim('duck', ['ArrowDown']);
      for (const [n, ks] of [['dl', ['KeyA', 'KeyS']], ['dr', ['KeyD', 'KeyS']], ['airdown', ['ArrowDown']]]) { key('Space'); run(0.2); aim(n, ks); key('Space', false); run(1); } o.dirs = dirs;
      const u = urns[2]; P.x = u.x - 150; P.y = u.y; P.vx = 0; P.face = 1; key('KeyJ'); run(1); key('KeyJ', false); o.urn = u.hp;
      const l0 = lightR(); P.x = 25 * T; P.y = 11 * T; P.ground = false; P.vy = 0; run(1.5); o.hp = P.hp; o.back = P.x / T; o.dim = lightR() < l0;
      key('Escape'); run(0.1); o.esc = state; key('KeyP'); o.p = state; const x = P.x; key('ArrowRight'); run(0.5); key('ArrowRight', false); o.frozen = P.x === x; key('KeyP'); o.p2 = state;
      for (let i = 0; i < 6; i++) { P.x = 25 * T; P.y = 13 * T; P.ground = false; run(2); } o.again = P.hp; return o;
    });
    ok(r.high > 2.4 && r.high < 2.95, 'full jump clears 2 tiles, not 3', r.high.toFixed(2)); ok(r.low < 1.2, 'a short press is a small jump', r.low.toFixed(2));
    for (const k in r.dirs) if (r.dirs[k] === -4) r.dirs[k] = 4;   // -180° and 180° are the same way
    ok(JSON.stringify(r.dirs) === JSON.stringify({ r: 0, ur: -1, u: -2, ul: -3, l: 4, duck: 4, dl: 3, dr: 1, airdown: 2 }), 'eight directions, duck fires level, down in the air', JSON.stringify(r.dirs));
    ok(r.urn <= 0, 'sparks break an urn'); ok(r.hp === 5 && r.back < 24, 'a fall costs one wax and brings you back before the pit', r.back.toFixed(1)); ok(r.dim, 'less wax, less light');
    ok(r.esc === 'play' && r.p === 'pause' && r.frozen && r.p2 === 'play', 'P pauses, Escape does nothing'); ok(r.again > 0, 'the flame is rekindled at zero wax', r.again);
    await p.context().close();
  });
  for (const [n, o] of [['iPhone SE sideways', { width: 667, height: 375 }], ['phone sideways', { width: 844, height: 390 }], ['phone upright', { width: 390, height: 844 }]]) jobs.push(async () => { // touch
    const p = await open({ viewport: o, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await play(p);
    const r = await p.evaluate(() => {
      const box = i => { const b = document.getElementById(i).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2, in: b.x >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }; };
      const F = box('bFire'), J = box('bJump'), D = box('dpad'), o = { size: 2 * F.r, gap: Math.hypot(F.x - J.x, F.y - J.y) - F.r - J.r, in: F.in && J.in && D.in, mid: Math.hypot(D.x - J.x, D.y - J.y) - D.r - J.r };
      const L_ = document.getElementById('touch'), ev = (t, id, x, y) => L_.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
      const x0 = P.x; ev('pointerdown', 1, D.x + D.r * 0.7, D.y); run(0.5); o.moved = P.x - x0;
      ev('pointermove', 1, D.x + D.r * 0.5, D.y - D.r * 0.5); run(0.05); o.diag = P.ay < 0 && P.ax > 0;
      ev('pointerdown', 2, F.x, F.y); run(0.3); o.fired = shots.length; ev('pointermove', 2, J.x, J.y); run(0.1); o.both = P.vy < 0 && Input.fire();
      ev('pointerup', 2, J.x, J.y); ev('pointerup', 1, D.x, D.y); run(1); o.still = P.vx === 0 && !Input.fire(); return o;
    });
    ok(r.in && r.size >= 64 && r.gap >= 20 && r.mid >= 20, n + ': buttons are large and apart', `Fire ${r.size.toFixed(0)}px, gap ${r.gap.toFixed(0)}px, pad to Jump ${r.mid.toFixed(0)}px`);
    ok(r.moved > 60 && r.diag && r.fired > 0 && r.both && r.still, n + ': pad, fire, slide from Fire to Jump, release', JSON.stringify(r));
    await p.context().close();
  });
  await Promise.all(jobs.map(j => j().catch(e => ok(false, String(e)))));
  ok(!problems.length, 'no errors, no external requests', problems.join(' | '));
  await br.close(); srv.close(); console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})();
