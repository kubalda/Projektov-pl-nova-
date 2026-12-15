#!/usr/bin/env python3
"""Sestaví webovou verzi Vnějších vlivů pro GitHub Pages (větev gh-pages).

Na GitHub jde protokol vnějších vlivů a spouštěč Projekt Manageru (pm/) s ikonou SB. Projekt Manager zůstává na claude.ai
(data ve sdílené databázi stránky), proto se sem nekopíruje – ani app.js, ani Firebase.
Použití:  npm run www && python3 scripts/build-pages.py <výstupní složka>
"""
import json, os, shutil, sys

PM = 'https://claude.ai/artifact/WZkuAWj8gAiESQxnLoTKdz'
CALC = 'https://kubalda.github.io/Kalkula-ka-uzemn-n-/'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WWW = os.path.join(ROOT, 'www')
OUT = sys.argv[1]

FONTS = ['pixelify-sans-latin-700', 'pixelify-sans-latin-ext-700', 'inter-latin-400', 'inter-latin-ext-400',
         'inter-latin-600', 'inter-latin-ext-600', 'inter-latin-700', 'inter-latin-ext-700']

os.makedirs(os.path.join(OUT, 'vnejsi-vlivy'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'fonts'), exist_ok=True)
for f in ['vv-data.js', 'vv-icons.js']:
    shutil.copy(os.path.join(WWW, 'vnejsi-vlivy', f), os.path.join(OUT, 'vnejsi-vlivy', f))
shutil.copy(os.path.join(WWW, 'scene-night.js'), os.path.join(OUT, 'scene-night.js'))
for f in FONTS:
    shutil.copy(os.path.join(WWW, 'fonts', f + '-normal.woff2'), os.path.join(OUT, 'fonts'))

s = open(os.path.join(WWW, 'vnejsi-vlivy', 'index.html'), encoding='utf-8').read()
reps = [
    ('<script src="/native-shim.js"></script>\n', ''),
    ('<script src="/pwa.js" defer></script>\n', ''),
    ('<link rel="icon" type="image/png" sizes="48x48" href="/icons/favicon-48.png">\n', ''),
    ('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">\n', ''),
    ('<a href="/" class="pm-link">← Projekt Manager</a>',
     f'<a href="{CALC}" class="pm-link" target="_blank" rel="noopener">🧮 Kalkulačka uzemnění</a>\n'
     f'      <a href="{PM}" class="pm-link" target="_blank" rel="noopener">← Projekt Manager</a>'),
    ('src="../scene-night.js"', 'src="../scene-night.js?v=2"'),
]
for a, b in reps:
    assert a in s, a
    s = s.replace(a, b)
assert '"/' not in s.replace('="//', ''), 'zbyla absolutní cesta'
open(os.path.join(OUT, 'vnejsi-vlivy', 'index.html'), 'w', encoding='utf-8').write(s)

open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(
    '<!DOCTYPE html><html lang="cs"><head><meta charset="utf-8"><title>Protokol vnějších vlivů</title>'
    '<meta http-equiv="refresh" content="0; url=vnejsi-vlivy/"></head>'
    '<body><a href="vnejsi-vlivy/">Protokol vnějších vlivů</a></body></html>\n')
# Spouštěč Projekt Manageru (pm/): instaluje se jako aplikace s ikonou SB a po spuštění otevře PM na claude.ai.
# Zástupce vytvořený přímo z claude.ai by měl ikonu claude.ai – tady si ikonu určujeme sami (manifest).
PMD = os.path.join(OUT, 'pm')
os.makedirs(PMD, exist_ok=True)
for f in ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'favicon-48.png', 'apple-touch-icon.png']:
    shutil.copy(os.path.join(WWW, 'icons', f), os.path.join(PMD, f))
open(os.path.join(PMD, 'manifest.webmanifest'), 'w', encoding='utf-8').write(json.dumps({
    'name': 'Projekt Manager', 'short_name': 'Projekt Manager', 'id': './', 'start_url': './?app=1', 'scope': './',
    'display': 'standalone', 'background_color': '#0b1026', 'theme_color': '#0b1026', 'lang': 'cs',
    'description': 'SB projekt – Projekt Manager (Kalkulačka uzemnění, Vnější vlivy, Trafostanice)',
    'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
              {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
              {'src': 'icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}],
}, ensure_ascii=False, indent=2))
open(os.path.join(PMD, 'sw.js'), 'w', encoding='utf-8').write(
    "// jen kvůli instalaci jako aplikace – nic se neukládá do mezipaměti\n"
    "self.addEventListener('install', () => self.skipWaiting());\n"
    "self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));\n"
    "self.addEventListener('fetch', () => {});\n")
open(os.path.join(PMD, 'index.html'), 'w', encoding='utf-8').write(open(os.path.join(ROOT, 'scripts', 'pm-launcher.html'), encoding='utf-8').read().replace('{{PM}}', PM))
open(os.path.join(OUT, '.nojekyll'), 'w').close()
print('Hotovo ->', OUT)
