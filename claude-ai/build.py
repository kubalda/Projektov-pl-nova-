"""Sestaví verzi Projekt Manageru pro claude.ai ze složky www/ (spouští se uvnitř kopie www/).
Použití:  cp -r www/. /cesta/kopie/ && cd /cesta/kopie && python3 <repo>/claude-ai/build.py <repo>/claude-ai
Poté odstranit <!DOCTYPE>/<html>/<head> z index.html (viz README) a publikovat na
https://claude.ai/artifact/WZkuAWj8gAiESQxnLoTKdz se všemi soubory a capabilities {db: {}}.
"""
import os, re, sys, json
S = sys.argv[1]
# TESTOVACÍ VERZE se sdílenou databází claude.ai (data se nevkládají do stránky, nahrávají se zvlášť)
open('vendor/firebase/firebase-app-compat.js', 'w', encoding='utf-8').write(open(os.path.join(S, 'firebase-claude-db.js'), encoding='utf-8').read())
for f in ['firebase-firestore-compat.js', 'firebase-auth-compat.js']:
    open('vendor/firebase/' + f, 'w').write('/* testovací verze: Firebase vypnutý */\n')

def fix_html(path):
    depth = path.count('/') - 1
    up = '../' * depth
    s = open(path, encoding='utf-8').read()
    s = re.sub(r'<link[^>]+rel="manifest"[^>]*>\s*', '', s)
    s = s.replace('href="/"', f'href="{up}index.html"')
    s = s.replace('href="../"', 'href="../index.html"')
    for sub in ['kalkulacka', 'vnejsi-vlivy', 'portaly', 'identifikator-pozemku']:
        s = s.replace(f'href="/{sub}/"', f'href="{up}{sub}/index.html"')
    s = re.sub(r'(href|src)="/(?!/)', lambda m: f'{m.group(1)}="{up}', s)
    return s
for dp, dn, fn in os.walk('.'):
    for f in fn:
        p = os.path.join(dp, f)
        if f.endswith('.html'):
            fixed = fix_html(p)
            open(p, 'w', encoding='utf-8').write(fixed)
        elif f.endswith('.css') and 'vendor/fonts' in p:
            s = open(p, encoding='utf-8').read().replace('url(/vendor/fonts/', 'url(')
            open(p, 'w', encoding='utf-8').write(s)
a = open('app.js', encoding='utf-8').read()
for x, y in [("window.location.href = window.location.pathname + '?login=' + user + '&t=' + Date.now();", "window.location.reload();"),
             ("window.location.href = window.location.pathname; // Hard reset URL", "window.location.reload(); // Hard reset")]:
    assert x in a, x
    a = a.replace(x, y)
open('app.js', 'w', encoding='utf-8').write(a)
p = 'index.html'; s = open(p, encoding='utf-8').read()
banner = '''<div id="test-banner" data-state="ok" role="status" style="position:fixed;left:0;right:0;bottom:0;z-index:100000;justify-content:center;padding:6px max(16px, env(safe-area-inset-right, 0px)) calc(6px + env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));color:#2a1a00;font:700 13px Inter,system-ui,sans-serif;border-top:3px solid #070a1a">
  <span id="test-banner-text"></span>
</div>
<style>#test-banner{display:none}#test-banner[data-state="err"]{display:flex;background:#ff8a80}#test-banner[data-state="warn"]{display:flex;background:#ffd180}</style>'''
assert '<body class="night">' in s and '<title>Projektový Plánovač</title>' in s
s = s.replace('<body class="night">', '<body class="night">\n' + banner, 1).replace('<title>Projektový Plánovač</title>', '<title>Projekt Manager 2.0</title>')
# Vnější vlivy běží jako webová stránka na GitHub Pages (scripts/build-pages.py)
s = s.replace('<a href="vnejsi-vlivy/index.html" class="portal-card"', '<a href="https://kubalda.github.io/Projektov-pl-nova-/vnejsi-vlivy/" target="_blank" rel="noopener" class="portal-card"')
# Identifikátor pozemku volá veřejné mapové služby ČÚZK – běží také na GitHub Pages
s = s.replace('<a href="identifikator-pozemku/index.html" class="portal-card"', '<a href="https://kubalda.github.io/Projektov-pl-nova-/identifikator-pozemku/" target="_blank" rel="noopener" class="portal-card"')
open(p, 'w', encoding='utf-8').write(s)
left = []
for dp, dn, fn in os.walk('.'):
    for f in fn:
        if f.endswith(('.html', '.css')):
            t = open(os.path.join(dp, f), encoding='utf-8').read()
            left += [(os.path.join(dp, f), m) for m in re.findall(r'(?:href|src)="/[^/"][^"]*"|url\(/[^)]*\)', t)]
print('zbylé absolutní cesty:', left[:10])
