/*
 * vv-data.js – data a výpočet protokolu o určení vnějších vlivů
 * Zdroj: PNE 33 0000-2 ed.6 vč. změny Z1 (tabulky 6 a 7, přílohy 2 a 3, kap. 7)
 *        PNE 33 0000-1 ed.7 vč. opravy 1 (čl. 2.1.1 – členění prostorů)
 * Hodnoty jsou přepsané z norem 1:1 (u AM ponechán zápis normy, např. „2-8“).
 * Uživatel volí jen zařízení; vše ostatní se určí odsud.
 */
(function (root) {
  'use strict';

  const INFLUENCES = ['AA', 'AB', 'AC', 'AD', 'AE', 'AF', 'AG', 'AH', 'AK', 'AL', 'AM', 'AN', 'AP', 'AQ', 'AR', 'AS', 'AT', 'AU', 'BA', 'BB', 'BC', 'BD', 'BE', 'CA', 'CB'];

  const NAMES = {
    AA: 'Teplota okolí', AB: 'Atmosférické podmínky', AC: 'Nadmořská výška', AD: 'Výskyt vody', AE: 'Cizí pevná tělesa',
    AF: 'Korozivní a znečišťující látky', AG: 'Mechanické namáhání – rázy', AH: 'Vibrace', AK: 'Rostlinstvo a plísně',
    AL: 'Živočichové', AM: 'Elektromagnetická, elektrostatická a ionizující působení', AN: 'Sluneční záření', AP: 'Seismické účinky',
    AQ: 'Bouřková činnost', AR: 'Pohyb vzduchu', AS: 'Vítr', AT: 'Sněhová pokrývka', AU: 'Námraza',
    BA: 'Schopnost osob', BB: 'Elektrický odpor lidského těla', BC: 'Dotyk osob s potenciálem země',
    BD: 'Podmínky úniku v případě nebezpečí', BE: 'Povaha zpracovávaných nebo skladovaných látek',
    CA: 'Stavební materiály', CB: 'Konstrukce budovy'
  };

  // Typy prostoru (PNE 33 0000-2, kap. 7)
  const SPACES = {
    I: 'vnitřní prostor – plně klimatizovaná místa',
    II: 'vnitřní prostor s trvalou regulací teploty',
    III: 'vnitřní prostor s možností regulace teploty',
    IV: 'vnitřní prostor bez regulace teploty',
    V: 'pod přístřeškem',
    VI: 'prostor přímo vystavený působení venkovního klimatu'
  };

  // Tabulka 6 – standardní vnější vlivy. 'V' = variabilní (viz tab. 7), '-' = nevyhodnocuje se.
  // Pořadí hodnot odpovídá INFLUENCES.
  const T6 = {
    I:   ['5', '5', '1', '1', '1', '1', '1', '1', '1', '1', '2-1', '1', '1', '1', '1', '-', '-', '-', '5', '1', '2', '1', '1', '1', '1'],
    II:  ['5', '5', '1', '1', '1', '1', 'V', 'V', '1', '1', '2-8', '2', '1', 'V', '1', '-', '-', '-', '5', '1', '2', '1', '1', '1', '1'],
    III: ['5', '5', '1', '2', '1', '1', 'V', 'V', '1', '1', '2-8', '2', '1', 'V', '1', '-', '-', '-', '5', '2', '3', '1', '1', '1', '1'],
    IV:  ['4', '4', '1', '2', '1', '1', 'V', 'V', '1', '1', '2-8', '2', '1', 'V', '1', '-', '-', '-', '5', '2', '3', '1', '1', '1', '1'],
    // AR ve venkovním prostoru a pod přístřeškem se nevyhodnocuje – obsažen ve vlivu AS (čl. 6.1)
    V:   ['8', '8', '1', '3', 'V', 'V', 'V', 'V', 'V', 'V', 'V', '3', '1', 'V', '-', 'V', 'V', 'V', '5', '2', '3', '1', '1', '1', '1'],
    VI:  ['8', '8', '1', '4', 'V', 'V', 'V', 'V', 'V', 'V', 'V', '3', '1', 'V', '-', 'V', 'V', 'V', '5', '2', '3', '1', '1', '1', '1']
  };

  // Tabulka 7 – variabilní vnější vlivy (rozsahy tříd)
  const T7 = {
    II:  { AG: '1–2', AH: '1–2', AQ: '1–2' },
    III: { AG: '1–2', AH: '1–2', AQ: '1–2' },
    IV:  { AG: '1–2', AH: '1–2', AQ: '1–2' },
    V:   { AE: '2–6', AF: '1–3', AG: '1–2', AH: '1–2', AK: '1–2', AL: '2', AM: '2-31', AQ: '3', AS: '1–3', AT: '1–3', AU: '1–4' },
    VI:  { AE: '2–6', AF: '1–3', AG: '1–2', AH: '1–2', AK: '1–2', AL: '2', AM: '2-31', AQ: '3', AS: '1–3', AT: '1–3', AU: '1–4' }
  };

  // Poznámky k tabulkám 6 a 7, které se do protokolu vypíšou podle zvolených prostorů
  const NOTES = {
    AB_V: 'Prostor V je třeba řešit tak, aby jeho střecha při slunečných dnech nezvyšovala teplotu přes 40 °C pod přístřeškem. Potom lze navrhnout elektrické zařízení pro třídu AB8 nebo pro složení tříd AB3 s AB5; kde to nejde technickými opatřeními docílit, uvažuje se třída AB7 (tab. 6, pozn. 3).',
    AD_34: 'V prostorech III a IV se připouští možnost občasné kondenzace vodních par (tab. 6, pozn. 4).',
    AN_24: 'Pro prostor II až IV je stanovena třída AN2 s ohledem na možnost prostor s okny; v prostorách bez oken (např. transformovny vn/nn ve sklepních prostorách) postačuje třída AN1 (tab. 6, pozn. 6).',
    BA: 'S ohledem na energetické provozy se předpokládá přístup osob s odbornou způsobilostí – třída BA5 (připouští se i BA4 – osoby poučené, za dodržení podmínek jejich bezpečnosti). Ochranu neživých částí, ke kterým se mohou na veřejných prostranstvích přiblížit a dotýkat osoby-laici (BA1), je třeba řešit (tab. 6, pozn. 8).',
    BC: 'Třída vlivu BC3 je přípustná pro obsluhu zařízení osobami se schopností BA5 (tab. 6, pozn. 9).',
    BE: 'Pro prostor rozvodných zařízení je požadováno provedení odpovídající třídě BE1; prostor se stanovištěm olejových transformátorů, tlumivek a vypínačů odpovídá třídě BE2 (tab. 6, pozn. 10).',
    AF_VVI: 'Pro energetická zařízení provést opatření tak, aby prostor nebyl ve třídě AF4, protože je potom definován jako zvlášť nebezpečný (tab. 7, pozn. 3).',
    AGAH: 'V případě, že vlivy AG a AH jsou oba ve třídě 1, je prostor normální (tab. 7, pozn. 4).',
    AQ_24: 'Třída AQ1 až AQ2 platí u zařízení, která nejsou napájena z venkovního vedení (tab. 7, pozn. 5).',
    AR: 'Vliv AR (pohyb vzduchu) se v prostorách venkovních a pod přístřeškem nevyhodnocuje – je obsažen ve vlivu AS (vítr), čl. 6.1. Vlivy AS, AT a AU se ve vnitřních prostorách nevyskytují.'
  };

  // Druhy zařízení – PNE 33 0000-2, příloha 2 (vnitřní) a příloha 3 (venkovní a pod přístřeškem)
  // result: zařazení prostoru dle PNE 33 0000-1; overrides: odchylka od standardu uvedená v příloze
  const DEVICES = [
    // ── příloha 3 ──
    { id: 'kab-zem', group: 'venku', name: 'Kabelové vedení v zemi', space: 'VI', result: 'NEBEZPEČNÝ',
      notes: ['Kabelové vedení v zemi je zařazeno do typu prostoru VI, protože je vystaveno s určitým časovým zpožděním a věcným omezením působení vlivu AB8 (příloha 3, pozn. 2).'] },
    { id: 'kab-skrine', group: 'venku', name: 'Kabelové vedení – kabelové skříně', space: 'V', result: 'NEBEZPEČNÝ' },
    { id: 'kab-zaves', group: 'venku', name: 'Kabelové vedení závěsné – izolované vodiče ve vzduchu', space: 'VI', result: 'NEBEZPEČNÝ' },
    { id: 'venk-vedeni', group: 'venku', name: 'Venkovní vedení zvn, vvn, vn a nn', space: 'VI', result: 'NEBEZPEČNÝ' },
    { id: 'ts-stozar', group: 'venku', name: 'TS vn/nn stožárová', space: 'VI', result: 'NEBEZPEČNÝ' },
    { id: 'ts-blok', group: 'venku', name: 'TS vn/nn bloková', space: 'VI', result: 'NEBEZPEČNÝ',
      notes: ['Blokové TS vn/nn jsou zařazeny do typu prostoru VI jako celek. Jejich výrobce odpovídá za provedení vnitřního elektrického zařízení vn i nn dle podmínek pro prostor typu IV (příloha 3, pozn. 3).'] },
    { id: 'venk-rozvodna', group: 'venku', name: 'Venkovní rozvodna', space: 'VI', result: 'NEBEZPEČNÝ' },
    { id: 'venk-trafo', group: 'venku', name: 'Venkovní stanoviště trafa / tlumivky', space: 'VI', result: 'NEBEZPEČNÝ' },
    // ── příloha 2 ──
    { id: 'ts-kiosk', group: 'uvnitr', name: 'TS vn/nn kiosková', space: 'IV', result: 'NEBEZPEČNÝ' },
    { id: 'ts-vest', group: 'uvnitr', name: 'TS vn/nn vestavěná', space: 'III', result: 'NEBEZPEČNÝ' },
    { id: 'ts-vest-pod', group: 'uvnitr', name: 'TS vn/nn vestavěná – podzemí', space: 'IV', result: 'NEBEZPEČNÝ' },
    { id: 'rozv-nn', group: 'uvnitr', name: 'Vnitřní rozvodna nn', space: 'III', result: 'NEBEZPEČNÝ' },
    { id: 'rozv-vn', group: 'uvnitr', name: 'Vnitřní rozvodna vn', space: 'IV', result: 'NEBEZPEČNÝ' },
    { id: 'vnitr-trafo', group: 'uvnitr', name: 'Vnitřní stanoviště trafa / tlumivky', space: 'IV', result: 'NEBEZPEČNÝ' },
    { id: 'kolektor', group: 'uvnitr', name: 'Kabelové kolektory, kabelové prostory', space: 'IV', result: 'NEBEZPEČNÝ',
      notes: ['Jsou-li kabelová vedení v městských kolektorech včetně dalších inženýrských zařízení (zejména plynová vedení), musí být provedeno samostatné vyhodnocení a přijata řešení pro případ prostoru zvlášť nebezpečného (kap. 7, pozn. 1).'] },
    { id: 'ochrany', group: 'uvnitr', name: 'Místnost ochran el. stanice', space: 'III', result: 'NEBEZPEČNÝ' },
    { id: 'domek-3', group: 'uvnitr', name: 'Domek ochran (s možností regulace teploty)', space: 'III', result: 'NEBEZPEČNÝ' },
    { id: 'domek-4', group: 'uvnitr', name: 'Domek ochran (bez regulace teploty)', space: 'IV', result: 'NEBEZPEČNÝ' },
    { id: 'dozorna', group: 'uvnitr', name: 'Dozorna el. stanice', space: 'II', result: 'NEBEZPEČNÝ' },
    { id: 'ridici', group: 'uvnitr', name: 'Místnost řídící techniky v el. stanici, VF místnost', space: 'II', result: 'NEBEZPEČNÝ' },
    { id: 'vypocetni', group: 'uvnitr', name: 'Místnost výpočetní a řídící techniky', space: 'I', result: 'NORMÁLNÍ' },
    { id: 'kompresor', group: 'uvnitr', name: 'Kompresorovna', space: 'III', result: 'NEBEZPEČNÝ' },
    { id: 'akumulator', group: 'uvnitr', name: 'Akumulátorovna', space: 'IV', result: 'NEBEZPEČNÝ', overrides: { AF: '3' },
      notes: ['Akumulátorovny je třeba řešit v provedení do třídy AF3 (tab. 6, pozn. 5). Vnější vlivy (zejména AF a BE) je třeba vyhodnotit s ohledem na typ použitých akumulátorů dle ČSN EN IEC 62485-2 (příloha 2, pozn. 3).'] },
    { id: 'olej-hosp', group: 'uvnitr', name: 'Olejové hospodářství', space: 'III', result: 'NEBEZPEČNÝ', overrides: { BE: '2', AM: '1–2', AQ: '1' },
      notes: ['V prostorech olejového hospodářství, skladu olejů a skladu technických plynů se požadují třídy vlivu AM1–2 a AQ1 (příloha 2, pozn. 2). Odchylka od standardu: BE2.'] },
    { id: 'olej-sklad', group: 'uvnitr', name: 'Sklad olejů', space: 'IV', result: 'NEBEZPEČNÝ', overrides: { BE: '2', AM: '1–2', AQ: '1' },
      notes: ['V prostorech olejového hospodářství, skladu olejů a skladu technických plynů se požadují třídy vlivu AM1–2 a AQ1 (příloha 2, pozn. 2). Odchylka od standardu: BE2.'] },
    { id: 'plyny', group: 'uvnitr', name: 'Sklad technických plynů', space: 'IV', result: 'NEBEZPEČNÝ', overrides: { AM: '1–2', AQ: '1' },
      notes: ['V prostorech skladu technických plynů se požadují třídy vlivu AM1–2 a AQ1 (příloha 2, pozn. 2).'] }
  ];

  const RANK = { 'NORMÁLNÍ': 0, 'NEBEZPEČNÝ': 1, 'ZVLÁŠŤ NEBEZPEČNÝ': 2 };

  /** Řádky standardních a variabilních vlivů pro jedno zařízení. */
  function deviceRows(dev) {
    const std = {}, vari = {};
    INFLUENCES.forEach((k, i) => {
      let s = T6[dev.space][i];
      let v = '';
      if (s === 'V') { v = (T7[dev.space] || {})[k] || ''; s = ''; }
      else if (s === '-') { s = ''; }
      std[k] = s; vari[k] = v;
    });
    // odchylky od standardu dané přílohou 2 (požadovaná třída je pevná, ne variabilní)
    if (dev.overrides) Object.entries(dev.overrides).forEach(([k, val]) => { std[k] = val; vari[k] = ''; });
    return { std, vari };
  }

  // ── Minimální stupeň ochrany krytem (IP kód) – PNE 33 0000-2, příloha 4 ──
  // Pro každou třídu vlivu [1. číslice, 2. číslice]; neuvedené třídy krytí nepředepisují.
  const IP_RULES = {
    AA: { 1: [2, 0], 2: [2, 0], 3: [2, 0], 7: [2, 0], 8: [2, 0] },
    AB: { 1: [2, 1], 2: [2, 1], 3: [2, 1], 4: [2, 1], 6: [2, 1], 7: [2, 1], 8: [2, 1] },
    AD: { 1: [0, 0], 2: [0, 1], 3: [0, 3], 4: [0, 4] },
    AE: { 1: [0, 0], 2: [3, 0], 3: [4, 0], 4: [5, 0], 5: [5, 0], 6: [6, 0] },
    AF: { 2: [4, 4], 3: [4, 4], 4: [5, 4] },
    AK: { 2: [4, 4] },
    AL: { 2: [4, 4] },
    BA: { 1: [2, 0], 2: [3, 0] },
    BE: { 2: [4, 3] }
  };
  // třídy z hodnoty „4“, „1–3“, „1-2“ → [nejnižší, nejvyšší]
  const classRange = (v) => {
    const m = String(v || '').match(/^(\d+)(?:\s*[–-]\s*(\d+))?$/);
    return m ? [+m[1], +(m[2] || m[1])] : null;
  };
  function ipCode(std, vari) {
    const lo = [0, 0], hi = [0, 0];
    Object.keys(IP_RULES).forEach((k) => {
      const rg = classRange(std[k] || vari[k]);
      if (!rg) return;
      const at = (c) => IP_RULES[k][c];
      for (let c = rg[0]; c <= rg[1]; c++) {
        const ip = at(c); if (!ip) continue;
        hi[0] = Math.max(hi[0], ip[0]); hi[1] = Math.max(hi[1], ip[1]);
        if (c === rg[0]) { lo[0] = Math.max(lo[0], ip[0]); lo[1] = Math.max(lo[1], ip[1]); }
      }
    });
    const fmt = (a) => 'IP' + a[0] + a[1];
    const ad = classRange(std.AD || vari.AD);
    const rec = ad && ad[1] >= 4 ? 'pro AD4 se doporučuje minimálně IP44' : ad && ad[1] >= 2 ? 'pro AD2 až AD3 se doporučuje přednostně IP43' : '';
    return { min: fmt(lo), max: fmt(hi), rec };
  }

  /** Vyhodnocení celého protokolu pro zvolená zařízení. */
  function evaluate(deviceIds) {
    const devices = deviceIds.map((id) => DEVICES.find((d) => d.id === id)).filter(Boolean);
    const CH = { I: '7.1', II: '7.2', III: '7.3', IV: '7.4', V: '7.5', VI: '7.6' };
    const items = devices.map((d) => {
      const rows = deviceRows(d);
      const variable = INFLUENCES.filter((k) => rows.vari[k]);
      const deviations = Object.entries(d.overrides || {}).map(([k, v]) => k + v);
      return Object.assign({
        device: d, spaceName: SPACES[d.space], ip: ipCode(rows.std, rows.vari), variable, deviations,
        reason: `typ prostoru ${d.space}` + (variable.length ? `, variabilní vnější vlivy ${variable.join(', ')}` : ', bez variabilních vnějších vlivů') +
          ` → prostor ${d.result.toLowerCase()} (PNE 33 0000-2 příloha ${d.group === 'venku' ? 3 : 2}, čl. ${CH[d.space]})`
      }, rows);
    });
    let rating = null;
    devices.forEach((d) => { if (rating === null || RANK[d.result] > RANK[rating]) rating = d.result; });
    // poznámky z norem jen ty, které se zvolených prostorů týkají
    const spaces = new Set(devices.map((d) => d.space));
    const has = (...s) => s.some((x) => spaces.has(x));
    const notes = [];
    if (has('V')) notes.push(NOTES.AB_V);
    if (has('III', 'IV')) notes.push(NOTES.AD_34);
    if (has('II', 'III', 'IV')) notes.push(NOTES.AN_24, NOTES.AGAH, NOTES.AQ_24);
    if (has('V', 'VI')) notes.push(NOTES.AF_VVI, NOTES.AGAH);
    if (devices.length) notes.push(NOTES.BA);
    if (has('III', 'IV', 'V', 'VI')) notes.push(NOTES.BC);
    if (has('II', 'III', 'IV', 'V', 'VI')) notes.push(NOTES.BE);
    notes.push(NOTES.AR);
    devices.forEach((d) => (d.notes || []).forEach((n) => notes.push(n)));
    return { items, rating, notes: Array.from(new Set(notes)) };
  }

  const DOCS = 'PNE 33 0000-2 ed.6 vč. změny Z1, PNE 33 0000-1 ed.7 vč. opravy 1, ČSN 33 2000-5-51 ed.3+Z1+Z2 vč. opravy 1, ČSN EN 60721-2-1, ČSN EN IEC 60721-2-2 ed.2, ČSN EN 50341-1 ed.2';

  const api = { INFLUENCES, NAMES, SPACES, T6, T7, DEVICES, NOTES, DOCS, deviceRows, evaluate, ipCode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VV = api;
})(typeof window !== 'undefined' ? window : globalThis);
