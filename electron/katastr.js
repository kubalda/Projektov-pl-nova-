/* SB projekt – REST API KN ČÚZK pro Identifikátor pozemku (jen hlavní proces Windows aplikace).
 *  - klíč (ApiKey) je uložen v profilu uživatele, šifrovaně přes safeStorage (Windows DPAPI), stránce se nevrací
 *  - jen HTTP GET na https://api-kn.cuzk.gov.cz/api/v1/…, povolené cesty a parametry
 *  - denní počítadlo dotazů a vlastní limit (podmínky API: žádné hromadné vytěžování)
 * Modul nemá závislost na Electronu, aby šel testovat v Node (tests/identifikator-pozemku). */
const fs = require('fs');
const path = require('path');

const ZAKLAD = 'https://api-kn.cuzk.gov.cz';
const POVOLENE = {
  '/api/v1/Parcely/Vyhledani': ['KodKatastralnihoUzemi', 'TypParcely', 'DruhCislovaniParcely', 'KmenoveCisloParcely', 'PoddeleniCislaParcely', 'PuvodParcelyZE'],
  '/api/v1/AplikacniSluzby/StavUctu': [],
  '/api/v1/AplikacniSluzby/AktualnostDat': []
};
const POVOLENE_ID = /^\/api\/v1\/(Parcely|Rizeni|Parcely\/SousedniParcely)\/\d{1,15}$/;
const DENNI_LIMIT = 500;

const CHYBY = {
  400: 'Katastr odmítl dotaz (chybné zadání parcely).',
  401: 'Klíč k API KN je neplatný. Zkontrolujte ho, nebo vložte nový.',
  403: 'Klíč k API KN nemá přístup. Zkontrolujte, zda je platný.',
  429: 'Byl překročen limit dotazů na katastr. Zkuste to znovu později (limit se obnovuje každý den).',
  500: 'Katastr má technické potíže. Zkuste to později.'
};

function vytvor({ dir, safeStorage, fetchFn, now = () => new Date(), limit = DENNI_LIMIT }) {
  const soubor = path.join(dir, 'api-kn.json');
  const cti = () => { try { return JSON.parse(fs.readFileSync(soubor, 'utf8')); } catch (e) { return {}; } };
  const pis = (d) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(soubor, JSON.stringify(d), { mode: 0o600 }); };
  const den = () => now().toISOString().slice(0, 10);
  const sifruj = safeStorage && safeStorage.isEncryptionAvailable && safeStorage.isEncryptionAvailable();

  function klic() {
    const d = cti();
    if (!d.klic) return null;
    try { return d.sifrovano ? safeStorage.decryptString(Buffer.from(d.klic, 'base64')) : d.klic; } catch (e) { return null; }
  }
  function volaniDnes() { const d = cti(); return d.den === den() ? (d.volani || 0) : 0; }

  return {
    stav() { return { maKlic: !!klic(), volaniDnes: volaniDnes(), limit }; },
    ulozKlic(k) {
      k = String(k || '').trim();
      if (!/^[\w\-.~+/=]{10,200}$/.test(k)) return { ok: false, chyba: 'Tohle nevypadá jako klíč k API KN. Zkopírujte ho celý z registrace ČÚZK.' };
      const d = cti();
      d.klic = sifruj ? safeStorage.encryptString(k).toString('base64') : k;
      d.sifrovano = !!sifruj;
      pis(d);
      return { ok: true };
    },
    smazKlic() { const d = cti(); delete d.klic; delete d.sifrovano; pis(d); return { ok: true }; },
    async get(cesta, parametry) {
      const k = klic();
      if (!k) return { ok: false, chyba: 'Není uložen klíč k API KN.' };
      const povolene = POVOLENE[cesta] || (POVOLENE_ID.test(cesta) ? [] : null);
      if (!povolene) return { ok: false, chyba: 'Tento dotaz na katastr aplikace nepovoluje.' };
      const q = new URLSearchParams();
      for (const [n, v] of Object.entries(parametry || {})) {
        if (!povolene.includes(n)) return { ok: false, chyba: `Nepovolený parametr ${n}.` };
        if (v != null && v !== '') q.set(n, String(v));
      }
      const d = cti();
      if (d.den !== den()) { d.den = den(); d.volani = 0; }
      if (d.volani >= limit) return { ok: false, chyba: `Dnes už bylo provedeno ${d.volani} dotazů na katastr (limit aplikace ${limit}). Zkuste to zítra.` };
      d.volani = (d.volani || 0) + 1; pis(d);
      let res;
      try {
        res = await fetchFn(ZAKLAD + cesta + (q.toString() ? '?' + q : ''), { method: 'GET', headers: { ApiKey: k, Accept: 'application/json' } });
      } catch (e) { return { ok: false, chyba: 'Katastr neodpovídá (zkontrolujte připojení k internetu).' }; }
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok) {
        const zprava = data && data.zpravy && data.zpravy.map((z) => z.text).filter(Boolean).join(' ');
        return { ok: false, status: res.status, chyba: (CHYBY[res.status] || `Katastr vrátil chybu ${res.status}.`) + (zprava ? ' ' + zprava : '') };
      }
      return { ok: true, data };
    }
  };
}

module.exports = { vytvor, DENNI_LIMIT };
