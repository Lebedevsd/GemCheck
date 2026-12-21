/* GemCheck – panel preferences, kept in chrome.storage.local. */
(function (GC) {
  'use strict';

  // ─── Preferences (chrome.storage.local; never poe.ninja's localStorage) ────
  const PREFS_KEY = 'gemcheckPrefs';
  let prefsCache = null;
  let prefsTimer = 0;
  let prefsRead = false;   // true once storage answered; never write before
  let prefsDirty = false;

  function storageArea() {
    try {
      return (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local) || null;
    } catch (e) { return null; }
  }
  function readLastError() {
    try { return typeof chrome !== 'undefined' && chrome.runtime ? chrome.runtime.lastError : null; } catch (e) { return null; }
  }

  function loadPrefs() {
    if (prefsCache) return Promise.resolve(prefsCache);
    return new Promise(resolve => {
      let done = false;
      const finish = v => {
        if (done) return;
        done = true;
        prefsCache = v && typeof v === 'object' ? v : {};
        resolve(prefsCache);
      };
      // The real read; if it comes after the timeout, merge changes made
      // since then on top of it instead of overwriting the stored prefs.
      const arrive = v => {
        readLastError();
        const stored = v && typeof v === 'object' ? v : {};
        if (done) prefsCache = Object.assign({}, stored, prefsCache || {});
        prefsRead = true;
        finish(stored);
        if (prefsDirty) flushPrefs();
      };
      const area = storageArea();
      if (!area) { prefsRead = true; finish({}); return; }
      setTimeout(() => finish({}), 800);  // never hold the panel back
      try {
        area.get(PREFS_KEY, res => arrive(res && res[PREFS_KEY]));
      } catch (e) { finish({}); }
    });
  }

  function flushPrefs() {
    clearTimeout(prefsTimer);
    prefsTimer = setTimeout(() => {
      const area = storageArea();
      if (!area || !prefsRead) return;
      prefsDirty = false;
      try { area.set({ [PREFS_KEY]: prefsCache }, () => { readLastError(); }); } catch (e) { /* extension reloaded */ }
    }, 250);
  }

  function savePrefs(patch) {
    prefsCache = Object.assign(prefsCache || {}, patch);
    prefsDirty = true;
    if (prefsRead) flushPrefs();  // otherwise written once the read arrives
  }

  GC.prefs = { loadPrefs, savePrefs };
})(globalThis.GC = globalThis.GC || {});
