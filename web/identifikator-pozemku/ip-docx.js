/* Identifikátor pozemku – výstup do Wordu (.docx) bez knihoven: WordprocessingML + ZIP (metoda STORE).
 * A4 na šířku, písmo Arial 10 pt v tabulkách, opakované záhlaví tabulek, součty záborů. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ip-core.js'));
  else root.IPDocx = factory(root.IPCore);
}(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';

  // ── ZIP (bez komprese) ──
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  const utf8 = (s) => new TextEncoder().encode(s);

  function zip(files) {
    const parts = [], central = [];
    let offset = 0;
    const d = new Date();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    files.forEach(({ name, data }) => {
      const nameB = utf8(name), body = typeof data === 'string' ? utf8(data) : data, crc = crc32(body);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
      h.setUint32(18, body.length, true); h.setUint32(22, body.length, true); h.setUint16(26, nameB.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), nameB, body);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true); c.setUint32(16, crc, true); c.setUint32(20, body.length, true);
      c.setUint32(24, body.length, true); c.setUint16(28, nameB.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), nameB);
      offset += 30 + nameB.length + body.length;
    });
    const cdSize = central.reduce((s, p) => s + p.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
    const all = parts.concat(central, [new Uint8Array(e.buffer)]);
    const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
    let o = 0; all.forEach((p) => { out.set(p, o); o += p.length; });
    return out;
  }

  // ── WordprocessingML ──
  const x = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const run = (t, o = {}) => `<w:r><w:rPr>${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ''}</w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
  const para = (t, o = {}) => `<w:p><w:pPr>${o.style ? `<w:pStyle w:val="${o.style}"/>` : ''}<w:spacing w:before="${o.before || 0}" w:after="${o.after == null ? 80 : o.after}"/>${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}</w:pPr>${run(t, o)}</w:p>`;
  const cellParas = (t, o) => String(t == null ? '' : t).split('\n').map((line) => `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/>${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}</w:pPr>${run(line, o)}</w:p>`).join('');
  const cell = (t, w, o = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ''}${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}</w:tcPr>${cellParas(t, o)}</w:tc>`;

  function table(cols, rows, opt = {}) {
    const grid = cols.map((c) => `<w:gridCol w:w="${c.w}"/>`).join('');
    const head = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${cols.map((c) => cell(c.h, c.w, { b: true, fill: 'D9E2F3', jc: c.jc })).join('')}</w:tr>`;
    const body = rows.map((r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.cells
      ? r.cells.map((c) => cell(c.t, c.w, c)).join('')
      : cols.map((c, i) => cell(r[i], c.w, { jc: c.jc, color: r.color && r.color[i] })).join('')}</w:tr>`).join('');
    const total = cols.reduce((s, c) => s + c.w, 0);
    return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:tblLayout w:type="fixed"/>
<w:tblBorders><w:top w:val="single" w:sz="4" w:color="404040"/><w:left w:val="single" w:sz="4" w:color="404040"/><w:bottom w:val="single" w:sz="4" w:color="404040"/><w:right w:val="single" w:sz="4" w:color="404040"/><w:insideH w:val="single" w:sz="4" w:color="404040"/><w:insideV w:val="single" w:sz="4" w:color="404040"/></w:tblBorders>
<w:tblCellMar><w:left w:w="50" w:type="dxa"/><w:right w:w="50" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${head}${body}${opt.footer || ''}</w:tbl>`;
  }

  const fmtDatum = (iso) => iso ? iso.slice(0, 10).split('-').reverse().map(Number).join('. ') : '';

  /** model: { projekt, datum, radky[], limity[{ kuNazev, pcText, polozky[{nazev, hodnota, zdroj, datum}] }], zdroje[{nazev, datum}] } */
  function documentXml(m) {
    const S = [
      { h: 'Katastrální území\n(název, kód)', w: 1450 }, { h: 'Parc. č.', w: 850 }, { h: 'LV', w: 750 },
      { h: 'Vlastník / oprávněný\n(jméno, adresa, podíl)', w: 2450 }, { h: 'Druh pozemku', w: 1250 }, { h: 'Způsob využití', w: 1250 },
      { h: 'Výměra parcely [m²]', w: 950, jc: 'right' }, { h: 'Zábor trvalý [m²]', w: 1000, jc: 'right' }, { h: 'Zábor dočasný [m²]', w: 1000, jc: 'right' },
      { h: 'Typ dotčení', w: 1150 }, { h: 'Způsob ochrany', w: 1450 }, { h: 'Poznámka', w: 1588 }
    ];
    const radky = m.radky.slice().sort(Core.porovnej);
    const rows = radky.map((r) => [
      `${r.kuNazev || ''}\n${r.kuKod || ''}`, r.pcText, r.lv || 'doplnit', r.vlastnik || Core.RUCNE, r.druh || '', r.vyuziti || '',
      Core.fmtCislo(r.vymera), Core.fmtCislo(Core.parseCislo(r.zaborTrvaly)), Core.fmtCislo(Core.parseCislo(r.zaborDocasny)),
      r.typ || '', (r.ochrana && r.ochrana.length ? r.ochrana.join(', ') : (r.lv ? '' : Core.RUCNE)), r.poznamka || ''
    ]);
    rows.forEach((row) => { row.color = row.map((v) => (v === Core.RUCNE || v === Core.OVERIT || v === 'doplnit' ? 'C00000' : null)); });
    const sum = Core.soucty(radky);
    const wLeft = S.slice(0, 6).reduce((s, c) => s + c.w, 0);
    const footer = `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(`Celkem (${sum.pocet} parcel)`, wLeft, { b: true, span: 6, fill: 'F2F2F2' })}${cell(Core.fmtCislo(sum.vymera), S[6].w, { b: true, jc: 'right', fill: 'F2F2F2' })}${cell(Core.fmtCislo(sum.trvaly), S[7].w, { b: true, jc: 'right', fill: 'F2F2F2' })}${cell(Core.fmtCislo(sum.docasny), S[8].w, { b: true, jc: 'right', fill: 'F2F2F2' })}${cell('', S[9].w + S[10].w + S[11].w, { span: 3, fill: 'F2F2F2' })}</w:tr>`;

    const L = [{ h: 'Katastrální území', w: 1700 }, { h: 'Parc. č.', w: 950 }, { h: 'Limit / údaj', w: 3000 }, { h: 'Výsledek', w: 4600 }, { h: 'Zdroj', w: 3688 }, { h: 'Datum', w: 1200 }];
    const lrows = [];
    m.limity.slice().sort((a, b) => Core.porovnej(a, b)).forEach((p) => p.polozky.forEach((it, i) => {
      const row = [i ? '' : p.kuNazev, i ? '' : p.pcText, it.nazev, it.hodnota, it.zdroj || '', fmtDatum(it.datum)];
      row.color = [null, null, null, /nedostupné|ověřit|doplnit/i.test(it.hodnota) ? 'C00000' : null, null, null];
      lrows.push(row);
    }));

    const body = [
      para(m.projekt ? `Stavba: ${m.projekt}` : '', { sz: 22, b: true, after: 40 }),
      para('A – Průvodní zpráva: Soupis dotčených pozemků', { style: 'Nadpis1', after: 120 }),
      table(S, rows, { footer }),
      para('Údaje „doplnit ručně“ nejsou ve veřejných zdrojích (vlastníci a LV jsou jen ve výpisu z katastru nemovitostí). Vlastníci nejsou z REST API KN dostupní.', { sz: 18, i: true, before: 80 }),
      `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`,
      para('B – Přehled limitů území a územního plánu po parcelách', { style: 'Nadpis1', after: 120 }),
      para('Podklad pro souhrnnou technickou zprávu (část B).', { sz: 20, after: 120 }),
      table(L, lrows),
      para('Zdroje dat a datum, ke kterému údaje platí', { style: 'Nadpis2', before: 240 }),
      ...m.zdroje.map((z) => para(`• ${z.nazev} – údaje ke dni ${fmtDatum(z.datum)}`, { sz: 20, after: 20 })),
      para(`Soupis sestaven ${fmtDatum(m.datum)} aplikací Identifikátor pozemku (SB projekt).`, { sz: 20, before: 120 }),
      para('Jde o informativní podklad. Údaje z veřejných mapových služeb nejsou právně závazné a před podáním dokumentace je nutné je ověřit (výpis z KN, územně plánovací dokumentace, vyjádření správců).', { sz: 20, i: true })
    ].join('');
    const sect = '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="851" w:right="851" w:bottom="851" w:left="851" w:header="425" w:footer="425" w:gutter="0"/></w:sectPr>';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}${sect}</w:body></w:document>`;
  }

  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="cs-CZ"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Nadpis1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Nadpis2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>
</w:styles>`;

  function vytvorDocx(model) {
    return zip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'word/styles.xml', data: STYLES },
      { name: 'word/document.xml', data: documentXml(model) }
    ]);
  }

  return { vytvorDocx, documentXml, zip, crc32 };
}));
