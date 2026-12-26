// Takes the pictures for the itch.io page out of the game itself:   node tools/make_itch_pictures.js   ->  itch/
// cover.png (1260 x 1000, shown at 630 x 500) and seven screenshots (1280 x 720). Needs Playwright with Chromium, like the tests.
// The players of tests/bots.js walk to each moment, so nothing in the pictures is staged beyond the game.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.dirname(__dirname), OUT = path.join(ROOT, 'itch'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, q.url === '/' ? 'index.html' : q.url), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(q.url === '/' ? '.html' : q.url)] || (q.url === '/' ? 'text/html' : 'text/plain') }); r.end(b); }));
// stage, torch to start from, until when
const SHOTS = {
  '1-chapel': [0, 0, () => P.x / T > 81.8 && shots.length > 2],
  '2-great-snuffer': [0, 339, () => G.phase === 2 && G.st === 'crouch' && G.t > 0.65 && Math.abs(G.x - P.x) > 100],
  '3-chase': [1, 'chase', () => chasing() && P.x / T > L.chase.x0 + 45 && !P.ground],
  '4-warden': [1, 'warden', () => W.phase === 2 && W.st === 'fall'],
  '5-caverns': [2, 0, () => P.x / T > 182 && !P.ground && shots.length > 1],
  '6-bridge': [3, 'bridge', () => bridging() && bridge.n >= 5 && bridge.list.some(s => s.t > 1)],
  '7-brood-mother': [3, 'mother', () => BM.st === 'aim' && BM.act === 'fan' && BM.t > 0.8]
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`, br = await chromium.launch(), only = process.argv.slice(2);
  const page = async (width, height, k) => { const p = await (await br.newContext({ viewport: { width, height }, deviceScaleFactor: k })).newPage(); p.on('pageerror', e => { console.log(String(e)); process.exitCode = 1; });
    await p.addInitScript(() => { window.requestAnimationFrame = () => 0; window.key = (code, on = true) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); }); await p.goto(url); await p.addScriptTag({ path: path.join(ROOT, 'tests/bots.js') }); await p.evaluate(() => document.fonts.ready); return p; };
  const jobs = Object.entries(SHOTS).filter(([n]) => !only.length || only.includes(n)).map(([n, [stage, from, until]]) => async () => {
    const p = await page(1280, 720, 1);
    const got = await p.evaluate(([stage, from, until]) => {
      const paint = window.draw; window.draw = () => {}; Sound.setMuted(true); newGame(stage, null, typeof from === 'string' ? AT[from] : from); show('play'); const f = eval('(' + until + ')'); let t = 0;
      playStage(CLIMBS[stage], { until: () => { if (P.hp < 3) P.hp = 5; return ++t > 60 && P.inv <= 0 && P.warp <= 0 && f(); } }); window.draw = paint; banner = null; hint = null; for (let i = 0; i < 30; i++) paintAhead(); draw(1); return [state, +(P.x / T).toFixed(1)];
    }, [stage, from, String(until)]);
    await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log(n, got.join(' ')); await p.context().close();
  });
  if (!only.length || only.includes('cover')) jobs.push(async () => {
    const p = await page(630, 500, 2);
    await p.addStyleTag({ content: '#ov.title{left:43%;padding:0 14px 40px 0}#ov.title>*:not(h1){display:none}#ov.title h1{font-size:92px;line-height:.86}#ov.title h1 span{font-size:.72em}' });
    await p.evaluate(() => { document.querySelector('h1').innerHTML = 'Candle<br>Crypt<span>Run</span>'; document.activeElement.blur(); for (let i = 0; i < 40; i++) advance(1 / 60); }); await p.screenshot({ path: path.join(OUT, 'cover.png') }); console.log('cover'); await p.context().close();
  });
  await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await jobs.shift()(); })); await br.close(); srv.close();
})();
