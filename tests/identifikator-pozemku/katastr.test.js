// Windows aplikace – REST API KN v hlavním procesu (electron/katastr.js), bez Electronu a bez skutečného klíče.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const katastr = require('../../electron/katastr.js');

const KLIC = 'testovaci-klic-1234567890';
function priprav(opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ipoz-'));
  const dotazy = [];
  const fakeSafe = { isEncryptionAvailable: () => true, encryptString: (s) => Buffer.from('ENC:' + s), decryptString: (b) => b.toString().replace(/^ENC:/, '') };
  const kn = katastr.vytvor({
    dir, safeStorage: fakeSafe, limit: opts.limit || 3, now: opts.now || (() => new Date('2026-12-09T10:00:00Z')),
    fetchFn: async (url, o) => { dotazy.push({ url, o }); return opts.odpoved ? opts.odpoved() : { ok: true, status: 200, json: async () => ({ data: [] }) }; }
  });
  return { kn, dir, dotazy };
}

test('klíč se uloží šifrovaně a stránce se nikdy nevrací', async () => {
  const { kn, dir } = priprav();
  assert.equal(kn.stav().maKlic, false);
  assert.equal(kn.ulozKlic('kratky').ok, false);
  assert.equal(kn.ulozKlic(KLIC).ok, true);
  const ulozeno = fs.readFileSync(path.join(dir, 'api-kn.json'), 'utf8');
  assert.ok(!ulozeno.includes(KLIC), 'klíč není v souboru čitelně');
  const s = kn.stav();
  assert.equal(s.maKlic, true); assert.ok(!JSON.stringify(s).includes(KLIC));
  const r = await kn.get('/api/v1/Parcely/Vyhledani', { KodKatastralnihoUzemi: 732630 });
  assert.ok(!JSON.stringify(r).includes(KLIC));
  kn.smazKlic(); assert.equal(kn.stav().maKlic, false);
});

test('jen GET na povolené cesty a parametry, klíč v hlavičce ApiKey', async () => {
  const { kn, dotazy } = priprav({ limit: 10 });
  kn.ulozKlic(KLIC);
  assert.equal((await kn.get('/api/v1/Parcely/Vyhledani', { KodKatastralnihoUzemi: 732630, TypParcely: 'PKN', DruhCislovaniParcely: 2, KmenoveCisloParcely: 790, PoddeleniCislaParcely: 3 })).ok, true);
  assert.equal(dotazy[0].url, 'https://api-kn.cuzk.gov.cz/api/v1/Parcely/Vyhledani?KodKatastralnihoUzemi=732630&TypParcely=PKN&DruhCislovaniParcely=2&KmenoveCisloParcely=790&PoddeleniCislaParcely=3');
  assert.equal(dotazy[0].o.method, 'GET'); assert.equal(dotazy[0].o.headers.ApiKey, KLIC);
  assert.equal((await kn.get('/api/v1/Parcely/123456', {})).ok, true);
  assert.equal((await kn.get('https://jinde.cz/x', {})).ok, false);
  assert.equal((await kn.get('/api/v1/Parcely/Vyhledani', { Hack: 1 })).ok, false);
  assert.equal((await kn.get('/api/v1/Parcely/../../x', {})).ok, false);
  assert.equal(dotazy.length, 2);
});

test('denní limit dotazů a nový den', async () => {
  let den = new Date('2026-12-09T10:00:00Z');
  const { kn, dotazy } = priprav({ limit: 2, now: () => den });
  kn.ulozKlic(KLIC);
  await kn.get('/api/v1/AplikacniSluzby/StavUctu', {}); await kn.get('/api/v1/AplikacniSluzby/StavUctu', {});
  const r = await kn.get('/api/v1/AplikacniSluzby/StavUctu', {});
  assert.equal(r.ok, false); assert.match(r.chyba, /limit/); assert.equal(dotazy.length, 2);
  assert.equal(kn.stav().volaniDnes, 2);
  den = new Date('2026-12-10T08:00:00Z');
  assert.equal(kn.stav().volaniDnes, 0);
  assert.equal((await kn.get('/api/v1/AplikacniSluzby/StavUctu', {})).ok, true);
});

test('chyby katastru česky', async () => {
  for (const [status, re] of [[401, /neplatný/], [429, /limit dotazů/], [500, /technické potíže/]]) {
    const { kn } = priprav({ odpoved: () => ({ ok: false, status, json: async () => ({ zpravy: [{ text: 'detail' }] }) }) });
    kn.ulozKlic(KLIC);
    const r = await kn.get('/api/v1/AplikacniSluzby/StavUctu', {});
    assert.equal(r.ok, false); assert.match(r.chyba, re); assert.match(r.chyba, /detail/);
  }
  const { kn } = priprav({ odpoved: () => { throw new Error('ECONNRESET'); } });
  kn.ulozKlic(KLIC);
  assert.match((await kn.get('/api/v1/AplikacniSluzby/StavUctu', {})).chyba, /neodpovídá/);
  assert.equal((await priprav().kn.get('/api/v1/AplikacniSluzby/StavUctu', {})).chyba, 'Není uložen klíč k API KN.');
});
