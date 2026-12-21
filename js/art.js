/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Art — everything is drawn in code, with the colours and shapes of Candle Crypt.
 * Pure drawing: nothing here changes the game. Every function takes the 2D context first.
 */
(function () {
  'use strict';
  const T = 48;
  // "The Crypt" palette, straight from Candle Crypt's BIOMES (h, s, l)
  const CRYPT = { wall: [285, 13, 14], floor: ['#4f3d48', '#2a1f28'], rock: [285, 9, 33], bg: '#140c17', dark: '6,3,10', night: 0.86 };

  const hash = (x, y = 0, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  const circ = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const ell = (c, x, y, rx, ry, f, a = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 7); c.fill(); };
  const glowDot = (c, x, y, r, col, halo) => { circ(c, x, y, r * 2, halo); circ(c, x, y, r, col); circ(c, x - r * 0.3, y - r * 0.3, r * 0.4, 'rgba(255,255,255,.8)'); };
  const stone = (dl, x, y) => `hsl(${CRYPT.wall[0] + hash(x, y, 1) * 12},${CRYPT.wall[1] + hash(x, y, 2) * 7}%,${CRYPT.wall[2] + dl + hash(x, y, 3) * 6}%)`;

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
  /* o: { x, y (feet), face, ax, ay, run (0..1), step (phase), air, squash, lean, crouch, recoil, now } */
  function candle(c, o) {
    const S = 1.25, sq = o.squash, cr = o.crouch;
    const g = c.createRadialGradient(o.x, o.y - 42, 2, o.x, o.y - 42, 56);
    g.addColorStop(0, 'rgba(255,190,80,.42)'); g.addColorStop(1, 'rgba(255,190,80,0)'); c.fillStyle = g; c.fillRect(o.x - 56, o.y - 98, 112, 112);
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
    const ex = o.face * 2.2 + o.ax * 1.6, ey = top + 10 - cr * 2 + o.ay * 2.4;
    for (const s of [-1, 1]) circ(c, s * 4 + ex, ey, 2.4, '#2a1520');
    c.strokeStyle = '#3a2a20'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, top); c.lineTo(o.lean * 1.5, top - 4); c.stroke();
    flame(c, o.lean * 1.5, top - 11, 1, o.now, o.lean, -sq * 8);
    c.restore();
    // the hand that throws: a drop of wax holding a spark, always on the side you aim at
    const by = o.y - 16 + cr * 5 - bob, d = 21 - o.recoil * 6;
    circ(c, o.x + o.ax * d * 0.82, by + o.ay * d * 0.82, 4.4, '#e6d5b2');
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
  const DECOR = {
    grave(c, x, y) {
      c.fillStyle = 'hsl(285,9%,25%)'; c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x + 6, y - 30); c.arc(x + 24, y - 30, 18, Math.PI, 0); c.lineTo(x + 42, y); c.fill();
      c.fillStyle = 'hsl(285,9%,31%)'; c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x + 6, y - 30); c.arc(x + 24, y - 30, 18, Math.PI, Math.PI * 1.6); c.lineTo(x + 12, y - 28); c.lineTo(x + 12, y); c.fill();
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
      g.addColorStop(0, 'hsl(285,10%,20%)'); g.addColorStop(0.3, 'hsl(285,10%,29%)'); g.addColorStop(1, 'hsl(285,12%,12%)');
      c.fillStyle = g; c.fillRect(x + 7, y - h, 34, h); c.fillStyle = 'rgba(0,0,0,.22)'; for (const i of [14, 22, 30]) c.fillRect(x + i, y - h, 2.5, h);
      c.fillStyle = 'hsl(285,10%,27%)'; rr(c, x, y - 14, 48, 14, 3); c.fill(); rr(c, x + 3, y - 22, 42, 9, 3); c.fill();
    }
  };

  /* ---------- the level, painted once per 12-tile slice ---------- */
  function slice(c, L, i, N) {
    const x0 = i * N * T, at = L.at;
    c.translate(-x0, 0);
    for (const [k, x, row, n] of L.decor) DECOR[k](c, x * T, row * T, n);
    for (let ty = 0; ty < L.h; ty++) for (let tx = i * N; tx <= i * N + N; tx++) {
      const v = at(tx, ty), x = tx * T, y = ty * T;
      if (v === 1) {
        c.fillStyle = CRYPT.bg; c.fillRect(x, y, T, T); c.save(); c.beginPath(); c.rect(x, y, T, T); c.clip(); bricks(c, x, y, T, T, 5); c.restore();
        // deeper stone is darker
        let d = 0; while (d < 4 && at(tx, ty - 1 - d) === 1) d++;
        c.fillStyle = `rgba(8,4,12,${0.12 * d})`; c.fillRect(x, y, T, T);
        c.fillStyle = 'rgba(0,0,0,.5)';
        if (at(tx - 1, ty) !== 1) c.fillRect(x, y, 3, T); if (at(tx + 1, ty) !== 1) c.fillRect(x + T - 3, y, 3, T);
        if (at(tx, ty + 1) !== 1) c.fillRect(x, y + T - 4, T, 4);
        if (at(tx, ty - 1) !== 1 && ty > 0) {   // walkable top: worn, lighter slabs
          for (const [a, w] of [[0, 24], [24, 24]]) {
            const l = CRYPT.rock[2] + hash(tx, ty, a) * 6; c.fillStyle = `hsl(285,9%,${l}%)`; rr(c, x + a + 0.5, y, w - 1, 13, 3); c.fill();
            c.fillStyle = `hsl(285,9%,${l + 13}%)`; c.fillRect(x + a + 2, y, w - 4, 3.5);
          }
          c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + 13, T, 5);
          if (hash(tx, ty, 7) < 0.3) { c.fillStyle = '#d9c39c'; const w = 8 + hash(tx, 3) * 14; rr(c, x + 14, y - 1.5, w, 4, 2); c.fill(); rr(c, x + 17, y, 4, 9, 2); c.fill(); } // old wax
        }
      } else if (v === 2) {
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + 12, T, 5);
        for (const a of [0, 24]) { c.fillStyle = hash(tx, ty, a) < 0.5 ? '#6b4423' : '#744b28'; rr(c, x + a + 0.5, y, 23, 12, 2); c.fill(); c.fillStyle = '#9a6a3a'; c.fillRect(x + a + 1, y, 22, 3); circ(c, x + a + 4, y + 7, 1.3, '#2a1a12'); }
        c.fillStyle = '#3a3036'; if (at(tx - 1, ty) !== 2) { c.fillRect(x, y - 2, 5, 17); } if (at(tx + 1, ty) !== 2) { c.fillRect(x + T - 5, y - 2, 5, 17); }
      }
    }
  }
  function gate(c, x, y, open, now) {
    c.fillStyle = 'hsl(285,10%,26%)'; c.beginPath(); c.moveTo(x - 50, y); c.lineTo(x - 50, y - 90); c.quadraticCurveTo(x - 46, y - 140, x, y - 162); c.quadraticCurveTo(x + 46, y - 140, x + 50, y - 90); c.lineTo(x + 50, y); c.fill();
    c.beginPath(); c.moveTo(x - 36, y); c.lineTo(x - 36, y - 88); c.quadraticCurveTo(x - 34, y - 122, x, y - 142); c.quadraticCurveTo(x + 34, y - 122, x + 36, y - 88); c.lineTo(x + 36, y); c.closePath();
    const g = c.createLinearGradient(0, y - 140, 0, y); g.addColorStop(0, '#3a1a10'); g.addColorStop(1, '#ffb12e'); c.fillStyle = g; c.fill();
    c.save(); c.clip(); c.fillStyle = 'rgba(255,227,138,.35)'; for (let i = 0; i < 4; i++) c.fillRect(x - 36 + ((i * 23 + now * 6) % 72), y - 140, 5, 140); c.restore();
    c.fillStyle = 'rgba(30,14,12,.8)'; for (let i = -1; i <= 1; i++) c.fillRect(x + i * 19 - 2, y - 150, 4, 60);
  }

  /* ---------- parallax backdrop: far wall with moonlit windows, then arches ---------- */
  function far(c, W, H) {
    c.fillStyle = CRYPT.bg; c.fillRect(0, 0, W, H); bricks(c, 0, 0, W, H, -4);
    for (const wx of [W * 0.25, W * 0.75]) {
      const path = k => { c.beginPath(); c.moveTo(wx - 46 * k, 330); c.lineTo(wx - 46 * k, 160); c.quadraticCurveTo(wx - 42 * k, 100, wx, 100 - 34 * k); c.quadraticCurveTo(wx + 42 * k, 100, wx + 46 * k, 160); c.lineTo(wx + 46 * k, 330); c.closePath(); };
      path(1.2); c.fillStyle = 'hsl(285,12%,9%)'; c.fill();
      c.save(); path(1); c.clip(); const g = c.createLinearGradient(0, 60, 0, 330); g.addColorStop(0, '#5a548f'); g.addColorStop(1, '#2a2348'); c.fillStyle = g; c.fillRect(wx - 60, 50, 120, 290);
      if (wx < W / 2) { circ(c, wx + 12, 140, 24, '#d9d3ee'); circ(c, wx + 5, 134, 4, '#c0b8dc'); circ(c, wx + 19, 146, 6, '#c0b8dc'); }
      c.fillStyle = 'rgba(28,20,48,.6)'; for (let i = 0; i < 6; i++) ell(c, wx - 50 + i * 20, 330 - hash(i, wx) * 26, 20, 30, 'rgba(24,17,40,.8)');
      c.fillStyle = '#150e1b'; c.fillRect(wx - 2.5, 50, 5, 290); for (const y of [165, 225, 285]) c.fillRect(wx - 50, y, 100, 4); c.restore();
      // moonlight falling into the hall
      const m = c.createLinearGradient(0, 330, 0, 560); m.addColorStop(0, 'rgba(140,130,210,.13)'); m.addColorStop(1, 'rgba(140,130,210,0)'); c.fillStyle = m;
      c.beginPath(); c.moveTo(wx - 46, 200); c.lineTo(wx + 46, 200); c.lineTo(wx + 150, 560); c.lineTo(wx - 10, 560); c.fill();
    }
  }
  function near(c, W, H) {
    const p = 58, col = 'hsl(285,12%,12%)';
    c.fillStyle = col; c.fillRect(0, 0, W, 70); bricks(c, 0, 0, W, 64, -2);
    c.fillStyle = col; c.beginPath(); c.moveTo(p, 60); c.lineTo(W, 60); c.lineTo(W, 250); c.quadraticCurveTo(W - 10, 120, p + (W - p) / 2, 84); c.quadraticCurveTo(p + 10, 120, p, 250); c.fill();
    const g = c.createLinearGradient(0, 0, p, 0); g.addColorStop(0, 'hsl(285,10%,14%)'); g.addColorStop(0.35, 'hsl(285,10%,20%)'); g.addColorStop(1, 'hsl(285,12%,9%)');
    c.fillStyle = g; c.fillRect(0, 60, p, H); c.fillStyle = 'rgba(0,0,0,.2)'; for (const x of [14, 28, 42]) c.fillRect(x, 262, 3, H);
    c.fillStyle = 'hsl(285,10%,21%)'; c.fillRect(-4, 240, p + 8, 10); c.fillRect(0, 250, p, 10);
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

  window.Art = { T, CRYPT, circ, rr, glowDot, candle, urn, slice, gate, far, near, waxBar, hash };
})();
