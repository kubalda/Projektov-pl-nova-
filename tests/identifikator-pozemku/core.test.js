// Identifikátor pozemku – testy rozboru vstupu a pomocných funkcí.  Spuštění: node --test tests/identifikator-pozemku
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../web/identifikator-pozemku/ip-core.js');

test('parcelní čísla: stavební i pozemkové, různé zápisy', () => {
  const ok = {
    'st. 123': [true, 123, null], 'st.123': [true, 123, null], 'St. 12/3': [true, 12, 3], 'stavební 7': [true, 7, null],
    '456/2': [false, 456, 2], '456 / 2': [false, 456, 2], 'p.č. 456/2': [false, 456, 2], 'parc. č. 12': [false, 12, null],
    ' 1069/7 ': [false, 1069, 7], 'st. p. č. 5': [true, 5, null]
  };
  for (const [vstup, [st, kmen, podd]] of Object.entries(ok)) {
    const p = C.parseParcela(vstup);
    assert.equal(p.chyba, undefined, vstup);
    assert.deepEqual([p.stavebni, p.kmen, p.podd], [st, kmen, podd], vstup);
  }
  assert.equal(C.parseParcela('st. 12/3').text, 'st. 12/3');
  for (const bad of ['', 'abc', '12/a', '0', '123456', '1/1234', 'st.']) assert.ok(C.parseParcela(bad).chyba, bad);
});

test('katastrální území: kód nebo název', () => {
  assert.deepEqual(C.parseKU('732630'), { kod: 732630 });
  assert.deepEqual(C.parseKU('Prachatice (732630)'), { kod: 732630 });
  assert.deepEqual(C.parseKU('k. ú. Prachatice'), { nazev: 'Prachatice' });
  assert.ok(C.parseKU('').chyba);
  assert.ok(C.parseKU('12345').chyba);
});

test('vložení z Excelu: tabulátory, středníky, hlavička, typ dotčení', () => {
  const t = 'K.ú.\tParc. č.\tTrvalý\tDočasný\tTyp\nPrachatice\tst. 12\t45\t120\tStavba\nPrachatice\t456/2\t\t300\tzař. staveniště\n\n732630;790/3;;;věcné břemeno\nPrachatice 579/1\nPrachatice\txx';
  const { radky, chyby } = C.parseVlozeno(t);
  assert.equal(radky.length, 5);
  assert.deepEqual(radky[0], { ku: 'Prachatice', pc: 'st. 12', zaborTrvaly: '45', zaborDocasny: '120', typ: 'stavba' });
  assert.equal(radky[1].typ, 'zařízení staveniště');
  assert.equal(radky[2].ku, '732630'); assert.equal(radky[2].typ, 'služebnost');
  assert.deepEqual([radky[3].ku, radky[3].pc], ['Prachatice', '579/1']);
  assert.equal(chyby.length, 1); assert.match(chyby[0], /Řádek 7/);
});

test('ZPF podle druhu pozemku', () => {
  assert.equal(C.jeZPF(2), true); assert.equal(C.jeZPF(7), true); assert.equal(C.jeZPF(10), false); assert.equal(C.jeZPF(13), false);
  assert.equal(C.jeZPF('orná půda'), true); assert.equal(C.jeZPF('Zahrada'), true); assert.equal(C.jeZPF('ostatní plocha'), false);
  assert.equal(C.jeZPF(''), null); assert.equal(C.jeZPF(null), null);
});

test('BPEJ formát', () => {
  assert.equal(C.formatBPEJ('22614'), '2.26.14');
  assert.equal(C.formatBPEJ(834044 % 100000), '3.40.44');
  assert.equal(C.formatBPEJ('00100'), '0.01.00');
  assert.equal(C.formatBPEJ(100), '0.01.00');
  assert.equal(C.formatBPEJ(''), '');
});

test('řazení, součty a seznam LV', () => {
  const r = [
    { kuNazev: 'Prachatice', kuKod: 732630, stavebni: false, kmen: 456, podd: 2, pcText: '456/2', zaborTrvaly: '10,5', zaborDocasny: '', vymera: 100, lv: 12 },
    { kuNazev: 'Prachatice', kuKod: 732630, stavebni: true, kmen: 900, podd: null, pcText: 'st. 900', zaborTrvaly: '4', zaborDocasny: '20', vymera: 50, lv: 12 },
    { kuNazev: 'Libínské Sedlo', kuKod: 683256, stavebni: false, kmen: 3, podd: null, pcText: '3', zaborTrvaly: 'x', zaborDocasny: '5', vymera: 7, lv: 1 },
    { kuNazev: 'Prachatice', kuKod: 732630, stavebni: false, kmen: 456, podd: 1, pcText: '456/1', vymera: 1, lv: 40 }
  ];
  assert.deepEqual(r.slice().sort(C.porovnej).map((x) => x.pcText), ['3', 'st. 900', '456/1', '456/2']);
  const s = C.soucty(r);
  assert.equal(s.trvaly, 14.5); assert.equal(s.docasny, 25); assert.equal(s.vymera, 158); assert.equal(s.pocet, 4);
  const lv = C.unikatniLV(r);
  assert.deepEqual(lv.map((l) => [l.kuNazev, l.lv, l.parcely.length]), [['Libínské Sedlo', 1, 1], ['Prachatice', 12, 2], ['Prachatice', 40, 1]]);
  assert.equal(C.fmtCislo(1234.5), (1234.5).toLocaleString('cs-CZ'));
});
