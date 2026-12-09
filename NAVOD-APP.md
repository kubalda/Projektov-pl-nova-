# SB projekt – samostatná appka (Windows + Android)

Tenhle projekt zabalí plánovač do **instalátoru pro Windows (.exe)** a **balíčku pro Android (.apk)**.
Data se pořád synchronizují přes stejný Firebase (Firestore) jako na webu – změna na PC se objeví v telefonu.
iPad/iPhone: dál používej PWA (Safari → Sdílet → Přidat na plochu). Nativní iOS vyžaduje Mac a Apple Developer účet, proto tu není.

> Binárky jsem tady nemohl sestavit (v mém prostředí není internet, Android SDK ani Windows). Skripty jsem zkontroloval a otestoval načtení stránek v Chromiu, ale **samotné `.exe` a `.apk` si vytvoříš u sebe** podle kroků níž. Počítej, že napoprvé může něco drobného vyskočit – napiš mi chybovou hlášku a doladíme.

## Co potřebuješ (jednorázově)
- **Node.js 22 LTS** – https://nodejs.org
- pro Android: **Android Studio** – https://developer.android.com/studio (JDK si nainstaluje samo; při prvním spuštění nech stáhnout Android SDK)

## Přehled složek
| Složka / soubor | Co to je |
|---|---|
| `web/planovac/` | Projekt Manager – hlavní stránka (upravuješ tady) |
| `web/kalkulacka/` | Kalkulačka uzemnění DTS |
| `web/vnejsi-vlivy/` | Protokol vnějších vlivů |
| `web/portaly/` | Rozcestník portálů |
| `web/demontaz/` | Výkaz demontovaného materiálu a odpadů |
| `web/spolecne/` | Sdílené soubory všech programů (PWA, ikony, písma, noční scéna) |
| `www/` | Vygenerováno příkazem `npm run www` – nic tu needituj |
| `electron/main.js` | Okno pro Windows |
| `capacitor.config.json`, `android-extras/`, `scripts/android-setup.js` | Android |
| `build/` | Ikony |

## 0) Příprava
```
npm install
```

## 1) Windows
Vyzkoušet bez instalace:
```
npm run win:dev
```
Sestavit instalátor:
```
npm run win:build
```
Výsledek je ve složce `dist/`: `SB-projekt-1.0.0-nsis.exe` (instalátor) a `SB-projekt-1.0.0-portable.exe` (spustitelné bez instalace).
Windows může napoprvé ukázat SmartScreen „Neznámý vydavatel“ (aplikace není podepsaná) → *Další informace → Přesto spustit*.

## 2) Android
První sestavení:
```
npm run android:add
npm run android:open
```
V Android Studiu počkej, až doběhne Gradle sync, pak **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
APK najdeš v `android/app/build/outputs/apk/debug/app-debug.apk`. Pošli ho do telefonu (kabel, Disk, e-mail), otevři a povol „instalaci z neznámých zdrojů“.
Nebo telefon připoj kabelem se zapnutým laděním USB a dej v Android Studiu ▶ Run.

Po každé změně v `web/`:
```
npm run android:sync
```
a znovu sestavit APK. (Pro vydání do Google Play by bylo potřeba podepsat release build – řekni, projdeme.)

## Co appka dělá jinak než web
- Všechny knihovny (Firebase, KaTeX, písmo Inter) se při sestavení **stáhnou a vloží dovnitř**, takže se appka spustí i bez internetu. Firestore si drží offline kopii a po připojení data odešle.
  Pokud stahování při `npm run www` selže (firewall), skript to vypíše a knihovny zůstanou na CDN – pak offline start nebude fungovat. Zkus znovu mimo firemní síť.
- **Přihlášení se pamatuje** i po zavření appky (na webu platí jen do zavření karty).
- **Odkazy na portály ČEZ, mapy atd.** se otevřou v běžném prohlížeči.
- **Tisk / Uložit PDF** funguje na Windows přímo a na Androidu přes systémový tiskový dialog („Uložit jako PDF“).
- Žádný service worker – aktualizace = nová verze instalátoru/APK.

## Aktualizace aplikace
Změň soubor v `web/`, pak `npm run win:build` (a/nebo `npm run android:sync` + nový APK). Verzi zvyš v `package.json` (`"version"`).

## Bezpečnost – stále otevřené
Appka má stejné slabiny jako web: **hesla jsou natvrdo v `app.js`** a **pravidla Firestore jsou otevřená** (kdokoli, kdo zná projekt, může číst/psát data). Zabalení do appky to neřeší – vlastně je to ještě viditelnější, protože heslo je v instalátoru. Doporučený další krok: přechod na Firebase Authentication + pravidla po uživatelích.
