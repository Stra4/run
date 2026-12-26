/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* What is kept between visits, besides the settings:
 *   mark     one bookmark: the last torch lit, with everything he had there. Closing the game costs only the way since that torch.
 *            Defeats and time go on being written into it, so closing the game never wipes a defeat away
 *            Hard mode has a bookmark, flames and times of its own (js/hard.js)
 *   flames   the best result of each stage, 1 to 3:  1 the stage is finished · 2 most candles freed · 3 all of them, and his own flame never went out
 */
'use strict';
let marked = false;                                // does the bookmark belong to the run that is being played?

/* things that do not come back once taken are remembered by kind and tile: this survives small changes in a stage */
const tagOf = (k, c, r) => `${k}${c},${r}`, tagAt = (k, o) => tagOf(k, Math.round(o.x / T - 0.5), Math.round(o.y / T));
function goneNow() {
  const here = new Set([...urns.filter(u => u.hp > 0).map(u => tagAt('urn', u)), ...cages.map(q => tagAt('cage', q)), ...picks.filter(q => q.rest).map(q => tagAt(q.k, q))]);
  return [...L.urns.map(q => tagOf('urn', q[0], q[1])), ...L.cages.map(q => tagOf('cage', q[0], q[1])), ...L.relics.map(q => tagOf(...q))].filter(t => !here.has(t));
}
function setMark(torch) {                          // a torch has just been lit
  marked = true;
  Save.set(markKey(), { stage, torch, t: runT, deaths: score.deaths, part: score.part, flares: P.flares, weapon: P.weapon, ammo: P.ammo, pals: pals.length, gone: goneNow(), missed: foes.filter(e => e.x0 <= P.check.x && !e.small).length });
}
function noteMark() { const m = Save.get(markKey()); if (marked && m && m.stage === stage) Save.set(markKey(), { ...m, t: runT, deaths: score.deaths }); }
function markNext() {                              // a stage is finished: the bookmark waits at the start of the next one
  Save.set(markKey(), stage + 1 < LEVELS.length ? { stage: stage + 1, torch: 0, t: 0, deaths: 0, part: false, flares: Math.max(FEEL.flares, P.flares), weapon: P.weapon, ammo: P.ammo, pals: pals.length, gone: [], missed: 0 } : null);
  marked = false;
}
/* the bookmark, or null if there is none or it makes no sense (an old or broken save) */
function readMark() {
  const m = Save.get(markKey()), n = (v, a, b) => Number.isFinite(v) ? lim(v, a, b) : a; if (!m || typeof m !== 'object' || !LEVELS[m.stage]) return null;
  const l = LEVELS[m.stage]; if (m.torch !== 0 && !l.torches.some(q => q[0] === m.torch)) return null;
  const relic = ['triple', 'pierce', 'bounce', 'blaze'].includes(m.weapon) && m.ammo > 0;
  return { stage: +m.stage, torch: m.torch, t: n(m.t, 0, 1e6), deaths: Math.floor(n(m.deaths, 0, 1e4)), part: !!m.part, flares: Math.floor(n(m.flares, 5, 999)), weapon: relic ? m.weapon : null, ammo: relic ? Math.floor(n(m.ammo, 1, 9999)) : 0, pals: Math.floor(n(m.pals, 0, 2)), gone: Array.isArray(m.gone) ? m.gone : [], missed: Math.floor(n(m.missed, 0, 999)) };
}
function goOn() {                                  // back to the bookmark
  const m = readMark(); if (!m) return false;
  newGame(m.stage, null, m.torch); marked = true;
  P.flares = m.flares; P.weapon = m.weapon; P.ammo = m.ammo; setPals(m.pals); P.check.pals = m.pals;
  runT = m.t; Object.assign(score, { deaths: m.deaths, part: m.part, missed: m.missed });
  const left = k => o => !m.gone.includes(tagAt(k || o.k, o)) || o.x > P.x;      // what stands ahead of the torch is back, like after a defeat
  urns = urns.filter(left('urn')); cages = cages.filter(left('cage')); picks = picks.filter(left()); return true;
}

/* ---------- flames ---------- */
const MOST = n => Math.floor(n / 2) + 1;           // candles for the second flame
const flamesFor = (freed, all, deaths) => freed >= all && !deaths ? 3 : freed >= MOST(all) ? 2 : 1;
const bestFlames = i => { const v = Save.get('flames')[keyOf(LEVELS[i].id)]; return Number.isInteger(v) ? lim(v, 0, 3) : 0; };
function keepFlames(n) { if (n > bestFlames(stage)) Save.set('flames', { ...Save.get('flames'), [keyOf(L.id)]: n }); }
const flameRow = n => `<span class="fl${hard ? ' cold' : ''}" aria-hidden="true">${[1, 2, 3].map(i => `<svg viewBox="0 0 12 20" class="${i <= n ? 'on' : ''}"><ellipse cx="6" cy="10" rx="5.4" ry="9.4"/><ellipse cx="6" cy="13" rx="2.6" ry="5"/></svg>`).join('')}</span>`;

/* the candle of the result: its flames light up one after another */
const RANK = { first: 0.45, step: 0.5 }; let rank = null;     // { n, t }
function moveRank(dt) {
  if (!rank) return; const was = rank.t; rank.t += dt;
  for (let i = 0; i < rank.n; i++) { const at = RANK.first + i * RANK.step; if (was < at && rank.t >= at) { snd(440 * (1 + i * 0.25), 0.4, 'triangle', 0.06, 880 * (1 + i * 0.25)); Sound.hiss(0.25, 0.06, 1800); } }
}
function drawRank() {
  const c = document.getElementById('rank'); if (!c || !rank) return;
  const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (!w) return;
  if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  const x = c.getContext('2d'), s = h / 100 * k; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(s, 0, 0, s, c.width / 2, 0);
  Art.rank(x, 0, 94, [0, 1, 2].map(i => i < rank.n ? lim((rank.t - RANK.first - i * RANK.step) / 0.25, 0, 1) : 0), now, hard);
}
