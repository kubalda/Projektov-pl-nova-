#!/usr/bin/env bash
# Zkopíruje aktuální Kalkulačku uzemnění (repo kubalda/Kalkula-ka-uzemn-n-, složka web/)
# do web/kalkulacka/, odkud ji Projekt Manager otevírá ve svém okně (sekce Portály).
# Kalkulačka se dál upravuje ve svém repu; po změně stačí spustit:
#   scripts/sync-kalkulacka.sh /cesta/ke/Kalkula-ka-uzemn-n-
set -euo pipefail
SRC="${1:?cesta k repu kalkulačky}/web"
DST="$(cd "$(dirname "$0")/.." && pwd)/web/kalkulacka"
test -f "$SRC/index.html"
rm -rf "$DST"; mkdir -p "$DST"
cp -r "$SRC"/{index.html,styles.css,app.js,calc-core.js,model-editor.js,pixel-covers.js,scene.js,version.js,images,vendor} "$DST"/
echo "Kalkulačka $(grep -o "'[0-9.]*'" "$DST/version.js" | head -1) zkopírována do $DST"
