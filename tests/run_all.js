// Runs every test against the game in the repo root:   node tests/run_all.js
// Needs Playwright with Chromium. Time is driven by hand, so results never depend on the machine.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.dirname(__dirname), BOTS = path.join(__dirname, 'bots.js'); let URL_;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }); r.end(b); });
});
let fails = 0;
const ok = (c, m, x = '') => { console.log((c ? 'ok    ' : 'FAIL  ') + m + (x !== '' ? '   [' + x + ']' : '')); if (!c) fails++; };

(async () => {
  const jobs = [];                                // independent tests: push, or unshift for the slow ones
  await new Promise(r => srv.listen(0, r)); URL_ = `http://localhost:${srv.address().port}/`;
  const br = await chromium.launch(); const problems = [];
  async function open(opt = {}) {
    const c = await br.newContext({ viewport: { width: 960, height: 600 }, ...opt }), p = await c.newPage();
    p.on('pageerror', e => problems.push(String(e))); p.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
    p.on('request', q => { if (!q.url().startsWith(URL_) && !q.url().startsWith('data:')) problems.push('external: ' + q.url()); });
    if (opt.stopped) await p.addInitScript(() => { window.requestAnimationFrame = () => 0; window.key = (code, on = true) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); });
    if (!opt.live) await p.addInitScript(() => {
      window.requestAnimationFrame = () => 0;      // the tests call advance() themselves
      window.key = (code, on = true) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
      window.run = (sec, hz = 60) => { for (let i = 0; i < Math.round(sec * hz); i++) advance(1 / hz); };
    });
    await p.goto(URL_); await p.addScriptTag({ path: BOTS }); await p.evaluate(paint => { if (!paint) { window.draw = () => {}; Sound.init = Sound.play = Sound.hiss = () => {}; } return document.fonts.ready; }, !!(opt.hasTouch || opt.live)); return p;     // nobody hears a thousand fights at once
  }
  const play = p => p.evaluate(() => { document.querySelector('.main').click(); });

  jobs.push(async () => { // levels: shape of the pits, things stand on something
    const p = await open();
    const r = await p.evaluate(() => LEVELS.map(d => {
      const L = loadLevel(d), bad = [];
      for (const [x, r] of [...d.urns, ...d.torches, ...d.cages, ...d.relics.map(q => q.slice(1)), ...d.foes.filter(f => f[0] !== 'bat' && f[0] !== 'spider').map(f => f.slice(1)), d.start, [d.exit || 5, d.exit ? d.ground.at(-1)[2] : d.start[1]]]) if (!L.at(x, r) || L.at(x, r - 1) === 1) bad.push('floating ' + [x, r]);
      const hold = [...d.ground.map(g => [g[0], g[1] + 1]), ...d.ledges.map(g => [g[0], g[0] + g[2]]), ...(d.bridge ? [...d.bridge.ropes, ...d.bridge.over].map(g => [g[0], g[1] + 1]) : []), ...(d.water || []).flatMap(w => w.rafts.map(c => [c - RAFT.half / T, c + RAFT.half / T]))].sort((a, b) => a[0] - b[0]); let widest = 0, end = hold[0][1]; for (const [a, b] of hold) { widest = Math.max(widest, a - end); end = Math.max(end, b); }
      const kinds = [...d.foes.map(f => f[0]), ...(d.ambush || []).flatMap(a => a.waves.flat().map(f => f[0]))]; return { id: d.id, bad, widest: +widest.toFixed(2), bats: kinds.filter(k => k === 'bat').length, all: kinds.length, kinds: new Set(kinds).size };
    }));
    for (const l of r) { ok(!l.bad.length, l.id + ': everything stands on floor', l.bad.join(' ')); ok(l.widest <= 3, l.id + ': widest gap is at most 3 tiles, coffins on the water included', l.widest); }
    const bats = r.reduce((a, l) => a + l.bats, 0), all = r.reduce((a, l) => a + l.all, 0); ok(bats < all * 0.3 && r[0].kinds === 5 && r[1].kinds === 6 && r[2].kinds === 8 && r[3].kinds === 8, 'five kinds of foe in stage 1, six in stage 2, eight in stages 3 and 4, and not bats all the time', `${bats} bats of ${all}`);
    await p.context().close();
  });
  // a simple bot (tests/bots.js) plays each stage with the real keys, its great moments and its boss
  for (const [n, name] of [[0, 'stage 1'], [1, 'stage 2'], [2, 'stage 3'], [3, 'stage 4']]) jobs.push(async () => {
    const p = await open(); await p.click(`[data-a=stage][data-i="${n}"]:not(.main):not([data-x])`); const r = await p.evaluate(n => playStage(CLIMBS[n]), n);
    ok(r.state === 'clear', name + ': a bot reaches the end', `${r.runT.toFixed(0)} s, column ${r.at.toFixed(0)}, ${JSON.stringify(r.when)}`); ok(!r.falls.length, name + ': the bot never falls', r.falls.join(' '));
    ok(r.deaths <= n + 1, name + `: fair, a simple bot loses its flame ${n + 1} times at most`, `${r.deaths} times, hit at columns ${r.hits.join(' ')}, foes left ${r.foes}, torches ${r.lit}, ambushes ${r.traps}`); await p.context().close();
  });
  // The Great Snuffer can only fall while he glows, so fights end at about 32, 45 or 50 s: 32 is a very good one with a relic, hence 30 as the least.
  // the two bosses: whoever heeds the warnings wins, whoever plays blind loses, whatever they carry
  for (const [who, name, style, lo, hi] of [['warden', 'the Warden', 'near', 60, 95], ['warden', 'the Warden', 'plank', 60, 95], ['snuffer', 'the Great Snuffer', '', 30, 62], ['blob', 'the Great Blob', '', 48, 72], ['mother', 'the Brood Mother', '', 66, 100]]) for (const half of [[[null, 0.15], [null, 0.35]], [['triple', 0.35], ['pierce', 0.35]]]) jobs.push(async () => {
    const p = await open(), r = await p.evaluate(([who, style, half]) => half.map(([w, react]) => fight(who, style, w, react)), [who, style, half]), n = `${name} (${style || 'all'}, ${half[0][0] || 'sparks'})`;
    ok(r.every(q => q.won && q.two && !q.deaths && q.hits.length <= 3), n + ' falls to one who dodges', r.map(q => `${q.sec} s, hit ${q.hits.length}`).join(' | ')); ok(r.every(q => q.sec >= lo && q.sec <= hi), `${n}: the fight lasts ${lo} to ${hi} s`); await p.context().close();
  });
  // the new relics and two friends beside him: the same rules hold
  for (const w of [null, 'bounce', 'blaze']) for (const [who, style, lo, hi] of [['snuffer', '', 30, 62], ['blob', '', 46, 72], ['mother', '', 62, 102], ['warden', 'near', 60, 98], ['warden', 'plank', 50, 95]]) jobs.push(async () => {
    const p = await open(), r = await p.evaluate(([who, style, w]) => [0, 2].map(n => fight(who, style, w, 0.25, n)), [who, style, w]);
    ok(r.every(q => q.won && !q.deaths && q.hits.length <= 3 && q.sec >= lo && q.sec <= hi), `${who} ${style}: a fair fight with ${w || 'sparks'}, alone and with two friends`, r.map(q => `${q.won} ${q.sec} s, hit ${q.hits.length}`).join(' | ')); await p.context().close();
  });
  for (const [who, w, n] of [['warden', 'bounce', 0], ['warden', 'blaze', 0], ['snuffer', 'bounce', 0], ['snuffer', 'blaze', 0], ['blob', 'bounce', 0], ['blob', 'blaze', 0], ['mother', 'bounce', 0], ['mother', 'blaze', 0], ...[null, 'triple', 'pierce', 'bounce', 'blaze'].flatMap(w => [['warden', w, 2], ['snuffer', w, 2], ['blob', w, 2], ['mother', w, 2]])]) jobs.push(async () => {
    const p = await open(), r = await p.evaluate(([who, w, n]) => { const o = []; for (const f of [0, 1]) for (const e of [0, 0.5, 0.9, 1.6]) o.push(blind(who, w, 0, f, e, 1, n)); return o; }, [who, w, n]);
    ok(r.every(q => !q.won), `blind play never beats the ${who} (${w || 'sparks'}, ${n} friends)`, `${Math.min(...r.map(q => q.left)).toFixed(0)} left at best`); await p.context().close();
  });
  jobs.push(async () => { // friends: they follow, fight, take a blow, come along, and are back after a defeat
    const p = await open(), r = await p.evaluate(() => {
      const o = {}, start = (c = 71, row = 10) => { newGame(0); show('play'); foes = []; urns = []; P.x = c * T; P.y = row * T; P.safe = { x: P.x, y: P.y }; moveCam(1); run(0.1); }, cage = () => { cages = [{ x: P.x + 90, y: P.y, hp: 1, hot: 0, gift: 'friend' }]; key('KeyJ'); run(0.4); key('KeyJ', false); run(1); };
      start(); cages = []; picks = []; cage(); o.one = pals.length; cage(); o.two = pals.length; cage(); o.three = [pals.length, picks.filter(k => k.k === 'wax').length]; o.stand = pals.map(f => Math.round(P.x - f.x)).join() + (pals.every(f => f.y === P.y));
      const l = lightR(); shots = []; key('KeyJ'); run(0.05); key('KeyJ', false); o.fire = shots.filter(b => b.k === 'pal').length; run(1);
      hurt(1, P.x + 9); o.blow = [P.hp, pals.length, P.inv > 1]; o.hop = P.vy; hurt(1, P.x + 9); o.safe = pals.length; P.inv = 0; hurt(1, P.x + 9); P.inv = 0; hurt(1, P.x + 9); o.then = [P.hp, pals.length];
      start(); setPals(2); hurt(1); o.pit = [P.hp, pals.length];
      // all the way: never inside a wall, never far
      o.bad = []; for (const s of [0, 1, 2]) { newGame(s); show('play'); setPals(2); let far = 0; const q = playStage(CLIMBS[s], { max: 200, until: () => { if (P.warp <= 0) { if (pals.length < 2) setPals(2); for (const f of pals) { if (L.tile(Math.floor(f.x / T), Math.floor((f.y - 8) / T)) === 1) o.bad.push(s + ':' + (f.x / T).toFixed(1)); far = Math.max(far, Math.hypot(f.x - P.x, f.y - P.y)); } } return bossUp() || snufferUp(); } }); o['far' + s] = Math.round(far); o['at' + s] = Math.round(q.at); }
      newGame(0, null, AT.snuffer); show('play'); setPals(2); G.st = 'gone'; P.x = (L.exit + 1) * T; run(0.1); ov.querySelector('.main').click(); key('KeyU'); o.along = [stage, pals.length];
      newGame(0); show('play'); foes = []; setPals(1); P.x = 60.5 * T; P.y = 9 * T; moveCam(1); run(0.1); setPals(0); P.hp = 1; P.inv = 0; hurt(1, P.x + 5); run(2.2); o.again = [pals.length, P.hp]; return o;
    });
    ok(r.one === 1 && r.two === 2 && r.three.join() === '2,1' && r.stand === '30,54true', 'friends: a freed candle stays, two at most, a third gives wax', JSON.stringify([r.one, r.two, r.three, r.stand])); ok(r.fire === 2, 'friends: they throw sparks when he does', r.fire);
    ok(r.blow.join() === '6,1,true' && r.hop === 0 && r.safe === 1 && r.then.join() === '5,0' && r.pit.join() === '5,2', 'friends: each takes one blow for him, never a fall', JSON.stringify([r.blow, r.then, r.pit])); ok(!r.bad.length && r.far0 < 300 && r.far1 < 300 && r.at0 > 340 && r.at1 > 420, 'friends: through both stages, never in a wall or left behind', JSON.stringify([r.bad.slice(0, 5), r.far0, r.far1, r.at0, r.at1]));
    ok(r.along.join() === '1,2' && r.again.join() === '1,6', 'friends: they come to the next stage, and are back at the torch after a defeat', JSON.stringify([r.along, r.again])); await p.context().close();
  });
  jobs.push(async () => { // the two new relics and the chandeliers
    const p = await open(), r = await p.evaluate(() => {
      const o = {}, start = (s, c, row) => { newGame(s); show('play'); foes = []; urns = []; cages = []; picks = []; chands = []; P.x = c * T; P.y = row * T; P.vx = 0; moveCam(1); run(0.1); }, foe = (k, c, row) => { const e = makeFoe([k, c, row], 0); e.cool = 99; foes.push(e); return e; };
      start(0, 71, 10); take('blaze'); const near = [foe('skull', 72.2, 10), foe('skull', 73, 10)], off = foe('skull', 76, 10); key('KeyJ'); run(0.35); key('KeyJ', false); run(0.4); o.blaze = near.map(e => e.hp <= 0).join() + off.hp; o.left = P.ammo; P.ammo = 1; key('KeyJ'); run(0.1); key('KeyJ', false); o.spent = P.weapon;
      start(1, 221, 15); take('bounce'); key('ArrowRight'); key('ArrowUp'); key('KeyJ'); run(0.04); key('KeyJ', false); key('ArrowUp', false); key('ArrowRight', false); const b = shots[0]; let turns = 0, vy = b.vy, inside = 0; for (let i = 0; i < 120 && b.l > 0; i++) { advance(1 / 60); if (b.vy !== vy) { turns++; vy = b.vy; } if (b.l > 0 && L.at(Math.floor(b.x / T), Math.floor(b.y / T)) === 1) inside++; } o.bounce = [turns, inside, b.l <= 0];
      start(1, 221, 15); take('bounce'); const high = foe('charger', 226, 15); high.y -= 0; shots = []; key('KeyJ'); run(0.5); key('KeyJ', false); o.hurts = high.hp < 5;
      o.chand = LEVELS.map(d => { const l = loadLevel(d); return (d.chandeliers || []).map(([c, r]) => { let y = r; while (y < l.h && !l.at(c, y)) y++; return y - r >= 3 && y < l.h && d.foes.some(f => (f[0] === 'skull' || f[0] === 'charger') && f[2] === y && Math.abs(f[1] - c) <= 1.5); }); }).flat();
      newGame(0); show('play'); P.x = 53.4 * T; P.y = 7 * T; moveCam(1); run(0.1); const q = chands[0], e = foes.find(e => e.k === 'skull' && Math.abs(e.x / T - 56.5) < 1); o.hang = q.st; shots = [{ x: q.x, y: q.y + 60, px: 0, py: 0, vx: 0, vy: -640, l: 0.5, k: null, dmg: 1, r: 4.6, hit: new Set() }]; P.inv = 9; run(1.2); o.fell = [e.hp <= 0, chands.length, glows.length, P.hp];
      cutChand(chands[0]); P.hp = 1; P.inv = 0; hurt(1, P.x + 5); run(2.2); o.back = chands.length === L.chandeliers.length && chands.every(q => q.st === 'hang');
      start(0, 56.5, 7); chands = makeChands(); cutChand(chands[0]); run(1); o.kind = P.hp; return o;
    });
    ok(r.blaze === 'true,true4' && r.left < 158 && r.spent === null, 'Ember Breath: burns everybody close by, reaches no further', JSON.stringify([r.blaze, r.left])); ok(r.bounce[0] >= 2 && !r.bounce[1] && r.bounce[2] && r.hurts, 'Crystal Prism: off floor and ceiling, never into the stone, and it ends', JSON.stringify(r.bounce));
    ok(r.chand.length === 5 && r.chand.every(q => q), 'chandeliers: five, each above a foe that stands on the floor', r.chand.join()); ok(r.hang === 'hang' && r.fell.join() === 'true,2,1,6' && r.back && r.kind === 6, 'chandeliers: a spark brings one down on the foe, leaves light, never hurts him, hangs again after a defeat', JSON.stringify([r.fell, r.back, r.kind])); await p.context().close();
  });
  for (const [who, way] of [['warden', 1], ['snuffer', 1], ['snuffer', -1], ['blob', 1], ['blob', -1], ['mother', 1], ['mother', -1]]) for (const w of [null, 'triple', 'pierce']) jobs.push(async () => {
    const p = await open(), r = await p.evaluate(([who, w, way]) => { const o = []; for (const up of [0, 1]) for (const fl of [0, 1]) for (const e of [0, 0.5, 0.7, 0.9, 1.2, 1.6]) o.push(blind(who, w, up, fl, e, way)); return o; }, [who, w, way]);
    ok(r.every(q => !q.won), `blind play never beats the ${who} (${w || 'sparks'}, ${way > 0 ? 'right' : 'left'})`, `${r.filter(q => q.won).length} of ${r.length} won, ${Math.min(...r.map(q => q.left)).toFixed(0)} left at best`); await p.context().close();
  });
  for (const who of ['snuffer', 'blob', 'mother']) for (const w of [null, 'triple', 'pierce']) jobs.push(async () => {   // to and fro across the hall: luck may win once in a while, no more
    const p = await open(), r = await p.evaluate(([who, w]) => { const o = []; for (const f of [0, 1]) for (const e of [0.5, 0.9, 1.6]) o.push(blind(who, w, 0, f, e, 0)); return o.filter(q => q.won).length; }, [who, w]); ok(r <= 1, `running to and fro blindly does not beat the ${who} (${w || 'sparks'})`, `${r} of 6 won`); await p.context().close();
  });
  jobs.push(async () => { // the Great Snuffer step by step
    const p = await open(), r = await p.evaluate(() => {
      const o = { each: {} }, B = SNUFFER, start = () => { newGame(0, null, AT.snuffer); show('play'); P.x = (AT.snuffer + 10) * T; run(0.1); o.up = snufferUp() && L.bars.length === 2; snuffGo('rest'); G.y = G.floor; G.x = 356 * T; };
      const until = (f, s = 12) => { let t = 0; while (!f() && t < s) { advance(1 / 60); t += 1 / 60; } return t; }, spark = (dx, k = 'spark') => ({ x: G.x + dx, y: G.floor - 40, vx: -Math.sign(dx) * 600, vy: 0, r: 5, dmg: 1, k, hit: new Set(), l: 1 });
      for (const ph of [1, 2]) for (const a of ['leap', 'dash']) { start(); G.phase = ph; G.n = B[ph].order.indexOf(a); let warned = 0, hit = null; for (let i = 0; i < 400 && hit === null; i++) { advance(1 / 60); if (G.st !== 'rest') warned += 1 / 60; if (P.hp < 6) hit = +warned.toFixed(2); } o.each[a + ph] = hit; }
      start(); until(() => G.lamps.some(q => !q.lit)); o.stole = [G.glow > 0, P.hp, G.lamps.filter(q => q.lit).length]; let h = G.hp; G.face = -1; shotAtSnuffer(spark(-20)); o.lit = h - G.hp;
      G.glow = 0; h = G.hp; shotAtSnuffer(spark(-20)); o.front = h - G.hp; h = G.hp; shotAtSnuffer(spark(20)); o.behind = h - G.hp;
      const q = G.lamps.find(q => !q.lit); shotAtSnuffer({ x: q.x, y: q.y - 90, vx: 0, vy: -600, r: 5, dmg: 1, hit: new Set() }); o.relit = q.lit;
      start(); P.inv = 0; P.hp = 1; hurt(1, P.x + 5); run(2.2); o.again = G.st === 'sleep' && G.hp === B.hp && G.lamps.every(q => q.lit) && !L.bars.length && Math.abs(P.x / T - 339.5) < 0.2;
      start(); for (const q of G.lamps) q.lit = false; G.glow = 1; G.hp = 0.5; shotAtSnuffer(spark(-20)); o.die = G.st; run(3); o.end = [G.st, G.lamps.every(q => q.lit), L.bars.length, flood()]; return o;
    });
    ok(r.up && Object.values(r.each).every(v => v >= 0.9), 'snuffer: the bars drop; each attack hits who stands still, after 0.9 s of warning or more', JSON.stringify(r.each)); ok(r.stole.join() === 'true,6,3' && r.relit, 'snuffer: he takes the light of a torch and hurts nobody; a spark lights it again', r.stole.join());
    ok(r.lit === 1 && r.front === 0 && r.behind > 0 && r.behind < 0.5, 'snuffer: full damage while he glows, none from the front in the dark, a little from behind', JSON.stringify([r.lit, r.front, r.behind])); ok(r.again, 'snuffer: after a defeat you are at the torch and all begins again'); ok(r.die === 'die' && r.end.join() === 'gone,true,0,1', 'snuffer: at the end all the light is free and the way is open', r.end.join()); await p.context().close();
  });
  for (const part of [0, 1]) jobs.push(async () => { // the floor gives way: from every place on it, whatever he does, he lands below, whole, and can go on
    const p = await open(), r = await p.evaluate(part => {
      const o = { bad: [], n: 0 }, q = LEVELS[0].collapse, keys = [[], ['ArrowLeft'], ['ArrowRight'], ['Space'], ['ArrowLeft', 'Space'], ['ArrowRight', 'KeyJ', 'Space'], ['ArrowDown', 'Space']];
      for (let i = part; i < 15; i += 2) for (const ks of keys) {
        newGame(0, null, 155); show('play'); foes = []; P.x = (q.at + 0.3) * T; P.y = q.y * T; run(0.05); P.x = (q.x0 + 0.1 + i * (q.x1 - q.x0 + 0.5) / 14) * T; o.n++; const hp = P.hp; ks.forEach(k => key(k)); let t = 0;
        while (cave.st !== 'done' && t < 7) { advance(1 / 60); t += 1 / 60; if (ks.includes('Space') && Math.floor(t * 60) % 40 === 0) { key('Space', false); key('Space'); } }
        ks.forEach(k => key(k, false)); if (cave.st !== 'done') { key('ArrowRight'); while (cave.st !== 'done' && t < 20) { if (P.ground) { key('Space', false); if (Math.floor(t * 60) % 20 === 0) key('Space'); } advance(1 / 60); t += 1 / 60; } key('ArrowRight', false); key('Space', false); }     // he ran back, or stood on the edge: he walks on
        const name = i + ks.join('+'); if (cave.st !== 'done' || !P.ground || P.hp !== hp || score.deaths) { o.bad.push(name + ' ' + cave.st + P.hp); continue; }
        run(0.3); if (!torches.find(t => t.x === (q.torch + 0.5) * T).lit) o.bad.push('torch ' + name); let far = 0; key('ArrowRight'); for (let k = 0; k < 900 && P.x < 188 * T; k++) { if (P.ground) { key('Space', false); if (k % 20 === 0) key('Space'); } advance(1 / 60); } key('ArrowRight', false); key('Space', false); if (P.x < 188 * T) o.bad.push('stuck ' + name + ' ' + (P.x / T).toFixed(1));
      }
      newGame(0, null, 155); show('play'); P.x = 164 * T; P.y = q.y * T; let t = 0; while (!falling() && t < 5) { advance(1 / 60); t += 1 / 60; } o.warned = t; run(0.2); const x = P.x; key('ArrowLeft'); key('KeyJ'); run(0.3); key('ArrowLeft', false); key('KeyJ', false); o.moved = x - P.x; o.shots = shots.length; o.air = !P.ground; run(3); o.pal = [cave.st, mixed && mixed.b.place];
      P.hp = 1; P.inv = 0; hurt(1, P.x); run(2.2); o.back = Math.abs(P.x / T - q.torch - 0.5) < 0.2 && P.y === q.land * T && L.fell; return o;
    }, part);
    ok(!r.bad.length, `the fall: never stuck, never a wax lost (${part + 1}/2)`, `${r.n} falls ${r.bad.slice(0, 6).join(' | ')}`); if (!part) { ok(r.warned > 1.2 && r.air && r.moved > 30 && r.shots > 0, 'the fall: a warning first; he can move and fire on the way down', JSON.stringify(r)); ok(r.back, 'the fall: a defeat afterwards brings him back to the torch below'); } await p.context().close();
  });
  for (const part of [0, 1, 2]) jobs.push(async () => { // the chase
    const p = await open(), r = await p.evaluate(part => {
      const o = {}; if (part === 0) { const q = runChase([]); o.clean = [q.chase, +(q.when.gate - q.when.chase).toFixed(0), P.hp]; run(4); o.after = [chase.st, L.bars.join(), foes.filter(e => e.x > AT.x0 * T && e.x < P.x).length, AT.gate]; P.hp = 1; P.inv = 0; P.x = (AT.warden + 1) * T; run(0.2); hurt(1, P.x); run(2.2); o.shut = [L.bars.join() === '' + AT.gate, P.x / T > AT.gate, chase.st];
        newGame(1, null, AT.chase); show('play'); P.x = (AT.x0 + 0.6) * T; const s = playStage(CLIMBS[1], { still: true, max: 60, until: () => chase.st === 'ate' }); o.still = [s.chase, P.hp]; for (const c of coffins) c.hp = 0; run(2); o.back = [P.x / T === AT.chase + 0.5, chase.st, P.hp, coffins.length, score.deaths]; }
      if (part === 1) o.one = [2, 22, 36, 48, 61, 76, 91, 104, 114].map(x => runChase([[AT.x0 + x, 1.5]]).chase + x); if (part === 2) o.two = [2, 22, 48, 76, 96].map(x => runChase([[AT.x0 + x, 1.5], [AT.x0 + x + 10, 1.5]]).chase + x); return o;
    }, part);
    if (part === 0) { ok(r.clean[0] === 'shut' && r.clean[1] >= 25 && r.clean[1] <= 35 && r.clean[2] === 6, 'the chase lasts 25 to 35 s for who keeps running', JSON.stringify(r.clean)); ok(r.after[0] === 'done' && r.after[1] === '' + r.after[3] && r.after[2] === 0 && r.shut.join() === 'true,true,done', 'the gate shuts behind him and stays shut', JSON.stringify([r.after, r.shut])); ok(r.still.join() === 'ate,4' && r.back.join() === 'true,wait,4,6,0', 'standing still: 2 wax lost, back at the torch, all begins again', JSON.stringify([r.still, r.back])); }
    if (part === 1) ok(r.one.every(q => q.startsWith('shut')), 'the chase forgives one mistake, wherever it is', r.one.join(' ')); if (part === 2) ok(r.two.every(q => q.startsWith('ate')), 'the chase does not forgive two', r.two.join(' ')); await p.context().close();
  });
  jobs.unshift(async () => { // old saves: four stages, or nonsense
    const p = await open(), out = [];
    for (const [raw, want] of [['{"stage":3,"bestTimes":{"crypt-3":70}}', 1], ['{"stage":2}', 1], ['{"stage":1}', 0], ['{"stage":1,"map":2}', 1], ['{"stage":99,"map":2}', 3], ['{"stage":1,"map":2,"wins":2}', 2], ['{"stage":3,"wins":1}', 2], ['{"stage":2,"map":3}', 2], ['{"stage":2,"map":3,"wins":1}', 3], ['{"stage":3,"map":4,"wins":1}', 0], ['{"stage":"x","bestTimes":5}', 0], ['{"stage":-4}', 0], ['null', 0], ['7', 0], ['{broken', 0]]) {
      await p.evaluate(raw => localStorage.setItem('candlecryptrun.save.v1', raw), raw); await p.reload(); out.push(await p.evaluate(([raw, want]) => { document.querySelector('.main').click(); run(0.2); return stage === want && state === 'play' ? '' : raw + ' -> ' + stage + state; }, [raw, want]));
    }
    ok(out.every(q => !q), 'old and broken saves open the right stage', out.filter(q => q).join(' | ')); await p.context().close();
  });
  jobs.push(async () => { // his attacks one by one
    const p = await open(); await play(p);
    const r = await p.evaluate(() => {
      const o = { each: {} }, H = LEVELS[1].boss.x - 32, hall = () => { newGame(1, null, AT.warden); show('play'); };
      // standing still: hurt by each attack, but never without a warning. Both phases, and the heat for who stands close
      for (const ph of [1, 2]) for (const a of ['slam', 'quake', 'stones', 'heat']) { hall(); cages = []; P.x = (H + (a === 'heat' ? 29 : 21.5)) * T; L.shut = true; W.phase = ph; W.st = 'rest'; W.t = 0; W.then = []; W.n = a === 'heat' ? 0 : WARDEN[ph].order.findIndex(q => q[0] === a); if (a === 'heat') W.near = 9; let warned = 0, hit = null; for (let i = 0; i < 500 && hit === null; i++) { advance(1 / 60); if (W.st !== 'rest') warned += 1 / 60; if (P.hp < 6) hit = +warned.toFixed(2); } o.each[a + ph] = hit; }
      const x0 = P.x; run(0.5); o.thrown = x0 - P.x; o.ground = P.ground;
      hall(); P.x = (H + 29) * T; L.shut = true; W.st = 'rest'; W.near = 9; run(0.6); o.heat = W.st; key('ArrowLeft'); run(0.8); key('ArrowLeft', false); o.away = P.hp;
      // the lids: shut while he prepares, open after the blow
      hall(); P.x = (H + 20) * T; L.shut = true; W.st = 'rest'; W.t = 0; W.lid = 1; run(0.4); const hx = W.x - 14, hy = W.y - 122; o.open = bossPart(hx, hy, 4); W.t = 9; run(0.5); o.shutLid = W.st + bossPart(hx, hy, 4);
      for (const q of [1, 2]) o['s' + q] = WARDEN[q].order.map(x => x.join('+')).join(' ');
      hall(); run(0.1); P.x = (H + 18) * T; run(0.1); o.shut = L.shut; P.inv = 0; P.hp = 1; hurt(1, P.x + 5); run(2); o.back = P.x / T - AT.warden; o.again = !L.shut && W.hp === WARDEN.hp && W.st === 'sleep';
      return o;
    });
    ok(Object.values(r.each).every(v => v >= 0.9), 'each attack hits who stands still, after 0.9 s of warning or more', JSON.stringify(r.each));
    ok(r.thrown > 120 && r.ground && r.heat === 'heat' && r.away === 6, 'the heat throws back who clings to him, and misses who walks away', JSON.stringify([r.thrown, r.away])); ok(r.open === 'soft' && r.shutLid === 'slamskin', 'the heart is open after a blow and closed before one', JSON.stringify([r.open, r.shutLid]));
    ok(r.shut && Math.abs(r.back - 0.5) < 0.2 && r.again, 'the gate shuts; after a defeat you are at the torch and he sleeps again', JSON.stringify([r.shut, r.back, r.again]));
    await p.context().close();
  });
  jobs.push(async () => { // ambushes
    const p = await open(); await play(p);
    const r = await p.evaluate(() => {
      const o = { bad: [], n: LEVELS.map(l => (l.ambush || []).length) }; 
      for (const s of [0, 1, 2]) { newGame(s); for (const a of L.ambush) {
        for (let x = a.x0; x <= a.x1; x++) if (L.at(x, a.y) !== 1 || L.at(x, a.y - 1) === 1) o.bad.push('floor ' + x);
        if (!L.torches.some(q => q[0] < a.x0 && a.x0 - q[0] < 6)) o.bad.push('torch ' + a.x0); for (const [k, x] of a.waves.flat()) if (x <= a.x0 || x >= a.x1) o.bad.push(k + x); for (const [k, x] of a.waves[0]) if (k !== 'bat' && Math.abs(x - a.x0 - 2) < 2.5) o.bad.push('close ' + k + x);
        if (new Set(a.waves.flat().map(f => f[0])).size < 3) o.bad.push('kinds');
      } }
      newGame(1); const a = ambushes[0]; foes = []; P.x = (a.x0 - 1.5) * T; P.y = a.y * T; run(0.2); o.lit = torches.some(q => q.lit); P.x = (a.x0 + 2.2) * T; P.inv = 9; run(0.1); o.on = a.st; o.omen = foes.length; run(0.7); o.still = foes.length; run(0.3); o.out = foes.length;
      key('ArrowLeft'); P.inv = 9; run(1); key('ArrowLeft', false); o.held = P.x / T > a.x0 + 1; foes = foes.filter(e => e.k !== 'bat'); P.inv = 0; P.hp = 1; hurt(1, P.x + 5); run(2); o.reset = a.st === 'wait' && !L.bars.length && !foes.some(e => e.trap) && P.x / T < a.x0;
      P.x = (a.x0 + 2.2) * T; run(1.1); for (const e of foes) e.hp = 0; run(0.1); o.done = a.st; o.free = !L.bars.length; o.gift = picks.some(k => k.k === 'wax');
      const over = LEVELS.flatMap(d => { const l = loadLevel(d); return d.foes.filter(f => f[0] === 'bat').filter(f => { for (let y = f[2]; y < l.h; y++) if (l.at(f[1], y)) return false; return true; }).map(f => d.id + f[1]); }); o.over = over; return o;
    });
    ok(!r.bad.length && r.n.join() === '1,2,1,1', 'ambushes: one in stage 1, two in stage 2, one each in stages 3 and 4, flat floor, a torch before, three kinds of foe', r.bad.join(' ')); ok(r.on === 'on' && r.omen === 0 && r.still === 0 && r.out === 3, 'an ambush shows its foes 0.9 s before they stand there', JSON.stringify([r.omen, r.still, r.out]));
    ok(r.held && r.lit && r.reset && r.done === 'done' && r.free && r.gift, 'the bars hold, open when all are beaten, and start again after a defeat', JSON.stringify(r)); ok(!r.over.length, 'no bats over pits', r.over.join(' '));
    await p.context().close();
  });
  for (const [n, o] of [['desktop', {}], ['phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['iPhone SE', { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true }], ['upright phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) jobs.unshift(async () => { // advice: whole, never on the title, the hero or under the thumbs
    const p = await open({ ...o, live: true });
    const r = await p.evaluate(() => {
      window.requestAnimationFrame = () => 0; const bad = [], real = Art.hint, step = s => { for (let i = 0; i < s * 60; i++) advance(1 / 60); }; let box = null, shown = 0, narrow = 1;
      Art.hint = (c, t, cx, y, w) => { const a = c.globalAlpha, W1 = real(c, t, cx, y, w); if (a > 0.05) box = [cx - W1 / 2, cx + W1 / 2, y - 20, y + 20]; return W1; };
      document.querySelector('.main').click(); const start = (P.x - 20 - cam.x), pad = freeSpace();
      for (let s = 0; s < LEVELS.length; s++) for (const h of LEVELS[s].hints) for (const at of [h[0] + 0.6, (h[0] + h[1]) / 2]) {
        if (!put(s, at)) continue; foes = []; step(0.2); step(0.5); box = null; draw(1); if (!box) { bad.push('not shown ' + h[2]); continue; } shown++;
        const hx = P.x - cam.x, hy = P.y - cam.y; if (box[0] < pad.l || box[1] > pad.r) bad.push('cut ' + h[2]); if (banner && box[2] < 150) bad.push('on title'); if (hx > box[0] - 22 && hx < box[1] + 22 && hy > box[2]) bad.push('on hero ' + h[2]);
      }
      return { bad, shown, start, padR: pad.l, first: LEVELS[0].hints.length };
    });
    ok(!r.bad.length && r.shown > 8 && r.first <= 5, n + ': advice is whole and in nobody\'s way', `${r.shown} shown ${r.bad.join(' | ')}`); ok(r.start > r.padR, n + ': the hero does not start under the direction pad', `${r.start.toFixed(0)} > ${r.padR.toFixed(0)}`);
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
    const r = await p.evaluate(() => { const o = []; newGame(0, null, AT.snuffer); show('play'); take('triple'); P.ammo = 33; P.flares = 14; G.st = 'gone'; P.x = (L.exit + 1) * T; run(0.1); o.push(state); ov.querySelector('.main').click(); key('KeyJ'); key('KeyJ', false); return { o, stage, boss: !!W, fl: P.flares, w: P.weapon, am: P.ammo, saved: Save.get('stage'), hp: P.hp }; });
    ok(r.o[0] === 'clear' && r.stage === 1 && r.boss && r.fl === 14 && r.w === 'triple' && r.am === 33 && r.saved === 1, 'stage 1 to stage 2: flares and relic come along, progress is saved', JSON.stringify(r));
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
      const o = {}, L0 = LEVELS.flatMap(l => l.zones.map(z => z.place)); o.places = new Set(L0).size === 7 && L0.every(q => Places[q]);
      const end = () => { newGame(0, null, AT.snuffer); show('play'); G.st = 'gone'; P.x = (L.exit + 1) * T; run(0.1); ov.querySelector('.main').click(); };
      end(); o.scene = state; o.hidden = ov.hidden; let t = 0; while (state === 'descend' && t < 9) { run(0.05); t += 0.05; } o.sec = t; o.at = stage; o.st = state; o.same = Art.pal.bg === Places.catacomb.pal.bg;
      end(); run(0.2); dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); o.tap = state === 'play' && stage === 1;
      o.stand = L.vigils.every(([x, y]) => L.at(x, y) === 1 && L.at(x, y - 1) === 0); o.near = [...L.torches, ...L.cages].every(q => L.vigils.every(v => v[0] !== q[0] || v[1] !== q[1])); o.dark = vigils.every(v => v.path || v.k === 0);
      foes = []; const v = vigils[2]; P.x = P.px = v.x - 60; P.y = v.y; P.inv = 9; run(1.2); o.woke = v.k === 1 && vigils.filter(q => q.k && !q.path).length === 1;
      newGame(1, null, AT.warden); o.shut = opened() === 0; L.shut = true; bossGo('gone'); W.end = 2.4; run(2); o.open = opened(); o.play = state; run(1); o.done = state; o.on = ov.querySelector('.main').dataset.a; ov.querySelector('.main').click(); run(0.4); drawDescent(); run(3); o.cave = [stage, state, L.name].join(); return o;
    });
    ok(r.places, 'seven places in four stages'); ok(r.scene === 'descend' && r.hidden && r.sec > 1 && r.sec <= 3 && r.at === 1 && r.st === 'play' && r.same, 'Candle goes down between stages, 3 seconds at most', r.sec.toFixed(2)); ok(r.tap, 'one touch skips the way down');
    ok(r.on === 'next' && r.cave === '2,play,The Rootway', 'the gate of the Warden leads to the Rootway', r.cave); ok(r.stand && r.near && r.dark && r.woke, 'old candles stand on the floor and wake as he passes', JSON.stringify([r.stand, r.near, r.dark, r.woke])); ok(r.shut && r.open === 1 && r.play === 'play' && r.done === 'clear', 'the gate behind the Warden opens when he falls', JSON.stringify([r.shut, r.open, r.play, r.done]));
    await p.context().close();
  });
  for (const [n, o] of [['desktop', {}], ['phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }]]) jobs.push(async () => { // the real thing: real clock, real painting
    const p = await open({ ...o, live: true }); await p.waitForTimeout(300);
    const look = () => p.evaluate(() => { const d = ctx.getImageData(0, 0, cv.width, cv.height).data; let lit = 0; for (let i = 0; i < d.length; i += 400) if (d[i] + d[i + 1] + d[i + 2] > 90) lit++; return { lit: lit / (d.length / 400), runT, x: P.x }; });
    const a = await look(); await p.click('.main'); await p.keyboard.down('KeyD'); await p.waitForTimeout(1500); const b = await look();
    ok(a.lit > 0.02 && b.lit > 0.05 && b.runT > 0.2 && b.x > a.x + 20, n + ': live game paints and runs', JSON.stringify([a.lit, b.lit, b.runT, b.x]));
    await p.context().close();
  });
  jobs.unshift(async () => { // paint every part of the stage once
    const p = await open({ live: true });
    const bad = await p.evaluate(() => { window.requestAnimationFrame = () => 0; document.querySelector('.main').click(); const bad = [], key = (code, on = true) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
      const paint = n => { try { draw(0); draw(1); } catch (e) { bad.push(n + ' ' + e.message); } }, step = s => { for (let i = 0; i < s * 60; i++) advance(1 / 60); };
      for (let s = 0; s < LEVELS.length; s++) for (let c = 3; c < LEVELS[s].w; c += 9) if (put(s, c)) paint(s + ':' + c);
      newGame(0); descend(); for (let u = 0; u < 1; u += 0.09) { sceneT = u * DESCENT; try { drawDescent(); } catch (e) { bad.push('descent ' + e.message); } }
      put(0, 164); let past = ''; for (let i = 0; i < 40; i++) { step(0.15); paint('fall ' + cave.st); past += cave.st[0]; } if (!/c+f+d+/.test(past)) bad.push('fall: ' + past);
      for (const phase of [1, 2]) for (const st of ['sleep', 'wake', 'rest', 'steal', 'snuff', 'crouch', 'air', 'stuck', 'aim', 'dash', 'dizzy', 'die', 'gone']) for (const glow of [0, 2]) { put(0, 350); G.goal = G.lamps[1]; Object.assign(G, { phase, st, glow, t: 0.3, y: G.floor }); G.lamps[2].lit = false; paint('snuffer ' + st); }
      put(0, 53); setPals(2); for (const k of ['blaze', 'bounce', 'triple', 'pierce']) { P.weapon = k; P.ammo = 50; P.cd = 0; P.tap = 0.1; step(0.05); picks.push({ k, x: P.x, y: P.y, px: P.x, py: P.y, vy: 0, rest: true, age: 0 }); paint(k); } cutChand(chands[0]); for (let i = 0; i < 8; i++) { step(0.12); paint('chandelier'); }
      for (const k of ['egg', 'mite']) for (const st of ['idle', 'wind', 'hop', 'born']) for (const t of [0.05, 0.5, 1]) { if (k === 'egg' && st !== 'idle' && st !== 'wind') continue; put(3, 44); foes = [makeFoe([k, 46, 9], 0)]; Object.assign(foes[0], { st, t, tx: P.x, from: P.x, side: 1 }); paint(k + ' ' + st); }
      put(3, 97); foes = []; light(silkCell(98.5 * T, 9.5 * T)); for (let i = 0; i < 14; i++) { step(0.15); paint('fire'); } put(3, 122.5); foes = []; key('ArrowRight'); step(0.3); key('ArrowRight', false); for (let i = 0; i < 24; i++) { step(0.2); paint('shadow ' + shade.st); } if (shade.st !== 'done') bad.push('shadow ' + shade.st);
      put(3, 252); P.x = (L.bridge.at + 1) * T; for (let i = 0; i < 60; i++) { P.inv = 9; key('ArrowRight'); step(0.2); paint('bridge ' + bridge.st); } key('ArrowRight', false);
      for (const phase of [1, 2]) for (const st of ['sleep', 'wake', 'hang', 'aim', 'side', 'crouch', 'dash', 'climb', 'bare', 'fall', 'back', 'open', 'roar', 'die', 'gone']) for (const act of ['fan', 'brood']) for (const t of [0.2, 2.5, 8]) { put(3, 410); foes = []; Object.assign(BM, { phase, st, act, t, y: BM.floor - 150, aim: 1, to: BM.lo + 80, eggs: [BM.x - 90, BM.x + 90], flip: t > 1 ? 1 : 0, belly: t > 1 ? 1 : 0, bare: t > 1 ? 1 : 0, open: t > 6 ? 1 : 0 }); BM.threads[1].t = 0.3; BM.threads[2].hp = 1; BM.teach.t = t > 1 ? 0.6 : -1; if (t > 1) BM.cocoons.forEach((q, i) => { if (i % 2) { q.t = 0.3; q.lit = 0.6; } }); paint('mother ' + st + t); }
      for (const w of LEVELS[3].watch) { put(3, w[0] - 0.2); foes = []; watchers[0].t = 0.4; paint('eyes'); } newGame(2); descend(); for (let u = 0; u < 1; u += 0.09) { sceneT = u * DESCENT; try { drawDescent(); } catch (e) { bad.push('descent 4 ' + e.message); } }
      for (const [k, sts] of [['blob', ['idle', 'wind', 'hop', 'born']], ['gloom', ['idle', 'hunt', 'full']]]) for (const st of sts) for (const small of [false, true]) for (const t of [0.05, 0.4]) { put(2, 36); foes = [makeFoe([k, 38, 7], 0)]; Object.assign(foes[0], { st, t, small, r: small ? 11 : 17, tx: P.x, from: P.x, side: 1 }); shrooms[0].k = t; paint(k + ' ' + st); }
      for (const [k, sts] of [['shade', ['idle', 'wind', 'dash']], ['snuffer', ['idle', 'wind', 'leap', 'stuck']]]) for (const st of sts) for (const lit of [true, false]) for (const t of [0.05, 0.6]) { put(1, 65); foes = [makeFoe([k, 67, 12], 0)]; Object.assign(foes[0], { st, lit, t, dir: -1, tx: P.x, face: -1 }); paint(k + ' ' + st); }
      for (const w of LEVELS[1].water) for (const c of w.rafts) { put(1, 61); P.x = c * T; P.y = rafts.find(r => r.x === c * T).top - 20; P.ground = false; setPals(2); for (let i = 0; i < 20; i++) { step(0.12); paint('water ' + c); } }
      put(1, AT.x0 + 16); setPals(2); chase.st = 'wake'; chase.x = chase.px = P.x - 300; for (const st of ['wake', 'run', 'ate', 'shut', 'done']) { chase.st = st; chase.t = 0.3; paint('chase ' + st); }
      put(1, AT.warden + 18); W.end = 1; const X = P.x; L.shut = true; for (const phase of [1, 2]) for (const st of ['wake', 'rest', 'slam', 'fall', 'stuck', 'quake', 'pound', 'stones', 'heat', 'die', 'gone']) { W.phase = phase; W.st = st; W.t = 0.3; W.tx = X; W.waves = []; wave(X, -1, 200); W.stones = [{ x: X, y: 200, px: X, py: 200, t: phase, hp: 3, i: 0 }]; paint('warden ' + st); }
      for (const [c, at] of [[258, 0.5], [262, 3.2], [262, 9]]) { put(2, 256); foes = []; P.x = c * T; setPals(1); step(0.1); for (let t = 0; t < at; t += 0.25) { step(0.25); P.inv = 9; paint('lift ' + lift.st + t); } }
      put(2, 262); step(1.5); lift.off = lift.drop * T / 2 - 1; for (let i = 0; i < 16; i++) { step(0.25); paint('snap ' + lift.snap); } lift.off = lift.drop * T - 5; for (let i = 0; i < 6; i++) { step(0.3); paint('landing'); }
      for (const size of [1, 2, 3]) for (const st of ['idle', 'crouch', 'air', 'swell', 'open', 'born']) for (const t of [0.1, 0.9]) { put(2, AT.blob + 8); GB.st = 'fight'; GB.k = 1; GB.parts = [greatPart(size, P.x + 90, GB.floor)]; Object.assign(GB.parts[0], { st, t, crack: t, hot: t - 0.5 }); GB.waves = [{ x: P.x, px: P.x, d: -1, t: 0 }]; paint('great ' + size + st); } for (const st of ['sleep', 'wake', 'die', 'gone']) { put(2, AT.blob + 8); GB.st = st; GB.t = 0.5; paint('great ' + st); }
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
  jobs.push(async () => { // Shade: only light makes it solid. It warns, rushes through his light, and a duck or a jump lets it pass
    const p = await open(), r = await p.evaluate(() => {
      const o = {}, put1 = (c = 161, hp = 6) => { for (const k of ['KeyJ', 'ArrowDown', 'Space']) key(k, false); newGame(1, null, before(1, 153)); show('play'); ambushes = []; urns = []; cages = []; picks = []; chands = []; torches = []; vigils = []; P.x = 156 * T; P.y = 11 * T; P.hp = hp; P.safe = { x: P.x, y: P.y }; moveCam(1); foes = [makeFoe(['shade', c, 11], 0)]; run(0.05); return foes[0]; };
      const shot = e => { const b = { x: e.x - 30, y: e.y, px: 0, py: 0, vx: 640, vy: 0, l: 0.3, k: null, dmg: 1, r: 4.6, hit: new Set() }, h = e.hp; e.cool = 9; shots = [b]; run(0.1); return [h - e.hp, b.l > 0]; };
      let e = put1(); e.x = P.x + 260; o.dark = shot(e); e = put1(); e.x = P.x + 100; o.his = shot(e);
      e = put1(); e.x = P.x + 260; torches = [{ x: e.x + 40, y: P.y, lit: false }]; o.cold = shot(e); torches[0].lit = true; run(0.1); o.torch = shot(e);
      e = put1(); e.x = P.x + 260; glows = [{ x: e.x + 40, y: P.y - 10, l: 5 }]; o.glow = shot(e); e = put1(); e.x = P.x + 260; blast({ x: e.x }, e.y); run(0.4); o.flare = foes.length; e = put1(); e.x = P.x + 260; shots = [{ x: e.x - 60, y: e.y, px: 0, py: 0, vx: 640, vy: 0, l: 0.3, k: null, dmg: 1, r: 4.6, hit: new Set() }]; run(0.1); o.sparkLight = e.hp;
      const watch = f => { let e = foes[0], wind = 0, hit = null, out = 0; for (let i = 0; i < 60 * 9; i++) { f && f(e); advance(1 / 60); if (e.st === 'wind') wind += 1 / 60; if (e.st === 'idle') wind = 0; if (P.hp < 6 && hit === null) hit = +wind.toFixed(2); if (e.x < e.lo - 1 || e.x > e.hi + 1) out++; } return [hit, out]; };
      put1(); o.stand = watch(); put1(); o.duck = watch(e => key('ArrowDown', e.st === 'dash')); put1(); o.jump = watch(e => key('Space', e.st === 'dash' && Math.abs(e.x - P.x) < 130 && (P.x - e.x) * e.dir > 0));
      const beat = hp => { put1(161, hp); key('KeyJ'); let t = 0; while (foes.length && t < 14 && P.hp === hp) { advance(1 / 60); t += 1 / 60; } key('KeyJ', false); return [!foes.length, P.hp === hp, +t.toFixed(1)]; }; o.full = [0, 0, 0, 0].map(() => beat(6));
      o.home = LEVELS.flatMap((d, i) => { newGame(i); return foes.filter(e => e.k === 'shade' || e.k === 'snuffer').map(e => [(e.lo / T).toFixed(1), (e.hi / T).toFixed(1), (L.water || []).some(w => e.lo < w.x1 * T && e.hi > w.x0 * T && e.floor > 0 && !(e.hi < w.x0 * T || e.lo > (w.x1 + 1) * T))]); }); return o;
    });
    ok(r.dark.join() === '0,true' && r.cold.join() === '0,true' && r.sparkLight === 3, 'shade: sparks pass through it in the dark', JSON.stringify([r.dark, r.cold])); ok(r.his[0] === 1 && r.torch[0] === 1 && r.glow[0] === 1 && r.flare === 0, 'shade: solid in his light, by a torch and where a flare burnt; a flare ends it', JSON.stringify([r.his, r.torch, r.glow, r.flare]));
    ok(r.stand[0] >= 0.5 && r.duck[0] === null && r.jump[0] === null, 'shade: warns, hits who stands, passes over a duck and under a jump', JSON.stringify([r.stand, r.duck, r.jump])); ok(!r.stand[1] && !r.duck[1] && r.home.every(q => !q[2]), 'shade and snuffer keep to their own ground, never over water', JSON.stringify(r.home)); ok(r.full.every(q => q[0] && q[1]), 'shade: with all his wax, sparks finish it before it reaches him', JSON.stringify(r.full)); await p.context().close();
  });
  jobs.push(async () => { // the little Snuffer: a cap in front, a mark on the floor, and friends are what it wants
    const p = await open(), r = await p.evaluate(() => {
      const o = {}, put1 = (c = 161) => { for (const k of ['KeyJ', 'ArrowLeft', 'Space']) key(k, false); newGame(1, null, before(1, 153)); show('play'); ambushes = []; urns = []; cages = []; picks = []; chands = []; P.x = 158 * T; P.y = 11 * T; P.safe = { x: P.x, y: P.y }; moveCam(1); foes = [makeFoe(['snuffer', c, 11], 0)]; run(0.05); return foes[0]; };
      const shot = (e, dx, dy, vx, vy) => { const h = e.hp; e.hp = 5; e.face = -1; e.back = 0; shots = [{ x: e.x + dx, y: e.y + dy, px: 0, py: 0, vx, vy, l: 0.3, k: null, dmg: 1, r: 4.6, hit: new Set() }]; const st = e.st, t = e.t; for (let i = 0; i < 8; i++) { e.st = st; e.t = t; e.cool = 9; advance(1 / 60); } return 5 - e.hp; };
      let e = put1(); o.front = shot(e, -80, 2, 640, 0); o.back = shot(e, 80, 2, -640, 0); o.above = shot(e, -60, -60, 450, 450); o.top = shot(e, 0, -80, 0, 640); e.st = 'stuck'; e.t = 0.1; o.stuck = shot(e, -80, 2, 640, 0); e = put1(); e.st = 'wind'; e.t = 0.1; o.wind = shot(e, -80, 2, 640, 0); e = put1(); e.st = 'wind'; e.t = 0.5; o.lifted = shot(e, -80, 2, 640, 0);
      const watch = f => { let e = foes[0], wind = 0, hit = null, stuck = 0; for (let i = 0; i < 60 * 7; i++) { f && f(e); advance(1 / 60); if (e.st === 'wind') wind += 1 / 60; if (e.st === 'stuck') stuck = 1; if (e.st === 'idle') wind = 0; if (P.hp < 6 && hit === null) hit = +wind.toFixed(2); } return [hit, stuck]; };
      put1(); o.stand = watch(); put1(); let away = 0; o.step = watch(e => { const on = (e.st === 'wind' && e.t > 0.5 || e.st === 'leap') && Math.abs(e.tx - P.x) < 60; key('ArrowLeft', on); });
      put1(); cages = []; setPals(2); const f = pals[1]; let n = 0, t = 0; while (pals.length === 2 && t < 8) { advance(1 / 60); t += 1 / 60; } o.friend = [pals.length, P.hp, foes[0].st];
      const old = { G, W }; newGame(0, null, AT.snuffer); show('play'); P.x = (AT.snuffer + 10) * T; run(0.1); setPals(2); run(0.6); G.y = G.floor; G.from = G.x; G.tx = P.x - 40; snuffGo('air'); P.inv = 9; run(1); o.cap = pals.length;
      newGame(1, null, AT.warden); show('play'); P.x = (LEVELS[1].boss.x - 11) * T; L.shut = true; run(0.1); setPals(2); run(0.4); W.st = 'fall'; W.t = 0; W.fist.x = P.x - 40; W.fist.y = W.y - 200; W.fist.v = 500; P.inv = 9; run(0.6); o.fist = pals.length; return o;
    });
    ok(r.front === 0 && r.wind === 0 && r.back === 1 && r.above === 1 && r.top === 1 && r.stuck === 1 && r.lifted === 1, 'snuffer: the cap stops what comes from the front while it is there, nothing else', JSON.stringify([r.front, r.wind, r.back, r.above, r.top, r.stuck, r.lifted])); ok(r.stand[0] >= 0.5 && r.stand[1] && r.step[0] === null, 'snuffer: warns, leaps on who stands on the mark, misses who leaves it', JSON.stringify([r.stand, r.step]));
    ok(r.friend[0] === 1 && r.friend[1] === 6, 'snuffer: goes for a friend before him', JSON.stringify(r.friend)); ok(r.cap < 2 && r.fist < 2, 'the cap of the Great Snuffer and the fist of the Warden put out friends too', JSON.stringify([r.cap, r.fist])); await p.context().close();
  });
  jobs.push(async () => { // the marks on the floor show the right place from their very first moment, for all three who leap or strike from above
    const p = await open(), r = await p.evaluate(() => {
      const o = {}, watch = (get, sec) => { let was = null, fresh = false, n = 0, jumps = 0; for (let i = 0; i < sec * 120; i++) { P.hp = 6; P.inv = 9; const x = get(); if (x !== null && was !== null && fresh && Math.abs(x - was) > 12) jumps++; fresh = x !== null && was === null; if (fresh) n++; was = x; update(1 / 120); key('ArrowLeft', i % 500 < 120); key('ArrowRight', i % 500 > 250 && i % 500 < 370); } key('ArrowLeft', false); key('ArrowRight', false); return [n > 2, jumps].join(); };
      newGame(1, null, before(1, 153)); show('play'); ambushes = []; cages = []; chands = []; urns = []; P.x = 158 * T; P.y = 11 * T; P.safe = { x: P.x, y: P.y }; moveCam(1); foes = [makeFoe(['snuffer', 164, 11], 0)]; o.small = watch(() => foes[0] && (foes[0].st === 'wind' || foes[0].st === 'leap') ? foes[0].tx : null, 20);
      newGame(0, null, AT.snuffer); show('play'); P.x = (AT.snuffer + 10) * T; o.great = watch(() => G && (G.st === 'crouch' || G.st === 'air') ? G.tx : null, 40); newGame(1, null, AT.warden); show('play'); P.x = (LEVELS[1].boss.wake + 1) * T; o.fist = watch(() => W && (W.st === 'slam' || W.st === 'fall') ? W.tx : null, 50); return o;
    });
    ok(Object.values(r).every(q => q === 'true,0'), 'marks on the floor are right from their first moment', JSON.stringify(r)); await p.context().close();
  });
  jobs.push(async () => { // the bookmark: close the game, open it again, go on from the last torch
    const p = await open(); await play(p);
    const a = await p.evaluate(() => {
      const c = L.torches[2][0], row = L.torches[2][1], o = {}; foes = []; o.none = Save.get('mark'); cages = cages.filter(q => q.x > 40 * T); picks = picks.filter(q => q.k !== 'triple' || q.x > 60 * T); take('pierce'); P.ammo = 41; P.flares = 7; setPals(1); runT = 90;
      P.x = c * T; P.y = row * T; P.ground = true; moveCam(1); run(0.2); P.x += 60; run(0.2); cages = []; const hp = P.hp; P.inv = 0; setPals(0); P.hp = 1; hurt(1, P.x + 9); run(2.5); key('KeyP'); o.state = state; o.t = runT; o.c = c; return o;
    });
    await p.reload(); const label = await p.textContent('.main'); await p.click('.main');
    const b = await p.evaluate(c => ({ x: P.x / T - 0.5, w: [P.weapon, P.ammo, P.flares, pals.length, P.hp], t: runT, deaths: score.deaths, cages: cages.map(q => Math.floor(q.x / T)), triple: picks.some(q => q.k === 'triple'), lit: torches.filter(q => q.lit).length, behind: foes.filter(e => e.x < P.x).length, ahead: foes.length, all: L.cages.filter(q => q[0] > c).length }), a.c);
    ok(!a.none && a.state === 'pause' && label === 'Continue · Stage 1' && b.x === a.c && b.lit === 3, 'closed in the middle: Continue brings him back to the last torch', JSON.stringify([label, b.x, b.lit]));
    ok(b.w.join() === 'pierce,41,7,1,6' && Math.abs(b.t - a.t) < 0.5 && b.deaths === 1, 'relic, flares and friend are as they were at the torch, time and defeats go on', JSON.stringify([b.w, b.t, a.t, b.deaths]));
    ok(!b.cages.includes(33) && b.cages.filter(c => c > a.c).length === b.all && b.cages.includes(73) && !b.triple && !b.behind && b.ahead > 9, 'what he took stays taken, what he missed is still there, what is ahead is back', JSON.stringify(b));
    const bad = await p.evaluate(() => { const bad = []; for (const m of [5, 'x', {}, { stage: 9, torch: 0 }, { stage: 0, torch: 61 }, { stage: '0', torch: null }, { stage: 1, torch: 34, weapon: 'x', ammo: 'y', flares: -3, pals: 99, gone: 4, t: null }]) { Save.set('mark', m); showTitle(); document.querySelector('.main').click(); run(0.3); if (state !== 'play' || !Number.isFinite(P.x + P.flares + runT) || pals.length > 2) bad.push(JSON.stringify(m)); } return bad; });
    ok(!bad.length, 'a broken bookmark never breaks the game', bad.join(' '));
    const far = await p.evaluate(() => { const bad = []; LEVELS.forEach((l, s) => l.torches.forEach(q => { Save.set('mark', { stage: s, torch: q[0], t: 5, deaths: 0, flares: 10, gone: [] }); goOn(); show('play'); foes = []; run(0.6); if (Math.abs(P.x / T - 0.5 - q[0]) > 0.1 || P.warp > 0 || !P.ground || P.hp < 6 || ambushes.some(a => a.x1 < q[0] && a.st !== 'done')) bad.push(s + ':' + q[0]); })); return bad; });
    ok(!far.length, 'every torch of every stage can be a bookmark', far.join(' ')); await p.context().close();
  });
  jobs.push(async () => { // one to three flames
    const p = await open(); await play(p);
    const lost = await p.evaluate(() => LEVELS.flatMap((d, s) => {       // from the torches: up 2 tiles, across 3 (2 when landing higher), or down
      const L = loadLevel(d), free = (c, r) => L.at(c, r) !== 1, stand = (c, r) => L.at(c, r) && free(c, r - 1), seen = new Set(), todo = [d.start, ...d.torches].map(q => [q[0], q[1]]); for (const w of d.water || []) for (let r = 1; r < d.h; r++) todo.push([w.x1 + 1, r]);      // the far bank of each water: the bot gets there on the coffins
      while (todo.length) { const [c, r] = todo.pop(), k = c + ',' + r; if (seen.has(k) || !stand(c, r)) continue; seen.add(k);
        for (let e = -4; e <= 4; e++) for (let v = -2; v <= 8; v++) { if (Math.abs(e) > (v < 0 ? 3 : 4)) continue; const x = c + e, y = r + v, hi = Math.min(r, y) - 1; let way = stand(x, y); for (let i = c; way && i !== x + Math.sign(e || 1); i += Math.sign(e || 1)) way = free(i, hi); for (let j = hi; way && j < y; j++) way = free(x, j); for (let j = hi; way && j < r; j++) way = free(c, j); if (way) todo.push([x, y]); }
        for (const [mc, mr] of d.mushrooms || []) if (mr === r && Math.abs(mc - c) < 2) for (let e = -6; e <= 6; e++) for (let v = -5; v <= 0; v++) { const x = mc + e, y = r + v, hi = y - 1; let way = stand(x, y); for (let j = hi; way && j < r; j++) way = free(mc, j); for (let i = mc; way && i !== x + Math.sign(e || 1); i += Math.sign(e || 1)) way = free(i, hi); if (way) todo.push([x, y]); }      // thrown up by a mushroom: 5 tiles
      }
      return d.cages.filter(q => !seen.has(q[0] + ',' + q[1])).map(q => s + ':' + q);
    })); ok(!lost.length, 'every cage can be reached: three flames are possible', lost.join(' '));
    const r = await p.evaluate(() => {
      const o = {}, end = (s, left, deaths) => { newGame(s); show('play'); foes = []; cages = cages.slice(0, left); score.deaths = deaths; runT = 100; clearStage(); return [rank.n, bestFlames(s)].join(); };
      o.n = [end(0, 9, 0), end(0, 4, 5), end(0, 5, 0), end(0, 0, 1), end(0, 0, 0), end(0, 9, 0)]; o.mark = Save.get('mark'); run(0.3); o.dark = rank.t < RANK.first; const e = end(1, 1, 0); o.mid = Save.get('mark').stage; end(2, 2, 1); end(3, 2, 1); o.last = [e, Save.get('mark')];
      showTitle(); o.on = [...document.querySelectorAll('.stages button:not([data-x])')].map(b => b.querySelectorAll('.on').length).join(); o.main = document.querySelector('.main').textContent;
      newGame(0, null, AT.snuffer); show('play'); const best = Save.get('bestTimes')['crypt-a']; runT = 3; clearStage(); o.cheat = Save.get('bestTimes')['crypt-a'] === best; return o;
    });
    ok(r.n.join(' ') === '1,1 2,2 1,2 2,2 3,3 1,3', 'one flame for the end, two for most candles, three for all without a defeat; the best stays', r.n.join(' '));
    ok(r.mark.stage === 1 && r.mark.torch === 0 && r.last[1] === null && r.main === 'Play' && r.on === '3,2,2,2' && r.mid === 2 && r.cheat, 'the title shows the flames, and Play begins again after the end', JSON.stringify(r)); await p.context().close();
  });
  for (const [n, o] of [['desktop', { viewport: { width: 1280, height: 720 } }], ['phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], ['small phone', { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true }], ['upright', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) jobs.push(async () => { // menus fit, and nothing is written behind them
    const p = await open(o);
    const r = await p.evaluate(() => {
      const o = {}, fits = () => { const bad = []; for (const e of ov.querySelectorAll('button,h1,h2,p,canvas')) { const b = e.getBoundingClientRect(); if (b.width && (b.left < 0 || b.right > innerWidth + 1 || b.top < 0 || b.bottom > innerHeight + 1)) bad.push((e.textContent || e.id).slice(0, 20) + Math.round(b.bottom)); } return bad.join(); };
      Save.set('stage', 2); Save.set('flames', { 'crypt-a': 3, 'crypt-b': 2, 'caverns-a': 1, 'caverns-b': 3 }); Save.set('stage', 3); showTitle(); o.test = fits(); for (const b of document.querySelectorAll('.stages [data-x]')) b.remove(); o.title = fits();
      newGame(0); show('play'); const F = ctx.fillText, said = []; ctx.fillText = t => said.push(t); banner = { t: 'Boo', d: 'boo', l: 1, ml: 2 }; draw(1); o.shown = said.includes('Boo'); togglePause(); said.length = 0; draw(1); o.hidden = !said.includes('Boo'); ctx.fillText = F; o.pause = fits(); show('play');
      newGame(0); show('play'); clearStage(); o.clear = fits(); newGame(1); show('play'); clearStage(); o.clear += fits(); newGame(2); show('play'); clearStage(); o.clear += fits(); newGame(3); show('play'); clearStage(); o.last = fits(); drawRank(); const c = document.getElementById('rank'); o.rank = c.height > 80; return o;
    });
    ok(!r.title && !(o.hasTouch && n !== 'upright' && r.test) && !r.pause && !r.clear && !r.last && r.rank, n + ': title, pause and result fit on the screen', JSON.stringify(r)); if (o.hasTouch) ok(r.shown && r.hidden, n + ': no banner behind Paused'); await p.context().close();
  });
  jobs.push(async () => { // friends on GitHub Pages do not see the test buttons, only the stages they have reached
    const c = await br.newContext(), p = await c.newPage(), bad = []; p.on('pageerror', e => bad.push(String(e)));
    await p.route('**/*', r => { const f = path.join(ROOT, new URL(r.request().url()).pathname.replace('/run/', '/').replace(/\/$/, '/index.html')); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404 }); });
    const names = () => p.evaluate(() => [...document.querySelectorAll('.stages button')].map(b => b.textContent).join()); await p.goto('https://stra4.github.io/run/'); const first = await names(); await p.evaluate(() => { Save.set('stage', 1); showTitle(); }); const later = await names();
    ok(first === '' && later === 'Stage 1,Stage 2' && !bad.length, 'GitHub Pages: no test buttons, only reached stages', JSON.stringify([first, later, bad])); await c.close();
  });
  jobs.push(async () => { // black water: coffins sink under him, come back, and nobody shoots at him there
    const p = await open(), r = await p.evaluate(() => {
      const o = { sink: [], lost: [], back: [], hit: [], wait: [] }, all = LEVELS[1].water.flatMap(w => w.rafts.map(c => [c, w])), on = c => { newGame(1, null, before(1, c)); show('play'); const r = rafts.find(r => r.x === c * T); P.x = P.px = r.x; P.y = P.py = r.top - 8; P.vx = P.vy = 0; P.ground = false; moveCam(1); run(0.1); return r; };
      for (const [c] of all) {
        let r = on(c), t = 0; const safe = P.safe.x; while (P.raft && t < 9) { advance(1 / 60); t += 1 / 60; } o.sink.push(+t.toFixed(2)); run(1.4); o.lost.push([P.hp, L.at(Math.floor(P.x / T), Math.round(P.y / T)), P.raft === null].join()); run(1.2); o.back.push(Math.abs(r.y - r.top) < 0.6);
        r = on(c); let hp = P.hp; for (let i = 0; i < 60 * 7; i++) { r.y = r.top; r.v = 0; advance(1 / 60); } if (P.hp < hp || eb.length) o.hit.push(c);
      }
      const r0 = on(all[0][0]); key('ArrowDown'); key('Space'); run(0.1); o.leap = P.vy < 0 && !P.raft; key('ArrowDown', false); key('Space', false); on(all[0][0]); setPals(2); run(0.5); o.pals = pals.map(f => Math.abs(f.y - P.raft.y) < 3 && Math.abs(f.x - P.raft.x) < RAFT.half); const dry = P.safe.x / T; o.safe = L.at(Math.floor(dry), 11) === 1 || L.at(Math.floor(dry), 12) === 1;
      const thr = x => { on(all[0][0]); glows = []; flares = [{ x, y: 11 * T, px: x, py: 0, vx: 0, vy: 50, a: 0 }]; run(0.8); return glows.length; }; o.wet = thr(53.6 * T); o.dry = thr(55.9 * T);
      // the bot rests a second on every coffin and still gets across
      newGame(1, null, before(1, 48)); show('play'); foes = foes.filter(e => e.x > 110 * T); const q = playStage(CLIMBS[1], { max: 60, stop: all.map(([c]) => [c - 0.6, 0.9]), until: () => P.x > 109 * T }); o.slow = [q.falls.length, q.at > 108]; return o;
    });
    ok(r.sink.every(t => t > 1.5 && t < 2.4) && r.lost.every(q => q === '5,1,true') && r.back.every(q => q), 'coffins: about two seconds, then one wax and back on stone; and they rise again', JSON.stringify([r.sink, r.lost[0]])); ok(!r.hit.length, 'coffins: no foe can hit him there', r.hit.join(' '));
    ok(r.leap && r.pals.every(q => q) && r.safe, 'coffins: Down and Jump still jumps, and friends stand on them', JSON.stringify([r.leap, r.pals, r.safe])); ok(r.wet === 0 && r.dry === 1, 'flares drown in the water and burst on a lid', JSON.stringify([r.wet, r.dry])); ok(r.slow.join() === '0,true', 'coffins: a rest of a second on each is forgiven', JSON.stringify(r.slow)); await p.context().close();
  });
  for (const part of [0, 1]) jobs.push(async () => { // the shaft: whatever he does, he is never stuck, never falls, and goes on below
    const p = await open(), r = await p.evaluate(part => {
      const o = { bad: [], n: 0, long: [] }, q = LEVELS[2].lift, start = c => { newGame(2, null, AT.lift); show('play'); foes = []; P.x = (c - 0.3) * T; P.y = q.y * T; key('ArrowRight'); run(0.4); key('ArrowRight', false); };
      const plays = [[], ['ArrowLeft'], ['ArrowRight', 'KeyJ', 'Space'], ['ArrowLeft', 'KeyJ', 'Space'], ['ArrowDown', 'Space'], ['ArrowRight']].filter((_, i) => i % 2 === part);
      for (const ks of plays) {
        start(q.at); o.n++; let t = 0; ks.forEach(k => key(k)); const name = ks.join('+') || 'still', lo = q.x0 * T, hi = (q.x1 + 1) * T, from = P.y;
        while (lift.st !== 'done' && t < 90) { advance(1 / 60); t += 1 / 60; P.hp = 6; P.inv = 9; if (lift.st === 'ride' || lift.st === 'hold') for (const e of foes) if (e.trap && lift.t > 1 && Math.floor(t * 60) % 90 === 0) hitFoe(e, 3, { x: e.x, y: e.y, vx: 0 }); if (ks.includes('Space') && Math.floor(t * 60) % 40 === 0) { key('Space', false); key('Space'); }
          if (lift.st !== 'wait' && lift.st !== 'done' && (P.x < lo || P.x > hi || P.y > L.liftRow * T + 1)) o.bad.push(name + ' off ' + (P.x / T).toFixed(1)); }
        ks.forEach(k => key(k, false)); o.long.push(+t.toFixed(0)); run(1); if (lift.st !== 'done' || score.deaths || P.y !== from + q.drop * T || !P.ground || L.bars.length) o.bad.push(name + ' ' + lift.st + ' ' + P.y / T);
        key('ArrowRight'); let w = 0; while (P.x < 273 * T && w++ < 400) advance(1 / 60); key('ArrowRight', false); if (P.x < 273 * T || !torches.find(o => o.x === 271.5 * T).lit) o.bad.push(name + ' stuck below');
      }
      if (part) return o;
      // the foes: shown 0.9 s before, harmless until they stand there, none while the root snaps, never too many; friends come along
      start(q.at); setPals(2); let t = 0, was = 0, seenAt = 0; o.warn = []; o.most = 0; o.snap = 0; while (lift.st !== 'done' && t < 90) { advance(1 / 60); t += 1 / 60; P.hp = 6; P.inv = 9; if (lift.coming.length && !was) seenAt = t; if (!lift.coming.length && was) o.warn.push(+(t - seenAt).toFixed(1)); was = lift.coming.length; if (was && lift.snap >= 0 && lift.snap < 2.5 && lift.t2 < 0.1) o.snap++; const n = foes.filter(e => e.trap); o.most = Math.max(o.most, n.length); if (Math.floor(t * 60) % 240 === 0) for (const e of n) hitFoe(e, 9, { x: e.x, y: e.y, vx: 0 }); setPals(2); }
      run(0.5); o.pals = pals.every(f => f.y === P.y && Math.abs(f.x - P.x) < 200); o.cam = P.y - cam.y > 60 && P.y - cam.y < VIEW_H - 60;
      // a defeat on the way: back to the torch above, everything begins again. A bookmark below: it is already down
      start(q.at); run(12); o.mid = lift.off > 300; pals = []; P.inv = 0; P.hp = 1; hurt(1, P.x + 5); run(2.4); o.again = [lift.st, lift.off, L.bars.length, Math.round(P.x / T - 0.5) === AT.lift, P.y === q.y * T, foes.some(e => e.trap)].join();
      start(q.at); run(1.6); const f = foes; run(1.4); blast({ x: liftMid(), y: q.y * T - 40 }, q.y * T - 40); run(0.5); o.flare = lift.st; newGame(2, null, 271); o.below = [lift.st, P.y / T, L.liftRow].join(); return o;
    }, part);
    ok(!r.bad.length, `the shaft: never stuck, nobody falls off, he walks on below (${part + 1}/2)`, `${r.n} rides, ${r.long.join(' ')} s ${[...new Set(r.bad)].slice(0, 6).join(' | ')}`); ok(r.long.every(s => s >= 40 && s <= 52), `the shaft: the ride lasts 40 to 50 s (${part + 1}/2)`, r.long.join(' '));
    if (!part) { ok(r.warn.length === 5 && r.warn.every(w => w >= 1.3) && !r.snap && r.most <= 6 && r.pals && r.cam, 'the shaft: five waves, each shown 0.9 s before, none while the root snaps, friends come along', JSON.stringify([r.warn, r.snap, r.most, r.pals, r.cam])); ok(r.mid && r.again === 'wait,0,0,true,true,false' && r.below === 'done,67,67' && r.flare === 'ride', 'the shaft: after a defeat it waits above again; from the torch below it is already down', JSON.stringify([r.mid, r.again, r.below, r.flare])); } await p.context().close();
  });
  jobs.push(async () => { // after a real ride: Candle is drawn on the floor he stands on, all the way to the boss, hit or not (build 16 drew him inside it)
    const p = await open({ live: true }), r = await p.evaluate(() => {
      window.requestAnimationFrame = () => 0; const DRAW = draw; window.draw = () => {}; const run = s => { for (let i = 0; i < Math.round(s * 60); i++) advance(1 / 60); };
      const o = [], feet = () => { let y = null; const f = Art.candle, v = P.inv; P.inv = 0; shake = 0; P.px = P.x; P.py = P.y; cam.px = cam.x; cam.py = cam.y; Art.candle = (c, q) => { const m = c.getTransform(); if (y === null) y = m.b * q.x + m.d * q.y + m.f; }; DRAW(1); Art.candle = f; P.inv = v; return y === null ? 99 : Math.abs((y - Math.round(dpr * OY)) / px() - (P.y - cam.y)); };
      newGame(2, null, AT.lift); show('play'); P.x = 260 * T; let t = 0; while (lift.st !== 'done' && t < 90) { advance(1 / 60); t += 1 / 60; P.hp = 6; P.inv = 9; if (Math.floor(t * 60) % 90 === 0) for (const e of foes) if (e.trap) hitFoe(e, 9, { x: e.x, y: e.y, vx: 0 }); }
      o.push(feet()); let hits = 0; for (const c of [275, 285, L.great.x0 + 4]) { P.x = P.px = c * T; foes = []; run(0.5); o.push(feet()); } P.inv = 0; for (let i = 0; i < 60 * 14; i++) { if (P.hp < 4) P.hp = 6; const h = P.hp; advance(1 / 60); if (P.hp < h) hits++; if (i % 20 === 0) o.push(feet()); }
      return { worst: +Math.max(...o).toFixed(1), n: o.length, hits, st: lift.st };
    });
    ok(r.st === 'done' && r.hits >= 2 && r.worst < 1.5, 'after the shaft he is drawn on the floor, never inside it, also when he is hit', JSON.stringify(r)); await p.context().close();
  });
  jobs.push(async () => { // the Great Blob step by step
    const p = await open(), r = await p.evaluate(() => {
      const o = { each: {} }, start = (size = 3, a = 'leap') => { newGame(2, null, AT.blob); show('play'); P.x = (AT.blob + 8) * T; run(0.1); o.up = greatUp() && L.bars.length === 2; GB.st = 'fight'; GB.cool = 0.1; GB.parts = [greatPart(size, P.x + 260, GB.floor)]; GB.n = GREAT.order[size].indexOf(a); };
      for (const size of [3, 2, 1]) for (const a of ['leap', 'wave']) { start(size, a); let warned = 0, hit = null; for (let i = 0; i < 400 && hit === null; i++) { advance(1 / 60); if (GB.parts[0].st !== 'idle') warned += 1 / 60; if (P.hp < 6) hit = +warned.toFixed(2); } o.each[a + size] = hit; }
      start(3, 'wave'); key('ArrowLeft'); run(0.1); key('ArrowLeft', false); let jumped = false; for (let i = 0; i < 300; i++) { const v = GB.waves.find(v => (P.x - v.x) * v.d > 0 && Math.abs(P.x - v.x) < 60); if (v && P.ground && !jumped) { jumped = true; key('Space'); } advance(1 / 60); if (GB.parts[0].st === 'idle' && jumped) break; } key('Space', false); o.over = [jumped, P.hp];
      const spark = (q, k = 'spark') => ({ x: q.x, y: q.y - 40, vx: 600, vy: 0, r: 5, dmg: 1, k, hit: new Set(), l: 1 }), loss = f => { const h = GB.hp; f(); return +(h - GB.hp).toFixed(2); };
      start(); greatSum(); const q = GB.parts[0]; q.st = 'idle'; o.crust = loss(() => shotAtGreat(spark(q))); q.st = 'open'; q.t = 0; o.open = loss(() => shotAtGreat(spark(q))); o.flare = [loss(() => blastGreat(q.x, q.y - 40)), loss(() => blastGreat(q.x, q.y - 40))];
      // 1 -> 2 -> 4, and only one of them strikes at a time
      start(); o.count = []; o.both = 0; o.up2 = 0; let guard = 0; while (GB.st === 'fight' && guard++ < 9000) { P.hp = 6; P.inv = 9; advance(1 / 60); o.both = Math.max(o.both, GB.parts.filter(greatBusy).length); if (GB.parts.length >= 4) o.up2 = Math.max(o.up2, GB.parts.filter(q => q.y < GB.floor - 1 && q.st === 'air').length); const n = GB.parts.filter(q => q.st !== 'born'); if (o.count.at(-1) !== n.length) o.count.push(n.length); if (guard % 700 === 0 && n.length) { const s = Math.max(...n.map(q => q.size)); for (const q of n.filter(q => q.size === s)) hitGreat(q, 99, { x: q.x, y: q.y }, true); } if (GB.parts.some(q => q.x - GREAT[q.size].r < GB.lo - 1 || q.x + GREAT[q.size].r > GB.hi + 1)) o.out = true; }
      o.die = GB.st; run(3); o.end = [GB.st, L.bars.length, P.hp].join(); key('ArrowRight'); for (let i = 0; i < 900 && state === 'play'; i++) advance(1 / 60); key('ArrowRight', false); o.clear = state;
      start(2); GB.cool = 9; const near = GB.parts[0]; near.x = P.x; near.soft = GREAT.soft; run(0.8); const early = P.hp; run(0.5); o.soft = [early, P.hp].join(); start(2); const up = GB.parts[0]; P.hp = 6; P.inv = 0; Object.assign(up, { x: P.x, from: P.x, tx: P.x + 200, st: 'air', t: 0 }); run(0.2); o.soft += ',' + P.hp;
      o.room = 1e9; for (const size of [3, 2]) for (const d of [150, 200, 260, 330]) { start(size); P.x = P.px = GB.hi - 40; GB.parts[0].x = P.x - d; breakGreat(GB.parts[0]); for (const q of GB.parts) o.room = Math.min(o.room, Math.abs(q.to - P.x) - GREAT[q.size].r); }
      start(); P.inv = 0; P.hp = 1; hurt(1, P.x + 5); run(2.4); o.again = [GB.st, GB.hp === GREAT_HP, GB.parts.length, L.bars.length, Math.round(P.x / T - 0.5) === AT.blob].join(); return o;
    });
    ok(r.up && Object.values(r.each).every(v => v >= 0.9), 'great blob: the bars drop; each attack of each size hits who stands still, after 0.9 s of warning or more', JSON.stringify(r.each)); ok(r.over.join() === 'true,6', 'great blob: a jump clears the running wax', r.over.join());
    ok(r.crust > 0 && r.crust < 0.3 && r.open === 1 && r.flare[0] === 5 && r.flare[1] === 1, 'great blob: full damage once it has cracked open, little through the crust, flares count in full only now and then', JSON.stringify([r.crust, r.open, r.flare]));
    ok(r.count.filter(n => n).join('').replace(/0/g, '').startsWith('1') && r.count.includes(2) && r.count.includes(4) && r.both === 1 && r.up2 === 1 && !r.out, 'great blob: 1, 2, 4, and never two of them leap together', JSON.stringify([r.count, r.both, r.up2, r.out])); ok(r.room >= 60, 'great blob: the halves never land right beside him and shut him in', Math.round(r.room) + ' px'); ok(r.soft === '6,5,6', 'great blob: a half that has just landed on him leaves him time to step away, and one on its way up does not hurt', r.soft); ok(r.die === 'die' && r.end.startsWith('gone,0') && r.clear === 'clear' && r.again === 'sleep,true,1,0,true', 'great blob: the way opens at the end; after a defeat all begins again', JSON.stringify([r.die, r.end, r.clear, r.again])); await p.context().close();
  });
  jobs.push(async () => { // the bridge of silk: reading it is safe, running blindly is not, one mistake is forgiven, and he is never stuck
    const p = await open(), r = await p.evaluate(() => {
      const o = {}, go = q => { newGame(3, null, AT.bridge); show('play'); const r = playStage(CLIMBS[3], { max: 60, ...q, until: () => bridge.st === 'done' || P.back || P.out }); return { st: bridge.st, hits: r.hits.length, sec: +((r.when.over || r.t) - (r.when.bridge || 0)).toFixed(0), back: P.back, hp: P.hp }; };
      o.read = go({}); o.blind = go({ run: 1 }); o.once = [262, 275, 288, 300, 312, 325, 340].map(c => go({ stop: [[c, 1.5]] })); o.twice = go({ stop: [[280, 1.5], [292, 1.5]] });
      o.warn = SPAN.warn; const ids = L.bridge.strikes.map(s => s[3]); o.rows = new Set(ids).size; const Q = L.bridge; o.away = Q.strikes.every(([, a, b, r]) => [...Q.ropes, ...Q.over].some(q => q[2] !== r && q[0] <= b && q[1] >= a));      // there is another rope at every strike
      newGame(3, null, AT.bridge); show('play'); P.x = (Q.at + 3) * T; P.y = P.py = Q.ropes[0][2] * T; let t = 0; while (!P.back && t < 14) { advance(1 / 60); t += 1 / 60; } o.fell = [t < 14, P.hp]; run(2.5); o.whole = [bridge.st, L.burnt, +Math.floor(P.x / T), Q.ropes.every(q => L.at(q[0], q[2]) === 1), Q.over.every(q => L.at(q[1], q[2]) === 2)];
      o.hz = [30, 60, 144].map(hz => { newGame(3, null, AT.bridge); show('play'); P.x = (Q.at + 1) * T; for (let i = 0; i < 4 * hz; i++) { P.inv = 9; advance(1 / hz); } return bridge.x.toFixed(0); }); return o;
    });
    ok(r.read.st === 'done' && r.read.hits === 0 && r.read.sec >= 20 && r.read.sec <= 30, 'the bridge: whoever leaves the glowing rope is never hit, 20 to 30 s', JSON.stringify(r.read)); ok(r.blind.hits >= 4, 'the bridge: running straight on is no way across', JSON.stringify(r.blind)); ok(r.once.every(q => q.st === 'done' && !q.back) && r.twice.back, 'the bridge forgives one stop of 1.5 s anywhere, not two', JSON.stringify([r.once.map(q => q.hp), r.twice]));
    ok(r.warn >= 0.9 && r.rows >= 4 && r.away, 'the bridge: 0.9 s of warning, and always another rope'); ok(r.fell.join() === 'true,5' && r.whole.join() === 'wait,-1,252,true,true', 'the bridge burns away under him: 1 wax, back to the torch, whole again', JSON.stringify([r.fell, r.whole])); ok(new Set(r.hz).size === 1, 'the fire on the bridge keeps the same pace at 30, 60 and 144 Hz', r.hz.join()); await p.context().close();
  });
  for (const w of [null, 'triple', 'pierce', 'bounce', 'blaze']) for (const n of [0, 2]) jobs.push(async () => {      // from any distance
    const p = await open(), r = await p.evaluate(([w, n]) => { const o = []; for (const at of [0.08, 0.3, 0.5, 0.7, 0.92]) for (const aim of ['level', 'side', 'up', 'her']) for (const e of [0, 0.8]) o.push(camp(w, at, aim, e, n && aim === 'her', n)); return o; }, [w, n]);
    ok(r.every(q => !q.won), `standing at one spot never beats the Brood Mother (${w || 'sparks'}, ${n} friends)`, `${Math.min(...r.map(q => q.left)).toFixed(0)} left at best`); await p.context().close();
  });
  jobs.push(async () => { // the Brood Mother step by step, and the end of the nest
    const p = await open(), r = await p.evaluate(() => {
      const o = { warn: {} }, start = () => { newGame(3, null, AT.mother); show('play'); P.x = (L.mother.x0 + 4.2) * T; run(0.1); }, until = (f, s = 14) => { let t = 0; while (!f() && t < s) { P.inv = 9; advance(1 / 60); t += 1 / 60; } return t; };
      start(); o.bars = L.bars.length; until(() => BM.teach.t > 0.4); o.seen = BM.y - 158 - cam.y > 20 && P.y < cam.y + VIEW_H; o.lesson = o.seen && until(() => BM.teach.t > 0.9 && BM.threads.every(q => q.t < 0)) < 3; until(() => motherFights());
      const spark = (x, y, k = 'spark') => ({ x, y, vx: 0, vy: -600, r: 5, dmg: 1, k, hit: new Set(), l: 1 }), tie = i => { const [a, b, c, d] = threadLine(BM.threads[i]); return [a + (c - a) * 0.3, b + (d - b) * 0.3]; };
      const shell0 = BM.hp; shotAtMother(spark(BM.x, BM.y)); o.shell = shell0 - BM.hp; for (let i = 0; i < 9; i++) shotAtMother(spark(...tie(0))); o.tight = BM.threads[0].hp === MOTHER.thread;
      until(() => BM.st === 'bare'); for (let i = 0; i < MOTHER.thread; i++) shotAtMother(spark(...tie(0))); o.cut = BM.st; until(() => BM.st === 'back'); const h = BM.hp; shotAtMother(spark(BM.x, BM.y)); o.full = h - BM.hp; P.inv = 0; P.x = BM.x; P.hp = 6; run(0.2); o.safe = P.hp;
      o.four = []; for (let i = 1; i < 4; i++) { until(() => BM.st === 'bare', 20); for (let j = 0; j < MOTHER.thread; j++) shotAtMother(spark(...tie(i))); until(() => BM.st === 'back'); } until(() => BM.st === 'climb'); o.four = BM.threads.every(q => q.t < 0);
      let most = 0, least = {}, was = ''; start(); until(() => motherFights()); for (let i = 0; i < 60 * 80; i++) { P.inv = 9; P.hp = 6; if (i > 2400 && BM.phase === 1 && BM.st === 'bare') { BM.st = 'back'; BM.t = 0; hitMother(BM.hp - MOTHER.hp / 2 + 1, BM, true); } advance(1 / 60); most = Math.max(most, foes.filter(e => e.k === 'mite').length); const s = BM.st + BM.act; if (BM.st === 'open') foes = []; if (was !== BM.st) { if (was === 'aim' || was === 'crouch') { const k = (was === 'aim' ? o.act : 'dash') + (o.ph || 1); least[k] = Math.min(least[k] || 9, +o.last.toFixed(2)); } } o.act = BM.act; o.ph = BM.phase; o.last = BM.t; was = BM.st; } o.most = most; o.warn = least;
      start(); until(() => motherFights()); BM.st = 'back'; hitMother(999, BM, true); o.end = BM.st; const lit = [], hp = P.hp; let t = 0, both = 0, n = 0; while (state === 'play' && t < 16) { advance(1 / 60); t += 1 / 60; const m = BM.cocoons.filter(q => q.t >= 0).length; if (m > n + 1) both++; n = m; } o.dawn = [n === BM.cocoons.length, both, P.hp === hp, L.hole, state, +t.toFixed(0)]; o.text = ov.textContent.includes('blue');
      start(); until(() => motherFights()); P.inv = 0; P.hp = 1; P.warp = 0; hurt(1, P.x); run(3); o.again = [BM.st, L.bars.length, L.hole]; return o;
    });
    ok(r.bars === 2 && r.lesson, 'the Brood Mother: a burning thread drops her before the fight begins, in full sight'); ok(r.shell < 0.2 && r.tight && r.cut === 'fall' && r.full === 1 && r.safe === 6 && r.four, 'the Brood Mother: bare threads burn, on her back every spark counts, four threads and then four new ones', JSON.stringify(r));
    ok(Object.keys(r.warn).length === 6 && Object.values(r.warn).every(t => t >= 0.9), 'the Brood Mother: 0.9 s of warning before each attack, in both phases', JSON.stringify(r.warn)); ok(r.most <= 4 && r.most >= 2, 'never more than four mites', r.most);
    ok(r.end === 'die' && r.dawn.slice(0, 5).join() === 'true,0,true,true,clear' && r.text, 'the end: every wrapped candle burns, one by one, and the floor opens', JSON.stringify(r.dawn)); ok(r.again.join() === 'sleep,0,false', 'after a defeat she waits again', r.again.join()); await p.context().close();
  });
  jobs.push(async () => { // what looks alike behaves alike: every cluster of candles on a floor wakes
    const p = await open(), r = await p.evaluate(() => { const d = LEVELS[1]; newGame(1); foes = []; const own = vigils.filter(v => !v.path); for (const v of own) { P.x = P.px = v.x; P.y = v.y; P.warp = 0; P.inv = 9; update(STEP); } run(0.1); return [LEVELS.every(l => l.decor.every(q => q[0] !== 'wax')), d.vigils.length, own.filter(v => v.on || v.k > 0).length]; });
    ok(r[0] && r[1] === 29 && r[2] === 29, 'every candle on the floor of the catacomb wakes when he passes', JSON.stringify(r)); await p.context().close();
  });
  jobs.push(async () => { // the nest: webs, the fire, strands, eggs and mites, her shadow
    const p = await open(); await play(p); const r = await p.evaluate(() => {
      const o = {}, D = LEVELS[3], at = c => { put(3, c); foes = []; P.inv = 0; }, whole = k => [...silk.values()].filter(q => q.k === k && !q.gone && q.t < 0).length;
      newGame(3); o.fill = D.webs.every(([x, y, w, h]) => Array.from({ length: w }, (_, i) => x + i).every(c => L.tile(c, y - 1) === 1 && L.tile(c, y + h) === 1 && Array.from({ length: h }, (_, j) => y + j).every(q => L.tile(c, q) === 0)));
      o.lay = D.strands.every(([x, y, w]) => Array.from({ length: w }, (_, i) => x + i).every(c => L.tile(c, y) === 1 && !L.tile(c, y - 1)));
      // a web is a wall; every relic, a flare and a friend's spark burns it; he is through soon after
      o.wall = []; o.open = {};
      for (const [x, y, , h] of D.webs) { put(3, x - 1.8); foes = []; key('ArrowRight'); run(2); o.wall.push(+((x * T - P.x) / 10).toFixed(1)); key('ArrowRight', false); for (const k of ['', 'triple', 'pierce', 'bounce', 'blaze', 'flare', 'pal']) { put(3, x - 1.6); foes = []; P.y = P.py = (y + h) * T; P.weapon = k in FEEL ? k : null; P.ammo = 99; let t = 0; if (k === 'flare') { key('KeyK'); key('KeyK', false); } else if (k === 'pal') { setPals(1); shots.push({ x: P.x, y: P.y - 14, px: P.x, py: P.y - 14, vx: 500, vy: 0, l: 1, k: 'pal', dmg: 0.5, r: 3, hit: new Set() }); } else key('KeyJ'); key('ArrowRight'); while (P.x < (x + 2.4) * T && t < 6) { advance(1 / 60); t += 1 / 60; } key('KeyJ', false); key('ArrowRight', false); o.open[x + k] = +t.toFixed(1); } }
      // one spark burns the whole tunnel, always in the same time, and him not at all
      o.burn = [30, 60, 144].map(hz => { put(3, 95); P.inv = 0; const n = silk.size - whole('strand'); light(silkCell(98.5 * T, 9.5 * T)); let t = 0; while (fires.length && t < 9) { advance(1 / hz); t += 1 / hz; if (hitStop > 0) hitStop = 0; } return [+t.toFixed(1), [...silk.values()].filter(q => q.c > 96 && q.c < 111 && !q.gone).length, foes.filter(e => e.x > 97 * T && e.x < 111 * T).length].join(); });
      at(104); P.x = 104 * T; light(silkCell(104.5 * T, 9.5 * T)); run(2.5); o.unhurt = P.hp; hurt(6, P.x + 5); run(2.4); o.back = [P.x / T, silk.get(silkKey(104, 9)).gone, L.at(98, 8)].join();
      // a strand: half the speed, the same jump
      const pace = () => { key('ArrowRight'); run(0.45); const v = P.vx; key('ArrowRight', false); return v; }; at(29.4); o.slow = pace() / FEEL.run; at(29.4); silk.get(silkKey(29, 10)).gone = silk.get(silkKey(30, 10)).gone = silk.get(silkKey(31, 10)).gone = true; o.free = pace() / FEEL.run;
      const leap = c => { at(c); const y = P.y; let top = y; key('Space'); for (let i = 0; i < 50; i++) { advance(1 / 60); top = Math.min(top, P.y); } key('Space', false); return y - top; }; o.leap = Math.abs(leap(30.5) - leap(24)) < 1;
      // an egg: shakes for a second, opens; its mites warn and never hop together; broken before, nothing comes
      const egg = () => { at(43); foes = [makeFoe(['egg', 46, 9], 0)]; foes[0].x0 = foes[0].x; }; egg(); let t = 0; while (foes[0].k === 'egg' && t < 4) { advance(1 / 60); if (foes[0].st === 'wind') t += 1 / 60; } o.shake = t; o.mites = foes.map(e => e.k).join(); let w = 0, least = 9, both = 0; const was = new Map(); for (let i = 0; i < 480; i++) { P.inv = 9; advance(1 / 60); if (foes.filter(e => e.st === 'hop').length > 1) both++; for (const e of foes) { const q = was.get(e) || 'idle'; if (q === 'wind' && e.st === 'hop') { least = Math.min(least, e.last); w++; } if (e.st === 'wind') e.last = e.t; was.set(e, e.st); } } o.hop = [w > 2, least >= 0.48, both]; o.home = foes.length === 2 && foes.every(e => e.x >= e.lo && e.x <= e.hi);
      egg(); hitFoe(foes[0], 2, { x: 0, y: 0, vx: 0 }); run(2); o.early = foes.length; egg(); P.x = 40 * T; run(3); o.far = foes[0].st;
      o.far2 = D.foes.filter(f => f[0] === 'egg').every(f => D.torches.every(q => Math.abs(q[0] - f[1]) * T > FOE.egg.sight));      // none opens beside a torch
      // she walks by, once, and does nothing
      at(122.6); key('ArrowRight'); run(0.4); key('ArrowRight', false); o.walk = shade.st; run(6); o.gone = shade.st; o.calm = P.hp;
      // the rock of the Caverns never stays behind in the crypt
      newGame(3); newGame(0); o.brick = !Art.pal.rough && !Art.pal.silk && withPal({ place: 'galleries' }, () => !Art.pal.rough); return o;
    });
    ok(r.fill && r.lay, 'webs fill their passages, strands lie on floor'); ok(r.wall.every(q => q >= 1 && q < 1.2) && Object.values(r.open).every(t => t < 2.6), 'a web stops him, and any spark or flare opens it', JSON.stringify([r.wall, r.open]));
    ok(new Set(r.burn).size === 1 && r.burn[0].endsWith(',0,0'), 'one spark burns the whole tunnel and all in it, the same at 30, 60 and 144 Hz', r.burn.join(' | ')); ok(r.unhurt === 6 && r.back === '94.5,false,1', 'fire never hurts him; after a defeat the webs ahead are whole again', JSON.stringify([r.unhurt, r.back]));
    ok(r.slow > 0.45 && r.slow < 0.55 && r.free > 0.98 && r.leap, 'a strand halves his speed, not his jump', JSON.stringify([r.slow, r.free, r.leap])); ok(r.shake >= 1 && r.mites === 'mite,mite' && r.hop.join() === 'true,true,0' && r.home && r.early === 0 && r.far === 'idle' && r.far2, 'an egg shakes for a second, two mites that warn; broken early, none', JSON.stringify([r.shake, r.mites, r.hop, r.home, r.early, r.far, r.far2]));
    ok(r.walk === 'walk' && r.gone === 'done' && r.calm === 6, 'her shadow walks by and does nothing', JSON.stringify([r.walk, r.gone, r.calm])); ok(r.brick, 'the rock of the Caverns never stays behind in the crypt'); await p.context().close();
  });
  jobs.push(async () => { // the Caverns: mushrooms, the Wax Blob, the Gloom
    const p = await open({ live: true }), r = await p.evaluate(() => {
      window.requestAnimationFrame = () => 0; const o = { up: [], stuck: [] }, go = (s, h = 60) => { for (let i = 0; i < Math.round(s * h); i++) advance(1 / h); }, press = (c, on = true) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true, cancelable: true }));
      const draw0 = draw; window.draw = () => {}; newGame(2); show('play'); foes = [];
      // always the same height: from any drop, with or without Jump held, at 30 or 144 pictures a second; and he can always walk away
      for (const m of shrooms) for (const [off, drop, held, hz] of [[0, 45, false, 60], [-38, 60, true, 60], [38, 150, false, 144], [20, 90, true, 30]]) {
        lift.st = m.y > lift.low * T ? 'done' : 'wait'; resetLift();
        P.x = P.px = m.x + off; P.y = m.y - drop; P.vx = 0; P.vy = 0; P.ground = false; P.warp = 0; P.inv = 9; P.hp = 6; if (held) press('Space'); P.coy = P.buf = 0; let top = 1e9, n = 0; while (n++ < 400) { const was = P.vy; advance(1 / hz); top = Math.min(top, P.y); if (was < 0 && P.vy >= 0 && P.y < m.y - 180) break; } press('Space', false); o.up.push(Math.round((m.y - top) / T * 10) / 10);
        press('KeyA'); go(1.6, hz); press('KeyA', false); go(1.2, hz); if (Math.abs(P.x - m.x) < 60 && P.ground === false) o.stuck.push(m.x / T | 0); foes = [];
      }
      const m = shrooms[0]; P.x = m.x - 100; P.y = m.y; P.vx = P.vy = 0; P.ground = true; P.warp = 0; moveCam(1); press('KeyD'); go(0.9); press('KeyD', false); o.past = P.x > m.x + 40 && P.y === m.y;      // on foot he runs past the stem
      // the blob
      const field = f => { put(2, 32); foes = f.map((q, i) => makeFoe(q, i)); foes.forEach(e => { e.x0 = e.x; }); P.inv = 0; }; field([['blob', 36, 7]]); const b = foes[0]; b.cool = 0; let warn = 0, x0 = b.x; while (b.st !== 'hop' && warn < 3) { advance(1 / 60); if (b.st === 'wind') warn += 1 / 60; } o.warn = warn; go(0.7); o.near = b.x < x0 - 60; hitFoe(b, 9, { x: b.x, y: b.y, vx: 0 }); go(0.12); o.two = foes.map(e => [e.small, e.hp]).join(';'); P.inv = 99; let both = 0; for (let i = 0; i < 600; i++) { advance(1 / 60); if (foes.filter(e => e.st === 'hop').length > 1) both++; } o.both = both; o.home = foes.every(e => e.x >= e.lo && e.x <= e.hi);
      for (const e of [...foes]) hitFoe(e, 9, { x: e.x, y: e.y, vx: 0 }); go(0.15); o.none = foes.length;
      field([['blob', 36, 7]]); blast({ x: 36.5 * T, y: 6.6 * T }, 6.6 * T); go(0.1); o.flare = foes.length;      // the blow that splits it spares the halves
      // the gloom
      field([['gloom', 38, 7]]); const g = foes[0]; go(1); o.slow = Math.abs(g.x - g.px) / STEP < FEEL.run * 0.4; window.draw = draw0; const dark = () => { draw(1); const k = px(), d = lx.getImageData((g.x - cam.x) / 2 | 0, (g.y - 60 - cam.y) / 2 | 0, 1, 1).data[3]; return d; }; P.x = g.x - 80; o.dim = dark(); foes = []; o.lit = dark(); foes = [g];
      const F = Art.foeSigns, said = []; let after = false; const D = darkness; darkness = (...a) => { D(...a); after = true; }; Art.foeSigns = (...a) => { said.push(after); F(...a); }; after = false; draw(1); darkness = D; Art.foeSigns = F; o.signs = said.length && said.every(q => q);
      g.x = P.x + 260; glows.push({ x: g.x - 150, y: g.y, l: 5 }); go(0.05); o.gone = foes.length; field([['gloom', 34, 7]]); foes[0].x = P.x + 4; foes[0].y = P.y - 20; go(0.1); const hp = P.hp; go(1.2); o.bite = [hp, P.hp, Math.abs(foes[0].x - P.x) > 60];
      o.edge = LEVELS[2].foes.filter(f => f[0] === 'blob' || f[0] === 'gloom').map(f => { const e = makeFoe(f, 0); return [e.lo, e.hi].every(x => [f[2] - 1, f[2], f[2] + 1].some(r => L.at(Math.floor(x / T), r))); }).every(q => q); return o;
    });
    ok(new Set(r.up).size <= 2 && Math.min(...r.up) >= 5.5 && Math.max(...r.up) <= 6, 'every mushroom throws him to the same height', [...new Set(r.up)].join(' ')); ok(!r.stuck.length && r.past, 'he is never stuck on a mushroom, and walks past the stem', JSON.stringify([r.stuck, r.past]));
    ok(r.warn >= 0.5 && r.near && r.two === 'true,2;true,2' && !r.both && r.home && !r.none, 'the Wax Blob warns, hops to him, and becomes two that never hop together', JSON.stringify([r.warn, r.near, r.two, r.both, r.home, r.none])); ok(r.flare === 2, 'a flare splits a blob and spares the halves', r.flare);
    ok(r.slow && r.dim > r.lit + 40 && r.signs, 'a Gloom is slow and swallows light, warnings stay above it', JSON.stringify([r.slow, r.dim, r.lit, r.signs])); ok(!r.gone && r.bite[0] - r.bite[1] === 0 && r.bite[2] && r.edge, 'a flare dissolves it at once; after one bite it backs away; new foes keep to their ground', JSON.stringify([r.gone, r.bite, r.edge])); await p.context().close();
  });
  jobs.push(async () => { // relics last about 12 seconds; every place, the chase and both bosses have music of their own
    const p = await open(), r = await p.evaluate(async src => {
      const o = { sec: {}, song: {} }; for (const k of ['triple', 'pierce', 'bounce', 'blaze']) { newGame(1, null, before(1, 153)); show('play'); foes = []; ambushes = []; take(k); key('KeyJ'); let t = 0; while (P.weapon && t < 30) { advance(1 / 60); t += 1 / 60; } key('KeyJ', false); o.sec[k] = +t.toFixed(1); }
      const at = (s, c) => { put(s, c); return songNow(); }; o.song = [at(0, 40), at(0, 200), at(1, 20), at(1, 62), at(1, 130), at(1, AT.warden), at(2, 20), at(3, 60)]; newGame(0, null, AT.snuffer); show('play'); P.x = (AT.snuffer + 10) * T; run(0.1); o.song.push(songNow()); newGame(1, null, AT.chase); show('play'); P.x = (AT.x0 + 0.6) * T; run(0.1); o.song.push(songNow()); newGame(1, null, AT.warden); show('play'); P.x = (LEVELS[1].boss.wake + 1) * T; run(0.1); o.song.push(songNow()); newGame(2, null, AT.blob); show('play'); P.x = (AT.blob + 8) * T; run(0.1); o.song.push(songNow()); newGame(3, null, AT.bridge); show('play'); P.x = (L.bridge.at + 0.6) * T; run(0.1); o.song.push(songNow()); enter('mother'); run(0.1); o.song.push(songNow()); newGame(0); descend(); o.song.push(songNow());
      // play each one without a speaker
      const hear = async st => { const sr = 11025, sec = 16, off = new OfflineAudioContext(1, sr * sec, sr); let tick; const w = { AudioContext: function () { return off; } }; new Function('window', 'setInterval', 'setTimeout', src)(w, f => { tick = f; return 1; }, () => 0); w.Sound.init(); w.Sound.music.set({ on: true, danger: 0, ...st }); tick(); for (let t = 0.1; t < sec - 0.1; t += 0.1) off.suspend(t).then(() => { tick(); off.resume(); }); const d = (await off.startRendering()).getChannelData(0); let s = 0, m = 0; for (let i = sr * 3; i < d.length; i++) { s += d[i] * d[i]; m = Math.max(m, Math.abs(d[i])); } return [20 * Math.log10(Math.sqrt(s / (d.length - sr * 3))), m, w.Sound.music.now]; };
      o.hear = {}; for (const k in Sound.music.themes) for (const fight of [false, true]) o.hear[k + fight] = await hear({ theme: k, combat: fight, fury: fight && Sound.music.themes[k].quick });
      o.bars = Object.values(Sound.music.themes).every(t => t.prog.length === t.notes.length && t.notes.every(b => !b.length || b.reduce((a, n) => a + n[2], 0) === t.bar) && ['low', 'k', 's', 'h', 'w'].every(q => !t[q] || t[q].length % t.bar === 0)); o.tunes = new Set(Object.values(Sound.music.themes).map(t => t.mel.join())).size; return o;
    }, fs.readFileSync(path.join(ROOT, 'js/audio.js'), 'utf8'));
    ok(Object.values(r.sec).every(s => s > 11 && s < 13), 'a relic lasts about 12 seconds of fire', JSON.stringify(r.sec)); ok(r.song.join() === 'chapel,galleries,catacomb,flooded,catacomb,hall,caverns,nest,snuffer,chase,warden,blob,brood,brood,catacomb', 'music: every place, the chase, the bridge and all four bosses have their own', r.song.join(' '));
    const h = Object.entries(r.hear); ok(r.bars && r.tunes === 12 && h.every(([k, q]) => q[1] < 0.6 && q[0] > -44 && q[0] < -26 && k.startsWith(q[2])), 'music: twelve tunes, all bars full, none too loud, too quiet or broken', h.map(([k, q]) => k.replace('false', '').replace('true', '!') + ' ' + q[0].toFixed(0)).join(' ')); await p.context().close();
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
    ok(!r.freed && r.friend === 1 && r.weapon === 'triple' && r.ammo === 85, 'a freed candle gives its relic', JSON.stringify([r.freed, r.friend, r.weapon, r.ammo]));
    ok(r.fan === 3 && r.used === 84, 'Triple Spark throws three for one', JSON.stringify([r.fan, r.used])); ok(r.pierced.every(h => h === 2), 'Piercing Flame goes through all of them', r.pierced.join(' ')); ok(r.spent === null, 'a spent relic returns you to sparks');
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
    const shown = () => p.evaluate(() => Input.touchy && document.getElementById('bFire').offsetWidth > 0), seen = []; await p.keyboard.press('KeyA'); seen.push(await shown()); await p.touchscreen.tap(o.width / 2, o.height / 2); seen.push(await shown());
    ok(seen.join() === 'false,true', n + ': a key hides the buttons, a finger brings them back', seen.join());
    await p.context().close();
  });
  /* ---------- gamepad ---------- */
  jobs.push(async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      const o = {}, G_ = { index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; let there = true, t = 0; navigator.getGamepads = () => there ? [null, G_] : [null];
      const go = sec => { for (let i = 0; i < Math.round(sec * 60); i++) { t += 1000 / 60; Input.poll(t); advance(1 / 60); } }, press = (i, v = true) => { G_.buttons[i] = { pressed: v, value: +v }; }, tap = i => { press(i); go(0.05); press(i, false); go(0.05); }, stick = (x, y) => { G_.axes[0] = x; G_.axes[1] = y; };
      const lit = () => document.activeElement.textContent;
      G_.index = 1; press(0); go(0.1); o.plugged = state; press(0, false); go(0.1); stick(0, 1); go(0.1); o.under = lit(); go(0.2); o.once = lit() === o.under; stick(0, 0); go(0.1); stick(0, -1); go(0.1); o.above = lit(); stick(0, 0); go(0.05); o.pad = document.body.classList.contains('pad') && !document.body.classList.contains('touch');
      o.keys = getComputedStyle(document.querySelector('.keyline.forpad')).display !== 'none' && getComputedStyle(document.querySelector('.keyline:not(.forpad)')).display === 'none';
      tap(0); o.play = state; o.noJump = P.ground; foes = []; urns = []; cages = []; go(0.3);
      let x0 = P.x; stick(0.2, 0.1); go(0.3); o.rest = P.x === x0; stick(1, 0.1); go(0.4); o.ran = P.x - x0; o.flat = P.ay; stick(0.7, -0.7); go(0.05); o.diag = P.ax > 0 && P.ay < 0; stick(0, 0); go(0.3);
      x0 = P.x; press(14); go(0.2); o.cross = P.x < x0; press(14, false); go(0.2); press(0); go(0.05); o.jump = P.vy < 0; press(0, false); go(1); shots = []; G_.buttons[7] = { pressed: false, value: 0.8 }; go(0.3); o.trigger = shots.length; press(7, false); go(1.2); o.quiet = shots.length; tap(1); o.flare = P.flares;
      tap(9); o.pause = state; o.row = lit(); stick(1, 0); go(0.05); o.right = lit(); stick(0, 0); go(0.05); tap(1); o.back = state; tap(9); tap(9); o.start = state; there = false; go(0.1); o.lost = state; there = true; go(0.1); tap(9);
      o.hints = LEVELS.flatMap(l => l.hints).map(h => padHint(h[2])).filter(h => /\{(A|D|W|S|J|K|Space|left|right|up|down)\}/.test(h)); key('KeyD'); o.keyboard = !Input.padded; key('KeyD', false); go(0.05); newGame(0); show('play'); descend(); tap(0); o.skip = state + stage + (P.ground ? '' : ' hopped'); return o;
    });
    ok(r.plugged === 'title' && r.under !== 'Play' && r.once && r.above === 'Play' && r.pad && r.keys && r.play === 'play' && r.noJump, 'gamepad: the menu is walked with the stick, and A chooses', JSON.stringify([r.plugged, r.under, r.above, r.play]));
    ok(r.rest && r.ran > 50 && r.flat === 0 && r.diag && r.cross && r.jump && r.trigger > 1 && !r.quiet && r.flare === 9, 'gamepad: run, aim, jump, sparks, flare', JSON.stringify([r.ran, r.trigger, r.flare]));
    ok(r.pause === 'pause' && r.row === 'Resume' && r.right !== 'Resume' && r.back === 'play' && r.start === 'play' && r.lost === 'pause', 'gamepad: Start pauses, B goes back, and pulling the cable pauses', JSON.stringify([r.row, r.right, r.back, r.lost]));
    ok(!r.hints.length && r.keyboard && r.skip === 'play1', 'gamepad: advice shows its buttons, a key brings the keys back, a button skips the way down', JSON.stringify([r.hints, r.keyboard, r.skip])); await p.context().close();
  });
  /* ---------- hard mode ---------- */
  jobs.push(async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      const o = {}, all = () => JSON.stringify(hardTables()), was = (setHard(false), all()); o.missing = [];
      const walk = (h, t, n) => { for (const k in h) if (!(k in t)) o.missing.push(n + k); else if (typeof h[k] === 'object') walk(h[k], t[k], n + k + '.'); }; walk(HARD, hardTables(), '');
      setHard(true); o.differs = all() !== was; o.health = [WARDEN.hp, SNUFFER.hp, GREAT_HP, MOTHER.hp].join();
      o.warn = Math.min(WARDEN.heat.warn, WARDEN.stoneWarn, ...[1, 2].flatMap(i => [WARDEN[i].slam, WARDEN[i].quake, SNUFFER[i].leap, SNUFFER[i].dash, MOTHER[i].fan, MOTHER[i].dash, MOTHER[i].brood]), ...[1, 2, 3].flatMap(i => [GREAT[i].crouch, GREAT[i].swell]));
      setHard(false); o.back = all() === was; o.health += ' ' + [WARDEN.hp, SNUFFER.hp, GREAT_HP, MOTHER.hp].join();
      showTitle(); o.off = document.querySelector('[data-a=hard]').textContent; document.querySelector('[data-a=hard]').click(); o.on = document.querySelector('[data-a=hard]').textContent; o.focus = document.activeElement.dataset.a;
      Save.set('flames', { 'crypt-a': 1 }); Save.set('mark', { stage: 1, torch: 0, t: 5, deaths: 0, flares: 10, gone: [] }); newGame(0); show('play'); o.banner = banner.d; foes = []; P.hp = 2; P.x = torches[0].x; P.y = torches[0].y; run(0.2); o.wax = P.hp; o.marks = [Save.get('mark').stage, Save.get('hardMark').torch === L.torches[0][0]].join();
      cages = []; clearStage(); o.flames = JSON.stringify(Save.get('flames')); showTitle(); goOn(); o.on2 = hard && stage === 1; document.querySelector('[data-a=hard]') || showTitle(); document.querySelector('[data-a=hard]').click(); o.main = document.querySelector('.main').textContent; o.end = hard;
      localStorage.setItem('candlecryptrun.save.v1', JSON.stringify({ map: 4, stage: 3, wins: 2 })); Save.load(); o.old = Save.get('hard'); localStorage.setItem('candlecryptrun.save.v1', JSON.stringify({ map: 3, stage: 2, wins: 1 })); Save.load(); o.older = Save.get('hard');
      newGame(3); show('play'); clearStage(); o.opens = Save.get('hard') && /Hard mode is open/.test(ov.textContent); newGame(3); show('play'); clearStage(); o.again = /Hard mode is open/.test(ov.textContent); return o;
    });
    ok(!r.missing.length && r.differs && r.back && r.health.split(' ')[0] === r.health.split(' ')[1] && r.warn >= 0.9, 'hard mode: every number has its place, no boss has more health, every warning is 0.9 s or more, and all of it goes back', JSON.stringify([r.missing, r.health, r.warn]));
    ok(/off/.test(r.off) && /on/.test(r.on) && r.focus === 'hard' && /Hard/.test(r.banner) && r.wax === 3 && r.marks === '1,true' && r.flames === '{"crypt-a":1,"crypt-a!":3}' && r.on2 && /Stage 2/.test(r.main) && !r.end, 'hard mode: one wax from a torch, flames and bookmark of its own', JSON.stringify(r));
    ok(r.old === true && !r.older && r.opens && !r.again, 'hard mode opens for whoever has finished the game', JSON.stringify([r.old, r.older, r.opens])); await p.context().close();
  });
  for (const who of ['warden', 'snuffer', 'blob', 'mother']) jobs.unshift(async () => {
    const p = await open(); await play(p);
    const r = await p.evaluate(who => { setHard(true); const o = { won: [], blind: 0, n: 0 }; for (const wp of [null, 'pierce', 'blaze']) for (const react of [0.15, 0.3]) o.won.push(fight(who, 'near', wp, react)); for (const wp of [null, 'triple', 'pierce', 'bounce', 'blaze']) for (const every of [0, 0.6, 1.1]) for (const n of [0, 2]) { o.n++; if (blind(who, wp, 0, 1, every, 1, n).won) o.blind++; } return o; }, who);
    ok(r.won.every(q => q.won), `hard mode, ${who}: beaten by whoever dodges`, r.won.map(q => q.sec + ' s/' + q.hits.length).join(' ')); ok(!r.blind, `hard mode, ${who}: blind play never wins`, `${r.blind} of ${r.n}`); await p.context().close();
  });
  for (const n of [0, 1, 2, 3]) jobs.unshift(async () => {
    const p = await open(); await play(p); const r = await p.evaluate(n => { setHard(true); newGame(n); show('play'); return playStage(CLIMBS[n]); }, n);
    ok(r.state === 'clear' && r.deaths <= n + 2, `hard mode, stage ${n + 1}: a bot reaches the end`, `${r.runT.toFixed(0)} s, ${r.hits.length} hits, flame lost ${r.deaths}`); await p.context().close();
  });
  jobs.push(async () => { // the package for itch.io, played from its own folder
    const cp = require('child_process'), dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'itch-')), zip = path.join(dir, 'a.zip'); cp.execFileSync('python3', [path.join(ROOT, 'tools/make_itch_zip.py'), '--out', zip]); cp.execFileSync('python3', ['-m', 'zipfile', '-e', zip, dir]);
    const top = fs.readdirSync(dir).sort().join(' '), c = await br.newContext({ viewport: { width: 960, height: 540 } }), p = await c.newPage(), bad = []; p.on('pageerror', e => bad.push(String(e))); await p.goto('file://' + dir + '/index.html'); await p.waitForTimeout(500);
    const r = await p.evaluate(() => [document.querySelectorAll('#ov [data-x],[data-a=hard]').length, ALL_STAGES]); await p.click('.main'); await p.waitForTimeout(500); const st = await p.evaluate(() => state);
    ok(top === 'a.zip css fonts index.html js' && !r[0] && r[1] === false && st === 'play' && !bad.length && fs.statSync(zip).size < 5e6, 'the itch.io package holds only the game, starts, and has no test buttons', `${top} · ${Math.round(fs.statSync(zip).size / 1024)} KB ${bad.join(' ')}`); await c.close(); fs.rmSync(dir, { recursive: true });
  });
  /* ---------- smoothness ---------- */
  // The real picture, 60 times a second, on a tiny screen as wide as the widest phone. SPARE = 0 is the slowest device: one step of one piece in each picture
  for (const n of [0, 1, 2, 3]) jobs.unshift(async () => {
    const p = await open({ viewport: { width: 200, height: 90 }, live: true, stopped: true });
    const r = await p.evaluate(n => {
      Sound.init = Sound.play = Sound.hiss = () => {}; SPARE = 0; show('title'); newGame(n); show('play'); while (coldStep(cam.x, cam.y)); cold = false;
      const o = { late: [], most: 0, held: 0, first: 0, n: 0, idle: 0 }, real = window.draw, step = window.advance; let back = 0;
      window.draw = a => { const was = made; real(a); const k = made - was; if (P.warp > 0) back = 2; else back--; if (k && back < 0) { if (o.n === 0) o.first = k; o.most = Math.max(o.most, k); o.late.push(`${(P.x / T).toFixed(0)}:${k}`); } o.n++; };
      window.advance = dt => { step(dt); if (state === 'play') { const was = made; paintAhead(); if (made - was > 1) o.held = 99; o.held = Math.max(o.held, slices.size); } };
      const q = playStage(CLIMBS[n]); o.state = q.state; o.made = made; return o;
    }, n);
    ok(r.state === 'clear' && !r.first && r.most <= 1 && r.n > 5000, `stage ${n + 1}: no picture paints more than one new piece, and the first paints none`, `${r.n} pictures, ${r.made} pieces, ${r.late.length} painted late: ${r.late.slice(0, 12).join(' ')}`);
    ok(r.held <= 34 && r.made < 900, `stage ${n + 1}: no piece is thrown away while it is still needed`, `${r.held} kept at most`); await p.context().close();
  });
  jobs.push(async () => { // the first picture is ready before he may move
    const p = await open({ live: true, stopped: true });
    const r = await p.evaluate(() => {
      Sound.init = Sound.play = Sound.hiss = () => {}; let t = 1000; const go = n => { for (let i = 0; i < n; i++) frame(t += 1000 / 60); }, o = { next: [], cold: [] };
      const begin = f => { f(); const was = made; let dark = 0; while (cold && dark < 200) { go(1); if (cold) dark++; } o.moved = o.moved || (dark && runT > 0.05); return [made - was, dark]; };
      go(60); o.title = begin(() => document.querySelector('.main').click())[0];
      for (const s of [0, 1, 2]) { newGame(s); show('play'); clearStage(); go(60); descend(); go(30); o.next.push(begin(arrive)[0]); }
      newGame(2, null, AT.blob); show('play'); go(5); prepare(3, 0); const m = LEVELS[3].torches.at(-1)[0]; Save.set('mark', { stage: 3, torch: m, t: 5, deaths: 0, flares: 10, gone: [] }); showTitle(); go(60); o.mark = begin(() => document.querySelector('.main').click())[0];
      newGame(1); show('play'); const [n] = begin(() => { newGame(2); show('play'); }); o.jump = n; o.ends = !cold; dispatchEvent(new Event('resize')); go(3); o.resized = state === 'play'; return o;
    });
    ok(r.title <= 1 && r.next.every(n => n <= 1) && r.mark <= 2, 'the title, the result and the way down get the first picture ready', JSON.stringify(r)); ok(r.jump > 5 && r.ends && !r.moved && r.resized, 'what is still missing is painted before the stage starts to move', JSON.stringify([r.jump, r.ends])); await p.context().close();
  });
  if (process.env.ONLY) { const w = new RegExp(process.env.ONLY); jobs.splice(0, jobs.length, ...jobs.filter(j => w.test(String(j)))); }      // ONLY='first picture' runs the tests whose text matches
  const todo = [...jobs], worker = async () => { while (todo.length) await todo.shift()().catch(e => ok(false, String(e))); };   // a few at a time: more pages than that only wait for each other
  await Promise.all(Array.from({ length: Math.max(4, require('os').cpus().length * 2) }, worker));
  ok(!problems.length, 'no errors, no external requests', problems.join(' | '));
  await br.close(); srv.close(); console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})();
