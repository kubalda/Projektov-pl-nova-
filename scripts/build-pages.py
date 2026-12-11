#!/usr/bin/env python3
"""Sestaví webovou verzi Vnějších vlivů a Identifikátoru pozemku pro GitHub Pages (větev gh-pages).

Na GitHub jde jen protokol vnějších vlivů. Projekt Manager zůstává na claude.ai
(data ve sdílené databázi stránky), proto se sem nekopíruje – ani app.js, ani Firebase.
Použití:  npm run www && python3 scripts/build-pages.py <výstupní složka>
"""
import os, shutil, sys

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

# Identifikátor pozemku (veřejné služby ČÚZK; katastr s klíčem jen ve Windows aplikaci)
IP = os.path.join(WWW, 'identifikator-pozemku')
os.makedirs(os.path.join(OUT, 'identifikator-pozemku', 'lib'), exist_ok=True)
for f in ['ip-core.js', 'ip-sources.js', 'ip-docx.js', 'lib/polygon-clipping.umd.min.js']:
    shutil.copy(os.path.join(IP, f), os.path.join(OUT, 'identifikator-pozemku', f))
s = open(os.path.join(IP, 'index.html'), encoding='utf-8').read()
for a, b in reps[:4] + [('<a href="/" class="pm-link">← Projekt Manager</a>', f'<a href="{PM}" class="pm-link" target="_blank" rel="noopener">← Projekt Manager</a>')]:
    assert a in s, a
    s = s.replace(a, b)
assert '"/' not in s.replace('="//', ''), 'zbyla absolutní cesta'
open(os.path.join(OUT, 'identifikator-pozemku', 'index.html'), 'w', encoding='utf-8').write(s)

open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(
    '<!DOCTYPE html><html lang="cs"><head><meta charset="utf-8"><title>Protokol vnějších vlivů</title>'
    '<meta http-equiv="refresh" content="0; url=vnejsi-vlivy/"></head>'
    '<body><a href="vnejsi-vlivy/">Protokol vnějších vlivů</a></body></html>\n')
open(os.path.join(OUT, '.nojekyll'), 'w').close()
print('Hotovo ->', OUT)
