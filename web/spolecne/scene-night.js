/*
 * scene-night.js – NÁVRH: pixel-art noční město s venkovním vedením a trafostanicemi.
 * Kreslí se v nízkém rozlišení (šířka 320 px), CSS obraz zvětší bez vyhlazení.
 * Okna pomalu zhasínají/rozsvěcí, hvězdy blikají, na stožárech svítí červená světla.
 */
(function () {
  'use strict';
  const cv = document.getElementById('scene-bg');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = 320;          // šířka scény (souřadnice kreslení)
  let H = 200, CW = 320, OX = 0, last = 0;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // režim: ?scene=day|night, jinak podle hodiny (den 7–19 h)
  let MODE = 'night';
  try {
    const q = (location.search.match(/[?&]scene=(day|night)/) || [])[1];
    const h = new Date().getHours();
    MODE = q || (h >= 7 && h < 19 ? 'day' : 'night');
  } catch (e) {}
  const DAY = MODE === 'day';
  document.documentElement.setAttribute('data-scene', MODE);
  const PN = {
    sky: ['#070b1d', '#0b1026', '#10163a', '#171d48', '#211f52', '#2e2558', '#3d2b5c'],
    star: '#e9ecff', starD: '#8e97c9', moon: '#f4efcf', moonD: '#d9d1a6',
    far: '#151a38', farW: '#3b3f6b',
    mid: ['#1d2449', '#222a52', '#1a2044'], midEdge: '#2c3566',
    win: ['#ffd56b', '#ffbf47', '#ffe9a8', '#8fe3ff'], winOff: '#141936',
    lattice: '#4a5582', latticeD: '#333c66', wire: '#5d6894', red: '#ff3b3b', redD: '#7a1c22',
    pole: '#8e94a8', poleD: '#5d6378', ins: '#d8e4ff', lineV: '#6b7599',
    trafo: '#7b8496', trafoD: '#545c6d', trafoL: '#a2aabb', warn: '#ffcc33', warnD: '#3a2a00',
    kiosk: '#8a8f9e', kioskD: '#5c6170', kioskRoof: '#3b4050', door: '#4b5162',
    walk: '#262b42', walkL: '#30364f', road: '#15182a', roadL: '#e8d26a', curb: '#3c4260',
    lamp: '#3a4058', lampHead: '#ffe3a3', glow: 'rgba(255,214,120,0.10)'
  };
  const PD = Object.assign({}, PN, {
    sky: ['#2f8fe8', '#3d9cf0', '#4fa9f5', '#63b6f8', '#7bc4fa', '#95d2fb', '#b4e0fc'],
    sun: '#fff3b0', sunD: '#ffd84a', cloud: '#ffffff', cloudD: '#dceefe',
    far: '#8fb0d8', farW: '#b7cde9',
    mid: ['#e2725b', '#f2c14e', '#6fbf8e', '#5d8fd8', '#c47fd6', '#f49d4a', '#4fb8b3'], midEdge: 'rgba(0,0,0,0.18)',
    win: ['#d9f1ff', '#a9dcff', '#ffffff', '#a9dcff'], winOff: '#3e6f9e',
    lattice: '#5b6577', latticeD: '#7f899b', wire: '#39404f',
    pole: '#b9bcc4', poleD: '#8a8e98', ins: '#ffffff', lineV: '#40475a',
    walk: '#cfc7b6', walkL: '#b7ae9b', road: '#5c606b', roadL: '#ffffff', curb: '#9d9686',
    grass: '#5dbb4f', grassD: '#3f9a3a', leaf: '#3fa34d', leafL: '#62c463', trunk: '#7a4f2a',
    lamp: '#5a6072', lampHead: '#e8e8e8'
  });
  const P = DAY ? PD : PN;
  const hash = (x, y) => (((x * 73856093) ^ (y * 19349663) ^ 0x2f6b3c1d) >>> 0);
  const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, 1, 1); };
  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const line = (x0, y0, x1, y1, c, sag) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) * 2;
    for (let k = 0; k <= n; k++) { const u = k / n; px(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + (sag || 0) * 4 * u * (1 - u), c); }
  };

  function resize() {
    const vw = window.innerWidth || 800, vh = window.innerHeight || 600;
    // na výšku (telefon) scénu přiblížit: kreslí se jen středních 200 px šířky
    CW = vw / vh < 1 ? 200 : W;
    OX = Math.round((W - CW) / 2);
    H = Math.max(170, Math.round(CW * vh / vw));
    cv.width = CW; cv.height = H;
  }

  function building(x, w, top, base, col, seed, t, lit) {
    rect(x, top, w, base - top, col);
    rect(x, top, 1, base - top, P.midEdge);
    // střecha: anténa / komín
    if (seed % 3 === 0) { rect(x + (w >> 1), top - 5, 1, 5, P.midEdge); if (seed % 2) px(x + (w >> 1), top - 6, P.red); }
    if (seed % 4 === 1) rect(x + 2, top - 3, 3, 3, col);
    // okna 2×2 v mřížce
    for (let y = top + 3; y < base - 3; y += 4) for (let xx = x + 2; xx < x + w - 2; xx += 4) {
      const h = hash(xx + seed, y);
      const phase = Math.floor(t / 7 + (h % 13));          // okna se pomalu mění
      const on = lit && (hash(h, phase) % 100) < 38;
      const c = DAY ? (h % 6 === 0 ? P.winOff : P.win[h % 3]) : (on ? P.win[h % 7 === 0 ? 3 : h % 3] : P.winOff);
      rect(xx, y, 2, 2, c);
    }
  }

  function lattice(x, base, h, t, i) {
    // příhradový stožár vvn
    const top = base - h;
    for (let y = top; y < base; y++) {
      const half = Math.round(1 + (y - top) * 0.11);
      px(x - half, y, P.lattice); px(x + half, y, P.lattice);
      if ((y - top) % 4 === 0) for (let k = -half; k <= half; k++) px(x + k, y, P.latticeD);
      if ((y - top) % 4 === 2) { px(x - half + 1, y, P.latticeD); px(x + half - 1, y, P.latticeD); }
    }
    // konzoly (3 úrovně)
    [[6, 13], [12, 10], [18, 13]].forEach(([dy, len]) => rect(x - len, top + dy, len * 2 + 1, 1, P.lattice));
    // výstražné světlo
    const blink = reduce || Math.floor(t * 1.2 + i) % 2 === 0;
    px(x, top - 1, blink ? P.red : P.redD);
    if (blink) { px(x - 1, top - 1, P.redD); px(x + 1, top - 1, P.redD); }
    return [[x - 13, top + 7], [x + 13, top + 7], [x - 10, top + 13], [x + 10, top + 13], [x - 13, top + 19], [x + 13, top + 19]];
  }

  function concretePole(x, base, h) {
    const top = base - h;
    rect(x - 1, top, 2, h, P.pole); rect(x, top, 1, h, P.poleD);
    rect(x - 6, top + 2, 13, 1, P.poleD);
    [-6, 0, 6].forEach((dx) => { px(x + dx, top + 1, P.ins); px(x + dx, top, P.ins); });
    return [x, top];
  }

  function poleTrafo(x, base, t) {
    // sloupová DTS: dva sloupy, plošina, transformátor, výstražná tabulka
    const h = 40, top = base - h;
    [x - 5, x + 5].forEach((cx) => { rect(cx - 1, top, 2, h, P.pole); rect(cx, top, 1, h, P.poleD); });
    rect(x - 8, top + 2, 17, 1, P.poleD);
    [-7, 0, 7].forEach((dx) => { px(x + dx, top + 1, P.ins); px(x + dx, top, P.ins); });
    rect(x - 8, base - 18, 17, 2, P.poleD);                       // plošina
    rect(x - 5, base - 26, 11, 8, P.trafo);                       // nádoba trafa
    rect(x - 5, base - 26, 11, 1, P.trafoL);
    for (let k = 0; k < 4; k++) rect(x - 4 + k * 3, base - 24, 1, 5, P.trafoD); // žebra chladiče
    [-3, 0, 3].forEach((dx) => { rect(x + dx, base - 29, 1, 3, P.ins); });   // průchodky
    // výstražná tabulka s bleskem
    rect(x - 2, base - 12, 5, 5, P.warn);
    px(x + 1, base - 11, P.warnD); px(x, base - 10, P.warnD); px(x + 1, base - 9, P.warnD); px(x, base - 8, P.warnD);
    // jiskřička (občas)
    if (!reduce && Math.floor(t * 3) % 23 === 0) { px(x + 3, base - 30, '#bdf3ff'); px(x + 4, base - 31, '#ffffff'); }
    return [[x - 7, top], [x, top], [x + 7, top]];
  }

  function kiosk(x, base) {
    // kiosková (kompaktní) trafostanice
    rect(x, base - 16, 26, 16, P.kiosk);
    rect(x - 1, base - 18, 28, 2, P.kioskRoof);
    rect(x + 25, base - 16, 1, 16, P.kioskD);
    rect(x + 3, base - 13, 8, 12, P.door); rect(x + 15, base - 13, 8, 12, P.door);
    for (let y = base - 12; y < base - 2; y += 2) { rect(x + 4, y, 6, 1, P.kioskD); rect(x + 16, y, 6, 1, P.kioskD); }
    // výstražný trojúhelník
    const tx = x + 12, ty = base - 15;
    for (let r = 0; r < 4; r++) rect(tx - r, ty + r, r * 2 + 1, 1, P.warn);
    px(tx, ty + 1, P.warnD); px(tx, ty + 2, P.warnD);
  }

  function tree(x, base, sz) {
    rect(x, base - sz - 4, 2, sz + 4, P.trunk);
    for (let y = -sz; y <= sz; y++) for (let k = -sz; k <= sz; k++) {
      if (k * k + y * y <= sz * sz) px(x + 1 + k, base - sz * 2 - 2 + y, (k + y) < -1 ? P.leafL : P.leaf);
    }
  }

  function cloud(cx, cy, w) {
    [[0, 0, w, 4], [3, -3, w - 8, 3], [w * 0.35, -6, w * 0.35, 3]].forEach(([dx, dy, ww, hh]) => rect(cx + dx, cy + dy, ww, hh, P.cloud));
    rect(cx + 1, cy + 3, w - 2, 1, P.cloudD);
  }

  function lamp(x, base, glow) {
    rect(x, base - 22, 1, 22, P.lamp);
    rect(x, base - 22, 5, 1, P.lamp);
    rect(x + 3, base - 21, 3, 1, P.lampHead);
    if (glow) {
      ctx.fillStyle = P.glow;
      for (let r = 0; r < 18; r++) ctx.fillRect(x + 4 - r * 0.6, base - 20 + r, 1 + r * 1.2, 1);
      ctx.fillRect(x - 8, base, 24, 3);
    }
  }

  function frame(now) {
    const t = now / 1000;
    ctx.setTransform(1, 0, 0, 1, -OX, 0);
    const street = Math.round(H * 0.8);
    // nebe s ditheringem
    const n = P.sky.length, bh = street / n;
    for (let i = 0; i < n; i++) {
      rect(0, i * bh, W, bh + 1, P.sky[i]);
      if (i < n - 1) for (let x = i % 2; x < W; x += 2) px(x, Math.round((i + 1) * bh) - 1, P.sky[i + 1]);
    }
    if (DAY) {
      // slunce s paprsky
      const sx0 = 262, sy0 = Math.round(H * 0.12);
      for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const d = x * x + y * y; if (d <= 81) px(sx0 + x, sy0 + y, d > 56 ? P.sunD : P.sun); }
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + (reduce ? 0 : t * 0.05); for (let r = 12; r < 16; r++) px(sx0 + Math.cos(a) * r, sy0 + Math.sin(a) * r, P.sunD); }
      // mraky pomalu plují
      [[20, 0.10, 34], [120, 0.20, 26], [200, 0.30, 40], [300, 0.16, 22]].forEach(([x0, yf, w], k) => {
        const x = ((x0 + (reduce ? 0 : t * (1.5 + k * 0.6))) % (W + 60)) - 50;
        cloud(Math.round(x), Math.round(street * yf + 8), w);
      });
    } else {
      // hvězdy
      for (let i = 0; i < 90; i++) {
        const sx = hash(i, 3) % W, sy = hash(i, 5) % Math.round(street * 0.55);
        const tw = reduce ? 1 : (Math.sin(t * (0.6 + (i % 5) * 0.3) + i) > -0.2 ? 1 : 0);
        px(sx, sy, tw ? (i % 4 ? P.starD : P.star) : P.sky[0]);
      }
      // měsíc (srpek)
      const mx = 52, my = Math.round(H * 0.11);
      for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
        const d = x * x + y * y, d2 = (x - 4) * (x - 4) + (y + 2) * (y + 2);
        if (d <= 64 && d2 > 52) px(mx + x, my + y, d > 46 ? P.moonD : P.moon);
      }
    }
    // vzdálené panorama
    for (let x = 0, i = 0; x < W; i++) {
      const w = 8 + hash(i, 9) % 14, h = 14 + hash(i, 11) % 30;
      rect(x, street - 18 - h, w, h + 18, P.far);
      for (let y = street - 16 - h; y < street - 20; y += 5) for (let xx = x + 2; xx < x + w - 1; xx += 4) if (hash(xx, y) % 5 === 0) px(xx, y, P.farW);
      x += w + (hash(i, 13) % 3);
    }
    // vedení vvn – dva příhradové stožáry nad městem
    const tA = lattice(78, street - 22, 74, t, 0);
    const tB = lattice(250, street - 20, 70, t, 1);
    for (let k = 0; k < 6; k++) {
      line(-20, tA[k][1] + 6, tA[k][0], tA[k][1], P.wire, 0);
      line(tA[k][0], tA[k][1], tB[k][0], tB[k][1], P.wire, 9);
      line(tB[k][0], tB[k][1], W + 20, tB[k][1] + 7, P.wire, 0);
    }
    // bližší domy s okny
    const blocks = [[0, 30], [34, 22], [60, 34], [98, 20], [122, 40], [166, 24], [194, 30], [228, 20], [252, 36], [292, 28]];
    blocks.forEach(([x, w], i) => {
      const h = 30 + hash(i, 21) % 34;
      building(x, w, street - 10 - h, street - 6, P.mid[i % 3], i * 17 + 3, reduce ? 0 : t, true);
    });
    // chodník a ulice
    rect(0, street - 6, W, 6, P.walk);
    for (let x = 0; x < W; x += 8) rect(x, street - 6, 1, 6, P.walkL);
    rect(0, street, W, 2, P.curb);
    rect(0, street + 2, W, H - street - 2, P.road);
    for (let x = 4; x < W; x += 22) rect(x, street + 2 + Math.round((H - street) * 0.45), 10, 1, P.roadL);
    // pouliční lampy
    if (DAY) {
      rect(0, street - 8, W, 2, P.grass);
      for (let x = 0; x < W; x += 3) px(x, street - 9, P.grassD);
      [48, 92, 160, 200, 290].forEach((x, k) => tree(x, street - 6, 4 + (k % 2)));
    }
    [24, 140, 214, 306].forEach((x) => lamp(x, street - 6, !DAY));
    // vedení vn na betonových sloupech + sloupová DTS
    const p1 = concretePole(10, street - 4, 40);
    const tr = poleTrafo(112, street - 4, t);
    const p3 = concretePole(186, street - 4, 40);
    const p4 = concretePole(272, street - 4, 40);
    [-6, 0, 6].forEach((dx, k) => {
      line(p1[0] + dx, p1[1], tr[k][0], tr[k][1], P.lineV, 4);
      line(tr[k][0], tr[k][1], p3[0] + dx, p3[1], P.lineV, 4);
      line(p3[0] + dx, p3[1], p4[0] + dx, p4[1], P.lineV, 4);
      line(p4[0] + dx, p4[1], W + 10, p4[1] + 4, P.lineV, 2);
    });
    // kiosková trafostanice
    kiosk(226, street - 5);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (now - last < 120) return;
    last = now; frame(now);
  }
  resize(); frame(performance.now());
  window.addEventListener('resize', () => { resize(); frame(performance.now()); });
  if (!reduce) requestAnimationFrame(loop);
})();
