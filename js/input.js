/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Input — keyboard and touch, turned into what the game asks at every physics step:
 *   Input.x()  -1 / 0 / 1      walk          Input.y()  -1 (up) / 0 / 1 (down)   aim
 *   Input.fire(), Input.jump() held right now
 * plus one-shot events: Input.on('jump' | 'fire' | 'flare' | 'pause' | 'confirm' | 'blur', fn).
 *
 * Keys are read with event.code (same place on every keyboard layout, Greek included).
 * Escape is never used: browsers and portals keep it for leaving full screen.
 */
(function () {
  'use strict';
  const MAP = {
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    jump: ['Space'], fire: ['KeyJ'], flare: ['KeyK'], pause: ['KeyP'], confirm: ['Enter', 'NumpadEnter']
  };
  const NAME = {};
  for (const n in MAP) for (const c of MAP[n]) NAME[c] = n;
  const SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  const keys = {}, handlers = {};
  const pad = { x: 0, y: 0, id: null };             // on-screen direction pad
  const touches = new Map();                        // pointerId -> { on: button under the thumb, sticky: fire kept }
  const emit = n => { if (handlers[n]) handlers[n](); };
  const held = n => MAP[n].some(c => keys[c]);
  const touched = n => { for (const t of touches.values()) if (t.on === n || (n === 'fire' && t.sticky)) return true; return false; };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const n = NAME[e.code]; if (!n) return;
    if (Input.playing() && SCROLL.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    if (n !== 'confirm' && n !== 'pause') setTouch(false);
    if (n !== 'left' && n !== 'right' && n !== 'up' && n !== 'down') emit(n);
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { reset(); emit('blur'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { reset(); emit('blur'); } });

  function reset() {
    for (const k in keys) keys[k] = false;
    touches.clear(); pad.x = pad.y = 0; pad.id = null; paint();
  }

  /* ---------- touch ---------- */
  // The buttons hide when a key is pressed, and hidden buttons feel nothing: a finger anywhere brings them back.
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !Input.touchy) setTouch(true); }, true);
  let el = null;                                    // { layer, dpad, knob, buttons: { jump, fire, flare } }
  function setTouch(on) { document.body.classList.toggle('touch', on); Input.touchy = on; }

  function dirFrom(e) {
    const b = el.dpad.getBoundingClientRect(), R = b.width / 2;
    const dx = (e.clientX - b.left - R) / R, dy = (e.clientY - b.top - R) / R;
    if (Math.hypot(dx, dy) < 0.2) { pad.x = pad.y = 0; return; }
    // Eight sectors. Left and right are the widest, so running never slips into aiming by accident.
    const a = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI;
    pad.x = a < 66 ? Math.sign(dx) : 0;
    pad.y = a > 30 ? Math.sign(dy) : 0;
  }
  function buttonAt(e) {
    let best = null, bd = 1e9;
    for (const n in el.buttons) {
      const b = el.buttons[n].getBoundingClientRect(); if (!b.width) continue;
      const d = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) / (b.width / 2);
      if (d < 1.2 && d < bd) { bd = d; best = n; }  // a bit larger than it looks
    }
    return best;
  }
  function paint() {
    if (!el) return;
    el.dpad.dataset.x = pad.x; el.dpad.dataset.y = pad.y;
    for (const n in el.buttons) el.buttons[n].classList.toggle('on', touched(n));
  }
  function bindTouch(o) {
    el = o;
    const L = o.layer;
    L.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault(); setTouch(true);
      try { L.setPointerCapture(e.pointerId); } catch (_) { /* synthetic event */ }
      const b = L.getBoundingClientRect();
      if (e.clientX - b.left < b.width * 0.45) { if (pad.id === null) { pad.id = e.pointerId; dirFrom(e); } }
      else { const n = buttonAt(e); touches.set(e.pointerId, { on: n, sticky: n === 'fire' }); if (n) emit(n); }
      paint();
    });
    L.addEventListener('pointermove', e => {
      if (e.pointerId === pad.id) dirFrom(e);
      const t = touches.get(e.pointerId);
      // Slide the thumb from Fire onto Jump: you jump and keep firing.
      if (t) { const n = buttonAt(e); if (n !== t.on) { t.on = n; if (n && n !== 'flare') emit(n); } }
      paint();
    });
    const end = e => {
      if (e.pointerId === pad.id) { pad.id = null; pad.x = pad.y = 0; }
      touches.delete(e.pointerId); paint();
    };
    L.addEventListener('pointerup', end); L.addEventListener('pointercancel', end);
    for (const n of ['contextmenu', 'touchstart']) L.addEventListener(n, e => { if (Input.playing()) e.preventDefault(); }, { passive: false });
    let coarse = false; try { coarse = matchMedia('(pointer:coarse)').matches; } catch (e) { /* old browser */ }
    setTouch(coarse);
  }

  const Input = window.Input = {
    touchy: false,
    playing: () => false,                           // the game replaces this
    x: () => Math.sign((held('right') ? 1 : 0) - (held('left') ? 1 : 0) + pad.x),
    y: () => Math.sign((held('down') ? 1 : 0) - (held('up') ? 1 : 0) + pad.y),
    fire: () => held('fire') || touched('fire'),
    jump: () => held('jump') || touched('jump'),
    on(n, f) { handlers[n] = f; },
    reset, bindTouch
  };
})();
