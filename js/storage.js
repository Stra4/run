/* Candle Crypt: Run — © 2026 Zengrove Games. All rights reserved. Not open source: see LICENSE. */
/* Save — progress and settings in ONE versioned localStorage record.
 * Never shares a key with Candle Crypt ("candlecrypt.save.v1"): both games can live on the same origin.
 * To move the data elsewhere later (CrazyGames data module), replace Save.backend and nothing else.
 */
(function () {
  'use strict';
  const KEY = 'candlecryptrun.save.v1';
  const DEFAULTS = { stage: 0, map: 4, wins: 0, hard: false, bestTimes: {}, flames: {}, mark: null, hardMark: null, settings: { muted: false } };
  let data = JSON.parse(JSON.stringify(DEFAULTS));

  const Save = window.Save = {
    backend: {
      getItem(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
      setItem(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* full or blocked: play on without saving */ } }
    },
    load() {
      let p = {};
      try { p = JSON.parse(Save.backend.getItem(KEY)) || {}; if (typeof p !== 'object') p = {}; } catch (e) { p = {}; }
      data = { ...JSON.parse(JSON.stringify(DEFAULTS)), ...p, settings: { ...DEFAULTS.settings, ...p.settings } };
      // map 2 (build 10): two stages instead of four. The third and the hall of the Warden are now the second
      const n = Number.isInteger(data.stage) && data.stage > 0 ? data.stage : 0; data.stage = p.map >= 2 ? n : n >= 2 ? 1 : 0;
      // map 3 (build 15): the Caverns follow. Whoever had beaten the Warden, the end until then, goes on below his hall; flames, times and bookmark stay
      if (!(p.map >= 3) && p.wins > 0) { data.stage = 2; data.crypt = p.wins; data.wins = 0; }
      // map 4 (build 18): the nest follows. Whoever had come to the end of the Rootway goes on there
      if (p.map === 3 && p.wins > 0) { data.stage = 3; data.wins = 0; } data.map = 4;
      if (p.map === 4 && p.wins > 0) data.hard = true;      // build 20: whoever has finished the game may play it on hard
      for (const k of ['bestTimes', 'flames']) if (!data[k] || typeof data[k] !== 'object') data[k] = {};
    },
    get(k) { return data[k]; },
    set(k, v) { data[k] = v; Save.backend.setItem(KEY, JSON.stringify(data)); },
    getSetting(k) { return data.settings[k]; },
    setSetting(k, v) { data.settings[k] = v; Save.backend.setItem(KEY, JSON.stringify(data)); }
  };
})();
