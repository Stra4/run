/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* The pictures of the bridge, the Brood Mother and the end of the nest. The game itself is in js/bridge.js and js/mother.js. */
'use strict';
(() => {
  const { ell, circ, rr, hash, T } = Art, SIX = [[-6, -16, 3], [6, -16, 3], [-11, -10, 2], [11, -10, 2], [-3, -8, 1.8], [3, -8, 1.8]];
  // one of her legs from below: thick at the foot, a claw at the tip
  Art.broodLeg = (c, x, y0, y1, d) => {
    const k = y0 - y1, m = y1 + Math.min(120, k * 0.5), at = (w, f, o) => { c.fillStyle = f; c.beginPath(); c.moveTo(x + d * 26 - w * 1.5, y0); c.lineTo(x + d * 15 - w, m); c.lineTo(x + o, y1); c.lineTo(x + d * 15 + w, m); c.lineTo(x + d * 26 + w * 1.5, y0); c.closePath(); c.fill(); };
    at(9, '#1e1622', 0); at(3, '#4a3a54', 0); circ(c, x + d * 15, m, 8.5, '#2a2030'); c.fillStyle = '#c2283c'; c.beginPath(); c.moveTo(x, y1); c.lineTo(x + d * 3 - 3.4, y1 + 20); c.lineTo(x + d * 3 + 3.4, y1 + 20); c.fill();
  };
  function hourglass(c, k) { c.fillStyle = k > 0.3 ? '#ff4258' : '#c2283c'; c.beginPath(); for (const [a, b] of [[-7, 4], [7, 4], [0, 14], [7, 24], [-7, 24], [0, 14]]) c.lineTo(a, b); c.closePath(); c.fill(); }
  // she herself, in the units of Candle Crypt. low: on the floor, legs planted
  function body(c, B, x, y, now, signs) {
    const S = 2.5, st = B.st, low = B.phase === 2 || st === 'crouch' || st === 'dash' || st === 'side', fast = st === 'dash' || B.phase === 2, back = B.flip, wild = st === 'back' || st === 'open' || st === 'die', shake = st === 'aim' || st === 'crouch' || st === 'roar' ? Math.sin(now * 70) * 1.2 : 0, dead = st === 'die' ? Math.min(1, B.t / 1) : 0;
    c.save(); c.translate(x + shake + (B.hot > 0 ? Math.sin(now * 190) * 2 : 0), y); c.scale(S, S * (st === 'crouch' ? 0.86 + 0.02 * Math.sin(now * 40) : 1)); c.rotate((B.lean || 0) + (st === 'dash' ? B.face * 0.12 : 0) + (st === 'aim' && B.act === 'fan' ? -B.face * 0.16 * Math.min(1, B.t * 3) : 0));
    if (signs) { c.globalAlpha *= 0.4; }
    c.lineCap = c.lineJoin = 'round';
    for (const [w, f] of [[4.6, '#1e1622'], [1.4, '#4a3a54']]) {
      c.strokeStyle = f; c.lineWidth = w;
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const q = Math.sin(now * (wild ? 13 : fast ? 26 : 5) + i * 1.3 + s) * (dead ? 4 * (1 - dead) : 4), P0 = [s * 10, -4 + i * 6]; let K, E;
        if (back > 0.5) { K = [s * (26 + i * 5) * (1 - 0.35 * dead), -30 + i * 7 + q]; E = [s * (14 + i * 9) * (1 - 0.5 * dead), -52 + i * 9 - q + dead * 16]; }                       // on her back, legs in the air
        else if (low) { K = [s * (33 + i * 3), -24 + i * 8 + q * 0.6]; E = [s * (40 + i * 5) + q, 23]; }
        else { const h = B.bare; K = [s * (30 + i * 2), (-34 + i * 7) * (1 - h) + (2 + i * 8) * h + q * 0.5]; E = [s * (17 + i * 5) * (1 - h) + s * (36 + i * 3) * h, (-62 + i * 13) * (1 - h) + (30 + i * 7) * h + q]; }      // hanging: legs up around the threads, or let down
        c.beginPath(); c.moveTo(...P0); c.lineTo(...K); c.lineTo(...E); c.stroke();
      }
    }
    const hot = B.hot > 0, by = back > 0.5 ? -3 : 6, hy = back > 0.5 ? 6 : -20, look = B.face * 2.4 * (1 - back);
    const head = () => { circ(c, look, hy, 17, hot ? '#7a5a6e' : B.phase === 2 ? '#5a2c40' : '#3a2c40'); ell(c, look - 5, hy - 7, 8, 4, 'rgba(150,120,170,.3)', -0.4); if (!signs) for (const [a, b, r] of SIX) circ(c, a + look, hy + (b + 12) * (back > 0.5 ? -1 : 1), r, dead > 0.6 ? '#4a2030' : '#ff4d6d'); };
    if (back > 0.5) head();
    ell(c, 0, by, 27, 22, hot ? '#6a4a5e' : '#2a2030'); ell(c, -5, by - 7, 15, 9, 'rgba(120,96,140,.28)', -0.3); if (st === 'aim' && B.act !== 'dash') { const u = Math.min(1, B.t / 0.8); ell(c, 0, by + 4, 20 * u, 16 * u, B.act === 'fan' ? 'rgba(240,232,250,.5)' : 'rgba(255,120,90,.4)'); }
    if (B.belly > 0) { const g = c.createRadialGradient(0, by, 2, 0, by, 30); g.addColorStop(0, `rgba(255,170,90,${0.85 * B.belly * (1 - dead)})`); g.addColorStop(1, 'rgba(255,60,60,0)'); c.fillStyle = g; c.fillRect(-32, by - 32, 64, 64); }
    c.save(); c.translate(0, by - 14); if (B.belly > 0) { const z = 1 + 0.18 * B.belly; c.translate(0, 14); c.scale(z, z); c.translate(0, -14); } hourglass(c, B.belly); c.restore();
    if (back <= 0.5) head(); c.restore(); return { hy: y + hy * S, look: look * S, S };
  }
  let soft = null;                                 // one warm light, painted once
  const glow = () => { if (!soft) { soft = document.createElement('canvas'); soft.width = soft.height = 128; const g = soft.getContext('2d'), q = g.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, 'rgba(255,200,110,.6)'); q.addColorStop(0.4, 'rgba(255,160,60,.24)'); q.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } return soft; };
  function thread(c, l, col, w, sag = 0) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(l[0], l[1]); c.quadraticCurveTo((l[0] + l[2]) / 2 + sag, (l[1] + l[3]) / 2, l[2], l[3]); c.stroke(); }
  const cut = (l, u) => [l[0] + (l[2] - l[0]) * u, l[1] + (l[3] - l[1]) * u, l[2], l[3]];
  Art.mother = (c, B, a, now) => {
    if (B.st === 'sleep') return; const x = B.px + (B.x - B.px) * a, y = B.py + (B.y - B.py) * a, V = { ...B, x, y };
    if (B.phase === 1 || B.st === 'die' || B.st === 'roar') for (const o of B.threads) if (o.t < 0) thread(c, threadLine(o, V), '#b8aac6', 3.4); else if (o.t < 1) thread(c, cut(threadLine(o, V), Math.min(0.95, 0.3 + o.t)), `rgba(206,194,220,${1 - o.t})`, 3, Math.sin(now * 9) * 20);
    if (B.y < B.floor - 70) ell(c, x, B.floor + 2, 60, 6, 'rgba(0,0,0,.35)'); body(c, B, x, y, now);
  };
  /* above the dark */
  Art.motherSigns = (c, B, M, a, now) => {
    if (B.st === 'sleep' || B.st === 'gone') return; const x = B.px + (B.x - B.px) * a, y = B.py + (B.y - B.py) * a, V = { ...B, x, y }, F = M[B.phase];
    if (B.phase === 1 && B.st !== 'die') for (const o of B.threads) {
      const l = threadLine(o, V); if (o.t >= 0) { if (o.t < 0.8) { const list = []; for (let i = 0; i < 7; i++) { const u = 0.12 + i * 0.1 + o.t * 0.4; if (u < 1) list.push([l[0] + (l[2] - l[0]) * u, l[1] + (l[3] - l[1]) * u + 14, 0.55 * (1 - o.t / 0.8), i + o.i * 7]); } Art.blaze(c, list, now); } continue; }
      if (B.bare > 0) {                            // bare: it shines, and where sparks have touched it, it smoulders
        thread(c, l, `rgba(255,196,110,${0.28 * B.bare})`, 13 + Math.sin(now * 9) * 2); thread(c, l, `rgba(255,244,214,${B.bare})`, 3.6); const u = (now * 0.9 + o.i * 0.27) % 1; circ(c, l[0] + (l[2] - l[0]) * u, l[1] + (l[3] - l[1]) * u, 4, `rgba(255,255,255,${B.bare})`);
        if (o.hp < M.thread) circ(c, l[0] + (l[2] - l[0]) * 0.4, l[1] + (l[3] - l[1]) * 0.4, 7 + Math.sin(now * 30) * 2, '#ff8a3e');
      } else thread(c, l, 'rgba(206,194,220,.35)', 2.4);
    }
    if (B.st === 'wake') {                         // the fifth thread and the candle that still glows
      const l = [x, y - 40, x + 26, B.floor - M.top], q = [x + 16, y - 158], t = B.teach.t; if (t < 0.9) { thread(c, l, '#fff4d6', 3.6); if (t >= 0) { thread(c, l, 'rgba(255,150,50,.5)', 14); const list = []; for (let i = -4; i <= 4; i++) if (Math.abs(i) < t * 7) list.push([q[0] + i * 1.6, q[1] - i * 24 + 14, 0.8, i + 9]); Art.blaze(c, list, now); } }
      else if (t < 1.7) for (const s of [0, 1]) Art.blaze(c, [[l[s * 2] + 4, (s ? l[3] + 60 : l[1] - 30) + 10, 0.7 * (1 - (t - 0.9) / 0.8), s + 3]], now); if (t < 0.9) { Art.cocoon(c, q[0] + 24, q[1] - 200, q[1] - 26, 0.9); Art.glowDot(c, q[0] + 24, q[1] - 14, 4 + Math.sin(now * 20), '#fff2c0', 'rgba(255,170,60,.5)'); }
    }
    if (B.st === 'die' && B.t > 1) return;
    c.save(); const h = body(c, { ...B, belly: B.belly }, x, y, now, true); c.restore();
    if (B.flip < 0.5) for (const [p, q, r] of SIX) { const ex = x + h.look + p * h.S, ey = h.hy + (q + 12) * h.S; circ(c, ex, ey, r * h.S * 1.6, 'rgba(255,60,90,.22)'); circ(c, ex, ey, r * h.S * 0.85, '#ff4d6d'); }
    if (B.belly > 0) { const p = 0.6 + 0.4 * Math.sin(now * 10); c.save(); c.translate(x, y - 7.5 - 14 * 2.95); c.scale(2.95, 2.95); c.globalAlpha = B.belly * p; hourglass(c, 1); c.restore(); }
    if (B.st === 'aim' || B.st === 'crouch') { const z = 1.5 + 0.2 * Math.sin(now * 30); c.save(); c.translate(x, y - (B.st === 'crouch' ? 108 : 100)); c.scale(z, z); for (const [q, f] of [[2, '#2a0a10'], [0, '#ff6a4a']]) { c.fillStyle = f; rr(c, -2.5 - q, -10 - q, 5 + 2 * q, 12 + 2 * q, 2); c.fill(); rr(c, -2.5 - q, 5 - q, 5 + 2 * q, 5 + 2 * q, 2); c.fill(); } c.restore(); }
    if (B.st === 'aim' && B.act === 'fan' && B.aim !== undefined) { const u = Math.min(1, B.t / F.fan); c.strokeStyle = `rgba(240,232,250,${0.15 + 0.4 * u})`; c.lineWidth = 2; c.setLineDash([7, 9]); for (let i = 0; i < F.balls; i++) { const g = B.aim + (i - (F.balls - 1) / 2) * F.gap; c.beginPath(); c.moveTo(x + Math.cos(g) * 60, y + 20 + Math.sin(g) * 50); c.lineTo(x + Math.cos(g) * (60 + 110 * u), y + 20 + Math.sin(g) * (50 + 110 * u)); c.stroke(); } c.setLineDash([]); }
    if (B.st === 'aim' && B.act === 'brood') for (const e of B.eggs) { Art.floorMark(c, e, B.floor, 24, B.t > F.brood - 0.35, now); c.globalAlpha = Math.min(0.7, B.t); ell(c, e, B.floor - 15, 11, 14, '#cfc2dc'); c.globalAlpha = 1; }
    if (B.st === 'side') Art.floorMark(c, B.to, B.floor, 60, true, now);
    if (B.st === 'crouch' || B.st === 'dash') { const e = B.face > 0 ? B.hi : B.lo, k = B.st === 'dash' ? 1 : Math.min(1, B.t / F.dash * 1.6), p = x + B.face * 40, q = p + (e - p) * k; c.fillStyle = `rgba(255,90,50,${0.3 + 0.3 * k})`; c.fillRect(Math.min(p, q), B.floor - 3, Math.abs(q - p), 8); c.fillStyle = `rgba(255,205,120,${0.5 + 0.4 * Math.sin(now * 22)})`; c.fillRect(Math.min(p, q), B.floor - 3, Math.abs(q - p), 2.5); }
  };
  /* what hangs in her hall: wrapped candles, then lights */
  Art.wrapped = (c, B, now) => {
    for (const q of B.cocoons) if (q.t < 0) Art.cocoon(c, q.x, B.floor - 470, q.y, q.s);
  };
  Art.freed = (c, B, now) => {
    for (const q of B.cocoons) if (q.t >= 0) { const u = q.lit, s = q.s * 1.1, y = q.y + 62 * s + Math.sin(now * 1.6 + q.x) * 4; if (u < 1) { c.globalAlpha = 1 - u; Art.cocoon(c, q.x, q.y - 30, q.y, q.s); c.globalAlpha = 1; } { const r = (88 + Math.sin(now * 7 + q.x) * 4) * s * u; c.drawImage(glow(), q.x - r, y - 34 * s - r, 2 * r, 2 * r); } c.save(); c.translate(q.x, y); c.scale(s, s); Art.miniCandle(c, 0, 0, now + q.x, true); c.restore(); }
  };
  /* under the floor: the blue light of the Crystal Depths. x0, x1: the hole, y: the floor, k: 0..1 */
  Art.deep = (c, x0, x1, y, H, k, now) => {
    H = Math.min(H, 262); const w = x1 - x0, m = (x0 + x1) / 2; c.save(); c.beginPath(); c.moveTo(x0 + 4, y); c.lineTo(x0 - 8, y + 40); c.lineTo(x0 + 6, y + 110); c.lineTo(x0 - 6, y + H); c.lineTo(x1 + 6, y + H); c.lineTo(x1 - 8, y + 120); c.lineTo(x1 + 8, y + 50); c.lineTo(x1 - 4, y); c.closePath(); c.clip();
    const g = c.createLinearGradient(0, y, 0, y + H); g.addColorStop(0, '#0c1c34'); g.addColorStop(0.45, '#1f6f9c'); g.addColorStop(1, '#a8f0ff'); c.fillStyle = g; c.fillRect(x0 - 10, y, w + 20, H);
    for (const [n, f, f2, z] of [[7, '#16507a', '#2f86ad', 1], [6, '#3aa6cc', '#b8f4ff', 0.8]]) for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5 + (hash(i, n, 71) - 0.5) * 0.7) * w / n, h = (110 + hash(i, n, 72) * 120) * z, r = 13 + hash(i, n, 73) * 11, b = y + H + 6, t = (hash(i, n, 74) - 0.5) * 50; c.fillStyle = f; c.beginPath(); c.moveTo(x - r, b); c.lineTo(x - r * 0.8 + t, b - h * 0.8); c.lineTo(x + t, b - h); c.lineTo(x + r * 0.8 + t, b - h * 0.78); c.lineTo(x + r, b); c.fill(); c.fillStyle = f2; c.beginPath(); c.moveTo(x - r * 0.2, b); c.lineTo(x - r * 0.1 + t, b - h * 0.75); c.lineTo(x + t, b - h); c.lineTo(x + r * 0.8 + t, b - h * 0.78); c.lineTo(x + r, b); c.fill(); }
    c.restore();
    c.fillStyle = '#3a2a1c'; for (const [x, s] of [[x0, 1], [x1, -1]]) { c.beginPath(); c.moveTo(x - s * 6, y); c.lineTo(x + s * 16, y); c.lineTo(x + s * 7, y + 26); c.lineTo(x + s * 13, y + 52); c.lineTo(x - s * 6, y + 90); c.fill(); }
  };
  Art.deepLight = (c, x0, x1, y, k, now) => {
    if (k <= 0) return; const m = (x0 + x1) / 2, w = (x1 - x0) / 2; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(0, y + 30, 0, y - 300); g.addColorStop(0, 'rgba(90,200,255,0)'); g.addColorStop(0.12, `rgba(80,180,255,${0.15 * k})`); g.addColorStop(1, 'rgba(60,140,255,0)'); c.fillStyle = g;
    for (const s of [1, 0.75, 0.5]) { const o = Math.sin(now * 0.9 + s * 4) * 12; c.beginPath(); c.moveTo(m - w * s, y + 30); c.lineTo(m - w * s - 90 * s + o, y - 300); c.lineTo(m + w * s + 90 * s + o, y - 300); c.lineTo(m + w * s, y + 30); c.fill(); }
    c.fillStyle = '#d8faff'; for (let i = 0; i < 16; i++) { const u = (hash(i, 81) + now * (0.12 + hash(i, 82) * 0.12)) % 1; c.globalAlpha = k * Math.sin(Math.PI * u); c.fillRect(m + (hash(i, 83) - 0.5) * w * 2.2, y + 160 - u * 380, 3, 3); } c.restore();
  };
})();
