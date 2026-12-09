# SB projekt – Projektový plánovač, verze 2.0

## Kde aplikace běží (od 2. 12. 2026)
- **Platná verze:** https://claude.ai/artifact/WZkuAWj8gAiESQxnLoTKdz (soukromá stránka na claude.ai,
  přístup přes Share). Data jsou ve sdílené databázi té stránky (capability `db`):
  `user_projects/<jméno>` = `{ projects: [...] }`, `lunch_votes/<id>` – stejná struktura jako dřív ve Firestore.
  Změny se okamžitě ukážou na všech zařízeních.
- **Firebase (`projekt-manager-94b6c.web.app`) = stará verze (−1).** Data z ní byla 2. 12. 2026 převzata
  kompletně (Vojta 38, Dan 9, Ondra 18, Michal 17 projektů, ověřeno shodou). Do Firebase se už nezapisuje
  a nové změny se tam nepropisují.

## Úpravy a vydání
- Každý program má vlastní složku ve `web/` (viz Struktura). `npm run www` je složí do `www/` jako jeden web
  se stejnými adresami jako dřív (plánovač a společné soubory v kořeni, ostatní v `/kalkulacka/`, `/vnejsi-vlivy/`,
  `/portaly/`), takže se programy dál navzájem odkazují a sdílí společné soubory. Náhled: `npm run www` a otevřít `www/`. Pro claude.ai se Firebase nahrazuje souborem
  `claude-ai/firebase-claude-db.js` (ukládá do sdílené databáze stránky); sestavení viz `claude-ai/build.py`.
- Každá změna projde automatickými testy (funkce i rozložení na telefonu a počítači).

## Struktura
| složka / soubor | obsah |
|---|---|
| `web/planovac/` | Projekt Manager – hlavní stránka (`index.html`, `app.js`, styly, obrázky) |
| `web/kalkulacka/` | Kalkulačka uzemnění DTS / ÚS (verze 2, viz níže) |
| `web/vnejsi-vlivy/` | Protokol vnějších vlivů |
| `web/portaly/` | Rozcestník portálů |
| `web/demontaz/` | Výkaz demontovaného materiálu a určení odpadů (kódy dle vyhlášky č. 8/2021 Sb.) |
| `web/spolecne/` | sdílené soubory všech programů: `pwa.js`, `native-shim.js`, `scene-night.js`, manifest, ikony, písma |
| `scripts/build-www.js` | sestaví `www/` pro aplikace (vloží knihovny pro běh bez internetu) |
| `electron/` | obal pro Windows |
| `capacitor.config.json`, `android-extras/`, `scripts/android-setup.js` | obal pro Android |
| `NAVOD-APP.md` | jak sestavit instalátor Windows a APK |

## Výkaz demontovaného materiálu
- `web/demontaz/index.html` – formulář, protokol = formulář VP_A Seznam předpokládaného vzniku odpadů (PDF/tisk) a samostatný výkaz demontovaného materiálu (PDF), `web/demontaz/dm-data.js` – katalog položek a kódy odpadů.
- Hmotnosti konzol a výzbroje venkovního vedení nn jsou z PNE 34 8401 (přílohy 01–51; u příloh 30, 35 a 49 norma hmotnost
  neuvádí, proto chybí). Lana AlFe podle KL ČEZd A206.001.N, pramence Fe podle KL ČEZd A206.002.F. Ostatní položky mají zatím
  orientační hmotnosti – v programu červená fajfka (zelená = podle podkladu); přehled v `PODKLADY-DEMONTAZ.md`.
- Způsob nakládání s každým odpadem a požadavky investora podle VP_A k ČEZd_ME_0343 „Seznam předpokládaného vzniku
  odpadů“ (rev. 01, 1. 5. 2024) – `HANDLING` v `dm-data.js`. Krok 4 hlídá program sám, projektant nic nevyplňuje:
  způsob nakládání bere z VP_A, kde ho investor nepředvyplňuje (nebo kód v podkladu není – 17 02 02, 17 02 03, 16 02 09,
  16 06 01), doplní ho podle `AUTO` v `dm-data.js` a v protokolu to poznamená. Hlídá i limity (keramické izolátory nad 4 t)
  a transformátory (PCB).
- Stav podkladů (co je podle dokumentu a co orientačně): `PODKLADY-DEMONTAZ.md`.
- V Portálech (i v Projekt Manageru) je dlaždice „Demontáž“.

- `web/kalkulacka/` je převzatá z repozitáře `kubalda/Kalkula-ka-uzemn-n-` (složka `web/`, verze 2.0.12,
  commit 87f902d ze 7. 12. 2026). Jediná úprava: uvnitř aplikace SB projekt zůstává odkaz „← Projekt Manager“.
- Projekt Manager i Portály na ni vedou přes `/kalkulacka/` (dřív na GitHub Pages původního repozitáře).
- Samostatné aplikace kalkulačky pro Windows a Android (`app/` v původním repozitáři) zůstaly tam: aktualizují se
  z `raw.githubusercontent.com/kubalda/Kalkula-ka-uzemn-n-/main/web/`, takže opravy pro ně se musí vydat i tam.
- Testy: `cd web/kalkulacka && npm test` (výpočty) a `node test/e2e-browser.js && node test/e2e-matrix.js && node test/e2e-tabs.js`
  (prohlížeč). Složky `test/`, `scripts/` a soubory `package.json`, `ZMENY.md`, `update.json` se do aplikace nekopírují.

- Psaní do poznámek v detailu projektu (Úřad aj.) se už nepřerušuje po každém písmenu.
- Projekt přesunutý do „Dokončeno“ tam zůstane 7 dní a teprve pak jde do archivu.
- Časová osa: 1 projekt = 1 čtvereček, víc projektů v měsíci = čtverečky nad sebou.
- Vnější vlivy se na telefonu vejdou na šířku displeje; čitelné aktivní tlačítko v menu.
- KaTeX se při sestavení vkládá z npm, aplikace běží i bez internetu.

## Přihlášení
Přihlášení slouží jen k oddělení účtů (každý vidí své projekty), ne k zabezpečení.
Jména a hesla jsou záměrně přímo v `web/planovac/app.js` – rozhodnutí vlastníka, neměnit.
