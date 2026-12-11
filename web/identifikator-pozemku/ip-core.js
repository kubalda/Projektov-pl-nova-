/* Identifikátor pozemku – jádro bez síťových volání (testuje se v Node: tests/identifikator-pozemku).
 * Rozbor vstupu (k.ú., p.č.), číselníky KN, ZPF, řazení a součty záborů. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IPCore = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Číselník druhů pozemku (shodný v RÚIAN i ISKN)
  const DRUH_POZEMKU = {
    2: 'orná půda', 3: 'chmelnice', 4: 'vinice', 5: 'zahrada', 6: 'ovocný sad',
    7: 'trvalý travní porost', 8: 'trvalý travní porost', 10: 'lesní pozemek',
    11: 'vodní plocha', 13: 'zastavěná plocha a nádvoří', 14: 'ostatní plocha'
  };
  // Zemědělský půdní fond = zemědělské druhy pozemku (§ 1 zák. 334/1992 Sb.)
  const DRUHY_ZPF = new Set([2, 3, 4, 5, 6, 7, 8]);
  const ZPF_NAZVY = new Set(['orná půda', 'chmelnice', 'vinice', 'zahrada', 'ovocný sad', 'trvalý travní porost']);

  const ZPUSOB_VYUZITI = {
    1: 'skleník, pařeniště', 2: 'školka', 3: 'plantáž dřevin', 4: 'les jiný než hospodářský',
    5: 'lesní pozemek, na kterém je budova', 6: 'rybník', 7: 'koryto vodního toku přirozené nebo upravené',
    8: 'koryto vodního toku umělé', 9: 'vodní nádrž přírodní', 10: 'vodní nádrž umělá', 11: 'zamokřená plocha',
    12: 'společný dvůr', 13: 'zbořeniště', 14: 'dráha', 15: 'dálnice', 16: 'silnice', 17: 'ostatní komunikace',
    18: 'ostatní dopravní plocha', 19: 'zeleň', 20: 'sportoviště a rekreační plocha', 21: 'pohřebiště',
    22: 'kulturní a osvětová plocha', 23: 'manipulační plocha', 24: 'dobývací prostor', 25: 'skládka',
    26: 'jiná plocha', 27: 'neplodná půda', 28: 'vodní plocha, na které je budova', 29: 'fotovoltaická elektrárna',
    30: 'mez, stráň'
  };

  const TYPY_DOTCENI = ['stavba', 'zařízení staveniště', 'služebnost', 'ochranné pásmo'];

  const RUCNE = 'doplnit ručně';
  const OVERIT = 'ověřit ručně';

  /** Rozbor parcelního čísla: "st. 123", "st.123/4", "p.č. 456/2", "456/2", "parc. č. 12".
   *  Vrací { stavebni, kmen, podd, text } nebo { chyba }. */
  function parseParcela(vstup) {
    let s = String(vstup == null ? '' : vstup).trim().toLowerCase().replace(/\s+/g, ' ');
    if (!s) return { chyba: 'Chybí parcelní číslo.' };
    let stavebni = false;
    const st = s.match(/^(stavební|stav\.|st\.\s*p\.\s*č\.|st\.?)\s*/);
    if (st) { stavebni = true; s = s.slice(st[0].length); }
    s = s.replace(/^(parc\.?\s*č\.?|p\.\s*č\.?|pč\.?|č\.)\s*/, '');
    if (/^st\.?\s*/.test(s)) { stavebni = true; s = s.replace(/^st\.?\s*/, ''); }
    const m = s.match(/^(\d{1,5})(?:\s*\/\s*(\d{1,3}))?$/);
    if (!m) return { chyba: `Parcelní číslo „${String(vstup).trim()}“ nerozumím. Zadejte např. „st. 123“ nebo „456/2“.` };
    const kmen = Number(m[1]);
    const podd = m[2] ? Number(m[2]) : null;
    if (kmen < 1 || (podd !== null && podd < 1)) return { chyba: `Parcelní číslo „${String(vstup).trim()}“ není platné.` };
    return { stavebni, kmen, podd, text: formatParcela(stavebni, kmen, podd) };
  }

  function formatParcela(stavebni, kmen, podd) {
    return (stavebni ? 'st. ' : '') + kmen + (podd ? '/' + podd : '');
  }

  /** Katastrální území: šestimístný kód, nebo název (případně „název (kód)“). */
  function parseKU(vstup) {
    const s = String(vstup == null ? '' : vstup).trim().replace(/\s+/g, ' ');
    if (!s) return { chyba: 'Chybí katastrální území.' };
    const kod = s.match(/(?:^|\D)(\d{6})(?:\D|$)/);
    if (kod) return { kod: Number(kod[1]) };
    if (/\d/.test(s)) return { chyba: `Kód k.ú. „${s}“ má mít 6 číslic.` };
    return { nazev: s.replace(/^k\.\s*ú\.\s*/i, '') };
  }

  const parseCislo = (v) => {
    const s = String(v == null ? '' : v).trim().replace(/\s/g, '').replace(/m2|m²/i, '').replace(',', '.');
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
  };

  function normTyp(v) {
    const s = String(v == null ? '' : v).trim().toLowerCase();
    if (!s) return '';
    if (s.startsWith('stav')) return 'stavba';
    if (s.startsWith('zař') || s.startsWith('zar') || s.includes('staveni')) return 'zařízení staveniště';
    if (s.startsWith('služ') || s.startsWith('sluz') || s.includes('břem') || s.includes('brem')) return 'služebnost';
    if (s.includes('pásm') || s.includes('pasm') || s === 'op') return 'ochranné pásmo';
    return s;
  }

  /** Text vložený z Excelu / schránky (tabulátory, středníky nebo „k.ú.; p.č.“ na řádek).
   *  Sloupce: k.ú. | p.č. | zábor trvalý m² | zábor dočasný m² | typ dotčení */
  function parseVlozeno(text) {
    const radky = [];
    const chyby = [];
    String(text || '').split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) return;
      let cols = line.includes('\t') ? line.split('\t') : line.split(';');
      if (cols.length === 1) {
        // „Prachatice 456/2“ – poslední slovo je p.č.
        const m = line.trim().match(/^(.*?)[\s,]+((?:st\.?\s*)?\d+(?:\/\d+)?)$/i);
        if (m) cols = [m[1], m[2]];
      }
      cols = cols.map((c) => c.trim());
      const p = parseParcela(cols[1]);
      if (i === 0 && p.chyba && /k\.?\s*ú|katastr|parc/i.test(line)) return; // hlavička tabulky
      const r = { ku: cols[0] || '', pc: cols[1] || '', zaborTrvaly: cols[2] || '', zaborDocasny: cols[3] || '', typ: normTyp(cols[4]) };
      if (p.chyba) chyby.push(`Řádek ${i + 1}: ${p.chyba}`);
      radky.push(r);
    });
    return { radky, chyby };
  }

  function jeZPF(druhKodNeboNazev) {
    if (druhKodNeboNazev == null || druhKodNeboNazev === '') return null;
    if (typeof druhKodNeboNazev === 'number') return DRUHY_ZPF.has(druhKodNeboNazev);
    return ZPF_NAZVY.has(String(druhKodNeboNazev).trim().toLowerCase());
  }

  /** BPEJ: kód 5 číslic (RÚIAN uvádí bez teček, např. 22614 nebo 2614 bez úvodní nuly) → „2.26.14“ */
  function formatBPEJ(kod) {
    const s = String(kod == null ? '' : kod).replace(/\D/g, '');
    if (!s) return '';
    const p = s.padStart(5, '0');
    return p[0] + '.' + p.slice(1, 3) + '.' + p.slice(3);
  }

  /** Řazení podle k.ú. (název), pak p.č. – stavební před pozemkovými, kmen, poddělení. */
  function porovnej(a, b) {
    const ka = (a.kuNazev || '').localeCompare(b.kuNazev || '', 'cs') || (a.kuKod || 0) - (b.kuKod || 0);
    if (ka) return ka;
    if (!!a.stavebni !== !!b.stavebni) return a.stavebni ? -1 : 1;
    return (a.kmen || 0) - (b.kmen || 0) || (a.podd || 0) - (b.podd || 0);
  }

  function soucty(radky) {
    let trvaly = 0, docasny = 0, vymera = 0;
    radky.forEach((r) => {
      const t = parseCislo(r.zaborTrvaly), d = parseCislo(r.zaborDocasny);
      if (Number.isFinite(t)) trvaly += t;
      if (Number.isFinite(d)) docasny += d;
      if (Number.isFinite(r.vymera)) vymera += r.vymera;
    });
    return { trvaly, docasny, vymera, pocet: radky.length };
  }

  const fmtCislo = (n) => (n == null || n === '' || !Number.isFinite(Number(n))) ? '' :
    Number(n).toLocaleString('cs-CZ', { maximumFractionDigits: 2 });

  /** Seznam unikátních LV (k.ú. + číslo LV) – pro stažení výpisů. */
  function unikatniLV(radky) {
    const m = new Map();
    radky.forEach((r) => {
      if (!r.lv) return;
      const k = r.kuKod + '|' + r.lv;
      if (!m.has(k)) m.set(k, { kuKod: r.kuKod, kuNazev: r.kuNazev, lv: r.lv, parcely: [] });
      m.get(k).parcely.push(r.pcText);
    });
    return [...m.values()].sort((a, b) => a.kuNazev.localeCompare(b.kuNazev, 'cs') || a.lv - b.lv);
  }

  return {
    DRUH_POZEMKU, DRUHY_ZPF, ZPUSOB_VYUZITI, TYPY_DOTCENI, RUCNE, OVERIT,
    parseParcela, formatParcela, parseKU, parseCislo, normTyp, parseVlozeno,
    jeZPF, formatBPEJ, porovnej, soucty, fmtCislo, unikatniLV
  };
}));
