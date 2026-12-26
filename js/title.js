/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The picture behind the title: the last candle before the dying sun, at the top of the broken stairs, and what waits below.
 * It fills the whole window. Sideways he stands on the left and the menu is on the right; upright he stands above the menu.
 * The still part is painted once; only the sun, the ash, the eyes and Candle move.
 */
(function () {
  'use strict';
  const { T, hash, circ, ell, bricks } = Art, poly = (c, pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };
  /* sizes in units: the window is 432 high sideways, 432 wide upright */
  function plan(w, h) {
    const up = h > w, k = up ? w / 432 : h / 432, W = w / k, H = h / k;
    return up ? { up, k, W, H, x: W * 0.42, y: H * 0.36, z: Math.min(2.7, H / 330), edge: W * 0.66, step: 44 } : { up, k, W, H, x: W * 0.25, y: 336, z: 3, edge: W * 0.36, step: 46 };
  }
  function still(c, p) {
    const { W, H, x, y, edge, step } = p, sy = y - 118;
    const g = c.createLinearGradient(0, 0, 0, y + 20); g.addColorStop(0, '#1d0f1c'); g.addColorStop(0.35, '#4a1f29'); g.addColorStop(0.75, '#98452c'); g.addColorStop(1, '#5a2526'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    circ(c, x, sy, 150, 'rgba(255,110,60,.10)'); circ(c, x, sy, 124, 'rgba(255,110,60,.13)'); circ(c, x, sy, 98, '#c9472c'); circ(c, x + 7, sy + 7, 86, '#b03a28');
    for (const [a, b, w, h] of [[-130, -44, 130, 6], [96, -66, 120, 5], [30, 34, 150, 6], [-90, 62, 110, 5], [190, 10, 120, 6]]) ell(c, x + a, sy + b, w, h, 'rgba(58,22,34,.6)');
    // the crypt far away
    for (let i = 0; i * 30 < W; i++) { const h = 26 + hash(i, 5) * 58; c.fillStyle = '#2a1420'; c.fillRect(i * 30, y - h, 31, h + 60); if (hash(i, 6) < 0.34) poly(c, [[i * 30, y - h + 1], [i * 30 + 15, y - h - 32], [i * 30 + 30, y - h + 1]], '#2a1420'); }
    // the wall of the chapel: whole on the far side, broken open around the sun
    const wall = (x0, f) => { c.save(); c.beginPath(); for (let r = 0; r * 16 < H; r++) { const [a, b] = f(r * 16, r); if (b > a) c.rect(a, r * 16, b - a, 16); } c.clip(); c.fillStyle = Art.pal.bg; c.fillRect(0, 0, W, H); bricks(c, x0, 0, W, H, -2); c.restore(); };
    const jag = (r, s) => Math.floor(hash(r, s) * 3) * 16, half = v => Math.sqrt(Math.max(0, 1 - ((sy - v) / (sy + 40)) ** 2));     // an arch around the sun
    const open = (v, r) => [x - 176 * (v < sy ? half(v) : 1) - jag(r, 3), x + (p.up ? 168 : 196) * (v < sy ? half(v) : 1) + jag(r, 4)];
    const dark = (f, col) => { c.fillStyle = col; for (let r = 0; r * 16 < H; r++) { const [a, b] = f(r * 16, r); if (b > a) c.fillRect(a, r * 16, b - a, 16); } };
    dark((v, r) => [0, open(v, r)[0] + 7], '#0d070d'); dark((v, r) => [open(v, r)[1] - 7, W], '#0d070d'); wall(0, (v, r) => [0, open(v, r)[0]]); wall(0, (v, r) => [open(v, r)[1], W]);
    // the stairs go down into the dark
    const steps = []; for (let i = 0, a = edge, b = y; a < W + step && b < H; i++, a += step, b += 26) steps.push([a, b + 26]);
    c.save(); c.beginPath(); c.rect(0, y, edge, H - y); for (const [a, b] of steps) c.rect(a, b, step + 1, H - b); c.clip(); c.fillStyle = Art.pal.bg; c.fillRect(0, y, W, H); bricks(c, 0, y - 8, W, H - y + 8, 13); c.restore();
    const lip = (a, b, w, u) => { c.fillStyle = `hsl(312,9%,${40 - u * 26}%)`; c.fillRect(a, b, w, 8); c.fillStyle = `rgba(255,214,200,${0.35 * (1 - u)})`; c.fillRect(a, b, w, 2); };
    lip(0, y, edge, 0); steps.forEach(([a, b], i) => lip(a, b, step, Math.min(1, 0.15 + i * 0.12)));
    for (let i = 0; i < 9; i++) { const a = hash(i, 8) * (edge - 20), l = 6 + hash(i, 9) * 16; c.fillStyle = '#c9b491'; Art.rr(c, a, y, 6, l, 3); c.fill(); }      // old wax over the edge
    // darkness: from the right (or from below), where the menu is
    const d = p.up ? c.createLinearGradient(0, y + 6, 0, y + 150) : c.createLinearGradient(edge - 40, 0, W * 0.62, 0); d.addColorStop(0, 'rgba(8,4,10,0)'); d.addColorStop(1, 'rgba(8,4,10,.86)'); c.fillStyle = d; c.fillRect(0, 0, W, H);
    const v = c.createLinearGradient(0, y, 0, y + 110); v.addColorStop(0, 'rgba(8,4,10,0)'); v.addColorStop(1, 'rgba(8,4,10,.8)'); c.fillStyle = v; c.fillRect(0, y, W, H - y);
  }
  const EYES = [['skull', 1.5, 0.62], ['bat', 1.0, -0.9], ['spider', 4.7, 0.2], ['charger', 6.6, 0.55]].map(([k, u, v], i) => ({ k, u, v, r: 14, face: -1, hot: 0, st: 'idle', clock: i, hx: 0, hy: 0 }));
  let pic = null, key = '';
  Art.titleScene = (c, w, h, dpr, now) => {
    const p = plan(w, h), k = p.k * dpr, { W, H, x, y, z } = p, id = [w, h, dpr].join();
    if (key !== id) { key = id; pic = document.createElement('canvas'); pic.width = Math.ceil(w * dpr); pic.height = Math.ceil(h * dpr); const q = pic.getContext('2d'); q.scale(k, k); withPal({ place: 'chapel' }, () => still(q, p)); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(pic, 0, 0); c.setTransform(k, 0, 0, k, 0, 0);
    // they wait on the stairs, and sometimes close their eyes
    EYES.forEach((e, i) => { const t = (now + i * 1.7) % 6.5; if (t > 5.9) return; const s = Math.floor(e.u), ex = p.edge + (e.u + 0.2) * p.step, ey = y + (s + 1) * 26 - 24 - (e.v < 0 ? 128 : 0); if (ex > W - 10) return; c.save(); c.globalAlpha = Math.min(1, t * 3); c.translate(ex, ey + Math.sin(now * 1.3 + i) * (e.v < 0 ? 5 : 1)); c.scale(1.25, 1.25); Art.foeDark(c, e, 0, 0, now); c.restore(); });
    // his light on the stone and on the dark
    const f = 1 + 0.04 * Math.sin(now * 9) + 0.02 * Math.sin(now * 23), g = c.createRadialGradient(x, y - 60, 10, x, y - 60, 230 * f); g.addColorStop(0, 'rgba(255,170,70,.34)'); g.addColorStop(0.5, 'rgba(255,130,50,.12)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - 250, y - 310, 500, 500); c.globalCompositeOperation = 'source-over';
    const look = Math.sin(now * 0.45) > -0.4 ? 1 : -0.6;                          // he looks down the stairs, and now and then back
    c.save(); c.translate(x, y); c.scale(z, z); Art.candle(c, { x: 0, y: 0, face: 1, ax: look, ay: look > 0 ? 0.35 : 0, run: 0, step: 0, air: false, squash: Math.sin(now * 1.6) * 0.02, lean: Math.sin(now * 0.9) * 0.22 - 0.12, crouch: 0, recoil: 0, room: 999, now }); c.restore();
    c.fillStyle = '#b9a39c'; for (let i = 0; i < 44; i++) { const s = 1.4 + hash(i, 2) * 2.2; c.globalAlpha = 0.2 + hash(i, 3) * 0.4; c.fillRect((hash(i, 4) * W + Math.sin(now * 0.7 + i) * 16 + now * 5) % W, (hash(i, 5) * H + now * (14 + hash(i, 1) * 18)) % H, s, s); } c.globalAlpha = 1;
  };

  /* three wicks in one piece of wax. lit: how far each flame has caught, 0..1 */
  Art.rank = (c, x, y, lit, now, blue) => {
    ell(c, x, y, 52, 6, '#988a70'); ell(c, x - 5, y - 2, 40, 5, '#dcc8a4');
    const P3 = [[-24, 34, 1], [24, 38, 2], [0, 50, 0]];                            // x, height, which flame
    for (const [dx, h] of P3) { c.fillStyle = '#f3e6cc'; Art.rr(c, x + dx - 14, y - h, 28, h, 6); c.fill(); c.fillStyle = '#dcc8a4'; Art.rr(c, x + dx - 13, y - h, 7, h * 0.6, 3); c.fill(); c.fillStyle = '#fffaf0'; c.fillRect(x + dx + 7, y - h + 5, 4, h * 0.5); }
    for (const [dx, h, i] of P3) {
      c.strokeStyle = '#3a2a20'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + dx, y - h); c.lineTo(x + dx, y - h - 6); c.stroke(); const u = lit[i]; if (!u) continue;
      const pop = u < 1 ? 0.4 + u * 0.95 : 1, g = c.createRadialGradient(x + dx, y - h - 16, 1, x + dx, y - h - 16, 38); g.addColorStop(0, blue ? 'rgba(90,170,255,.45)' : 'rgba(255,170,60,.45)'); g.addColorStop(1, blue ? 'rgba(60,130,255,0)' : 'rgba(255,150,40,0)'); c.fillStyle = g; c.fillRect(x + dx - 38, y - h - 54, 76, 76); if (blue) { const f = y - h - 5; ell(c, x + dx, f - 13 * pop, 9 * pop, 15 * pop, '#3f8fe0'); ell(c, x + dx, f - 8 * pop, 4.5 * pop, 8 * pop, '#d8f2ff'); } else Art.flame(c, x + dx, y - h - 5 - 11 * pop, 1.25 * pop, now + i * 1.7, 0);
    }
  };
})();
