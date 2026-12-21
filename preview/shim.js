/* GemCheck preview shim — loaded before the extension scripts on the local
 * preview page (scripts/preview_server.py). Not part of the extension.
 *  - rewrites absolute https://poe.ninja/... fetches to same-origin paths
 *  - provides a minimal `chrome` stub (storage.local backed by localStorage) */
(function () {
  'use strict';
  var ORIGIN = 'https://poe.ninja/';
  var _fetch = window.fetch.bind(window);
  function rewrite(u) { return u.indexOf(ORIGIN) === 0 ? '/' + u.slice(ORIGIN.length) : u; }
  window.fetch = function (resource, opts) {
    if (typeof resource === 'string') resource = rewrite(resource);
    else if (resource instanceof URL) resource = rewrite(resource.href);
    else if (resource && resource.url && resource.url.indexOf(ORIGIN) === 0) {
      resource = new Request(rewrite(resource.url), resource);
    }
    return _fetch(resource, opts);
  };

  if (typeof window.chrome === 'undefined' || !window.chrome.storage) {
    var PREFIX = 'gc-preview:';
    function pick(keys) {
      var out = {};
      var all = keys == null;
      var list = all ? Object.keys(localStorage).filter(function (k) { return k.indexOf(PREFIX) === 0; })
                              .map(function (k) { return k.slice(PREFIX.length); })
               : typeof keys === 'string' ? [keys]
               : Array.isArray(keys) ? keys : Object.keys(keys);
      list.forEach(function (k) {
        var raw = localStorage.getItem(PREFIX + k);
        if (raw != null) { try { out[k] = JSON.parse(raw); } catch (e) { /* ignore */ } }
        else if (keys && typeof keys === 'object' && !Array.isArray(keys)) out[k] = keys[k];
      });
      return out;
    }
    function done(cb, v) { if (typeof cb === 'function') { setTimeout(function () { cb(v); }, 0); } return Promise.resolve(v); }
    var local = {
      get: function (keys, cb) { if (typeof keys === 'function') { cb = keys; keys = null; } return done(cb, pick(keys)); },
      set: function (items, cb) {
        Object.keys(items || {}).forEach(function (k) { localStorage.setItem(PREFIX + k, JSON.stringify(items[k])); });
        return done(cb);
      },
      remove: function (keys, cb) {
        (Array.isArray(keys) ? keys : [keys]).forEach(function (k) { localStorage.removeItem(PREFIX + k); });
        return done(cb);
      },
      clear: function (cb) {
        Object.keys(localStorage).forEach(function (k) { if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k); });
        return done(cb);
      }
    };
    window.chrome = window.chrome || {};
    window.chrome.storage = { local: local, sync: local, onChanged: { addListener: function () {}, removeListener: function () {} } };
    window.chrome.runtime = window.chrome.runtime || {
      id: 'gemcheck-preview',
      lastError: undefined,
      getURL: function (p) { return '/' + String(p).replace(/^\//, ''); },
      sendMessage: function () { var cb = arguments[arguments.length - 1]; return done(typeof cb === 'function' ? cb : null); },
      onMessage: { addListener: function () {}, removeListener: function () {} }
    };
  }
})();
