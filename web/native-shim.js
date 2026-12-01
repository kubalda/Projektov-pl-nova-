/* SB projekt – úpravy jen pro nativní appku (Electron / Android). V prohlížeči nic nedělá. */
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
               /Electron\//.test(ua) || !!window.AndroidPrint || location.protocol === 'app:';
  if (!native && !(location.hostname === 'localhost' && /; wv\)/.test(ua))) return;
  window.__SB_NATIVE__ = true;

  // Přihlášení přežije zavření appky (v prohlížeči je sessionStorage, v appce by se jinak ptala při každém spuštění)
  try {
    var P = 'ss_';
    var store = {
      getItem: function (k) { return localStorage.getItem(P + k); },
      setItem: function (k, v) { localStorage.setItem(P + k, String(v)); },
      removeItem: function (k) { localStorage.removeItem(P + k); },
      clear: function () { Object.keys(localStorage).filter(function (k) { return k.indexOf(P) === 0; })
                           .forEach(function (k) { localStorage.removeItem(k); }); },
      key: function (i) { var ks = Object.keys(localStorage).filter(function (k) { return k.indexOf(P) === 0; }); return ks[i] ? ks[i].slice(P.length) : null; }
    };
    Object.defineProperty(store, 'length', { get: function () { return Object.keys(localStorage).filter(function (k) { return k.indexOf(P) === 0; }).length; } });
    Object.defineProperty(window, 'sessionStorage', { value: store, configurable: true });
  } catch (e) { console.warn('[NATIVE] sessionStorage shim selhal', e); }

  // Tisk na Androidu (WebView sám window.print neumí) – most doplňuje MainActivity (scripts/android-setup.js)
  if (window.Capacitor) {
    var origPrint = window.print;
    window.print = function () {
      if (window.AndroidPrint && typeof window.AndroidPrint.print === 'function') window.AndroidPrint.print(document.title || 'SB projekt');
      else if (origPrint) origPrint.call(window);
    };
  }
})();
