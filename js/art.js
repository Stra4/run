/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Art — everything is drawn in code, with the colours and shapes of Candle Crypt.
 * Pure drawing: nothing here changes the game. Every function takes the 2D context first.
 * Rule: whatever is drawn here must be able to stand inside Candle Crypt without standing out.
 */
(function () {
  'use strict';
  const T = 48;
  // colours of the place we are in (js/places.js): Object.assign(pal, place.pal)
  const pal = { wall: [285, 13, 14], rock: [285, 9, 33], bg: '#140c17', dark: '6,3,10', night: 0.945, wax: 0.3, lift: 0, edge: '' };

  const hash = (x, y = 0, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const circ = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const ell = (c, x, y, rx, ry, f, a = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 7); c.fill(); };
  const glowDot = (c, x, y, r, col, halo) => { circ(c, x, y, r * 2, halo); circ(c, x, y, r, col); circ(c, x - r * 0.3, y - r * 0.3, r * 0.4, 'rgba(255,255,255,.8)'); };
  const stone = (dl, x, y) => `hsl(${pal.wall[0] + hash(x, y, 1) * 12},${pal.wall[1] + hash(x, y, 2) * 7}%,${pal.wall[2] + dl + hash(x, y, 3) * 6}%)`;

  function bricks(c, x0, y0, w, h, dl) {
    for (let y = Math.floor(y0 / 16) * 16; y < y0 + h; y += 16) {
      const o = (y / 16) & 1 ? 16 : 0;
      for (let x = Math.floor(x0 / 32) * 32 - o; x < x0 + w; x += 32) { c.fillStyle = stone(dl, x, y); c.fillRect(x + 1, y + 1, 30, 14); }
    }
  }

  /* ---------- hero ---------- */
  function flame(c, x, y, s, now, lean, stretch = 0) {
    const fl = Math.sin(now * 22) * 1.4 + Math.sin(now * 9) * 0.8 + stretch, L = lean;
    ell(c, x + L * 5 * s, y + Math.abs(L) * 2 * s, 5.5 * s, (9 + fl) * s, '#ff8a1e', L * 0.6);
    ell(c, x + L * 3.5 * s, y + 2 * s + Math.abs(L) * 1.5 * s, 2.8 * s, (5 + fl * 0.5) * s, '#ffe38a', L * 0.6);
  }
  const BIG = 1.15;                                // Candle and the foes are drawn this much larger than in build 4; their bodies in the game are not
  /* o: { x, y (feet), face, ax, ay, run (0..1), step (phase), air, squash, lean, crouch, recoil, now,
   *      low (little wax left), ouch (just hit), room (px from the feet to the ceiling) }
   * No mouth, no brows: he speaks with two eyes, his flame and his wax. */
  function candle(c, o) {
    const S = 1.25 * BIG, sq = o.squash, cr = o.crouch;
    const g = c.createRadialGradient(o.x, o.y - 48, 2, o.x, o.y - 48, 60);
    g.addColorStop(0, 'rgba(255,190,80,.42)'); g.addColorStop(1, 'rgba(255,190,80,0)'); c.fillStyle = g; c.fillRect(o.x - 60, o.y - 108, 120, 120);
    c.save(); c.translate(o.x, o.y); c.scale(S * (1 + sq * 0.5 + cr * 0.14), S * (1 - sq * 0.5));
    // little wax feet: a run cycle on the ground, tucked in the air
    const bob = o.air ? 0 : Math.abs(Math.sin(o.step)) * 2.2 * o.run;
    for (const s of [-1, 1]) {
      const p = o.step + (s > 0 ? Math.PI : 0);
      const fx = o.air ? s * 5 - o.face * 2 : s * 4.5 * (1 - o.run) + Math.cos(p) * 8 * o.run * o.face;
      const fy = o.air ? -1 + s * 1.2 : -Math.max(0, Math.sin(p)) * 5 * o.run;
      ell(c, fx + o.face, fy - 2.2, 5, 2.8, s > 0 ? '#cdb78f' : '#e6d5b2');
    }
    c.translate(0, -3 - bob); c.rotate(o.run * o.face * 0.09);
    const h = 22 - cr * 8, top = -h;
    c.fillStyle = '#f3e6cc'; rr(c, -10, top, 20, h, 5); c.fill();
    c.fillStyle = '#dcc8a4'; rr(c, o.face > 0 ? -9 : 4, top, 5, 12 - cr * 4, 2.5); c.fill();
    c.fillStyle = '#fffaf0'; c.fillRect(o.face > 0 ? 5 : -8, top + 3, 3, 12 - cr * 4);
    if (o.run > 0.1) {                             // wax runs down the side the wind leaves alone
      const u = (o.step / 7) % 1; c.fillStyle = '#e6d5b2'; rr(c, o.face > 0 ? -11 : 8, top + 2, 3, 4 + u * 11, 1.5); c.fill(); circ(c, o.face > 0 ? -9.5 : 9.5, top + 6 + u * 11, 1.9, '#e6d5b2');
    }
    // two eyes: they look where he aims, blink now and then, and narrow for a moment when he is hit
    const ex = o.face * 1.1 + o.ax * 1.4, ey = top + 10 - cr * 2 + o.ay * 2.4, bl = o.now % 3.4, open = o.ouch ? 0.34 : bl < 0.15 ? Math.max(0.12, Math.abs(bl - 0.075) / 0.075) : 1;
    for (const s of [-1, 1]) ell(c, s * 4 + ex, ey, o.ouch ? 2.8 : 2.4, 2.4 * open, '#2a1520');
    c.strokeStyle = '#3a2a20'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, top); c.lineTo(o.lean * 1.5, top - 4); c.stroke();
    // the flame: leans with him, flares up with every spark, gutters when little wax is left, ducks under a low ceiling
    const gut = o.low ? 0.7 + 0.16 * Math.sin(o.now * 31) * Math.sin(o.now * 7.3) - (Math.sin(o.now * 5.1) > 0.86 ? 0.25 : 0) : 1, z = gut * (1 + o.recoil * 0.34), fit = lim((o.room / S - 3 - h) / 20 / z, 0.35, 1);
    c.save(); c.translate(o.lean * 1.5, top - 2); c.scale(1, fit); flame(c, 0, -9 * z, z, o.now, o.lean * 1.25, -sq * 8); c.restore();
    c.restore();
    // the spark he throws next, always on the side you aim at. No hand: Candle has none in Candle Crypt
    const by = o.y - 17 + cr * 5 - bob, d = 24 - o.recoil * 6;
    glowDot(c, o.x + o.ax * (d + 5), by + o.ay * (d + 5), 3 + o.recoil * 3 + Math.sin(o.now * 30) * 0.4, '#ffcf5a', 'rgba(255,160,40,.35)');
  }

  /* ---------- props ---------- */
  function urn(c, x, y, seed, hot) {
    c.save(); c.translate(x, y);
    ell(c, 0, 0, 13, 3, 'rgba(0,0,0,.35)');
    c.fillStyle = hot ? '#fff2d8' : ['#8a5f4a', '#7c6470', '#8a7248'][Math.floor(hash(seed, 9) * 3)];
    c.beginPath(); c.moveTo(-6, 0); c.bezierCurveTo(-18, -12, -14, -24, -6, -26); c.lineTo(-8, -31); c.lineTo(8, -31); c.lineTo(6, -26); c.bezierCurveTo(14, -24, 18, -12, 6, 0); c.closePath(); c.fill();
    if (!hot) {
      c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.moveTo(1, 0); c.bezierCurveTo(10, -12, 7, -24, 2, -26); c.lineTo(6, -26); c.bezierCurveTo(14, -24, 18, -12, 6, 0); c.fill();
      c.strokeStyle = 'rgba(255,225,180,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-12, -17); c.lineTo(-7, -13); c.lineTo(-2, -17); c.lineTo(3, -13); c.lineTo(8, -17); c.lineTo(12, -14); c.stroke();
      c.fillStyle = '#2a1a1c'; c.fillRect(-7, -31, 14, 2.5);
    }
    c.restore();
  }
  /* ---------- foes (shapes from Candle Crypt, seen from the side) ---------- */
  const FOES = {
    bat(c, e, t) {
      const f = e.st === 'wind' ? 0.15 : Math.abs(Math.sin(t * 13));
      for (const s of [-1, 1]) {
        ell(c, s * 10, -3, 11, 4 + 6 * f, '#8f8168', s * (e.st === 'wind' ? 1.1 : 0.5)); ell(c, s * 9, 5, 7, 3 + 3 * f, '#bfae8a', -s * 0.4); circ(c, s * 11, -3, 2.2 * (0.5 + f * 0.5), '#5a4e3e');
      }
      ell(c, 0, 1, 4, 10, '#6e5f48'); c.strokeStyle = '#6e5f48'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-1, -8); c.quadraticCurveTo(-5, -16, -9, -16); c.moveTo(1, -8); c.quadraticCurveTo(5, -16, 9, -16); c.stroke();
    },
    skull(c, e, t) {
      const glow = e.st === 'wind', b = (glow ? 1.1 : 1) + 0.05 * Math.sin(t * 4), d = e.face * 2.5;
      for (const [x, y, r] of [[-9, -4, 9], [8, -7, 10], [0, 4, 12], [-10, 8, 9], [10, 8, 9]]) circ(c, x * b, y * b, r * b, '#5e5666'); circ(c, -3, -8, 7, '#7a7282');
      circ(c, d - 5, -3, 3, '#120a16'); circ(c, d + 5, -3, 3, '#120a16'); circ(c, d, 6, glow ? 5 : 3.2, glow ? '#c47dff' : '#1b1020');
      if (glow) circ(c, d, 6, 10, 'rgba(196,125,255,.4)');
    },
    spider(c, e, t) {
      c.strokeStyle = '#3a3038'; c.lineWidth = 2.4;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const k = Math.sin(t * 9 + i) * 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 13, -10 + i * 5 + k); c.lineTo(s * 17, i * 7 + k); c.stroke(); }
      c.fillStyle = '#2c232a'; c.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = (i % 2 ? 9 : 12.5) + Math.sin(t * 9 + i) * 0.8; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.fill();
      for (const s of [-1, 1]) { circ(c, s * 4, 2, 3.2, '#fff'); circ(c, s * 4 + e.face * 0.8, 2.8, 1.6, '#ff4d6d'); }
    },
    egg(c, e, t) {                                 // something moves inside
      const u = e.st === 'wind' ? Math.min(1, e.t / 1.1) : 0; c.translate(0, 15); c.rotate(Math.sin(t * (u ? 46 : 1.6)) * (u ? 0.05 + u * 0.12 : 0.02)); c.translate(0, -15);
      ell(c, 0, 13, 17, 4, '#a89cb4'); ell(c, 0, 0, 13 + u, 16, '#c4b8cc'); ell(c, -3, -4, 8.5, 10.5, '#e6deec'); const p = 0.5 + 0.5 * Math.sin(t * (u ? 18 : 3)); ell(c, 2, 4, 6 + p * u, 7 + p, `rgba(120,40,70,${0.28 + 0.3 * u})`);
      c.strokeStyle = 'rgba(120,104,132,.75)'; c.lineWidth = 1.1; for (const [y, w] of [[-8, 10], [0, 13], [8, 11]]) { c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y + 5, w, y - 2); c.stroke(); }
      if (u > 0.35) { c.strokeStyle = '#3a2030'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-5, -13); c.lineTo(0, -7); c.lineTo(-3, -2); if (u > 0.7) c.lineTo(4, 4); c.stroke(); }
    },
    mite(c, e, t) {
      const run = e.st === 'idle' ? 22 : e.st === 'wind' ? 50 : 4, low = e.st === 'wind' ? 2 : 0;
      c.strokeStyle = '#1e1622'; c.lineWidth = 1.8; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const k = Math.sin(t * run + i * 2 + s) * 1.8; c.beginPath(); c.moveTo(0, low); c.lineTo(s * 8, -5 + i * 2 + low); c.lineTo(s * (11 + i), 8.5 - Math.max(0, k)); c.stroke(); }
      circ(c, 0, low, 7.6, '#3a2c40'); circ(c, -2, low - 2.4, 3, '#4e3c56'); for (const s of [-1, 1]) circ(c, s * 3 + e.face * 0.7, low, 1.7, '#ff4d6d');
    },
    charger(c, e, t) {
      c.scale(e.face, 1); const run = e.st === 'charge' ? 30 : e.st === 'idle' ? 9 : e.st === 'wind' ? 22 : 0;
      if (e.st === 'wind') c.translate(-4 + Math.sin(t * 60) * 1.2, 0); if (e.st === 'rest') c.rotate(0.06);
      c.strokeStyle = '#1e1410'; c.lineWidth = 3; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 8, 5); c.lineTo(i * 8 + Math.sin(t * run + i * 2) * 5, 14); c.stroke(); }
      c.fillStyle = e.st === 'charge' ? '#5c4636' : '#4a3a2e'; c.beginPath(); c.moveTo(-18, 8); c.quadraticCurveTo(-18, -14, 1, -14); c.quadraticCurveTo(15, -13, 15, 8); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,230,190,.16)'; c.beginPath(); c.ellipse(-5, -7, 9, 3.5, -0.35, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-1, -14); c.lineTo(-3, 8); c.stroke();
      ell(c, 14, 1, 7, 8, '#2a201a'); c.fillStyle = '#c9a046'; c.beginPath(); c.moveTo(17, -5); c.lineTo(31, -8); c.lineTo(31, 5); c.lineTo(17, 5); c.fill(); c.fillStyle = '#8a6a26'; c.fillRect(29, -9, 3, 15);
      if (e.st === 'rest') for (let i = 0; i < 3; i++) circ(c, 12 + Math.cos(t * 5 + i * 2.1) * 12, -17 + Math.sin(t * 5 + i * 2.1) * 4, 1.8, '#ffe38a');
    },
    shade(c, e, t) {                               // solid and violet in the light, almost nothing in the dark
      const yy = Math.sin(t * 3) * 3, lit = e.lit; c.scale(1.52, 1.52); c.rotate(tiltOf(e));
      const cloak = (z, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, yy - 18 * z); c.quadraticCurveTo(16 * z, yy - 14 * z, 14 * z, yy + 2); for (let i = 0; i < 5; i++) { const x = 14 * z - (i + 1) * 5.6 * z; c.quadraticCurveTo(x + 2.8 + Math.sin(t * 6 + i) * 2, yy + (i % 2 ? 18 : 11) * z, x, yy + 12 * z); } c.quadraticCurveTo(-16 * z, yy - 14 * z, 0, yy - 18 * z); c.closePath(); c.fill(); };
      if (lit) cloak(1.12, 'rgba(150,125,215,.28)'); cloak(1, lit ? '#4a3a68' : '#140e1e');
      ell(c, 0, yy - 6, 9, 8, lit ? '#6b5a90' : '#221a30'); ell(c, 0, yy - 5, 6.5, 6, '#07030c'); for (const s of [-1, 1]) circ(c, s * 2.8 + e.face, yy - 6, 1.7, '#e8ddff');
    },
    snuffer(c, e, t) {                             // the cap before it like a shield; raised to strike; stuck in the floor afterwards
      const f = e.face, st = e.st, up = st === 'wind' ? lim((e.t - 0.3) / 0.3, 0, 1) : st === 'leap' ? 1 : 0, bob = Math.sin(t * (e.go ? 13 : 4)) * (st === 'stuck' ? 0.3 : 1.2), low = st === 'wind' ? up * 2.5 : st === 'stuck' ? 2.5 + Math.sin(t * 24) * 0.5 : 0;
      c.scale(1.35 * f, 1.35); c.translate(0, 0.4 + (st === 'leap' ? 0 : bob * 0.6));
      const cap = () => {
        const a = st === 'stuck' ? 1.57 : up * -1.45, x = st === 'stuck' ? 14 : mixv(19, 5, up), y = st === 'stuck' ? 3 : mixv(-1, -25, up); c.strokeStyle = '#6b4423'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(5, 5); c.lineTo(x, y); c.stroke();
        c.save(); c.translate(x, y); c.rotate(st === 'leap' ? 1.57 : a); c.fillStyle = e.hot > 0 ? '#e6c878' : '#c9a046'; c.beginPath(); c.moveTo(-3, -2); c.lineTo(-3, 3); c.lineTo(11, 13); c.lineTo(11, -13); c.closePath(); c.fill(); c.fillStyle = '#8a6a26'; c.fillRect(10, -14, 3, 28); c.fillStyle = 'rgba(255,240,190,.5)'; c.fillRect(2, -5, 6, 2); c.restore();
      };
      if (up) cap();
      c.save(); c.scale(1 + low * 0.03, 1 - low * 0.03); c.fillStyle = '#4d4350'; c.beginPath(); c.moveTo(-12, 13); c.quadraticCurveTo(-13, -7, 0, -17); c.quadraticCurveTo(13, -7, 12, 13); c.closePath(); c.fill();
      c.fillStyle = '#6d5f6b'; c.beginPath(); c.moveTo(-7, -3); c.quadraticCurveTo(0, -15, 7, -3); c.closePath(); c.fill(); ell(c, 1.5, -5, 5.5, 4.5, '#0a060c'); circ(c, -0.7, -5, 1.4, '#ffd34a'); circ(c, 3.7, -5, 1.4, '#ffd34a'); c.restore();
      if (!up) cap(); if (st === 'stuck') for (let i = 0; i < 3; i++) circ(c, Math.cos(t * 5 + i * 2.1) * 9, -21 + Math.sin(t * 5 + i * 2.1) * 3, 1.4, '#ffe38a');
    },
    blob(c, e, t) {                                // the Wax Blob of Candle Crypt: flat before it hops, tall in the air. The halves have no wick
      const r = e.r, w = e.st === 'wind' ? Math.min(1, e.t / 0.3) : 0, sq = e.st === 'hop' || e.st === 'born' ? -0.16 : 0.07 * Math.sin(t * 6) + 0.05 + w * (0.24 + 0.03 * Math.sin(t * 44)), rx = r * (1 + sq), ry = r * (1 - sq); c.translate(0, r - ry);
      ell(c, 0, 2, rx, ry - 2, '#7a5a1e'); ell(c, 0, 0, rx * 0.92, ry * 0.87, '#b08a34'); for (const [a, b, k] of [[-0.4, 0.1, 0.18], [0.35, -0.2, 0.14], [0.1, 0.45, 0.12]]) ell(c, a * rx, b * ry, rx * k, ry * k * 0.8, 'rgba(60,40,10,.35)');
      for (const d of [-0.55, 0.1, 0.6]) { const h = Math.min(r * (0.3 + 0.2 * Math.abs(Math.sin(t * 2 + d * 5))), ry * 0.5); c.fillStyle = '#6a4c18'; rr(c, d * rx - 2.5, ry * 0.45, 5, h + 1, 2.4); c.fill(); c.fillStyle = '#a07c2c'; rr(c, d * rx - 2, ry * 0.35, 4, h, 2); c.fill(); }
      ell(c, -r / 3, -ry * 0.42, r / 4, r / 6, 'rgba(255,240,190,.3)', -0.5); if (!e.small) { c.strokeStyle = '#2a1a12'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -ry + 2); c.lineTo(2, -ry - 5); c.stroke(); }
      const ew = r / 3.2, eh = r / 6; for (const s of [-1, 1]) { const x = s * r * 0.32 + e.face * r * 0.14; c.fillStyle = '#2a1406'; c.beginPath(); c.moveTo(x - ew * 0.6, -eh * 1.6 * (s > 0 ? 0.4 : 1)); c.lineTo(x + ew * 0.6, -eh * 1.6 * (s > 0 ? 1 : 0.4)); c.lineTo(x + ew * 0.5, eh); c.lineTo(x - ew * 0.5, eh); c.closePath(); c.fill(); circ(c, x, eh * 0.1, Math.max(1.3, r / 10), '#ff3b3b'); }
    },
    gloom(c, e, t) {                               // a knot of dark, and two white eyes
      c.scale(1.25, 1.25); for (let i = 0; i < 6; i++) { const a = t * 1.5 + i * 1.05; circ(c, Math.cos(a) * 7, Math.sin(a) * 5, 12.2, 'rgba(92,70,122,.34)'); } for (let i = 0; i < 6; i++) { const a = t * 1.5 + i * 1.05; circ(c, Math.cos(a) * 7, Math.sin(a) * 5, 10.6, 'rgba(8,4,14,.85)'); }
      circ(c, 0, 0, 13, '#07030c'); for (const s of [-1, 1]) circ(c, s * 4.5 + e.face, -2, 2.6, '#fff');
    }
  };
  const mixv = (a, b, k) => a + (b - a) * k, tiltOf = e => e.st === 'dash' ? e.dir * 0.32 : e.st === 'wind' ? -e.dir * 0.2 : 0;     // how far a Shade leans
  const EYES = { bat: [[-2.4, -6], [2.4, -6]], skull: [[-5, -3], [5, -3]], spider: [[-4, 2], [4, 2]], egg: [], mite: [[-3, 0], [3, 0]], charger: [[14, -2]],
    shade: (e, t) => { const y = Math.sin(t * 3) * 3 - 6, a = tiltOf(e), C = Math.cos(a) * 1.52, S = Math.sin(a) * 1.52; return [-1, 1].map(s => { const x = s * 2.8 + e.face; return [x * C - y * S, x * S + y * C]; }); }, snuffer: e => [[-1 * e.face, -6.4], [5 * e.face, -6.4]],
    blob: e => [-1, 1].map(s => [s * e.r * 0.32 + e.face * e.r * 0.14, 1.5]), gloom: e => [-1, 1].map(s => [(s * 4.5 + e.face) * 1.25, -2.5]) };
  const FOOT = { bat: 0, skull: 17, spider: 0, charger: 14, shade: 0, snuffer: 17, blob: 17, gloom: 0, egg: 15, mite: 9 };   // from the centre to the floor: larger, but the feet stay down
  const footOf = e => e.small ? e.r : FOOT[e.k];
  function body(c, e, x, y, t) { c.save(); c.translate(x, y - footOf(e) * (BIG - 1)); c.scale(BIG, BIG); FOES[e.k](c, e, t); if (e.hot > 0) circ(c, 0, 0, e.r + 2, 'rgba(255,245,220,.6)'); c.restore(); }
  function foe(c, e, x, y, t) {
    if (e.k === 'spider') { c.strokeStyle = 'rgba(220,210,230,.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(e.hx, e.hy - 200 * (e.open ? 1 : 0) - 8); c.lineTo(x + (e.st === 'wind' ? Math.sin(t * 60) * 2.5 : 0), y); c.stroke(); }
    body(c, e, x, y, t);
  }
  /* above the darkness: a hint of its shape, and its eyes */
  function foeDark(c, e, x, y, t) {
    c.save(); c.globalAlpha = e.k === 'gloom' ? 0.6 : e.k === 'egg' ? 0.32 : e.k === 'shade' && !e.lit ? 0.5 : 0.14; body(c, e, x, y, t); c.restore();
    const F = e.k === 'charger' ? e.face : 1, own = EYES[e.k], col = e.k === 'shade' ? '#e8ddff' : e.k === 'snuffer' ? '#ffd34a' : e.k === 'gloom' ? '#ffffff' : '#ff4d6d', r = e.k === 'shade' ? (e.st === 'wind' ? 3.6 : 2.9) : e.k === 'gloom' ? 3.2 : 2.1;
    for (const [a, b] of typeof own === 'function' ? own(e, t) : own) circ(c, x + (a * F + (e.k === 'skull' ? e.face * 2.5 : 0)) * BIG, y + b * BIG - footOf(e) * (BIG - 1), r, col);
  }
  function foeSigns(c, e, x, y, t) {               // a clear mark before it strikes
    if (e.k === 'snuffer' && (e.st === 'wind' || e.st === 'leap')) floorMark(c, e.tx, e.floor, 30, e.st === 'leap' || e.t > 0.5, t);     // where the cap will come down
    if (e.st !== 'wind') return; const k = 1 + 0.15 * Math.sin(t * 30); c.save(); c.translate(x, y - e.r - (e.k === 'snuffer' ? 52 : 26)); c.scale(k, k);
    for (const [g, f] of [[2, '#2a0a10'], [0, '#ff6a4a']]) { c.fillStyle = f; rr(c, -2.5 - g, -10 - g, 5 + 2 * g, 12 + 2 * g, 2); c.fill(); rr(c, -2.5 - g, 5 - g, 5 + 2 * g, 5 + 2 * g, 2); c.fill(); } c.restore();
  }

  /* ---------- The Warden: Candle Crypt's stone guardian, grown to fill the hall ---------- */
  const lump = (c, x, y, w, h, r, f, top) => { c.fillStyle = f; rr(c, x, y, w, h, r); c.fill(); c.fillStyle = top; rr(c, x + w * 0.09, y + h * 0.06, w * 0.82, Math.min(26, h * 0.2), 9); c.fill(); };
  const cracks = (c, list, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; for (const p of list) { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); } };
  const CRACKS = [[[-74, -190], [-58, -160], [-70, -132], [-52, -104]], [[62, -120], [78, -92], [66, -66]], [[30, -222], [44, -196], [36, -178]], [[-34, -62], [-14, -48], [-20, -34]]];
  function warden(c, w, fx, fy, now) {
    const x = w.x + (w.st === 'die' || (w.st === 'wake' && w.t < 1.4) ? Math.sin(now * 70) * 3 : 0), y = w.y, asleep = w.st === 'sleep', mad = w.phase === 2, up = w.lift * 12, br = asleep ? 0 : Math.sin(w.clock * 2) * 2;
    c.save(); c.translate(x, y);
    lump(c, -84, -62, 62, 62, 12, '#4f4856', '#625a6a'); lump(c, 18, -62, 66, 62, 12, '#4a4351', '#5c5464');
    c.translate(0, -up + br);
    // far arm
    lump(c, 78, -196 - up * 5, 42, 116, 18, '#4f4856', '#625a6a');
    lump(c, -104, -246, 208, 200, 42, w.hot > 0 ? '#9a8a94' : mad ? '#7a5c64' : '#6e6676', mad ? '#94727a' : '#8a8290');
    lump(c, -116, -232, 66, 58, 24, '#625a6a', '#857c8c'); lump(c, 60, -232, 62, 58, 24, '#5b5362', '#786f80');
    // brow, eyes, jaw
    c.fillStyle = '#1a1220'; rr(c, -66, -212, 108, 34, 12); c.fill(); c.fillStyle = mad ? '#8a6a72' : '#7d7486'; rr(c, -74, -222, 124, 16, 8); c.fill();
    c.fillStyle = '#2b2230'; for (let i = 0; i < 6; i++) c.fillRect(-52 + i * 15, -172, 8, 13);
    // the burning heart behind an arch of stone
    const p = 0.5 + 0.5 * Math.sin(now * (mad ? 9 : 5)), g = c.createRadialGradient(-14, -122, 3, -14, -122, 40);
    circ(c, -14, -122, 40, '#2a1a22'); g.addColorStop(0, asleep ? '#6a3a2a' : '#fff2c0'); g.addColorStop(0.35, asleep ? '#4a261e' : mad ? '#ff6a3a' : '#ffb12e'); g.addColorStop(1, 'rgba(120,30,20,.15)'); circ(c, -14, -122, 31 + (asleep ? 0 : p * 3), g);
    if (w.st === 'heat' && w.t < 1) { const k = w.t; circ(c, -14, -122, 40 + k * 26, `rgba(255,120,50,${0.18 + k * 0.25})`); circ(c, -14, -122, 30 + k * 16, '#ffb12e'); circ(c, -14, -122, 14 + k * 16, '#fff2c0'); }
    else if (w.lid > 0.02) { c.save(); c.beginPath(); c.arc(-14, -122, 37, 0, 7); c.clip(); const d = 38 * (1 - w.lid); c.fillStyle = mad ? '#6b4f58' : '#5b5362'; c.fillRect(-54, -162 - d, 80, 39); c.fillRect(-54, -121 + d, 80, 41); c.fillStyle = mad ? '#8a6a72' : '#7d7486'; c.fillRect(-54, -127 - d, 80, 4); c.fillRect(-54, -121 + d, 80, 4); c.restore(); }
    c.fillStyle = '#4f4856'; for (const i of [-15, 0, 15]) c.fillRect(-16 + i, -160, 4, 76);
    cracks(c, CRACKS, mad ? 4 : 2.5, 'rgba(0,0,0,.45)'); if (mad) cracks(c, CRACKS, 2, `rgba(255,${110 + p * 60 | 0},50,.9)`);
    c.restore();
    // near arm: shoulder, elbow, fist
    const sx = x - 88, sy = y - 196 - up, ex = (sx + fx) / 2 - 16, ey = (sy + fy) / 2 + 14;
    for (const [col, wd] of [['#3f3946', 40], ['#5b5362', 32]]) { c.strokeStyle = col; c.lineWidth = wd; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(fx, fy - 14); c.stroke(); }
    circ(c, ex, ey, 20, '#6e6676'); c.save(); c.translate(fx, fy); lump(c, -44, -40, 88, 76, 20, w.st === 'stuck' ? '#8a7278' : '#6e6676', '#938a9a');
    c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 3; for (const i of [-20, 2, 24]) { c.beginPath(); c.moveTo(i, 2); c.lineTo(i, 34); c.stroke(); }
    if (w.st === 'stuck') cracks(c, [[[-30, -22], [-12, -8], [-18, 10]], [[14, -26], [26, -6]]], 2.5, '#ffb12e'); c.restore();
  }
  /* above the dark: his eyes, the marks on the floor, waves, falling stones */
  function hotFloor(c, x0, x1, y, k, now) {
    c.save(); c.globalCompositeOperation = 'lighter'; const w = x1 - x0;
    const g = c.createLinearGradient(0, y - 190, 0, y); g.addColorStop(0, 'rgba(255,90,30,0)'); g.addColorStop(1, `rgba(255,110,40,${0.16 + 0.2 * k})`); c.fillStyle = g;
    for (let i = 0; i < 5; i++) {                  // waves of hot air
      const a = x0 + 10 + i * (w - 20) / 5, b = 17 + (i % 2) * 7, h = (110 + (i * 37 % 60)) * (0.45 + 0.55 * k), s = v => Math.sin(v * 0.045 - now * 7 + i * 1.7) * 7 * (v / h);
      c.beginPath(); c.moveTo(a, y); for (let v = 0; v <= h; v += 12) c.lineTo(a + s(v), y - v); for (let v = h; v >= 0; v -= 12) c.lineTo(a + b * (1 - 0.6 * v / h) + s(v), y - v); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    for (let x = x0; x < x1; x += 23) {            // slabs that glow brighter and brighter; the last one to the left is the limit
      const e = x < x0 + 20, f = 0.5 + 0.5 * Math.sin(now * 9 + x), t = Math.min(23, x1 - x) - 2; c.fillStyle = `rgba(255,${70 + k * 70 | 0},30,${0.45 + 0.45 * k})`; rr(c, x, y, t, 11, 3); c.fill(); c.fillStyle = `rgba(255,${170 + f * 60 | 0},${90 + f * 60 | 0},${0.5 + 0.5 * k})`; c.fillRect(x + 1, y, t - 2, e ? 5 : 3);
    }
    for (const [d, s] of [[0, 1], [9, 0.62]]) { const f = Math.sin(now * 21 + d) * 2; ell(c, x0 + 5 + d, y - 8 * s, 5 * s, (13 + f + 6 * k) * s, '#ff6a1a'); ell(c, x0 + 5 + d, y - 5 * s, 2.6 * s, (7 + f) * s, '#ffe38a'); }   // a small fire marks the edge
    for (let i = 0; i < 16; i++) { const u = (hash(i, 31) + now * (0.7 + hash(i, 32) * 0.7)) % 1; c.globalAlpha = (1 - u) * (0.35 + 0.65 * k); c.fillStyle = i % 3 ? '#ffb12e' : '#fff2c0'; const z = 2 + hash(i, 33) * 2; c.fillRect(x0 + hash(i, 34) * w + Math.sin(now * 5 + i) * 5, y - u * 170, z, z); }
    c.restore();
  }
  function wardenSigns(c, w, B, now, a) {
    const m = (p, q) => p + (q - p) * a;
    if (w.st !== 'sleep') { const col = w.phase === 2 ? '#ff4d6d' : '#ffcf5a', hot = w.st === 'slam' || w.st === 'quake' || w.st === 'stones' || w.st === 'heat', y = w.y - 195 - w.lift * 12; for (const d of [-36, 12]) glowDot(c, w.x + d, y, hot ? 8 : 6, col, hot ? 'rgba(255,120,80,.4)' : 'rgba(255,200,90,.2)'); }
    const mark = (x, r, k, strong) => {
      c.fillStyle = `rgba(255,80,50,${strong ? 0.55 : 0.2 + 0.12 * Math.sin(now * 18)})`; c.beginPath(); c.ellipse(x, w.y + 3, r, 8, 0, 0, 7); c.fill(); c.strokeStyle = `rgba(255,190,120,${strong ? 1 : 0.6})`; c.lineWidth = strong ? 3 : 1.8; c.beginPath(); c.ellipse(x, w.y + 3, r * k, 8 * k, 0, 0, 7); c.stroke();
      const t = w.y - 26 - (strong ? Math.abs(Math.sin(now * 16)) * 5 : 0); c.fillStyle = strong ? '#ff6a4a' : 'rgba(255,140,100,.7)'; c.beginPath(); c.moveTo(x, t + 12); c.lineTo(x - 9, t); c.lineTo(x + 9, t); c.fill();
    };
    // the heat: the floor glows as far as it will reach, the air above it trembles, sparks rise. Then the burst itself
    const x1 = w.x - B.half, R = B.heat.reach;
    if (w.st === 'heat' && w.t < B.heat.warn) hotFloor(c, x1 - R, x1 + 40, w.y, w.t / B.heat.warn, now);
    if (w.burst > 0) { const u = 1 - w.burst / 0.45; c.save(); c.beginPath(); c.rect(x1 - R - 60, w.y - 400, R + 460, 403); c.clip(); for (const [q, col] of [[1, '#ff6a2a'], [0.8, '#ffb12e'], [0.55, '#fff2c0']]) circ(c, w.x - 14, w.y - 110, (60 + u * (R + 75)) * q, col + Math.round(150 * (1 - u)).toString(16).padStart(2, '0')); c.restore(); }
    if (w.st === 'slam') mark(w.tx, B.fist + 6, 1, w.t > B[w.phase].slam - B.lock); if (w.st === 'fall') mark(w.tx, B.fist + 6, 1, true);
    if (w.st === 'quake') { const k = Math.min(1, w.t / B[w.phase].quake); c.fillStyle = `rgba(255,90,50,${0.18 + 0.2 * k})`; c.fillRect(x1 - (x1 - w.left) * k, w.y - 3, (x1 - w.left) * k, 7); }
    for (const s of w.stones) {
      if (s.t < B.stoneWarn + s.i * 0.07 || s.y < w.y) mark(s.x, 25, 1, s.t > B.stoneWarn - 0.3);
      if (s.t >= B.stoneWarn) { const y = m(s.py, s.y); c.save(); c.translate(s.x, y); c.rotate(s.t * 3 + s.i); c.fillStyle = '#2b2230'; rr(c, -23, -21, 46, 42, 12); c.fill(); lump(c, -20, -18, 40, 36, 10, '#7d7486', '#a59db0'); c.restore(); }
    }
    for (const v of w.waves) {
      const x = m(v.px, v.x), z = v.wait > 0 ? 0.3 : 1; c.save(); c.translate(x, w.y); c.scale(v.d * z, z); c.fillStyle = 'rgba(255,120,60,.35)'; c.beginPath(); c.ellipse(-4, 0, 34, 28, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#b8adc2'; c.beginPath(); c.moveTo(-34, 0); c.quadraticCurveTo(-6, -8, 4, -30); c.quadraticCurveTo(12, -16, 18, 0); c.fill(); c.fillStyle = '#ffb12e'; c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(4, -6, 6, -20); c.quadraticCurveTo(11, -10, 13, 0); c.fill(); c.restore();
    }
  }
  function bars(c, x, y, k, H = 230) {             // the gate that drops behind you, and the bars of an ambush
    const h = H * k, top = y - H; c.fillStyle = '#2b2430'; c.fillRect(x, top - 6, 48, 8); for (let i = 0; i < 4; i++) { c.fillStyle = '#5a5062'; c.fillRect(x + 4 + i * 12, top, 5, h); c.beginPath(); c.moveTo(x + 2 + i * 12, top + h - 9); c.lineTo(x + 6.5 + i * 12, top + h); c.lineTo(x + 11 + i * 12, top + h - 9); c.fill(); }
    c.fillStyle = '#4a4150'; for (let yy = top + 15; yy < top - 6 + h; yy += 56) c.fillRect(x, yy, 48, 5);
  }
  // where a foe of an ambush is about to stand. u: 0..1
  function omen(c, e, u, now) {
    for (let i = 0; i < 5; i++) { const a = now * 1.6 + i * 1.26; circ(c, e.x + Math.cos(a) * 11 * u, e.y + Math.sin(a) * 8 * u, 5 + 7 * u, 'rgba(96,82,108,.5)'); }
    const r = 1.2 + 1.8 * u; circ(c, e.x - 5, e.y - 2, r, '#ff4d6d'); circ(c, e.x + 5, e.y - 2, r, '#ff4d6d');
    c.fillStyle = '#ff6a4a'; const y = e.y - 44 - Math.abs(Math.sin(now * 12)) * 4; rr(c, e.x - 2.5, y, 5, 13, 2); c.fill(); circ(c, e.x, y + 18, 3, '#ff6a4a');
  }
  /* ---------- The Great Snuffer: the hooded thief of Candle Crypt, three times as large. (x, y): his feet, (kx, ky): his cap ---------- */
  function cap(c, x, y, a, z, lit) {               // brass, mouth towards `a`
    c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z);
    if (lit) { const g = c.createRadialGradient(34, 0, 4, 34, 0, 80); g.addColorStop(0, 'rgba(255,190,80,.5)'); g.addColorStop(1, 'rgba(255,150,50,0)'); c.fillStyle = g; c.fillRect(-46, -80, 160, 160); }
    c.fillStyle = '#c9a046'; c.beginPath(); c.moveTo(-30, -5); c.quadraticCurveTo(4, -12, 32, -37); c.lineTo(32, 37); c.quadraticCurveTo(4, 12, -30, 5); c.closePath(); c.fill();
    c.fillStyle = '#8a6a26'; c.beginPath(); c.moveTo(-30, 0); c.lineTo(32, 10); c.lineTo(32, 37); c.quadraticCurveTo(4, 12, -30, 5); c.fill();
    c.fillStyle = '#e6c878'; c.beginPath(); c.moveTo(-20, -5); c.quadraticCurveTo(6, -12, 28, -31); c.lineTo(28, -24); c.quadraticCurveTo(6, -8, -20, -3); c.fill();
    ell(c, 32, 0, 9, 38, '#a37a34'); ell(c, 32, 0, 6.5, 33, lit ? '#ffcf5a' : '#1a1016'); if (lit) ell(c, 33, 0, 3.5, 20, '#fff2c0'); circ(c, -32, 0, 6, '#8a6a26'); c.restore();
  }
  function snufferBody(c, g, x, y, now) {
    const lit = g.glow > 0, fat = g.st === 'crouch' ? 0.8 : g.st === 'stuck' && g.t < 0.2 ? 0.84 : 1, up = g.st === 'air' || g.st === 'stuck' || g.st === 'wake' ? 34 : 0, run = g.st === 'steal' || g.st === 'dash', bob = Math.sin(g.clock * (run ? 22 : 4)) * (run ? 0.9 : 0.5);
    c.save(); c.translate(x + (g.st === 'die' || g.st === 'aim' ? Math.sin(now * 70) * 2.5 : 0), y - up); c.rotate(g.st === 'dash' ? g.face * 0.2 : g.st === 'aim' ? -g.face * 0.12 : g.st === 'dizzy' ? Math.sin(g.clock * 6) * 0.08 : 0); c.scale(3.3 / Math.sqrt(fat), 3.3 * fat); c.translate(0, -14.5 + bob);
    c.fillStyle = g.hot > 0 ? '#8a7a80' : lit ? '#4a3430' : '#2e2830'; c.beginPath(); c.moveTo(-13, 14); c.quadraticCurveTo(-14, -6, 0, -17); c.quadraticCurveTo(14, -6, 13, 14); for (let i = 0; i < 4; i++) c.quadraticCurveTo(10 - i * 6.5, 11 + (i % 2) * 2, 6.5 - i * 6.5, 14.5); c.closePath(); c.fill();
    if (lit) { const q = c.createRadialGradient(0, 4, 1, 0, 4, 13); q.addColorStop(0, 'rgba(255,190,80,.95)'); q.addColorStop(0.5, 'rgba(255,130,40,.55)'); q.addColorStop(1, 'rgba(255,110,30,0)'); c.fillStyle = q; c.beginPath(); c.arc(0, 4, 11.5 + Math.sin(now * 9) * 0.6, 0, 7); c.fill(); }   // the stolen light in his belly
    const f = g.face * 1.6; c.fillStyle = '#4a4048'; c.beginPath(); c.moveTo(-8 + f, -2); c.quadraticCurveTo(f, -16, 8 + f, -2); c.closePath(); c.fill(); ell(c, f, -4.5, 6, 4.6, '#0a060c');
    c.restore(); return { x, y: y - up - (18.5 - bob) * 3.3 * fat, f: g.face * 1.6 * 3.3 };
  }
  function lamp(c, x, y, lit, now) { c.save(); c.translate(x, y); c.scale(1.4, 1.4); torch(c, 0, 0, lit, now + x); c.restore(); }
  function snuffer(c, g, x, y, kx, ky, now) {
    for (const q of g.lamps) lamp(c, q.x, q.y, q.lit, now); if (g.st === 'sleep' || g.st === 'gone') return;
    const lit = g.glow > 0, big = g.st === 'air' || g.st === 'stuck' || g.st === 'wake', behind = big || g.st === 'crouch', K = () => {
      const a = g.cap.a, tx = kx - Math.cos(a) * 32, ty = ky - Math.sin(a) * 32; c.strokeStyle = '#6b4423'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - g.face * 4, y - (big ? 74 : 40)); c.lineTo(tx, ty); c.stroke(); cap(c, kx, ky, a, big ? 1.42 : 1.1, lit);
    };
    if (behind) K(); snufferBody(c, g, x, y, now); if (!behind) K();
  }
  /* above the dark: his shape, his eyes, where he will come down, the way he will run */
  function snufferSigns(c, g, B, x, y, now) {
    if (g.st === 'sleep' || g.st === 'gone') return; c.save(); c.globalAlpha = g.glow > 0 ? 0 : 0.16; const h = snufferBody(c, g, x, y, now); c.restore();
    const warn = g.st === 'crouch' || g.st === 'aim', C = B[g.phase]; for (const s of [-1, 1]) glowDot(c, h.x + h.f + s * 8, h.y, warn ? 5.5 : 4.4, g.phase === 2 ? '#ff8a3e' : '#ffd34a', warn ? 'rgba(255,110,60,.45)' : 'rgba(255,211,74,.22)');
    if (warn) { const z = 1.5 + 0.2 * Math.sin(now * 30); c.save(); c.translate(x, g.st === 'crouch' ? y - 190 : y - 142); c.scale(z, z); for (const [q, f] of [[2, '#2a0a10'], [0, '#ff6a4a']]) { c.fillStyle = f; rr(c, -2.5 - q, -10 - q, 5 + 2 * q, 12 + 2 * q, 2); c.fill(); rr(c, -2.5 - q, 5 - q, 5 + 2 * q, 5 + 2 * q, 2); c.fill(); } c.restore(); }
    if (g.st === 'crouch' || g.st === 'air') floorMark(c, g.tx, g.floor, B.reach, g.st === 'air' || g.t > C.leap - B.lock, now);
    if (g.st === 'aim' || g.st === 'dash') { const e = g.face > 0 ? g.hi + 44 : g.lo - 44, k = g.st === 'dash' ? 1 : Math.min(1, g.t / C.dash * 1.6), a = x + g.face * 30, b = a + (e - a) * k; c.fillStyle = `rgba(255,90,50,${0.3 + 0.3 * k})`; c.fillRect(Math.min(a, b), g.floor - 3, Math.abs(b - a), 8); c.fillStyle = `rgba(255,205,120,${0.5 + 0.4 * Math.sin(now * 22)})`; c.fillRect(Math.min(a, b), g.floor - 3, Math.abs(b - a), 2.5); }
    if (g.st === 'dizzy') for (let i = 0; i < 4; i++) circ(c, h.x + Math.cos(now * 5 + i * 1.57) * 34, h.y - 34 + Math.sin(now * 5 + i * 1.57) * 9, 3, '#ffe38a');
  }
  function floorMark(c, x, y, r, strong, now) {
    c.fillStyle = `rgba(255,80,50,${strong ? 0.55 : 0.2 + 0.12 * Math.sin(now * 18)})`; c.beginPath(); c.ellipse(x, y + 3, r, 9, 0, 0, 7); c.fill(); c.strokeStyle = `rgba(255,190,120,${strong ? 1 : 0.6})`; c.lineWidth = strong ? 3 : 1.8; c.stroke();
    const t = y - 28 - (strong ? Math.abs(Math.sin(now * 16)) * 5 : 0); c.fillStyle = strong ? '#ff6a4a' : 'rgba(255,140,100,.7)'; c.beginPath(); c.moveTo(x, t + 13); c.lineTo(x - 10, t); c.lineTo(x + 10, t); c.fill();
  }

  /* ---------- silk, its fire, and the one who spun it (js/silk.js) ---------- */
  function web(c, k, w, h, seed) {
    const line = (col, lw, f) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); f(); c.stroke(); };
    c.beginPath(); c.rect(0, 0, w, h); c.clip();
    if (k === 'strand') {
      c.fillStyle = '#a597b2'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 12) c.lineTo(x, h - 5 - hash(x, seed) * 6 * (x > 0 && x < w ? 1 : 0)); c.lineTo(w, h); c.fill();
      for (let i = 0; i < w / 13; i++) { const x = i * 13 + hash(i, seed, 1) * 8, l = 22 + hash(i, seed, 2) * 26; line(i % 3 ? 'rgba(232,224,240,.8)' : '#d4c8de', 1.6, () => { c.moveTo(x - l / 2, h); c.quadraticCurveTo(x, h - 9 - hash(i, seed, 3) * 13, x + l / 2, h); }); }
      return;
    }
    // threads from a few knots, held together by rings; a wall is thick with them
    const thick = k === 'web'; if (thick) { c.fillStyle = 'rgba(150,134,164,.5)'; c.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 1500; i++) ell(c, hash(i, seed, 4) * w, hash(i, seed, 5) * h, 16 + hash(i, seed, 6) * 18, 7, 'rgba(196,182,208,.3)', hash(i, seed, 7) * 3); }
    const n = Math.max(1, Math.round(w * h / 26000));
    for (let q = 0; q < n; q++) {
      const cx = w * (q + 0.3 + hash(q, seed, 8) * 0.4) / n, cy = h * (0.3 + hash(q, seed, 9) * 0.4), N = 13, R = Math.hypot(w, h), a = i => i / N * 6.283 + hash(i, seed + q, 10) * 0.25, step = thick ? 15 : 21;
      line(thick ? 'rgba(238,230,246,.8)' : 'rgba(232,224,242,.85)', thick ? 1.7 : 1.5, () => { for (let i = 0; i < N; i++) { c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a(i)) * R, cy + Math.sin(a(i)) * R); } });
      line(thick ? 'rgba(238,230,246,.6)' : 'rgba(232,224,242,.65)', 1.2, () => { for (let r = step; r < (n > 1 ? w / n * 0.75 : R * 0.8); r += step + hash(r, seed) * 5) for (let i = 0; i <= N; i++) { const x = cx + Math.cos(a(i % N)) * r, y = cy + Math.sin(a(i % N)) * r; if (i) { const m = (i - 0.5) / N * 6.283 + 0.1; c.quadraticCurveTo(cx + Math.cos(m) * r * 0.88, cy + Math.sin(m) * r * 0.88, x, y); } else c.moveTo(x, y); } });
    }
    if (thick) { c.fillStyle = 'rgba(238,230,246,.55)'; c.fillRect(0, 0, 3, h); c.fillRect(w - 3, 0, 3, h); }
    else { c.globalCompositeOperation = 'destination-out'; for (let x = 0; x < w; x += 44) { const u = (x + 22) / w * 2 - 1; ell(c, x + 22, h + 6, 24, 16 + hash(x, seed, 11) * 24 + u * u * 26, '#000'); } c.globalCompositeOperation = 'source-over'; }      // torn at the lower edge
  }
  // a row of burning cells is one fire: first everybody's glow, then the flames, then the bright tongues. list: [x, foot, strength 0..1, seed]
  function blaze(c, list, now) {
    for (let p = 0; p < 3; p++) for (const [x0, y0, k, i] of list) if (k > 0) {
      const s = Math.sin(now * 19 + i * 2.1), u = Math.sin(now * 13 + i * 3.7), h = 0.55 + hash(i, 60) * 0.95, x = x0 + (hash(i, 61) - 0.5) * 20, y = y0 - (hash(i, 62) - 0.2) * 9;
      if (!p) ell(c, x + s * 3, y - 20 * k * h, 36 * k, (36 * h + u * 5) * k, 'rgba(255,92,22,.28)', s * 0.1);
      else if (p === 1) { ell(c, x + s * 2, y - 19 * h * k, 14 * k, (25 * h + u * 4) * k, 'rgba(255,122,34,.92)', s * 0.14); ell(c, x - 15 + u * 2, y - 9 * k, 8 * k, (13 + s * 3) * k, 'rgba(255,122,34,.92)', u * 0.2); }
      else ell(c, x + u * 2 + 1, y - 12 * k * h, 6.5 * k, (14 * h + s * 3) * k, '#ffdc80', s * 0.12);
    }
  }
  // the Brood Mother of Candle Crypt, far behind the webs: only her shape. x, y: her middle, s: how large
  const SIX = [[-6, -16, 3], [6, -16, 3], [-11, -10, 2], [11, -10, 2], [-3, -8, 1.8], [3, -8, 1.8]];
  function brood(c, x, y, s, t) {
    const g = c.createRadialGradient(x, y, 20, x, y, 420); g.addColorStop(0, 'rgba(206,188,226,.5)'); g.addColorStop(1, 'rgba(206,188,226,0)'); c.fillStyle = g; c.fillRect(x - 420, y - 420, 840, 840);
    c.save(); c.translate(x, y + Math.sin(t * 7.5) * 5); c.scale(s, s); c.strokeStyle = '#140d18'; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round';
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const w = Math.sin(t * 7.5 + i * 1.7 + d); c.beginPath(); c.moveTo(d * 10, -4 + i * 6); c.lineTo(d * (34 + w * 3), -24 + i * 9 + w * 4); c.lineTo(d * (45 + i * 2) + w * 8, 34 - Math.max(0, w) * 7); c.stroke(); }
    ell(c, 0, 14, 26, 22, '#1b1320'); c.fillStyle = '#6e1a2a'; c.beginPath(); for (const [a, b] of [[-6, 6], [6, 6], [0, 14], [6, 22], [-6, 22], [0, 14]]) c.lineTo(a, b); c.closePath(); c.fill(); circ(c, 0, -12, 17, '#241a2a'); c.restore();
  }
  function broodEyes(c, x, y, s, k) { if (k > 0) for (const [a, b, r] of SIX) { ell(c, x + a * s, y + b * s, r * s * 1.7, r * s * 1.7 * k, 'rgba(255,60,90,.22)'); ell(c, x + a * s, y + b * s, r * s * 0.8, r * s * 0.8 * k, '#ff4d6d'); } }

  /* ---------- the floor that gives way, coffins in the way, the dark that hunts (js/moments.js) ---------- */
  function debris(c, k, s) {
    if (k === 'beam') { c.fillStyle = '#3b2519'; rr(c, -s / 2, -9, s, 18, 3); c.fill(); c.fillStyle = '#54361f'; c.fillRect(-s / 2 + 3, -9, s - 6, 5); return; }
    c.fillStyle = '#4b424d'; rr(c, -s, -s * 0.8, s * 2, s * 1.6, s * 0.35); c.fill(); c.fillStyle = '#756a78'; rr(c, -s * 0.8, -s * 0.8, s * 1.6, s * 0.55, s * 0.2); c.fill();
  }
  function crackedFloor(c, x0, x1, y, k) {         // from the middle outwards, wider and wider
    const mid = (x0 + x1) / 2, n = 15; c.lineCap = c.lineJoin = 'round';
    for (const [w, col] of [[5, 'rgba(6,2,8,.95)'], [1.6, 'rgba(255,170,120,.8)']]) { c.strokeStyle = col; c.lineWidth = w * (0.5 + k * 0.8);
      for (let i = 0; i < n; i++) { const x = x0 + 20 + i * (x1 - x0 - 40) / (n - 1), far = Math.abs(x - mid) / (x1 - x0) * 1.2, g = lim((k - far) * 2.2, 0, 1); if (!g) continue; c.beginPath(); c.moveTo(x, y + 1); for (let q = 1; q <= 5; q++) if (q / 5 <= g + 0.1) c.lineTo(x + (hash(i, q) - 0.5) * 46, y + q * 25); c.stroke(); c.beginPath(); c.moveTo(x - 24 * g, y + 8 + hash(i, 8) * 8); c.lineTo(x, y + 14); c.lineTo(x + 26 * g, y + 6 + hash(i, 9) * 14); c.stroke(); }
    }
  }
  function coffin(c, x, y, hot) {
    const p = (k, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x - 15 * k, y - 47 + 47 * k); c.lineTo(x - 23 * k, y - 47 - 22 * k); c.lineTo(x - 13 * k, y - 47 - 49 * k); c.lineTo(x + 13 * k, y - 47 - 49 * k); c.lineTo(x + 23 * k, y - 47 - 22 * k); c.lineTo(x + 15 * k, y - 47 + 47 * k); c.closePath(); c.fill(); };
    p(1, hot ? '#fff2d8' : '#6a452a'); p(0.8, hot ? '#fff2d8' : '#8a5a34'); c.fillStyle = '#c79a5a'; c.fillRect(x - 2.5, y - 82, 5, 42); c.fillRect(x - 9, y - 72, 18, 5);
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 12, y - 30); c.lineTo(x - 2, y - 22); c.lineTo(x + 5, y - 34); c.lineTo(x + 13, y - 26); c.stroke();
  }
  // a coffin on the water. (x, y): the middle of its lid, a: how it leans
  function raft(c, x, y, a, hot) {
    c.save(); c.translate(x, y); c.rotate(a); const p = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(([u, v], i) => c[i ? 'lineTo' : 'moveTo'](u, v)); c.closePath(); c.fill(); };
    p([[-70, 0], [64, 0], [74, 8], [66, 26], [-62, 26]], '#6a452a'); p([[-70, 0], [64, 0], [69, 4], [66, 8], [-68, 8]], hot ? '#a9713f' : '#8a5a34'); c.fillStyle = '#9a6a3a'; c.fillRect(-68, 0, 131, 2.5);
    c.fillStyle = '#c79a5a'; c.fillRect(6, 12, 34, 4); c.fillRect(27, 8.5, 4, 13); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-62, 19, 124, 2); for (const u of [-54, -20, 52]) circ(c, u, 4.5, 1.4, '#2a1a12'); c.restore();
  }
  let murk = null;                                 // the ragged edge of the dark, painted once; it repeats every 480 px
  function darkWall(c, x, cx, cy, H, k, now, stop) {
    if (!murk) { murk = document.createElement('canvas'); murk.width = 200; murk.height = 480; const m = murk.getContext('2d'); for (const [n, col, r, off] of [[26, 'rgba(58,34,72,.5)', 44, 74], [34, 'rgba(18,9,24,.85)', 42, 44], [34, '#050208', 46, 12]]) for (let i = 0; i < n; i++) { const y = i * 480 / n, q = r * (0.7 + hash(i, r) * 0.6), a = off + hash(i, off) * 46; for (const d of [-480, 0, 480]) circ(m, a, y + d, q, col); } }
    c.save(); c.beginPath(); c.rect(cx - 30, cy - 30, Math.min(stop, 1e6) - cx + 30, H + 60); c.clip(); c.globalAlpha = k;
    const e = x - 105; if (e > cx - 30) { c.fillStyle = '#050208'; c.fillRect(cx - 30, cy - 30, e - cx + 32, H + 60); }
    for (const [v, d] of [[46, 0], [-31, -26]]) { const o = ((now * v) % 480 + 480) % 480, w = Math.sin(now * 2.3 + d) * 7; for (let y = Math.floor((cy - o) / 480) * 480 + o; y < cy + H; y += 480) c.drawImage(murk, e + d + w, y); }
    for (let i = 0; i < 9; i++) {                  // eyes, large and small, always on him
      const y = cy + 40 + hash(i, 41) * (H - 90) + Math.sin(now * 1.7 + i) * 12, z = 1 + hash(i, 42) * 1.5, q = x - 26 - hash(i, 43) * 230 + Math.sin(now * 2.1 + i * 2) * 9, b = (now + i * 1.3) % 3.1 < 0.14 ? 0.15 : 1;
      for (const s of [-1, 1]) { ell(c, q + s * 6 * z, y, 4.6 * z, 4.2 * z * b, 'rgba(255,60,90,.28)'); ell(c, q + s * 6 * z, y, 2.6 * z, 2.5 * z * b, i % 3 ? '#ff4d6d' : '#ffd34a'); }
    }
    c.restore();
  }
  function hush(c, x0, x1, y, H) {                 // a veil over the backdrop
    const g = c.createLinearGradient(x0 - 90, 0, x1 + 90, 0), k = 90 / (x1 - x0 + 180), d = `rgba(${pal.dark},`; g.addColorStop(0, d + '0)'); g.addColorStop(k, d + '.66)'); g.addColorStop(1 - k, d + '.66)'); g.addColorStop(1, d + '0)'); c.fillStyle = g; c.fillRect(x0 - 90, y, x1 - x0 + 180, H);
  }
  function bossBar(c, w, max, VW, H, name, turn = 0.5) {
    const n = Math.min(420, VW - 200), x = (VW - n) / 2, y = H - 24; c.fillStyle = 'rgba(0,0,0,.6)'; rr(c, x - 5, y - 5, n + 10, 20, 7); c.fill(); c.fillStyle = '#33242f'; rr(c, x, y, n, 10, 4); c.fill();
    if (w.hp > 0) { c.fillStyle = w.phase === 2 ? '#ff5a3a' : '#ffb12e'; rr(c, x, y, Math.max(9, n * w.hp / max), 10, 4); c.fill(); } c.fillStyle = '#efe3d0'; c.fillRect(x + n * turn - 1, y - 2, 2, 14);
    c.textAlign = 'center'; c.font = '700 18px "Alegreya SC",Georgia,serif'; c.fillStyle = 'rgba(0,0,0,.8)'; c.fillText(name, VW / 2 + 1.5, y - 9.5); c.fillStyle = '#efe3d0'; c.fillText(name, VW / 2, y - 11);
  }

  /* ---------- things of light ---------- */
  function torch(c, x, y, lit, now) {
    c.fillStyle = '#3a3036'; c.fillRect(x - 13, y - 5, 26, 5); c.fillRect(x - 8, y - 9, 16, 5);
    c.fillStyle = '#6b4423'; c.fillRect(x - 4, y - 56, 8, 48); c.fillStyle = '#8a5a30'; c.fillRect(x - 4, y - 56, 3, 48);
    c.fillStyle = '#3a3036'; rr(c, x - 10, y - 64, 20, 11, 3); c.fill();
    if (!lit) { circ(c, x, y - 64, 3, `rgba(255,120,40,${0.45 + 0.3 * Math.sin(now * 3 + x)})`); return; }
    const f = Math.sin(now * 20 + x) * 2; ell(c, x, y - 76, 10, 17 + f, '#ff6a1a'); ell(c, x, y - 73, 6.5, 11 + f * 0.6, '#ffb12e'); ell(c, x, y - 70, 3.2, 6.5, '#ffe38a');
  }
  function miniCandle(c, x, y, now, wave) {
    c.fillStyle = '#e6d5b2'; ell(c, x - 4, y - 1.5, 3.4, 2, '#cdb78f'); ell(c, x + 4, y - 1.5, 3.4, 2, '#e6d5b2');
    c.fillStyle = '#f3e6cc'; rr(c, x - 7, y - 17, 14, 15, 4); c.fill(); circ(c, x - 2.6, y - 10, 1.6, '#2a1520'); circ(c, x + 3, y - 10, 1.6, '#2a1520');
    if (wave) circ(c, x + 10, y - 16 + Math.sin(now * 18) * 3, 2.6, '#e6d5b2');
    flame(c, x, y - 23, wave ? 0.75 : 0.45, now + x, 0);
  }
  function cage(c, x, y, now, hot) {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - 17, y - 42, 34, 42); miniCandle(c, x, y - 5, now, false);
    c.fillStyle = hot ? '#fff2d8' : '#6a6070'; c.fillRect(x - 20, y - 5, 40, 5); c.fillRect(x - 20, y - 46, 40, 5); for (let i = -2; i <= 2; i++) c.fillRect(x + i * 9 - 1.2, y - 44, 2.4, 42);
    c.strokeStyle = hot ? '#fff2d8' : '#6a6070'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y - 50, 5, 0, 7); c.stroke();
  }
  /* an iron ring with five candles; (x, y): the middle of the ring, top: where its chain begins (null: it is falling) */
  function chandelier(c, x, y, top, now) {
    const w = top === null ? 0 : Math.sin(now * 1.3 + x) * 0.035; c.save();
    if (top !== null) { c.translate(x, top); c.rotate(w); c.translate(-x, -top); c.strokeStyle = '#6a6070'; c.lineWidth = 2.6; c.setLineDash([7, 4]); c.beginPath(); c.moveTo(x, top); c.lineTo(x, y - 34); c.stroke(); c.setLineDash([]); }
    c.strokeStyle = '#5c5262'; c.lineWidth = 2.5; for (const d of [-36, 36]) { c.beginPath(); c.moveTo(x, y - 34); c.lineTo(x + d, y); c.stroke(); } circ(c, x, y - 34, 4, '#8a8090');
    for (let i = -2; i <= 2; i++) { c.fillStyle = '#f3e6cc'; rr(c, x + i * 19 - 4, y - 14, 8, 14, 2); c.fill(); flame(c, x + i * 19, y - 18, 0.42, now + i + x, 0); }
    c.fillStyle = '#4b424d'; rr(c, x - 46, y - 2, 92, 8, 4); c.fill(); c.fillStyle = '#756a78'; rr(c, x - 44, y - 2, 88, 3, 1.5); c.fill(); c.fillStyle = '#4b424d'; c.beginPath(); c.moveTo(x - 7, y + 6); c.lineTo(x + 7, y + 6); c.lineTo(x, y + 15); c.fill(); c.restore();
  }
  function wreck(c, x, y, now) {                   // what is left of it burns for a while
    c.fillStyle = '#4b424d'; rr(c, x - 42, y - 8, 84, 8, 4); c.fill(); c.fillStyle = '#756a78'; rr(c, x - 40, y - 8, 80, 3, 1.5); c.fill(); for (const [d, s] of [[-28, 0.5], [-6, 0.8], [19, 0.6]]) flame(c, x + d, y - 13, s, now + d, 0);
  }
  function flareStick(c, x, y, a, s = 1) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = '#b0302a'; rr(c, -3.5, -8, 7, 16, 2); c.fill(); c.fillStyle = '#e8d6c0'; c.fillRect(-3.5, 3, 7, 3); circ(c, 0, -10, 4, 'rgba(255,90,40,.85)'); circ(c, 0, -10, 2, '#fff2a8'); c.restore();
  }
  const RELIC = { triple: { n: 'Triple Spark', c: '#ff9b3e' }, pierce: { n: 'Piercing Flame', c: '#ff5ad1' }, bounce: { n: 'Crystal Prism', c: '#7fe0f0' }, blaze: { n: 'Ember Breath', c: '#ff5a1a' }, flares: { n: '+5 flares', c: '#ff7a5a' }, wax: { n: '+2 wax', c: '#fff2d8' } };
  function pickup(c, k, x, y, now, s = 1) {
    const col = RELIC[k].c, g = c.createRadialGradient(x, y, 2, x, y, 30 * s); g.addColorStop(0, col + '88'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(x - 30 * s, y - 30 * s, 60 * s, 60 * s);
    if (k === 'flares') { flareStick(c, x - 4 * s, y, -0.35, s); flareStick(c, x + 5 * s, y, 0.35, s); }
    else if (k === 'wax') { c.fillStyle = '#f3e6cc'; c.beginPath(); c.moveTo(x, y - 12 * s); c.quadraticCurveTo(x + 9 * s, y, x + 8 * s, y + 4 * s); c.arc(x, y + 4 * s, 8 * s, 0, Math.PI); c.quadraticCurveTo(x - 9 * s, y, x, y - 12 * s); c.fill(); ell(c, x - 3 * s, y + 2 * s, 2 * s, 4 * s, 'rgba(255,255,255,.7)', 0.3); }
    else {
      c.fillStyle = col; c.beginPath(); c.moveTo(x, y - 14 * s); c.lineTo(x + 10 * s, y); c.lineTo(x, y + 14 * s); c.lineTo(x - 10 * s, y); c.fill();
      c.strokeStyle = 'rgba(40,12,20,.85)'; c.lineWidth = 1.8 * s; c.beginPath();
      if (k === 'triple') for (const a of [-0.6, 0, 0.6]) { c.moveTo(x - 4 * s, y); c.lineTo(x - 4 * s + Math.cos(a) * 9 * s, y + Math.sin(a) * 9 * s); }
      else if (k === 'bounce') { c.moveTo(x - 6 * s, y - 3 * s); c.lineTo(x - 1 * s, y + 5 * s); c.lineTo(x + 6 * s, y - 4 * s); }
      else if (k === 'blaze') { c.moveTo(x, y - 8 * s); c.quadraticCurveTo(x + 7 * s, y + 1 * s, x, y + 6 * s); c.quadraticCurveTo(x - 7 * s, y + 1 * s, x, y - 8 * s); }
      else { c.moveTo(x - 6 * s, y); c.lineTo(x + 6 * s, y); c.lineTo(x + 2 * s, y - 4 * s); c.moveTo(x + 6 * s, y); c.lineTo(x + 2 * s, y + 4 * s); }
      c.stroke();
    }
  }
  /* a great mushroom that throws him up. (x, y): foot of the stem; b: how far the cap is pressed down (js/shrooms.js) */
  function shroom(c, x, y, b, now) {
    const d = b * 9, w = 1 + b * 0.1; c.fillStyle = '#c9b48c'; c.beginPath(); c.moveTo(x - 11, y); c.quadraticCurveTo(x - 5, y - 9, x - 8, y - 19 + d); c.lineTo(x + 8, y - 19 + d); c.quadraticCurveTo(x + 5, y - 9, x + 11, y); c.fill(); c.fillStyle = '#a08a62'; c.fillRect(x + 2, y - 17 + d, 4, 15 - d);
    c.save(); c.translate(x, y - 14 + d); c.scale(w, 1 - b * 0.24); ell(c, 0, 0, 40, 6, '#2c5a4c'); for (let i = -4; i <= 4; i++) { c.fillStyle = 'rgba(190,255,220,.3)'; c.fillRect(i * 8 - 0.8, -4, 1.6, 8); }
    c.fillStyle = '#4fa886'; c.beginPath(); c.moveTo(-46, 0); c.bezierCurveTo(-42, -23, 42, -23, 46, 0); c.quadraticCurveTo(0, -5, -46, 0); c.fill(); c.fillStyle = '#86dcb2'; c.beginPath(); c.moveTo(-40, -5); c.bezierCurveTo(-32, -21, 32, -21, 40, -5); c.quadraticCurveTo(0, -17, -40, -5); c.fill();
    for (const [a, h, r] of [[-25, -8.5, 3.6], [-7, -11.5, 4.6], [13, -10.5, 3.8], [29, -7, 3]]) ell(c, a, h, r, r * 0.55, '#e4ffee'); c.restore();
  }
  const DECOR = {
    grave(c, x, y) {
      c.fillStyle = `hsl(${pal.wall[0]},9%,25%)`; c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x + 6, y - 30); c.arc(x + 24, y - 30, 18, Math.PI, 0); c.lineTo(x + 42, y); c.fill();
      c.fillStyle = `hsl(${pal.wall[0]},9%,31%)`; c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x + 6, y - 30); c.arc(x + 24, y - 30, 18, Math.PI, Math.PI * 1.6); c.lineTo(x + 12, y - 28); c.lineTo(x + 12, y); c.fill();
      c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x + 22, y - 38, 4, 20); c.fillRect(x + 16, y - 33, 16, 4);
    },
    bones(c, x, y) {
      c.strokeStyle = '#9c8f84'; c.lineWidth = 3; c.lineCap = 'round';
      for (let i = 0; i < 5; i++) { const a = hash(x, i) * 1.2 - 0.6, bx = x + 4 + i * 8; c.beginPath(); c.moveTo(bx, y - 3); c.lineTo(bx + Math.cos(a) * 13, y - 4 - Math.abs(Math.sin(a)) * 8); c.stroke(); }
      circ(c, x + 24, y - 12, 8, '#b0a396'); c.fillStyle = '#b0a396'; c.fillRect(x + 19, y - 8, 10, 6);
      circ(c, x + 21, y - 12, 2.2, '#1c1218'); circ(c, x + 27, y - 12, 2.2, '#1c1218');
    },
    coffin(c, x, y) {
      c.save(); c.translate(x + 24, y); c.rotate(0.07);
      const p = (k, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(-11 * k, -2); c.lineTo(-20 * k, -60 - 6 * k); c.lineTo(-10 * k, -72 - 12 * k); c.lineTo(10 * k, -72 - 12 * k); c.lineTo(20 * k, -60 - 6 * k); c.lineTo(11 * k, -2); c.closePath(); c.fill(); };
      p(1, '#2c1a12'); p(0.8, '#4d301c'); c.fillStyle = '#7a5a34'; c.fillRect(-2, -66, 4, 34); c.fillRect(-8, -58, 16, 4); c.restore();
    },
    banner(c, x, row, n) {
      const h = n * T, y = row; c.fillStyle = '#3a3036'; c.fillRect(x - 4, y - 3, 56, 4);
      c.fillStyle = '#4a1826'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 48, y); c.lineTo(x + 48, y + h); c.lineTo(x + 24, y + h - 20); c.lineTo(x, y + h); c.fill();
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 12, y, 8, h - 12); c.fillRect(x + 34, y, 6, h - 10);
      c.strokeStyle = '#8a6a34'; c.lineWidth = 2; c.strokeRect(x + 4, y + 3, 40, h * 0.62);
      ell(c, x + 24, y + h * 0.32, 5, 11, '#a37a34'); ell(c, x + 24, y + h * 0.32 + 4, 2.4, 5, '#4a1826'); c.fillStyle = '#8f7a58'; c.fillRect(x + 19, y + h * 0.32 + 12, 10, 14);
    },
    chain(c, x, row, n) {
      c.strokeStyle = '#4a4048'; c.lineWidth = 2.5;
      for (let i = 0; i < n * 5; i++) { c.beginPath(); c.ellipse(x + 24, row + 5 + i * 9.6, i % 2 ? 1.2 : 3.6, 6, 0, 0, 7); c.stroke(); }
      c.beginPath(); c.arc(x + 24, row + n * T + 8, 7, -1, 2.6); c.stroke();
    },
    web(c, x, row, n) {
      c.strokeStyle = 'rgba(200,190,210,.2)'; c.lineWidth = 1; const R = n * T;
      for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; c.beginPath(); c.moveTo(x, row); c.lineTo(x + Math.cos(a) * R, row + Math.sin(a) * R); c.stroke(); }
      for (let k = 1; k <= 4; k++) { c.beginPath(); for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2, r = R * k / 4.6; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, row + Math.sin(a) * r); } c.stroke(); }
    },
    column(c, x, y, n) {
      const h = n * T; const g = c.createLinearGradient(x, 0, x + 48, 0);
      g.addColorStop(0, `hsl(${pal.wall[0]},10%,20%)`); g.addColorStop(0.3, `hsl(${pal.wall[0]},10%,29%)`); g.addColorStop(1, `hsl(${pal.wall[0]},12%,12%)`);
      c.fillStyle = g; c.fillRect(x + 7, y - h, 34, h); c.fillStyle = 'rgba(0,0,0,.22)'; for (const i of [14, 22, 30]) c.fillRect(x + i, y - h, 2.5, h);
      c.fillStyle = `hsl(${pal.wall[0]},10%,27%)`; rr(c, x, y - 14, 48, 14, 3); c.fill(); rr(c, x + 3, y - 22, 42, 9, 3); c.fill();
    }
  };

  /* ---------- the level, painted once, in pieces ---------- */
  /* living rock instead of masonry (pal.rough): lumps that go on from tile to tile, worn round where the stone ends */
  const dirt = (l, k = 0) => `hsl(${pal.rock[0] + k * 8 - 4},${pal.rock[1] + 4}%,${l}%)`;
  function rock(c, at, tx, ty, x, y, h) {
    const up = at(tx, ty - 1) !== 1 && ty > 0, dn = at(tx, ty + 1) !== 1 && ty < h - 1, lf = at(tx - 1, ty) !== 1, rt = at(tx + 1, ty) !== 1; let d = 4;      // how deep in the rock: tiles to the nearest air, on any side
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const n = Math.max(Math.abs(i), Math.abs(j)) - 1; if (n < d && n >= 0 && ty + j < h && at(tx + i, ty + j) !== 1) d = n; }
    const L0 = pal.rock[2] - 9 - d * 3.4; c.save(); c.beginPath(); c.rect(x, y, T, T); c.clip(); c.fillStyle = dirt(L0 - 3); c.fillRect(x, y, T, T);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = tx + i, b = ty + j, h = hash(a, b, 11), px = (a + 0.2 + hash(a, b, 12) * 0.6) * T, py = (b + 0.2 + hash(a, b, 13) * 0.6) * T, r = 17 + h * 15; ell(c, px, py + 3, r * 1.25, r * 0.8, dirt(L0 - 6, h), h - 0.5); ell(c, px, py, r * 1.2, r * 0.72, dirt(L0 + h * 4, h), h - 0.5); ell(c, px - r * 0.3, py - r * 0.3, r * 0.6, r * 0.2, dirt(L0 + 4 + h * 3, h), h - 0.5); }
    for (const [on, ex] of [[lf, x], [rt, x + T]]) if (on) { const s = ex === x ? 1 : -1; for (let i = 0; i < 3; i++) { const h = hash(tx, ty * 3 + i, 14); ell(c, ex + s, y + 8 + i * 16, 6 + h * 7, 11, dirt(pal.rock[2] + 1 + h * 6, h)); } }
    if (dn) for (let i = 0; i < 3; i++) { const h = hash(tx * 3 + i, ty, 15); ell(c, x + 8 + i * 16, y + T, 12, 6 + h * 7, dirt(pal.rock[2] - 3 + h * 5, h)); }
    if (up) { for (let i = 0; i < 3; i++) { const h = hash(tx * 3 + i, ty, 16); ell(c, x + 8 + i * 16, y + 5, 13, 9 + h * 6, dirt(pal.rock[2] - 1 + h * 5, h)); } c.fillStyle = dirt(pal.rock[2] + 13); c.fillRect(x, y, T, 3.5); c.fillStyle = dirt(pal.rock[2] + 6); for (let i = 0; i < 4; i++) c.fillRect(x + i * 12, y + 3, 11, 2 + hash(tx, i, 17) * 4); }
    c.restore();
    if (dn) for (let i = 0; i < 2; i++) { const h = hash(tx * 2 + i, ty, 18); if (h > 0.25) { const w = 6 + h * 7, a = x + 12 + i * 24, l = 10 + h * h * 40; c.fillStyle = dirt(pal.rock[2] - 7); c.beginPath(); c.moveTo(a - w, y + T - 3); c.lineTo(a + w, y + T - 3); c.lineTo(a + 1, y + T + l); c.fill(); c.fillStyle = dirt(pal.rock[2] + 3); c.beginPath(); c.moveTo(a - w, y + T - 3); c.lineTo(a - w * 0.2, y + T - 3); c.lineTo(a, y + T + l); c.fill(); } }
    if (pal.silk) { silken(c, tx, ty, x, y, up, dn); return; }
    if (up && hash(tx, ty, 19) < 0.3) { c.fillStyle = '#6f7a3c'; for (let i = 0; i < 5; i++) { const a = x + 6 + i * 8 + hash(tx, i, 20) * 5; c.beginPath(); c.moveTo(a - 2, y + 1); c.lineTo(a + 2, y + 1); c.lineTo(a + hash(tx, i, 21) * 6 - 3, y - 4 - hash(tx, i, 22) * 5); c.fill(); } }
  }
  function silken(c, tx, ty, x, y, up, dn) {       // old silk over the stone: a film on the floor, threads from the ceiling
    c.strokeStyle = 'rgba(206,194,220,.5)'; c.lineWidth = 1.3;
    if (up) { c.fillStyle = 'rgba(190,176,206,.3)'; c.fillRect(x, y, T, 4 + hash(tx, ty, 30) * 3); for (let i = 0; i < 2; i++) { const a = x + hash(tx, i, 31) * 40; c.beginPath(); c.moveTo(a, y + 2); c.quadraticCurveTo(a + 6, y + 9 + hash(tx, i, 32) * 10, a + 14, y + 3); c.stroke(); } }
    if (dn) for (let i = 0; i < 3; i++) { const h = hash(tx * 3 + i, ty, 33), a = x + i * 17 + h * 8; c.beginPath(); c.moveTo(a, y + T - 2); if (h < 0.55) c.lineTo(a, y + T + 10 + h * 60); else c.quadraticCurveTo(a + 14, y + T + 10 + h * 16, a + 28, y + T - 2); c.stroke(); }
  }
  function silkPlank(c, at, tx, ty, x, y) {        // a rope of silk, thick enough to stand on
    const lf = at(tx - 1, ty) !== 2, rt = at(tx + 1, ty) !== 2; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + 13, T, 4); c.fillStyle = '#8c7e9a'; rr(c, x - (lf ? 7 : 1), y, T + (lf ? 7 : 1) + (rt ? 7 : 1), 13, lf || rt ? 6 : 0.1); c.fill(); c.fillStyle = '#d8cde2'; c.fillRect(x - (lf ? 3 : 0), y, T + (lf ? 3 : 0) + (rt ? 3 : 0), 3.5);
    c.strokeStyle = '#6a5c78'; c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + i * 12, y + 12); c.lineTo(x + i * 12 + 9, y + 4); c.stroke(); }
    c.strokeStyle = 'rgba(206,194,220,.55)'; c.lineWidth = 1.2; for (let i = 0; i < 2; i++) { const a = x + 8 + hash(tx, i, 23) * 32; c.beginPath(); c.moveTo(a, y + 12); c.lineTo(a, y + 20 + hash(tx, i, 24) * 24); c.stroke(); }
  }
  function rootPlank(c, at, tx, ty, x, y) {        // a thick root, as good as a plank
    const lf = at(tx - 1, ty) !== 2, rt = at(tx + 1, ty) !== 2; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + 13, T, 4); c.fillStyle = '#5a3c22'; rr(c, x - (lf ? 7 : 1), y, T + (lf ? 7 : 1) + (rt ? 7 : 1), 14, lf || rt ? 6 : 0.1); c.fill(); c.fillStyle = '#8a6238'; c.fillRect(x - (lf ? 3 : 0), y, T + (lf ? 3 : 0) + (rt ? 3 : 0), 3.5);
    c.strokeStyle = '#3c2614'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y + 7); c.quadraticCurveTo(x + 24, y + 5 + hash(tx, ty) * 5, x + T, y + 7); c.stroke();
    for (let i = 0; i < 2; i++) { const a = x + 8 + hash(tx, i, 23) * 32, l = 9 + hash(tx, i, 24) * 22; c.strokeStyle = '#4a301b'; c.lineWidth = 2.6 - i; c.beginPath(); c.moveTo(a, y + 12); c.quadraticCurveTo(a + 5, y + 12 + l * 0.5, a - 2, y + 12 + l); c.stroke(); }
  }
  function drips(c, tx, ty, y) { if (pal.wax > 0.5) for (let i = 0; i < 4; i++) if (hash(tx * 5 + i, ty) < 0.55) { c.fillStyle = i % 2 ? '#94866c' : '#83765e'; rr(c, tx * T + 3 + i * 12, y, 5, 8 + hash(tx * 5 + i, ty, 2) * 17, 2.5); c.fill(); } }
  /* one piece of the stage: columns i*N on, rows j*M on. from, to: only these of its rows, so that a heavy piece can be painted in steps */
  function slice(c, L, i, N, j, M, from = 0, to = M) {
    c.save(); c.translate(-i * N * T, -j * M * T); const q = from ? null : L.collapse;
    if (q) for (let ty = Math.max(q.y, j * M); ty < Math.min((j + 1) * M, q.land - 6); ty++) for (let tx = Math.max(q.x0, i * N); tx <= Math.min(q.x1, i * N + N); tx++) if (ty < q.land - 10 + hash(tx, 3) * 4) {   // the back of the shaft: it rushes past him
      c.fillStyle = pal.bg; c.fillRect(tx * T, ty * T, T, T); c.save(); c.beginPath(); c.rect(tx * T, ty * T, T, T); c.clip(); bricks(c, tx * T, ty * T, T, T, -3); c.restore(); if (hash(tx, ty, 5) < 0.12) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(tx * T + 1, ty * T + 17, 46, 14); }
    }
    if (!from) for (const [k, x, row, n] of L.decor) if (x > i * N - 5 && x < i * N + N + 4 && row > j * M - 14 && row < j * M + M + 14) DECOR[k](c, x * T, row * T, n);
    tiles(c, L, i * N, i * N + N, j * M + from, Math.min(L.h, j * M + to) - 1, false); c.restore();
  }
  function slab(c, L) { const q = L.collapse, f = L.fell; L.fell = false; c.translate(-q.x0 * T, -q.y * T); tiles(c, L, q.x0, q.x1, q.y, q.y + q.thick - 1, true); L.fell = f; }
  function tiles(c, L, x0, x1, y0, y1, loose) {    // loose: only the floor that will give way, or everything but that
    const at = L.tile;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (L.slab(tx, ty) !== loose) continue;
      const v = at(tx, ty), x = tx * T, y = ty * T;
      if (pal.rough) { if (v === 1) rock(c, at, tx, ty, x, y, L.h); else if (v === 2) (pal.silk ? silkPlank : rootPlank)(c, at, tx, ty, x, y); continue; }
      if (v === 1) {
        c.fillStyle = pal.bg; c.fillRect(x, y, T, T); c.save(); c.beginPath(); c.rect(x, y, T, T); c.clip(); bricks(c, x, y, T, T, 5 + pal.lift); c.restore();
        // deeper stone is darker
        let d = 0; while (d < 4 && at(tx, ty - 1 - d) === 1) d++;
        c.fillStyle = `rgba(8,4,12,${0.12 * d})`; c.fillRect(x, y, T, T);
        c.fillStyle = 'rgba(0,0,0,.5)';
        if (at(tx - 1, ty) !== 1) c.fillRect(x, y, 3, T); if (at(tx + 1, ty) !== 1) c.fillRect(x + T - 3, y, 3, T);
        if (pal.lift) {                            // a bright, worn edge all around the solid stone
          c.fillStyle = `hsl(${pal.rock[0]},${pal.rock[1]}%,${pal.rock[2] + 9}%)`; if (at(tx - 1, ty) !== 1) c.fillRect(x, y, 5, T); if (at(tx + 1, ty) !== 1) c.fillRect(x + T - 5, y, 5, T);
          if (at(tx, ty + 1) !== 1 && ty < L.h - 1) c.fillRect(x, y + T - 5, T, 5); c.fillStyle = 'rgba(0,0,0,.5)'; if (at(tx, ty + 1) !== 1) drips(c, tx, ty, y + T - 4);
        } else if (at(tx, ty + 1) !== 1) { c.fillRect(x, y + T - 4, T, 4); drips(c, tx, ty, y + T - 4); }
        if (at(tx, ty - 1) !== 1 && ty > 0) {   // walkable top: worn, lighter slabs
          for (const [a, w] of [[0, 24], [24, 24]]) {
            const l = pal.rock[2] + hash(tx, ty, a) * 6; c.fillStyle = `hsl(${pal.rock[0]},${pal.rock[1]}%,${l}%)`; rr(c, x + a + 0.5, y, w - 1, 13, 3); c.fill();
            c.fillStyle = `hsl(${pal.rock[0]},${pal.rock[1]}%,${l + 13}%)`; c.fillRect(x + a + 2, y, w - 4, 3.5);
          }
          c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + 13, T, 5);
          if (hash(tx, ty, 7) < pal.wax) { c.fillStyle = '#d9c39c'; const w = 8 + hash(tx, 3) * 14; rr(c, x + 14, y - 1.5, w, 4, 2); c.fill(); rr(c, x + 17, y, 4, 9, 2); c.fill(); } // old wax
        }
      } else if (v === 2) {
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + 12, T, 5);
        for (const a of [0, 24]) { c.fillStyle = hash(tx, ty, a) < 0.5 ? '#6b4423' : '#744b28'; rr(c, x + a + 0.5, y, 23, 12, 2); c.fill(); c.fillStyle = '#9a6a3a'; c.fillRect(x + a + 1, y, 22, 3); circ(c, x + a + 4, y + 7, 1.3, '#2a1a12'); }
        c.fillStyle = '#3a3036'; if (at(tx - 1, ty) !== 2) { c.fillRect(x, y - 2, 5, 17); } if (at(tx + 1, ty) !== 2) { c.fillRect(x + T - 5, y - 2, 5, 17); }
        drips(c, tx, ty, y + 8);
      }
    }
  }
  function gate(c, x, y, open, now) {
    c.fillStyle = `hsl(${pal.wall[0]},10%,26%)`; c.beginPath(); c.moveTo(x - 50, y); c.lineTo(x - 50, y - 90); c.quadraticCurveTo(x - 46, y - 140, x, y - 162); c.quadraticCurveTo(x + 46, y - 140, x + 50, y - 90); c.lineTo(x + 50, y); c.fill();
    c.beginPath(); c.moveTo(x - 36, y); c.lineTo(x - 36, y - 88); c.quadraticCurveTo(x - 34, y - 122, x, y - 142); c.quadraticCurveTo(x + 34, y - 122, x + 36, y - 88); c.lineTo(x + 36, y); c.closePath();
    const g = c.createLinearGradient(0, y - 140, 0, y); g.addColorStop(0, '#3a1a10'); g.addColorStop(1, '#ffb12e'); c.fillStyle = g; c.fill();
    c.save(); c.clip(); c.fillStyle = 'rgba(255,227,138,.35)'; for (let i = 0; i < 4; i++) c.fillRect(x - 36 + ((i * 23 + now * 6) % 72), y - 140, 5, 140); c.restore();
    c.fillStyle = 'rgba(30,14,12,.8)'; for (let i = -1; i <= 1; i++) c.fillRect(x + i * 19 - 2, y - 150, 4, 60);
  }

  function waxBar(c, x0, y0, hp, max, now) {
    const u = 17, len = max * u, fill = Math.max(0, hp) * u, low = hp <= 2;
    c.fillStyle = 'rgba(0,0,0,.5)'; rr(c, x0 - 5, y0 - 5, len + 34, 27, 8); c.fill(); c.fillStyle = '#2a1d22'; rr(c, x0, y0, len, 17, 4); c.fill();
    if (fill > 0) {
      const g = c.createLinearGradient(0, y0, 0, y0 + 17); g.addColorStop(0, '#fff7e4'); g.addColorStop(1, '#d9c39c'); c.fillStyle = g; rr(c, x0, y0, fill, 17, 4); c.fill();
      c.fillStyle = '#e9d8b4'; for (let i = 1; i < hp; i += 2) { rr(c, x0 + i * u - 2, y0 + 14, 4, 5 + ((i * 7) % 4), 2); c.fill(); }
    }
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1; for (let i = 1; i < max; i++) { c.beginPath(); c.moveTo(x0 + i * u, y0 + 2); c.lineTo(x0 + i * u, y0 + 15); c.stroke(); }
    const fx = x0 + fill + 11, fl = Math.sin(now * 22) * 1.4 + (low ? Math.sin(now * 40) * 2 : 0);
    ell(c, fx, y0 + 8.5, 8 + fl, 5, low ? '#ff5a3a' : '#ff8a1e'); ell(c, fx - 1, y0 + 8.5, 4 + fl * 0.5, 2.4, '#ffe38a');
  }

  /* one line of advice with drawn keys: 'plain words {key} more words'. cx: middle, w: room it may take. Returns its width */
  const GLYPH = { left: Math.PI, right: 0, up: -Math.PI / 2, down: Math.PI / 2 }, PADS = { padlr: ['left', 'right'], padup: ['up'], paddown: ['down'] };
  const CAP = { padA: 'A', padB: 'B', padX: 'X' }, BTN = { padA: '#4a6a3a', padB: '#a03a32', padX: '#35587a', Jump: '#5a4d62', Fire: '#a8641c', Flare: '#a03a32' };
  function hint(c, text, cx, y, w) {
    c.save(); c.font = '700 19px "Alegreya SC",Georgia,serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
    const bits = text.split(/(\{\w+\})/).filter(Boolean).map(b => { const k = b[0] === '{' ? b.slice(1, -1) : null; return { b, k, w: !k ? c.measureText(b).width : PADS[k] ? 32 : GLYPH[k] !== undefined ? 27 : Math.max(27, c.measureText(CAP[k] || k).width + 16) }; });
    const all = bits.reduce((n, q) => n + q.w, 0) + 28, z = Math.min(1, w / all); c.translate(cx, y); c.scale(z, z); let x = -all / 2;
    c.fillStyle = 'rgba(14,7,16,.86)'; rr(c, x, -20, all, 40, 12); c.fill(); c.strokeStyle = 'rgba(255,190,110,.35)'; c.lineWidth = 1.5; c.stroke(); x += 14;
    const tri = (a, px, py, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 3; i++) { const q = a + i * 2.094; c[i ? 'lineTo' : 'moveTo'](px + Math.cos(q) * r, py + Math.sin(q) * r); } c.fill(); };
    for (const q of bits) {
      if (!q.k) { c.fillStyle = '#f0dcb8'; c.fillText(q.b, x, 1); }
      else if (PADS[q.k]) { circ(c, x + 16, 0, 15, '#4a3f52'); for (const d in GLYPH) tri(GLYPH[d], x + 16 + Math.cos(GLYPH[d]) * 9, Math.sin(GLYPH[d]) * 9, 4.4, PADS[q.k].includes(d) ? '#ffb12e' : '#7a6d84'); }
      else {
        const col = BTN[q.k]; c.fillStyle = col ? 'rgba(0,0,0,.5)' : '#8d7a68'; rr(c, x + 1, -11, q.w - 2, 25, col ? 12 : 6); c.fill(); c.fillStyle = col || '#efe3d0'; rr(c, x + 1, -13, q.w - 2, 24, col ? 12 : 6); c.fill();
        if (GLYPH[q.k] !== undefined) tri(GLYPH[q.k], x + q.w / 2, -1, 6.5, '#2a1606'); else { c.fillStyle = col ? '#fff0dc' : '#2a1606'; c.textAlign = 'center'; c.fillText(CAP[q.k] || q.k, x + q.w / 2, 0); c.textAlign = 'left'; }
      }
      x += q.w;
    }
    c.restore(); return all * z;
  }

  window.Art = { floorMark, silkPlank, shroom, chandelier, wreck, raft, snuffer, snufferSigns, debris, crackedFloor, coffin, darkWall, hush, slab, omen, hint, T, pal, circ, rr, glowDot, web, blaze, brood, broodEyes, flame, candle, urn, foe, foeDark, foeSigns, torch, miniCandle, cage, flareStick, pickup, RELIC, warden, wardenSigns, bars, bossBar, slice, gate, DECOR, bricks, ell, lim, waxBar, hash };
})();
