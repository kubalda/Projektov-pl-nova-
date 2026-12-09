/* SB projekt – podpora PWA: registrace service workeru, hlášení nové verze,
 * indikátor offline a nápověda k instalaci. Načítá se na všech stránkách. */
(function () {
  'use strict';

  var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPadOS se hlásí jako Mac

  if (window.__SB_NATIVE__) { return; } // nativní appka: žádný service worker ani instalační hlášky

  // ── Styly vkládaných prvků ────────────────────────────────
  var css = document.createElement('style');
  css.textContent =
    '.pwa-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(16px + env(safe-area-inset-bottom,0px));' +
    'z-index:99999;display:flex;align-items:center;gap:12px;max-width:min(92vw,460px);padding:10px 14px;border-radius:12px;' +
    'background:#161b22;color:#c9d1d9;border:1px solid rgba(88,166,255,.45);box-shadow:0 8px 30px rgba(0,0,0,.5);' +
    'font:500 14px/1.35 Inter,system-ui,sans-serif}' +
    '.pwa-toast button{font:600 13px Inter,system-ui,sans-serif;border:0;border-radius:8px;padding:7px 12px;cursor:pointer;' +
    'background:#fabd0f;color:#0d1117}' +
    '.pwa-toast button.pwa-x{background:transparent;color:#8b949e;padding:7px 6px;font-size:18px;line-height:1}' +
    '.pwa-offline{position:fixed;top:calc(8px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:99998;' +
    'padding:5px 12px;border-radius:999px;background:#9e6a03;color:#fff;font:600 12px Inter,system-ui,sans-serif;display:none}';
  document.head.appendChild(css);

  function toast(html, buttons) {
    var el = document.createElement('div');
    el.className = 'pwa-toast';
    el.innerHTML = '<span>' + html + '</span>';
    (buttons || []).forEach(function (b) {
      var btn = document.createElement('button');
      btn.textContent = b.label;
      if (b.cls) btn.className = b.cls;
      btn.addEventListener('click', function () { el.remove(); if (b.onClick) b.onClick(); });
      el.appendChild(btn);
    });
    document.body.appendChild(el);
    return el;
  }

  // ── Offline indikátor ─────────────────────────────────────
  var badge = document.createElement('div');
  badge.className = 'pwa-offline';
  badge.textContent = 'Offline – změny se odešlou po připojení';
  function syncOnline() { badge.style.display = navigator.onLine ? 'none' : 'block'; }
  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(badge); syncOnline(); });
  window.addEventListener('online', syncOnline);
  window.addEventListener('offline', syncOnline);

  // ── Service worker + hlášení nové verze ───────────────────
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    var hadController = !!navigator.serviceWorker.controller;
    var reloading = false;

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloading) return;   // první instalace nic nereloaduje
      reloading = true;
      location.reload();
    });

    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').then(function (reg) {
        function offerUpdate(worker) {
          toast('Je dostupná nová verze aplikace.', [
            { label: 'Aktualizovat', onClick: function () { worker.postMessage({ type: 'SKIP_WAITING' }); } },
            { label: '×', cls: 'pwa-x' }
          ]);
        }
        if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', function () {
            if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w);
          });
        });
        // Zkontrolovat novou verzi, kdykoli se appka vrátí do popředí (na iPadu se téměř nikdy nerestartuje)
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible') reg.update().catch(function () {});
        });
      }).catch(function (e) { console.warn('[PWA] registrace selhala', e); });
    });
  }

  // ── Nápověda k instalaci (jen na hlavní stránce a mimo nainstalovanou appku) ──
  var path = location.pathname;
  if (!isStandalone && (path === '/' || path === '/index.html')) {
    var KEY = 'pwa_install_hint_dismissed';
    var dismissed = function () { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
    var dismiss = function () { try { localStorage.setItem(KEY, '1'); } catch (e) {} };

    if (isIOS) {
      // iOS nemá instalační dialog – ukážeme, kudy na to
      window.addEventListener('load', function () {
        setTimeout(function () {
          if (dismissed()) return;
          toast('Pro instalaci: <b>Sdílet</b> (čtverec se šipkou) → <b>Přidat na plochu</b>.',
            [{ label: 'Rozumím', onClick: dismiss }]);
        }, 4000);
      });
    } else {
      window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        if (dismissed()) return;
        toast('Nainstalovat aplikaci do zařízení?', [
          { label: 'Nainstalovat', onClick: function () { e.prompt(); } },
          { label: '×', cls: 'pwa-x', onClick: dismiss }
        ]);
      });
    }
  }
})();
