/*
 * dm-data.js – katalog demontovaného materiálu a kódy odpadů
 * Kódy a názvy odpadů: vyhláška č. 8/2021 Sb., o Katalogu odpadů (kategorie O = ostatní, N = nebezpečný).
 * Hmotnosti:
 *   - položky se zdrojem 'PNE 34 8401, příl. xx' jsou přepsané z normy (konzoly a výzbroj venkovního vedení nn),
 *   - položky se zdrojem ORIENT jsou orientační výchozí hodnoty – uživatel je může ve výkazu přepsat;
 *     nahradí se, až budou k dispozici podklady (normy, katalogy výrobců).
 * Položka: { id, g (skupina), name, unit, code, src, kg }  nebo s variantami { ..., vars: [[popis, kg], ...] }
 * Položka z více frakcí (např. transformátor = olej + zbytek): parts: [[popis, kód, kg], ...] místo code/kg.
 */
(function (root) {
  'use strict';

  const CODES = {
    '13 03 07': ['Minerální nechlorované izolační a teplonosné oleje', 'N'],
    '16 02 09': ['Transformátory a kondenzátory obsahující PCB', 'N'],
    '16 02 13': ['Vyřazená zařízení obsahující nebezpečné složky neuvedená pod čísly 16 02 09 až 16 02 12', 'N'],
    '16 02 14': ['Vyřazená zařízení neuvedená pod čísly 16 02 09 až 16 02 13', 'O'],
    '16 06 01': ['Olověné akumulátory', 'N'],
    '17 01 01': ['Beton', 'O'],
    '17 01 03': ['Tašky a keramické výrobky', 'O'],
    '17 02 01': ['Dřevo', 'O'],
    '17 02 02': ['Sklo', 'O'],
    '17 02 03': ['Plasty', 'O'],
    '17 02 04': ['Sklo, plasty a dřevo obsahující nebezpečné látky nebo nebezpečnými látkami znečištěné', 'N'],
    '17 03 02': ['Asfaltové směsi neuvedené pod číslem 17 03 01', 'O'],
    '17 04 01': ['Měď, bronz, mosaz', 'O'],
    '17 04 02': ['Hliník', 'O'],
    '17 04 03': ['Olovo', 'O'],
    '17 04 05': ['Železo a ocel', 'O'],
    '17 04 07': ['Směsné kovy', 'O'],
    '17 04 10': ['Kabely obsahující ropné látky, uhelný dehet a jiné nebezpečné látky', 'N'],
    '17 04 11': ['Kabely neuvedené pod číslem 17 04 10', 'O'],
    '17 05 04': ['Zemina a kamení neuvedené pod číslem 17 05 03', 'O'],
    '17 06 05': ['Stavební materiály obsahující azbest', 'N'],
    '17 09 04': ['Směsné stavební a demoliční odpady neuvedené pod čísly 17 09 01, 17 09 02 a 17 09 03', 'O'],
  };

  const GROUPS = [
    ['konzoly', 'Konzoly a výzbroj venkovního vedení nn', 'PNE 34 8401'],
    ['vodice', 'Vodiče venkovního vedení', 'orientační hmotnosti, délka = součet délek všech vodičů'],
    ['podpery', 'Podpěrné body, izolátory a přístroje', 'orientační hmotnosti'],
    ['kabely', 'Kabelová vedení', 'orientační hmotnosti, délka = délka kabelu (u jednožilových každá žíla zvlášť)'],
    ['ts', 'Trafostanice, rozvaděče a skříně', 'orientační hmotnosti'],
    ['stavba', 'Zemní a stavební práce', 'orientační objemové hmotnosti'],
  ];

  const ORIENT = 'orientační';
  const P = (n) => 'PNE 34 8401, příl. ' + String(n).padStart(2, '0');
  const FE = '17 04 05';

  const ITEMS = [
    // ── Konzoly a výzbroj nn – PNE 34 8401 (hmotnosti z normy) ──
    { id: 'k1200', g: 'konzoly', name: 'Konzola 1 200', note: 'jednoduché sloupy, DBV, koncová na zeď', unit: 'ks', code: FE, src: P(1), kg: 9 },
    { id: 'k1530', g: 'konzoly', name: 'Konzola 1 530', note: 'sloupy DBW, Š a A', unit: 'ks', code: FE, src: P(2), kg: 11.4 },
    { id: 'k1380', g: 'konzoly', name: 'Konzola 1 380 praporcová', note: 'jednoduché sloupy', unit: 'ks', code: FE, src: P(3), kg: 10.9 },
    { id: 'k600', g: 'konzoly', name: 'Konzola 600', note: 'odbočení přípojky, dvouvodičové vedení', unit: 'ks', code: FE, src: P(4), kg: 4.8 },
    { id: 'k1070', g: 'konzoly', name: 'Konzola 1 070', note: 'pro střešníky', unit: 'ks', code: FE, src: P(5), kg: 8.2 },
    { id: 'k1185', g: 'konzoly', name: 'Konzola 1 185 praporcová', note: 'pro střešníky', unit: 'ks', code: FE, src: P(6), kg: 10 },
    { id: 'k470', g: 'konzoly', name: 'Konzola 470', note: 'přípojky na střešníky', unit: 'ks', code: FE, src: P(7), kg: 4 },
    { id: 'pas', g: 'konzoly', name: 'Pas výztužný', unit: 'ks', code: FE, src: P(8), vars: [['830 (ke konzole 1 070)', 2.4], ['940 (ke konzole 1 200)', 2.6], ['1 250 (ke konzole 1 530)', 3.4]] },
    { id: 'kzn', g: 'konzoly', name: 'Konzola zední nosná', unit: 'ks', code: FE, src: P(9), vars: [['1 500', 10.6], ['1 900', 13.4]] },
    { id: 'kzo', g: 'konzoly', name: 'Konzola zední odbočná', unit: 'ks', code: FE, src: P(10), vars: [['1 525', 29], ['2 250', 40]] },
    { id: 'k500', g: 'konzoly', name: 'Konzola 500 zední koncová', unit: 'ks', code: FE, src: P(11), kg: 11 },
    { id: 'kiv', g: 'konzoly', name: 'Konzola pro izolované vodiče', unit: 'ks', code: FE, src: P(12), vars: [['300', 2.1], ['450', 3.2]] },
    { id: 'k490', g: 'konzoly', name: 'Konzola 490 pro sdělovací vedení', unit: 'ks', code: FE, src: P(13), kg: 3.9 },
    { id: 'dsr', g: 'konzoly', name: 'Držák střešníku rovný', unit: 'ks', code: FE, src: P(14), vars: [['600', 4.3], ['900', 6.4]] },
    { id: 'dsp', g: 'konzoly', name: 'Držák střešníku plochý', unit: 'ks', code: FE, src: P(15), kg: 2.1 },
    { id: 'koko', g: 'konzoly', name: 'Kotevní oko', unit: 'ks', code: FE, src: P(16), kg: 0.7 },
    { id: 'vz1100', g: 'konzoly', name: 'Vzpěra 1 100', note: 'praporcové a zední konzoly', unit: 'ks', code: FE, src: P(17), kg: 2.7 },
    { id: 'vzs', g: 'konzoly', name: 'Vzpěra střešníková', unit: 'ks', code: FE, src: P(18), vars: [['L 2 500', 8.5], ['L 3 500', 11.5]] },
    { id: 'str', g: 'konzoly', name: 'Střešníková trubka', unit: 'ks', code: FE, src: P(19), vars: [['přípojková ∅60, L 2 000', 8.5], ['přípojková ∅60, L 3 000', 12.5], ['přípojková ∅60, L 4 000', 16.5], ['síťová ∅76, L 3 000', 16.3], ['síťová ∅76, L 4 000', 21.6], ['síťová ∅76, L 5 000', 27], ['síťová ∅76, L 6 000', 32.5]] },
    { id: 'stu', g: 'konzoly', name: 'Svorníkový třmen úzký', unit: 'ks', code: FE, src: P(20), vars: [['D 120', 0.6], ['D 144', 0.8], ['D 270 / H 250', 1], ['D 300 / H 320', 1.3], ['D 270 / H 520', 2], ['D 300 / H 600', 2.2]] },
    { id: 'stsi', g: 'konzoly', name: 'Svorníkový třmen široký', note: 'sloupy DBW', unit: 'ks', code: FE, src: P(21), kg: 1.7 },
    { id: 'kob', g: 'konzoly', name: 'Kotevní objímka', unit: 'ks', code: FE, src: P(22), vars: [[61, 0.9], [77, 1], [120, 1.4], [140, 1.6], [160, 1.7], [180, 1.8], [200, 2], [220, 2.2], [240, 2.3], [260, 2.5], [280, 2.6]].map(([d, kg]) => ['D ' + d, kg]) },
    { id: 'rkk', g: 'konzoly', name: 'Roubík kuželový pro kladkový izolátor', unit: 'ks', code: FE, src: P(23), kg: 1.1 },
    { id: 'rkp', g: 'konzoly', name: 'Roubík kuželový pro podpěrný izolátor', unit: 'ks', code: FE, src: P(24), vars: [['L 225', 0.7], ['L 235', 0.75]] },
    { id: 'prk', g: 'konzoly', name: 'Příložka koncová', unit: 'ks', code: FE, src: P(25), kg: 0.23 },
    { id: 'prp', g: 'konzoly', name: 'Příložka průběžná', unit: 'ks', code: FE, src: P(26), kg: 0.38 },
    { id: 'pro', g: 'konzoly', name: 'Příložka pro připojení ochran (Al)', unit: 'ks', code: '17 04 02', src: P(27), kg: 0.11 },
    { id: 'kle', g: 'konzoly', name: 'Kleština', note: 'vyztužení sloupů Š, Šp, A, Ap', unit: 'ks', code: FE, src: P(28), vars: [['L 650', 3.2], ['L 1 050', 5.2]] },
    { id: 'tko', g: 'konzoly', name: 'Tyč kotevní', unit: 'ks', code: FE, src: P(29), vars: [['∅20, 2,2 m', 6], ['∅20, 1,2 m', 3.75], ['∅16, 2,2 m', 4.2], ['∅16, 1,2 m', 2.6]] },
    { id: 'shl', g: 'konzoly', name: 'Střešníková hlavice (plast)', unit: 'ks', code: '17 02 03', src: P(31), vars: [['střešník 60', 0.1], ['střešník 76', 0.2]] },
    { id: 'ook', g: 'konzoly', name: 'Objímka okapního kuželu', unit: 'ks', code: FE, src: P(32), vars: [['d 53 (vzpěra ∅51)', 0.2], ['d 62 (střešník 60)', 0.035], ['d 78 (střešník 76)', 0.045]] },
    { id: 'okk', g: 'konzoly', name: 'Okapní kužel', unit: 'ks', code: FE, src: P(33), vars: [['pro střešníkovou vzpěru', 0.08], ['pro střešník 60', 0.12], ['pro střešník 76', 0.16]] },
    { id: 'krs', g: 'konzoly', name: 'Kryt S (střešník)', unit: 'ks', code: FE, src: P(34), vars: [['střešník 60', 0.72], ['střešník 76', 0.76]] },
    { id: 'krv', g: 'konzoly', name: 'Kryt V (vzpěra střešníku)', unit: 'ks', code: FE, src: P(36), kg: 0.57 },
    { id: 'krvr', g: 'konzoly', name: 'Kryt VR / VL (vzpěra koncového střešníku)', unit: 'ks', code: FE, src: P(37), kg: 0.6 },
    { id: 'tok', g: 'konzoly', name: 'Třmenová objímka s okem', note: 'jednoduché sloupy', unit: 'ks', code: FE, src: P(38), vars: [['D 205', 3], ['D 250', 3.5]] },
    { id: 'topr', g: 'konzoly', name: 'Třmenová objímka prodloužená s okem', note: 'sloupy DBV', unit: 'ks', code: FE, src: P(39), vars: [['D 205', 3.75], ['D 250', 4.4]] },
    { id: 'tosi', g: 'konzoly', name: 'Třmenová objímka s okem široká', note: 'sloupy DBW', unit: 'ks', code: FE, src: P(40), vars: [['D 205', 4.44], ['D 250', 5.26]] },
    { id: 'kno', g: 'konzoly', name: 'Kotevní a nosná objímka', unit: 'ks', code: FE, src: P(41), vars: [[61, 1.31], [77, 1.39], [200, 2.33], [220, 2.49], [240, 2.63], [260, 2.77], [280, 2.93]].map(([d, kg]) => ['D ' + d, kg]) },
    { id: 'toph', g: 'konzoly', name: 'Třmenová objímka s prodlouženým hákem', unit: 'ks', code: FE, src: P(42), vars: [['D 205', 3.86], ['D 250', 4.35]] },
    { id: 'toh', g: 'konzoly', name: 'Třmenová objímka s hákem', unit: 'ks', code: FE, src: P(43), vars: [['D 205', 3.12], ['D 250', 3.62]] },
    { id: 'sok', g: 'konzoly', name: 'Šroub s okem', unit: 'ks', code: FE, src: P(44), vars: [['L 200', 0.8], ['L 250', 0.89], ['L 300', 0.97]] },
    { id: 'soo', g: 'konzoly', name: 'Šroub s otevřeným okem', unit: 'ks', code: FE, src: P(45), vars: [['L 200', 1.3], ['L 250', 1.4], ['L 300', 1.5]] },
    { id: 'sha', g: 'konzoly', name: 'Šroub s hákem', unit: 'ks', code: FE, src: P(46), vars: [['L 200', 1.18], ['L 250', 1.3], ['L 300', 1.4]] },
    { id: 'dh', g: 'konzoly', name: 'Dvojitý hák', unit: 'ks', code: FE, src: P(47), kg: 0.2 },
    { id: 'dhk', g: 'konzoly', name: 'Dvojitý hák křížový', unit: 'ks', code: FE, src: P(48), kg: 0.2 },
    { id: 'hnz', g: 'konzoly', name: 'Hák nosný s otevřeným okem zkrácený', unit: 'ks', code: FE, src: P(50), kg: 0.6 },
    { id: 'hn', g: 'konzoly', name: 'Hák nosný s otevřeným okem', unit: 'ks', code: FE, src: P(51), kg: 0.99 },

    // ── Vodiče venkovního vedení (orientačně, kg na 1 m vodiče) ──
    { id: 'alfe', g: 'vodice', name: 'Lano AlFe', unit: 'm', code: '17 04 07', src: ORIENT, vars: [['25/4', 0.104], ['35/6', 0.149], ['42/7', 0.17], ['50/8', 0.196], ['70/11', 0.276], ['95/15', 0.383], ['120/20', 0.494]] },
    { id: 'cu', g: 'vodice', name: 'Vodič Cu holý', unit: 'm', code: '17 04 01', src: ORIENT, vars: [['10 mm²', 0.09], ['16 mm²', 0.144], ['25 mm²', 0.226], ['35 mm²', 0.316]] },
    { id: 'al', g: 'vodice', name: 'Vodič Al holý', unit: 'm', code: '17 04 02', src: ORIENT, vars: [['16 mm²', 0.044], ['25 mm²', 0.069], ['35 mm²', 0.096], ['50 mm²', 0.137], ['70 mm²', 0.19]] },
    { id: 'fe', g: 'vodice', name: 'Vodič Fe (ocelové lano)', unit: 'm', code: FE, src: ORIENT, vars: [['25 mm²', 0.2], ['35 mm²', 0.28], ['50 mm²', 0.4]] },
    { id: 'aes', g: 'vodice', name: 'Závěsný kabel AES (izolované vodiče nn)', unit: 'm', code: '17 04 11', src: ORIENT, vars: [['2×16', 0.14], ['4×16', 0.27], ['4×25', 0.39], ['4×35', 0.5], ['4×50', 0.68], ['4×70', 0.93], ['4×95', 1.23], ['4×120', 1.53], ['3×70+54,6', 0.9], ['3×120+95', 1.47]] },
    { id: 'pas22', g: 'vodice', name: 'Vodič vn s izolací (PAS / SAX)', unit: 'm', code: '17 04 11', src: ORIENT, vars: [['35 mm²', 0.2], ['50 mm²', 0.26], ['70 mm²', 0.34], ['95 mm²', 0.43], ['120 mm²', 0.52]] },

    // ── Podpěrné body, izolátory, přístroje (orientačně) ──
    { id: 'sbet', g: 'podpery', name: 'Betonový sloup', unit: 'ks', code: '17 01 01', src: ORIENT, vars: [['9 m', 800], ['10,5 m', 1100], ['12 m', 1500], ['13,5 m', 1900], ['15 m', 2400]] },
    { id: 'sdr', g: 'podpery', name: 'Dřevěný sloup impregnovaný', unit: 'ks', code: '17 02 04', src: ORIENT, vars: [['8 m', 150], ['9 m', 180], ['10 m', 220], ['12 m', 290]] },
    { id: 'sdrp', g: 'podpery', name: 'Dřevěná patka / přípona impregnovaná', unit: 'ks', code: '17 02 04', src: ORIENT, kg: 45 },
    { id: 'sfe', g: 'podpery', name: 'Ocelový stožár příhradový', note: 'zadejte hmotnost stožáru v kg', unit: 'kg', code: FE, src: ORIENT, kg: 1 },
    { id: 'zakl', g: 'podpery', name: 'Betonový základ sloupu / stožáru', unit: 'm³', code: '17 01 01', src: ORIENT, kg: 2300 },
    { id: 'kvn', g: 'podpery', name: 'Konzola vn ocelová', unit: 'ks', code: FE, src: ORIENT, vars: [['nosná', 40], ['rohová / kotevní', 70]] },
    { id: 'ipv', g: 'podpery', name: 'Izolátor vn podpěrný porcelánový', unit: 'ks', code: '17 01 03', src: ORIENT, kg: 4.5 },
    { id: 'izt', g: 'podpery', name: 'Izolátor závěsný skleněný (talíř)', unit: 'ks', code: '17 02 02', src: ORIENT, kg: 3.5 },
    { id: 'izk', g: 'podpery', name: 'Izolátor kompozitní (vn)', unit: 'ks', code: '17 02 03', src: ORIENT, kg: 2 },
    { id: 'inn', g: 'podpery', name: 'Izolátor nn porcelánový (kladkový / podpěrný)', unit: 'ks', code: '17 01 03', src: ORIENT, kg: 0.5 },
    { id: 'svod', g: 'podpery', name: 'Svodič přepětí vn', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 3 },
    { id: 'uso', g: 'podpery', name: 'Úsekový odpínač vn', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 120 },
    { id: 'pojv', g: 'podpery', name: 'Pojistkový spodek vn s pojistkou', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 6 },
    { id: 'zpas', g: 'podpery', name: 'Zemnicí pásek FeZn 30×4', unit: 'm', code: FE, src: ORIENT, kg: 0.94 },
    { id: 'ztyc', g: 'podpery', name: 'Zemnicí tyč FeZn 2 m', unit: 'ks', code: FE, src: ORIENT, kg: 6 },

    // ── Kabelová vedení (orientačně, kg na 1 m kabelu) ──
    { id: 'ayky', g: 'kabely', name: 'Kabel nn Al (AYKY, 1-AYKY)', unit: 'm', code: '17 04 11', src: ORIENT, vars: [['4×16', 0.55], ['4×25', 0.75], ['4×35', 0.9], ['4×50', 1.15], ['4×70', 1.4], ['4×95', 1.75], ['4×120', 2.1], ['4×150', 2.55], ['4×240', 3.8], ['3×120+70', 1.9], ['3×240+120', 3.5]] },
    { id: 'cyky', g: 'kabely', name: 'Kabel nn Cu (CYKY)', unit: 'm', code: '17 04 11', src: ORIENT, vars: [['3×1,5', 0.14], ['3×2,5', 0.19], ['4×6', 0.4], ['4×10', 0.62], ['4×16', 0.87], ['4×25', 1.3]] },
    { id: 'axek', g: 'kabely', name: 'Kabel vn jednožilový (22-AXEKVCEY)', note: 'délka každé žíly', unit: 'm', code: '17 04 11', src: ORIENT, vars: [['1×70', 0.75], ['1×120', 0.95], ['1×150', 1.05], ['1×240', 1.35]] },
    { id: 'nkba', g: 'kabely', name: 'Kabel s papírovou izolací a olověným pláštěm (NKBA, ANKTOYPV)', note: 'napuštěný olejem – nebezpečný odpad', unit: 'm', code: '17 04 10', src: ORIENT, vars: [['vn 3×95', 8], ['vn 3×150', 10], ['vn 3×240', 13], ['nn 4×95', 6], ['nn 4×150', 8]] },
    { id: 'chr', g: 'kabely', name: 'Chránička kabelová plastová', unit: 'm', code: '17 02 03', src: ORIENT, vars: [['∅50', 0.25], ['∅110', 0.6], ['∅160', 1.1]] },
    { id: 'kdes', g: 'kabely', name: 'Krycí deska kabelu (plast)', unit: 'm', code: '17 02 03', src: ORIENT, kg: 0.8 },
    { id: 'kdeb', g: 'kabely', name: 'Krycí deska / žlab betonový', unit: 'm', code: '17 01 01', src: ORIENT, kg: 25 },

    // ── Trafostanice, rozvaděče, skříně (orientačně) ──
    { id: 'tr', g: 'ts', name: 'Transformátor olejový vn/nn', note: 'olej se vypustí a odevzdá zvlášť', unit: 'ks', src: ORIENT, vars: [['100 kVA', 0, [['olej', '13 03 07', 160], ['transformátor bez oleje', '16 02 14', 460]]], ['160 kVA', 0, [['olej', '13 03 07', 190], ['transformátor bez oleje', '16 02 14', 580]]], ['250 kVA', 0, [['olej', '13 03 07', 240], ['transformátor bez oleje', '16 02 14', 780]]], ['400 kVA', 0, [['olej', '13 03 07', 310], ['transformátor bez oleje', '16 02 14', 1100]]], ['630 kVA', 0, [['olej', '13 03 07', 400], ['transformátor bez oleje', '16 02 14', 1500]]]] },
    { id: 'trpcb', g: 'ts', name: 'Transformátor / kondenzátor s PCB', note: 'zadejte hmotnost v kg', unit: 'kg', code: '16 02 09', src: ORIENT, kg: 1 },
    { id: 'rnn', g: 'ts', name: 'Rozvaděč nn v TS', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 150 },
    { id: 'rvn', g: 'ts', name: 'Rozvaděč vn (pole, vzduchem izolované)', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 350 },
    { id: 'kiosk', g: 'ts', name: 'Skelet kioskové TS betonový', unit: 'ks', code: '17 01 01', src: ORIENT, kg: 10000 },
    { id: 'sto', g: 'ts', name: 'Stožárová TS – ocelová konstrukce a plošina', unit: 'ks', code: FE, src: ORIENT, kg: 350 },
    { id: 'skr', g: 'ts', name: 'Kabelová skříň (SR, SS, SD)', unit: 'ks', code: '16 02 14', src: ORIENT, vars: [['plastová', 30], ['ocelová / litinová', 60]] },
    { id: 'erm', g: 'ts', name: 'Elektroměrový rozvaděč', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 15 },
    { id: 'em', g: 'ts', name: 'Elektroměr', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 1.2 },
    { id: 'pojn', g: 'ts', name: 'Pojistkový odpínač / spodek nn', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 2.5 },
    { id: 'aku', g: 'ts', name: 'Akumulátor olověný', note: 'zadejte hmotnost v kg', unit: 'kg', code: '16 06 01', src: ORIENT, kg: 1 },

    // ── Zemní a stavební práce (orientačně) ──
    { id: 'zem', g: 'stavba', name: 'Výkopová zemina a kamení (přebytečná)', unit: 'm³', code: '17 05 04', src: ORIENT, kg: 1800 },
    { id: 'asf', g: 'stavba', name: 'Asfaltový povrch, tl. 10 cm', unit: 'm²', code: '17 03 02', src: ORIENT, kg: 240 },
    { id: 'bet', g: 'stavba', name: 'Betonový povrch / zdivo', unit: 'm³', code: '17 01 01', src: ORIENT, kg: 2300 },
    { id: 'azb', g: 'stavba', name: 'Azbestocementové desky / trouby', unit: 'kg', code: '17 06 05', src: ORIENT, kg: 1 },
    { id: 'sms', g: 'stavba', name: 'Směsný stavební odpad', unit: 'kg', code: '17 09 04', src: ORIENT, kg: 1 },
  ];

  root.DM = { CODES, GROUPS, ITEMS, ORIENT };
})(typeof window !== 'undefined' ? window : globalThis);
