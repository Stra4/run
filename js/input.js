/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Input — keyboard, touch and gamepad, turned into what the game asks at every physics step:
 *   Input.x()  -1 / 0 / 1      walk          Input.y()  -1 (up) / 0 / 1 (down)   aim
 *   Input.fire(), Input.jump() held right now
 * plus one-shot events: Input.on('jump' | 'fire' | 'flare' | 'pause' | 'confirm' | 'blur' | 'back' | 'any' | 'move', fn).
 * In menus 'move' (dx, dy) carries the focus to another button, with arrow keys, stick or cross.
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
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  const keys = {}, handlers = {};
  const pad = { x: 0, y: 0, id: null };             // on-screen direction pad
  const touches = new Map();                        // pointerId -> { on: button under the thumb, sticky: fire kept }
  const emit = (n, a, b) => { if (handlers[n]) handlers[n](a, b); };
  const gp = { x: 0, y: 0, fire: false, jump: false, was: [], dir: '', next: 0, id: -1 };      // the gamepad, read once for each picture
  const held = n => MAP[n].some(c => keys[c]);
  const touched = n => { for (const t of touches.values()) if (t.on === n || (n === 'fire' && t.sticky)) return true; return false; };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const n = NAME[e.code]; if (!n) return;
    if (Input.playing() && SCROLL.includes(e.code)) e.preventDefault();
    if (!Input.playing() && DIRS[n]) { e.preventDefault(); emit('move', ...DIRS[n]); }
    if (e.repeat) return;
    keys[e.code] = true;
    if (n !== 'confirm' && n !== 'pause') { setTouch(false); setPad(false); }
    if (n !== 'left' && n !== 'right' && n !== 'up' && n !== 'down') emit(n);
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { reset(); emit('blur'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { reset(); emit('blur'); } });

  function reset() {
    for (const k in keys) keys[k] = false;
    touches.clear(); pad.x = pad.y = 0; pad.id = null; gp.x = gp.y = 0; gp.fire = gp.jump = false; paint();
  }

  /* ---------- touch ---------- */
  // The buttons hide when a key is pressed, and hidden buttons feel nothing: a finger anywhere brings them back.
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !Input.touchy) setTouch(true); }, true);
  let el = null;                                    // { layer, dpad, knob, buttons: { jump, fire, flare } }
  function setTouch(on) { document.body.classList.toggle('touch', on); Input.touchy = on; if (on) setPad(false); }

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

  /* ---------- gamepad ----------
   * The standard layout (Xbox names): left stick or cross runs and aims, A jumps, X or a right shoulder button throws sparks,
   * B or a left one a flare, Start pauses. In menus: stick or cross, A chooses, B goes back. */
  const BUTTON = { jump: [0], fire: [2, 5, 7], flare: [1, 4, 6], pause: [9] };
  function setPad(on) { if (Input.padded === on) return; document.body.classList.toggle('pad', on); Input.padded = on; }
  function poll(t) {
    let q = null; try { for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.connected && p.buttons.length > 3 && (!q || p.index === gp.id)) q = p; } catch (e) { return; /* not allowed in this frame */ }
    if (!q) { if (gp.id >= 0) { gp.id = -1; gp.was = []; gp.x = gp.y = 0; gp.fire = gp.jump = false; if (Input.padded) emit('blur'); } return; }
    if (q.index !== gp.id) { gp.id = q.index; gp.was = q.buttons.map(b => b.pressed || b.value > 0.4); }      // what is held while it is plugged in is no press
    const down = i => !!q.buttons[i] && (q.buttons[i].pressed || q.buttons[i].value > 0.4), some = n => BUTTON[n].some(down), edge = i => down(i) && !gp.was[i];
    const ax = q.axes[0] || 0, ay = q.axes[1] || 0; let x = 0, y = 0;
    if (Math.hypot(ax, ay) > 0.35) { const a = Math.atan2(Math.abs(ay), Math.abs(ax)) * 180 / Math.PI; x = a < 66 ? Math.sign(ax) : 0; y = a > 30 ? Math.sign(ay) : 0; }      // the same eight sectors as the pad on the screen
    if (down(14) || down(15) || down(12) || down(13)) { x = (down(15) ? 1 : 0) - (down(14) ? 1 : 0); y = (down(13) ? 1 : 0) - (down(12) ? 1 : 0); }
    const pressed = q.buttons.map((b, i) => i).filter(edge), any = pressed.length > 0; if (any || x || y) { if (!Input.padded) { setTouch(false); setPad(true); } }
    gp.x = x; gp.y = y; gp.fire = some('fire'); gp.jump = some('jump'); const playing = Input.playing(), hit = n => BUTTON[n].some(i => pressed.includes(i));
    gp.was = q.buttons.map((b, i) => down(i));
    if (any && window.Sound) window.Sound.init();
    if (playing) { for (const n of ['jump', 'fire', 'flare', 'pause']) if (hit(n)) emit(n); return; }
    const way = Math.abs(x) >= Math.abs(y) && x ? [x, 0] : y ? [0, y] : null, key = String(way); if (way && (key !== gp.dir || t > gp.next)) { gp.next = t + (key !== gp.dir ? 420 : 170); emit('move', ...way); } gp.dir = key;
    if (!any) return; emit('any'); if (Input.playing()) return;      // it has just skipped the way down, and does nothing else
    if (hit('pause')) emit('pause'); else if (pressed.includes(1)) emit('back'); else if (hit('jump')) { const f = document.activeElement; if (f && f.tagName === 'BUTTON' && f.offsetWidth) f.click(); else emit('confirm'); }
  }
  function rumble(k) {
    if (!Input.padded || gp.id < 0) return; try { const v = navigator.getGamepads()[gp.id].vibrationActuator; if (v) v.playEffect('dual-rumble', { duration: 160 + 120 * k, strongMagnitude: 0.7 * k, weakMagnitude: 0.4 * k }).catch(() => {}); } catch (e) { /* this one does not rumble */ }
  }

  const Input = window.Input = {
    touchy: false, padded: false, poll, rumble,
    playing: () => false,                           // the game replaces this
    x: () => Math.sign((held('right') ? 1 : 0) - (held('left') ? 1 : 0) + pad.x + gp.x),
    y: () => Math.sign((held('down') ? 1 : 0) - (held('up') ? 1 : 0) + pad.y + gp.y),
    fire: () => held('fire') || touched('fire') || gp.fire,
    jump: () => held('jump') || touched('jump') || gp.jump,
    on(n, f) { handlers[n] = f; },
    reset, bindTouch
  };
})();
