/*
 * dm-data.js – katalog demontovaného materiálu a kódy odpadů
 * Kódy a názvy odpadů: vyhláška č. 8/2021 Sb., o Katalogu odpadů (kategorie O = ostatní, N = nebezpečný).
 * Hmotnosti:
 *   - položky se zdrojem 'PNE 34 8401, příl. xx' jsou přepsané z normy (konzoly a výzbroj venkovního vedení nn),
 *   - region (krok 1 – Východ / Morava): položka může mít `varsM` = varianty s hodnotami pro Moravu (jinak platí `vars` pro obě)
 *     a `only: 'V'` nebo `only: 'M'`, pokud platí jen pro jeden region; položky pro celou ČR nemají nic z toho;
 *   - položky se zdrojem ORIENT jsou orientační výchozí hodnoty (v programu červená fajfka) – uživatel je může ve výkazu přepsat;
 *     ostatní mají hmotnost z dodaného podkladu (zelená fajfka, zdroj v `src`);
 *     nahradí se, až budou k dispozici podklady (normy, katalogy výrobců).
 * Položka: { id, g (skupina), name, unit, code, src, kg }  nebo s variantami { ..., vars: [[popis, kg], ...] }
 * Položka z více frakcí (např. transformátor = olej + zbytek): parts: [[popis, kód, kg], ...] místo code/kg.
 */
(function (root) {
  'use strict';

  const CODES = {
    '13 03 07': ['Minerální nechlorované izolační a teplonosné oleje', 'N'],
    '15 01 01': ['Papírové a lepenkové obaly', 'O'],
    '15 01 02': ['Plastové obaly', 'O'],
    '15 01 10': ['Obaly obsahující zbytky nebezpečných látek nebo obaly těmito látkami znečištěné', 'N'],
    '16 02 09': ['Transformátory a kondenzátory obsahující PCB', 'N'],
    '16 02 13': ['Vyřazená zařízení obsahující nebezpečné složky neuvedená pod čísly 16 02 09 až 16 02 12', 'N'],
    '16 02 14': ['Vyřazená zařízení neuvedená pod čísly 16 02 09 až 16 02 13', 'O'],
    '16 06 01': ['Olověné akumulátory', 'N'],
    '17 01 01': ['Beton', 'O'],
    '17 01 02': ['Cihly', 'O'],
    '17 01 03': ['Tašky a keramické výrobky', 'O'],
    '17 01 06': ['Směsi nebo oddělené frakce betonu, cihel, tašek a keramických výrobků obsahující nebezpečné látky', 'N'],
    '17 01 07': ['Směsi nebo oddělené frakce betonu, cihel, tašek a keramických výrobků neuvedené pod číslem 17 01 06', 'O'],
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
    '17 05 03': ['Zemina a kamení obsahující nebezpečné látky', 'N'],
    '17 05 04': ['Zemina a kamení neuvedené pod číslem 17 05 03', 'O'],
    '17 06 05': ['Stavební materiály obsahující azbest', 'N'],
    '17 09 03': ['Jiné stavební a demoliční odpady (včetně směsných stavebních a demoličních odpadů) obsahující nebezpečné látky', 'N'],
    '17 09 04': ['Směsné stavební a demoliční odpady neuvedené pod čísly 17 09 01, 17 09 02 a 17 09 03', 'O'],
    '20 02 01': ['Biologicky rozložitelný odpad', 'O'],
  };

  // Hierarchie nakládání s odpady (VP_A k ČEZd_ME_0343, list „Způsoby nakládání s odpadem“): [způsob, jedná se o odpad]
  const METHODS = [
    ['předcházení vzniku odpadu', false], ['opětovné použití', false], ['recyklace', true], ['kompostování', true],
    ['využití jako vedlejší produkt', true], ['energetické využití jako palivo', true], ['využití pro technické zabezpečení skládky', true],
    ['jiné využití odpadu', true], ['odstranění ve spalovně odpadů', true], ['uložení na skládce', true],
  ];

  // Nakládání s odpady podle VP_A k ČEZd_ME_0343 „Seznam předpokládaného vzniku odpadů“ (rev. 01, aktualizace 1. 5. 2024).
  // m = předvyplněný (požadovaný) způsob nakládání ('' = investor nepředvyplnil, určí projektant), req = požadavky investora.
  const REC = 'Investor požaduje přednostně recyklaci tohoto odpadu před skládkováním (příloha č. 4 bod E vyhlášky č. 273/2021 Sb.).';
  const ZEM = 'Investor požaduje dodržet postup „Nakládání s výkopovou zeminou na stavbách ČEZd“ umístěný na TIP a portálu Standardy.';
  const HANDLING = {
    '13 03 07': { m: 'opětovné použití', req: 'Na základě provedené analýzy znečištění oleje investor přednostně požaduje olej opětovně použít v rámci zařízení ČEZd po jeho regeneraci. Pokud je znečištění takové, že regenerace není možná, jedná se o nebezpečný odpad, u kterého se upřednostňuje jiný způsob využití oleje (např. rafinace).' },
    '15 01 01': { m: 'recyklace', req: '' },
    '15 01 02': { m: '', req: '' },
    '15 01 10': { m: '', req: '' },
    '16 02 13': { m: '', req: 'U zařízení s obsahem oleje větším než 5 litrů a vyrobeným před rokem 2000 požaduje investor ověřit u regionálního ekologa ČEZd, zda je u tohoto zařízení prokázána nepřítomnost PCB. Pokud není, v rámci PD zapracovat požadavek na ověření přítomnosti PCB látek v olejové náplni zařízení a případné zajištění likvidace PCB v souladu s platnou legislativou. Pokud jsou součástí stavby transformátory určené k demontáži, budou tyto ihned po demontáži předány majiteli a odvezeny k dalšímu nakládání a nebudou skladovány na místě stavby.' },
    '16 02 14': { m: 'recyklace', req: '' },
    '17 01 01': { m: 'recyklace', req: REC },
    '17 01 02': { m: 'recyklace', req: REC },
    '17 01 03': { m: 'recyklace', req: 'U staveb, kde je předpoklad vzniku odpadních keramických izolátorů v množství nad 4 tuny, požaduje investor, aby projektant kontaktoval technika ekologie ČEZd (odpady@cezdistribuce.cz) pro dohodnutí postupu recyklace. ' + REC, limitT: 4 },
    '17 01 06': { m: '', req: '' },
    '17 01 07': { m: 'recyklace', req: REC },
    '17 02 01': { m: '', req: '' },
    '17 02 04': { m: '', req: '' },
    '17 03 02': { m: 'recyklace', req: REC + ' Případně využití znovuzískané asfaltové směsi jako vedlejšího produktu dle vyhlášky č. 283/2023 Sb. (platí od 1. 10. 2023).' },
    '17 04 01': { m: 'recyklace', req: REC },
    '17 04 02': { m: 'recyklace', req: REC },
    '17 04 05': { m: 'recyklace', req: REC },
    '17 04 07': { m: 'recyklace', req: REC },
    '17 04 10': { m: '', req: '' },
    '17 04 11': { m: 'recyklace', req: REC },
    '17 05 03': { m: '', req: ZEM },
    '17 05 04': { m: 'předcházení vzniku odpadu', req: ZEM + ' Neznečištěný štěrk bude přednostně použit pro terénní úpravy v místě stavby po předchozí domluvě s příslušným obecním či městským úřadem; tato činnost bude popsána v projektu stavby. V tom případě se nejedná o odpad – odpadem se stává při využití mimo stavbu.' },
    '17 06 05': { m: '', req: 'Vybourané stavební a demoliční odpady obsahující azbest musí být neprodleně po vzniku zabaleny do neprodyšných obalů nebo uloženy do utěsněných nádob či kontejnerů, označeny a předány do zařízení pro nakládání s odpady určeného k jejich sběru nebo odstranění (§ 42 vyhlášky č. 273/2021 Sb.).' },
    '17 09 03': { m: '', req: '' },
    '17 09 04': { m: 'recyklace', req: 'Investor požaduje přednostně recyklaci tohoto odpadu před skládkováním.' },
    '20 02 01': { m: 'kompostování', req: 'V případě, kdy nebude možno dřevní hmotu štěpkovat a ponechat na místě, upřednostnit kompostování.' },
  };
  // Řádky formuláře VP_A „Seznam předpokládaného vzniku odpadů“ (r01 final) v pořadí a s názvy z formuláře.
  // items = položky katalogu, které patří do tohoto řádku místo výchozího řádku stejného kódu.
  const VP_ROWS = [
    ['Odpadní elektroizolační olej', '13 03 07'], ['Odpadní papírové obaly', '15 01 01'], ['Odpadní plastové obaly', '15 01 02'],
    ['Obaly od nebezpečných látek a směsí', '15 01 10'], ['Vyřazená zařízení s obsahem nebezp. látek', '16 02 13'],
    ['Vyřazená zařízení bez nebezpečných látek', '16 02 14'], ['Beton', '17 01 01'], ['Betonový sloup', '17 01 01', ['sbetk']],
    ['Cihly', '17 01 02'], ['Keramika čistá (keramické izolátory)', '17 01 03'], ['Směs beton, cihly, keramika znečištěné', '17 01 06'],
    ['Směs beton, cihly, keramika neznečištěné', '17 01 07'], ['Dřevo', '17 02 01'], ['Dřevěný sloup (impregnovaný)', '17 02 04'],
    ['Asfalt bez dehtu', '17 03 02'], ['Měď', '17 04 01'], ['Hliník', '17 04 02'], ['Železo a ocel', '17 04 05'], ['Vodiče AlFe', '17 04 07'],
    ['Kabel olejový', '17 04 10'], ['Kabely Al', '17 04 11'], ['Zemina znečištěná', '17 05 03'], ['Štěrk znečištěný', '17 05 03', []],
    ['Zemina (neznečištěná)', '17 05 04'], ['Štěrk', '17 05 04', ['ster']], ['Stavební materiál s azbestem', '17 06 05'],
    ['Směsný stavební odpad znečištěný', '17 09 03'], ['Směsný stavební odpad neznečistěný', '17 09 04'],
    ['Dřevní odpad (např. větve, keře, stromy)', '20 02 01'],
  ];
  // Kde investor způsob nepředvyplnil (m = ''), doplní ho program podle hierarchie nakládání s odpady a běžné praxe;
  // v protokolu je takový způsob označen poznámkou. Patří sem i kódy, které VP_A neobsahuje.
  const AUTO = {
    '15 01 02': 'recyklace',                       // plastové obaly
    '15 01 10': 'odstranění ve spalovně odpadů',    // obaly od nebezpečných látek
    '16 02 09': 'odstranění ve spalovně odpadů',    // PCB se musí zneškodnit
    '16 02 13': 'recyklace',                       // zařízení po odstranění nebezpečných složek
    '16 06 01': 'recyklace',                       // olověné akumulátory – zpětný odběr
    '17 01 06': 'uložení na skládce',
    '17 02 01': 'recyklace',                       // neznečištěné dřevo (příl. 24 vyhl. 273/2021 Sb.)
    '17 02 02': 'recyklace',                       // sklo (příl. 4 bod E vyhl. 273/2021 Sb.)
    '17 02 03': 'recyklace',                       // plasty
    '17 02 04': 'odstranění ve spalovně odpadů',    // impregnované dřevo
    '17 04 10': 'recyklace',                       // olejové kabely – získání kovů
    '17 05 03': 'uložení na skládce',
    '17 06 05': 'uložení na skládce',              // azbest
    '17 09 03': 'uložení na skládce',
  };
  // Požadavky vázané na konkrétní položku (platí i když se odpad vede pod jiným kódem)
  const ITEM_REQ = {
    tr: 'Transformátory: ' + HANDLING['16 02 13'].req,
  };

  const GROUPS = [
    ['konzoly', 'Konzoly a výzbroj venkovního vedení nn', 'PNE 34 8401'],
    ['konzolyvn', 'Konzoly a výzbroj venkovního vedení vn', 'příhradové stožáry (KL A0202) a betonové sloupy (KL A202)'],
    ['vodice', 'Vodiče venkovního vedení', 'délka = součet délek všech vodičů'],
    ['podpery', 'Podpěrné body a základy', 'sloupy, stožáry, patky, základy'],
    ['izol', 'Izolátory a přístroje', ''],
    ['kabely', 'Kabelová vedení', 'délka = délka kabelu (u jednožilových každá žíla zvlášť)'],
    ['ts', 'Trafostanice, rozvaděče a skříně', ''],
    ['stavba', 'Zemní a stavební práce, ostatní', 'objemové hmotnosti'],
  ];

  const ORIENT = 'orientační';
  const P = (n) => 'PNE 34 8401, příl. ' + String(n).padStart(2, '0');
  const FE = '17 04 05';

  // Základy betonových sloupů – EGÚ Brno pro ČEZd (aktualizace 5/2022), tabulky „strojní výkop“: objem betonu základu [m³] podle zeminy.
  // Ruční výkop má stejný objem betonu. V = Sloupárna Majdalena, M = ELV Produkt (liší se jen 9/12, 9/15, 10,5/6).
  // 9/12 Majdalena, jíly/hlíny měkké: v dokumentu 2,04 m³ = překlep, správně 5,04 (výkop 5,20 − objem sloupu 0,16).
  const ZAKL = { src: 'EGÚ Brno: Základy betonových sloupů (5/2022)', rho: 2400, def: 1,
    soils: ['Spraše', 'Hlinitopísčitá', 'Jíly, hlíny - měkké', 'Jíly, hlíny - tuhé', 'Jíly, hlíny - pevné', 'Jíly, hlíny - tvrdé', 'Jemné, střední písky', 'Hrubé písky', 'Štěrkovité'],
    V: { '9/3': [0.463, 0.463, 1.487, 0.911, 0.463, 0.463, 0.671, 0.463, 0.463], '9/6': [0.647, 0.887, 2.567, 1.799, 1.159, 0.647, 1.463, 1.463, 1.159], '9/10': [0.998, 1.304, 3.896, 2.888, 2.024, 0.728, 2.438, 2.024, 1.646], '9/12': [1.64, 2.02, 5.04, 3.89, 2.43, 0.99, 3.37, 2.88, 2.88], '9/15': [1.607, 1.985, 5.009, 3.857, 2.849, 1.265, 3.335, 2.849, 2.849], '9/20': [1.808, 2.228, 6.288, 4.928, 3.188, 1.428, 3.728, 3.188, 3.188], '10,5/3': [0.503, 0.503, 1.313, 0.737, 0.503, 0.503, 0.737, 0.503, 0.503], '10,5/6': [0.475, 0.709, 2.869, 2.005, 1.285, 0.475, 1.627, 1.285, 1.285], '10,5/10': [0.788, 1.088, 4.308, 3.188, 1.808, 0.528, 2.228, 1.808, 1.808], '10,5/12': [1.808, 1.808, 5.588, 4.308, 2.688, 0.788, 3.728, 3.188, 2.688], '10,5/15': [1.808, 2.228, 6.288, 4.308, 4.308, 1.088, 3.728, 3.188, 3.188], '10,5/20': [2.653, 3.153, 7.773, 5.553, 4.273, 1.773, 4.893, 4.273, 3.693], '10,5/25': [3.41, 3.99, 9.17, 7.49, 5.97, 2.37, 6.71, 5.97, 5.27], '12/3': [0.538, 0.538, 1.438, 0.798, 0.538, 0.538, 0.538, 0.538, 0.538], '12/6': [0.493, 0.753, 3.153, 1.773, 1.053, 0.493, 1.393, 1.393, 1.053], '12/10': [1.393, 1.393, 4.893, 3.693, 2.193, 0.753, 3.153, 2.653, 2.193], '12/12': [2.193, 2.653, 6.253, 4.893, 3.153, 1.053, 4.273, 3.693, 3.153], '12/15': [2.193, 2.653, 6.993, 5.553, 3.693, 1.393, 4.273, 3.693, 3.693], '12/20': [3.141, 3.681, 8.581, 6.981, 4.881, 2.181, 5.541, 4.881, 4.881], '13,5/6': [1.167, 1.507, 4.387, 2.767, 1.887, 0.607, 2.767, 2.767, 2.307], '13,5/10': [2.307, 2.767, 6.367, 5.007, 3.267, 1.507, 5.007, 4.387, 3.807], '13,5/12': [2.767, 3.267, 7.107, 5.667, 4.387, 1.887, 5.007, 5.007, 4.387], '13,5/15': [3.807, 4.387, 8.707, 7.107, 5.667, 2.767, 7.107, 6.367, 5.667], '13,5/20': [5.007, 5.667, 11.407, 9.567, 7.107, 3.807, 8.707, 7.887, 7.107] },
    M: { '9/12': [1.466, 1.466, 4.966, 3.226, 2.266, 0.826, 2.726, 2.726, 2.266], '9/15': [1.428, 1.808, 4.928, 3.728, 2.228, 0.788, 3.188, 2.688, 2.228], '10,5/6': [0.528, 0.528, 2.688, 1.428, 0.788, 0.528, 1.428, 1.088, 0.788] } };
  // Základy příhradových stožárů – EGÚ Brno pro ČEZd (11/2013, aktualizace 02/2023): objem betonu [m³] podle typu stožáru a zeminy
  // (hranolové / stupňové, betonáž 0,3 m nad terén). Platí pro celou ČR. 28/60 jíly tvrdé: v dokumentu „hranolový“, rozměry stupňového – objem převzat.
  const ZAKLPS = { src: 'EGÚ Brno: Základy příhradových stožárů (02/2023)', rho: 2400, def: 1,
    soils: ['Spraše', 'Hlinitopísčitá', 'Jíly, hlíny - měkké', 'Jíly, hlíny - tuhé', 'Jíly, hlíny - pevné', 'Jíly, hlíny - tvrdé', 'Jemné, střední písky', 'Hrubé písky', 'Štěrky'],
    V: { '12/20': [3.95, 4.38, 8.94, 7, 5.34, 2.82, 6.42, 5.86, 5.34], '12/30': [4.83, 5.92, 11.63, 9.23, 7.14, 3.65, 8.5, 7.8, 7.14], '12/40': [6.71, 8, 14.53, 11.83, 9.43, 5.03, 10.99, 10.19, 9.43], '12/60': [10.03, 10.03, 18.75, 15.5, 12.59, 7.14, 11.7, 12.59, 13.53], '12/80': [11.96, 13.78, 22.6, 20.16, 15.76, 8.76, 14.75, 15.76, 16.8], '12/100': [13.77, 15.75, 26.52, 22.59, 19, 11.1, 20.16, 19, 16.8], '13,5/20': [4.79, 5.26, 10.06, 8.03, 6.28, 3.99, 7.48, 6.83, 6.28], '13,5/30': [6.33, 6.93, 12.91, 11.21, 8.22, 4.98, 9.65, 8.92, 8.22], '13,5/40': [7.56, 8.92, 15.72, 13.81, 10.41, 5.77, 12.04, 11.21, 10.41], '13,5/60': [10.28, 11.96, 21.36, 17.88, 14.75, 8.06, 15.76, 14.75, 13.78], '13,5/80': [13.78, 15.76, 25.18, 22.6, 17.88, 10.28, 20.16, 17.88, 16.8], '13,5/100': [15.75, 19, 29.34, 26.52, 21.36, 12.84, 23.86, 21.36, 19], '15/20': [6.24, 6.24, 11.28, 9.16, 7.32, 5.28, 8.52, 7.9, 7.32], '15/30': [7.41, 8.04, 14.3, 12.53, 10.13, 5.73, 10.9, 10.13, 9.4], '15/40': [8.76, 9.5, 17.88, 14.75, 11.96, 6.18, 12.85, 11.96, 11.1], '15/60': [12.22, 14.05, 22.86, 20.43, 16.02, 9.03, 18.15, 16.02, 15.01], '15/80': [16.02, 18.15, 28.18, 25.44, 20.43, 12.22, 21.62, 20.43, 18.63], '15/100': [19.27, 21.62, 32.57, 29.6, 24.13, 15.01, 25.44, 24.13, 22.86], '16,5/20': [6.52, 6.52, 11.96, 10.4, 7.68, 6.52, 8.97, 8.31, 7.68], '16,5/30': [8.31, 8.97, 15.5, 13.66, 11.16, 6.52, 11.96, 11.16, 10.4], '16,5/40': [9.77, 11.37, 19.27, 17.07, 13.11, 8.33, 15.01, 13.11, 12.22], '16,5/60': [13.4, 15.3, 25.73, 21.92, 18.44, 10.84, 19.56, 18.44, 17.36], '16,5/80': [17.35, 19.55, 31.35, 27.08, 23.14, 13.4, 24.42, 23.14, 21.91], '16,5/100': [20.72, 23.15, 35.97, 31.36, 27.08, 16.31, 28.47, 27.08, 25.73], '18/20': [6.52, 7.68, 12.8, 11.16, 8.97, 6.52, 10.4, 8.97, 8.31], '18/30': [8.97, 10.4, 17.47, 14.56, 11.96, 7.68, 13.66, 11.96, 11.16], '18/40': [10.84, 12.51, 20.72, 18.44, 14.33, 7.96, 16.31, 15.3, 13.4], '18/60': [14.86, 16.96, 28.49, 24.27, 19.23, 11.16, 21.66, 19.23, 18.07], '18/80': [18.07, 21.66, 34.7, 29.98, 24.27, 13.87, 27.04, 24.27, 22.94], '18/100': [21.66, 25.63, 39.81, 34.7, 28.49, 16.96, 31.51, 28.49, 27.04], '21/20': [8.27, 9.56, 15.15, 12.55, 10.26, 8.27, 11.75, 10.99, 10.26], '21/30': [10.36, 11.96, 19.86, 16.61, 13.71, 8.92, 15.61, 13.71, 12.81], '21/40': [12.81, 14.64, 24.73, 21.02, 16.61, 10.36, 18.74, 17.66, 15.61], '21/60': [16.96, 19.23, 31.51, 27.04, 22.94, 12.93, 24.27, 22.94, 20.42], '21/80': [21.66, 24.27, 38.06, 34.7, 28.49, 16.96, 29.98, 28.49, 25.63], '21/100': [27.04, 29.98, 45.29, 39.81, 33.09, 20.42, 36.36, 34.7, 31.51], '24/20': [8.92, 10.36, 16.61, 14.64, 11.14, 8.92, 12.81, 11.96, 11.14], '24/30': [11.96, 13.71, 22.22, 18.74, 15.61, 8.92, 17.66, 15.61, 14.64], '24/40': [14.86, 15.89, 27.04, 22.94, 19.23, 11.16, 21.66, 19.23, 18.07], '24/60': [20.65, 23.08, 36.12, 31.4, 27.05, 16.28, 28.46, 27.05, 24.36], '24/80': [25.69, 29.91, 43.01, 39.48, 32.93, 20.65, 36.12, 32.93, 29.91], '24/100': [31.4, 34.51, 50.57, 44.84, 41.23, 27.05, 43.01, 39.49, 36.13], '28/20': [14.35, 14.35, 20.65, 17.31, 14.35, 14.35, 16.28, 14.35, 14.35], '28/40': [17.31, 19.49, 31.4, 27.05, 23.08, 14.35, 25.69, 23.08, 20.65], '28/60': [27.05, 28.46, 41.23, 36.13, 31.4, 19.49, 32.93, 31.4, 28.46], '34,5/60': [32.27, 35.21, 50.52, 45.04, 39.93, 26.89, 41.59, 39.93, 38.32] }, M: {} };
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
    { id: 'stu', g: 'konzoly', name: 'Svorníkový třmen úzký', unit: 'ks', code: FE, src: P(20) + ' + ČEZd KL A202.293C', vars: [['D 120 / H 130', 0.6], ['D 144', 0.8], ['D 270 / H 250', 1], ['D 270 / H 280', 1.1], ['D 300 / H 320', 1.3], ['D 350 / H 390', 1.5], ['D 270 / H 520', 2], ['D 300 / H 600', 2.2]] },
    { id: 'stup', g: 'konzoly', name: 'Stupačka na betonový sloup', note: 'stupačka se třmenem, 1 ks', unit: 'ks', code: FE, src: 'ČEZd KL A202.292G', kg: 2.5 },
    { id: 'stsi', g: 'konzoly', name: 'Svorníkový třmen široký', note: 'sloupy DBW', unit: 'ks', code: FE, src: P(21), kg: 1.7 },
    { id: 'kob', g: 'konzoly', name: 'Kotevní objímka', unit: 'ks', code: FE, src: P(22) + ' + ČEZd KL A202.294B', vars: [[61, 0.9], [77, 1], [120, 1.4], [140, 1.6], [160, 1.7], [180, 1.8], [200, 2], [220, 2.2], [240, 2.3], [260, 2.5], [280, 2.6]].map(([d, kg]) => ['D ' + d, kg]) },
    { id: 'rkk', g: 'konzoly', name: 'Roubík kuželový pro kladkový izolátor', unit: 'ks', code: FE, src: P(23), kg: 1.1 },
    { id: 'rkp', g: 'konzoly', name: 'Roubík kuželový pro podpěrný izolátor', unit: 'ks', code: FE, src: P(24), vars: [['L 225', 0.7], ['L 235', 0.75]] },
    { id: 'prk', g: 'konzoly', name: 'Příložka koncová', unit: 'ks', code: FE, src: P(25), kg: 0.23 },
    { id: 'prp', g: 'konzoly', name: 'Příložka průběžná', unit: 'ks', code: FE, src: P(26), kg: 0.38 },
    { id: 'pro', g: 'konzoly', name: 'Příložka pro připojení ochran (Al)', unit: 'ks', code: '17 04 02', src: P(27), kg: 0.11 },
    { id: 'kle', g: 'konzoly', name: 'Kleština', note: 'vyztužení sloupů Š, Šp, A, Ap', unit: 'ks', code: FE, src: P(28), vars: [['L 650', 3.2], ['L 1 050', 5.2]] },
    { id: 'tko', g: 'konzoly', name: 'Tyč kotevní', unit: 'ks', code: FE, src: P(29) + ' + ČEZd KL A202.295B', vars: [['∅20, 2,2 m', 6], ['∅20, 1,2 m', 3.75], ['∅16, 2,2 m', 4.2], ['∅16, 1,2 m', 2.6]] },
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
    // Katalogový list ČEZd A206.001.N (15. 12. 2023) – hmotnost bez maziva [kg/km] / 1000
    { id: 'alfek', g: 'vodice', name: 'Lano AlFe (AL1/ST1A)', note: 'vn i nn', unit: 'm', code: '17 04 07', src: 'ČEZd KL A206.001.N',
      vars: [['25/4', 0.09546], ['42/7', 0.1712], ['70/11-1', 0.2662], ['100/25', 0.4969], ['110/22', 0.4769], ['150/25', 0.5893]] },
    // ČEZd – tabulka „vodiče pro vedení nn“ (hmotnost M [kg/km] / 1000), typy, které nejsou v KL A206.001.N
    { id: 'alfen', g: 'vodice', name: 'Lano AlFe nn – starší typy', note: 'ZSNP a AlFe 3, 4, 6', unit: 'm', code: '17 04 07', src: 'ČEZd tab. vodiče nn',
      vars: [['16 mm² AlFe 6', 0.06247], ['16/6 ZSNP', 0.0625], ['25 mm² AlFe 6', 0.09673], ['25/4 ZSNP', 0.09566], ['35 mm² AlFe 3', 0.1952],
        ['35 mm² AlFe 6', 0.15113], ['42/7 ZSNP', 0.17159], ['50 mm² AlFe 3', 0.2725], ['50 mm² AlFe 4', 0.2826], ['50 mm² AlFe 6', 0.19127],
        ['60/14 ZSNP', 0.28318], ['70/11 ZSNP', 0.28563], ['70/11-1 ZSNP', 0.26975], ['70 mm² AlFe 3', 0.3866], ['70 mm² AlFe 4', 0.3573],
        ['70-1 mm² AlFe 6', 0.2709], ['70-2 mm² AlFe 6', 0.2728]] },
    // Katalogový list ČEZd A206.002.F (15. 10. 2023) – jmenovitá hmotnost [kg/km] / 1000
    { id: 'fep', g: 'vodice', name: 'Pramenec ocelový Fe (FeZn lano)', note: 'vodič, zemnicí lano, kotvení', unit: 'm', code: FE, src: 'ČEZd KL A206.002.F',
      vars: [['35 Fe 540', 0.28068], ['50 Fe 540', 0.40242], ['70 Fe 980', 0.61713]] },
    // Katalogový list ČEZd A106.001H (15. 9. 2023) – hmotnost (inf.) [kg/km] / 1000; kód odpadu dle KL 17 04 11
    { id: 'nfa', g: 'vodice', name: 'Izolovaný vodič NFA2X (AXS)', note: 'samonosný svazek bez nosného lana', unit: 'm', code: '17 04 11', src: 'ČEZd KL A106.001H',
      vars: [['4×16', 0.29], ['4×25', 0.43], ['4×35', 0.555], ['4×50', 0.75], ['4×70', 1.01], ['4×95', 1.34], ['4×120', 1.6]] },
    // Katalogový list ČEZd A107.001F (1. 2. 2023) – hmotnost (inf.) [kg/km] / 1000; kód odpadu dle KL 17 04 11
    { id: 'aykyz', g: 'vodice', name: 'Závěsný kabel 1-AYKYz-J', note: 's ocelovým nosným lanem, přípojky', unit: 'm', code: '17 04 11', src: 'ČEZd KL A107.001F',
      vars: [['4×16', 0.755], ['4×25', 0.915], ['4×35', 1.221]] },
    // AES = předchůdce NFA2X: stejná konstrukce (4 žíly Al, bez nosného lana), izolace PE místo XLPE, prakticky shodná tloušťka
    // izolace i průměr svazku (srovnání v KL ČEZd A106.001H) → hmotnost a kód odpadu 17 04 11 převzaty z NFA2X stejného průřezu
    { id: 'aesn', g: 'vodice', name: 'Závěsný kabel AES (izolované vodiče nn)', note: 'hmotnost jako NFA2X stejného průřezu', unit: 'm', code: '17 04 11', src: 'ČEZd KL A106.001H',
      // jiná provedení přepočtena po žilách z NFA2X (1 žíla = ¼ hmotnosti 4žilového svazku; 54,6 mm² lineárně mezi 50 a 70 mm²):
      //   2×16 = 2 × 0,0725 = 0,145 · 3×70+54,6 = 3 × 0,2525 + 0,2025 = 0,960 · 3×120+95 = 3 × 0,400 + 0,335 = 1,535 kg/m
      vars: [['4×16', 0.29], ['4×25', 0.43], ['4×35', 0.555], ['4×50', 0.75], ['4×70', 1.01], ['4×95', 1.34], ['4×120', 1.6],
        ['2×16', 0.145], ['3×70+54,6', 0.96], ['3×120+95', 1.535]] },

    // ── Podpěrné body, izolátory, přístroje (orientačně) ──
    // Katalogový list ČEZd A0201.201A (1. 9. 2023) – hmotnost m [kg]: vars = Sloupárna Majdalena (Západ, Střed, Sever, Východ), varsM = ELV Produkt (Morava)
    { id: 'sbetk', g: 'podpery', name: 'Betonový sloup', note: 'typ délka [m] / vrcholová síla [kN] · základ se přidá jako samostatná položka', zakl: 'zbs', unit: 'ks', code: '17 01 01', src: 'ČEZd KL A0201.201A',
      vars: [['9/3', 884], ['9/6', 1194], ['9/10', 1242], ['9/12', 1255], ['9/15', 1280], ['9/20', 1320], ['10,5/3', 1097], ['10,5/6', 1455], ['10,5/10', 1544], ['10,5/12', 1550], ['10,5/15', 1590], ['10,5/20', 1733], ['10,5/25', 2160], ['12/3', 1323], ['12/6', 1726], ['12/10', 1872], ['12/12', 1872], ['12/15', 1920], ['12/20', 1980], ['13,5/6', 2083], ['13,5/10', 2120]],
      varsM: [['9/3', 870], ['9/6', 1170], ['9/10', 1190], ['9/12', 1290], ['9/15', 1300], ['9/20', 1330], ['10,5/3', 1140], ['10,5/6', 1420], ['10,5/10', 1450], ['10,5/12', 1490], ['10,5/15', 1550], ['10,5/20', 1670], ['10,5/25', 2230], ['12/3', 1360], ['12/6', 1790], ['12/10', 1820], ['12/12', 1830], ['12/15', 1880], ['12/20', 2000], ['13,5/6', 2150], ['13,5/10', 2180]] },
    // Betonový základ sloupu – EGÚ Brno, Základy betonových sloupů (5/2022): objem betonu [m³] podle typu sloupu a zeminy × 2 400 kg/m³; zemina se volí ve výkazu (výchozí hlinitopísčitá)
    { id: 'zbs', g: 'podpery', name: 'Betonový základ sloupu', note: 'pro typ betonového sloupu · zemina se volí ve výkazu · přidá se i automaticky se sloupem', unit: 'ks', code: '17 01 01', src: 'EGÚ Brno – Základy bet. sloupů 5/2022', soil: 'ZAKL',
      vars: Object.keys(ZAKL.V).map((t) => [t, Math.round(ZAKL.V[t][ZAKL.def] * ZAKL.rho)]),
      varsM: Object.keys(ZAKL.V).map((t) => [t, Math.round((ZAKL.M[t] || ZAKL.V[t])[ZAKL.def] * ZAKL.rho)]) },
    // Katalogový list ČEZd A201.3F (10. 2. 2025; rozměry shodné s předchozí A201.003F) – dřevěné sloupy vn, nn (smrk, jedle, borovice; impregnace). KL hmotnost neuvádí:
    // hmotnost = objem komolého kužele z rozměrů KL (Ø čepu střed rozsahu, Ø paty průměr min/max) × 600 kg/m³ (předpoklad pro impregnované dřevo)
    { id: 'sdrk', g: 'podpery', name: 'Dřevěný sloup impregnovaný', note: 'složené sloupy (D, Š, A, Dp, Šp, Ap) = 2 ks + kleštiny', unit: 'ks', code: '17 02 04', src: 'ČEZd KL A201.3F',
      vars: [['J 8 – do země, 8 m, Ø 16–18', 149], ['J 9 – do země, 9 m, Ø 16–18', 174], ['J 10 – do země, 10 m, Ø 19–21', 262], ['J 11 – do země, 11 m, Ø 19–21', 297],
        ['J 12 – do země, 12 m, Ø 19–21', 334], ['J 13 – do země, 13 m, Ø 19–21', 373], ['J 14 – do země, 14 m, Ø 19–21', 414],
        ['Jp 7 – na patku, 7 m, Ø 16–18', 125], ['Jp 8 – na patku, 8 m, Ø 16–18', 149], ['Jp 9 – na patku, 9 m, Ø 16–18', 174],
        ['Jp 10 – na patku, 10 m, Ø 16–18', 200], ['Jp 11 – na patku, 11 m, Ø 16–18', 228], ['Jp 12 – na patku, 12 m, Ø 16–18', 257],
        ['Jp 10 – na patku, 10 m, Ø 19–21', 262], ['Jp 11 – na patku, 11 m, Ø 19–21', 297], ['Jp 12 – na patku, 12 m, Ø 19–21', 334]] },
    // Kompletní sestavy dřevěných sloupů dle „obsahu doporučených sestav“ v KL ČEZd A201.3F: sloupy + kleštiny (dřevo 17 02 04*) + betonové patky (17 01 01).
    // Hmotnost dřeva = rozměry KL × 600 kg/m³, patky dle KL A201.501F (EZP 20 K dopočet). Drobné kování a plastové kryty se nezapočítávají.
    { id: 'sdrs', g: 'podpery', name: 'Dřevěný sloup impregnovaný – celá sestava', note: 'sloupy + kleštiny + patky; J, D, Š, A do země, Jp, Dp, Šp, Ap na patkách', unit: 'ks', src: 'ČEZd KL A201.3F',
      vars: [
        ['J 8 (Ø 16–18)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 149]]],
        ['J 9 (Ø 16–18)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 174]]],
        ['J 10 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 262]]],
        ['J 11 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 297]]],
        ['J 12 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 334]]],
        ['J 13 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 373]]],
        ['J 14 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 414]]],
        ['D 9 (Ø 16–18)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 364.2]]],
        ['D 10 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 540.2]]],
        ['D 11 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 610.2]]],
        ['D 12 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 684.2]]],
        ['D 13 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 762.2]]],
        ['D 14 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 844.2]]],
        ['Š 9 (Ø 16–18)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 501.6]]],
        ['Š 10 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 677.6]]],
        ['Š 11 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 747.6]]],
        ['Š 12 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 821.6]]],
        ['Š 13 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 899.6]]],
        ['Š 14 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 981.6]]],
        ['A 9 (Ø 16–18)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 560.8]]],
        ['A 10 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 736.8]]],
        ['A 11 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 806.8]]],
        ['A 12 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 880.8]]],
        ['A 13 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 958.8]]],
        ['A 14 (Ø 19–21)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 1040.8]]],
        ['Jp 7 (Ø 16–18, EZP 20 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 125], ['beton – patky EZP 20 H', '17 01 01', 288]]],
        ['Jp 7 (Ø 16–18, EZP 20 K)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 125], ['beton – patky EZP 20 K', '17 01 01', 226]]],
        ['Jp 8 (Ø 16–18, EZP 20 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 149], ['beton – patky EZP 20 H', '17 01 01', 288]]],
        ['Jp 8 (Ø 16–18, EZP 20 K)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 149], ['beton – patky EZP 20 K', '17 01 01', 226]]],
        ['Jp 9 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 174], ['beton – patky EZP 40 H', '17 01 01', 481]]],
        ['Jp 10 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 200], ['beton – patky EZP 40 H', '17 01 01', 481]]],
        ['Jp 11 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 228], ['beton – patky EZP 40 H', '17 01 01', 481]]],
        ['Jp 12 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 257], ['beton – patky EZP 40 H', '17 01 01', 481]]],
        ['Jp 10 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 262], ['beton – patky EZP 40 H', '17 01 01', 481]]],
        ['Jp 11 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 297], ['beton – patky EZP 40 H', '17 01 01', 481]]],
        ['Jp 12 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 334], ['beton – patky EZP 40 H', '17 01 01', 481]]],
        ['Dp 7 (Ø 16–18, EZP 20 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 275.0], ['beton – patky EZP 20 H', '17 01 01', 576]]],
        ['Dp 7 (Ø 16–18, EZP 20 K)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 275.0], ['beton – patky EZP 20 K', '17 01 01', 452]]],
        ['Dp 8 (Ø 16–18, EZP 20 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 323.0], ['beton – patky EZP 20 H', '17 01 01', 576]]],
        ['Dp 8 (Ø 16–18, EZP 20 K)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 323.0], ['beton – patky EZP 20 K', '17 01 01', 452]]],
        ['Dp 9 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 373.0], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Dp 10 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 425.0], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Dp 11 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 481.0], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Dp 12 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 539.0], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Dp 10 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 549.0], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Dp 11 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 619.0], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Dp 12 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 693.0], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Šp 8 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 451.6], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Šp 9 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 501.6], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Šp 10 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 553.6], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Šp 11 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 609.6], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Šp 12 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 667.6], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Šp 10 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 677.6], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Šp 11 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 747.6], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Šp 12 (Ø 19–21, EZP 60 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 821.6], ['beton – patky EZP 60 H', '17 01 01', 1474]]],
        ['Ap 8 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 510.8], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Ap 9 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 560.8], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Ap 10 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 612.8], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Ap 11 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 668.8], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Ap 12 (Ø 16–18, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 726.8], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Ap 10 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 736.8], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Ap 11 (Ø 19–21, EZP 40 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 806.8], ['beton – patky EZP 40 H', '17 01 01', 962]]],
        ['Ap 12 (Ø 19–21, EZP 60 H)', 0, [['dřevo – sloupy a kleštiny', '17 02 04', 880.8], ['beton – patky EZP 60 H', '17 01 01', 1474]]]] },
    // kleštiny složených sloupů (D, Š, A, Dp, Šp, Ap – počet a rozměry dle sestav v KL), hmotnost = objem × 600 kg/m³
    { id: 'klest', g: 'podpery', name: 'Kleština dřevěná impregnovaná', note: 'složené sloupy – počet dle sestavy (obvykle 2 ks od rozměru)', unit: 'ks', code: '17 02 04', src: 'ČEZd KL A201.3F',
      vars: [['65×26×8 cm', 8.1], ['100×26×8 cm', 12.5], ['150×26×8 cm', 18.7], ['240×26×15 cm', 56.2], ['340×26×15 cm', 79.6]] },
    // Katalogový list ČEZd A201.501F (16. 6. 2023) – hmotnost [kg]; kód odpadu dle KL beton 17 01 01
    { id: 'ezp', g: 'podpery', name: 'Betonová patka pro dřevěný sloup', unit: 'ks', code: '17 01 01', src: 'ČEZd KL A201.501F',
      // EZP 20 K (válcová Ø 0,2 × 2,9 m, uvedena v KL A201.3F) – hmotnost KL neuvádí: objem × 2 483 kg/m³ (hustota odvozená z EZP 20 H: 288 kg / 0,116 m³)
      vars: [['EZP 20 H (hranolová)', 288], ['EZP 40 H (hranolová)', 481], ['EZP 60 H (hranolová)', 737], ['EZP 20 K (válcová)', 226]] },
    // Katalogové listy ČEZd A0201.101A (SEG – Západ, Střed, Sever, Východ) a A0201.102A (EGE – Morava), 15. 10. 2022: hmotnost dříku m [kg] bez dělení / dělený nad základem; kód 17 04 05
    { id: 'sps', g: 'podpery', name: 'Příhradový stožár vn ocelový', note: 'typ délka [m] / vrcholová síla [kN] · hmotnost dříku bez konzol · základ se přidá jako samostatná položka', unit: 'ks', code: FE, src: 'ČEZd KL A0201.101A / 102A', zakl: 'zps',
      vars: [['12/20 – nedělený', 747], ['12/20 – dělený nad základem', 776], ['13,5/20 – nedělený', 832], ['13,5/20 – dělený nad základem', 862], ['15/20 – nedělený', 955], ['15/20 – dělený nad základem', 995], ['16,5/20 – nedělený', 1062], ['16,5/20 – dělený nad základem', 1062], ['18/20 – nedělený', 1151], ['18/20 – dělený nad základem', 1181], ['21/20 – nedělený', 1344], ['21/20 – dělený nad základem', 1373], ['24/20 – nedělený', 1586], ['24/20 – dělený nad základem', 1615], ['28/20 – nedělený', 1901], ['28/20 – dělený nad základem', 1930], ['12/30 – nedělený', 837], ['12/30 – dělený nad základem', 871], ['13,5/30 – nedělený', 931], ['13,5/30 – dělený nad základem', 965], ['15/30 – nedělený', 1045], ['15/30 – dělený nad základem', 1045], ['16,5/30 – nedělený', 1140], ['16,5/30 – dělený nad základem', 1140], ['18/30 – nedělený', 1324], ['18/30 – dělený nad základem', 1358], ['21/30 – nedělený', 1473], ['21/30 – dělený nad základem', 1507], ['24/30 – nedělený', 1710], ['24/30 – dělený nad základem', 1744], ['12/40 – nedělený', 965], ['12/40 – dělený nad základem', 1005], ['13,5/40 – nedělený', 1084], ['13,5/40 – dělený nad základem', 1125], ['15/40 – nedělený', 1246], ['15/40 – dělený nad základem', 1246], ['16,5/40 – nedělený', 1342], ['16,5/40 – dělený nad základem', 1342], ['18/40 – nedělený', 1489], ['18/40 – dělený nad základem', 1530], ['21/40 – nedělený', 1738], ['21/40 – dělený nad základem', 1778], ['24/40 – nedělený', 2018], ['24/40 – dělený nad základem', 2059], ['28/40 – nedělený', 2625], ['28/40 – dělený nad základem', 2666], ['12/60 – nedělený', 1363], ['12/60 – dělený nad základem', 1409], ['13,5/60 – nedělený', 1533], ['13,5/60 – dělený nad základem', 1579], ['15/60 – nedělený', 1751], ['15/60 – dělený nad základem', 1751], ['16,5/60 – nedělený', 1713], ['16,5/60 – dělený nad základem', 1713], ['18/60 – nedělený', 2086], ['18/60 – dělený nad základem', 2132], ['21/60 – nedělený', 2414], ['21/60 – dělený nad základem', 2460], ['24/60 – nedělený', 2803], ['24/60 – dělený nad základem', 2849], ['28/60 – nedělený', 3051], ['28/60 – dělený nad základem', 3097], ['34,5/60 – nedělený', 4187], ['34,5/60 – dělený nad základem', 4187], ['12/80 – nedělený', 1509], ['12/80 – dělený nad základem', 1578], ['13,5/80 – nedělený', 1694], ['13,5/80 – dělený nad základem', 1763], ['15/80 – nedělený', 1968], ['15/80 – dělený nad základem', 1968], ['16,5/80 – nedělený', 2086], ['16,5/80 – dělený nad základem', 2086], ['18/80 – nedělený', 2289], ['18/80 – dělený nad základem', 2358], ['21/80 – nedělený', 2636], ['21/80 – dělený nad základem', 2705], ['24/80 – nedělený', 3062], ['24/80 – dělený nad základem', 3131], ['16,5/100 – nedělený', 2316], ['16,5/100 – dělený nad základem', 2385], ['18/100 – nedělený', 2528], ['18/100 – dělený nad základem', 2622], ['21/100 – nedělený', 2953], ['21/100 – dělený nad základem', 3035], ['24/100 – nedělený', 3408], ['24/100 – dělený nad základem', 3501]],
      varsM: [['12/20 – nedělený', 778], ['12/20 – dělený nad základem', 704], ['13,5/20 – nedělený', 900], ['13,5/20 – dělený nad základem', 789], ['15/20 – nedělený', 875], ['15/20 – dělený nad základem', 875], ['16,5/20 – nedělený', 1035], ['16,5/20 – dělený nad základem', 975], ['18/20 – nedělený', 1144], ['18/20 – dělený nad základem', 1072], ['21/20 – nedělený', 1251], ['21/20 – dělený nad základem', 1251], ['24/20 – nedělený', 1552], ['24/20 – dělený nad základem', 1495], ['28/20 – nedělený', 1854], ['28/20 – dělený nad základem', 1839], ['12/30 – nedělený', 843], ['12/30 – dělený nad základem', 798], ['13,5/30 – nedělený', 968], ['13,5/30 – dělený nad základem', 893], ['15/30 – nedělený', 963], ['15/30 – dělený nad základem', 963], ['16,5/30 – nedělený', 1144], ['16,5/30 – dělený nad základem', 1072], ['18/30 – nedělený', 1255], ['18/30 – dělený nad základem', 1239], ['21/30 – nedělený', 1453], ['21/30 – dělený nad základem', 1453], ['24/30 – nedělený', 1723], ['24/30 – dělený nad základem', 1712], ['12/40 – nedělený', 886], ['12/40 – dělený nad základem', 899], ['13,5/40 – nedělený', 1015], ['13,5/40 – dělený nad základem', 1023], ['15/40 – nedělený', 1209], ['15/40 – dělený nad základem', 1209], ['16,5/40 – nedělený', 1381], ['16,5/40 – dělený nad základem', 1335], ['18/40 – nedělený', 1554], ['18/40 – dělený nad základem', 1518], ['21/40 – nedělený', 1779], ['21/40 – dělený nad základem', 1779], ['24/40 – nedělený', 2114], ['24/40 – dělený nad základem', 2108], ['28/40 – nedělený', 2550], ['28/40 – dělený nad základem', 2589], ['12/60 – nedělený', 1176], ['12/60 – dělený nad základem', 1195], ['13,5/60 – nedělený', 1348], ['13,5/60 – dělený nad základem', 1348], ['15/60 – nedělený', 1500], ['15/60 – dělený nad základem', 1500], ['16,5/60 – nedělený', 1690], ['16,5/60 – dělený nad základem', 1684], ['18/60 – nedělený', 1996], ['18/60 – dělený nad základem', 1982], ['21/60 – nedělený', 2333], ['21/60 – dělený nad základem', 2333], ['24/60 – nedělený', 2753], ['24/60 – dělený nad základem', 2772], ['28/60 – nedělený', 3277], ['28/60 – dělený nad základem', 3363], ['34,5/60 – nedělený', 4409], ['34,5/60 – dělený nad základem', 4498], ['12/80 – nedělený', 1343], ['12/80 – dělený nad základem', 1374], ['13,5/80 – nedělený', 1529], ['13,5/80 – dělený nad základem', 1549], ['15/80 – nedělený', 1803], ['15/80 – dělený nad základem', 1803], ['16,5/80 – nedělený', 2034], ['16,5/80 – dělený nad základem', 2062], ['18/80 – nedělený', 2228], ['18/80 – dělený nad základem', 2248], ['21/80 – nedělený', 2644], ['21/80 – dělený nad základem', 2644], ['24/80 – nedělený', 3097], ['24/80 – dělený nad základem', 3142], ['16,5/100 – nedělený', 2261], ['16,5/100 – dělený nad základem', 2259], ['18/100 – nedělený', 2355], ['18/100 – dělený nad základem', 2434], ['21/100 – nedělený', 2900], ['21/100 – dělený nad základem', 2900], ['24/100 – nedělený', 3376], ['24/100 – dělený nad základem', 3501]] },
    // Betonový základ příhradového stožáru – EGÚ Brno 02/2023: objem betonu podle typu a zeminy × 2 400 kg/m³
    { id: 'zps', g: 'podpery', name: 'Betonový základ příhradového stožáru', note: 'pro typ stožáru · zemina se volí ve výkazu · přidá se i automaticky se stožárem', unit: 'ks', code: '17 01 01', src: 'EGÚ Brno – Základy PS 02/2023', soil: 'ZAKLPS',
      vars: Object.keys(ZAKLPS.V).map((t) => [t, Math.round(ZAKLPS.V[t][ZAKLPS.def] * ZAKLPS.rho)]) },
    { id: 'zakl', g: 'podpery', name: 'Betonový základ – jiný', note: 'zadejte objem v m³ (základy betonových sloupů a příhradových stožárů jsou samostatné položky)', unit: 'm³', code: '17 01 01', src: 'ČSN EN 1991-1-1, tab. A.1', kg: 2400 },
    // Katalogové listy ČEZd A0202.101A–121A (15. 10. 2022): konzoly a výzbroj pro příhradové stožáry vn. Liché = SEG (Západ, Střed, Sever, Východ),
    // sudé = EGE (Morava); A0202.121A = Energetika servis (všechny regiony). Hmotnost m [kg] sestavy, kód 17 04 05.
    { id: 'kvA', g: 'konzolyvn', name: 'Konzola A rovinná oboustranná', note: 'typ–hlava stožáru (L = 15 kN, T = 30 kN)', unit: 'ks', code: FE, src: 'ČEZd KL A0202.101A / 102A',
      vars: [['A0L–400 – vyložení 600 mm, 15 kN', 43], ['A0L–600 – vyložení 600 mm, 15 kN', 51.2], ['A0T–600 – vyložení 600 mm, 30 kN', 66], ['A1L–400 – vyložení 1000 mm, 15 kN', 52.3], ['A1L–600 – vyložení 1000 mm, 15 kN', 56.1], ['A1T–600 – vyložení 1000 mm, 30 kN', 70], ['A2L–400 – vyložení 1250 mm, 15 kN', 76.8], ['A2L–600 – vyložení 1250 mm, 15 kN', 63.6], ['A2T–600 – vyložení 1250 mm, 30 kN', 94.9], ['A3L–400 – vyložení 1500 mm, 15 kN', 92.2], ['A3L–600 – vyložení 1500 mm, 15 kN', 83.3], ['A3T–600 – vyložení 1500 mm, 30 kN', 111.3], ['A4L–400 – vyložení 2000 mm, 15 kN', 146], ['A4L–600 – vyložení 2000 mm, 15 kN', 142.8], ['A4T–600 – vyložení 2000 mm, 30 kN', 149.8], ['A5L–400 – vyložení 2250 mm, 15 kN', 165.2], ['A5L–600 – vyložení 2250 mm, 15 kN', 157.5], ['A5T–600 – vyložení 2250 mm, 30 kN', 168.8]],
      varsM: [['A0L–400 – vyložení 600 mm, 15 kN', 46], ['A0L–600 – vyložení 600 mm, 15 kN', 54], ['A0T–600 – vyložení 600 mm, 30 kN', 54], ['A1L–400 – vyložení 1000 mm, 15 kN', 58], ['A1L–600 – vyložení 1000 mm, 15 kN', 65], ['A1T–600 – vyložení 1000 mm, 30 kN', 65], ['A2L–400 – vyložení 1250 mm, 15 kN', 67], ['A2L–600 – vyložení 1250 mm, 15 kN', 72], ['A2T–600 – vyložení 1250 mm, 30 kN', 72], ['A3L–400 – vyložení 1500 mm, 15 kN', 88], ['A3L–600 – vyložení 1500 mm, 15 kN', 93], ['A3T–600 – vyložení 1500 mm, 30 kN', 93], ['A4L–400 – vyložení 2000 mm, 15 kN', 135], ['A4L–600 – vyložení 2000 mm, 15 kN', 141], ['A4T–600 – vyložení 2000 mm, 30 kN', 141], ['A5L–400 – vyložení 2250 mm, 15 kN', 149], ['A5L–600 – vyložení 2250 mm, 15 kN', 155], ['A5T–600 – vyložení 2250 mm, 30 kN', 159]] },
    { id: 'kvB', g: 'konzolyvn', name: 'Konzola B rovinná jednostranná', note: 'typ–hlava stožáru (L = 15 kN, T = 30 kN)', unit: 'ks', code: FE, src: 'ČEZd KL A0202.103A / 104A',
      vars: [['B0L–400 – vyložení 600 mm, 15 kN', 27], ['B0L–600 – vyložení 600 mm, 15 kN', 32], ['B0T–600 – vyložení 600 mm, 30 kN', 42], ['B1L–400 – vyložení 1000 mm, 15 kN', 28.8], ['B1L–600 – vyložení 1000 mm, 15 kN', 32.4], ['B1T–600 – vyložení 1000 mm, 30 kN', 40.6], ['B2L–400 – vyložení 1250 mm, 15 kN', 38.9], ['B2L–600 – vyložení 1250 mm, 15 kN', 42.6], ['B2T–600 – vyložení 1250 mm, 30 kN', 54.7], ['B3L–400 – vyložení 1500 mm, 15 kN', 49.9], ['B3L–600 – vyložení 1500 mm, 15 kN', 47.2], ['B3T–600 – vyložení 1500 mm, 30 kN', 64.7]],
      varsM: [['B0L–400 – vyložení 600 mm, 15 kN', 29], ['B0L–600 – vyložení 600 mm, 15 kN', 37], ['B0T–600 – vyložení 600 mm, 30 kN', 37], ['B1L–400 – vyložení 1000 mm, 15 kN', 34], ['B1L–600 – vyložení 1000 mm, 15 kN', 41], ['B1T–600 – vyložení 1000 mm, 30 kN', 41], ['B2L–400 – vyložení 1250 mm, 15 kN', 38], ['B2L–600 – vyložení 1250 mm, 15 kN', 44], ['B2T–600 – vyložení 1250 mm, 30 kN', 44], ['B3L–400 – vyložení 1500 mm, 15 kN', 49], ['B3L–600 – vyložení 1500 mm, 15 kN', 56], ['B3T–600 – vyložení 1500 mm, 30 kN', 56]] },
    { id: 'kvC', g: 'konzolyvn', name: 'Konzola C rovinná odbočná', unit: 'ks', code: FE, src: 'ČEZd KL A0202.105A / 106A',
      vars: [['C0–400 – vyložení 855 mm', 31.5], ['C0–600 – vyložení 855 mm', 31.5], ['C1–400 – vyložení 1000 mm', 35.7], ['C1–600 – vyložení 1000 mm', 35.7]] },
    { id: 'kvD', g: 'konzolyvn', name: 'Konzola D pro podpěrný izolátor na vrchol stožáru', unit: 'ks', code: FE, src: 'ČEZd KL A0202.107A / 108A',
      vars: [['D0–400', 3.1], ['D0–600', 4.9]], varsM: [['D0–400', 1.44], ['D0–600', 1.44]] },
    { id: 'kvK', g: 'konzolyvn', name: 'Konzola K – klesačka', unit: 'ks', code: FE, src: 'ČEZd KL A0202.109A / 110A',
      vars: [['K3–400 – vyložení 1182 / 1682 mm', 53], ['K3–600 – vyložení 1182 / 1682 mm', 53]] },
    { id: 'kvP', g: 'konzolyvn', name: 'Konzola P–a', unit: 'ks', code: FE, src: 'ČEZd KL A0202.111A / 112A',
      vars: [['P–a L–400 (15 kN)', 4.6], ['P–a L–600 (15 kN)', 7.6], ['P–a T–600 (30 kN)', 11.4]] },
    { id: 'kv4v', g: 'konzolyvn', name: 'Konzola 4xV – čtyřnásobné vedení s holými vodiči', unit: 'ks', code: FE, src: 'ČEZd KL A0202.113A / 114A',
      vars: [['A1-4xV-NZ – nosná, kratší (vyložení 3050 mm)', 226], ['A2-4xV-NZ – nosná, delší (vyložení 3550 mm)', 255], ['A1-4xV-RZ – rohová, kratší (vyložení 2500 mm)', 197.5], ['A2-4xV-RZ – rohová, delší (vyložení 3000 mm)', 224], ['A1-4xV-KZ – kotevní, kratší (vyložení 2250 mm)', 193.1], ['A2-4xV-KZ – kotevní, delší (vyložení 2750 mm)', 221.1]],
      varsM: [['A1-4xV-NZ – nosná, kratší (vyložení 3050 mm)', 230], ['A2-4xV-NZ – nosná, delší (vyložení 3550 mm)', 256], ['A1-4xV-RZ – rohová, kratší (vyložení 2500 mm)', 169], ['A2-4xV-RZ – rohová, delší (vyložení 3000 mm)', 227], ['A1-4xV-KZ – kotevní, kratší (vyložení 2250 mm)', 185], ['A2-4xV-KZ – kotevní, delší (vyložení 2750 mm)', 277]] },
    { id: 'kv4izv', g: 'konzolyvn', name: 'Konzola 4xIZV – čtyřnásobné vedení s izolovanými vodiči', unit: 'ks', code: FE, src: 'ČEZd KL A0202.115A / 116A',
      vars: [['A1-4xIZV-NZ – nosná, kratší (vyložení 2000 mm)', 185.7], ['A2-4xIZV-NZ – nosná, delší (vyložení 2500 mm)', 217.1], ['A1-4xIZV-RZ – rohová, kratší (vyložení 2000 mm)', 185.7], ['A2-4xIZV-RZ – rohová, delší (vyložení 2500 mm)', 217.1], ['A1-4xIZV-KZ – kotevní, kratší (vyložení 1400 mm)', 137.4], ['A2-4xIZV-KZ – kotevní, delší (vyložení 1900 mm)', 163.3]],
      varsM: [['A1-4xIZV-NZ – nosná, kratší (vyložení 2000 mm)', 146], ['A2-4xIZV-NZ – nosná, delší (vyložení 2500 mm)', 199], ['A1-4xIZV-RZ – rohová, kratší (vyložení 2000 mm)', 146], ['A2-4xIZV-RZ – rohová, delší (vyložení 2500 mm)', 199], ['A1-4xIZV-KZ – kotevní, kratší (vyložení 1400 mm)', 108], ['A2-4xIZV-KZ – kotevní, delší (vyložení 1900 mm)', 165]] },
    { id: 'dzl', g: 'konzolyvn', name: 'Držák zemnicího lana DZL', note: 'DZL-výška [m]-hlava-vodorovná síla [kN]', unit: 'ks', code: FE, src: 'ČEZd KL A0202.117A / 118A',
      vars: [['DZL-1,4-400-5', 31.6], ['DZL-1,4-400-12', 40.6], ['DZL-1,4-600-5', 33.4], ['DZL-1,4-600-12', 39.2], ['DZL-2,2-600-12', 63], ['DZL-2,2-600-16', 69.8]] },
    { id: 'zpv', g: 'konzolyvn', name: 'Zábrana ZPV na příhradový stožár', note: 'hmotnost je individuální podle rozměru dříku – zadejte kg', unit: 'kg', code: FE, src: 'ČEZd KL A0202.119A / 120A', kg: 1 },
    { id: 'esps', g: 'konzolyvn', name: 'Konzola / lišta ES–PS (izolátory, omezovače přepětí)', unit: 'ks', code: FE, src: 'ČEZd KL A0202.121A',
      vars: [['ES-PS 684-00 – konzola podpěrných izolátorů', 10], ['ES-PS 660-10 – konzola omezovačů přepětí 22 kV', 6.6], ['ES-PS 661-10 – konzola omezovačů přepětí 35 kV', 7],
        ['ES-PS 689-00 – lišta omezovačů přepětí 22 kV', 5.3], ['ES-PS 690-00 – lišta omezovačů přepětí 35 kV', 6.4]] },
    { id: 'zebr', g: 'konzolyvn', name: 'Žebřík provozní k úsekovému odpínači', note: 'sada na JB Ø 220–250 mm', unit: 'ks', code: FE, src: 'ČEZd KL A202.291F',
      vars: [['2,3 m', 35], ['4,0 m (dělený na 2 díly)', 48.5]] },
    // Katalogové listy ČEZd A202.021H, 022I, 023J, 024A, 221B: konzoly vn na betonové sloupy (JB = jednoduchý, DB = dvojitý sloup), všechny regiony, kód 17 04 05.
    { id: 'kvdv', g: 'konzolyvn', name: 'Konzola Delta V na betonový sloup', note: '1xz / 2xz = jednoduchý / dvojitý závěs', unit: 'ks', code: FE, src: 'ČEZd KL A202.021H',
      vars: [['DV 11 – JB Ø 180 mm, 1xz', 62.7], ['DV 13 – JB Ø 220 mm, 1xz', 71.7], ['DV 14 – JB Ø 220 mm, 2xz', 83.7], ['DV 15 – JB Ø 220–250 mm, 1xz', 72.2], ['DV 16 – JB Ø 220–250 mm, 2xz', 85.7],
        ['DV 31 – DB Ø 2×220–250 mm, 1xz', 79.7], ['DV 32 – DB Ø 2×220–250 mm, 2xz', 91.7], ['DV 51 – výztužná, JB Ø 220 mm', 51], ['DV 51a – výztužná, JB Ø 250 mm', 51.2], ['DV 61 – výztužná, DB Ø 2×220 mm', 54],
        ['DV 71 – kotevní příložka Delta V (pár)', 3.5]] },
    { id: 'kvparat', g: 'konzolyvn', name: 'Konzola Pařát III lehká na betonový sloup', unit: 'ks', code: FE, src: 'ČEZd KL A202.022I',
      vars: [['784-00 – JB Ø 180–250 mm, 1xz', 67], ['784-01 – JB Ø 180–250 mm, 2xz', 73], ['787-00 – DB Ø 2×220–250 mm, 1xz', 71], ['787-01 – DB Ø 2×220–250 mm, 2xz', 77],
        ['784-02 – kotevní, JB Ø 180–250 mm', 79], ['787-02 – kotevní, DB Ø 2×220–250 mm', 83], ['807-00b – boční nosník BN-Pařát', 4.8]] },
    { id: 'kvrov', g: 'konzolyvn', name: 'Konzola rovinná na betonový sloup', unit: 'ks', code: FE, src: 'ČEZd KL A202.023J',
      vars: [['lehká – JB Ø 180 mm', 68], ['lehká – JB Ø 220–250 mm', 69.4], ['lehká se vzpěrami – JB Ø 180 mm', 76.5], ['lehká se vzpěrami – JB Ø 220–250 mm', 77.8], ['lehká se vzpěrami – DB Ø 2×220–250 mm', 82.2],
        ['těžká – JB Ø 220–250 mm', 127.7], ['těžká – DB Ø 2×220–250 mm', 130.5], ['odbočná 1000 mm – JB Ø 180–250 mm', 42.8], ['odbočná 1000 mm – DBV Ø 2×220–250 mm', 44], ['odbočná 1000 mm – DBW Ø 2×220–250 mm', 43.7]] },
    { id: 'kvbird', g: 'konzolyvn', name: 'Konzola Pařát BirdSafe na betonový sloup', unit: 'ks', code: FE, src: 'ČEZd KL A202.024A',
      vars: [['701-01a – JB Ø 180–250 mm, 1xz', 67], ['701-03a – JB Ø 180–250 mm, 2xz', 71], ['701-02 – DB Ø 2×220–250 mm, 1xz', 65], ['701-04 – DB Ø 2×220–250 mm, 2xz', 72],
        ['701-13 – kotevní, JB Ø 220–250 mm', 79], ['701-14 – kotevní, DB Ø 2×220–250 mm', 81], ['701-11 – kotevní adaptér BirdSafe (sada 3 komplety)', 14.1]] },
    { id: 'kvtyc', g: 'konzolyvn', name: 'Ptačí dosedací tyč 1300 Pařát III', note: 'kat. č. 791-00, JB Ø 180–250 mm i DB', unit: 'ks', code: FE, src: 'ČEZd KL A202.221B', kg: 6 },
    // KL ČEZd A204.002F, 003G, 005E, 006E, 007E (Elektroporcelán) a A204.010C (DRIBO) – podpěrné izolátory vn, celá ČR.
    { id: 'ipv', g: 'izol', name: 'Izolátor vn podpěrný keramický (porcelán)', note: 'hmotnost izolátoru bez šroubu', unit: 'ks', code: '17 01 03', src: 'ČEZd KL A204.002F–007E',
      vars: [['EWP 12,5-24S – 22 kV, 12 kN, s výřezem', 5.9], ['VPA 135/12 – 22 kV, 12 kN', 11.1], ['VPA 180/8a – 22 a 35 kV, 8 kN', 15.3], ['VPAv 180/8/8a – 22 a 35 kV, 8 kN, s výřezem', 17.5], ['VPA 216/8 – 22 a 35 kV, 8 kN, zvýšené znečištění', 20.5]] },
    { id: 'izt', g: 'izol', name: 'Izolátor závěsný skleněný (talíř)', unit: 'ks', code: '17 02 02', src: ORIENT, kg: 3.5 },
    { id: 'izk', g: 'izol', name: 'Izolátor vn podpěrný kompozitní', note: 'se svorkou vodiče', unit: 'ks', code: '17 02 03', src: 'ČEZd KL A204.010C',
      vars: [['SMT 24/B/T – 22 kV, 12 kN', 2], ['SMS 25/0/4/T – 22 kV silné znečištění / 35 kV, 8 kN', 2.6]] },
    { id: 'inn', g: 'izol', name: 'Izolátor nn porcelánový (kladkový / podpěrný)', unit: 'ks', code: '17 01 03', src: ORIENT, kg: 0.5 },
    { id: 'svod', g: 'izol', name: 'Svodič přepětí vn', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 3 },
    { id: 'uso', g: 'izol', name: 'Úsekový odpínač vn', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 120 },
    { id: 'pojv', g: 'izol', name: 'Pojistkový spodek vn s pojistkou', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 6 },

    // ── Kabelová vedení (orientačně, kg na 1 m kabelu) ──
    { id: 'ayky', g: 'kabely', name: 'Kabel nn Al (AYKY, 1-AYKY)', unit: 'm', code: '17 04 11', src: ORIENT, vars: [['4×16', 0.55], ['4×25', 0.75], ['4×35', 0.9], ['4×50', 1.15], ['4×70', 1.4], ['4×95', 1.75], ['4×120', 2.1], ['4×150', 2.55], ['4×240', 3.8], ['3×120+70', 1.9], ['3×240+120', 3.5]] },
    { id: 'cyky', g: 'kabely', name: 'Kabel nn Cu (CYKY)', unit: 'm', code: '17 04 11', src: ORIENT, vars: [['3×1,5', 0.14], ['3×2,5', 0.19], ['4×6', 0.4], ['4×10', 0.62], ['4×16', 0.87], ['4×25', 1.3]] },
    { id: 'axek', g: 'kabely', name: 'Kabel vn jednožilový (22-AXEKVCEY)', note: 'délka každé žíly', unit: 'm', code: '17 04 11', src: ORIENT, vars: [['1×70', 0.75], ['1×120', 0.95], ['1×150', 1.05], ['1×240', 1.35]] },
    { id: 'nkba', g: 'kabely', name: 'Kabel s papírovou izolací a olověným pláštěm (NKBA, ANKTOYPV)', note: 'napuštěný olejem – nebezpečný odpad', unit: 'm', code: '17 04 10', src: ORIENT, vars: [['vn 3×95', 8], ['vn 3×150', 10], ['vn 3×240', 13], ['nn 4×95', 6], ['nn 4×150', 8]] },
    // Mechanické ochrany kabelů – KL ČEZd A421.001D–009A a A418.001E, celá ČR. PVC trubky: KL hmotnost neuvádí → dopočet z rozměrů KL (π·(D−t)·t × 1 400 kg/m³ PVC-U).
    { id: 'trpvc', g: 'kabely', name: 'Trubka s hrdlem PVC třídy 4 (svody)', note: 'Ø vnější / stěna – zadejte délku v m', unit: 'm', code: '17 02 03', src: 'ČEZd KL A421.001D',
      vars: [['PVC 32/2,1', 0.276], ['PVC 40/2,3', 0.381], ['PVC 50/2,9', 0.601], ['PVC 63/3,0', 0.792], ['PVC 75/3,6', 1.131], ['PVC 90/4,3', 1.621]] },
    { id: 'trn450', g: 'kabely', name: 'Trubka s hrdlem PVC typ N450', note: 'Ø vnější / stěna – zadejte délku v m', unit: 'm', code: '17 02 03', src: 'ČEZd KL A421.009A',
      vars: [['PVC 63/1,9', 0.511], ['PVC 75/1,8', 0.58], ['PVC 90/1,8', 0.698], ['PVC 110/2,2', 1.043], ['PVC 160/3,2', 2.207], ['PVC 200/4,0', 3.448]] },
    { id: 'chr', g: 'kabely', name: 'Chránička korugovaná PE (Koruhard, Koruflex)', note: 'KL A421.002G hmotnost neuvádí', unit: 'm', code: '17 02 03', src: ORIENT, vars: [['∅50', 0.25], ['∅110', 0.6], ['∅160', 1.1]] },
    { id: 'kdes', g: 'kabely', name: 'Deska zákrytová plastová DEKAB', note: 'deska 1 m – zadejte délku v m', unit: 'm', code: '17 02 03', src: 'ČEZd KL A421.005E',
      vars: [['DEKAB PVC 150/2', 0.4], ['DEKAB PVC 200/2', 0.5], ['DEKAB PVC 300/2', 0.8], ['DEKAB PE 125/4', 0.4], ['DEKAB PE 300/4', 0.9]] },
    { id: 'pask', g: 'kabely', name: 'Pás krycí plastový DEKAB FLEX', note: 'návin 25 m – zadejte délku v m', unit: 'm', code: '17 02 03', src: 'ČEZd KL A421.008E',
      vars: [['DEKAB FLEX 125/4', 0.4], ['DEKAB FLEX 170/4', 0.55], ['DEKAB FLEX 300/4', 1]] },
    { id: 'fol', g: 'kabely', name: 'Fólie výstražná 330/0,4', note: 'zadejte délku v m', unit: 'm', code: '17 02 03', src: 'ČEZd KL A418.001E', kg: 0.112 },
    { id: 'kdeb', g: 'kabely', name: 'Deska krycí betonová KD', note: 'délka 500 mm', unit: 'ks', code: '17 01 01', src: 'ČEZd KL A421.007E',
      vars: [['KD I – 170 × 45 × 500', 7.5], ['KD II – 230 × 45 × 500', 10], ['KD III – 300 × 45 × 500', 13.5]] },
    { id: 'kzb', g: 'kabely', name: 'Žlab kabelový betonový KZ', note: 'délka 500 mm', unit: 'ks', code: '17 01 01', src: 'ČEZd KL A421.006E',
      vars: [['KZ I – 175 × 135 × 500', 14], ['KZ II – 230 × 195 × 500', 25], ['KZ III – 320 × 270 × 500', 41]] },
    { id: 'zekan', g: 'kabely', name: 'Žlab kabelový plastový ZEKAN s víkem (N450)', note: 'díl 1 200 mm', unit: 'ks', code: '17 02 03', src: 'ČEZd KL A421.004E',
      vars: [['ZEKAN 2 – 120 × 100', 3.6], ['ZEKAN 3 – 130 × 140', 5.4], ['ZEKAN 4 – 200 × 126', 6.6]] },
    { id: 'kvtp', g: 'kabely', name: 'Kryt vývodových trubek plastový KVTP', unit: 'ks', code: '17 02 03', src: 'ČEZd KL A421.003E',
      vars: [['KVTP 50–63', 0.148], ['KVTP 75–90', 0.295]] },
    { id: 'zpas', g: 'kabely', name: 'Zemnicí pásek FeZn 30×4', unit: 'm', code: FE, src: ORIENT, kg: 0.94 },
    { id: 'ztyc', g: 'kabely', name: 'Zemnicí tyč FeZn 2 m', unit: 'ks', code: FE, src: ORIENT, kg: 6 },

    // ── Trafostanice, rozvaděče, skříně (orientačně) ──
    { id: 'tr', g: 'ts', name: 'Transformátor olejový vn/nn', note: 'olej se vypustí a odevzdá zvlášť', unit: 'ks', src: ORIENT, vars: [['100 kVA', 0, [['olej', '13 03 07', 160], ['transformátor bez oleje', '16 02 14', 460]]], ['160 kVA', 0, [['olej', '13 03 07', 190], ['transformátor bez oleje', '16 02 14', 580]]], ['250 kVA', 0, [['olej', '13 03 07', 240], ['transformátor bez oleje', '16 02 14', 780]]], ['400 kVA', 0, [['olej', '13 03 07', 310], ['transformátor bez oleje', '16 02 14', 1100]]], ['630 kVA', 0, [['olej', '13 03 07', 400], ['transformátor bez oleje', '16 02 14', 1500]]]] },
    { id: 'trpcb', g: 'ts', name: 'Transformátor / kondenzátor s PCB', note: 'zadejte hmotnost v kg', unit: 'kg', code: '16 02 09', src: ORIENT, kg: 1 },
    { id: 'rnn', g: 'ts', name: 'Rozvaděč nn v TS', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 150 },
    { id: 'rvn', g: 'ts', name: 'Rozvaděč vn (pole, vzduchem izolované)', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 350 },
    { id: 'kiosk', g: 'ts', name: 'Skelet kioskové TS betonový', unit: 'ks', code: '17 01 01', src: ORIENT, kg: 10000 },
    { id: 'sto', g: 'ts', name: 'Stožárová TS – ocelová konstrukce a plošina', unit: 'ks', code: FE, src: ORIENT, kg: 350 },
    // Kabelové skříně: typy a regiony podle KL ČEZd A411; hmotnost podle Technického katalogu DCK Holoubkov (dck.cz, podpora/katalogy – DCK_technicky.pdf).
    // DCK = všechny regiony mimo Moravu (only V); betonové SR …/KVW4 (A411.004C) a SS …/NK…-C v pilíři (A411.010D) = celá ČR. ESTA (Morava) hmotnost nemáme → položka skr.
    { id: 'skss', g: 'ts', name: 'Smyčková skříň SS plastová do zdi (DCK)', unit: 'ks', code: '16 02 14', src: 'DCK Holoubkov – Technický katalog (hmotnost) + ČEZd KL A411.002D', only: 'V',
      vars: [['SS 100/NVE1P-C – 3×160 A', 9], ['SS 200/NVE1P-C – 6×160 A', 10], ['SS 300/NVE1P-C – 9×160 A', 12], ['SS 101/NVF1W-C – 3×250 A', 10], ['SS 102/NVF1W-C – 3×400 A', 10],
        ['SS 100/NVE1P (starší, 320×640) – 3×160 A', 11], ['SS 200/NVE1P (starší) – 6×160 A', 15], ['SS 300/NVE1P (starší) – 9×160 A', 16], ['SS 101/NVF1W (starší) – 3×250 A', 12], ['SS 102/NVF1W (starší) – 3×400 A', 12]] },
    { id: 'sksp', g: 'ts', name: 'Smyčková skříň SS v kompaktním pilíři (DCK)', note: 'hmotnost vč. pilíře', unit: 'ks', code: '16 02 14', src: 'DCK Holoubkov – Technický katalog (hmotnost) + ČEZd KL A411.003F / 010D',
      vars: [['SS 100/NKE1P-C – 3×160 A', 20], ['SS 200/NKE1P-C – 6×160 A', 21], ['SS 300/NKE1P-C – 9×160 A', 26], ['SS 101/NKF1W-C – 3×250 A', 21], ['SS 102/NKF1W-C – 3×400 A', 21],
        ['SS 100/NKE1P (starší) – 3×160 A', 22], ['SS 200/NKE1P (starší) – 6×160 A', 30], ['SS 300/NKE1P (starší) – 9×160 A', 31], ['SS 101/NKF1W (starší) – 3×250 A', 23], ['SS 102/NKF1W (starší) – 3×400 A', 23]] },
    { id: 'sksr', g: 'ts', name: 'Rozpojovací skříň SR plastová do zdi (DCK)', unit: 'ks', code: '16 02 14', src: 'DCK Holoubkov – Technický katalog (hmotnost) + ČEZd KL A411.005E + DCK list SR/SD s odpínači', only: 'V',
      vars: [['SR 301/NVW2 – 9×250 A', 26], ['SR 401/NVW2 – 12×250 A', 30], ['SR 501/NVW2 – 15×250 A', 35], ['SR 601/NVW2 – 18×250 A', 43],
        ['SR 202/NVW1 – 6×400 A', 17], ['SR 302/NVW2 – 9×400 A', 26], ['SR 402/NVW2 – 12×400 A', 31], ['SR 502/NVW2 – 15×400 A', 35], ['SR 602/NVW2 – 18×400 A', 41],
        ['SR 408/NVW2 – 6×400 + 6×160 A', 26], ['SR 508/NVW2 – 9×400 + 6×160 A', 32], ['SR 608/NVW2 – 12×400 + 6×160 A', 36],
        ['SR 322/NVW2 – lišty 9×400 A', 29], ['SR 422/NVW2 – lišty 12×400 A', 32], ['SR 522/NVW2 – lišty 15×400 A', 40], ['SR 622/NVW2 – lišty 18×400 A', 49], ['SR 722/NVW2 – lišty 21×400 A', 52], ['SR 822/NVW2 – lišty 24×400 A', 62], ['SR 922/NVW2 – lišty 27×400 A', 67], ['SR 332/NVW2 – svislé pojistkové odpínače: 3× PO vel. 2', 32], ['SR 432/NVW2 – svislé pojistkové odpínače: 4× PO vel. 2', 36], ['SR 532/NVW2 – svislé pojistkové odpínače: 5× PO vel. 2', 45], ['SR 632/NVW2 – svislé pojistkové odpínače: 6× PO vel. 2', 55], ['SR 732/NVW2 – svislé pojistkové odpínače: 7× PO vel. 2', 59], ['SR 832/NVW2 – svislé pojistkové odpínače: 8× PO vel. 2', 70], ['SR 932/NVW2 – svislé pojistkové odpínače: 9× PO vel. 2', 76], ['SR 452/NVW2 – svislé pojistkové odpínače: 2× PO vel. 2 + 2× vel. 00', 32], ['SR 552/NVW2 – svislé pojistkové odpínače: 3× PO vel. 2 + 2× vel. 00', 36], ['SR 652/NVW2 – svislé pojistkové odpínače: 4× PO vel. 2 + 2× vel. 00', 45], ['SR 754/NVW2 – svislé pojistkové odpínače: 3× PO vel. 2 + 4× vel. 00', 46]] },
    { id: 'sksrp', g: 'ts', name: 'Rozpojovací skříň SR v kompaktním pilíři (DCK)', note: 'hmotnost vč. pilíře', unit: 'ks', code: '16 02 14', src: 'DCK Holoubkov – Technický katalog (hmotnost) + ČEZd KL A411.006G + DCK list SR/SD s odpínači', only: 'V',
      vars: [['SR 301/NKW2 – 9×250 A', 49], ['SR 401/NKW2 – 12×250 A', 58], ['SR 501/NKW2 – 15×250 A', 66], ['SR 601/NKW2 – 18×250 A', 73],
        ['SR 202/NKW1 – 6×400 A', 34], ['SR 302/NKW2 – 9×400 A', 49], ['SR 402/NKW2 – 12×400 A', 58], ['SR 502/NKW2 – 15×400 A', 66], ['SR 602/NKW2 – 18×400 A', 73],
        ['SR 408/NKW2 – 6×400 + 6×160 A', 49], ['SR 508/NKW2 – 9×400 + 6×160 A', 59], ['SR 608/NKW2 – 12×400 + 6×160 A', 66],
        ['SR 322/NKW2 – lišty 9×400 A', 44], ['SR 422/NKW2 – lišty 12×400 A', 48], ['SR 522/NKW2 – lišty 15×400 A', 61], ['SR 622/NKW2 – lišty 18×400 A', 73], ['SR 722/NKW2 – lišty 21×400 A', 76], ['SR 822/NKW2 – lišty 24×400 A', 92], ['SR 922/NKW2 – lišty 27×400 A', 100], ['SR 332/NKW2-DIN – svislé pojistkové odpínače: 3× PO vel. 2', 47], ['SR 432/NKW2-DIN – svislé pojistkové odpínače: 4× PO vel. 2', 52], ['SR 532/NKW2-DIN – svislé pojistkové odpínače: 5× PO vel. 2', 66], ['SR 632/NKW2-DIN – svislé pojistkové odpínače: 6× PO vel. 2', 79], ['SR 732/NKW2-DIN – svislé pojistkové odpínače: 7× PO vel. 2', 83], ['SR 832/NKW2-DIN – svislé pojistkové odpínače: 8× PO vel. 2', 100], ['SR 932/NKW2-DIN – svislé pojistkové odpínače: 9× PO vel. 2', 109], ['SR 452/NKW2-DIN – svislé pojistkové odpínače: 2× PO vel. 2 + 2× vel. 00', 47], ['SR 552/NKW2-DIN – svislé pojistkové odpínače: 3× PO vel. 2 + 2× vel. 00', 51], ['SR 652/NKW2-DIN – svislé pojistkové odpínače: 4× PO vel. 2 + 2× vel. 00', 65], ['SR 754/NKW2-DIN – svislé pojistkové odpínače: 3× PO vel. 2 + 4× vel. 00', 66]] },
    { id: 'sksrb', g: 'ts', name: 'Rozpojovací skříň SR betonová do zdi (DCK)', note: 'skelet z vláknobetonu', unit: 'ks', code: '16 02 14', src: 'DCK Holoubkov – Technický katalog (hmotnost) + ČEZd KL A411.004C',
      vars: [['SR 202/KVW4 – 6×400 A', 36], ['SR 302/KVW4 – 9×400 A', 51], ['SR 402/KVW4 – 12×400 A', 68], ['SR 502/KVW4 – 15×400 A', 83],
        ['SR 408/KVW4 – 6×400 + 6×160 A', 51], ['SR 508/KVW4 – 9×400 + 6×160 A', 68], ['SR 608/KVW4 – 12×400 + 6×160 A', 83]] },
    { id: 'sksd', g: 'ts', name: 'Rozpojovací skříň SD plastová do zdi (DCK)', note: 'dělená přípojnice, rozpínací lišta', unit: 'ks', code: '16 02 14', src: 'DCK Holoubkov – Technický katalog (hmotnost) + ČEZd KL A411.008D + DCK list SR/SD s odpínači', only: 'V',
      vars: [['SD 622/NVW2 – 15×400 A + 1 RL', 48], ['SD 722/NVW2 – 18×400 A + 1 RL', 52], ['SD 822/NVW2 – 21×400 A + 1 RL', 61], ['SD 922/NVW2 – 24×400 A + 1 RL', 66], ['SD 022/NVW2 – 27×400 A + 1 RL', 72], ['SD 632/NVW2 – svislé pojistkové odpínače: 5× PO vel. 2 + rozpínací', 54], ['SD 732/NVW2 – svislé pojistkové odpínače: 6× PO vel. 2 + rozpínací', 59], ['SD 832/NVW2 – svislé pojistkové odpínače: 7× PO vel. 2 + rozpínací', 69], ['SD 932/NVW2 – svislé pojistkové odpínače: 8× PO vel. 2 + rozpínací', 75], ['SD 032/NVW2 – svislé pojistkové odpínače: 9× PO vel. 2 + rozpínací', 82], ['SD 752/NVW2 – svislé pojistkové odpínače: 4× PO vel. 2 + 2× vel. 00 + rozpínací', 54], ['SD 852/NVW2 – svislé pojistkové odpínače: 5× PO vel. 2 + 2× vel. 00 + rozpínací', 58], ['SD 952/NVW2 – svislé pojistkové odpínače: 6× PO vel. 2 + 2× vel. 00 + rozpínací', 68]] },
    { id: 'sksdp', g: 'ts', name: 'Rozpojovací skříň SD v kompaktním pilíři (DCK)', note: 'hmotnost vč. pilíře', unit: 'ks', code: '16 02 14', src: 'DCK Holoubkov – Technický katalog (hmotnost) + ČEZd KL A411.009F + DCK list SR/SD s odpínači', only: 'V',
      vars: [['SD 622/NKW2 – 15×400 A + 1 RL', 71], ['SD 722/NKW2 – 18×400 A + 1 RL', 75], ['SD 822/NKW2 – 21×400 A + 1 RL', 87], ['SD 922/NKW2 – 24×400 A + 1 RL', 95], ['SD 022/NKW2 – 27×400 A + 1 RL', 101], ['SD 632/NKW2-DIN – svislé pojistkové odpínače: 5× PO vel. 2 + rozpínací', 76], ['SD 732/NKW2-DIN – svislé pojistkové odpínače: 6× PO vel. 2 + rozpínací', 80], ['SD 832/NKW2-DIN – svislé pojistkové odpínače: 7× PO vel. 2 + rozpínací', 95], ['SD 932/NKW2-DIN – svislé pojistkové odpínače: 8× PO vel. 2 + rozpínací', 110], ['SD 032/NKW2-DIN – svislé pojistkové odpínače: 9× PO vel. 2 + rozpínací', 110], ['SD 752/NKW2-DIN – svislé pojistkové odpínače: 4× PO vel. 2 + 2× vel. 00 + rozpínací', 76], ['SD 852/NKW2-DIN – svislé pojistkové odpínače: 5× PO vel. 2 + 2× vel. 00 + rozpínací', 80], ['SD 952/NKW2-DIN – svislé pojistkové odpínače: 6× PO vel. 2 + 2× vel. 00 + rozpínací', 95]] },
    // ESTA Ivančice (Morava): typy podle KL ČEZd A411; ESTA hmotnost neuvádí → hmotnost stejného typu DCK (Technický katalog DCK), proto orientačně (červená).
    { id: 'esss', g: 'ts', name: 'Smyčková skříň SS plastová do zdi (ESTA)', unit: 'ks', code: '16 02 14', src: ORIENT, only: 'M', note: 'ESTA – hmotnost dle stejného typu DCK',
      vars: [['SS 100/NVE2P – 3×160 A', 9], ['SS 200/NVE2P – 6×160 A', 10], ['SS 300/NVE2P – 9×160 A', 12], ['SS 101/NVF2W – 3×250 A', 10], ['SS 102/NVF2W – 3×400 A', 10]] },
    { id: 'essp', g: 'ts', name: 'Smyčková skříň SS v pilíři (ESTA)', unit: 'ks', code: '16 02 14', src: ORIENT, only: 'M', note: 'ESTA – hmotnost dle stejného typu DCK',
      vars: [['SS 100/NKE2P – 3×160 A', 20], ['SS 200/NKE2P – 6×160 A', 21], ['SS 300/NKE2P – 9×160 A', 26], ['SS 101/NKF2W – 3×250 A', 21], ['SS 102/NKF2W – 3×400 A', 21]] },
    { id: 'essr', g: 'ts', name: 'Rozpojovací skříň SR plastová do zdi (ESTA)', unit: 'ks', code: '16 02 14', src: ORIENT, only: 'M', note: 'ESTA – hmotnost dle stejného typu DCK',
      vars: [['SR 301/NVW2 – 9×250 A', 26], ['SR 401/NVW2 – 12×250 A', 30], ['SR 501/NVW2 – 15×250 A', 35], ['SR 601/NVW2 – 18×250 A', 43], ['SR 202/NVW2 – 6×400 A', 17], ['SR 302/NVW2 – 9×400 A', 26], ['SR 402/NVW2 – 12×400 A', 31], ['SR 502/NVW2 – 15×400 A', 35], ['SR 602/NVW2 – 18×400 A', 41], ['SR 408/NVW2 + P2 – 6×400 + 6×160 A', 26], ['SR 608/NVW2 + P2 – 12×400 + 6×160 A', 36], ['SR 322/NVW2 – lišty 9×400 A', 29], ['SR 422/NVW2 – lišty 12×400 A', 32], ['SR 522/NVW2 – lišty 15×400 A', 40], ['SR 622/NVW2 – lišty 18×400 A', 49], ['SR 722/NVW2 – lišty 21×400 A', 52], ['SR 822/NVW2 – lišty 24×400 A', 62], ['SR 922/NVW2 – lišty 27×400 A', 67]] },
    { id: 'essrp', g: 'ts', name: 'Rozpojovací skříň SR v pilíři (ESTA)', unit: 'ks', code: '16 02 14', src: ORIENT, only: 'M', note: 'ESTA – hmotnost dle stejného typu DCK',
      vars: [['SR 301/NKW2 – 9×250 A', 49], ['SR 401/NKW2 – 12×250 A', 58], ['SR 501/NKW2 – 15×250 A', 66], ['SR 601/NKW2 – 18×250 A', 73], ['SR 202/NKW2 – 6×400 A', 34], ['SR 302/NKW2 – 9×400 A', 49], ['SR 402/NKW2 – 12×400 A', 58], ['SR 502/NKW2 – 15×400 A', 66], ['SR 602/NKW2 – 18×400 A', 73], ['SR 408/NKW+P2 – 6×400 + 6×160 A', 49], ['SR 608/NKW+P2 – 12×400 + 6×160 A', 66], ['SR 322/NKW2 – lišty 9×400 A', 44], ['SR 422/NKW2 – lišty 12×400 A', 48], ['SR 522/NKW2 – lišty 15×400 A', 61], ['SR 622/NKW2 – lišty 18×400 A', 73], ['SR 722/NKW2 – lišty 21×400 A', 76], ['SR 822/NKW2 – lišty 24×400 A', 92], ['SR 922/NKW2 – lišty 27×400 A', 100]] },
    { id: 'essd', g: 'ts', name: 'Rozpojovací skříň SD plastová do zdi (ESTA)', unit: 'ks', code: '16 02 14', src: ORIENT, only: 'M', note: 'ESTA – hmotnost dle stejného typu DCK',
      vars: [['SD 622/NVW2 – 15×400 A + 1 RL', 48], ['SD 722/NVW2 – 18×400 A + 1 RL', 52], ['SD 822/NVW2 – 21×400 A + 1 RL', 61], ['SD 922/NVW2 – 24×400 A + 1 RL', 66], ['SD 022/NVW2 – 27×400 A + 1 RL', 72]] },
    { id: 'essdp', g: 'ts', name: 'Rozpojovací skříň SD v pilíři (ESTA)', unit: 'ks', code: '16 02 14', src: ORIENT, only: 'M', note: 'ESTA – hmotnost dle stejného typu DCK',
      vars: [['SD 622/NKW2 – 15×400 A + 1 RL', 71], ['SD 722/NKW2 – 18×400 A + 1 RL', 75], ['SD 822/NKW2 – 21×400 A + 1 RL', 87], ['SD 922/NKW2 – 24×400 A + 1 RL', 95], ['SD 022/NKW2 – 27×400 A + 1 RL', 101]] },
    { id: 'skr', g: 'ts', name: 'Kabelová skříň – jiný typ', note: 'zadejte, není-li typ v seznamu', unit: 'ks', code: '16 02 14', src: ORIENT, vars: [['plastová', 30], ['ocelová / litinová', 60]] },
    { id: 'bsd', g: 'ts', name: 'Betonová střešní deska pilíře (BSD)', note: 'BSD délka [mm] / 450 / 60-50', unit: 'ks', code: '17 01 01', src: 'ČEZd KL A411.101B',
      vars: [['BSD 670', 38], ['BSD 750', 43], ['BSD 910', 52], ['BSD 1100', 63], ['BSD 1220', 71], ['BSD 1330', 78], ['BSD 1440', 85], ['BSD 1560', 91], ['BSD 1700', 98]] },
    { id: 'erm', g: 'ts', name: 'Elektroměrový rozvaděč', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 15 },
    { id: 'em', g: 'ts', name: 'Elektroměr', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 1.2 },
    { id: 'pojn', g: 'ts', name: 'Pojistkový odpínač / spodek nn', unit: 'ks', code: '16 02 14', src: ORIENT, kg: 2.5 },
    { id: 'aku', g: 'ts', name: 'Akumulátor olověný', note: 'zadejte hmotnost v kg', unit: 'kg', code: '16 06 01', src: ORIENT, kg: 1 },

    // ── Zemní a stavební práce (orientačně) ──
    { id: 'zem', g: 'stavba', name: 'Výkopová zemina a kamení (přebytečná)', unit: 'm³', code: '17 05 04', src: ORIENT, kg: 1800 },
    { id: 'asf', g: 'stavba', name: 'Asfaltový povrch, tl. 10 cm', unit: 'm²', code: '17 03 02', src: ORIENT, kg: 240 },
    { id: 'bet', g: 'stavba', name: 'Betonový povrch / zdivo', unit: 'm³', code: '17 01 01', src: ORIENT, kg: 2300 },
    { id: 'azb', g: 'stavba', name: 'Azbestocementové desky / trouby', unit: 'kg', code: '17 06 05', src: ORIENT, kg: 1 },
    { id: 'cih', g: 'stavba', name: 'Cihelné zdivo', unit: 'm³', code: '17 01 02', src: ORIENT, kg: 1800 },
    { id: 'zemz', g: 'stavba', name: 'Zemina a kamení znečištěné', unit: 'm³', code: '17 05 03', src: ORIENT, kg: 1800 },
    { id: 'ster', g: 'stavba', name: 'Štěrk', unit: 'm³', code: '17 05 04', src: ORIENT, kg: 1700 },
    { id: 'sms', g: 'stavba', name: 'Směsný stavební odpad', unit: 'kg', code: '17 09 04', src: ORIENT, kg: 1 },
    { id: 'smsz', g: 'stavba', name: 'Směsný stavební odpad znečištěný', unit: 'kg', code: '17 09 03', src: ORIENT, kg: 1 },
    { id: 'drev', g: 'stavba', name: 'Dřevní hmota z kácení (větve, keře, stromy)', unit: 'kg', code: '20 02 01', src: ORIENT, kg: 1 },
    { id: 'obp', g: 'stavba', name: 'Obaly papírové a lepenkové', unit: 'kg', code: '15 01 01', src: ORIENT, kg: 1 },
    { id: 'obpl', g: 'stavba', name: 'Obaly plastové', unit: 'kg', code: '15 01 02', src: ORIENT, kg: 1 },
    { id: 'obn', g: 'stavba', name: 'Obaly od nebezpečných látek', unit: 'kg', code: '15 01 10', src: ORIENT, kg: 1 },
  ];


  // Informace k položkám (tlačítko „i“ v katalogu): t = popis, img = obrázek (cesta), imgBy = obrázek podle prvního slova varianty.
  // Konzoly z PNE 34 8401 mají obrázek automaticky (img/pne-NN.png = výkres přílohy NN).
  const INFO = {
    alfek: { t: 'Holé lano z hliníkových drátů s ocelovou pozinkovanou duší (AlFe, dle ČSN EN 50182 značeno AL1/ST1A). Současný standard ČEZd pro venkovní vedení vn, omezeně i nn. Délka = součet délek všech vodičů (fází). Odpad: ocelové a hliníkové dráty → 17 04 07 Směsné kovy, šrotování/recyklace.', img: 'img/alfe.png' },
    alfen: { t: 'Starší typy lan AlFe používané na vedeních nn (ZSNP, AlFe 3, 4, 6). Hmotnosti z tabulky ČEZd „vodiče pro vedení nn“. Délka = součet délek všech vodičů.', img: 'img/alfe.png' },
    fep: { t: 'Lano z ocelových pozinkovaných drátů (FeZn). Používá se jako vodič, zemnicí lano (svod, propojení bleskojistek) a pro kotvení podpěrných bodů (kotvy sloupů, střešníků). Odpad 17 04 05 Železo a ocel.', img: 'img/fe.png' },
    nfa: { t: 'Samonosný svazek čtyř izolovaných hliníkových žil s izolací XLPE, bez nosného lana a bez společného pláště (označení NFA2X, dříve 1-AXS). Používá se na kmenová vedení nn a přípojky na sloupech a fasádách. Nahrazuje AES. Odpad 17 04 11 Kabely.', img: 'img/nfa.jpg' },
    aykyz: { t: 'Závěsný kabel 3+PEN s hliníkovými plnými jádry, PVC izolací i pláštěm a pevně zalisovaným ocelovým nosným lanem Ø 5 mm. Používá se hlavně na domovní přípojky nn. Odpad 17 04 11 Kabely.', img: 'img/aykyz.jpg' },
    aesn: { t: 'Starší samonosný svazek izolovaných hliníkových žil s izolací z lineárního PE (AES). Konstrukcí, rozměry i hmotností odpovídá NFA2X, který ho nahradil (srovnání v KL ČEZd A106.001H). Provedení 3×70+54,6 a 3×120+95 mají nulový vodič jiného průřezu, 2×16 jsou dvoužilové přípojky. Odpad 17 04 11 Kabely.', img: 'img/nfa.jpg' },
    kvA: { t: 'Ocelová svařovaná žárově zinkovaná konzola tvaru A (rovinná, oboustranná) pro příhradové stožáry vn, pro závěsné izolátory s vodiči na obou stranách. Typ: číslo = vyložení (A0 600 mm … A5 2 250 mm), L = lehká 15 kN, T = těžká 30 kN; 400 / 600 = rozměr hlavy stožáru v mm. Hmotnost z KL podle regionu: Východ – SEG (A0202.101A), Morava – EGE (A0202.102A). Odpad 17 04 05.', img: 'img/kvn-a.png' },
    kvB: { t: 'Konzola tvaru B – rovinná jednostranná pro příhradové stožáry vn (vodiče jen na jedné straně). Typ: B0 600 mm … B3 1 500 mm vyložení, L = 15 kN, T = 30 kN; 400 / 600 = hlava stožáru. Východ – SEG (A0202.103A), Morava – EGE (A0202.104A). Odpad 17 04 05.', img: 'img/kvn-b.png' },
    kvC: { t: 'Konzola tvaru C – rovinná odbočná pro příhradové stožáry vn (odbočka vedení). C0 = vyložení 855 mm, C1 = 1 000 mm; 400 / 600 = hlava stožáru. KL A0202.105A (SEG) a 106A (EGE) – stejné hmotnosti. Odpad 17 04 05.', img: 'img/kvn-c.png' },
    kvD: { t: 'Konzola D pro uchycení podpěrného izolátoru na vrchol příhradového stožáru vn. Východ – SEG (A0202.107A): 3,1 / 4,9 kg, Morava – EGE (A0202.108A): 1,44 kg. Odpad 17 04 05.', img: 'img/kvn-d.png' },
    kvK: { t: 'Konzola K – klesačka pro příhradové stožáry vn (svod vodičů po stožáru, např. ke kabelu nebo odpínači). Vyložení 1 182 / 1 682 mm. KL A0202.109A (SEG) a 110A (EGE). Odpad 17 04 05.', img: 'img/kvn-k.png' },
    kvP: { t: 'Konzola P–a pro příhradové stožáry vn (krátká konzola z U profilu pro podpěrný izolátor). L = 15 kN, T = 30 kN; 400 / 600 = hlava stožáru. KL A0202.111A (SEG) a 112A (EGE). Odpad 17 04 05.', img: 'img/kvn-p.png' },
    kv4v: { t: 'Konzola 4xV – rovinná oboustranná pro čtyřnásobná vedení vn s holými vodiči (12 vodičů na stožár). NZ = nosná, RZ = rohová, KZ = kotevní; A1 = kratší, A2 = delší. Východ – SEG (A0202.113A), Morava – EGE (A0202.114A). Odpad 17 04 05.', img: 'img/kvn-4v.png' },
    kv4izv: { t: 'Konzola 4xIZV – rovinná oboustranná pro čtyřnásobná vedení vn s izolovanými vodiči. NZ = nosná, RZ = rohová, KZ = kotevní; A1 = kratší, A2 = delší. Východ – SEG (A0202.115A), Morava – EGE (A0202.116A). Odpad 17 04 05.', img: 'img/kvn-4izv.png' },
    dzl: { t: 'Držák zemnicího lana (DZL) na vrchol příhradového stožáru vn. Označení DZL-výška [m]-hlava stožáru [mm]-vodorovná síla [kN]. KL A0202.117A (SEG) a 118A (EGE) – stejné hmotnosti. Odpad 17 04 05.', img: 'img/kvn-dzl.png' },
    zpv: { t: 'Zábrana proti vylezení (ZPV) na dřík příhradového stožáru vn. KL A0202.119A / 120A uvádí, že hmotnost je individuální podle rozměru dříku stožáru – zadejte skutečnou hmotnost v kg. Odpad 17 04 05.', img: 'img/kvn-zpv.png' },
    stup: { t: 'Ocelová stupačka z úhelníku L 45×45×5, žárově zinkovaná, připevněná na betonový sloup svorníkovým třmenem (PNE 34 8601 příl. 21). Typová vodorovná síla 3 kN, svislá 6,7 kN. Hmotnost sestavy 2,5 kg podle KL A202.292G, všechny regiony. Odpad 17 04 05.', img: 'img/stupacka.png' },
    zebr: { t: 'Provozní žebřík k úsekovému odpínači na jednoduchém betonovém sloupu Ø 220–250 mm – nosný profil U 50 se stupadly, protistupadlem, třmeny a zemnicími svorkami SR02. Délka 2,3 m (35,0 kg) nebo 4,0 m dělený na dva díly (48,5 kg) podle KL A202.291F, všechny regiony. Odpad 17 04 05.', img: 'img/zebrik.png' },
    kvdv: { t: 'Ocelová žárově zinkovaná konzola Delta V (výrobce SEG) na betonové sloupy vn – vodiče do trojúhelníku, dva šikmé boční nosníky a svislý nosník. JB = jednoduchý sloup, DB = dvojitý sloup; 1xz / 2xz = jednoduchý / dvojitý závěs. DV 51/51a/61 = výztužné konzoly, DV 71 = pár kotevních příložek. Hmotnosti sestav podle KL A202.021H, platí pro všechny regiony. Odpad 17 04 05.', img: 'img/kvn-deltav.png' },
    kvparat: { t: 'Ocelová žárově zinkovaná konzola Pařát III lehká (výrobce Energetika servis) na betonové sloupy vn – tři ramena pro podpěrné izolátory, kotevní provedení s adaptéry pro závěsné izolátory; boční nosník BN-Pařát. JB = jednoduchý, DB = dvojitý sloup. Hmotnosti sestav podle KL A202.022I, všechny regiony. Odpad 17 04 05.', img: 'img/kvn-parat.png' },
    kvrov: { t: 'Konzola rovinná (výrobce HRAZDÍRA-ELEKTRO) na betonové sloupy vn – vodiče v jedné vodorovné rovině, vodorovná konstrukce stažená svorníky s nosníkem. Lehká, lehká se vzpěrami, těžká a odbočná (1000 mm). Hmotnosti sestav podle KL A202.023J, všechny regiony. Odpad 17 04 05.', img: 'img/kvn-rovinna.png' },
    kvbird: { t: 'Konzola Pařát BirdSafe (výrobce Energetika servis) na betonové sloupy vn – provedení chránící ptactvo (sklon bočních ramen), nosná i kotevní; kotevní adaptér BirdSafe se dodává po sadě 3 kompletů. Hmotnosti podle KL A202.024A, všechny regiony. Odpad 17 04 05.', img: 'img/kvn-birdsafe.png' },
    kvtyc: { t: 'Ptačí dosedací tyč 1300 ke konzole Pařát III – ocelová trubka s profilem U a stupačkou, odvádí ptáky mimo zónu vodičů. Hmotnost 6,0 kg podle KL A202.221B, všechny regiony. Odpad 17 04 05.', img: 'img/kvn-tyc.png' },
    esps: { t: 'Konzoly a lišty ES–PS (výrobce Energetika servis) pro příhradové stožáry vn a odpínače: konzola podpěrných izolátorů 684-00 (např. pro klesačky), konzoly a lišty omezovačů přepětí 22 kV a 35 kV. Hmotnost sestavy podle KL A0202.121A, platí pro všechny regiony. Odpad 17 04 05.', img: 'img/kvn-esps.png' },
    sps: { t: 'Ocelový příhradový stožár vn svařovaný z profilů, žárově zinkovaný, osazený do betonového základu. Typ = délka [m] / typová vrcholová síla [kN] (štítek 4–4,5 m nad patou). Hmotnost dříku z KL podle regionu: Východ – výrobce SEG (KL A0201.101A), Morava – výrobce EGE (KL A0201.102A); varianta „dělený nad základem“ má samostatný základový díl. Hmotnost nezahrnuje konzoly, držák zemnicího lana ani výzbroj – ty se zadávají zvlášť. Odpad 17 04 05 Železo a ocel. Při přidání stožáru se do výkazu automaticky přidá samostatná položka Betonový základ příhradového stožáru.', img: 'img/stozar-ps.png' },
    zps: { t: 'Betonový základ příhradového stožáru (hranolový nebo stupňový, betonáž 0,3 m nad terén) vybouraný při demontáži. Objem betonu podle typu stožáru a zeminy z tabulek EGÚ Brno Základy příhradových stožárů (aktualizace 02/2023), platí pro celou ČR; hmotnost 2 400 kg/m³ (prostý beton). Zeminu zvolte ve výkazu, výchozí je hlinitopísčitá. Odpad 17 01 01 Beton.', img: 'img/zaklad-ps.png' },
    zbs: { t: 'Hranolový betonový základ betonového sloupu (betonáž do úrovně terénu), vybouraný při demontáži sloupu. Objem betonu podle typu sloupu a zeminy z tabulek EGÚ Brno Základy betonových sloupů (aktualizace 5/2022) – objem základu bez objemu vetknutého sloupu; hmotnost 2 400 kg/m³ (prostý beton). Zeminu zvolte ve výkazu (spraše, hlinitopísčitá, jíly a hlíny měkké / tuhé / pevné / tvrdé, písky, štěrkovité); výchozí je hlinitopísčitá. Region: Východ – sloupy Sloupárna Majdalena, Morava – ELV Produkt (liší se 9/12, 9/15, 10,5/6). Odpad 17 01 01 Beton.', img: 'img/zaklad-bet.png' },
    sbetk: { t: 'Sloup z předpjatého odstřeďovaného betonu (dutý komolý kužel) pro venkovní vedení vn a nn. Typ = délka [m] / jmenovitá vrcholová síla [kN], je uveden na štítku ve výšce 4 m od paty. Hmotnost dle KL podle regionu: Východ – výrobce Sloupárna Majdalena, Morava – výrobce ELV Produkt. Odpad 17 01 01 Beton (výztuž se nevyčleňuje). Při přidání sloupu se do výkazu automaticky přidá i samostatná položka Betonový základ sloupu stejného typu a počtu (lze ji upravit nebo odebrat).', img: 'img/sloup-bet.jpg' },
    sdrk: { t: 'Jednotlivý impregnovaný dřevěný sloup (smrk, jedle, borovice; impregnace solí, pata kreosotem). J = do země, Jp = na betonovou patku. Hmotnost dopočtena z rozměrů KL při 600 kg/m³. Pro celý složený sloup použijte položku „celá sestava“. Odpad 17 02 04* (nebezpečný).', img: 'img/drev-J.png' },
    sdrs: { t: 'Kompletní sestava dřevěného sloupu dle „obsahu doporučených sestav“ v KL: sloupy + kleštiny (dřevo 17 02 04*) + betonové patky (17 01 01). J jednoduchý, D dvojitý, Š rozkročený 1 m, A rozkročený 2,5 m – vše do země; Jp, Dp, Šp, Ap totéž na patkách. Drobné kování a plastové kryty se nezapočítávají.',
      imgBy: { J: 'img/drev-J.png', D: 'img/drev-D.png', 'Š': 'img/drev-S.png', A: 'img/drev-A.png', Jp: 'img/drev-Jp.png', Dp: 'img/drev-Dp.png', 'Šp': 'img/drev-Sp.png', Ap: 'img/drev-Ap.png' } },
    klest: { t: 'Impregnovaný dřevěný hranol spojující sloupy složených sloupů (D, Š, A a varianty na patkách). Hmotnost dopočtena z rozměrů při 600 kg/m³. Odpad 17 02 04*.', img: 'img/drev-A.png' },
    ezp: { t: 'Železobetonová patka (tyčový prefabrikát), ke které je přišroubován dřevěný sloup nad zemí. Používá se v záplavových a bažinatých místech. H = hranolová, K = válcová. Odpad 17 01 01 Beton (výztuž a páska 17 04 05 se nevyčleňují).', img: 'img/patka-ezp.png' },
    zakl: { t: 'Betonový základ vybouraný při demontáži, pro který není typová tabulka (jiný stožár, atypický základ). Zadává se objem v m³, hmotnost 2 400 kg/m³ = objemová tíha prostého betonu 24 kN/m³ podle ČSN EN 1991-1-1, tab. A.1. Základy betonových sloupů a příhradových stožárů jsou samostatné položky.' },
    ipv: { t: 'Plnojádrový keramický podpěrný izolátor vn z porcelánu C110–C130, hnědá glazura, litinová žárově zinkovaná patice se závitem M20 (výrobce Elektroporcelán). EWP 12,5-24S a VPAv 180/8 mají v hlavě výřez pro vodič. Hmotnosti podle KL A204.002F (5,9 kg), 003G (17,5 kg), 005E (11,1 kg) a 007E (20,5 kg); u VPA 180/8a (KL A204.006E) tabulka hmotnost neuvádí, 15,3 kg ±10 % je z výkresu výrobce v témže listu. Celá ČR. Odpad 17 01 03; keramické izolátory nad 4 t vyžadují kontakt s technikem ekologie ČEZd.', img: 'img/izol-vpa.png' },
    izk: { t: 'Kompozitní (silikonový) podpěrný izolátor vn se svorkou pro vodiče Ø 8–21 mm, výrobce DRIBO. SMT 24/B/T: 22 kV, malé a střední znečištění, povrchová cesta 580 mm, 12 kN, 2,0 kg. SMS 25/0/4/T: 22 kV silné znečištění nebo 35 kV, 770 mm, 8 kN, 2,6 kg. KL A204.010C, celá ČR. Odpad 17 02 03 (plasty), kov 17 04 05.', img: 'img/izol-komp.png' },
    izt: { t: 'Skleněný talířový izolátor závěsného řetězce (počítá se každý talíř).' },
    inn: { t: 'Porcelánový izolátor nn – kladkový nebo podpěrný na roubíku.' },
    svod: { t: 'Svodič přepětí vn (bleskojistka).' },
    uso: { t: 'Úsekový odpínač vn na sloupu včetně pohonu.' },
    pojv: { t: 'Pojistkový spodek vn s pojistkou (např. u stožárové TS).' },
    zpas: { t: 'Zemnicí pásek FeZn 30×4 mm. Zadává se délka v m.' },
    ztyc: { t: 'Zemnicí tyč FeZn délky 2 m.' },
    ayky: { t: 'Silový kabel nn s hliníkovými jádry, PVC izolací a pláštěm (AYKY, 1-AYKY). Zadává se délka kabelu.' },
    cyky: { t: 'Silový kabel nn s měděnými jádry (CYKY). Zadává se délka kabelu.' },
    axek: { t: 'Jednožilový kabel vn 22 kV s Al jádrem a XLPE izolací (22-AXEKVCEY). U trojice se zadává délka každé žíly.' },
    nkba: { t: 'Starší kabel s papírovou izolací napuštěnou olejem a olověným pláštěm (NKBA, ANKTOYPV) – nebezpečný odpad 17 04 10*.' },
    chr: { t: 'Dvouvrstvá korugovaná chránička PE typ N450 – tyč 6 m (Koruhard 75–200) nebo návin 50 m (Koruflex 40–200, Ø 200 25 m). KL A421.002G uvádí jen průměry a tuhost, hmotnost ani tloušťku stěny ne – hodnoty jsou proto orientační. Zadává se délka. Odpad 17 02 03.', img: 'img/chranicka-koru.png' },
    trpvc: { t: 'Hrdlovaná trubka z PVC s UV stabilizací, třída 4 dle ČSN EN 61386-1, délka 4 nebo 6 m – svody kabelů po sloupech a fasádách. KL A421.001D hmotnost neuvádí; kg/m je dopočteno z vnějšího průměru a tloušťky stěny v KL × 1 400 kg/m³ (PVC-U). U PVC 50 tabulka KL uvádí stěnu 2,4 mm, ale označení 50/2,9 i vnitřní Ø 44,2 mm odpovídají 2,9 mm – počítáno s 2,9 mm. Celá ČR. Odpad 17 02 03.', img: 'img/trubka-pvc.png' },
    trn450: { t: 'Hrdlovaná kabelová trubka PVC typ N450 (odolnost proti stlačení 450 N), délka 4 nebo 6 m, do výkopu, betonu nebo protlaku. KL A421.009A hmotnost neuvádí; kg/m je dopočteno z vnějšího průměru a tloušťky stěny v KL × 1 400 kg/m³ (PVC-U). Celá ČR. Odpad 17 02 03.', img: 'img/trubka-n450.png' },
    kdes: { t: 'Plastová zákrytová deska DEKAB (červená, 1 m) nad kabelem v zemi – PVC 150/200/300 tl. 2 mm nebo PE 125/300 tl. 4 mm. Hmotnost kusu 1 m podle KL A421.005E = kg/m. Celá ČR. KL uvádí kód 07 02 13 (plast); ze stavby 17 02 03.', img: 'img/deska-dekab.png' },
    pask: { t: 'Plastový krycí pás DEKAB FLEX (červený, návin 25 m) nad kabelem v zemi, šířka 125 / 170 / 300 mm, tl. 4 mm. Hmotnost 0,40 / 0,55 / 1,00 kg/bm podle KL A421.008E. Celá ČR. Odpad 17 02 03.', img: 'img/pas-dekab.png' },
    fol: { t: 'Výstražná fólie s bleskem (červená, šíře 330 mm, tl. 0,4 mm, návin 125 m) nad kabelem v zemi. Hmotnost 0,112 kg/bm podle KL A418.001E; při šíři 66 cm (2 pruhy) zadejte dvojnásobnou délku. Celá ČR. KL uvádí kód 16 01 19 (plasty); ze stavby 17 02 03.', img: 'img/folie.png' },
    kdeb: { t: 'Betonová krycí deska kabelu KD I / II / III (beton C 20/25, délka 500 mm). Hmotnost 7,5 / 10 / 13,5 kg za kus – KL A421.007E ji uvádí jako orientační. Celá ČR. KL uvádí kód 17 01 07; čistý beton 17 01 01.', img: 'img/deska-kd.png' },
    kzb: { t: 'Betonový kabelový žlab KZ I / II / III (beton C 20/25, délka 500 mm, bez víka – zakrývá se deskou KD). Hmotnost 14 / 25 / 41 kg za kus – KL A421.006E ji uvádí jako orientační. Celá ČR. KL uvádí kód 17 01 07; čistý beton 17 01 01.', img: 'img/zlab-kz.png' },
    zekan: { t: 'Plastový kabelový žlab ZEKAN (PVC, červené víko „POZOR ELEKTRICKÝ KABEL“), díl 1 200 mm, typ N450. Hmotnost žlab + víko 3,6 / 5,4 / 6,6 kg podle KL A421.004E. Celá ČR. KL uvádí kód 07 02 13; ze stavby 17 02 03.', img: 'img/zlab-zekan.png' },
    kvtp: { t: 'Plastový kryt (čepička) vývodových trubek Ø 50–63 mm (kabel do AYKY 3×120+70) a Ø 75–90 mm (do AYKY 3×240+120). Hmotnost 0,148 / 0,295 kg podle KL A421.003E. Celá ČR. Odpad 17 02 03.', img: 'img/kryt-kvtp.png' },
    tr: { t: 'Olejový distribuční transformátor vn/nn. Olej se vypouští a odevzdává zvlášť (13 03 07*), tělo transformátoru 16 02 14. Před předáním ověřit obsah PCB a transformátor ihned předat majiteli.' },
    trpcb: { t: 'Transformátor nebo kondenzátor s obsahem PCB – nebezpečný odpad 16 02 09*. Zadává se hmotnost v kg.' },
    rnn: { t: 'Rozvaděč nn v trafostanici.' }, rvn: { t: 'Rozvaděč vn – jedno pole vzduchem izolované.' },
    kiosk: { t: 'Betonový skelet kioskové trafostanice.' }, sto: { t: 'Ocelová konstrukce a obslužná plošina stožárové trafostanice.' },
    bsd: { t: 'Pultová železobetonová střešní deska (beton C 25/30, výrobce Marwel) na zděný pilířek s rozpojovací nebo přípojkovou kabelovou skříní, uložená do maltového lože. Rozměr délka × 450 mm, tloušťka 60/50 mm. Hmotnosti podle KL A411.101B (38–98 kg), celá ČR. Odpad 17 01 01 (výztuž 17 04 05 je zanedbatelná).', img: 'img/deska-stresni.png' },
    skss: { t: 'Smyčková (přípojková) skříň SS z termosetu (SMC) do výklenku ve zdi – 1 až 3 sady pojistkových spodků vel. 00, nebo 1 sada vel. 1 / 2. Typy podle KL ČEZd A411.002D (DCK – všechny regiony mimo Moravu), hmotnost podle Technického katalogu DCK Holoubkov. Odpad 16 02 14.', img: 'img/skrin-ss.png' },
    sksp: { t: 'Smyčková skříň SS v kompaktním plastovém pilíři (výška 1 810–1 830 mm) – hmotnost včetně pilíře. Typy podle KL ČEZd A411.003F (mimo Moravu) a A411.010D (provedení -C, všechny regiony), hmotnost podle Technického katalogu DCK Holoubkov. Varianta „bez pilíře“ (NPE1P-C) v katalogu DCK uvedena není. Odpad 16 02 14.', img: 'img/skrin-ss-pilir.png' },
    sksr: { t: 'Rozpojovací jisticí skříň SR z termosetu do výklenku ve zdi – pojistkové spodky vel. 1 (SR x01), vel. 2 (SR x02), kombinace vel. 2 + 00 (SR x08) nebo pojistkové lišty (SR x22). Typy podle KL ČEZd A411.005E (DCK – mimo Moravu), hmotnost podle Technického katalogu DCK Holoubkov. Odpad 16 02 14. Typy se svislými pojistkovými odpínači (SR/SD x32, x52, x54) a jejich hmotnost podle listu DCK „SR + SD s pojistkovými odpínači“ – nutno předem schválit distribucí.', img: 'img/skrin-sr.png' },
    sksrp: { t: 'Rozpojovací skříň SR v kompaktním plastovém pilíři (výška 1 830 / 2 130 mm) – hmotnost včetně pilíře. Typy podle KL ČEZd A411.006G (DCK – mimo Moravu), hmotnost podle Technického katalogu DCK Holoubkov. Odpad 16 02 14. Typy se svislými pojistkovými odpínači (SR/SD x32, x52, x54) a jejich hmotnost podle listu DCK „SR + SD s pojistkovými odpínači“ – nutno předem schválit distribucí.', img: 'img/skrin-sr-pilir.png' },
    sksrb: { t: 'Rozpojovací skříň SR se skeletem z tenkostěnného betonu vyztuženého skelnými vlákny, do zdi (…/KVW4). Typy podle KL ČEZd A411.004C (DCK, všechny regiony), hmotnost podle Technického katalogu DCK Holoubkov. Odpad 16 02 14 (při rozebrání skelet 17 01 01).', img: 'img/skrin-sr-beton.png' },
    sksd: { t: 'Rozpojovací skříň SD s dělenou pracovní přípojnicí a rozpínací lištou, z termosetu do výklenku ve zdi. Typy podle KL ČEZd A411.008D (DCK – mimo Moravu), hmotnost podle Technického katalogu DCK Holoubkov. Odpad 16 02 14. Typy se svislými pojistkovými odpínači (SR/SD x32, x52, x54) a jejich hmotnost podle listu DCK „SR + SD s pojistkovými odpínači“ – nutno předem schválit distribucí.', img: 'img/skrin-sd.png' },
    sksdp: { t: 'Rozpojovací skříň SD v kompaktním pilíři (výška 2 130 mm) – hmotnost včetně pilíře. Typy podle KL ČEZd A411.009F (DCK – mimo Moravu), hmotnost podle Technického katalogu DCK Holoubkov. Odpad 16 02 14. Typy se svislými pojistkovými odpínači (SR/SD x32, x52, x54) a jejich hmotnost podle listu DCK „SR + SD s pojistkovými odpínači“ – nutno předem schválit distribucí.', img: 'img/skrin-sd-pilir.png' },
    esss: { t: 'Smyčková skříň SS z termosetu do zdi výrobce ESTA Ivančice pro region Morava podle KL ČEZd A411.002D. ESTA hmotnost v KL ani v dostupných katalozích neuvádí (e-shop kvelektro.cz má jen 2 typy, obě 9 kg – nevěrohodné), proto je použita hmotnost stejného typu DCK z Technického katalogu DCK Holoubkov – hodnota je orientační. Rozměry ESTA se od DCK mírně liší. Odpad 16 02 14.', img: 'img/skrin-ss.png' },
    essp: { t: 'Smyčková skříň SS v pilíři výrobce ESTA Ivančice pro region Morava podle KL ČEZd A411.003F. ESTA hmotnost v KL ani v dostupných katalozích neuvádí (e-shop kvelektro.cz má jen 2 typy, obě 9 kg – nevěrohodné), proto je použita hmotnost stejného typu DCK z Technického katalogu DCK Holoubkov – hodnota je orientační. Rozměry ESTA se od DCK mírně liší. Odpad 16 02 14.', img: 'img/skrin-ss-pilir.png' },
    essr: { t: 'Rozpojovací skříň SR z termosetu do zdi výrobce ESTA Ivančice pro region Morava podle KL ČEZd A411.105B. ESTA hmotnost v KL ani v dostupných katalozích neuvádí (e-shop kvelektro.cz má jen 2 typy, obě 9 kg – nevěrohodné), proto je použita hmotnost stejného typu DCK z Technického katalogu DCK Holoubkov – hodnota je orientační. Rozměry ESTA se od DCK mírně liší. Odpad 16 02 14.', img: 'img/skrin-sr.png' },
    essrp: { t: 'Rozpojovací skříň SR v pilíři výrobce ESTA Ivančice pro region Morava podle KL ČEZd A411.007B. ESTA hmotnost v KL ani v dostupných katalozích neuvádí (e-shop kvelektro.cz má jen 2 typy, obě 9 kg – nevěrohodné), proto je použita hmotnost stejného typu DCK z Technického katalogu DCK Holoubkov – hodnota je orientační. Rozměry ESTA se od DCK mírně liší. Odpad 16 02 14.', img: 'img/skrin-sr-pilir.png' },
    essd: { t: 'Rozpojovací skříň SD z termosetu do zdi výrobce ESTA Ivančice pro region Morava podle KL ČEZd A411.008D. ESTA hmotnost v KL ani v dostupných katalozích neuvádí (e-shop kvelektro.cz má jen 2 typy, obě 9 kg – nevěrohodné), proto je použita hmotnost stejného typu DCK z Technického katalogu DCK Holoubkov – hodnota je orientační. Rozměry ESTA se od DCK mírně liší. Odpad 16 02 14.', img: 'img/skrin-sd.png' },
    essdp: { t: 'Rozpojovací skříň SD v pilíři výrobce ESTA Ivančice pro region Morava podle KL ČEZd A411.009F. ESTA hmotnost v KL ani v dostupných katalozích neuvádí (e-shop kvelektro.cz má jen 2 typy, obě 9 kg – nevěrohodné), proto je použita hmotnost stejného typu DCK z Technického katalogu DCK Holoubkov – hodnota je orientační. Rozměry ESTA se od DCK mírně liší. Odpad 16 02 14.', img: 'img/skrin-sd-pilir.png' },
    skr: { t: 'Kabelová skříň jiného typu nebo výrobce, který v seznamu není – orientační hmotnost. Pro skříně DCK a ESTA podle KL ČEZd A411 použijte položky výše.' },
    erm: { t: 'Elektroměrový rozvaděč (pilíř nebo skříň na fasádě) bez elektroměru.' }, em: { t: 'Elektroměr.' },
    pojn: { t: 'Pojistkový odpínač nebo pojistkový spodek nn.' }, aku: { t: 'Olověný akumulátor (např. z TS). Zadává se hmotnost v kg. Nebezpečný odpad 16 06 01*.' },
    zem: { t: 'Přebytečná neznečištěná výkopová zemina a kamení. Investor požaduje předcházení vzniku odpadu (využití na stavbě).' },
    asf: { t: 'Vybouraný asfaltový povrch bez dehtu, tloušťka 10 cm. Zadává se plocha v m².' },
    bet: { t: 'Vybouraný betonový povrch nebo betonové zdivo. Zadává se objem v m³.' },
    azb: { t: 'Stavební materiál s azbestem (eternitové desky, trouby) – nebezpečný odpad 17 06 05*, zvláštní postup při bourání.' },
    cih: { t: 'Vybourané cihelné zdivo. Zadává se objem v m³.' }, zemz: { t: 'Zemina nebo kamení znečištěné nebezpečnými látkami (např. olejem) – 17 05 03*.' },
    ster: { t: 'Neznečištěný štěrk – přednostně se použije pro terénní úpravy.' }, sms: { t: 'Směsný stavební a demoliční odpad bez nebezpečných látek.' },
    smsz: { t: 'Směsný stavební odpad znečištěný nebezpečnými látkami – 17 09 03*.' }, drev: { t: 'Dřevní hmota z kácení (větve, keře, stromy) – přednostně štěpkování a kompostování.' },
    obp: { t: 'Papírové a lepenkové obaly z montáže.' }, obpl: { t: 'Plastové obaly a fólie z montáže.' }, obn: { t: 'Obaly znečištěné nebezpečnými látkami (barvy, oleje, impregnace).' },
  };

  root.DM = { VP_ROWS, CODES, ZAKL, ZAKLPS, GROUPS, ITEMS, ORIENT, METHODS, HANDLING, AUTO, ITEM_REQ, INFO, HANDLING_SRC: 'VP_A k ČEZd_ME_0343 – Seznam předpokládaného vzniku odpadů' };
})(typeof window !== 'undefined' ? window : globalThis);
