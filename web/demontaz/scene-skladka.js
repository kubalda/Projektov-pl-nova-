/*
 * scene-skladka.js – pixel-art skládka / sběrný dvůr pro výkaz demontovaného materiálu.
 * Stejný princip jako scene-night.js: nízké rozlišení (šířka 320 px), CSS obraz zvětší bez vyhlazení,
 * den 7–19 h (?scene=day|night). Jeřáb s magnetem přenáší šrot, racci krouží, z hromady stoupá prach.
 */
(function () {
  'use strict';
  const cv = document.getElementById('scene-bg');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = 320;
  let H = 200, CW = 320, OX = 0, last = 0;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    hill: '#141a33', hillL: '#1b2242',
    dirt: '#2a2530', dirtL: '#38313d', dirtD: '#1d1a23', gravel: '#4a4452',
    heap: ['#3a3446', '#463e54', '#2f2a3a', '#544a63'], junk: ['#6b5a7a', '#4f6a86', '#7a4f4f', '#5e7a5a', '#8a7a55', '#5a5f70'],
    metal: '#6a7390', metalD: '#454c63', metalL: '#9aa3c2', rust: '#7a4a35', rustD: '#4f3022',
    crane: '#b8962c', craneD: '#7a6220', cab: '#c9a636', glass: '#2e4e6e', cable: '#11131c',
    conc: '#6f7482', concD: '#4d515d', concL: '#8b909d',
    wood: '#5a4530', woodD: '#3e3021', drum: '#5a4530', drumC: '#3a2c1f',
    trafo: '#53705f', trafoD: '#3c5245', trafoL: '#6f8f7c',
    barrel: '#7c2e1f', barrelL: '#a84a35', barrelD: '#511d13', hazard: '#ffcc33',
    tire: '#0f1016', tireL: '#2a2c36',
    fence: '#525a78', fenceD: '#353b55',
    skip: { blue: ['#2b5fa8', '#1d4278'], yellow: ['#c9a22a', '#8f721c'], green: ['#3d8a4a', '#2a6034'], red: ['#a83232', '#741f1f'], grey: ['#5a6070', '#3f4450'] },
    bird: '#d8deef', dust: 'rgba(200,190,220,0.10)', light: 'rgba(255,214,120,0.10)', lampHead: '#ffe3a3'
  };
  const PD = Object.assign({}, PN, {
    sky: ['#4a9ae0', '#5aa6e6', '#6cb2ea', '#80bdec', '#95c8ee', '#aad2ee', '#c2dcea'],
    sun: '#fff3b0', sunD: '#ffd84a', cloud: '#ffffff', cloudD: '#dceefe',
    hill: '#8fae8a', hillL: '#a6c29c',
    dirt: '#8a7458', dirtL: '#a08a6b', dirtD: '#6e5b44', gravel: '#b4a68c',
    heap: ['#7d6b55', '#94806a', '#6b5a47', '#a8957b'], junk: ['#c44a3a', '#3f7fd1', '#e0b84a', '#4fa35a', '#d8d8d8', '#8a5fb0', '#e07a2e'],
    metal: '#8e97ad', metalD: '#646c80', metalL: '#c3cad8', rust: '#a35a35', rustD: '#7a3f22',
    crane: '#f2c14e', craneD: '#b8861f', cab: '#ffd25e', glass: '#8fd0ff', cable: '#2a2d38',
    conc: '#a9adb6', concD: '#868a94', concL: '#cdd0d6',
    wood: '#8a6440', woodD: '#5e4329', drum: '#9a7048', drumC: '#6b4b2c',
    trafo: '#5f8a6f', trafoD: '#466a53', trafoL: '#84ad92',
    barrel: '#c0402c', barrelL: '#e0634d', barrelD: '#8a2a1c',
    tire: '#22242c', tireL: '#45485a',
    fence: '#8d95a8', fenceD: '#6b7385',
    bird: '#ffffff', dust: 'rgba(160,140,110,0.16)'
  });
  const P = DAY ? PD : PN;
  const hash = (x, y) => (((x * 73856093) ^ (y * 19349663) ^ 0x2f6b3c1d) >>> 0);
  const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, 1, 1); };
  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const line = (x0, y0, x1, y1, c) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) * 2 || 1;
    for (let k = 0; k <= n; k++) { const u = k / n; px(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, c); }
  };

  function resize() {
    const vw = window.innerWidth || 800, vh = window.innerHeight || 600;
    CW = vw / vh < 1 ? 200 : W;
    OX = Math.round((W - CW) / 2);
    H = Math.max(170, Math.round(CW * vh / vw));
    cv.width = CW; cv.height = H;
  }

  // hromada odpadu: kopec s nahodilým šrotem (trubky, plechy, prkna, pneumatiky)
  function heap(cx, base, w, h, seed) {
    for (let x = -w; x <= w; x++) {
      const u = x / w, top = Math.round(base - h * (1 - u * u) - (hash(x + seed, 7) % 3));
      for (let y = top; y < base; y++) px(cx + x, y, P.heap[hash(cx + x, y + seed) % 4]);
    }
    for (let i = 0; i < Math.round(w * h / 9); i++) {
      const x = cx - w + (hash(i, seed) % (w * 2)), uu = (x - cx) / w;
      const top = base - h * (1 - uu * uu);
      const y = Math.round(top + (hash(i, seed + 1) % Math.max(1, Math.round(base - top))));
      const c = P.junk[hash(i, seed + 2) % P.junk.length], k = hash(i, seed + 3) % 5;
      if (k === 0) rect(x, y, 4, 1, c);                       // prkno / trubka
      else if (k === 1) rect(x, y, 2, 2, c);                  // plech
      else if (k === 2) { line(x, y, x + 3, y - 2, P.metalL); }   // drát / tyč
      else if (k === 3) { rect(x, y, 3, 3, P.tire); px(x + 1, y + 1, P.tireL); }   // pneumatika
      else px(x, y, c);
    }
  }

  // kontejner (vana) s nápisem kódu odpadu – barvy jako třídění
  function skip(x, base, col, fill) {
    const [c, d] = col;
    for (let r = 0; r < 12; r++) rect(x + Math.round(r * 0.25), base - r - 1, 30 - Math.round(r * 0.5), 1, r < 2 ? d : c);
    rect(x - 1, base - 12, 32, 2, d);
    rect(x + 6, base - 9, 18, 4, d);                                  // štítek
    for (let k = 0; k < 7; k++) px(x + 8 + k * 2, base - 7, k % 3 ? P.metalL : c);
    // obsah přesahující přes okraj
    for (let k = 0; k < 26; k++) { const h = hash(k, x) % 4; for (let y = 0; y < h; y++) px(x + 2 + k, base - 13 - y, fill[(hash(k, y + x) % fill.length)]); }
    rect(x - 2, base - 7, 2, 2, d); rect(x + 30, base - 7, 2, 2, d);   // uši pro hákový nosič
  }

  function poleStack(x, base) {
    // vyřazené betonové sloupy na sobě
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4 - r; k++) {
      const yy = base - 3 - r * 3, xx = x + k * 4 + r * 2;
      rect(xx - 2, yy, 54 - r * 4, 3, P.conc); rect(xx - 2, yy, 54 - r * 4, 1, P.concL); rect(xx - 2, yy + 2, 54 - r * 4, 1, P.concD);
      rect(xx - 3, yy, 1, 3, P.concD);
    }
  }

  function cableDrum(x, base, r) {
    for (let y = -r; y <= r; y++) for (let k = -2; k <= 2; k++) px(x + k, base - r + y, P.drumC);
    for (let y = -r; y <= r; y++) for (let xx = -r; xx <= r; xx++) {
      const d = xx * xx + y * y;
      if (d <= r * r && d > (r - 1.5) * (r - 1.5)) px(x + xx, base - r + y, P.drum);
    }
    for (let y = -r + 2; y <= r - 2; y++) for (let xx = -r + 2; xx <= r - 2; xx++) {
      const d = xx * xx + y * y;
      if (d <= (r - 2) * (r - 2) && d > 4) px(x + xx, base - r + y, (xx + y) % 2 ? P.cable : P.drumC);
    }
    rect(x - 1, base - r - 1, 2, 2, P.metalL);
  }

  function oldTrafo(x, base) {
    rect(x, base - 14, 16, 13, P.trafo); rect(x, base - 14, 16, 1, P.trafoL);
    for (let k = 0; k < 5; k++) rect(x + 1 + k * 3, base - 12, 1, 9, P.trafoD);
    [3, 8, 13].forEach((dx) => rect(x + dx, base - 17, 1, 3, P.concL));
    rect(x + 2, base - 4, 3, 1, P.rust); rect(x + 10, base - 9, 2, 1, P.rust);
    rect(x - 1, base - 1, 18, 1, P.rustD);
  }

  function barrel(x, base, tipped) {
    if (tipped) {
      rect(x, base - 5, 9, 5, P.barrel); rect(x, base - 5, 9, 1, P.barrelL); rect(x + 3, base - 5, 1, 5, P.barrelD); rect(x + 6, base - 5, 1, 5, P.barrelD);
      rect(x + 9, base - 3, 3, 1, P.dirtD);                     // skvrna
      return;
    }
    rect(x, base - 9, 6, 9, P.barrel); rect(x, base - 9, 6, 1, P.barrelL);
    rect(x, base - 6, 6, 1, P.barrelD); rect(x, base - 3, 6, 1, P.barrelD);
    px(x + 2, base - 5, P.hazard); px(x + 3, base - 5, P.hazard); px(x + 2, base - 4, P.hazard); px(x + 3, base - 4, P.hazard);
  }

  function fence(y0, t) {
    for (let x = 0; x < W; x += 12) { rect(x, y0 - 14, 1, 14, P.fence); px(x - 1, y0 - 15, P.fence); px(x + 1, y0 - 15, P.fence); }
    for (let x = 0; x < W; x++) {
      if ((x + y0) % 3 === 0) for (let y = 0; y < 12; y += 3) { px(x, y0 - 12 + y + (x % 2), P.fenceD); }
      if (x % 4 === 0) px(x, y0 - 15 - (x % 8 === 0 ? 1 : 0), P.metalL);   // ostnatý drát
    }
    rect(0, y0 - 13, W, 1, P.fence); rect(0, y0 - 2, W, 1, P.fence);
  }

  function crane(x, base, t) {
    // pásový jeřáb s magnetem; rameno se pomalu otáčí tam a zpět
    rect(x - 12, base - 6, 26, 6, P.tire);
    for (let k = 0; k < 6; k++) rect(x - 11 + k * 4, base - 4, 2, 2, P.tireL);
    rect(x - 9, base - 15, 20, 9, P.crane); rect(x - 9, base - 15, 20, 1, P.cab);
    rect(x + 3, base - 22, 8, 7, P.cab); rect(x + 5, base - 20, 5, 4, P.glass);
    rect(x - 9, base - 9, 20, 1, P.craneD);
    const a = reduce ? 0 : Math.sin(t * 0.25) * 0.35;
    const L = 52, bx = x - 4, by = base - 16;
    const ex = bx - Math.cos(0.95 + a) * L, ey = by - Math.sin(0.95 + a) * L;
    line(bx, by, ex, ey, P.craneD); line(bx + 1, by, ex + 1, ey, P.crane); line(bx + 2, by + 1, ex + 1, ey + 1, P.crane);
    for (let k = 1; k < 10; k++) { const u = k / 10; px(bx + (ex - bx) * u, by + (ey - by) * u - 1, P.craneD); }
    // lano a magnet, magnet se zvedá a spouští
    const drop = 14 + (reduce ? 0 : Math.round((Math.sin(t * 0.5) + 1) * 7));
    line(ex, ey, ex, ey + drop, P.cable);
    const my = ey + drop;
    rect(ex - 5, my, 11, 3, P.metalD); rect(ex - 5, my, 11, 1, P.metalL); rect(ex - 4, my + 3, 9, 1, P.metalD);
    // přichycený šrot
    if (drop < 22 || reduce) { rect(ex - 4, my + 4, 3, 2, P.rust); rect(ex, my + 4, 4, 1, P.metal); px(ex + 2, my + 5, P.junk[1]); }
    return [ex, my];
  }

  function cloud(cx, cy, w) {
    [[0, 0, w, 4], [3, -3, w - 8, 3], [w * 0.35, -6, w * 0.35, 3]].forEach(([dx, dy, ww, hh]) => rect(cx + dx, cy + dy, ww, hh, P.cloud));
    rect(cx + 1, cy + 3, w - 2, 1, P.cloudD);
  }

  function birds(t, top) {
    for (let i = 0; i < 5; i++) {
      const cx = 150 + Math.cos(t * 0.35 + i * 1.3) * (40 + i * 9), cy = top + Math.sin(t * 0.5 + i) * 6 + i * 3;
      const flap = reduce ? 0 : Math.floor(t * 4 + i) % 2;
      px(cx, cy, P.bird); px(cx - 1, cy - flap, P.bird); px(cx + 1, cy - flap, P.bird); px(cx - 2, cy - 1 + flap, P.bird); px(cx + 2, cy - 1 + flap, P.bird);
    }
  }

  function frame(now) {
    const t = now / 1000;
    ctx.setTransform(1, 0, 0, 1, -OX, 0);
    const ground = Math.round(H * 0.78);
    // nebe
    const n = P.sky.length, bh = ground / n;
    for (let i = 0; i < n; i++) {
      rect(0, i * bh, W, bh + 1, P.sky[i]);
      if (i < n - 1) for (let x = i % 2; x < W; x += 2) px(x, Math.round((i + 1) * bh) - 1, P.sky[i + 1]);
    }
    if (DAY) {
      const sx0 = 262, sy0 = Math.round(H * 0.12);
      for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const d = x * x + y * y; if (d <= 81) px(sx0 + x, sy0 + y, d > 56 ? P.sunD : P.sun); }
      [[20, 0.10, 34], [130, 0.18, 26], [210, 0.28, 40]].forEach(([x0, yf, w], k) => {
        const x = ((x0 + (reduce ? 0 : t * (1.2 + k * 0.5))) % (W + 60)) - 50;
        cloud(Math.round(x), Math.round(ground * yf + 8), w);
      });
    } else {
      for (let i = 0; i < 80; i++) {
        const sx = hash(i, 3) % W, sy = hash(i, 5) % Math.round(ground * 0.5);
        const tw = reduce ? 1 : (Math.sin(t * (0.6 + (i % 5) * 0.3) + i) > -0.2 ? 1 : 0);
        px(sx, sy, tw ? (i % 4 ? P.starD : P.star) : P.sky[0]);
      }
      const mx = 52, my = Math.round(H * 0.11);
      for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
        const d = x * x + y * y, d2 = (x - 4) * (x - 4) + (y + 2) * (y + 2);
        if (d <= 64 && d2 > 52) px(mx + x, my + y, d > 46 ? P.moonD : P.moon);
      }
    }
    // vzdálené kopce
    for (let x = 0; x < W; x++) {
      const h = 10 + Math.round(6 * Math.sin(x * 0.03) + 4 * Math.sin(x * 0.071 + 1));
      rect(x, ground - 30 - h, 1, h + 30, x % 2 ? P.hill : P.hillL);
    }
    birds(t, Math.round(ground * 0.35));
    // velké hromady skládky
    heap(70, ground - 8, 62, 46, 11);
    heap(250, ground - 8, 70, 40, 23);
    heap(165, ground - 8, 34, 22, 37);
    // prach nad hromadou
    ctx.fillStyle = P.dust;
    for (let i = 0; i < 6; i++) {
      const dy = reduce ? i * 4 : ((t * 3 + i * 7) % 30);
      ctx.fillRect(240 + Math.sin(t * 0.4 + i) * 6 - i, ground - 52 - dy, 6 + i, 3);
    }
    fence(ground - 4, t);
    // terén – udusaná hlína se štěrkem a stopami pásů
    rect(0, ground - 4, W, H - ground + 4, P.dirt);
    for (let y = ground - 4; y < H; y++) for (let x = (y % 3); x < W; x += 3 + (hash(x, y) % 4)) px(x, y, hash(x, y) % 3 ? P.dirtL : P.gravel);
    for (let x = 0; x < W; x += 3) { px(x, ground + 14, P.dirtD); px(x + 1, ground + 18, P.dirtD); }
    // jeřáb a předměty
    crane(150, ground + 6, t);
    poleStack(4, ground + 8);
    cableDrum(78, ground + 10, 8);
    cableDrum(94, ground + 9, 6);
    oldTrafo(196, ground + 9);
    barrel(216, ground + 9, false); barrel(223, ground + 9, false); barrel(230, ground + 10, true);
    // kontejnery na třídění: kovy, plasty, sklo/keramika, nebezpečný, beton
    const ky = Math.min(H - 2, ground + 30);
    skip(8, ky, P.skip.yellow, [P.metal, P.metalL, P.rust]);
    skip(70, ky, P.skip.blue, P.junk);
    skip(132, ky, P.skip.green, [P.concL, '#a8e0ff', P.metalL]);
    skip(194, ky, P.skip.red, [P.barrel, P.tire, P.wood]);
    skip(256, ky, P.skip.grey, [P.conc, P.concD, P.concL]);
    // noční osvětlení dvora
    if (!DAY) [[118, ground - 2], [298, ground - 2]].forEach(([x, y]) => {
      rect(x, y - 26, 1, 26, P.fence); rect(x - 3, y - 26, 4, 1, P.fence); rect(x - 4, y - 25, 3, 1, P.lampHead);
      ctx.fillStyle = P.light; for (let r = 0; r < 22; r++) ctx.fillRect(x - 3 - r * 0.7, y - 24 + r, 1 + r * 1.4, 1);
    });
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
