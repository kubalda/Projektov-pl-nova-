#!/usr/bin/env node
/* Po "npx cap add android" doplní do vygenerovaného Android projektu:
 *  - MainActivity s podporou tisku / uložení do PDF
 *  - ikony aplikace a tmavé pozadí ikony
 * Je bezpečné spouštět opakovaně. */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ANDROID = path.join(ROOT, 'android');
if (!fs.existsSync(ANDROID)) { console.error('Složka android/ neexistuje – nejdřív "npm run android:add".'); process.exit(1); }

const pkg = require(path.join(ROOT, 'capacitor.config.json')).appId; // cz.sbprojekt.planner
const javaDir = path.join(ANDROID, 'app/src/main/java', ...pkg.split('.'));
fs.mkdirSync(javaDir, { recursive: true });
fs.copyFileSync(path.join(ROOT, 'android-extras/MainActivity.java'), path.join(javaDir, 'MainActivity.java'));
console.log('[android-setup] MainActivity.java ->', path.relative(ROOT, javaDir));

const res = path.join(ANDROID, 'app/src/main/res');
const src = path.join(ROOT, 'build/android-res');
let n = 0;
for (const d of fs.readdirSync(src)) {
  for (const f of fs.readdirSync(path.join(src, d))) {
    fs.mkdirSync(path.join(res, d), { recursive: true });
    fs.copyFileSync(path.join(src, d, f), path.join(res, d, f));
    n++;
  }
}
console.log('[android-setup] ikony:', n, 'souborů');

// Pozadí adaptivní ikony: tmavá barva aplikace
const bg = path.join(res, 'values/ic_launcher_background.xml');
fs.mkdirSync(path.dirname(bg), { recursive: true });
fs.writeFileSync(bg, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0D1117</color>\n</resources>\n');

// Šablona Capacitoru může mít pozadí i jako vektor – ten by barvu přebil
const bgVec = path.join(res, 'drawable/ic_launcher_background.xml');
if (fs.existsSync(bgVec)) {
  fs.writeFileSync(bgVec, '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n    <solid android:color="#0D1117"/>\n</shape>\n');
}
console.log('[android-setup] hotovo');
