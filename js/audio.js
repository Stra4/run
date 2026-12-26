/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Sound — tiny synthesized sound effects (no audio files, nothing borrowed).
 *
 * Two separate "off" switches:
 *   - muted:  the player's own setting (saved).
 *   - paused: forced silence while an ad plays (pauseAll / resumeAll, for the CrazyGames build later).
 * Sound is heard only when neither is on.
 */
(function () {
  'use strict';
  var ac = null, muted = false, paused = false;

  function init() {
    if (ac) { if (ac.state !== 'running' && ac.state !== 'closed' && !paused) ac.resume().catch(function () {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
  }

  /* a short tone that slides from freq to `to` (default: half of freq) */
  function play(freq, dur, type, vol, to) {
    if (!ac || muted || paused) return;
    try {
      var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, to || freq * 0.5), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  /* ---------- Music: written in numbers, played live ----------
   * Every place and every boss has a theme of its own. The game calls Sound.music.set({ theme, combat, danger, fury, on }) every frame.
   *   combat: drums and running notes come in. danger 0..1 (1 = almost no wax left): faster, brighter, a heartbeat. fury: the second half of a boss.
   * A theme:
   *   root, scale     notes are steps of the scale: 0 is the root, 7 its octave, -1 the step below; a half (6.5) is that step a semitone higher
   *   bpm, bar        bar: how many sixteenths it has (12 is a waltz)
   *   prog            a chord for each bar: its lowest step, or the three steps themselves
   *   mel             the tune, one text for each bar: "step:length" in sixteenths, "-:4" is a rest
   *   voice           how it sounds: tune, pad, low (bass), run (the running notes of a fight), cut (how bright, in Hz)
   *   low, drums      patterns, one letter for each sixteenth. k drum, s snare, h hat, w wood; always: they do not wait for a fight
   *   vol             how loud beside the others (1 if left out)
   *   quick           starts at once (a boss, the chase). The others melt into each other
   */
  var MINOR = [0, 2, 3, 5, 7, 8, 10], PHRYG = [0, 1, 3, 5, 7, 8, 10], V = [4, 6.5, 8];
  var THEMES = {
    // the theme of the Crypt in Candle Crypt, and a tune for an organ with nobody to play it
    chapel: { root: 45, scale: MINOR, bpm: 70, bar: 16, cut: 700, prog: [0, 5, 3, 4, 0, 5, 3, 4], pad: 'pluck', tune: 'organ', run: 'triangle', runs: [0, 2, 4, 7, 4, 2, 0, 4],
      mel: ['', '', '', '', '4:8 3:4 2:4', '2:8 0:8', '5:8 4:4 3:4', '4:8 1:8'], low: 'x.......x.......', k: 'x.......x.......', s: '....x.......x...', h: '.x.x.x.x.x.x.x.x' },
    // a slow waltz of a music box, over nothing
    galleries: { root: 50, scale: MINOR, bpm: 88, bar: 12, cut: 1150, prog: [0, 5, 2, 6, 0, 3, V, 0], pad: 'waltz', tune: 'box', run: 'triangle', runs: [0, 2, 4, 7, 4, 2],
      mel: ['4:8 2:4', '5:8 7:4', '6:8 4:4', '3:8 1:4', '2:8 0:4', '5:8 3:4', '1:8 -0.5:4', '0:12'], low: 'x...........', k: 'x.......x...', s: '....x.......', h: '..x...x...x.' },
    // monks under the floor, and something dry that rolls
    catacomb: { root: 43, scale: PHRYG, bpm: 62, bar: 16, vol: 0.72, cut: 560, prog: [0, 1, 0, 6, 0, 5, 3, 1], pad: 'choir', tune: 'chant', run: 'square', runs: [0, 1, 0, 4, 2, 1, 0, -3],
      mel: ['0:8 1:4 0:4', '3:8 1:8', '4:8 3:4 2:4', '1:8 -1:8', '2:8 4:8', '5:8 4:4 2:4', '3:8 2:4 0:4', '1:12 3:4'], low: 'x.........x.....', k: 'x.....x.x.......', s: '............x...', h: '..x...x...x...x.', w: '......w.......ww................' },
    // bells that sank, and drops
    flooded: { root: 40, scale: MINOR, bpm: 58, bar: 16, vol: 0.78, cut: 1600, prog: [0, 0, 5, 5, 3, 3, 4, 4], pad: 'deep', tune: 'bell', run: 'sine', runs: [0, 4, 7, 9, 7, 4, 2, 4], drops: true,
      mel: ['4:8 7:8', '6:16', '9:8 7:8', '4:16', '5:8 7:8', '3:16', '6:8 8:8', '4:16'], low: 'x...............', k: 'x.........x.....', s: '........x.......', h: '..x...x...x...x.' },
    // the Caverns of Candle Crypt, slow and warm, and somebody who plays on hollow roots
    caverns: { root: 50, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 76, bar: 16, vol: 0.9, cut: 800, prog: [0, 3, 4, 0, 0, 3, 6, 0], pad: 'pluck', tune: 'hollow', run: 'triangle', runs: [0, 4, 2, 7, 5, 4, 2, 1],
      mel: ['0:3 2:3 4:6 5:4', '7:6 5:6 4:4', '8:3 7:3 5:6 4:4', '4:10 -:6', '0:3 2:3 4:6 7:4', '9:6 7:6 5:4', '6:3 5:3 3:6 1:4', '0:10 -:6'], low: 'x.....x...x.....', k: 'x.....x...x.....', s: '....x.......x..x', h: '..x...x...x...x.', w: 'w..w....w.w.....w..w..w.....w...' },
    // a music box somebody left in the web, and something with many feet
    nest: { root: 47, scale: [0, 1, 3, 5, 7, 8, 11], bpm: 72, bar: 16, vol: 0.85, cut: 900, prog: [0, 0, 5, 1, 0, 3, 1, 0], pad: 'deep', tune: 'box', run: 'sine', runs: [0, 1, 4, 1, 7, 4, 1, -1],
      mel: ['4:6 3:2 4:8', '7:4 6:4 4:8', '5:6 4:2 2:8', '1:12 -:4', '4:6 3:2 4:4 7:4', '8:6 7:2 5:8', '3:4 1:4 -1:8', '0:12 -:4'], low: 'x.........x.....', k: 'x.......x.x.....', s: '....x.......x...', h: 'x.xx..x.x.xx..x.', w: '..w.ww......w...w.ww....w.w.....' },
    // run
    chase: { root: 45, scale: MINOR, bpm: 138, bar: 16, vol: 0.85, cut: 1500, prog: [0, 0, 5, V, 0, 3, 5, V], pad: 'choir', tune: 'horn', run: 'triangle', runs: [0, 2, 4, 2, 7, 4, 2, 4], quick: true, always: true,
      mel: ['7:16', '8:8 7:8', '9:16', '8:8 6.5:8', '7:8 9:8', '10:12 9:4', '9:8 7:8', '6.5:8 8:8'], low: 'x.x.x.o.x.x.x.o.', k: 'x...x...x...x...', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.x.' },
    // the quiet before him: his own four notes, on a far bell
    hall: { root: 38, scale: MINOR, bpm: 54, bar: 16, cut: 520, prog: [0, 0, 1, V], pad: 'choir', tune: 'far', run: 'triangle', runs: [0, 2, 4, 2, 0, 2, 4, 2],
      mel: ['0:16', '2:16', '1:16', '-0.5:16'], low: 'x...............', k: 'x..x............', s: '................', h: '................', always: true },
    // on tiptoe, with a cap in its hand
    snuffer: { root: 48, scale: MINOR, bpm: 108, bar: 16, cut: 1250, prog: [0, 0, 3, V, 0, 5, V, 0], pad: 'tiptoe', tune: 'sneak', run: 'triangle', runs: [0, 2, 4, 2, 0, 2, 4, 6], quick: true, always: true,
      mel: ['0:4 2:4 4:4 2:4', '5:2 4:6 2:4 -:4', '3:4 5:4 7:4 5:4', '6.5:4 4:4 1:4 -0.5:4', '0:4 2:4 4:4 7:4', '9:2 7:6 5:4 -:4', '6.5:2 8:2 6.5:4 4:4 1:4', '0:4 -:4 0:2 -:6'],
      low: 'x.......o.......', k: 'x.......x.....x.', s: '............x...', h: '..x...x...x...x.', w: '....w..w....w.w.' },
    // the music box again, much too fast, and all her feet
    brood: { root: 47, scale: [0, 1, 3, 5, 7, 8, 11], bpm: 132, bar: 16, vol: 0.86, cut: 1250, prog: [0, 0, 5, 1, 0, 3, 1, 4], pad: 'choir', tune: 'horn', run: 'triangle', runs: [0, 1, 4, 1, 7, 4, 1, -1], quick: true, always: true,
      mel: ['4:4 3:4 4:8', '7:6 6:2 4:8', '5:4 4:4 2:8', '1:8 2:4 1:4', '4:4 3:4 4:4 7:4', '8:6 7:2 5:8', '3:4 1:4 -1:4 1:4', '6:8 4:8'], low: 'x..x..x.o..x..x.', k: 'x...x...x...x.x.', s: '....x.......x..x', h: 'x.xxx.xxx.xxx.xx', w: '..w..w....w..w..' },
    // something heavy that hops: one, and one, and two
    blob: { root: 43, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 116, bar: 12, vol: 0.92, cut: 1000, prog: [0, 0, 3, 4, 0, 6, 3, 4], pad: 'waltz', tune: 'hollow', run: 'triangle', runs: [0, 2, 4, 7, 4, 2], quick: true, always: true,
      mel: ['0:4 0:2 2:6', '4:4 2:2 0:6', '3:4 5:2 7:6', '4:6 1:6', '7:4 7:2 9:6', '6:4 8:2 6:6', '5:4 3:2 5:6', '4:4 1:2 -1:6'], low: 'x...x.o.....', k: 'x.....x.....', s: '......x...x.', h: 'x.x.x.x.x.x.', w: '..w.......w.' },
    // a march of stone
    warden: { root: 38, scale: MINOR, bpm: 84, bar: 16, vol: 0.88, cut: 1150, prog: [0, 0, 5, V, 0, 3, 5, V], pad: 'choir', tune: 'horn', run: 'square', runs: [0, 4, 7, 4, 2, 4, 7, 4], quick: true, always: true,
      mel: ['0:4 2:4 1:4 -0.5:4', '0:12 -:4', '2:4 5:4 4:4 2:4', '4:8 -0.5:8', '0:4 2:4 1:4 -0.5:4', '3:8 5:8', '7:4 5:4 2:8', '4:8 1:4 -0.5:4'], low: 'x..xx...x..xx...', k: 'x.......x.....x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' }
  };
  Object.keys(THEMES).forEach(function (k) {         // the tunes, from text to [start, step, length]
    var th = THEMES[k]; th.name = k; th.notes = th.mel.map(function (b) { var at = 0; return !b ? [] : b.split(' ').map(function (q) { var p = q.split(':'), n = [at, p[0] === '-' ? null : +p[0], +p[1]]; at += n[2]; return n; }); });
  });
  var M = { st: { theme: 'chapel', combat: false, fury: false, danger: 0, on: false }, master: null, deck: null, name: '', want: '', since: 0, next: 0, step: 0, timer: null, vol: 0, hot: 0 };
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function deg(th, d) { var n = th.scale.length, q = Math.floor(d), o = Math.floor(q / n); return th.root + th.scale[((q % n) + n) % n] + (d - q ? 1 : 0) + 12 * o; }
  function chordOf(th, b) { var c = th.prog[b]; return typeof c === 'number' ? [c, c + 2, c + 4] : c; }
  function tone(type, f, t, dur, vol, dest, glide) {  // struck: loud at once, then fading
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  function held(type, f, t, dur, vol, dest) {         // blown: swells, stays, lets go
    var o = ac.createOscillator(), g = ac.createGain(), up = Math.min(0.35, dur * 0.25), off = Math.min(0.3, dur * 0.25);
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + up); g.gain.setValueAtTime(vol, t + dur - off * 0.4); g.gain.linearRampToValueAtTime(0, t + dur + off * 0.6);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + off);
  }
  function bell(f, t, dur, vol, dest) { tone('sine', f, t, dur, vol, dest); tone('sine', f * 2.76, t, dur * 0.45, vol * 0.3, dest); tone('sine', f * 5.4, t, dur * 0.18, vol * 0.1, dest); }
  var noiseBuf = null;
  function noise(t, dur, vol, hp, dest) {
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.02);
  }
  /* the chord of a bar */
  var PADS = {
    pluck: function (m, i, t, bar, six, F) { tone('sawtooth', hz(m + 12), t, bar, 0.045, F); tone('sawtooth', hz(m + 12) * 1.004, t, bar, 0.035, F); },
    waltz: function (m, i, t, bar, six, F) { held('triangle', hz(m + 12), t, bar, 0.022, F); for (var q = 4; q < 12; q += 4) tone('triangle', hz(m + 12), t + six * q, six * 3.4, 0.05, F); },
    choir: function (m, i, t, bar, six, F) { held('sawtooth', hz(m + 12), t, bar, 0.026, F); held('sawtooth', hz(m + 12) * 1.006, t, bar, 0.022, F); },
    deep: function (m, i, t, bar, six, F) { held('sine', hz(m + 12), t, bar, 0.05, F); held('triangle', hz(m + 12) * 1.005, t, bar, 0.03, F); },
    tiptoe: function (m, i, t, bar, six, F) { for (var q = 4; q < 16; q += 8) tone('triangle', hz(m + 12), t + six * q, six * 1.7, 0.06, F); }
  };
  /* the tune: m is the note, d its length */
  var TUNES = {
    organ: function (m, t, d, F) { held('triangle', hz(m + 12), t, d, 0.075, F); held('sine', hz(m + 24), t, d, 0.03, F); },
    box: function (m, t, d, F) { tone('sine', hz(m + 24), t, d * 1.5 + 0.4, 0.085, F); tone('triangle', hz(m + 12), t, d + 0.2, 0.06, F); tone('sine', hz(m + 36), t, 0.3, 0.02, F); },
    chant: function (m, t, d, F) { held('triangle', hz(m + 12), t, d, 0.1, F); held('sawtooth', hz(m), t, d, 0.05, F); },
    bell: function (m, t, d, F, six) { for (var e = 0; e < 3; e++) bell(hz(m + 24), t + e * six * 3, 1.9, 0.085 * [1, 0.36, 0.14][e], F); },
    hollow: function (m, t, d, F) { tone('sine', hz(m + 12), t, Math.min(1.1, d + 0.25), 0.15, F); tone('sine', hz(m + 12) * 3.98, t, 0.09, 0.05, F); tone('triangle', hz(m), t, 0.5, 0.05, F); },
    far: function (m, t, d, F) { bell(hz(m + 24), t, 3.4, 0.09, F); tone('sine', hz(m + 12), t, 3.8, 0.09, F); },
    horn: function (m, t, d, F) { held('sawtooth', hz(m + 12), t, d, 0.055, F); held('sawtooth', hz(m + 12) * 1.005, t, d, 0.04, F); held('triangle', hz(m), t, d, 0.07, F); },
    sneak: function (m, t, d, F) { tone('square', hz(m + 12), t, Math.min(d, 0.3), 0.05, F); tone('triangle', hz(m + 12), t, Math.min(d, 0.36), 0.095, F); }
  };
  function deckFor(th, soft) {                       // each theme on a desk of its own, so that one fades out while the next comes in
    var t = ac.currentTime, v = th.vol || 1, d = { g: ac.createGain(), f: ac.createBiquadFilter() }; d.f.type = 'lowpass'; d.f.frequency.value = th.cut; d.f.Q.value = 0.7; d.f.connect(d.g); d.g.connect(M.master);
    d.g.gain.setValueAtTime(soft ? 0 : v, t); if (soft) d.g.gain.linearRampToValueAtTime(v, t + 0.9); return d;
  }
  function setupMusic() {
    if (M.master || !ac) return;
    M.master = ac.createGain(); M.master.gain.value = 0; M.master.connect(ac.destination); M.timer = setInterval(schedule, 50);
  }
  function schedule() {
    if (!ac || !M.master) return;
    var st = M.st, now = ac.currentTime, want = THEMES[st.theme] ? st.theme : 'chapel', old = M.deck;
    if (want !== M.want) { M.want = want; M.since = now; }
    if (want !== M.name && (!old || THEMES[want].quick || now - M.since > 0.7)) {          // a place has to stay for a moment before its music comes
      if (old) { old.g.gain.cancelScheduledValues(now); old.g.gain.setTargetAtTime(0, now, THEMES[want].quick ? 0.05 : 0.28); setTimeout(function () { old.g.disconnect(); }, 2500); }
      M.deck = deckFor(THEMES[want], old && !THEMES[want].quick); M.name = want; M.step = 0; M.next = now + 0.06;
    }
    var th = THEMES[M.name], F = M.deck.f, G = M.deck.g, target = (st.on && !muted && !paused) ? 0.32 : 0;
    M.vol += (target - M.vol) * 0.15; M.master.gain.setTargetAtTime(M.vol, now, 0.1);
    var dz = Math.max(0, Math.min(1, st.danger)), bpm = th.bpm * (1 + 0.24 * dz) + (st.fury ? 12 : 0), six = 60 / bpm / 4; if (st.combat) M.hot = now + 2.4;          // a fight rings on for a moment
    var fight = now < M.hot || st.fury, beats = fight || th.always;
    F.frequency.setTargetAtTime(th.cut + 1500 * dz + (fight ? 400 : 0) + (st.fury ? 500 : 0), now, 0.3);
    if (M.next < now - 0.2) M.next = now + 0.05;
    while (M.next < now + 0.15) {
      var t = M.next, n = th.bar, beat = M.step % n, all = Math.floor(M.step / n), b = all % th.prog.length, ch = chordOf(th, b), on = function (p) { return p && p[M.step % p.length]; };
      if (beat === 0) for (var i = 0; i < 3; i++) PADS[th.pad](deg(th, ch[i]), i, t, six * n, six, F);
      var lo = on(th.low); if (lo && lo !== '.') { var m = deg(th, lo === 'o' ? ch[2] : ch[0]) - (th.root > 42 ? 12 : 0); tone('triangle', hz(m), t, six * (th.pad === 'tiptoe' ? 2 : 3.5), th.always ? 0.24 : 0.2, F); if (th.quick && th.pad !== 'tiptoe') tone('sawtooth', hz(m + 12), t, six * 1.8, 0.07, F); }
      for (var q = 0; q < th.notes[b].length; q++) { var nt = th.notes[b][q]; if (nt[0] === beat && nt[1] !== null) TUNES[th.tune](deg(th, nt[1]), t, nt[2] * six, F, six); }
      if ((fight || (dz > 0.4 && !th.always)) && beat % 2 === 0) tone(th.run, hz(deg(th, ch[0] + th.runs[(beat / 2) % th.runs.length]) + (th.root < 44 ? 24 : 12)), t, six * 1.6, (th.run === 'square' ? 0.026 : 0.05) + 0.02 * dz, F);
      if (beats) {                             // drums
        if (on(th.k) === 'x') tone('sine', 110, t, 0.28, th.name === 'hall' ? 0.2 : 0.5, G, 42);
        if (on(th.s) === 'x') noise(t, 0.16, 0.12, 1200, G);
        if (on(th.h) === 'x') noise(t, 0.04, 0.05 + 0.03 * dz, 7000, G);
      }
      if (on(th.w) === 'w' && (!th.always || beats)) { tone('triangle', 980, t, 0.05, 0.09, G, 760); noise(t, 0.03, 0.05, 2600, G); }     // wood, or bone
      if (th.drops) { if (M.step % 23 === 5) tone('sine', 760, t, 0.09, 0.05, G, 1500); if (M.step % 37 === 20) tone('sine', 1020, t, 0.08, 0.035, G, 1900); }
      if (dz > 0.55 && (beat === 0 || beat === 3 || beat === 8 || beat === 11)) tone('sine', 62, t, 0.18, 0.35 * dz, G, 40); // heartbeat
      M.next += six; M.step++;
    }
  }

  window.Sound = {
    music: {
      set: function (o) { for (var k in o) M.st[k] = o[k]; if (M.st.on && ac) setupMusic(); },
      get now() { return M.name; }, themes: THEMES, chord: chordOf, note: deg
    },
    init: init,
    play: play,
    /* a short burst of filtered noise (the flare's flash) */
    hiss: function (dur, vol, hp) {
      if (!ac || muted || paused) return;
      try { noise(ac.currentTime, Math.min(0.5, dur), vol, hp || 1000, ac.destination); } catch (e) { /* ignore */ }
    },
    load: function () { muted = !!(window.Save && Save.getSetting('muted')); },
    get muted() { return muted; },
    setMuted: function (m) { muted = !!m; if (window.Save) Save.setSetting('muted', muted); },
    pauseAll: function () { paused = true; if (ac && ac.state === 'running') ac.suspend().catch(function () {}); },
    resumeAll: function () { paused = false; if (ac && ac.state === 'suspended') ac.resume().catch(function () {}); }
  };
})();
