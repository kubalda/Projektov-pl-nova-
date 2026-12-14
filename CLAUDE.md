# Pravidla pro práci na projektu

## Trafostanice (`web/trafostanice/`)
- Nabízet jen prvky, které spolu podle katalogových listů ČEZ Distribuce (repo zdroj-SB) můžou být; nekompatibilní volby skrýt a ukázat červeně s důvodem a číslem KL.
- Barvy dílů kreslit podle katalogových listů.
- **Rozváděč NN musí mít vždy štítek s číslem trafostanice** (pole „Číslo TS“); štítek se kreslí na dveře rozváděče a je v rozpisce.
- **Díly, které jsou podle KL součástí jiného dílu** (např. hlavní jistič a vývodové odpínače jsou součástí rozváděče NN), se uživatele neptat – doplní se samy podle KL. Na konci je sekce **Atyp** se zaškrtávacími poli; teprve po zaškrtnutí se nabídne výběr.
- Přehled, ke které trafostanici patří který KL: repo zdroj-SB, `katalogove-listy/PREHLED.md`.
- Zdrojová (světlá) verze aplikace je v repu Bin (`trafostanice-vykres/`); stránka zde je z ní odvozená s pixel-art motivem.

## Git
- Vlastník souhlasí, aby se každá hotová změna z pracovní větve **vždy sloučila do main** (pull request + sloučení), bez dalšího ptaní.
