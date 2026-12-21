/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Toon — the cast, drawn like a 1930s cartoon: rubber limbs, squash and stretch, ink outlines.
 * Pure drawing. A pose is painted about 12 times a second into a small picture of its own ("cel"), together with
 * its ink outline and the thin warm edge on the side of the flame; the cel itself is moved smoothly every frame.
 * Adds to Art: candle, miniCandle, foe, foeDark, foeSigns, fallen, POSES.
 */
(function () {
  'use strict';
  const { circ, rr, glowDot } = Art, INK = '#150a13', WARM = '#ffc56a', POSES = 12;
  const TAU = Math.PI * 2, lim = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- cels ---------- */
  // how far each one reaches from its origin: sideways, up, down. The smaller the cel, the cheaper the pose
  const SIZE = { candle: [54, 114, 26], bat: [46, 46, 40], skull: [48, 78, 28], spider: [48, 48, 44], charger: [72, 64, 32], fallen: [72, 70, 56] };
  let MAXK = 2;                                    // sharpness of a cel
  const BUDGET = 1;                                // new poses per picture (the hero comes on top); who has waited longest goes first
  const cels = new Map(), mk = () => { const c = document.createElement('canvas'); return { c, x: c.getContext('2d') }; };
  const desks = {}; let clock = 0, eyes = null, baked = 0, left = BUDGET;
  const fit = (q, w, h) => { if (q.c.width !== w || q.c.height !== h) { q.c.width = w; q.c.height = h; } else { q.x.setTransform(1, 0, 0, 1, 0, 0); q.x.globalCompositeOperation = 'source-over'; q.x.clearRect(0, 0, w, h); } };
  /* who: any object that lives as long as the character · key: repaint when it changes · light: angle towards the flame */
  function cel(who, size, key, k, light, flash, paint) {
    let s = cels.get(who);
    if (!s) {
      if (cels.size >= 20) { let old = null; for (const [w, q] of cels) if (!old || q.used < old[1].used) old = [w, q]; cels.delete(old[0]); s = old[1]; } else s = mk();
      s.key = null; cels.set(who, s);
    }
    s.used = ++clock; k = Math.min(k, MAXK); key += '|' + k; if (s.key === key) return s;
    if (who !== hero && s.key !== null && !s.pass) { if (left <= 0) { s.wait = (s.wait || 0) + 1; return s; } left--; }
    s.pass = false; s.wait = 0;
    const [OX, OY, down] = SIZE[size], [A, B] = desks[size] || (desks[size] = [mk(), mk()]), n = Math.ceil(2 * OX * k), m = Math.ceil((OY + down) * k), a = A.x, b = B.x, x = s.x; s.key = key; s.n = n; s.m = m; s.k = k; s.ox = OX; s.oy = OY; baked++;
    fit(A, n, m); fit(B, n, m); fit(s, 2 * n, m);
    a.setTransform(k, 0, 0, k, OX * k, OY * k); a.lineCap = a.lineJoin = 'round'; eyes = s.eyes = []; paint(a);
    for (const e of eyes) { e[0] = e[0] / k - OX; e[1] = e[1] / k - OY; }
    if (flash) { a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-atop'; a.fillStyle = 'rgba(255,246,222,.72)'; a.fillRect(0, 0, n, m); }
    // the edge that faces the flame
    b.drawImage(A.c, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = WARM; b.fillRect(0, 0, n, m);
    b.globalCompositeOperation = 'destination-out'; b.drawImage(A.c, -Math.cos(light) * 1.9 * k, -Math.sin(light) * 1.9 * k);
    // ink all around, the character, the warm edge; the edge alone goes in the right half
    for (let i = 0; i < 8; i++) x.drawImage(A.c, Math.cos(i / 8 * TAU) * 2.5 * k, Math.sin(i / 8 * TAU) * 2.5 * k);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = INK; x.fillRect(0, 0, n, m); x.globalCompositeOperation = 'source-over';
    x.drawImage(A.c, 0, 0); x.globalAlpha = 0.85; x.drawImage(B.c, 0, 0); x.globalAlpha = 1; x.drawImage(B.c, n, 0);
    return s;
  }
  function newPicture() {
    left = BUDGET; let first = null; for (const s of cels.values()) if (s.wait && s.used > clock - 60 && (!first || s.wait > first.wait)) first = s;
    if (first) { first.pass = true; left--; }
  }
  const put = (c, s, x, y, half = 0) => c.drawImage(s.c, half * s.n, 0, s.n, s.m, x - s.ox, y - s.oy, s.n / s.k, s.m / s.k);

  /* ---------- pens ---------- */
  const shape = (c, fill, w = 1.6) => { if (w) { c.strokeStyle = INK; c.lineWidth = w * 2; c.stroke(); } c.fillStyle = fill; c.fill(); };
  const oval = (c, x, y, rx, ry, fill, a = 0, w) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), a, 0, TAU); shape(c, fill, w); };
  const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.stroke(); };
  /* a rubber limb: one soft curve, no elbows */
  function limb(c, x0, y0, x1, y1, bend, w, col) {
    const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy) || 1; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 - dy / n * bend, (y0 + y1) / 2 + dx / n * bend, x1, y1);
    c.strokeStyle = INK; c.lineWidth = w + 2.4; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
  }
  function glint(c, x, y) { const m = c.getTransform(); eyes.push([m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]); }
  /* an eye of a foe: mode '' looks at (lx, ly), 'x' knocked out, '@' dizzy; lid 0..1 closes it from above, tilt makes it angry */
  function eye(c, x, y, r, lx, ly, mode = '', lid = 0, tilt = 0, skin = INK) {
    if (mode === 'x') { for (const s of [-1, 1]) line(c, '#fff2dc', 2, x - r * 0.6, y - s * r * 0.6, x + r * 0.6, y + s * r * 0.6); return; }
    oval(c, x, y, r, r * 1.15, '#fff2dc', 0, 1.1);
    if (mode === '@') { c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 22; i++) { const a = i * 0.55 + lx * 6, q = i / 22 * r * 0.85; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke(); return; }
    circ(c, x + lx * r * 0.38, y + ly * r * 0.38, r * 0.5, '#b3122f'); circ(c, x + lx * r * 0.38, y + ly * r * 0.38, r * 0.24, INK); glint(c, x + lx * r * 0.38, y + ly * r * 0.38);
    if (lid) { c.save(); c.beginPath(); c.ellipse(x, y, r + 0.6, r * 1.15 + 0.6, 0, 0, TAU); c.clip(); c.translate(x, y); c.rotate(tilt); c.fillStyle = skin; c.fillRect(-2 * r, -3 * r, 4 * r, 3 * r - r * 1.15 + lid * 2.3 * r); c.fillStyle = INK; c.fillRect(-2 * r, -r * 1.15 + lid * 2.3 * r - 0.6, 4 * r, 1.4); c.restore(); }
  }
  const tongue = (c, x, y, wag) => { c.beginPath(); c.moveTo(x - 2, y); c.quadraticCurveTo(x - 3 + wag, y + 8, x + wag, y + 8); c.quadraticCurveTo(x + 3 + wag, y + 8, x + 2, y); shape(c, '#c8506a', 0.8); };

  /* ---------- Candle ---------- */
  const WAX = '#f3e6cc', WAX2 = '#e6d5b2', WAX3 = '#cdb78f', Z = 1.62;
  const hero = {};
  function flame(c, y, h, w, sway) {               // a teardrop of fire, its root at (0, y)
    const f = (k, col) => { const H = h * k, W = w * k; c.beginPath(); c.moveTo(sway, y - H); c.bezierCurveTo(sway * 0.5 + W * 0.5, y - H * 0.62, W, y - H * 0.42, W * 0.86, y - H * 0.2); c.quadraticCurveTo(W * 0.5, y + 1, 0, y + 1); c.quadraticCurveTo(-W * 0.5, y + 1, -W * 0.86, y - H * 0.2); c.bezierCurveTo(-W, y - H * 0.42, sway * 0.5 - W * 0.4, y - H * 0.55, sway, y - H); c.fillStyle = col; c.fill(); };
    f(1, '#ff7a1a'); f(0.74, '#ffb12e'); f(0.44, '#ffe9a0');
  }
  /* where the throwing hand is, in game pixels from the feet */
  function hand(o) {
    const d = 28 - o.recoil * 7 - (o.busy ? 0 : 4), up = Math.abs(o.ax) < 0.1 ? o.face * 17 : 0;
    return [o.ax * d + up, -17 + o.crouch * 5 + o.ay * d * (o.ay < 0 && up ? 1.35 : 1)];
  }
  /* o: { x, y (feet), face, ax, ay, run (0..1), step, air, vy, squash, lean, crouch, recoil, busy (firing), low (little wax), ouch, out (0..1 or -1), room (px to the ceiling), now } */
  function candle(c, o, k) {
    const n = Math.floor(o.now * POSES), t = n / POSES, out = o.out >= 0, mood = out ? 'out' : o.ouch ? 'ouch' : o.air ? (o.vy < 0 ? 'up' : 'down') : o.crouch > 0.5 ? 'duck' : o.run > 0.15 ? 'run' : 'idle';
    if (!out) { const g = c.createRadialGradient(o.x, o.y - 56, 2, o.x, o.y - 56, 66); g.addColorStop(0, 'rgba(255,190,80,.42)'); g.addColorStop(1, 'rgba(255,190,80,0)'); c.fillStyle = g; c.fillRect(o.x - 66, o.y - 122, 132, 132); }
    const room = o.room < 92 ? Math.floor(o.room / 5) * 5 : 99, key = [n, mood, o.face, o.ax.toFixed(1), o.ay.toFixed(1), o.busy, o.low, room].join();
    const s = cel(hero, 'candle', key, k, -Math.PI / 2 + lim(o.lean, -1, 1) * 0.4 + 0.35 * o.face, false, a => { a.scale(Z, Z); pose(a, o, mood, n, t, room / Z); });
    put(c, s, o.x, o.y);
    if (!out && !o.ouch) { const [hx, hy] = hand(o); glowDot(c, o.x + hx * 1.18, o.y + hy + o.ay * 5, 3 + o.recoil * 4 + (n % 2) * 0.5, '#ffcf5a', 'rgba(255,160,40,.35)'); }
  }
  function pose(c, o, mood, n, t, room) {
    const f = o.face, R = o.run, beat = Math.sin(t * TAU * 1.5), s2 = Math.sin(o.step * 2);
    let sx = 1, sy = 1, tilt = 0, hip = 8, legs = [], free = null, sway = o.lean * 7, fh = 17 + (n % 3) * 1.6 + (n % 2) * 1.2, h = 19;
    if (mood === 'idle') { sy = 1 + beat * 0.075; sx = 1 - beat * 0.06; hip = 11 + beat * 1.1; legs = [[-5, 0, 2], [5, 0, -2]]; free = [-f * 14, -9 - beat * 2, f * 5]; }
    else if (mood === 'run') {
      sy = 1 + s2 * 0.13; sx = 1 - s2 * 0.1; hip = 10 + Math.abs(Math.sin(o.step)) * 3.5; tilt = f * (0.13 + 0.12 * R);
      for (const s of [0, Math.PI]) { const p = o.step + s, up = Math.max(0, -Math.sin(p)); legs.push([-Math.cos(p) * 12 * R * f, -up * 9 * R, f * (up * 5 - 2)]); }
      free = [-f * (12 + Math.cos(o.step) * 6), -14 + Math.sin(o.step) * 7, f * 6]; sway = -f * (4.5 + (n % 2) * 2);
    } else if (mood === 'up') { sy = 1.24; sx = 0.84; hip = 12; tilt = f * R * 0.12; legs = [[-3 - f * 5, 6, 3], [3 - f * 2, 1, -4]]; free = [-f * 11, 1, -f * 5]; fh += 1; sway = -f * R * 5; }
    else if (mood === 'down') { sy = 0.94 + (n % 2) * 0.05; sx = 1.06; hip = 11; legs = [[-10, -3 + (n % 2) * 2, 5], [10, -1 - (n % 2) * 2, -5]]; free = [-f * 14, -26 + (n % 2) * 5, -f * 5]; fh += 5; sway *= 0.6; }
    else if (mood === 'duck') { h = 13; sy = 0.92 + beat * 0.03; sx = 1.24; hip = 3.5; legs = [[-9, 0, 5], [9, 0, -5]]; free = [-f * 14, -4, f * 3]; }
    else if (mood === 'ouch') { const w = n % 2 ? 1 : -1; sy = 1.16 + w * 0.08; sx = 0.9 - w * 0.06; hip = 10; tilt = -f * 0.32; legs = [[-12, -1 + w, 4], [11, -6 - w, -4]]; free = [-f * 15, -25 + w * 3, -f * 4]; fh = 9; sway = f * 7; }
    else {                                         // out: a gasp, then he melts into a puddle, eyes last
      const u = o.out, m = lim((u - 0.22) / 0.6, 0, 1); h = 20 * (1 - m * 0.86); sx = 1 + m * 0.75 + Math.sin(t * 20) * 0.04 * (1 - m); sy = u < 0.22 ? 1.22 : 1; hip = 8 * (1 - m); fh = u < 0.12 ? 7 : 0; legs = m < 0.7 ? [[-6 - m * 9, 0, 3], [6 + m * 9, 0, -3]] : []; free = m < 0.8 ? [-f * (13 + m * 6), -24 + m * 26, -f * 5] : null;
      if (m > 0.15) { oval(c, 0, -1.5, 13 + m * 15, 2.5 + m, WAX3, 0); oval(c, 0, -2.4, 11 + m * 13, 2 + m * 0.6, WAX2, 0, 0); }
    }
    // squash and stretch that the game already keeps (landing, take-off), drawn with a heavier hand
    sy *= 1 - o.squash * 0.75; sx *= 1 + o.squash * 0.7; if (room < 34) sy *= 0.94;
    // far limbs first
    if (free) { const y = -hip - h * sy * 0.55; limb(c, -f * 7 * sx, y, free[0], free[1] - (mood === 'duck' ? 0 : hip - 8), free[2], 3.4, WAX2); oval(c, free[0], free[1] - (mood === 'duck' ? 0 : hip - 8), 3.4, 3.2, WAX2, 0, 1.2); }
    legs.forEach(([x, y, b], i) => { limb(c, (i ? 4 : -4) * sx, -hip - 1, x, y - 3, b, 3.4, i ? WAX2 : WAX3); oval(c, x + f * 1.6, y - 2.6, 5.2, 3, i ? WAX2 : WAX3, mood === 'up' ? f * 0.5 : 0, 1.2); });

    c.save(); c.translate(0, -hip); c.rotate(tilt); c.scale(sx, sy);
    const top = -h;
    if (fh) { fh = lim(room / 1 - (hip + h * sy) - 5, 5, fh / sy); line(c, INK, 3, 0, top + 1, sway * 0.2, top - 4); flame(c, top - 2.5, fh, 6.6, sway); }
    else if (h > 6) line(c, INK, 2, 0, top + 1, 1.5, top - 4);
    // body: a stub of candle with a soft lip and two runs of wax
    const r = Math.min(5, h / 2); c.fillStyle = WAX; rr(c, -10, top, 20, h, r); c.fill();
    if (h > 9) {
      c.fillStyle = WAX3; rr(c, f > 0 ? -10 : 5.4, top + 1, 4.6, h * 0.62, 2.2); c.fill(); c.fillStyle = '#fffaf0'; rr(c, f > 0 ? 5.6 : -8.2, top + 3, 2.6, h * 0.55, 1.3); c.fill();
      c.fillStyle = '#e0cfab'; rr(c, -10, top, 20, 3, 1.5); c.fill(); rr(c, -3 - f * 2, top, 3.4, 5.5, 1.7); c.fill();
    }
    // face
    const lx = f * 2.4 + o.ax * 1.4, ey = top + h * 0.44 + o.ay * 1.6, E = '#2a1520', blink = n % 41 === 0 || n % 41 === 3;
    if (mood === 'out') {
      const y = Math.min(top + h * 0.45, -2); for (const s of [-1, 1]) for (const q of [-1, 1]) line(c, E, 1.7, s * 4.4 - 2, y - q * 2, s * 4.4 + 2, y + q * 2); if (h > 9) oval(c, 0, y + 6, 2.4, 2 + Math.sin(t * 9) * 0.6, E, 0, 0);
    } else if (mood === 'ouch') {
      for (const s of [-1, 1]) { oval(c, s * 4.7 + lx * 0.5, ey - 1.5, 3.9, 5, '#fff', 0, 0.9); circ(c, s * 4.7 + lx * 0.5, ey - 1, 1.2, E); line(c, E, 1.5, s * 3 + lx * 0.5, ey - 8.6, s * 7.4 + lx * 0.5, ey - 7); }
      oval(c, lx * 0.5, ey + 7.2, 3.4, 2.8 + (n % 2), E, 0, 0); oval(c, lx * 0.5, ey + 8.6, 2, 1.1, '#c8506a', 0, 0);
    } else if (o.busy) {                           // screws up his eyes and grits his teeth
      for (const s of [-1, 1]) { const x = s * 4.3 + lx; line(c, E, 1.9, x - s * -2.4, ey - 2.6, x - s * 1.6, ey, x - s * -2.4, ey + 2.4); }
      if (mood !== 'duck') { c.fillStyle = E; rr(c, lx - 3.6, ey + 4.2, 7.2, 3.6, 1.6); c.fill(); c.fillStyle = '#fff'; c.fillRect(lx - 2.7, ey + 5, 5.4, 1.9); c.fillStyle = E; c.fillRect(lx - 0.9, ey + 5, 0.6, 2); c.fillRect(lx + 0.9, ey + 5, 0.6, 2); }
    } else {
      for (const s of [-1, 1]) {
        const x = s * 4.2 + lx; if (blink) line(c, E, 1.7, x - 2, ey, x + 2, ey); else { c.fillStyle = E; c.beginPath(); c.ellipse(x, ey, 2.2, mood === 'down' ? 3.9 : 3.3, 0, 0, TAU); c.fill(); circ(c, x + 0.7, ey - 1.3, 0.85, '#fff'); }
        if (o.low) line(c, E, 1.4, x - s * 1.8, ey - 6.4, x + s * 2.2, ey - 4.8);
      }
      if (mood === 'duck') { /* the arm is in front of his mouth */ }
      else if (o.low) line(c, E, 1.4, lx - 3, ey + 6, lx - 1.4, ey + 4.9, lx, ey + 6, lx + 1.4, ey + 4.9, lx + 3, ey + 6);
      else if (mood === 'up' || mood === 'down') oval(c, lx, ey + 5.6, 1.9, mood === 'up' ? 1.6 : 2.4, E, 0, 0);
      else { c.fillStyle = E; c.beginPath(); c.arc(lx, ey + 3.9, 2.9, 0.1, Math.PI - 0.1); c.fill(); }
    }
    c.restore();
    if (o.low && mood !== 'out') for (let i = 0; i < 3; i++) {   // sweating wax
      const u = ((n + i * 4) % 12) / 12, sd = i % 2 ? 1 : -1, x = sd * (10 * sx + 1 + u * 9), y = -hip - h * sy + 3 - Math.sin(u * 3.1) * 6 + u * 14; c.beginPath(); c.moveTo(x, y - 3.4); c.quadraticCurveTo(x + 2.6, y + 0.6, x, y + 1.8); c.quadraticCurveTo(x - 2.6, y + 0.6, x, y - 3.4); shape(c, '#fff2d8', 0.8);
    }
    if (mood === 'out') return;
    if (mood === 'ouch') { limb(c, f * 7, -hip - h * 0.6, f * 16, -22 - (n % 2) * 4, f * 4, 3.4, WAX2); oval(c, f * 16, -22 - (n % 2) * 4, 3.8, 3.6, WAX2, 0, 1.2); return; }
    const [hx, hy] = hand(o).map(v => v / Z), fist = o.busy ? 4.5 : 3.8;
    limb(c, f * 9 * sx, -hip - h * sy * (o.ay < -0.5 ? 0.4 : 0.16), hx, hy, (o.busy ? 1 : 4) * f, 3.6, WAX2); oval(c, hx, hy, fist + o.recoil * 0.8, fist - o.recoil * 0.5, WAX, Math.atan2(o.ay, o.ax), 1.2);
  }

  /* the small candles you set free; wave: out of the cage, running home */
  function miniCandle(c, x, y, now, wave) {
    const n = Math.floor(now * POSES + x), b = Math.sin(n * (wave ? 1.9 : 0.8)), sy = 1 + b * 0.1, sx = 1 - b * 0.08, h = 14 * sy, st = n * 1.6; c.save(); c.translate(x, y); c.lineCap = c.lineJoin = 'round';
    for (const s of [-1, 1]) { const fx = s * 4 + (wave ? 0 : 0), fy = wave ? -Math.max(0, Math.sin(st + s)) * 4 : 0; limb(c, s * 3, -5, fx, fy - 2, s * 1.5, 2, WAX3); oval(c, fx, fy - 1.6, 3.2, 1.9, WAX2, 0, 0.9); limb(c, s * 6, -10, s * (wave ? 12 : 9), wave ? -18 + Math.sin(n * 2.4 + s) * 4 : -12 + b, s * 2, 2, WAX2); if (wave) oval(c, s * 12, -18 + Math.sin(n * 2.4 + s) * 4, 2.2, 2.2, WAX2, 0, 0.9); }
    c.save(); c.translate(0, -4 - h); c.scale(wave ? 0.75 : 0.5, wave ? 0.75 : 0.5); flame(c, -1, 15 + (n % 3) * 2, 6.4, b * 2); c.restore();
    rr(c, -7 * sx, -4 - h, 14 * sx, h, 4); shape(c, WAX, 1.3); c.fillStyle = WAX3; rr(c, -7 * sx, -3 - h, 3, h * 0.6, 1.5); c.fill();
    const ey = -4 - h * 0.58; for (const s of [-1, 1]) if (wave) { c.strokeStyle = '#2a1520'; c.lineWidth = 1.4; c.beginPath(); c.arc(s * 2.9 + 0.4, ey + 1, 1.7, Math.PI, 0); c.stroke(); } else { oval(c, s * 2.8, ey, 1.5, 2.1, '#2a1520', 0, 0); line(c, '#2a1520', 1, s * 1.6, ey - 4.2, s * 4.2, ey - 3.2); }
    if (wave) { c.fillStyle = '#2a1520'; c.beginPath(); c.arc(0.4, ey + 2.6, 2.6, 0, Math.PI); c.fill(); } else line(c, '#2a1520', 1.1, -1.6, ey + 4.6, 0, ey + 3.9, 1.6, ey + 4.6);
    c.restore();
  }

  /* ---------- the foes: shapes and colours from Candle Crypt, faces of their own ----------
   * o: { st, u (seconds in this state), t (pose clock), n (pose number), f (face), lx, ly (where it looks), cool, ko } */
  const BIG = 1.25, FOOT = { bat: 0, skull: 17, spider: 0, charger: 14 };
  const CAST = {
    // Ash Moth: sleepy and grumpy, in a fur collar
    bat(c, o) {
      const wind = o.st === 'wind', dive = o.st === 'dive', w = wind ? -0.95 : dive ? 0.5 + (o.n % 2) * 0.25 : Math.sin(o.n * 1.9) * 0.75, sh = wind ? (o.n % 2 ? 1 : -1) : 0;
      c.translate(sh, 0); if (dive) c.scale(0.9, 1.14); else if (wind) c.scale(1.12, 0.9); else c.scale(1 - Math.sin(o.n * 1.9) * 0.05, 1 + Math.sin(o.n * 1.9) * 0.07);
      const lg = Math.sin(o.n * 0.9) * 3; for (const s of [-1, 1]) { const y = dive ? 9 : 17; limb(c, s * 3, 8, s * 5 + (dive ? -s * 1 : lg), y, s * 3, 1.8, '#5a4e3e'); oval(c, s * 5.6 + (dive ? 0 : lg), y + 0.6, 3, 1.9, '#3f3428', 0, 0.8); }
      for (const s of [-1, 1]) {
        c.save(); c.scale(s * 0.84, 0.84); c.translate(4, -2); c.rotate(-w * 0.8 + (wind ? 0.75 : 0)); const L = wind ? 0.62 : 1;
        c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(6, 15, 16 * L, 12); c.quadraticCurveTo(15 * L, 6, 21 * L, 4); c.quadraticCurveTo(12, 1, 0, 2); shape(c, '#bfae8a', 1.2);
        c.beginPath(); c.moveTo(0, 3); c.quadraticCurveTo(6, -15, 26 * L, -13); c.quadraticCurveTo(24 * L, -6, 27 * L, -1); c.quadraticCurveTo(21 * L, 0, 19 * L, 5); c.quadraticCurveTo(9, 2, 0, 3); shape(c, '#8f8168', 1.2); circ(c, 16 * L, -5, 3.4, '#5a4e3e'); circ(c, 16 * L, -5, 1.6, '#d9c9a4'); c.restore();
      }
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 3, -10); c.quadraticCurveTo(s * 4, -19 - (dive ? -6 : 0), s * 11, -18 + (dive ? 4 : lg * 0.4)); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = '#6e5f48'; c.lineWidth = 1.5; c.stroke(); circ(c, s * 11, -18 + (dive ? 4 : lg * 0.4), 1.8, '#bfae8a'); }
      oval(c, 0, 5, 6.6, 8.5, '#6e5f48', 0, 1.2); line(c, '#4d4232', 1.4, -5, 7, 5, 7); line(c, '#4d4232', 1.4, -4, 10.4, 4, 10.4);
      c.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 8.4 : 6.6; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.15, 0.5 + Math.sin(a) * r * 0.62); } c.closePath(); shape(c, '#d3c4a0', 1);
      oval(c, 0, -5.5, 8.4, 7.4, '#7d6d53', 0, 1.2);
      const m = o.ko ? 'x' : ''; for (const s of [-1, 1]) eye(c, s * 3.7, -6.6, 3.3, o.lx, o.ly, m, wind || dive ? 0.3 : 0.45, s * (wind || dive ? 0.42 : -0.12), '#6a5b44');
      if (o.ko) tongue(c, 1, -1.5, (o.n % 2) * 2 - 1); else if (dive) { oval(c, 0, -0.4, 4, 2.8, '#2a0f16', 0, 0.8); c.fillStyle = '#fff2dc'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 3.2, -2.4); c.lineTo(s * 1, -2.6); c.lineTo(s * 2, 0.6); c.fill(); } } else if (wind) { for (const s of [-1, 1]) circ(c, s * 5.4, -1.8, 2.7, '#94825f'); line(c, INK, 1.3, -1.6, -1, 1.6, -1); } else line(c, INK, 1.3, -2.8, -0.2, 0, -1.6, 2.8, -0.2);
    },
    // Smoke Puffer: a cloud with a chimney pot for a hat, all cheeks
    skull(c, o) {
      const wind = o.st === 'wind', shot = o.st === 'idle' && o.cool > 1.65, g = wind ? Math.min(1, o.u / 0.5) : 0, br = Math.sin(o.n * 0.62), d = o.f * 2.5;
      const X = shot ? 1.16 : 1 + g * 0.16 + br * 0.045, Y = shot ? 0.8 : 1 + g * 0.1 - br * 0.05; c.translate(wind ? (o.n % 2 ? 1 : -1) * g : 0, 17);
      for (const s of [-1, 1]) oval(c, s * 7 + o.f, -2.4, 5.4, 3, '#3f3846', 0, 1.2);
      c.save(); c.scale(X, Y); c.translate(0, -19);
      const puffs = [[-10, -4, 9], [9, -7, 9.5], [0, -10, 9], [0, 4, 12], [-11, 7, 8.5], [11, 7, 8.5]].map(([x, y, r], i) => [x, y + Math.sin(o.n * 0.8 + i * 1.9) * 0.9, r]);
      c.fillStyle = INK; for (const [x, y, r] of puffs) { c.beginPath(); c.arc(x, y, r + 1.3, 0, TAU); c.fill(); } for (const [x, y, r] of puffs) circ(c, x, y, r, '#655c6e'); circ(c, -4, -12, 5, '#837a8c'); circ(c, 9, -10, 3.6, '#7a7184');
      c.save(); c.translate(-3 * o.f, -17 - g * 2); c.rotate(-0.16 * o.f + (o.ko ? Math.sin(o.n) * 0.5 : 0)); rr(c, -5, -9, 10, 9, 1.5); shape(c, '#8a4a3a', 1.2); rr(c, -6.6, -11, 13.2, 3.6, 1.5); shape(c, '#a85e48', 1.2); if (!o.ko) for (let i = 0; i < 2; i++) { const u = ((o.n + i * 5) % 10) / 10; c.globalAlpha = 1; circ(c, Math.sin(u * 5) * 3, -13 - u * 9, 2.8 * (1 - u) + 0.6, '#837a8c'); } c.restore();
      const m = o.ko ? 'x' : ''; for (const s of [-1, 1]) eye(c, d + s * 5.2, -4.5, wind ? 4.6 : 4, o.lx, o.ly, m, wind ? 0 : shot ? 0.55 : 0.34, wind ? 0 : s * 0.25, '#574e60');
      if (o.ko) tongue(c, d, 4.5, (o.n % 2) * 2 - 1);
      else if (wind) { for (const s of [-1, 1]) oval(c, d + s * 8.6, 4, 4 + g * 2.4, 3.6 + g * 2.2, '#8f7f9c', 0, 1); oval(c, d, 5, 2.4, 2.2, '#c47dff', 0, 1); }
      else if (shot) { oval(c, d, 5, 5, 5.4, '#7a7184', 0, 1); oval(c, d, 5, 3, 3.6, '#1b1020', 0, 0); }
      else { c.beginPath(); c.moveTo(d - 5, 4); c.quadraticCurveTo(d, 8 + br, d + 5, 3.4); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); }
      c.restore();
    },
    // Soot Crawler: a grinning ball of soot in six little boots
    spider(c, o) {
      const st = o.st, drop = st === 'drop', wind = st === 'wind', hang = st === 'hang', j = wind ? (o.n % 2 ? 1.6 : -1.6) : 0, k = Math.sin(o.n * 0.9);
      c.translate(j, 0); if (drop) c.scale(0.84, 1.2); else if (hang && o.u < 0.25) c.scale(1.2, 0.8); else c.scale(1 - k * 0.05, 1 + k * 0.06);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        const w = Math.sin(o.n * (st === 'climb' || o.ko ? 2.2 : 0.9) + i * 2 + s) * 2.4; let x = s * (15 + i * 1.5), y = -8 + i * 9 + w; if (drop) { x = s * (9 + i * 3); y = -22 + i * 5 + w; } if (wind) { x = s * 12; y = -3 + i * 6 - w; } if (o.ko) { x = s * (6 + i * 5); y = 15 - i * 2 + w; }
        limb(c, s * 6, -2 + i * 3, x, y, (drop || o.ko ? 1 : -1) * s * 6, 1.9, '#4a3d47'); oval(c, x + s * 1.2, y + 0.6, 3.1, 2, '#7a4a3a', drop ? s * -0.8 : 0, 0.9);
      }
      c.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, r = (i % 2 ? 11 : 13.4) + Math.sin(o.n + i) * 0.7; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); shape(c, '#3a2f38', 1.2); c.beginPath(); c.ellipse(-4, -7, 5, 2.4, -0.5, 0, TAU); c.fillStyle = '#5a4b57'; c.fill();
      const m = o.ko ? 'x' : ''; eye(c, -4.6, -2.4, drop || wind ? 5 : 4.4, o.lx, o.ly, m, drop ? 0 : 0.2, -0.2, '#2c232a'); eye(c, 4.8, -2.8, drop || wind ? 4.4 : 3.8, o.lx, o.ly, m, drop ? 0 : 0.2, 0.2, '#2c232a');
      if (o.ko) tongue(c, 1, 5, (o.n % 2) * 2 - 1); else { c.beginPath(); if (drop) c.ellipse(0, 6.6, 5, 4.4, 0, 0, TAU); else { c.moveTo(-6.6, 3.6); c.quadraticCurveTo(0, 6, 6.6, 3.4); c.quadraticCurveTo(4, 10.5, 0, 10.4); c.quadraticCurveTo(-4.6, 10.4, -6.6, 3.6); } shape(c, '#150a10', 0.8); c.fillStyle = '#fff2dc'; if (drop) { c.fillRect(-2.6, 2.7, 2.3, 2.6); c.fillRect(0.4, 2.7, 2.3, 2.6); } else for (let i = -2; i < 2; i++) c.fillRect(i * 2.5 + 0.2, 5.2 - Math.abs(i + 0.5) * 0.4, 2, 2.3); }
    },
    // Snuff Beetle: a small bull with a candle snuffer on its nose
    charger(c, o) {
      const st = o.st, wind = st === 'wind', run = st === 'charge', rest = st === 'rest', p = o.n * (run ? 2.3 : wind ? 1.9 : 0.95), b = Math.sin(o.n * (run ? 2.3 : 0.95) * 2);
      c.scale(o.f, 1); c.translate(0, 14); if (o.ko) { c.translate(0, -12); c.scale(1, -1); c.translate(0, -4); }
      const X = wind ? 0.88 : run ? 1.18 : 1 - b * 0.04, Y = wind ? 1.12 : run ? 0.88 + b * 0.05 : rest ? 0.92 + b * 0.03 : 1 + b * 0.05;
      const step = (i, col) => { let x = i * 9, y = 0; if (run || o.ko) { x += Math.cos(p + i * 2) * 8; y = -Math.max(0, Math.sin(p + i * 2)) * 7; } else if (wind) { if (i === 1) { x += Math.cos(p) * 6; y = -Math.max(0, Math.sin(p)) * 6; } else x -= 3; } else if (rest) x += i * 5; else { x += Math.cos(p + i * 2) * 3.5; y = -Math.max(0, Math.sin(p + i * 2)) * 3; } limb(c, i * 7, -8, x, y - 2, -2, 2.6, col); oval(c, x + 1.6, y - 1.8, 3.8, 2.2, col, 0, 1); };
      step(0, '#2e221b'); c.save(); c.translate(wind ? -4 : 0, 0); c.rotate(wind ? -0.16 : run ? 0.1 : rest ? 0.05 : 0); c.scale(X, Y);
      c.beginPath(); c.moveTo(-19, -6); c.quadraticCurveTo(-20, -30, 1, -30); c.quadraticCurveTo(16, -29, 16, -6); c.quadraticCurveTo(0, -3, -19, -6); shape(c, run ? '#6b5140' : '#584536', 1.3);
      c.beginPath(); c.ellipse(-6, -23, 9, 3.4, -0.35, 0, TAU); c.fillStyle = 'rgba(255,230,190,.24)'; c.fill(); c.beginPath(); c.moveTo(-1, -30); c.quadraticCurveTo(-6, -17, -4, -5); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); circ(c, -12, -14, 2.2, '#41322a'); circ(c, 3, -20, 2, '#41322a');
      c.translate(0, rest ? 2 : 0); c.beginPath(); c.moveTo(18, -17); c.lineTo(32, -22); c.lineTo(32, -7); c.lineTo(18, -10); c.closePath(); shape(c, '#d3a94c', 1.2); rr(c, 30, -23.5, 4, 18, 1.5); shape(c, '#96732a', 1.2);
      oval(c, 13, -13, 8.4, 9, '#382a22', 0, 1.2);
      eye(c, 12.5, -16.5, 4.4, rest ? o.n * 0.12 : o.lx * o.f, o.ly, o.ko ? 'x' : rest ? '@' : '', rest ? 0.12 : 0.36, wind || run ? 0.5 : 0.25, '#2a1f19');
      if (o.ko || rest) tongue(c, 15, -7.4, (o.n % 2) * 2 - 1); else { c.fillStyle = '#fff2dc'; c.strokeStyle = INK; c.lineWidth = 1; if (wind || run) { rr(c, 9, -9.4, 9, 3.6, 1.2); c.fill(); c.stroke(); line(c, INK, 0.9, 12, -9.4, 12, -6); line(c, INK, 0.9, 15, -9.4, 15, -6); } else line(c, INK, 1.4, 10, -7, 14, -8, 18, -7); }
      c.restore(); if (wind) for (const i of [0, 1]) { const u = ((o.n + i * 3) % 6) / 6; circ(c, 20 + u * 12, -30 - u * 8, 3.6 * (1 - u) + 0.8, '#cbbfcf'); }
      step(-1, '#3f3027'); step(1, '#3f3027');
      if (rest && !o.ko) for (let i = 0; i < 3; i++) { const a = o.n * 0.5 + i * 2.1; circ(c, 13 + Math.cos(a) * 13, -34 + Math.sin(a) * 4, 2.1, '#ffe38a'); }
    }
  };
  const lean8 = a => Math.round(a / TAU * 8) / 8 * TAU;
  function foeCel(e, x, y, t, k, lx, ly) {
    const n = Math.floor(t * POSES), d = Math.hypot(lx - x, ly - y) || 1, L = lean8(Math.atan2(ly - y, lx - x)), hot = e.hot > 0;
    return cel(e, e.k, [n, e.st, e.face, L.toFixed(1), hot].join(), k, L, hot, a => {
      a.translate(0, -FOOT[e.k] * (BIG - 1)); a.scale(BIG * (hot ? 1.1 : 1), BIG * (hot ? 0.9 : 1)); CAST[e.k](a, { st: e.st, u: e.t, t, n, f: e.face, lx: (lx - x) / d, ly: (ly - y) / d, cool: e.cool, ko: false });
    });
  }
  /* lx, ly: where the flame is */
  function foe(c, e, x, y, t, k, lx, ly) {
    if (e.k === 'spider') { c.strokeStyle = 'rgba(220,210,230,.55)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(e.hx, e.hy - 200 * (e.open ? 1 : 0) - 8); c.lineTo(x + (e.st === 'wind' ? Math.sin(t * 60) * 2.5 : 0), y - 10); c.stroke(); }
    put(c, foeCel(e, x, y, t, k, lx, ly), x, y);
  }
  /* above the darkness: a faint shape, the warm edge (stronger near the flame), its eyes */
  function foeDark(c, e, x, y, t, k, lx, ly, reach) {
    const s = foeCel(e, x, y, t, k, lx, ly), near = lim(1.3 - Math.hypot(lx - x, ly - y) / reach, 0.16, 0.75);
    c.globalAlpha = 0.2; put(c, s, x, y); c.globalAlpha = near; put(c, s, x, y, 1); c.globalAlpha = 1; for (const [a, b] of s.eyes) circ(c, x + a, y + b, 1.7, '#ff4d6d');
  }
  function foeSigns(c, e, x, y, t) {               // a clear mark before it strikes
    if (e.st !== 'wind') return; const k = 1 + 0.15 * Math.sin(t * 30); c.save(); c.translate(x, y - e.r - (e.k === 'skull' ? 43 : 34)); c.scale(k, k); for (const [g, f] of [[2, '#2a0a10'], [0, '#ff6a4a']]) { c.fillStyle = f; rr(c, -2.5 - g, -10 - g, 5 + 2 * g, 12 + 2 * g, 2); c.fill(); rr(c, -2.5 - g, 5 - g, 5 + 2 * g, 5 + 2 * g, 2); c.fill(); } c.restore();
  }
  /* a beaten foe leaves the stage: each in its own silly way. f: { k, x, y, t, face } */
  function fallen(c, f, x, y, k, lx, ly) {
    const n = Math.floor(f.t * POSES), u = n / POSES, L = lean8(Math.atan2(ly - y, lx - x));
    const s = cel(f, 'fallen', n + '', k, L, f.t < 0.07, a => { a.scale(BIG, BIG); CAST[f.k](a, { st: 'ko', u, t: u, n: n + 1, f: f.face, lx: 0, ly: 0, cool: 0, ko: true }); });
    let r = 0, sx = 1, sy = 1; if (f.k === 'bat') r = Math.sin(u * 6) * 0.8; else if (f.k === 'spider') r = u * 9 * f.dir; else if (f.k === 'skull') { sx = sy = Math.max(0.15, 1 - u * 0.95); r = u * 13; } else { r = Math.sin(u * 16) * 0.12; if (u < 0.1) { sx = 1.3; sy = 0.7; } }
    c.save(); c.globalAlpha = lim((1.15 - f.t) * 5, 0, 1); c.translate(x, y); c.rotate(r); c.scale(sx, sy); put(c, s, 0, 0); c.restore();
  }

  Object.assign(Art, { candle, miniCandle, foe, foeDark, foeSigns, fallen, POSES, newPicture, ease: () => { MAXK = 1.3; }, celStats: () => ({ cels: cels.size, baked }),
    celCut: () => [...cels.values()].some(s => { const d = s.x.getImageData(0, 0, s.n, s.m).data; for (let i = 0; i < s.n; i++) if (d[i * 4 + 3] || d[((s.m - 1) * s.n + i) * 4 + 3]) return true; for (let j = 0; j < s.m; j++) if (d[j * s.n * 4 + 3] || d[(j * s.n + s.n - 1) * 4 + 3]) return true; return false; }) /* for the tests: does a character stick out of its cel? */ });
})();
