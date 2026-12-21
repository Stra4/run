/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Save — progress and settings in ONE versioned localStorage record.
 * Never shares a key with Candle Crypt ("candlecrypt.save.v1"): both games can live on the same origin.
 * To move the data elsewhere later (CrazyGames data module), replace Save.backend and nothing else.
 */
(function () {
  'use strict';
  const KEY = 'candlecryptrun.save.v1';
  const DEFAULTS = { stage: 0, wins: 0, bestTimes: {}, settings: { muted: false } };
  let data = JSON.parse(JSON.stringify(DEFAULTS));

  const Save = window.Save = {
    backend: {
      getItem(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
      setItem(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* full or blocked: play on without saving */ } }
    },
    load() {
      let p = {};
      try { p = JSON.parse(Save.backend.getItem(KEY)) || {}; } catch (e) { p = {}; }
      data = { ...JSON.parse(JSON.stringify(DEFAULTS)), ...p, settings: { ...DEFAULTS.settings, ...p.settings } };
    },
    get(k) { return data[k]; },
    set(k, v) { data[k] = v; Save.backend.setItem(KEY, JSON.stringify(data)); },
    getSetting(k) { return data.settings[k]; },
    setSetting(k, v) { data.settings[k] = v; Save.backend.setItem(KEY, JSON.stringify(data)); }
  };
})();
