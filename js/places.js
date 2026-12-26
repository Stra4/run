/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The way down — what each stage looks like: palette, backdrop, props. Nothing here changes how a stage plays.
 *
 *   pal       colours of the stone (h, s, l) and of the dark; the same fields as BIOMES in Candle Crypt
 *   sky       optional, stands still behind everything and shows through the holes of `far`
 *   far, near painted once and repeated every farW / nearW pixels; they pass by at 0.3 and 0.6 of the speed of the stage
 *   lights    [x, y, radius, strength] on the far wall: where the dark is thinner
 *   moving    drawn for every picture between far and near: keep it cheap
 */
(function () {
  'use strict';
  const { T, DECOR, pal, hash, rr, circ, ell, bricks, lim } = Art;
  const hsl = (l, s = 1) => `hsl(${pal.wall[0]},${pal.wall[1] * s}%,${l}%)`;
  const poly = (c, pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };

  /* ---------- small things ---------- */
  function skull(c, x, y, s = 1, col = '#8d8072') {
    circ(c, x, y - 9 * s, 7.5 * s, col); c.fillStyle = col; c.fillRect(x - 4.5 * s, y - 5 * s, 9 * s, 5 * s);
    circ(c, x - 2.8 * s, y - 8.5 * s, 2 * s, '#1c1218'); circ(c, x + 2.8 * s, y - 8.5 * s, 2 * s, '#1c1218');
  }
  // a candle that nobody lit for a long time
  function snuffed(c, x, y, h, w, shade = 0) {
    c.fillStyle = shade ? '#7d6f5c' : '#b9a888'; rr(c, x - w / 2, y - h, w, h, Math.min(3, w / 2)); c.fill();
    c.fillStyle = shade ? '#665a4b' : '#988a70'; c.fillRect(x + w * 0.12, y - h + 2, w * 0.38, h - 2);
    c.fillStyle = '#2a1d1a'; c.fillRect(x - 0.8, y - h - 4, 1.6, 5);
  }
  function chainLine(c, x, y0, y1, col) { c.strokeStyle = col; c.lineWidth = 2; for (let y = y0, i = 0; y < y1; y += 9, i++) { c.beginPath(); c.ellipse(x, y + 5, i % 2 ? 1 : 3.2, 5.6, 0, 0, 7); c.stroke(); } }
  function root(c, x, y, len, w, seed, col) {
    c.strokeStyle = col; c.lineCap = 'round'; const n = 6; let px = x, py = y;
    for (let i = 1; i <= n; i++) { const qx = x + Math.sin(i * 1.3 + seed) * 9 + (hash(seed, i) - 0.5) * 12, qy = y + len * i / n; c.lineWidth = Math.max(1, w * (1 - i / (n + 1))); c.beginPath(); c.moveTo(px, py); c.lineTo(qx, qy); c.stroke();
      if (i > 1 && i < n) { const s = hash(seed, i, 2) < 0.5 ? -1 : 1; c.lineWidth = Math.max(1, w * 0.3); c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + s * (8 + hash(seed, i, 3) * 12), qy + 14); c.stroke(); } px = qx; py = qy; }
  }
  const CLUSTER = [[-15, 13, 7], [-6, 24, 8], [4, 17, 7], [13, 10, 7]];
  const mound = c => { ell(c, 0, 0, 25, 5, '#988a70'); ell(c, -3, -2, 18, 5, '#b9a888'); };

  /* ---------- props of the stages: added to the list in js/art.js ---------- */
  // small glowing mushrooms, only to look at: narrow, amber, always in a bunch
  function amber(c, x, y, s, seed) {
    for (const [a, h, w] of [[-13, 13, 7], [-3, 25, 10], [9, 17, 8], [18, 9, 5]]) { const H = (h + hash(seed, a) * 6) * s, X = x + a * s, W = w * s; c.fillStyle = '#8a6a44'; c.fillRect(X - 1.6 * s, y - H, 3.2 * s, H); c.fillStyle = '#b8682a'; c.beginPath(); c.moveTo(X - W, y - H + 3 * s); c.quadraticCurveTo(X - W * 0.5, y - H - W, X, y - H - W); c.quadraticCurveTo(X + W * 0.5, y - H - W, X + W, y - H + 3 * s); c.fill(); c.fillStyle = '#ffbe62'; c.fillRect(X - W * 0.8, y - H + 1.5 * s, W * 1.6, 2 * s); ell(c, X - W * 0.25, y - H - W * 0.4, W * 0.28, W * 0.2, '#ffd890'); }
  }
  function halo(c, x, y, r, col) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // a root as thick as a tree. pts: [x, y, width]
  function giant(c, pts, dark, light) {
    const line = (k, o, f) => { c.fillStyle = f; c.beginPath(); const L = pts.map(([x, y, w]) => [x - w * k + w * o, y]), R = pts.map(([x, y, w]) => [x + w * k * 0.9 + w * o, y]).reverse(); [L, R].forEach((q, n) => { c[n ? 'lineTo' : 'moveTo'](q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) { const m = (q[i - 1][1] + q[i][1]) / 2; c.bezierCurveTo(q[i - 1][0], m, q[i][0], m, q[i][0], q[i][1]); } }); c.closePath(); c.fill(); };
    line(0.5, 0, dark); line(0.13, -0.28, light); line(0.05, 0.12, light);
  }
  const spike = (c, x, y, w, h, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.25, y + h * 0.4, x, y + h); c.quadraticCurveTo(x + w * 0.25, y + h * 0.4, x + w, y); c.fill(); };      // h < 0: it stands on the floor
  const wrap = (W, f) => { for (const o of [-W, 0, W]) f(o); };      // what crosses the seam of a backdrop is there on both sides

  // a web as wide as a room, and what she keeps in it: a snuffed candle wrapped in silk, on a thread from y0
  function wheel(c, x, y, R, seed, col) {
    const N = 15, a = i => i / N * 6.283 + hash(i, seed, 50) * 0.2; c.strokeStyle = col; c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i < N; i++) { c.moveTo(x, y); c.lineTo(x + Math.cos(a(i)) * R * 1.25, y + Math.sin(a(i)) * R * 1.25); } c.stroke();
    c.lineWidth = 1; c.beginPath(); for (let r = 16; r < R; r += 15 + r * 0.05) for (let i = 0; i <= N; i++) { const q = a(i % N), px = x + Math.cos(q) * r, py = y + Math.sin(q) * r; if (i) { const m = q - 3.1416 / N; c.quadraticCurveTo(x + Math.cos(m) * r * 0.9, y + Math.sin(m) * r * 0.9, px, py); } else c.moveTo(px, py); } c.stroke();
  }
  function cocoon(c, x, y0, y, s) {
    c.strokeStyle = 'rgba(206,194,220,.7)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y); c.stroke();
    ell(c, x, y + 34 * s, 17 * s, 36 * s, '#8d809c'); ell(c, x - 4 * s, y + 28 * s, 10 * s, 26 * s, '#b0a3bc'); c.fillStyle = '#4a3a40'; rr(c, x - 5 * s, y + 18 * s, 10 * s, 34 * s, 4 * s); c.fill(); c.fillStyle = '#c2ae92'; rr(c, x - 4 * s, y + 24 * s, 8 * s, 27 * s, 3 * s); c.fill(); c.fillStyle = '#2a1d1a'; c.fillRect(x - s, y + 19 * s, 2 * s, 6 * s);
    c.strokeStyle = 'rgba(230,222,240,.8)'; c.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const w = 17 * s * Math.sin((i + 0.8) / 6.6 * Math.PI), a = y + (6 + i * 11) * s; c.beginPath(); c.moveTo(x - w, a); c.quadraticCurveTo(x, a + 9 * s, x + w, a - 3 * s); c.stroke(); }
  }

  /* the back of the shaft (js/lift.js): it passes by again and again, so the top fits the bottom */
  Art.SHAFT_LIGHTS = [[-230, 170], [215, 470]];
  Art.shaft = (c, W, H) => {
    c.fillStyle = '#23150a'; c.fillRect(0, 0, W, H); const loop = (y, f) => { for (const o of [-H, 0, H]) f(y + o); };
    for (let i = 0; i < 90; i++) { const h = hash(i, 51), x = hash(i, 52) * W, r = 26 + h * 40; loop(hash(i, 53) * H, y => { ell(c, x, y + 4, r * 1.2, r * 0.72, '#180e06', h - 0.5); ell(c, x, y, r * 1.1, r * 0.62, `hsl(28,38%,${9 + h * 5}%)`, h - 0.5); }); }
    for (const [x, w, s] of [[120, 70, 1], [330, 46, -1], [540, 82, -1]]) giant(c, [[x, -H * 0.25, w * 0.9], [x + s * 34, 0, w], [x, H * 0.25, w * 0.8], [x - s * 34, H * 0.5, w], [x, H * 0.75, w * 0.8], [x + s * 34, H, w], [x, H * 1.25, w * 0.9]], '#2f1c0d', '#4d3118');
    for (const [dx, y] of Art.SHAFT_LIGHTS) { const x = W / 2 + dx; halo(c, x, y - 10, 120, 'rgba(255,176,84,.5)'); ell(c, x, y + 8, 46, 13, '#2b1a0c'); amber(c, x, y, 1.5, x); }
    const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(8,5,2,.75)'); g.addColorStop(0.25, 'rgba(8,5,2,.1)'); g.addColorStop(0.75, 'rgba(8,5,2,.1)'); g.addColorStop(1, 'rgba(8,5,2,.75)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  };
  /* the platform: old planks on two beams, hung from four roots. k: 0..1 the thin roots that close both ends. snapped: one of the four is torn (tornRoot: what is left of it) */
  Art.tornRoot = (c, x1, y, t, now) => { const s = Math.sin(now * 2.2) * 6, u = Math.min(160, t * 90); giant(c, [[x1 - 16, y + 8, 19], [x1 - 10, y - 26, 15], [x1 + 2 + s * 0.4, y - 54, 3]], '#4a301b', '#7a5430'); if (u < 160) giant(c, [[x1 - 18, y - 430 - u, 19], [x1 - 12 + s, y - 330 - u, 12], [x1 - 22 + s * 2, y - 270 - u, 2]], '#4a301b', '#7a5430'); };
  Art.platform = (c, x0, x1, y, k, snapped) => {
    const W = x1 - x0, rope = (x, s, w) => giant(c, [[x + s * 10, y + 8, w], [x - s * 6, y - 120, w * 0.8], [x + s * 8, y - 260, w * 0.9], [x - s * 4, y - 420, w]], '#4a301b', '#7a5430');
    rope(x0 + 16, 1, 19); rope(x0 + 52, -1, 12); rope(x1 - 52, 1, 12);
    if (!snapped) rope(x1 - 16, -1, 19);
    if (k > 0) for (const [x, s] of [[x0 - 6, 1], [x1 + 6, -1]]) for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? '#5a3c22' : '#40291a'; c.lineWidth = 4 - i * 0.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + s * i * 7, y); c.bezierCurveTo(x - s * 12, y - 90 * k, x + s * (26 - i * 9), y - 190 * k, x + s * (i * 5 - 6), y - 330 * k); c.stroke(); }
    c.fillStyle = '#2a190d'; c.fillRect(x0 + 10, y + 12, W - 20, 13); for (const x of [x0 + 34, x0 + W / 2 - 9, x1 - 52]) { c.fillStyle = '#3a2414'; c.fillRect(x, y + 10, 18, 27); }
    for (let i = 0; i < W / 32; i++) { const h = hash(i, 61); c.fillStyle = `hsl(28,42%,${24 + h * 8}%)`; rr(c, x0 + i * 32 + 0.8, y, 30.4, 13 + hash(i, 62) * 4, 2.5); c.fill(); c.fillStyle = `hsl(31,42%,${37 + h * 7}%)`; c.fillRect(x0 + i * 32 + 1.5, y, 29, 3); c.fillStyle = '#1c1008'; c.fillRect(x0 + i * 32 + 5, y + 6, 2.5, 2.5); }
  };
  /* The Great Blob (js/greatblob.js): the Wax Blob of Candle Crypt, grown. A dull crust; when it cracks, the light inside shows */
  function greatBody(c, q, R, x, y, now, glow) {
    const st = q.st, air = st === 'air' || st === 'born', low = st === 'crouch' ? Math.min(1, q.t / 0.4) * (0.26 + 0.02 * Math.sin(now * 44)) : 0, big = st === 'swell' ? Math.min(1, q.t / 0.7) * (0.24 + 0.02 * Math.sin(now * 50)) : 0, flat = st === 'open' ? 0.2 * Math.max(0, 1 - q.t * 2.5) : 0;
    const s = air ? -0.13 : 0.05 * Math.sin(q.clock * 4) + low + flat - big, rx = R * (1.08 + s * 0.9), ry = R * 0.84 * (1 - s), cy = -ry, k = q.crack, f = q.face;
    c.save(); c.translate(x, y); if (q.hot > 0) c.translate(Math.sin(now * 190) * 2, 0);
    ell(c, 0, cy + R * 0.05, rx, ry, '#6a4c18'); ell(c, 0, cy, rx * 0.95, ry * 0.93, q.hot > 0 ? '#e0b85a' : k > 0.5 ? '#b98f34' : '#94762f'); ell(c, -rx * 0.08, cy - ry * 0.18, rx * 0.74, ry * 0.62, k > 0.5 ? '#cda243' : '#a5853a');
    if (k > 0) { c.save(); c.globalAlpha *= k; const g = c.createRadialGradient(0, cy, 2, 0, cy, R * 0.95); g.addColorStop(0, 'rgba(255,224,130,.95)'); g.addColorStop(0.55, 'rgba(255,150,50,.55)'); g.addColorStop(1, 'rgba(255,110,30,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, cy, rx * 0.93, ry * 0.9, 0, 0, 7); c.fill(); c.restore(); }
    else for (const [a, b, w] of [[-0.55, 0.15, 0.17], [0.5, -0.32, 0.14], [0.2, 0.5, 0.15], [-0.25, -0.62, 0.11], [0.66, 0.24, 0.1]]) ell(c, a * rx, cy + b * ry, rx * w, ry * w * 0.75, 'rgba(60,40,10,.32)');
    c.strokeStyle = k > 0 ? `rgba(70,34,8,${0.4 + 0.5 * k})` : 'rgba(60,40,10,.45)'; c.lineWidth = R * (0.02 + 0.03 * k); c.lineCap = c.lineJoin = 'round';
    for (const p of [[[-0.8, -0.1], [-0.5, 0.08], [-0.42, 0.42], [-0.16, 0.62]], [[0.1, -0.92], [0.02, -0.62], [0.24, -0.46], [0.16, -0.3]], [[0.84, 0.06], [0.56, 0.2], [0.5, 0.5], [0.24, 0.74]]]) { c.beginPath(); p.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a * rx, cy + b * ry)); c.stroke(); }
    for (let i = 0; i < 6; i++) { const d = -0.75 + i * 0.3, h = R * (0.16 + 0.13 * Math.abs(Math.sin(q.clock * 1.6 + i * 2))), w = R * 0.1, by = cy + ry * Math.sqrt(1 - d * d) * 0.72; c.fillStyle = k > 0.5 ? '#d8a844' : '#a07c2c'; rr(c, d * rx - w / 2, by, w, Math.min(h, -by), w / 2); c.fill(); }
    ell(c, -rx * 0.36, cy - ry * 0.52, rx * 0.22, ry * 0.12, 'rgba(255,240,190,.3)', -0.45);
    if (q.size === 3) for (const [a, h] of [[-0.3, 9], [0.05, 14], [0.34, 8]]) { c.strokeStyle = '#2a1a12'; c.lineWidth = 3.4; const wy = cy - ry * Math.sqrt(1 - a * a) * 0.95; c.beginPath(); c.moveTo(a * rx, wy + 4); c.quadraticCurveTo(a * rx + 1, wy - h * 0.5, a * rx + 5, wy - h); c.stroke(); }      // the wicks of the candles it has swallowed
    greatEyes(c, f, R, cy - ry * 0.08); c.restore(); return cy - ry * 0.08;
  }
  function greatEyes(c, f, R, y) { const w = R * 0.25, h = R * 0.13; for (const s of [-1, 1]) { const x = s * R * 0.32 + f * R * 0.16; c.fillStyle = '#2a1406'; c.beginPath(); c.moveTo(x - w * 0.6, y - h * 1.6 * (s > 0 ? 0.4 : 1)); c.lineTo(x + w * 0.6, y - h * 1.6 * (s > 0 ? 1 : 0.4)); c.lineTo(x + w * 0.5, y + h); c.lineTo(x - w * 0.5, y + h); c.closePath(); c.fill(); circ(c, x, y + h * 0.1, Math.max(2, R * 0.075), '#ff3b3b'); } }
  const between = (o, a) => [o.px + (o.x - o.px) * a, o.py === undefined ? 0 : o.py + (o.y - o.py) * a];
  Art.great = (c, g, B, a, now) => { for (const q of g.parts) { const [x, y] = between(q, a); if (q.y < g.floor - 1) ell(c, x, g.floor + 2, B[q.size].r * 0.8, 6, 'rgba(0,0,0,.35)'); greatBody(c, q, B[q.size].r, x, y, now); } };
  /* above the dark: eyes, where it will come down, the wax that runs along the floor */
  Art.greatSigns = (c, g, B, a, now) => {
    for (const q of g.parts) {
      const [x, y] = between(q, a), F = B[q.size], R = F.r, warn = q.st === 'crouch' || q.st === 'swell'; for (const s of [-1, 1]) Art.glowDot(c, x + s * R * 0.32 + q.face * R * 0.16, y - R * (q.st === 'crouch' ? 0.62 : 0.88), Math.max(2.2, R * 0.06) * (warn ? 1.3 : 1), '#ff3b3b', 'rgba(255,60,40,.3)');
      if (q.st === 'crouch' || q.st === 'air') Art.floorMark(c, q.tx, g.floor, F.reach, q.st === 'air' || q.t > F.crouch - B.lock, now);
      if (q.st === 'swell') { const u = q.t / F.swell; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const X = x + s * (R + 16 + i * 26); c.fillStyle = `rgba(255,120,60,${lim(u * 4 - i, 0, 1) * (0.55 + 0.35 * Math.sin(now * 16 - i))})`; c.beginPath(); c.moveTo(X + s * 12, g.floor - 10); c.lineTo(X, g.floor - 19); c.lineTo(X, g.floor - 1); c.fill(); } }
      if (warn) { const z = 1 + q.size * 0.18, Y = y - R * 1.75 - 22; c.save(); c.translate(x, Y); c.scale(z, z); for (const [p, f] of [[2, '#2a0a10'], [0, '#ff6a4a']]) { c.fillStyle = f; rr(c, -2.5 - p, -10 - p, 5 + 2 * p, 12 + 2 * p, 2); c.fill(); rr(c, -2.5 - p, 5 - p, 5 + 2 * p, 5 + 2 * p, 2); c.fill(); } c.restore(); }
    }
    for (const v of g.waves) { const x = between(v, a)[0], y = g.floor, d = v.d, h = 25 + 3 * Math.sin(now * 20); for (const [k, f] of [[1, '#a8581a'], [0.78, '#ff9a34'], [0.46, '#ffe08a']]) { c.fillStyle = f; c.beginPath(); c.moveTo(x - d * 34 * k, y); c.quadraticCurveTo(x - d * 8 * k, y - h * 0.5 * k, x + d * 2, y - h * k); c.quadraticCurveTo(x + d * 20 * k, y - h * 0.8 * k, x + d * 13 * k, y); c.fill(); } }
  };

  Art.cocoon = cocoon;
  Object.assign(DECOR, {
    cocoon(c, x, row, n) { cocoon(c, x + 24, row, row + n * T, 1.15); },                 // hangs n tiles down from `row`
    wheel(c, x, row, n) { wheel(c, x, row, n * T, x, 'rgba(222,212,236,.16)'); },       // x, row: its middle
    amber(c, x, y, n = 1) { halo(c, x + 24, y - 18, 50, 'rgba(255,170,80,.26)'); amber(c, x + 22, y, n, x); },
    giant(c, x, row, n) { const h = n * T, s = hash(x) < 0.5 ? -1 : 1; giant(c, [[x + 24, row, 46], [x + 24 + s * 20, row + h * 0.4, 36], [x + 24 - s * 8, row + h * 0.75, 28], [x + 24 + s * 14, row + h, 2]], '#3a2616', '#553a22'); },
    spikes(c, x, y) { for (const [a, w, h] of [[4, 8, 22], [18, 12, 46], [34, 9, 30], [45, 6, 15]]) { spike(c, x + a, y, w, -h, '#5c4733'); spike(c, x + a - w * 0.35, y, w * 0.4, -h * 0.8, '#7a6046'); } },
    beam(c, x, y, n) {                              // fallen from the roof, one end on the floor
      c.save(); c.translate(x, y); c.rotate(-0.42); const w = n * T;
      c.fillStyle = '#3b2519'; rr(c, 0, -15, w, 17, 3); c.fill(); c.fillStyle = '#54361f'; c.fillRect(3, -15, w - 8, 5); c.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < n * 2; i++) c.fillRect(12 + i * 24, -7 + (i % 2) * 4, 13, 1.6);
      poly(c, [[w - 4, -15], [w + 9, -10], [w - 1, -6], [w + 6, 0], [w - 4, 2]], '#3b2519'); c.restore();
    },
    rubble(c, x, y) { for (let i = 0; i < 7; i++) { const s = 7 + hash(x, i) * 9; c.fillStyle = `hsl(${pal.rock[0]},${pal.rock[1]}%,${20 + hash(x, i, 1) * 9}%)`; rr(c, x - 4 + i * 8, y - s * (i > 1 && i < 5 ? 1.5 : 0.9), s * 1.4, s * 1.6, 3); c.fill(); } },
    roots(c, x, row, n) { for (let i = 0; i < 4; i++) root(c, x + i * 13, row, n * T * (0.65 + hash(x, i) * 0.35), 7 - i, x + i, i % 2 ? '#3a271f' : '#463026'); },
    pew(c, x, y) {
      c.save(); c.translate(x, y); c.rotate(-0.06); c.fillStyle = '#3b2519'; c.fillRect(2, -42, 6, 42); c.fillRect(66, -26, 6, 28); c.fillStyle = '#4d301c'; c.fillRect(0, -21, 76, 6); c.fillRect(2, -42, 50, 8);
      poly(c, [[52, -42], [60, -39], [54, -36], [58, -34], [52, -34]], '#4d301c'); c.fillStyle = '#6a4629'; c.fillRect(0, -21, 76, 2); c.restore();
    },
    skulls(c, x, y) { for (const [i, j] of [[0, 0], [1, 0], [2, 0], [3, 0], [0.5, 1], [1.5, 1], [2.5, 1], [1.1, 2]]) skull(c, x + 2 + i * 15, y - j * 13, 1, ['#8d8072', '#9c8f84', '#7d7266'][(i * 2 + j) % 3 | 0]); },
    wax(c, x, y) { c.save(); c.translate(x + 24, y); mound(c); for (const [a, h, w] of CLUSTER) snuffed(c, a, -1, h + hash(x, a) * 10, w); c.restore(); },
    niche(c, x, row, n) {                           // a hollow in the wall with someone's bones and candles
      const h = n * T, y = row + h; c.fillStyle = hsl(19); rr(c, x - 7, row - 6, 62, h + 12, 6); c.fill();
      for (let i = 0; i < 2; i++) { const b = y - i * h / 2, t = h / 2 - 8; c.fillStyle = '#0c0708'; c.beginPath(); c.moveTo(x, b); c.lineTo(x, b - t + 14); c.quadraticCurveTo(x + 24, b - t - 6, x + 48, b - t + 14); c.lineTo(x + 48, b); c.fill();
        if (i) { skull(c, x + 14, b, 1.05); skull(c, x + 32, b, 1.05, '#7d7266'); } else for (let k = 0; k < 4; k++) snuffed(c, x + 8 + k * 11, b, 12 + hash(x, k) * 16, 6);
        c.fillStyle = '#a89878'; for (let k = 0; k < 5; k++) { rr(c, x + 2 + k * 10, b - 1, 5, 5 + hash(x, k, i) * 12, 2); c.fill(); } }
    }
  });

  /* a cluster of candles that wakes when Candle passes. k: 0 dark .. 1 all of them burn */
  Art.vigil = (c, x, y, k, now) => {
    c.save(); c.translate(x, y); mound(c);
    CLUSTER.forEach(([a, h, w], i) => {
      h += hash(x, a) * 10; snuffed(c, a, -1, h, w); const f = lim(k * 4 - i, 0, 1); if (!f) return;
      const fl = Math.sin(now * 19 + a) * 0.9; ell(c, a, -h - 8, 3.4 * f, (6.5 + fl) * f, '#ff8a1e'); ell(c, a, -h - 6.5, 1.7 * f, (3.6 + fl * 0.5) * f, '#ffe38a');
    });
    c.restore();
  };

  /* ---------- pillars and arches in front of the far wall ---------- */
  function pillar(c, x, w, H, y0 = 60) {
    const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, hsl(14)); g.addColorStop(0.35, hsl(20)); g.addColorStop(1, hsl(9)); c.fillStyle = g; c.fillRect(x, y0, w, H);
    c.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 1; i < 4; i++) c.fillRect(x + w * i / 4, 262, 3, H);
  }
  function arch(c, x, p, W) {
    const e = x + W; c.fillStyle = hsl(12); c.fillRect(x, 0, W, 70); bricks(c, x, 0, W, 64, -2);
    c.fillStyle = hsl(12); c.beginPath(); c.moveTo(x + p, 60); c.lineTo(e, 60); c.lineTo(e, 250); c.quadraticCurveTo(e - 10, 120, x + p + (W - p) / 2, 84); c.quadraticCurveTo(x + p + 10, 120, x + p, 250); c.fill();
  }
  const capital = (c, x, p) => { c.fillStyle = hsl(21); c.fillRect(x - 4, 240, p + 8, 10); c.fillRect(x, 250, p, 10); };

  // the far wall steps back into the dark, so that the solid stone in front of it reads at once
  const fade = (c, W, H, k) => { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(${pal.dark},${k})`; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; };

  const PLACES = window.Places = {
    /* 1. the roof has fallen in; the dying sun looks through the cracks */
    chapel: {
      pal: { wall: [318, 13, 14], rock: [312, 9, 33], bg: '#160c14', dark: '7,3,9', night: 0.945, wax: 0.3, lift: 6, edge: 'rgba(214,176,200,.3)' }, farW: 1152, nearW: 832,
      lights: [[330, 190, 190, 0.42], [500, 170, 170, 0.36], [905, 240, 125, 0.4]],
      sky(c, W, H) {
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b1526'); g.addColorStop(0.35, '#6b2a2c'); g.addColorStop(0.62, '#98452c'); g.addColorStop(1, '#3a1820'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        const x = W * 0.6, y = 112; circ(c, x, y, 78, 'rgba(255,110,60,.10)'); circ(c, x, y, 62, 'rgba(255,110,60,.12)'); circ(c, x, y, 47, '#c9472c'); circ(c, x + 5, y + 5, 39, '#b03a28');
        for (const [a, b, w, h] of [[0.6, 128, 120, 5], [0.72, 104, 90, 4], [0.3, 90, 170, 7], [0.42, 150, 140, 5], [0.9, 70, 150, 7]]) ell(c, W * a, b, w, h, 'rgba(58,22,34,.6)');
        c.fillStyle = '#2a1420'; for (let i = 0; i * 34 < W; i++) { const h = 24 + hash(i, 5) * 62; c.fillRect(i * 34, 262 - h, 35, H); if (hash(i, 6) < 0.3) poly(c, [[i * 34, 262 - h], [i * 34 + 17, 232 - h], [i * 34 + 34, 262 - h]], '#2a1420'); }
      },
      far(c, W, H) {
        c.fillStyle = pal.bg; c.fillRect(0, 0, W, H); bricks(c, 0, 0, W, H, -4);
        // ragged holes: courses of bricks are missing, so the edges follow the bricks
        const cut = (f, y0, y1, grow) => { for (let y = y0; y < y1; y += 16) { const [a, b] = f(y), j = Math.floor(hash(y, 3) * 3) * 16, k = Math.floor(hash(y, 4) * 3) * 16; c.fillRect(Math.round(a / 16) * 16 + j - grow, y - grow, Math.max(0, Math.round((b - a) / 16) * 16 - j - k) + 2 * grow, 16 + 2 * grow); } };
        const roof = y => [176 + Math.max(0, y - 90) * 0.72, 650 - Math.max(0, y - 40) * 0.95], crack = y => [872 + Math.sin(y / 30) * 20 + Math.max(0, y - 230) * 0.3, 952 + Math.sin(y / 30) * 20 - Math.max(0, y - 230) * 0.4];
        for (const [f, a, b] of [[roof, 0, 304], [crack, 96, 352]]) { c.fillStyle = '#0d070d'; cut(f, a, b, 7); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; cut(f, a, b, 0); c.globalCompositeOperation = 'source-over'; }
        fade(c, W, H, 0.42);
        // what is left of the roof
        c.save(); c.fillStyle = '#25150f'; for (const [x, y, w, a] of [[150, 120, 330, -0.24], [400, 60, 280, 0.5]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillRect(0, 0, w, 15); c.fillStyle = '#3b2519'; c.fillRect(0, 0, w, 4); c.fillStyle = '#25150f'; c.restore(); } c.restore();
        for (let i = 0; i < 7; i++) root(c, 220 + i * 62, i % 2 ? 60 : 100, 80 + hash(i, 9) * 110, 5, i, '#2c1a18'); for (let i = 0; i < 3; i++) root(c, 880 + i * 26, 96, 60 + i * 30, 4, i + 20, '#2c1a18');
        for (let i = 0; i < 9; i++) { const x = 700 + i * 50, y = 150 + hash(i, 1) * 220; c.strokeStyle = 'rgba(8,4,8,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 9, y + 18); c.lineTo(x + 2, y + 34); c.lineTo(x + 14, y + 55); c.stroke(); }
        const m = c.createLinearGradient(0, 300, 0, 560); m.addColorStop(0, 'rgba(210,90,50,.10)'); m.addColorStop(1, 'rgba(210,90,50,0)'); poly(c, [[330, 300], [430, 300], [560, 560], [250, 560]], m);
      },
      near(c, W, H) {
        const h = W / 2, p = 58; arch(c, 0, p, h); pillar(c, 0, p, H); capital(c, 0, p);
        // the second arch has come down
        pillar(c, h, p, H, 200); poly(c, [[h, 201], [h, 150], [h + 15, 172], [h + 24, 158], [h + 38, 186], [h + 58, 178], [h + 58, 201]], hsl(16)); capital(c, h, p);
        poly(c, [[W - 74, 0], [W, 0], [W, 176], [W - 18, 150], [W - 26, 104], [W - 52, 84], [W - 50, 44]], hsl(12));
        root(c, W - 40, 60, 130, 6, 3, '#38241f'); root(c, h - 30, 90, 90, 5, 8, '#38241f'); fade(c, W, H, 0.42);
      },
      moving(c, now, cx, VW, H) {                   // ash
        c.fillStyle = '#b9a39c'; for (let i = 0; i < 34; i++) { const v = 16 + hash(i, 1) * 20, s = 1.4 + hash(i, 2) * 2, d = 0.35 + hash(i, 3) * 0.4; let x = (hash(i, 4) * VW + Math.sin(now * 0.7 + i) * 16 - cx * d) % VW; if (x < 0) x += VW; c.globalAlpha = 0.35 + d * 0.6; c.fillRect(x, (hash(i, 5) * H + now * v) % H, s, s); } c.globalAlpha = 1;
      }
    },

    /* 2. no sky any more: a cold well with no floor, and what they hung in it */
    galleries: {
      pal: { wall: [226, 17, 14], rock: [224, 12, 33], bg: '#0b0e18', dark: '3,4,11', night: 0.945, wax: 0.2, lift: 0, edge: '' }, farW: 1152, nearW: 832,
      lights: [[262, 130, 120, 0.32], [320, 250, 130, 0.3], [380, 370, 130, 0.22], [812, 130, 110, 0.28], [858, 250, 120, 0.26], [904, 370, 120, 0.18]],
      far(c, W, H) {
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d2640'); g.addColorStop(0.5, '#111728'); g.addColorStop(1, '#04050b'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        // galleries on the far side, one below the other, down into the black
        for (let r = 0; r < 5; r++) {
          const y = 96 + r * 92, a = 1 - r * 0.2, w = 64; c.globalAlpha = Math.max(0.1, a);
          c.fillStyle = '#2b3552'; c.fillRect(0, y, W, 7); c.fillStyle = '#1f2840'; c.fillRect(0, y + 7, W, 12);
          for (let i = 0; i < W / w; i++) { const x = i * w; if (hash(i, r, 7) < 0.13) continue; c.fillStyle = '#1b233a'; c.fillRect(x, y - 66, w, 66); c.fillStyle = '#080b15'; c.beginPath(); c.moveTo(x + 11, y); c.lineTo(x + 11, y - 32); c.quadraticCurveTo(x + 12, y - 52, x + 32, y - 58); c.quadraticCurveTo(x + 52, y - 52, x + 53, y - 32); c.lineTo(x + 53, y); c.fill(); }
        }
        c.globalAlpha = 1;
        for (const [x, w] of [[230, 34], [292, 15], [790, 26], [838, 12]]) { const s = c.createLinearGradient(0, 0, 0, 500); s.addColorStop(0, 'rgba(176,200,255,.34)'); s.addColorStop(1, 'rgba(176,200,255,0)'); poly(c, [[x, 0], [x + w, 0], [x + w * 1.9 + 190, 500], [x + 170, 500]], s); }
      },
      near(c, W, H) {
        c.fillStyle = hsl(11); c.fillRect(0, 0, W, 44); bricks(c, 0, 0, W, 40, -3); for (let i = 0; i < W / 64; i++) { c.fillStyle = hsl(9); c.fillRect(i * 64 + 20, 42, 22, 20); c.fillRect(i * 64 + 25, 60, 12, 10); }
        pillar(c, 0, 40, H, 44); c.fillStyle = hsl(20); c.fillRect(-4, 120, 48, 9); c.fillRect(-4, 330, 48, 9); poly(c, [[40, 44], [128, 44], [40, 140]], hsl(11));
        chainLine(c, 250, 60, 190, '#2c3448'); chainLine(c, 520, 60, 270, '#2c3448'); chainLine(c, 700, 60, 150, '#2c3448');
      },
      moving(c, now, cx, VW, H, sink) {             // cages and coffins on long chains
        const D = 236, off = cx * 0.45;
        for (let i = Math.floor(off / D) - 1; i * D < off + VW + 120; i++) {
          const len = 80 + hash(i, 11) * 110, big = 0.85 + hash(i, 12) * 0.4;
          c.save(); c.translate(i * D + hash(i, 13) * 90 - off, 30 - sink); c.rotate(Math.sin(now * (0.55 + hash(i, 14) * 0.35) + i * 1.9) * 0.085);
          c.strokeStyle = '#3d4760'; c.lineWidth = 2.6; c.setLineDash([7, 3]); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, len); c.stroke(); c.setLineDash([]); c.translate(0, len); c.scale(big, big);
          if (hash(i, 15) < 0.55) {
            c.fillStyle = 'rgba(5,7,14,.55)'; c.fillRect(-19, 12, 38, 54); c.fillStyle = '#465069'; c.beginPath(); c.moveTo(-22, 14); c.quadraticCurveTo(0, -12, 22, 14); c.fill(); c.fillRect(-22, 12, 44, 4); c.fillRect(-22, 64, 44, 5); for (let k = -2; k <= 2; k++) c.fillRect(k * 10 - 1.3, 14, 2.6, 52);
            // always empty: only a caged candle is worth a look
          } else {
            c.strokeStyle = '#3d4760'; c.lineWidth = 2; c.beginPath(); c.moveTo(-15, 20); c.lineTo(0, 0); c.lineTo(15, 20); c.stroke();
            const p = (k, f) => poly(c, [[-11 * k, 96 - 6 * (1 - k)], [-19 * k, 36], [-10 * k, 18 + 14 * (1 - k)], [10 * k, 18 + 14 * (1 - k)], [19 * k, 36], [11 * k, 96 - 6 * (1 - k)]], f); p(1, '#242838'); p(0.78, '#3a3f54'); c.fillStyle = '#59617a'; c.fillRect(-1.6, 34, 3.2, 30); c.fillRect(-7, 42, 14, 3.2);
          }
          c.restore();
        }
      }
    },

    /* 3. the dead, and every candle that was ever lit for them */
    catacomb: {
      pal: { wall: [28, 17, 13], rock: [32, 13, 31], bg: '#130d09', dark: '7,4,3', night: 0.945, wax: 0.85, lift: 7, edge: 'rgba(224,198,150,.3)' }, farW: 1152, nearW: 832,
      lights: [[200, 230, 190, 0.2], [580, 200, 190, 0.2], [960, 260, 190, 0.2]],
      far(c, W, H) {
        c.fillStyle = pal.bg; c.fillRect(0, 0, W, H); bricks(c, 0, 0, W, H, -3);
        for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) {
          const x = i * 96 + 14, y = 82 + r * 94, w = 68, h = 58, k = hash(i, r, 21);
          c.fillStyle = hsl(18); c.fillRect(x - 6, y, w + 12, 7);
          c.fillStyle = '#0b0605'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h + 18); c.quadraticCurveTo(x + w / 2, y - h - 8, x + w, y - h + 18); c.lineTo(x + w, y); c.fill();
          if (k < 0.3) for (let q = 0; q < 3; q++) skull(c, x + 13 + q * 21, y, 1.15, ['#84786a', '#6f6458', '#786c5f'][q]);
          else if (k < 0.42) { c.fillStyle = '#33211a'; rr(c, x + 4, y - 24, w - 8, 24, 4); c.fill(); c.fillStyle = '#4a3123'; c.fillRect(x + 6, y - 24, w - 12, 5); skull(c, x + w / 2, y - 24, 1, '#84786a'); }
          else for (let q = 0; q < 7; q++) snuffed(c, x + 6 + q * 9.4, y, 9 + hash(i * 9 + q, r) * 25, 6, q % 2);
          // more of them along the sill, and the wax of centuries below it
          for (let q = 0; q < 2; q++) snuffed(c, x + w + 9 + q * 8, y, 7 + hash(i, r, q) * 9, 5, 1);
          c.fillStyle = '#85775f'; for (let q = 0; q < 6; q++) { const d = 5 + hash(i * 7 + q, r, 4) * 26; rr(c, x - 2 + q * 13, y, 5 + hash(q, i) * 4, d, 2.5); c.fill(); }
        }
        fade(c, W, H, 0.62);   // far away: foes and caged candles must stand out
      },
      near(c, W, H) {
        const h = W / 2, p = 62; for (const x of [0, h]) {
          arch(c, x, p, h); pillar(c, x, p, H); for (let r = 0; r < 14; r++) for (let q = 0; q < 3; q++) skull(c, x + 12 + q * 19, 282 + r * 21, 1.15, ['#4c4238', '#564b40', '#433a32'][(q + r) % 3]); capital(c, x, p);
          c.fillStyle = '#75684f'; for (let q = 0; q < 13; q++) { const u = q / 12, y = 250 - Math.sin(Math.PI * u) ** 0.45 * 162; rr(c, x + p + 4 + u * (h - p - 14), y - 3, 6, 10 + hash(q, x) * 34, 3); c.fill(); }
        }
        fade(c, W, H, 0.45);
      }
    },

    /* the lowest part of it, under black water: pillars behind pillars, and the mark of the tide on every one */
    flooded: {
      pal: { wall: [194, 19, 13], rock: [190, 12, 32], bg: '#081216', dark: '2,6,9', night: 0.945, wax: 0.7, lift: 7, edge: 'rgba(168,212,224,.28)' }, farW: 1152, nearW: 832,
      lights: [[96, 250, 150, 0.3], [480, 220, 170, 0.34], [864, 250, 150, 0.3]],
      far(c, W, H) {
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a161b'); g.addColorStop(0.55, '#20424c'); g.addColorStop(0.66, '#16303a'); g.addColorStop(1, '#04090d'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        const Y = 372;                             // where the far water begins
        // three rows of arches, one behind the other; the nearest is the darkest
        for (const [step, w, top, col, edge] of [[96, 15, 196, '#1b3842', '#244852'], [144, 25, 150, '#142a33', '#1c3a44'], [288, 50, 74, '#0d1c23', '#16303a']]) {
          for (let x = 0; x < W; x += step) {
            c.fillStyle = col; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + step, 0); c.lineTo(x + step, top + step * 0.55); c.quadraticCurveTo(x + step * 0.97, top + step * 0.12, x + step / 2 + w / 2, top); c.quadraticCurveTo(x + w * 1.1 + step * 0.03, top + step * 0.12, x + w, top + step * 0.55); c.lineTo(x + w, H); c.lineTo(x, H); c.closePath(); c.fill();
            c.fillStyle = edge; c.fillRect(x, top + step * 0.55, w * 0.22, H); c.fillRect(x - w * 0.12, top + step * 0.55 - w * 0.3, w * 1.24, w * 0.3);
            c.fillStyle = 'rgba(150,190,180,.13)'; c.fillRect(x, Y - w * 0.9, w, w * 0.35); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x, Y - w * 0.55, w, w * 0.55);
          }
          if (step === 144) for (let i = 0; i < 8; i++) { const x = i * 144 + 40; for (let q = 0; q < 6; q++) snuffed(c, x + q * 13, 152 + Math.abs(q - 2.5) * 5, 8 + hash(i, q, 8) * 20, 6, q % 2); }
        }
        for (let i = 0; i < 4; i++) for (let r = 0; r < 4; r++) skull(c, i * 288 + 14 + (r % 2) * 10, 262 + r * 24, 1.1, '#3d4b4c');
        // the water behind: the pillars stand on their heads in it
        c.fillStyle = 'rgba(4,10,15,.74)'; c.fillRect(0, Y, W, H); for (let i = 0; i < 46; i++) { const u = hash(i, 3), y = Y + 3 + u * u * 120, w = 16 + hash(i, 4) * 60 * (0.4 + u); c.fillStyle = `rgba(150,196,208,${0.16 * (1 - u)})`; c.fillRect(hash(i, 5) * W, y, w, 1.6); }
        c.fillStyle = 'rgba(160,205,216,.22)'; c.fillRect(0, Y, W, 1.6); fade(c, W, H, 0.3);
      },
      near(c, W, H) {
        const h = W / 2, p = 60; for (const x of [0, h]) {
          arch(c, x, p, h); pillar(c, x, p, H); capital(c, x, p); c.fillStyle = 'rgba(160,190,170,.12)'; c.fillRect(x, 330, p, 9); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x, 339, p, H);
          c.fillStyle = '#5f6d68'; for (let q = 0; q < 11; q++) { const u = q / 10, y = 250 - Math.sin(Math.PI * u) ** 0.45 * 162; rr(c, x + p + 6 + u * (h - p - 18), y - 3, 5, 9 + hash(q, x + 3) * 30, 2.5); c.fill(); }
        }
        fade(c, W, H, 0.5);
      },
      moving(c, now, cx, VW, H, sy) {               // drops from the vault, and the rings they make far behind
        const Y = 372 - sy; for (let i = 0; i < 9; i++) { const len = 2.2 + hash(i, 6) * 2.4, u = ((now + hash(i, 7) * 9) % len) / len; let x = (hash(i, 8) * VW * 1.4 - cx * 0.3) % VW; if (x < 0) x += VW;
          if (u < 0.3) { const q = u / 0.3; c.fillStyle = 'rgba(170,215,225,.6)'; c.fillRect(x, 60 + (Y - 60) * q * q, 1.6, 7); } else if (u < 0.6) { const q = (u - 0.3) / 0.3; c.fillStyle = `rgba(170,215,225,${0.4 * (1 - q)})`; c.fillRect(x - 4 - q * 22, Y + 2, 8, 1.4); c.fillRect(x - 4 + q * 22, Y + 2, 8, 1.4); } }
      }
    },

    /* the second world: a cave that nobody built, held up by the roots of something very large */
    caverns: {
      pal: { wall: [24, 24, 14], rock: [28, 22, 32], bg: '#140c06', dark: '8,5,2', night: 0.93, wax: 0, lift: 9, edge: 'rgba(236,196,136,.2)', rough: true }, farW: 1152, nearW: 960,
      lights: [[180, 330, 210, 0.5], [560, 250, 190, 0.42], [850, 370, 220, 0.5]],
      far(c, W, H) {
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#24150a'); g.addColorStop(0.45, '#6b4522'); g.addColorStop(0.75, '#4a2d16'); g.addColorStop(1, '#170d06'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (const [x, y, r] of [[180, 330, 230], [560, 250, 200], [850, 370, 240]]) wrap(W, o => halo(c, x + o, y, r, 'rgba(255,176,84,.34)'));
        // three rows of stone teeth, one behind the other
        for (const [n, col, a, b, k] of [[9, '#573618', 120, 130, 1], [7, '#3f2712', 150, 150, 2], [5, '#2b1a0c', 120, 120, 3]]) for (let i = 0; i < n; i++) { const x = (i + hash(i, k) * 0.7) * W / n, w = 26 + hash(i, k, 1) * 40 * (k * 0.5 + 0.5), up = a + hash(i, k, 2) * 130, dn = b + hash(i, k, 3) * 120; wrap(W, o => { spike(c, x + o, 0, w, up, col); spike(c, x + o + 30, H, w * 1.2, -dn, col); if (hash(i, k, 4) < 0.3) { spike(c, x + o, 0, w * 0.8, H * 0.7, col); spike(c, x + o, H, w * 0.8, -H * 0.7, col); } }); }
        for (const [x, w, s] of [[330, 74, 1], [720, 96, -1], [1060, 60, 1]]) wrap(W, o => giant(c, [[x + o, -10, w], [x + o + s * 60, 170, w * 0.8], [x + o - s * 10, 330, w * 0.7], [x + o + s * 70, H + 10, w * 0.95]], '#24150a', '#3b2411'));
        for (const [x, y, s] of [[150, 410, 1.5], [215, 424, 1], [545, 330, 1.2], [835, 452, 1.7], [900, 462, 1.1]]) { halo(c, x, y - 24 * s, 80 * s, 'rgba(255,186,96,.4)'); c.fillStyle = '#2b1a0c'; c.beginPath(); c.moveTo(x - 62 * s, H); c.bezierCurveTo(x - 46 * s, y + 60, x - 44 * s, y - 2, x, y - 3); c.bezierCurveTo(x + 48 * s, y - 2, x + 46 * s, y + 60, x + 66 * s, H); c.fill(); amber(c, x, y, s, x); }
        fade(c, W, H, 0.26);
      },
      near(c, W, H) {
        for (let i = 0; i < 12; i++) { const x = (i + hash(i, 31) * 0.6) * W / 12, w = 18 + hash(i, 32) * 26, h = 50 + hash(i, 33) * 90; wrap(W, o => { c.fillStyle = '#1f1309'; c.fillRect(x + o - 60, 0, 120, 34); spike(c, x + o, 32, w, h, '#1f1309'); spike(c, x + o - w * 0.3, 32, w * 0.3, h * 0.8, '#35210f'); }); }
        for (const [x, w, s] of [[70, 58, 1], [590, 78, -1]]) wrap(W, o => { giant(c, [[x + o, -10, w], [x + o + s * 34, 150, w * 0.72], [x + o - s * 22, 300, w * 0.66], [x + o + s * 20, 450, w * 0.8], [x + o - s * 10, H + 10, w * 1.3]], '#2c1a0c', '#4a2f18'); giant(c, [[x + o + s * 20, 110, w * 0.4], [x + o + s * 100, 210, w * 0.28], [x + o + s * 128, 330, 2]], '#2c1a0c', '#4a2f18'); });
        for (let i = 0; i < 9; i++) root(c, 140 + i * 88, 20, 70 + hash(i, 34) * 120, 5, i + 40, '#3a2414'); fade(c, W, H, 0.3);
      },
      moving(c, now, cx, VW, H) {                   // spores, rising
        c.fillStyle = '#ffd08a'; for (let i = 0; i < 26; i++) { const d = 0.3 + hash(i, 3) * 0.4; let x = (hash(i, 4) * VW + Math.sin(now * 0.5 + i * 2) * 26 - cx * d) % VW; if (x < 0) x += VW; const u = (hash(i, 5) + now * (0.02 + hash(i, 1) * 0.03)) % 1, s = 1.6 + hash(i, 2) * 1.8; c.globalAlpha = 0.75 * Math.sin(Math.PI * u); c.fillRect(x, H * (1 - u), s, s); } c.globalAlpha = 1;
      }
    },

    /* the nest: the same cave, choked in silk. What hangs in it was once a light */
    nest: {
      pal: { wall: [276, 18, 14], rock: [278, 13, 31], bg: '#100a16', dark: '7,3,11', night: 0.93, wax: 0, lift: 9, edge: 'rgba(216,200,236,.22)', rough: true, silk: true }, farW: 1152, nearW: 960,
      lights: [[230, 250, 220, 0.5], [640, 330, 190, 0.42], [960, 220, 200, 0.46]],
      far(c, W, H) {
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a1024'); g.addColorStop(0.45, '#584a6c'); g.addColorStop(0.75, '#3a2d4a'); g.addColorStop(1, '#120a18'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (const [x, y, r] of [[230, 250, 250], [640, 330, 210], [960, 220, 230]]) wrap(W, o => halo(c, x + o, y, r, 'rgba(214,200,236,.36)'));
        for (const [n, col, a, k] of [[8, '#453757', 120, 1], [6, '#2f233c', 150, 2]]) for (let i = 0; i < n; i++) { const x = (i + hash(i, k, 40) * 0.7) * W / n, w = 26 + hash(i, k, 41) * 40; wrap(W, o => { spike(c, x + o, 0, w, a + hash(i, k, 42) * 120, col); spike(c, x + o + 30, H, w * 1.2, -a - hash(i, k, 43) * 110, col); }); }
        for (const [x, w, s] of [[430, 70, 1], [840, 88, -1]]) wrap(W, o => giant(c, [[x + o, -10, w], [x + o + s * 60, 170, w * 0.8], [x + o - s * 10, 330, w * 0.7], [x + o + s * 70, H + 10, w * 0.95]], '#20162a', '#35283f'));
        for (const [x, y, R] of [[230, 230, 230], [640, 300, 180], [960, 210, 210]]) wrap(W, o => wheel(c, x + o, y, R, x, 'rgba(226,216,240,.2)'));
        fade(c, W, H, 0.24);
      },
      near(c, W, H) {
        for (let i = 0; i < 12; i++) { const x = (i + hash(i, 44) * 0.6) * W / 12, w = 18 + hash(i, 45) * 26, h = 50 + hash(i, 46) * 80; wrap(W, o => { c.fillStyle = '#191020'; c.fillRect(x + o - 60, 0, 120, 34); spike(c, x + o, 32, w, h, '#191020'); }); }
        for (const [x, w, s] of [[120, 56, 1], [660, 70, -1]]) wrap(W, o => { giant(c, [[x + o, -10, w], [x + o + s * 34, 150, w * 0.72], [x + o - s * 22, 300, w * 0.66], [x + o + s * 20, 450, w * 0.8], [x + o - s * 10, H + 10, w * 1.3]], '#241930', '#3e3049'); for (let i = 0; i < 9; i++) { const y = 60 + i * 52; c.strokeStyle = 'rgba(206,194,220,.45)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + o - 34, y + 16); c.quadraticCurveTo(x + o + 6, y + 24, x + o + 44, y - 6); c.stroke(); } });
        for (const [x, y, s] of [[300, 150, 1.25], [410, 96, 0.9], [520, 176, 1.05], [800, 120, 1.3], [885, 176, 0.95]]) { c.globalAlpha = 0.6; cocoon(c, x, 0, y, s); c.globalAlpha = 1; }
        for (const [x, d] of [[230, 1], [600, -1], [930, 1]]) wrap(W, o => { c.strokeStyle = 'rgba(206,194,220,.4)'; c.lineWidth = 1.2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x + o, 30 + i * 4); c.quadraticCurveTo(x + o + d * (60 + i * 10), 110 + i * 44, x + o + d * (150 + i * 8), 40 + i * 9); c.stroke(); } });
        fade(c, W, H, 0.28);
      },
      moving(c, now, cx, VW, H) {                   // threads that came loose, drifting
        c.strokeStyle = '#e2d8f0'; c.lineWidth = 1.2; for (let i = 0; i < 14; i++) { const d = 0.3 + hash(i, 3) * 0.4; let x = (hash(i, 4) * VW + Math.sin(now * 0.4 + i * 2) * 40 - cx * d) % VW; if (x < 0) x += VW; const u = (hash(i, 5) + now * (0.015 + hash(i, 1) * 0.02)) % 1, y = H * u, w = 7 + hash(i, 2) * 9; c.globalAlpha = 0.5 * Math.sin(Math.PI * u); c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y + Math.sin(now + i) * 7, x + w, y - 2); c.stroke(); } c.globalAlpha = 1;
      }
    },

    /* the hall: nothing but him and the gate he keeps shut */
    hall: {
      pal: { wall: [345, 17, 12], rock: [340, 10, 30], bg: '#14090d', dark: '8,3,6', night: 0.945, wax: 0.15, lift: 0, edge: '' }, farW: 1152, nearW: 832,
      lights: [[190, 260, 180, 0.18], [576, 260, 180, 0.18], [960, 260, 180, 0.18]],
      far(c, W, H) {
        c.fillStyle = pal.bg; c.fillRect(0, 0, W, H); bricks(c, 0, 0, W, H, -4);
        for (let i = 0; i < 6; i++) { const x = i * 192; c.fillStyle = hsl(7); c.fillRect(x + 60, 0, 72, H); c.fillStyle = hsl(13); c.fillRect(x + 60, 0, 7, H); c.fillStyle = hsl(15); for (const y of [120, 300]) c.fillRect(x + 50, y, 92, 10); }
        const g = c.createLinearGradient(0, 240, 0, H); g.addColorStop(0, 'rgba(255,90,40,0)'); g.addColorStop(1, 'rgba(255,90,40,.16)'); c.fillStyle = g; c.fillRect(0, 240, W, H);
      },
      near(c, W, H) { for (const x of [0, W / 2]) { arch(c, x, 58, W / 2); pillar(c, x, 58, H); capital(c, x, 58); } },
      moving(c, now, cx, VW, H) {                   // embers from under the gate
        c.fillStyle = '#ff8a3e'; for (let i = 0; i < 18; i++) { let x = (hash(i, 4) * VW + Math.sin(now * 0.9 + i) * 22 - cx * 0.5) % VW; if (x < 0) x += VW; const u = (hash(i, 5) + now * (0.05 + hash(i, 1) * 0.05)) % 1; c.globalAlpha = 0.8 * (1 - u); c.fillRect(x, H * (0.8 - u * 0.8), 2.4, 2.4); } c.globalAlpha = 1;
      }
    }
  };

  for (const p of Object.values(PLACES)) p.pal = { rough: false, silk: false, ...p.pal };      // every place says it: the rock of one stage never stays in the next

  /* ---------- the sealed gate behind the Warden. x: middle, y: floor, open: 0..1 ---------- */
  Art.seal = (c, x, y, open, now) => {
    const shape = (w, h, s) => { c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w, y - s); c.quadraticCurveTo(x - w * 0.94, y - h + 26, x, y - h); c.quadraticCurveTo(x + w * 0.94, y - h + 26, x + w, y - s); c.lineTo(x + w, y); c.closePath(); };
    c.fillStyle = hsl(19); shape(192, 300, 150); c.fill(); c.fillStyle = hsl(26); shape(181, 288, 148); c.fill(); c.fillStyle = hsl(9); shape(170, 276, 146); c.fill();
    c.save(); shape(164, 270, 145); c.clip();
    const g = c.createLinearGradient(0, y - 270, 0, y); g.addColorStop(0, '#3a1a10'); g.addColorStop(0.7, '#e07a24'); g.addColorStop(1, '#ffd27a'); c.fillStyle = g; c.fillRect(x - 170, y - 280, 340, 280);
    c.fillStyle = 'rgba(60,20,12,.5)'; for (let i = 0; i < 5; i++) c.fillRect(x - 150 + i * 20, y - 12 - i * 17, 300 - i * 40, 5);   // the way further down
    const d = open * 158;
    for (const s of [-1, 1]) {
      c.save(); c.translate(x + s * d, 0); const a = s < 0 ? -166 : 1.5, w = 164.5;
      c.fillStyle = '#4b4049'; c.fillRect(a, y - 280, w, 274); c.fillStyle = '#5c5059'; c.fillRect(a, y - 280, 5, 274);
      for (let i = 0; i < 4; i++) { c.fillStyle = '#372d36'; c.fillRect(a, y - 246 + i * 66, w, 11); for (let k = 0; k < 6; k++) circ(c, a + 14 + k * 27, y - 240.5 + i * 66, 3.2, '#75676f'); }
      c.fillStyle = 'rgba(0,0,0,.28)'; for (let k = 1; k < 4; k++) c.fillRect(a + k * 41, y - 280, 3, 274);
      // each leaf bears half of a dead flame
      c.beginPath(); c.moveTo(0, y - 236); c.quadraticCurveTo(s * 40, y - 176, s * 27, y - 146); c.quadraticCurveTo(s * 16, y - 128, 0, y - 126); c.closePath(); c.fillStyle = open > 0 ? '#a8521e' : '#241a22'; c.fill();
      c.restore();
    }
    c.restore();
    if (open < 0.12) for (const [a, b, e, f] of [[-160, 206, 160, 66], [160, 206, -160, 66]]) { c.strokeStyle = '#2b2129'; c.lineWidth = 8; c.beginPath(); c.moveTo(x + a, y - b); c.lineTo(x + e, y - f); c.stroke(); c.strokeStyle = '#74666e'; c.lineWidth = 4; c.setLineDash([11, 5]); c.stroke(); c.setLineDash([]); }
  };
  // its light, above the dark: a line under the doors, a flood when they part
  Art.sealLight = (c, x, y, open, now, guarded) => {
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y - 4); const p = 0.85 + Math.sin(now * 2.2) * 0.15, r = 190 + open * 330; c.scale(1, 0.34 + open * 0.55);
    const g = c.createRadialGradient(0, 0, 4, 0, 0, r); g.addColorStop(0, `rgba(255,140,50,${(0.4 + open * 0.3) * p})`); g.addColorStop(1, 'rgba(255,90,30,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, Math.PI, 0); c.fill(); c.restore();
    c.fillStyle = `rgba(255,205,120,${0.85 * p})`; if (guarded) for (const [a, w] of [[-160, 74], [-21, 38], [86, 74]]) c.fillRect(x + a, y - 5, w, 3.5); else c.fillRect(x - 160, y - 5, 320, 3.5);
  };

  /* ---------- between two stages: Candle goes down. u: 0..1, a and b: the places above and below ---------- */
  const STEPS = 9, SX = 46, SY = 31;
  Art.descent = (c, VW, H, u, a, b, now) => {
    const Z = 1.4; c.save(); c.scale(Z, Z); VW /= Z; H /= Z;
    const A = PLACES[a].pal, B = PLACES[b].pal, s = u * STEPS, i0 = Math.floor(s), f = s - i0, X = VW * 0.46, Y = H * 0.56, ox = s * SX - X, oy = s * SY - Y;   // world = picture + (ox, oy)
    const deep = y => lim((y / SY - 1) / (STEPS - 3), 0, 1), col = (P, k, dl, x, y) => `hsl(${P[k][0] + hash(x, y, 1) * 10},${P[k][1]}%,${P[k][2] + dl + hash(x, y, 3) * 5}%)`, pick = (x, y) => hash(x, y, 9) < deep(y + 40) ? B : A;
    c.fillStyle = '#0c070d'; c.fillRect(0, 0, VW, H); c.save(); c.translate(-ox, -oy);
    for (let y = Math.floor(oy / 24) * 24; y < oy + H; y += 24) for (let x = Math.floor(ox / 48) * 48 - ((y / 24) & 1 ? 24 : 0); x < ox + VW; x += 48) { const Q = pick(x, y); c.fillStyle = col(Q, 'wall', 0, x, y); if (Q.rough) { const h = hash(x, y, 5); ell(c, x + 24, y + 12, 27 + h * 8, 15 + h * 5, c.fillStyle, h - 0.5); ell(c, x + 18, y + 7, 14, 4, 'rgba(255,220,170,.05)', h - 0.5); } else c.fillRect(x + 1, y + 1, 46, 22); }
    const first = Math.floor(ox / SX) - 1, last = Math.ceil((ox + VW) / SX) + 1;
    for (let i = first; i <= last; i++) {           // what waits below comes into view on the wall
      const x = i * SX, y = i * SY; if (i < 3 || i % 2) continue;
      if (b === 'caverns') { if (y > 90) root(c, x + 10, y - 200, 70 + hash(i, 2) * 60, 8, i, '#4a301b'); if (y > 140 && i % 4 === 1) { halo(c, x + 20, y - 80, 46, 'rgba(255,176,84,.4)'); amber(c, x + 20, y - 62, 0.9, i); } }
      else if (b === 'nest') { if (i % 4 === 1) cocoon(c, x + 20, y - 200, y - 150 + hash(i, 2) * 30, 0.9); else { c.save(); c.beginPath(); c.rect(x - 60, y - 200, 170, 200); c.clip(); wheel(c, x + 20, y - 110, 70, i, 'rgba(222,212,236,.3)'); c.restore(); } }
      else if (b === 'galleries') chainLine(c, x + 20, y - 190, y - 70 - hash(i, 2) * 50, '#4a5570');
      else if (b === 'catacomb') { c.fillStyle = '#0b0605'; c.beginPath(); c.moveTo(x, y - 60); c.lineTo(x, y - 96); c.quadraticCurveTo(x + 23, y - 122, x + 46, y - 96); c.lineTo(x + 46, y - 60); c.fill(); if (i % 4) { skull(c, x + 14, y - 60, 1.1); skull(c, x + 32, y - 60, 1.1); } else for (let q = 0; q < 4; q++) snuffed(c, x + 8 + q * 10, y - 60, 12 + hash(i, q) * 16, 6); }
    }
    for (let i = first; i <= last; i++) {           // stone above and below the stairs
      const x = i * SX, y = i * SY, P = deep(y) > 0.4 ? B : A;
      c.fillStyle = '#0c070d'; c.fillRect(x, y - 1000, SX + 1, 800); c.fillStyle = col(P, 'rock', -17, i, 1); c.fillRect(x, y - 216, SX + 1, 18);
      c.fillStyle = col(P, 'wall', -3, i, 2); c.fillRect(x, y, SX + 1, 900); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x + SX - 3, y + 12, 4, SY);
      c.fillStyle = col(P, 'rock', 0, i, 3); rr(c, x - 3, y, SX + 4, 12, 3); c.fill(); c.fillStyle = col(P, 'rock', 13, i, 3); c.fillRect(x - 1, y, SX, 3);
    }
    if (b === 'hall') { const g = c.createRadialGradient(ox + VW, oy + H, 20, ox + VW, oy + H, 520); g.addColorStop(0, `rgba(255,110,40,${0.5 * u})`); g.addColorStop(1, 'rgba(255,90,30,0)'); c.fillStyle = g; c.fillRect(ox, oy, VW, H); }
    c.restore();
    // he hops from step to step; the picture follows calmly
    const air = f > 0.12 && f < 0.9, h = lim((f - 0.12) / 0.78, 0, 1), hx = X + (i0 + h - s) * SX + SX * 0.4, hy = Y + (i0 + h * h - s) * SY - Math.sin(Math.PI * h) * 15;
    const g = c.createRadialGradient(hx, hy - 30, 30, hx, hy - 30, 250); g.addColorStop(0, 'rgba(7,3,10,0)'); g.addColorStop(0.55, 'rgba(7,3,10,.45)'); g.addColorStop(1, 'rgba(7,3,10,.93)'); c.fillStyle = g; c.fillRect(0, 0, VW, H);
    Art.candle(c, { x: hx, y: hy, face: 1, ax: 1, ay: 0, run: 0, step: 0, air, squash: air ? -0.06 : 0.16, lean: -0.3, crouch: 0, recoil: 0, low: false, ouch: false, room: 999, now });
    const k = Math.max(1 - u * 9, (u - 0.88) * 8.4); if (k > 0) { c.fillStyle = `rgba(5,2,8,${Math.min(1, k)})`; c.fillRect(0, 0, VW, H); }
    c.restore();
  };
})();
