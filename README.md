# SB projekt – Projektový plánovač, verze 2.0 (ve vývoji)

Vývojová verze Projekt Manageru. **Živá aplikace na `projekt-manager-94b6c.web.app` se tímto repozitářem nemění.**
Nahradí se až na výslovný pokyn vlastníka, když bude verze 2.0 otestovaná a bez chyb.

## Pravidla vývoje
- Při vývoji a testech se **nezapisuje do živé databáze Firestore** (`projekt-manager-94b6c`).
  Testy běží proti kopii dat (náhradní Firebase v paměti prohlížeče), později proti samostatnému testovacímu projektu Firebase.
- Každá změna projde automatickými testy (funkce i rozložení na telefonu a počítači).

## Struktura
| složka / soubor | obsah |
|---|---|
| `web/` | zdrojové soubory plánovače (hlavní stránka, kalkulačka, vnější vlivy, portály) |
| `scripts/build-www.js` | sestaví `www/` pro aplikace (vloží knihovny pro běh bez internetu) |
| `electron/` | obal pro Windows |
| `capacitor.config.json`, `android-extras/`, `scripts/android-setup.js` | obal pro Android |
| `NAVOD-APP.md` | jak sestavit instalátor Windows a APK |

## Co je oproti živé verzi opraveno
- Psaní do poznámek v detailu projektu (Úřad aj.) se už nepřerušuje po každém písmenu.
- Projekt přesunutý do „Dokončeno“ tam zůstane 7 dní a teprve pak jde do archivu.
- Časová osa: 1 projekt = 1 čtvereček, víc projektů v měsíci = čtverečky nad sebou.
- Vnější vlivy se na telefonu vejdou na šířku displeje; čitelné aktivní tlačítko v menu.
- KaTeX se při sestavení vkládá z npm, aplikace běží i bez internetu.

## Přihlášení
Přihlášení slouží jen k oddělení účtů (každý vidí své projekty), ne k zabezpečení.
Jména a hesla jsou záměrně přímo v `web/app.js` – rozhodnutí vlastníka, neměnit.
