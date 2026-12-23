/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Black water — the flooded part of the catacomb. Coffins float on it and sink while Candle stands on them.
 * Falling in costs one wax and brings him back to the last safe floor, like any pit. Nothing here is random for the player.
 *
 *   L.water  [{ x0, x1, row, rafts: [x, ...] }]   the surface lies a little under the floor level `row`; rafts: middles of the coffins, in tiles
 */
'use strict';
const RAFT = {
  half: 70,             // px from the middle to where his foot still holds
  deep: 20,             // px from the floor level down to the surface
  lid: 17,              // px the lid lies above the water when nobody stands on it
  start: 4, more: 11,   // px/s when he lands on it, and px/s² on top of that: about 1.8 s until the water has him
  under: 8,             // px below the surface where that happens
  rise: 42              // px/s back up when he is gone
};
let rafts = [], ripples = [];

const waterAt = x => { for (const w of L.water || []) if (x > w.x0 * T && x < (w.x1 + 1) * T) return w; return null; };
const surface = w => w.row * T + RAFT.deep;
function setWater() {
  ripples = []; rafts = (L.water || []).flatMap(w => w.rafts.map(c => { const top = surface(w) - RAFT.lid; return { x: c * T, y: top, px: c * T, py: top, top, wet: surface(w), v: 0, a: 0, on: false }; }));
}
/* the coffin whose lid lies between two heights under a foot, if any */
function raftUnder(x, y0, y1, w = RAFT.half) { for (const r of rafts) if (Math.abs(x - r.x) < w && y0 <= r.y + 1.5 && y1 >= r.y) return r; return null; }
function moveWater(dt) {
  for (const q of ripples) q.t += dt; ripples = ripples.filter(q => q.t < 1.1);
  for (const r of rafts) {
    r.on = P.raft === r;
    if (r.on) {
      r.v += RAFT.more * dt; r.y += r.v * dt; const k = (r.y - r.top) / (RAFT.lid + RAFT.under);
      if (Math.random() < dt * (4 + 34 * k)) part(r.x + (Math.random() < 0.5 ? -1 : 1) * rnd(40, 76), r.wet - 1, rnd(-14, 14), rnd(-46, -16), rnd(0.25, 0.5), 'rgba(170,215,225,.8)', rnd(1.6, 3.2));
      if (Math.floor(r.v * 0.7) !== Math.floor((r.v - RAFT.more * dt) * 0.7)) { ripple(r.x, 78); snd(rnd(150, 210) + 160 * k, 0.12, 'sine', 0.035, 90); }     // it gurgles, faster and higher
      if (r.y > r.wet + RAFT.under) { P.raft = null; P.ground = false; P.coy = 0; }
    } else { r.v = RAFT.start; r.y += lim(r.top - r.y, -RAFT.rise * dt, RAFT.rise * dt); }
    r.a += ((r.on ? lim((P.x - r.x) / 70, -1, 1) * 0.045 : Math.sin(now * 0.9 + r.x) * 0.012) - r.a) * Math.min(1, dt * 6);
  }
}
function ripple(x, w) { if (ripples.length < 24) ripples.push({ x, w, t: 0 }); }
function splash(x, w, big) {
  ripple(x, 10); ripple(x, big ? 30 : 4); const y = surface(w);
  for (let i = 0; i < (big ? 26 : 6); i++) part(x + rnd(-12, 12), y - 2, rnd(-110, 110) * (big ? 1 : 0.5), rnd(-300, -70) * (big ? 1 : 0.5), rnd(0.3, 0.7), i % 3 ? 'rgba(150,200,215,.85)' : '#dfeef2', rnd(2, 4.5), 900);
  if (big) { puff(x, y - 14, '#c8ccd4', 14, 80); snd(240, 0.35, 'sine', 0.09, 60); Sound.hiss(0.45, 0.16, 700); }     // the flame hisses out
}

/* ---------- drawing ---------- */
function drawRafts(c, seen, a) { for (const r of rafts) if (seen(r.x, 90)) Art.raft(c, r.x, mix(r.py, r.y, a), r.a, r.on); }     // under the darkness
function drawRaftSigns(c, seen, a) {               // above it: the edge he can stand on; it turns red before the water takes it
  for (const r of rafts) if (seen(r.x, 90)) { const y = mix(r.py, r.y, a), k = lim((r.y - r.top) / (RAFT.lid + RAFT.under), 0, 1), hot = r.on && k > 0.45; c.fillStyle = hot ? `rgba(255,${150 - 90 * k | 0},80,${0.45 + 0.35 * Math.sin(now * 20)})` : 'rgba(215,160,100,.34)'; c.save(); c.translate(r.x, y); c.rotate(r.a); c.fillRect(-68, 0, 134, hot ? 3 : 2); c.restore(); }
}
/* the water itself, over the finished picture: what stands above it, upside down, in strips that sway. One small copy for each picture */
const wc = document.createElement('canvas'), wx = wc.getContext('2d'), BAND = 6;
function drawWater(c, cx, cy) {
  for (const w of L.water || []) {
    const y = surface(w) - cy, x0 = Math.max(0, w.x0 * T - cx), x1 = Math.min(VW, (w.x1 + 1) * T - cx); if (x1 <= x0 || y >= VIEW_H || y < 20) continue;
    const W = x1 - x0, H = Math.min(VIEW_H - y + 8, y - 4, 150), k = px(), n = Math.ceil(H / BAND), cw = Math.ceil(VW / 2), ch = 75; if (wc.width !== cw || wc.height !== ch) { wc.width = cw; wc.height = ch; }
    wx.globalCompositeOperation = 'copy'; wx.drawImage(cv, Math.round(dpr * OX) + x0 * k, Math.round(dpr * OY) + (y - H) * k, W * k, H * k, 0, 0, W / 2, H / 2);
    c.save(); c.beginPath(); c.rect(x0, y, W, VIEW_H - y + 30); c.clip(); c.fillStyle = '#04070c'; c.fillRect(x0, y, W, VIEW_H - y + 30);
    for (let i = 0; i < n; i++) {
      const u = i * BAND, h = Math.min(BAND, H - u); if (h <= 0) break;
      c.globalAlpha = 0.66 * (1 - 0.75 * u / H); c.drawImage(wc, 0, (H - u - h) / 2, W / 2, h / 2, x0 + Math.sin(now * 2.1 + i * 0.75) * (0.8 + i * 0.16) + Math.sin(now * 3.7 + i * 2.1) * 0.7, y + u, W, h + 0.6);
    }
    c.globalAlpha = 1; const g = c.createLinearGradient(0, y, 0, y + 150); g.addColorStop(0, 'rgba(46,92,112,.26)'); g.addColorStop(1, 'rgba(3,8,14,.72)'); c.fillStyle = g; c.fillRect(x0, y, W, VIEW_H - y + 30);
    c.fillStyle = 'rgba(180,220,232,.34)'; c.fillRect(x0, y, W, 1.6);
    // glints of his flame, and rings
    c.fillStyle = 'rgba(255,190,90,.5)'; const hx = P.x - cx; if (P.warp <= 0) for (let i = 0; i < 5; i++) { const d = (i - 2) * 46 + Math.sin(now * 1.3 + i * 2) * 14, s = 34 - Math.abs(i - 2) * 9 + Math.sin(now * 3 + i) * 6; c.fillRect(hx + d - s / 2, y + (i % 2) * 5, s, 1.6); }
    for (const q of ripples) if (q.x > w.x0 * T && q.x < (w.x1 + 1) * T) { const u = q.t / 1.1, r = q.w + u * 60; c.fillStyle = `rgba(200,232,240,${0.6 * (1 - u)})`; for (const s of [-1, 1]) c.fillRect(q.x - cx + s * r - 9, y + 1 + u * 4, 18, 1.8); }
    c.restore();
  }
}
