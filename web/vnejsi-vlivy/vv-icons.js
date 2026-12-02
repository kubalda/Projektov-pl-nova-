/*
 * vv-icons.js – pixel-art obrázky druhů zařízení pro protokol vnějších vlivů
 * (stejný princip jako obrázky v kalkulačce uzemnění: kreslí se do <canvas> v nízkém rozlišení).
 * VVIcons.draw(canvas, deviceId)
 */
(function (root) {
  'use strict';
  const W = 64, H = 44;
  const C = {
    sky0: '#0b1026', sky1: '#141a3a', sky2: '#211f52', star: '#c9d0f5', moon: '#f4efcf',
    ground: '#262b42', groundL: '#30364f', soil: '#5b3a1d', soilL: '#7a5130', sand: '#c9a86a', grass: '#2f5a3a',
    wall: '#2a3150', wallL: '#343c63', wallD: '#1d2340', floor: '#3a3f55', floorL: '#4a5068',
    conc: '#9aa0ad', concL: '#c3c8d2', concD: '#6c7280', steel: '#7f8aa6', steelD: '#55607a', steelL: '#b3bdd6',
    wire: '#8a95b8', cable: '#15161c', cableL: '#3b3f4e',
    trafo: '#5f806b', trafoD: '#47614f', trafoL: '#84a690', ins: '#e7eeff',
    warn: '#f4c430', warnD: '#2a1a00', red: '#ff4b4b', green: '#46c25a', cyan: '#5ad1ff', amber: '#ffb347',
    win: '#ffd56b', winOff: '#161b36', oil: '#2f2a1e', drum: '#b5462f', drumD: '#7c2e1f', drumL: '#d7684e',
    gas: '#3f7fd1', gasD: '#2a5a99', gasL: '#7fb2f0', bat: '#2f3546', batL: '#4c556e', screen: '#1d6f94', screenL: '#5ad1ff'
  };

  function make(ctx) {
    const px = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, 1, 1); };
    const r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
    const ln = (x0, y0, x1, y1, c, sag) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 || 1;
      for (let k = 0; k <= n; k++) { const u = k / n; px(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + (sag || 0) * 4 * u * (1 - u)), c); }
    };
    // ── pozadí ──
    const outdoor = (groundY = 36) => {
      r(0, 0, W, 12, C.sky0); r(0, 12, W, 12, C.sky1); r(0, 24, W, groundY - 24, C.sky2);
      for (let x = (12 % 2); x < W; x += 2) { px(x, 11, C.sky1); px(x + 1, 23, C.sky2); }
      [[6, 4], [19, 8], [33, 3], [48, 6], [58, 12], [27, 15], [11, 18]].forEach(([x, y]) => px(x, y, C.star));
      r(52, 3, 4, 4, C.moon); px(52, 3, C.sky0); px(55, 6, C.sky0); r(53, 3, 2, 1, C.sky0);
      r(0, groundY, W, H - groundY, C.ground); for (let x = 0; x < W; x += 5) px(x, groundY, C.groundL);
    };
    const indoor = (floorY = 36) => {
      r(0, 0, W, floorY, C.wall); r(0, 0, W, 2, C.wallD);
      for (let y = 6; y < floorY; y += 8) for (let x = (y / 8) % 2 ? 0 : 4; x < W; x += 8) r(x, y, 7, 1, C.wallL);
      r(0, floorY, W, H - floorY, C.floor); for (let x = 0; x < W; x += 6) r(x, floorY + 3, 4, 1, C.floorL);
      r(0, floorY, W, 1, C.wallD);
    };
    const sign = (x, y) => { r(x, y, 5, 5, C.warn); px(x + 2, y + 1, C.warnD); px(x + 1, y + 2, C.warnD); px(x + 2, y + 2, C.warnD); px(x + 3, y + 2, C.warnD); px(x + 2, y + 3, C.warnD); };
    const pole = (x, top, base) => { r(x, top, 2, base - top, C.conc); r(x + 1, top, 1, base - top, C.concD); r(x - 4, top + 2, 10, 1, C.concD); [-4, 1, 5].forEach((d) => px(x + d, top + 1, C.ins)); return [[x - 4, top + 1], [x + 1, top + 1], [x + 5, top + 1]]; };
    const trafo = (x, y, w = 12, h = 9) => {
      r(x, y, w, h, C.trafo); r(x, y, w, 1, C.trafoL); r(x, y + h - 1, w, 1, C.trafoD);
      for (let k = 2; k < w - 1; k += 3) r(x + k, y + 2, 1, h - 3, C.trafoD);
      [3, w / 2, w - 4].forEach((d) => r(x + d, y - 3, 1, 3, C.ins));
    };
    const cabinet = (x, y, w, h, leds) => {
      r(x, y, w, h, C.steel); r(x, y, w, 1, C.steelL); r(x + w - 1, y, 1, h, C.steelD);
      r(x + 1, y + 2, w - 3, h - 4, C.steelD); r(x + 2, y + 3, w - 5, h - 6, C.steel);
      (leds || []).forEach(([dx, dy, c]) => px(x + dx, y + dy, c));
    };
    const house = (x, y, w, h, roof) => {
      r(x - 1, y - 2, w + 2, 2, roof || '#3b4050'); r(x, y, w, h, C.conc); r(x, y, w, 1, C.concL); r(x + w - 1, y, 1, h, C.concD);
    };
    const drum = (x, y, c1 = C.drum, c2 = C.drumD, c3 = C.drumL) => { r(x, y, 7, 9, c1); r(x, y, 7, 1, c3); r(x, y + 3, 7, 1, c2); r(x, y + 6, 7, 1, c2); r(x + 6, y, 1, 9, c2); };
    const cyl = (x, y) => { r(x + 1, y, 2, 2, C.steelD); r(x, y + 2, 4, 12, C.gas); r(x, y + 2, 1, 12, C.gasL); r(x + 3, y + 2, 1, 12, C.gasD); };
    const rack = (x, y, h, leds) => {
      r(x, y, 9, h, '#1c2133'); r(x, y, 9, 1, C.steelD); r(x + 8, y, 1, h, '#11141f');
      for (let yy = y + 2; yy < y + h - 2; yy += 3) { r(x + 1, yy, 7, 2, '#2c344d'); px(x + 2, yy, leds[(yy / 3 | 0) % leds.length]); px(x + 4, yy + 1, C.green); }
    };
    return { px, r, ln, outdoor, indoor, sign, pole, trafo, cabinet, house, drum, cyl, rack };
  }

  const S = {
    'kab-zem': (d) => {
      d.outdoor(18);
      d.r(0, 18, W, H - 18, C.soil); for (let i = 0; i < 40; i++) d.px((i * 37) % W, 20 + (i * 13) % 22, C.soilL);
      d.r(0, 17, W, 2, C.grass);
      d.r(20, 19, 24, 25, '#4a2f17'); d.r(22, 30, 20, 12, C.sand);
      [[25, 33], [31, 33], [37, 33]].forEach(([x, y]) => { d.r(x, y, 4, 4, C.cable); d.r(x + 1, y + 1, 2, 2, C.cableL); });
      d.r(22, 27, 20, 1, C.red); d.r(22, 28, 20, 1, '#c03030');
    },
    'kab-skrine': (d) => {
      d.outdoor(34);
      d.r(18, 14, 28, 20, C.conc); d.r(18, 14, 28, 1, C.concL); d.r(45, 14, 1, 20, C.concD);
      d.r(20, 16, 11, 16, C.concD); d.r(33, 16, 11, 16, C.concD); d.r(21, 17, 9, 14, C.conc); d.r(34, 17, 9, 14, C.conc);
      d.sign(29, 18); d.r(18, 34, 28, 2, '#1d2133');
      d.r(26, 36, 2, 8, C.cable); d.r(36, 36, 2, 8, C.cable);
    },
    'kab-zaves': (d) => {
      d.outdoor(36);
      d.r(8, 10, 2, 26, C.conc); d.r(54, 10, 2, 26, C.conc); d.r(9, 10, 1, 26, C.concD); d.r(55, 10, 1, 26, C.concD);
      d.ln(10, 13, 54, 13, C.cable, 6); d.ln(10, 14, 54, 14, C.cable, 6); d.r(8, 12, 4, 3, C.steelD); d.r(52, 12, 4, 3, C.steelD);
    },
    'venk-vedeni': (d) => {
      d.outdoor(38);
      const tower = (x) => { for (let y = 6; y < 38; y++) { const h = 1 + ((y - 6) * 0.16 | 0); d.px(x - h, y, C.steel); d.px(x + h, y, C.steel); if (y % 4 === 0) d.r(x - h, y, 2 * h + 1, 1, C.steelD); } d.r(x - 8, 10, 17, 1, C.steel); d.r(x - 6, 15, 13, 1, C.steel); d.px(x, 5, C.red); };
      tower(14); tower(50);
      [[6, 11], [22, 11], [8, 16], [20, 16]].forEach(([x, y], i) => d.ln(x, y, x + 36, y, C.wire, 4));
    },
    'ts-stozar': (d) => {
      d.outdoor(38);
      d.r(24, 6, 2, 32, C.conc); d.r(38, 6, 2, 32, C.conc); d.r(25, 6, 1, 32, C.concD); d.r(39, 6, 1, 32, C.concD);
      d.r(20, 8, 24, 1, C.concD); [21, 31, 42].forEach((x) => d.px(x, 7, C.ins));
      d.ln(0, 9, 21, 7, C.wire, 2); d.ln(42, 7, W, 9, C.wire, 2);
      d.r(22, 26, 20, 2, C.steelD); d.trafo(25, 17, 14, 9); d.sign(29, 31);
    },
    'ts-blok': (d) => {
      d.outdoor(36);
      d.house(14, 16, 36, 20, '#3b4050'); d.r(18, 20, 9, 14, C.concD); d.r(30, 20, 9, 14, C.concD); d.r(42, 20, 5, 6, C.steelD);
      for (let y = 21; y < 33; y += 2) { d.r(19, y, 7, 1, C.steelD); d.r(31, y, 7, 1, C.steelD); }
      d.sign(26, 10);
    },
    'venk-rozvodna': (d) => {
      d.outdoor(38);
      d.r(4, 10, 56, 2, C.steel); d.r(6, 10, 2, 28, C.steel); d.r(56, 10, 2, 28, C.steel); d.r(31, 10, 2, 28, C.steelD);
      [12, 22, 40, 50].forEach((x) => { d.r(x, 20, 3, 10, C.steelL); d.r(x - 1, 30, 5, 8, C.steelD); d.px(x + 1, 19, C.ins); d.ln(x + 1, 12, x + 1, 19, C.wire); });
      d.r(0, 37, W, 1, '#6d7488'); for (let x = 2; x < W; x += 4) d.px(x, 39, '#3a3f55');
    },
    'venk-trafo': (d) => {
      d.outdoor(38);
      d.r(10, 32, 44, 6, C.concD); d.trafo(14, 18, 36, 14);
      for (let k = 0; k < 4; k++) d.r(15 + k * 9, 20, 1, 10, C.trafoD);
      [18, 30, 42].forEach((x) => { d.r(x, 9, 2, 9, C.ins); d.r(x - 1, 9, 4, 1, C.steelL); });
      d.sign(29, 24);
    },
    'ts-kiosk': (d) => {
      d.outdoor(36);
      d.house(12, 14, 40, 22); d.r(16, 18, 10, 16, C.steelD); d.r(30, 18, 10, 16, C.steelD); d.r(44, 18, 5, 16, C.steelD);
      for (let y = 19; y < 33; y += 2) { d.r(17, y, 8, 1, C.steel); d.r(31, y, 8, 1, C.steel); }
      d.sign(27, 8);
    },
    'ts-vest': (d) => {
      d.outdoor(38);
      d.r(4, 4, 56, 34, '#2a3150'); for (let y = 8; y < 26; y += 7) for (let x = 8; x < 58; x += 9) d.r(x, y, 5, 4, (x * y) % 3 ? C.win : C.winOff);
      d.r(22, 26, 14, 12, C.steelD); d.r(23, 27, 12, 11, C.steel); d.sign(26, 29); d.r(40, 28, 10, 10, C.winOff);
    },
    'ts-vest-pod': (d) => {
      d.outdoor(16);
      d.r(0, 16, W, H - 16, '#141828'); d.r(0, 16, W, 2, C.groundL);
      d.r(10, 22, 44, 20, C.wall); d.r(10, 22, 44, 1, C.wallL);
      d.trafo(16, 30, 14, 9); d.cabinet(36, 26, 12, 15, [[3, 3, C.green], [6, 3, C.amber]]);
      d.r(48, 10, 8, 6, C.steelD); d.r(49, 11, 6, 5, C.steel); for (let y = 16; y < 22; y += 2) d.r(51, y, 3, 1, C.steelL);
    },
    'rozv-nn': (d) => {
      d.indoor(36);
      [6, 20, 34, 48].forEach((x, i) => d.cabinet(x, 10, 12, 26, [[3, 4, C.green], [3, 8, i % 2 ? C.amber : C.green], [6, 12, C.red]]));
      d.sign(29, 3);
    },
    'rozv-vn': (d) => {
      d.indoor(38);
      [4, 16, 28, 40, 52].forEach((x, i) => { d.cabinet(x, 4, 11, 34, [[3, 4, C.green], [5, 4, C.red], [3, 14, C.cyan]]); d.r(x + 3, 24, 5, 3, '#1c2133'); d.px(x + 5, 25, i % 2 ? C.green : C.red); });
    },
    'vnitr-trafo': (d) => {
      d.indoor(38);
      d.r(8, 2, 48, 1, C.steelD); d.trafo(16, 20, 32, 16); for (let k = 0; k < 4; k++) d.r(18 + k * 8, 22, 1, 12, C.trafoD);
      [22, 32, 42].forEach((x) => { d.r(x, 12, 2, 8, C.ins); d.ln(x + 1, 3, x + 1, 12, C.wire); });
      d.sign(30, 26);
    },
    'kolektor': (d) => {
      d.r(0, 0, W, H, '#141828');
      for (let y = 4; y < 40; y++) { const w = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 22) / 20) ** 2)) * 28); d.r(32 - w, y, 2 * w, 1, C.wall); }
      d.r(8, 36, 48, 4, C.floor);
      [12, 18, 24].forEach((y) => { d.r(9, y, 12, 1, C.steel); d.r(43, y, 12, 1, C.steel); [10, 13, 16].forEach((x) => { d.r(x, y - 2, 2, 2, C.cable); d.r(x + 34, y - 2, 2, 2, C.cable); }); });
      d.r(30, 6, 4, 2, C.win);
    },
    'ochrany': (d) => {
      d.indoor(38);
      [6, 18, 30, 42].forEach((x, i) => d.rack(x, 8, 30, [C.green, C.amber, C.green, C.red, C.cyan]));
      d.r(52, 14, 8, 6, C.screen); d.r(53, 15, 6, 4, C.screenL);
    },
    'domek-3': (d) => {
      d.outdoor(36);
      d.house(14, 14, 30, 22, '#4b3a2a'); d.r(19, 19, 8, 17, C.steelD); d.r(31, 19, 9, 7, C.winOff); d.px(33, 21, C.green);
      d.r(46, 22, 10, 9, C.steelL); d.r(47, 23, 8, 7, C.steel); for (let y = 24; y < 30; y += 2) d.r(48, y, 6, 1, C.steelD); d.px(50, 26, C.cyan); d.px(51, 26, C.cyan);
    },
    'domek-4': (d) => {
      d.outdoor(36);
      d.house(16, 14, 32, 22, '#4b3a2a'); d.r(22, 19, 8, 17, C.steelD); d.r(34, 19, 9, 7, C.winOff); d.px(36, 21, C.amber); d.sign(37, 28);
    },
    'dozorna': (d) => {
      d.indoor(36);
      d.r(6, 26, 52, 3, C.steelD); d.r(8, 29, 2, 7, C.steelD); d.r(54, 29, 2, 7, C.steelD);
      [10, 24, 38].forEach((x) => { d.r(x, 12, 14, 10, '#11141f'); d.r(x + 1, 13, 12, 8, C.screen); d.r(x + 2, 15, 6, 1, C.screenL); d.r(x + 2, 17, 9, 1, C.green); d.r(x + 6, 22, 2, 4, C.steelD); });
      d.r(4, 4, 56, 5, '#11141f'); for (let x = 6; x < 58; x += 6) d.px(x, 6, x % 12 ? C.green : C.amber);
    },
    'ridici': (d) => {
      d.indoor(38);
      [8, 20, 32].forEach((x) => d.rack(x, 8, 30, [C.green, C.cyan, C.amber]));
      d.r(48, 6, 2, 30, C.steelD); d.ln(49, 6, 44, 2, C.steelL); d.ln(49, 6, 54, 2, C.steelL); d.ln(49, 6, 49, 1, C.steelL); d.px(49, 1, C.red);
    },
    'vypocetni': (d) => {
      d.indoor(38);
      [6, 17, 28, 39].forEach((x) => d.rack(x, 6, 32, [C.cyan, C.green, C.cyan]));
      d.r(51, 8, 10, 8, C.steelL); d.r(52, 9, 8, 6, C.steel); for (let y = 10; y < 15; y += 2) d.r(53, y, 6, 1, C.steelD);
      [[55, 19], [53, 21], [57, 21], [55, 23], [55, 21]].forEach(([x, y]) => d.px(x, y, C.cyan));
    },
    'kompresor': (d) => {
      d.indoor(38);
      d.r(8, 18, 30, 14, C.red); d.r(8, 18, 30, 2, '#ff7b7b'); d.r(8, 30, 30, 2, '#a32a2a'); d.r(6, 20, 2, 10, '#a32a2a'); d.r(38, 20, 2, 10, '#a32a2a');
      d.r(12, 32, 3, 6, C.steelD); d.r(31, 32, 3, 6, C.steelD);
      d.r(42, 22, 14, 14, C.steel); d.r(44, 24, 10, 10, C.steelD); d.r(47, 27, 4, 4, C.steelL);
      d.r(20, 12, 6, 6, C.steelL); d.r(22, 14, 2, 2, C.cable); d.ln(26, 15, 44, 22, C.steelD);
    },
    'akumulator': (d) => {
      d.indoor(38);
      [12, 24].forEach((y) => { d.r(4, y + 10, 56, 2, C.steelD); for (let x = 6; x < 58; x += 7) { d.r(x, y, 6, 10, C.bat); d.r(x, y, 6, 1, C.batL); d.px(x + 1, y - 1, C.red); d.px(x + 4, y - 1, C.cable); d.r(x + 1, y + 3, 4, 1, C.green); } });
      d.sign(29, 3);
    },
    'olej-hosp': (d) => {
      d.indoor(38);
      d.drum(6, 29); d.drum(14, 29); d.r(26, 20, 18, 18, C.steelD); d.r(27, 21, 16, 16, C.oil); d.r(27, 21, 16, 3, '#55492f');
      d.r(46, 28, 10, 8, C.steel); d.r(48, 26, 6, 2, C.steelL); d.ln(44, 30, 46, 30, C.steelD); d.ln(56, 31, 60, 24, C.steelD);
      d.r(30, 25, 2, 2, C.amber);
    },
    'olej-sklad': (d) => {
      d.indoor(38);
      d.r(4, 28, 56, 1, C.steelD); d.r(4, 18, 56, 1, C.steelD);
      [6, 15, 24, 33, 42, 51].forEach((x) => { d.drum(x, 29); if (x < 45) d.drum(x + 4, 19, '#3c6e4a', '#28503a', '#5a9468'); });
      d.r(54, 6, 6, 5, C.warn); d.px(57, 7, C.red); d.px(56, 8, C.red); d.px(58, 8, C.red);
    },
    'plyny': (d) => {
      d.indoor(38);
      d.r(6, 26, 52, 1, C.steelD);
      [9, 15, 21, 27, 33, 39, 45, 51].forEach((x, i) => d.cyl(x, 22 - (i % 2) * 2));
      d.r(4, 6, 12, 7, C.warn); d.r(6, 8, 8, 1, C.warnD); d.r(6, 10, 6, 1, C.warnD);
    }
  };

  function draw(canvas, id) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const d = make(ctx);
    (S[id] || ((x) => x.outdoor(36)))(d);
  }
  const api = { draw, W, H, ids: Object.keys(S) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VVIcons = api;
})(typeof window !== 'undefined' ? window : globalThis);
