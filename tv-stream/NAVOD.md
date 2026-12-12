# TV Stream – obraz a zvuk z PC do televize

Počítač sdílí obrazovku i se zvukem a televize ji přehrává ve svém webovém prohlížeči.
Vše běží jen v domácí síti, nic nejde přes internet. **Do televize se nic neinstaluje.**

## Co je potřeba
- **Počítač:** Windows, [Node.js](https://nodejs.org) (verze 18 nebo novější), prohlížeč Chrome nebo Edge.
- **Televize:** chytrá TV s webovým prohlížečem (Samsung Internet, LG Web Browser, Android TV s Chrome / TV Bro…).
- PC i televize musí být **ve stejné síti** (stejná Wi-Fi / router).

## Spuštění
1. Na PC dvakrát klikni na **`Spustit TV Stream.bat`** (nebo `node server.js`).
   - Když se Windows zeptá na bránu firewall, povol přístup pro **soukromé sítě**.
   - Automaticky se otevře stránka `http://localhost:8080`.
2. Na televizi otevři prohlížeč a zadej adresu, kterou ukazuje stránka na PC, např. `http://192.168.1.15:8080`.
   Tip: ulož si ji na televizi do záložek.
3. Na PC u televize klikni na **Povolit** (příště už si to pamatuje).
4. Klikni na **Začít sdílet** → **Celá obrazovka** → zaškrtni **Sdílet také zvuk systému** → **Sdílet**.
5. Na televizi případně stiskni **OK** na ovladači (spustí zvuk a celou obrazovku).

## Profily
- **Nejnižší zpoždění** – 720p · 60 fps, malá zásoba (hry, ovládání myší).
- **Vyvážený** – 1080p · 30 fps (výchozí).
- **Nejvyšší kvalita** – 1080p · 60 fps, kompatibilní režim, větší zásoba (filmy, YouTube).
- **Vlastní** – nastaví se samo, jakmile změníš některou volbu ručně.

## Ochrana proti přebuzení
Zapnutá ve výchozím stavu: zvuk dostane rezervu −3 dB a limiter ho drží pod maximem, takže hlasitá
řeč nechrčí. Pod náhledem je měřič (vzorkovací frekvence, špička v dBFS, počet přebuzení zdroje).
Když měřič hlásí časté přebuzení, sniž hlasitost v YouTube / aplikaci na ~80 % a zesil televizi.

## Diagnostika
Tlačítko **Stáhnout diagnostiku** uloží soubor JSON s nastavením, měřením z počítače i televize
a průběhem přenosu. U rychlého režimu je vidět i to, jestli obraz kóduje grafická karta (HW/NVENC),
nebo procesor (SW).

## Režim přenosu
- **Automaticky** (doporučeno) – televizím a TV přehrávačům (Xiaomi Mi TV Stick, Fire TV, Samsung, LG…)
  pošle běžné video, které přehrají svým hardwarovým přehrávačem; ostatním zařízením rychlý přenos.
- **Rychlý – moderní TV** – WebRTC, nejmenší zpoždění, ale slabší televize/přehrávače ho rozbalují
  procesorem a zvuk pak může praskat.
- **Kompatibilní – starší TV** – plynulý obraz i zvuk, zpoždění zhruba 0,5–2 s.

Když zvuk praská, nastav ručně **Kompatibilní**.

## Vestavěný prohlížeč televize Samsung (Tizen)
Funguje i v prohlížeči, který je přímo v televizi Samsung (i starší modely, např. řada MU z roku 2017):
1. Na televizi otevři aplikaci **Internet** a zadej adresu ze stránky na PC.
2. Appka televizi pozná a sama zvolí **kompatibilní režim** (video H.264 pro hardwarový přehrávač televize).
3. Dole na obrazovce televize je přehled, co televize umí (např. „MP4 H.264/AAC ✓“).
4. Kdyby se na PC objevilo „Televize umí přehrát… tento prohlížeč neumí nahrát“, aktualizuj Chrome nebo Edge
   na nejnovější verzi (Nápověda → O aplikaci) – starší verze neumí nahrávat do MP4 se zvukem AAC.

## Ovládání na televizi
- **OK / Enter** – zapnout zvuk a celou obrazovku
- **i** (na klávesnici) – ukazatel rozlišení a snímků za sekundu

## Když něco nejde
| problém | řešení |
|---|---|
| Televize stránku nenačte | Zkontroluj stejnou Wi-Fi a povol Node.js ve firewallu Windows (soukromá síť). Zkus i druhou adresu ze stránky na PC. |
| Na televizi „Spojení selhalo“ | Router může mít zapnutou „izolaci klientů“ / síť pro hosty – připoj obě zařízení do hlavní sítě. |
| Není zvuk | Při sdílení musí být vybrána **Celá obrazovka** a zaškrtnuté **Sdílet také zvuk systému**. Na televizi stiskni OK. |
| Seká se to | Zvol kvalitu **720p · 30 fps**, nebo PC připoj kabelem. |
| Zvuk praská nebo vypadává (třeba v pravidelných intervalech) | Na počítači u volby **Zvuk** nastav **Plynulý** nebo **Nejplynulejší** – televize si udělá větší zásobu a krátké výpadky Wi-Fi překlene. Pomůže i kvalita **720p · 30 fps** nebo PC na kabelu. Na televizi stiskni **i** a sleduj „výpadky“; mají být kolem 0 %. |
| Praská i na „Nejplynulejší“ | 1) Pokud stránka na PC hlásí **44,1 kHz**, nastav ve Windows výstup zvuku na **48 000 Hz** (Nastavení → Systém → Zvuk → reproduktory → Formát). 2) Podívej se u televize na řádek **zvuk:** – „výpadky“ = síť, „dorovnávání“ = televize. 3) Tlačítkem **Test zvuku na počítači** zjistíš, jestli praská už zachycený zvuk. 4) Zkus **Přehrávání zvuku na TV → Alternativní**. |
| Zvuk je opožděný za počítačem | Malé zpoždění (zhruba 0,1–0,3 s) je při přenosu normální. Když slyšíš současně počítač i televizi, vypni reproduktory počítače přímo na nich. |
| Obraz je zdeformovaný | Obnov stránku na televizi. Pokud to nepomůže, vypni v nastavení televize zvětšení / „Zoom“ a nastav poměr stran na „16:9“ nebo „Původní“. |
| Prohlížeč televize stream neumí | Starší televize WebRTC nepodporují. Pomůže Android TV box / Fire TV Stick s prohlížečem, nebo vestavěné *Promítání* ve Windows (Win+K, Miracast) či Chromecast. |

Port lze změnit: `node server.js --port 8090`.
Vysílat lze jen z počítače, na kterém server běží; ostatní zařízení se smí jen dívat, a to až po povolení.
