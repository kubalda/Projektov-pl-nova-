# Výkaz demontovaného materiálu – stav podkladů

Kde má program přesné hmotnosti z dokumentu a kde zatím jen orientační odhad.
Aktualizuje se pokaždé, když přijde nový podklad.

Legenda: ✅ podle dokumentu · 🟡 orientační odhad (v programu označeno „orientační“) · ❌ v programu chybí

Poslední aktualizace: 9. 12. 2026

## Souhrn

| Oblast | Stav | Položek v programu | Podle dokumentu | Podklad |
|---|---|---:|---:|---|
| Konzoly a výzbroj venkovního vedení **nn** | ✅ 100 % | 48 | 48 | PNE 34 8401 |
| Vodiče venkovního vedení nn (AlFe, Cu, Al, Fe, AES) | 🟡 | 5 | 0 | – |
| Izolátory nn | 🟡 | 1 | 0 | – |
| Konzoly venkovního vedení **vn** | 🟡 | 1 | 0 | – |
| Vodiče venkovního vedení vn (PAS/SAX; AlFe je společné s nn) | 🟡 | 1 | 0 | – |
| Izolátory vn (podpěrné, závěsné, kompozitní) | 🟡 | 3 | 0 | – |
| Přístroje vn (svodiče, úsekové odpínače, pojistky) | 🟡 | 3 | 0 | – |
| **Sloupy** (betonové, dřevěné, ocelové, patky, základy) | 🟡 | 5 | 0 | – |
| Uzemnění (pásek, tyče) | 🟡 | 2 | 0 | – |
| **Kabelová vedení nn** (AYKY, CYKY) | 🟡 | 2 | 0 | – |
| **Kabelová vedení vn** (AXEKVCEY, papírové NKBA/ANKTOYPV) | 🟡 | 2 | 0 | – |
| Chráničky a krycí desky kabelů | 🟡 | 3 | 0 | – |
| Trafostanice (transformátory, rozvaděče, skelety, stožárové TS, akumulátory) | 🟡 | 7 | 0 | – |
| Skříně, elektroměry, pojistkové spodky nn | 🟡 | 4 | 0 | – |
| Zemní a stavební práce, obaly, kácení | 🟡 | 13 | 0 | – |
| **Celkem** | | **100** | **48** | |

## Kódy odpadů a nakládání s nimi

| Co | Stav | Podklad |
|---|---|---|
| Názvy kódů a kategorie O/N | ✅ | vyhláška 8/2021 Sb. (Katalog odpadů) |
| Způsob nakládání a požadavky investora | ✅ | VP_A k ČEZd_ME_0343 rev. 01 (1. 5. 2024) |
| Kódy, které ve VP_A nejsou (17 02 02, 17 02 03, 16 02 09, 16 06 01) a kódy bez předvyplněného způsobu | 🟡 | způsob doplňuje program (`AUTO` v `web/demontaz/dm-data.js`) – čeká na potvrzení |

## Detail – co chybí i u hotových oblastí

- **Konzoly nn (PNE 34 8401):** přílohy 30, 35 a 49 norma hmotnost neuvádí, proto v programu nejsou.

## Přijaté dokumenty

| Datum | Dokument | Co z něj program bere |
|---|---|---|
| 12/2026 | PNE 34 8401 – konzoly venkovního vedení nn | hmotnosti 48 položek (příl. 01–51) |
| 12/2026 | VP_A k ČEZd_ME_0343 – Seznam předpokládaného vzniku odpadů | způsob nakládání, požadavky investora, limit 4 t keram. izolátorů, PCB u transformátorů |

## Co by pomohlo nejvíc (podle toho, co se demontuje nejčastěji)

1. Sloupy – betonové a dřevěné (hmotnosti podle délky a typu).
2. Vodiče venkovního vedení nn a vn (kg/m podle průřezu).
3. Kabely nn a vn (kg/m podle typu a průřezu).
4. Izolátory nn a vn.
5. Trafostanice – transformátory (hmotnost celková a oleje podle výkonu), rozvaděče.
