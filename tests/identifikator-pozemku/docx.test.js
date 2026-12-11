// Identifikátor pozemku – výstup do Wordu: platný ZIP, A4 na šířku, opakované záhlaví, součty, poznámky.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const D = require('../../web/identifikator-pozemku/ip-docx.js');

// rozbalení ZIP (STORE) s kontrolou CRC
function unzip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), out = {};
  let o = 0;
  while (dv.getUint32(o, true) === 0x04034b50) {
    const crc = dv.getUint32(o + 14, true), size = dv.getUint32(o + 18, true), nl = dv.getUint16(o + 26, true), el = dv.getUint16(o + 28, true);
    const name = new TextDecoder().decode(buf.slice(o + 30, o + 30 + nl)), data = buf.slice(o + 30 + nl + el, o + 30 + nl + el + size);
    assert.equal(D.crc32(data), crc, 'CRC ' + name);
    out[name] = new TextDecoder().decode(data);
    o += 30 + nl + el + size;
  }
  return out;
}

const model = {
  projekt: 'Prachatice, ul. Dlouhá – kNN & DTS <test>', datum: '2026-12-09',
  radky: [
    { kuNazev: 'Prachatice', kuKod: 732630, stavebni: false, kmen: 790, podd: 3, pcText: '790/3', vymera: 3387, druh: 'orná půda', vyuziti: '', zaborTrvaly: '12,5', zaborDocasny: '200', typ: 'stavba', vlastnik: 'Jan Novák, Dlouhá 1, Prachatice\npodíl 1/2', lv: 10001, ochrana: ['zemědělský půdní fond'] },
    { kuNazev: 'Prachatice', kuKod: 732630, stavebni: true, kmen: 1, podd: null, pcText: 'st. 1', vymera: 508, druh: 'zastavěná plocha a nádvoří', zaborTrvaly: '', zaborDocasny: '30', typ: 'zařízení staveniště' }
  ],
  limity: [{ kuNazev: 'Prachatice', kuKod: 732630, stavebni: false, kmen: 790, podd: 3, pcText: '790/3', polozky: [
    { nazev: 'Nadmořská výška', hodnota: '665 m n. m. (Bpv)', zdroj: 'ČÚZK – DMR 5G', datum: '2026-12-09' },
    { nazev: 'Sněhová oblast', hodnota: 'doplnit ručně z normy', zdroj: 'ČSN EN 1991-1-3/NA', datum: '2026-12-09' }] }],
  zdroje: [{ nazev: 'ČÚZK – RÚIAN', datum: '2026-12-09' }]
};

test('docx: struktura balíčku a obsah', () => {
  const bytes = D.vytvorDocx(model);
  const files = unzip(bytes);
  assert.deepEqual(Object.keys(files).sort(), ['[Content_Types].xml', '_rels/.rels', 'word/_rels/document.xml.rels', 'word/document.xml', 'word/styles.xml']);
  const doc = files['word/document.xml'];
  assert.match(doc, /<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"\/>/, 'A4 na šířku');
  assert.equal((doc.match(/<w:tblHeader\/>/g) || []).length, 2, 'opakované záhlaví obou tabulek');
  assert.match(files['word/styles.xml'], /<w:sz w:val="20"\/>/, 'písmo 10 pt');
  assert.ok(doc.indexOf('st. 1') < doc.indexOf('790/3'), 'stavební parcely před pozemkovými');
  assert.match(doc, /Celkem \(2 parcel\)/); assert.match(doc, />12,5</); assert.match(doc, />230</); assert.match(doc, />3\s895</);
  assert.match(doc, /&amp; DTS &lt;test&gt;/, 'escapování');
  assert.match(doc, /doplnit ručně/); assert.match(doc, /informativní podklad/); assert.match(doc, /údaje ke dni 9\. 12\. 2026/);
  assert.match(doc, /podíl 1\/2/);
  if (process.env.IPOZ_DOCX_OUT) fs.writeFileSync(path.resolve(process.env.IPOZ_DOCX_OUT), bytes);
});
