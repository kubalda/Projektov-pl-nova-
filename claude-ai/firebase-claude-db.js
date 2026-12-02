/*
 * TESTOVACÍ VERZE Projekt Manageru 2.0 na claude.ai
 * Náhrada Firebase: data se ukládají do sdílené databáze stránky na claude.ai (capability `db`),
 * takže se změny ukážou na všech zařízeních. Do skutečné databáze Firebase se nikdy nic nezapisuje.
 * Struktura stejná jako ve Firestore: user_projects/<jméno> = { projects: [...] }, lunch_votes/<id>.
 */
(function () {
  'use strict';
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const banner = (text, kind) => {
    const set = () => {
      const el = document.getElementById('test-banner-text');
      if (!el) return false;
      if (!el.dataset.default) el.dataset.default = el.textContent;
      el.textContent = text == null ? el.dataset.default : text;
      const b = document.getElementById('test-banner');
      if (b) b.dataset.state = kind || 'ok';
      return true;
    };
    if (!set()) document.addEventListener('DOMContentLoaded', set, { once: true });
  };

  // Sdílená databáze claude.ai (null = nedostupná, např. nepřihlášený prohlížeč)
  const dbReady = new Promise((resolve) => {
    let tries = 0;
    (function wait() {
      if (window.claude && typeof window.claude.use === 'function') {
        window.claude.use('db').then(resolve, () => resolve(null));
      } else if (++tries < 100) setTimeout(wait, 100);
      else resolve(null);
    })();
  }).then((db) => {
    if (!db) banner('Sdílené ukládání na claude.ai není dostupné. Otevřete odkaz přihlášený na claude.ai.', 'err');
    return db;
  });

  // Poslední vlastní zápis každého dokumentu: potvrzení stejných dat aplikaci znovu neposíláme
  // (Firestore bez includeMetadataChanges to také nedělá – překreslení by bralo kurzor z rozepsaného textu).
  const lastWritten = new Map();

  function wrapDoc(snap) {
    const exists = !!(snap && snap.exists);
    return {
      id: snap ? snap.id : '',
      exists,
      data: () => (exists ? clone(snap.data()) : undefined),
      metadata: { fromCache: !!(snap && snap.metadata && snap.metadata.fromCache), hasPendingWrites: !!(snap && snap.metadata && snap.metadata.hasPendingWrites) }
    };
  }

  function docRef(path) {
    const id = path.split('/').pop();
    const call = (fn) => dbReady.then((db) => {
      if (!db) throw { code: 'not_granted', message: 'db nedostupná' };
      return fn(db.doc(path));
    });
    return {
      id,
      path,
      get: () => call((r) => r.get()).then(wrapDoc),
      set: (data, opts) => call(async (r) => {
        let body = clone(data);
        if (opts && opts.merge) {
          const cur = await r.get();
          if (cur.exists) body = Object.assign(clone(cur.data()), body);
        }
        lastWritten.set(path, JSON.stringify(body));
        try { await r.set(body); }
        catch (e) { banner('Změnu se nepodařilo uložit (' + (e && e.code || 'chyba') + '). Zkuste to znovu.', 'err'); throw e; }
      }),
      update: (data) => call((r) => r.update(clone(data))),
      delete: () => call((r) => { lastWritten.delete(path); return r.delete(); }),
      onSnapshot: (next, error) => {
        let unsub = null, stopped = false, timer = null;
        dbReady.then((db) => {
          if (stopped) return;
          if (!db) { if (error) error({ code: 'not_granted', message: 'db nedostupná' }); return; }
          timer = setTimeout(() => banner('Data se zatím nepodařilo načíst. Zkontrolujte připojení k internetu.', 'warn'), 10000);
          unsub = db.doc(path).onSnapshot((snap) => {
            if (!snap.metadata.fromCache && timer) { clearTimeout(timer); timer = null; banner(null); }
            // vlastní zápis potvrzený beze změny → aplikaci znovu neposílat
            if (!snap.metadata.hasPendingWrites && snap.exists && lastWritten.get(path) === JSON.stringify(snap.data())) return;
            const w = wrapDoc(snap);
            // prázdný dokument nikdy nepředávat jako „potvrzeně prázdný“ – aplikace by do něj
            // zapsala ukázková data místo skutečných projektů
            if (!w.exists) w.metadata.fromCache = true;
            next(w);
          }, (e) => { if (timer) { clearTimeout(timer); timer = null; } banner('Spojení se sdílenými daty se přerušilo – obnovte stránku.', 'err'); if (error) error(e); });
        });
        return () => { stopped = true; if (unsub) unsub(); if (timer) clearTimeout(timer); };
      }
    };
  }

  function collectionRef(path) {
    return {
      path,
      doc: (id) => docRef(path + '/' + id),
      onSnapshot: (next, error) => {
        let unsub = null, stopped = false;
        dbReady.then((db) => {
          if (stopped || !db) { if (!db && error) error({ code: 'not_granted', message: 'db nedostupná' }); return; }
          unsub = db.collection(path).onSnapshot((qs) => {
            const docs = qs.docs.map(wrapDoc);
            next({ docs, size: docs.length, empty: !docs.length, forEach: (f) => docs.forEach(f), metadata: qs.metadata });
          }, (e) => { if (error) error(e); });
        });
        return () => { stopped = true; if (unsub) unsub(); };
      },
      get: () => dbReady.then((db) => db.collection(path).get()).then((qs) => {
        const docs = qs.docs.map(wrapDoc);
        return { docs, size: docs.length, empty: !docs.length, forEach: (f) => docs.forEach(f) };
      })
    };
  }

  const firestore = { enablePersistence: () => Promise.resolve(), collection: (p) => collectionRef(p) };
  window.firebase = { apps: [], initializeApp() { this.apps.push({}); return {}; }, firestore: () => firestore, auth: () => ({}) };
})();
