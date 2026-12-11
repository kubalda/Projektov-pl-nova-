// Identifikátor pozemku – zdroje dat proti uloženým odpovědím služeb (bez internetu a bez klíče).
const test = require('node:test');
const assert = require('node:assert/strict');
const Z = require('../../web/identifikator-pozemku/ip-sources.js');
const C = require('../../web/identifikator-pozemku/ip-core.js');
const FIX = require('./fixtures/ruian-prachatice.json'); // skutečné odpovědi RÚIAN a DMR 5G, k.ú. Prachatice

const volani = [];
function mockFetch(map) {
  return async (url) => {
    volani.push(url);
    if (!(url in map)) return { ok: true, status: 200, json: async () => ({ features: [] }) };
    const v = map[url];
    if (v instanceof Error) throw v;
    if (typeof v === 'number') return { ok: false, status: v, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(v)) };
  };
}
Z.env.storage = null; // bez cache
Z.env.now = () => new Date('2026-12-09T10:00:00Z');

test('k.ú. podle názvu i kódu, s obcí', async () => {
  Z.env.fetch = mockFetch(FIX);
  const ku = await Z.najdiKU('Prachatice');
  assert.deepEqual(ku.map((k) => [k.kod, k.nazev, k.obecNazev]), [[732630, 'Prachatice', 'Prachatice']]);
  await assert.rejects(Z.najdiKU('Nexistujícíkú'), /nenašel/);
  await assert.rejects(Z.najdiKU('12'), /6 číslic/);
});

test('parcela z RÚIAN: výměra, druh, využití, geometrie, st. vs. pozemková', async () => {
  Z.env.fetch = mockFetch(FIX);
  const orna = await Z.parcelaRUIAN(732630, C.parseParcela('790/3'));
  assert.equal(orna.vymera, 3387); assert.equal(orna.druh, 'orná půda'); assert.equal(C.jeZPF(orna.druhKod), true);
  assert.ok(Math.abs(Z.plochaMulti(Z.ringsToMulti(orna.rings)) - 3387) < 2);
  const st = await Z.parcelaRUIAN(732630, C.parseParcela('st. 1'));
  assert.equal(st.druh, 'zastavěná plocha a nádvoří'); assert.equal(st.vymera, 508);
  const poz = await Z.parcelaRUIAN(732630, C.parseParcela('456/1'));
  assert.equal(poz.vyuziti, 'neplodná půda');
  assert.equal(await Z.parcelaRUIAN(732630, C.parseParcela('99999/999')), null);
  assert.ok(volani.some((u) => decodeURIComponent(u).includes('druhcislovanikod=1')), 'st. parcela se hledá jako stavební');
});

test('BPEJ v parcele s výměrou a nadmořská výška', async () => {
  Z.env.fetch = mockFetch(FIX);
  const p = await Z.parcelaRUIAN(732630, C.parseParcela('790/3'));
  const b = await Z.bpejRUIAN(p.rings);
  assert.deepEqual(b.hodnoty, [{ kod: '8.34.44', vymera: 3387 }]);
  const v = await Z.vyska(Z.bodUvnitr(p.rings));
  assert.equal(v.hodnota, 665); assert.equal(v.datum, '2026-12-09');
});

test('průnik ploch (BPEJ přes dvě části parcely)', () => {
  const ctverec = (x, y, s) => [[x, y], [x, y + s], [x + s, y + s], [x + s, y], [x, y]]; // po směru hodin = vnější
  assert.equal(Z.prunik([ctverec(0, 0, 10)], [ctverec(5, 0, 10)]), 50);
  assert.equal(Z.prunik([ctverec(0, 0, 10)], [ctverec(20, 20, 5)]), 0);
});

test('nedostupná služba → srozumitelná chyba, ne pád', async () => {
  Z.env.fetch = mockFetch({});
  Z.env.fetch = async () => { throw new TypeError('fetch failed'); };
  await assert.rejects(Z.parcelaRUIAN(732630, C.parseParcela('1')), (e) => e instanceof Z.SluzbaNedostupna && /neodpovídá/.test(e.message));
  Z.env.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await assert.rejects(Z.vyska({ x: 1, y: 2 }), /HTTP 503/);
  Z.env.fetch = async () => ({ ok: true, status: 200, json: async () => ({ error: { code: 499, message: 'Token Required' } }) });
  await assert.rejects(Z.najdiKU('Prachatice'), /Token Required/);
});

test('API KN přes most Windows aplikace (mock odpovědi dle OpenAPI v1.0)', async () => {
  const odpoved = {
    data: [{
      id: 123456789, typParcely: 'PKN', druhCislovaniParcely: 2, kmenoveCisloParcely: 790, poddeleniCislaParcely: 3,
      katastralniUzemi: { kod: 732630, nazev: 'Prachatice' }, vymera: 3387, lv: { id: 1, cislo: 10001, katastralniUzemi: { kod: 732630, nazev: 'Prachatice' } },
      druhPozemku: { kod: 2, nazev: 'orná půda' }, zpusobVyuziti: null,
      zpusobyOchrany: [{ kod: 40, nazev: 'zemědělský půdní fond' }], bpej: [{ kod: 83444, vymera: 3387 }],
      rizeniPlomby: [{ id: 5, typRizeni: 'V', poradoveCislo: 1234, rok: 2026, kodPracoviste: 307 }], definicniBod: { x: 1, y: 2, id: 3 }
    }], zpravy: [], aktualnostDatK: '2026-12-08T00:00:00', provedenoVolani: 7
  };
  const dotazy = [];
  globalThis.sbKatastr = { get: async (c, p) => { dotazy.push([c, p]); return { ok: true, data: odpoved }; }, stav: async () => ({ maKlic: true, volaniDnes: 7, limit: 500 }) };
  try {
    const k = await Z.parcelaKN(732630, C.parseParcela('790/3'));
    assert.deepEqual(dotazy[0], ['/api/v1/Parcely/Vyhledani', { KodKatastralnihoUzemi: 732630, TypParcely: 'PKN', DruhCislovaniParcely: 2, KmenoveCisloParcely: 790, PoddeleniCislaParcely: 3 }]);
    assert.equal(k.lv, 10001); assert.deepEqual(k.ochrana, ['zemědělský půdní fond']);
    assert.deepEqual(k.bpej, [{ kod: '8.34.44', vymera: 3387 }]); assert.deepEqual(k.plomby, ['V-1234/2026']);
    assert.equal(k.datum, '2026-12-08');
    assert.equal((await Z.knStav()).maKlic, true);
    globalThis.sbKatastr.get = async () => ({ ok: true, data: { data: [], zpravy: [{ text: 'Parcela nenalezena.' }] } });
    assert.equal((await Z.parcelaKN(732630, C.parseParcela('1'))).nenalezeno, true);
    globalThis.sbKatastr.get = async () => ({ ok: false, chyba: 'Klíč k API KN je neplatný.' });
    await assert.rejects(Z.parcelaKN(732630, C.parseParcela('1')), /neplatný/);
  } finally { delete globalThis.sbKatastr; }
  assert.equal(await Z.parcelaKN(732630, C.parseParcela('1')), null, 'bez Windows aplikace se API KN nevolá');
  assert.equal((await Z.knStav()).dostupne, false);
});
