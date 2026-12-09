#!/usr/bin/env node
/* Sestaví složku www/ z programů ve web/ (planovac, kalkulacka, vnejsi-vlivy, portaly + spolecne) – tu pak používá Electron i Capacitor (Android).
 *  - zkopíruje webové soubory
 *  - vloží native-shim.js do každé stránky
 *  - stáhne Firebase SDK, KaTeX a písmo Inter a přepíše odkazy na lokální kopie (aby appka běžela bez internetu)
 * Spuštění:  node scripts/build-www.js          (se stahováním knihoven)
 *            node scripts/build-www.js --no-vendor   (bez stahování, knihovny zůstanou na CDN) */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'web');
const OUT = path.join(ROOT, 'www');
// Každý program má ve web/ svou složku; ve www/ se skládají do jednoho webu se stejnými adresami jako dřív:
//   web/planovac/  -> /            (hlavní stránka, Projekt Manager)
//   web/spolecne/  -> /            (pwa.js, native-shim.js, scene-night.js, manifest, písma, ikony – sdílí všechny)
//   web/kalkulacka/, web/vnejsi-vlivy/, web/portaly/, web/demontaz/ -> /kalkulacka/, /vnejsi-vlivy/, /portaly/, /demontaz/
// Programy se navzájem odkazují těmito adresami (např. href="/vnejsi-vlivy/", src="/pwa.js"), proto se nesmí měnit.
const PARTS = [
  ['spolecne', ''],
  ['planovac', ''],
  ['kalkulacka', 'kalkulacka'],
  ['vnejsi-vlivy', 'vnejsi-vlivy'],
  ['portaly', 'portaly'],
  ['demontaz', 'demontaz'],
];
// Kalkulačka má vlastní testy a nástroje pro vývoj – do aplikace nepatří
const KALK_DEV = ['test', 'scripts', 'package.json', 'ZMENY.md', 'update.json'];
const NO_VENDOR = process.argv.includes('--no-vendor');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const log = (...a) => console.log('[build-www]', ...a);
const warn = (...a) => console.warn('[build-www] POZOR:', ...a);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

async function download(url, dest, asText) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  if (asText) return res.text();
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

// Jedna knihovna = skript/styl z CDN → soubor ve www/vendor/
const LIBS = [
  ['https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js',       'vendor/firebase/firebase-app-compat.js'],
  ['https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore-compat.js', 'vendor/firebase/firebase-firestore-compat.js'],
  ['https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js',      'vendor/firebase/firebase-auth-compat.js'],
  ['https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js',            'vendor/katex/katex.min.js'],
];
const KATEX_CSS = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css';
const KATEX_BASE = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/';

async function vendorize(htmlFiles) {
  const replacements = new Map(); // CDN URL -> lokální cesta

  // KaTeX: přednostně z node_modules (npm install), CDN jen jako záloha
  const KATEX_LOCAL = path.join(ROOT, 'node_modules', 'katex', 'dist');
  let katexLocal = false;
  if (fs.existsSync(path.join(KATEX_LOCAL, 'katex.min.js'))) {
    const dst = path.join(OUT, 'vendor/katex');
    fs.mkdirSync(path.join(dst, 'fonts'), { recursive: true });
    fs.copyFileSync(path.join(KATEX_LOCAL, 'katex.min.js'), path.join(dst, 'katex.min.js'));
    let css = fs.readFileSync(path.join(KATEX_LOCAL, 'katex.min.css'), 'utf8');
    css = css.replace(/,\s*url\(fonts\/[^)]+?\.(?:woff|ttf)\)\s*format\("[^"]+"\)/g, '');
    fs.writeFileSync(path.join(dst, 'katex.min.css'), css);
    for (const f of fs.readdirSync(path.join(KATEX_LOCAL, 'fonts')).filter(f => f.endsWith('.woff2')))
      fs.copyFileSync(path.join(KATEX_LOCAL, 'fonts', f), path.join(dst, 'fonts', f));
    replacements.set('https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js', '/vendor/katex/katex.min.js');
    replacements.set(KATEX_CSS, '/vendor/katex/katex.min.css');
    katexLocal = true;
    log('OK KaTeX z node_modules');
  }

  for (const [url, rel] of LIBS) {
    if (katexLocal && rel.startsWith('vendor/katex/')) continue;
    try { await download(url, path.join(OUT, rel)); replacements.set(url, '/' + rel); log('OK', rel); }
    catch (e) { warn('nepodařilo se stáhnout', url, '-', e.message); }
  }

  // KaTeX CSS + jeho písma (jen když není v node_modules)
  if (!katexLocal) try {
    let css = await download(KATEX_CSS, null, true);
    const fonts = [...new Set([...css.matchAll(/url\((fonts\/[^)]+?\.woff2)\)/g)].map(m => m[1]))];
    for (const f of fonts) await download(KATEX_BASE + f, path.join(OUT, 'vendor/katex', f));
    // staré formáty (woff, ttf) už nepotřebujeme, woff2 umí Chromium i Android WebView
    css = css.replace(/,\s*url\(fonts\/[^)]+?\.(?:woff|ttf)\)\s*format\("[^"]+"\)/g, '');
    fs.writeFileSync(path.join(OUT, 'vendor/katex/katex.min.css'), css);
    replacements.set(KATEX_CSS, '/vendor/katex/katex.min.css');
    log('OK katex.css +', fonts.length, 'písem');
  } catch (e) { warn('KaTeX CSS se nepodařilo stáhnout -', e.message); }

  // Google Fonts (Inter) – každá stránka má trochu jiný požadavek, proto se řeší podle URL
  const fontUrls = new Set();
  for (const f of htmlFiles) {
    const h = fs.readFileSync(f, 'utf8');
    for (const m of h.matchAll(/https:\/\/fonts\.googleapis\.com\/css2\?[^"'\s)]+/g)) fontUrls.add(m[0]);
  }
  let n = 0;
  for (const raw of fontUrls) {
    const url = raw.replace(/&amp;/g, '&');
    try {
      let css = await download(url, null, true);
      const files = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]);
      for (const u of new Set(files)) {
        const name = 'vendor/fonts/' + u.split('/').slice(-1)[0].replace(/[^\w.\-]/g, '_');
        await download(u, path.join(OUT, name));
        css = css.split(u).join('/' + name);
      }
      const cssName = `vendor/fonts/inter-${++n}.css`;
      fs.writeFileSync(path.join(OUT, cssName), css);
      replacements.set(raw, '/' + cssName);
      log('OK písmo', cssName, `(${files.length} souborů)`);
    } catch (e) { warn('písmo se nepodařilo stáhnout -', e.message); }
  }

  for (const f of htmlFiles) {
    let h = fs.readFileSync(f, 'utf8');
    for (const [from, to] of replacements) h = h.split(from).join(to);
    fs.writeFileSync(f, h);
  }
  log(`Odkazy přepsány na lokální kopie: ${replacements.size}`);
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  const known = new Set(PARTS.map(([dir]) => dir));
  const unknown = fs.readdirSync(SRC).filter(n => !known.has(n));
  if (unknown.length) throw new Error('Neznámá složka ve web/ (doplň ji do PARTS v build-www.js): ' + unknown.join(', '));
  for (const [dir, dest] of PARTS) {
    const from = path.join(SRC, dir);
    for (const f of walk(from)) {
      if (dir === 'kalkulacka' && KALK_DEV.some(x => path.relative(from, f).split(path.sep)[0] === x)) continue;
      const target = path.join(OUT, dest, path.relative(from, f));
      if (fs.existsSync(target)) throw new Error('Dva programy mají stejný soubor: ' + path.relative(OUT, target));
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(f, target);
    }
  }

  const htmlFiles = walk(OUT).filter(f => f.endsWith('.html'));
  for (const f of htmlFiles) {
    let h = fs.readFileSync(f, 'utf8');
    if (!h.includes('native-shim.js')) {
      const tag = '\n<script src="/native-shim.js"></script>';
      if (/<meta\s+charset[^>]*>/i.test(h)) h = h.replace(/<meta\s+charset[^>]*>/i, m => m + tag);
      else if (/<head[^>]*>/i.test(h)) h = h.replace(/<head[^>]*>/i, m => m + tag);
      else h = tag + '\n' + h;
    }
    // odkaz na manifest je v nativní appce zbytečný
    h = h.replace(/<link[^>]+rel="manifest"[^>]*>\s*/i, '');
    fs.writeFileSync(f, h);
  }
  log('Zkopírováno, stránek:', htmlFiles.length);

  if (NO_VENDOR) warn('--no-vendor: Firebase, KaTeX a písmo se načítají z internetu (offline start nebude fungovat).');
  else await vendorize(htmlFiles);

  const left = htmlFiles.flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/<(?:script|link)[^>]+(?:src|href)="(https:\/\/(?:www\.gstatic\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com)[^"]+)"/g)].map(m => m[1]));
  if (left.length) warn('Zbylé odkazy na CDN:\n  ' + [...new Set(left)].join('\n  '));
  log('Hotovo ->', OUT);
})().catch(e => { console.error(e); process.exit(1); });
