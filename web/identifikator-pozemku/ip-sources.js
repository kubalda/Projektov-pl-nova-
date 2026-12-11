/* Identifikátor pozemku – zdroje dat.
 * Každý zdroj vrací údaj spolu se zdrojem a datem, ke kterému platí. Když služba neodpoví,
 * vrátí stav „nedostupné“ a aplikace pokračuje dál.
 *  - RÚIAN (ČÚZK, veřejné, bez klíče): k.ú., parcela, výměra, druh pozemku, využití, geometrie, BPEJ
 *  - DMR 5G (ČÚZK, veřejné): nadmořská výška
 *  - REST API KN (ČÚZK, s ApiKey): LV, způsoby ochrany, BPEJ s výměrou, plomby. Klíč drží jen Windows
 *    aplikace (electron/main.js); stránka ho nikdy nevidí – volá window.sbKatastr. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ip-core.js'), require('./lib/polygon-clipping.umd.min.js'));
  else root.IPSources = factory(root.IPCore, root.polygonClipping);
}(typeof self !== 'undefined' ? self : this, function (Core, polygonClipping) {
  'use strict';

  const RUIAN = 'https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/MapServer';
  const DMR5G = 'https://ags.cuzk.gov.cz/arcgis2/rest/services/dmr5g/ImageServer';
  const VRSTVA = { parcela: 5, ku: 7, obec: 12, bpej: 28 };
  const ZDROJ_RUIAN = 'ČÚZK – RÚIAN, mapová služba ags.cuzk.gov.cz/arcgis/rest/services/RUIAN';
  const ZDROJ_DMR = 'ČÚZK – Digitální model reliéfu 5. generace (DMR 5G)';
  const ZDROJ_KN = 'ČÚZK – REST API dálkového přístupu k datům KN (api-kn.cuzk.gov.cz)';
  const CACHE_PREFIX = 'ipoz-cache:';
  const CACHE_DNY = 7;

  const env = { fetch: (typeof fetch === 'function') ? fetch.bind(root()) : null, storage: null, now: () => new Date() };
  function root() { return typeof self !== 'undefined' ? self : globalThis; }
  try { env.storage = root().localStorage || null; } catch (e) { env.storage = null; }

  const dnes = () => env.now().toISOString().slice(0, 10);

  class SluzbaNedostupna extends Error {
    constructor(sluzba, detail) { super(`Služba ${sluzba} neodpovídá (${detail}). Údaj je označen „nedostupné“.`); this.sluzba = sluzba; }
  }

  // ── cache (jen veřejná data bez osobních údajů) ──
  function cacheGet(key) {
    if (!env.storage) return null;
    try {
      const v = JSON.parse(env.storage.getItem(CACHE_PREFIX + key));
      if (!v) return null;
      if ((env.now() - new Date(v.t)) / 864e5 > CACHE_DNY) return null;
      return v;
    } catch (e) { return null; }
  }
  function cacheSet(key, data) {
    if (!env.storage) return;
    try { env.storage.setItem(CACHE_PREFIX + key, JSON.stringify({ t: env.now().toISOString(), data })); }
    catch (e) { /* plná paměť – cache se vynechá */ }
  }
  function cacheClear() {
    if (!env.storage) return 0;
    const keys = [];
    for (let i = 0; i < env.storage.length; i++) { const k = env.storage.key(i); if (k && k.startsWith('ipoz-')) keys.push(k); }
    keys.forEach((k) => env.storage.removeItem(k));
    return keys.length;
  }

  async function getJSON(url, sluzba) {
    const c = cacheGet(url);
    if (c) return { data: c.data, datum: c.t.slice(0, 10) };
    let res;
    try { res = await env.fetch(url, { method: 'GET' }); }
    catch (e) { throw new SluzbaNedostupna(sluzba, 'bez připojení nebo server neodpovídá'); }
    if (!res.ok) throw new SluzbaNedostupna(sluzba, 'HTTP ' + res.status);
    let data;
    try { data = await res.json(); } catch (e) { throw new SluzbaNedostupna(sluzba, 'neplatná odpověď'); }
    if (data && data.error) throw new SluzbaNedostupna(sluzba, data.error.message || 'chyba služby');
    cacheSet(url, data);
    return { data, datum: dnes() };
  }

  const qs = (o) => Object.entries(o).filter(([, v]) => v != null).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(typeof v === 'object' ? JSON.stringify(v) : v)).join('&');
  const ruianQuery = (vrstva, params) => getJSON(`${RUIAN}/${vrstva}/query?` + qs(Object.assign({ f: 'json', returnGeometry: false }, params)), 'RÚIAN (ČÚZK)');
  const sqlText = (s) => "'" + String(s).replace(/'/g, "''") + "'";

  // ── katastrální území ──
  async function najdiKU(vstup) {
    const k = Core.parseKU(vstup);
    if (k.chyba) throw new Error(k.chyba);
    const where = k.kod ? `kod=${k.kod}` : `UPPER(nazev)=UPPER(${sqlText(k.nazev)})`;
    const { data, datum } = await ruianQuery(VRSTVA.ku, { where, outFields: 'kod,nazev,obec' });
    const ku = (data.features || []).map((f) => f.attributes);
    if (!ku.length) throw new Error(k.kod ? `Katastrální území s kódem ${k.kod} neexistuje.` : `Katastrální území „${k.nazev}“ jsem nenašel. Zkontrolujte název, nebo zadejte šestimístný kód k.ú.`);
    const obce = await ruianQuery(VRSTVA.obec, { where: 'kod IN (' + [...new Set(ku.map((x) => x.obec))].join(',') + ')', outFields: 'kod,nazev' })
      .then((r) => new Map(r.data.features.map((f) => [f.attributes.kod, f.attributes.nazev]))).catch(() => new Map());
    return ku.map((x) => ({ kod: x.kod, nazev: x.nazev, obecKod: x.obec, obecNazev: obce.get(x.obec) || '', datum }));
  }

  // ── parcela z RÚIAN ──
  async function parcelaRUIAN(kuKod, p) {
    const where = `katastralniuzemi=${Number(kuKod)} AND kmenovecislo=${p.kmen} AND druhcislovanikod=${p.stavebni ? 1 : 2} AND ` +
      (p.podd ? `poddelenicisla=${p.podd}` : 'poddelenicisla IS NULL');
    const { data, datum } = await ruianQuery(VRSTVA.parcela, { where, outFields: 'id,cisloparcely,vymeraparcely,druhpozemkukod,zpusobyvyuzitipozemku', returnGeometry: true, outSR: 5514 });
    const f = (data.features || [])[0];
    if (!f) return null;
    const a = f.attributes;
    return {
      id: a.id, vymera: a.vymeraparcely, druhKod: a.druhpozemkukod,
      druh: Core.DRUH_POZEMKU[a.druhpozemkukod] || '', vyuziti: Core.ZPUSOB_VYUZITI[a.zpusobyvyuzitipozemku] || '',
      rings: (f.geometry && f.geometry.rings) || null, zdroj: ZDROJ_RUIAN, datum
    };
  }

  // ── geometrie ──
  const plochaRing = (r) => { let s = 0; for (let i = 0, n = r.length; i < n; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % n]; s += x1 * y2 - x2 * y1; } return s / 2; };
  /** ArcGIS rings → multipolygon (vnější kroužky jsou po směru hodin = záporná plocha). */
  function ringsToMulti(rings) {
    const multi = [];
    (rings || []).forEach((r) => {
      if (plochaRing(r) <= 0 || !multi.length) multi.push([r]);
      else multi[multi.length - 1].push(r);
    });
    return multi;
  }
  const plochaMulti = (multi) => multi.reduce((s, poly) => s + poly.reduce((t, r, i) => t + (i ? -1 : 1) * Math.abs(plochaRing(r)), 0), 0);
  function prunik(ringsA, ringsB) {
    try { return plochaMulti(polygonClipping.intersection(ringsToMulti(ringsA), ringsToMulti(ringsB))); }
    catch (e) { return NaN; }
  }
  /** Bod uvnitř parcely pro dotazy (těžiště největšího kroužku, jinak první vrchol). */
  function bodUvnitr(rings) {
    if (!rings || !rings.length) return null;
    const r = rings.reduce((a, b) => (Math.abs(plochaRing(b)) > Math.abs(plochaRing(a)) ? b : a));
    let cx = 0, cy = 0, A = 0;
    for (let i = 0, n = r.length; i < n; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % n]; const c = x1 * y2 - x2 * y1; A += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c; }
    return A ? { x: cx / (3 * A), y: cy / (3 * A) } : { x: r[0][0], y: r[0][1] };
  }

  // ── BPEJ v ploše parcely (RÚIAN) ──
  async function bpejRUIAN(rings) {
    if (!rings) return null;
    const geometry = { rings, spatialReference: { wkid: 5514 } };
    const { data, datum } = await ruianQuery(VRSTVA.bpej, {
      geometry, geometryType: 'esriGeometryPolygon', inSR: 5514, outSR: 5514, spatialRel: 'esriSpatialRelIntersects',
      outFields: 'nazev', returnGeometry: true
    });
    const m = new Map();
    (data.features || []).forEach((f) => {
      const kod = Core.formatBPEJ(f.attributes.nazev);
      const v = f.geometry ? prunik(rings, f.geometry.rings) : NaN;
      if (!kod || !(v > 0.5)) return; // dotyk po hraně se nepočítá
      m.set(kod, (m.get(kod) || 0) + v);
    });
    return { hodnoty: [...m.entries()].map(([kod, vymera]) => ({ kod, vymera: Math.round(vymera) })), zdroj: ZDROJ_RUIAN + ' (vrstva BPEJ)', datum };
  }

  // ── nadmořská výška (DMR 5G) ──
  async function vyska(bod) {
    if (!bod) return null;
    const url = `${DMR5G}/identify?` + qs({ geometry: { x: bod.x, y: bod.y, spatialReference: { wkid: 5514 } }, geometryType: 'esriGeometryPoint', returnGeometry: false, returnCatalogItems: false, f: 'json' });
    const { data, datum } = await getJSON(url, 'DMR 5G (ČÚZK)');
    const v = parseFloat(data.value);
    if (!Number.isFinite(v)) throw new SluzbaNedostupna('DMR 5G (ČÚZK)', 'bez hodnoty');
    return { hodnota: Math.round(v), zdroj: ZDROJ_DMR + ', bod uvnitř parcely', datum };
  }

  // ── REST API KN přes Windows aplikaci (klíč zůstává v hlavním procesu) ──
  const knBridge = () => root().sbKatastr || null;
  async function knStav() {
    const b = knBridge();
    if (!b) return { dostupne: false, duvod: 'Načítání z katastru s klíčem funguje jen ve Windows aplikaci SB projekt.' };
    try { return Object.assign({ dostupne: true }, await b.stav()); }
    catch (e) { return { dostupne: false, duvod: e.message || String(e) }; }
  }
  async function parcelaKN(kuKod, p) {
    const b = knBridge();
    if (!b) return null;
    const params = { KodKatastralnihoUzemi: kuKod, TypParcely: 'PKN', DruhCislovaniParcely: p.stavebni ? 1 : 2, KmenoveCisloParcely: p.kmen };
    if (p.podd) params.PoddeleniCislaParcely = p.podd;
    const r = await b.get('/api/v1/Parcely/Vyhledani', params);
    if (!r.ok) throw new Error(r.chyba);
    const d = r.data || {};
    const par = (d.data || [])[0];
    const datum = (d.aktualnostDatK || '').slice(0, 10) || dnes();
    if (!par) return { nenalezeno: true, zpravy: (d.zpravy || []).map((z) => z.text).join(' '), datum };
    return {
      id: par.id, vymera: par.vymera, lv: par.lv && par.lv.cislo,
      druh: (par.druhPozemku && par.druhPozemku.nazev) || '', druhKod: par.druhPozemku && par.druhPozemku.kod,
      vyuziti: (par.zpusobVyuziti && par.zpusobVyuziti.nazev) || '',
      ochrana: (par.zpusobyOchrany || []).map((o) => o.nazev).filter(Boolean),
      bpej: (par.bpej || []).map((b2) => ({ kod: Core.formatBPEJ(b2.kod), vymera: b2.vymera })),
      plomby: (par.rizeniPlomby || []).map((x) => `${x.typRizeni || ''}-${x.poradoveCislo}/${x.rok}`),
      definicniBod: par.definicniBod ? { x: par.definicniBod.x, y: par.definicniBod.y } : null,
      zdroj: ZDROJ_KN, datum, provedenoVolani: d.provedenoVolani
    };
  }

  return { env, cacheClear, najdiKU, parcelaRUIAN, bpejRUIAN, vyska, knStav, parcelaKN, bodUvnitr, prunik, ringsToMulti, plochaMulti, SluzbaNedostupna, ZDROJ_RUIAN, ZDROJ_DMR, ZDROJ_KN };
}));
