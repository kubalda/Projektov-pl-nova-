/*
 * scene-dilna.js – pixel-art dílna elektro (pozadí stránky Trafostanice).
 * Stejný princip jako scene-night.js: kreslí se v nízkém rozlišení (šířka 320 px),
 * CSS obraz zvětší bez vyhlazení. Den 7–19 h, jinak noc (?scene=day|night vynutí režim).
 * Animace: jiskry od pájky, blikající dioda měřáku, hvězdy v okně, v noci světlo lamp.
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
    ceil: '#0a0d20', beam: '#2a2030', beamD: '#1a1420',
    wall: '#1a2042', wallL: '#222a52', wallD: '#141936',
    sky: ['#070b1d', '#0b1026', '#10163a', '#171d48'], star: '#e9ecff', moon: '#f4efcf',
    frame: '#3a2f2a', frameL: '#5a4a3c', sill: '#4a3d33',
    peg: '#5a4630', pegD: '#3d2f20', pegH: '#2a1f14',
    steel: '#8e94a8', steelD: '#5d6378', steelL: '#c2c8d8', red: '#d94848', redD: '#7a1c22',
    yellow: '#f2c14e', yellowD: '#b8861f', blue: '#4a7fd0', green: '#46c25a', orange: '#f2873b',
    wood: '#6b4a2c', woodL: '#8a6238', woodD: '#4a321d',
    trafo: '#6f8a78', trafoD: '#4b6253', trafoL: '#93ad9b', ins: '#d8dde6', insD: '#9aa3b8',
    box: '#7a5a3a', boxL: '#9a7650', boxD: '#553c25', paper: '#d8d0b8', print: '#2d5fa8',
    floor: '#1c1f33', floorL: '#262a44', floorD: '#14162a', hz1: '#f2c14e', hz2: '#1a1a1a',
    cable: '#2a2b2e', cableO: '#e0702c', lampC: '#2a2d3c', bulb: '#ffe3a3', glow: 'rgba(255,214,120,0.10)', glow2: 'rgba(255,214,120,0.06)',
    shadow: 'rgba(0,0,0,0.25)'
  };
  const PD = Object.assign({}, PN, {
    ceil: '#4a6a9a', beam: '#7a5a3e', beamD: '#5a4230',
    wall: '#9bb7dc', wallL: '#aec6e6', wallD: '#86a3cb',
    sky: ['#3d9cf0', '#4fa9f5', '#63b6f8', '#7bc4fa'], sun: '#fff3b0', cloud: '#ffffff',
    frame: '#e9e2d0', frameL: '#ffffff', sill: '#d2c8b0',
    peg: '#c79a62', pegD: '#a67b47', pegH: '#7d5a32',
    floor: '#8f96a6', floorL: '#a2a9b8', floorD: '#7a8192',
    wood: '#9a6a3a', woodL: '#b8854c', woodD: '#74502b',
    box: '#b88a55', boxL: '#d2a670', boxD: '#8f6a3e',
    lampC: '#4a4f62', shadow: 'rgba(20,30,60,0.18)'
  });
  const P = DAY ? PD : PN;
  const hash = (x, y) => (((x * 73856093) ^ (y * 19349663) ^ 0x2f6b3c1d) >>> 0);
  const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, 1, 1); };
  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const line = (x0, y0, x1, y1, c, sag) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) * 2;
    for (let k = 0; k <= n; k++) { const u = k / n; px(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + (sag || 0) * 4 * u * (1 - u), c); }
  };
  const disc = (cx, cy, r, c) => { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); rect(cx - w, cy + y, 2 * w + 1, 1, c); } };

  function resize() {
    const vw = window.innerWidth || 800, vh = window.innerHeight || 600;
    CW = vw / vh < 1 ? 200 : W;
    OX = Math.round((W - CW) / 2);
    H = Math.max(170, Math.round(CW * vh / vw));
    cv.width = CW; cv.height = H;
  }

  // okno s výhledem na vedení
  function windowView(x, y, w, h, t) {
    for (let i = 0; i < h; i++) rect(x, y + i, w, 1, P.sky[Math.min(P.sky.length - 1, (i * P.sky.length / h) | 0)]);
    if (DAY) {
      disc(x + w - 10, y + 9, 4, P.sun);
      [[x + 6, y + 14], [x + 22, y + 8]].forEach(([cx, cy]) => { rect(cx, cy, 10, 3, P.cloud); rect(cx + 2, cy - 2, 6, 2, P.cloud); });
    } else {
      disc(x + w - 9, y + 8, 3, P.moon); rect(x + w - 8, y + 6, 2, 2, P.sky[1]);
      for (let k = 0; k < 14; k++) { const sx = x + 2 + hash(k, 3) % (w - 4), sy = y + 2 + hash(k, 7) % (h - 16); if (reduce || (hash(k, (t / 900) | 0) % 5)) px(sx, sy, P.star); }
    }
    // silueta sloupu a vedení venku
    const g = y + h - 6;
    rect(x, g, w, 6, DAY ? '#6fbf8e' : '#10142c');
    rect(x + 14, y + 12, 2, h - 18, DAY ? '#8a8e98' : '#2a3050');
    rect(x + 8, y + 14, 14, 1, DAY ? '#5a6072' : '#2a3050');
    [-6, 0, 6].forEach(d => line(x, y + 17 + d * .2, x + w, y + 19 + d * .2, DAY ? '#40475a' : '#2c3566', 3));
    // rám a parapet
    rect(x - 2, y - 2, w + 4, 2, P.frame); rect(x - 2, y + h, w + 4, 2, P.frame);
    rect(x - 2, y, 2, h, P.frame); rect(x + w, y, 2, h, P.frame);
    rect(x + (w >> 1) - 1, y, 2, h, P.frame); rect(x, y + (h >> 1) - 1, w, 2, P.frame);
    rect(x - 4, y + h + 2, w + 8, 3, P.sill);
    // květináč na parapetu
    rect(x + 4, y + h - 3, 5, 5, P.orange); rect(x + 5, y + h - 7, 1, 4, P.green); rect(x + 7, y + h - 8, 1, 5, P.green); px(x + 4, y + h - 6, P.green);
  }

  // děrovaná deska s nářadím
  function pegboard(x, y, w, h, t) {
    rect(x, y, w, h, P.peg); rect(x, y, w, 1, P.pegD); rect(x, y + h - 1, w, 1, P.pegD); rect(x, y, 1, h, P.pegD); rect(x + w - 1, y, 1, h, P.pegD);
    for (let yy = y + 3; yy < y + h - 2; yy += 4) for (let xx = x + 3; xx < x + w - 2; xx += 4) px(xx, yy, P.pegH);
    // klíč
    rect(x + 6, y + 6, 2, 20, P.steel); rect(x + 4, y + 4, 6, 3, P.steel); px(x + 6, y + 4, P.peg); px(x + 7, y + 4, P.peg); rect(x + 5, y + 25, 4, 3, P.steel);
    // kladivo
    rect(x + 15, y + 8, 2, 18, P.woodL); rect(x + 12, y + 5, 8, 4, P.steelD); rect(x + 12, y + 5, 8, 1, P.steelL);
    // kleště (červené rukojeti)
    line(x + 25, y + 6, x + 23, y + 26, P.red); line(x + 27, y + 6, x + 29, y + 26, P.red); rect(x + 24, y + 4, 4, 4, P.steel);
    // šroubováky
    [[x + 35, P.yellow], [x + 39, P.red], [x + 43, P.blue], [x + 47, P.green]].forEach(([sx, c]) => { rect(sx, y + 5, 2, 7, c); rect(sx, y + 12, 1, 9, P.steelL); });
    // smotek vodiče
    disc(x + 59, y + 14, 6, P.cableO); disc(x + 59, y + 14, 3, P.peg); px(x + 59, y + 8, P.redD); line(x + 59, y + 20, x + 61, y + 27, P.cableO);
    // měřák s diodou
    rect(x + 68, y + 6, 10, 16, P.yellow); rect(x + 69, y + 7, 8, 5, '#9ec8a0'); rect(x + 70, y + 8, 4, 1, '#2a3a2a');
    disc(x + 73, y + 16, 2, P.hz2); px(x + 73, y + 15, P.steelL);
    const on = reduce ? true : ((t / 600) | 0) % 2 === 0;
    px(x + 76, y + 20, on ? '#ff4b4b' : P.redD);
    line(x + 70, y + 22, x + 68, y + 30, P.red); line(x + 75, y + 22, x + 78, y + 30, P.hz2);
    // výstražná značka blesk
    const sx = x + w - 13, sy = y + h - 13;
    for (let i = 0; i < 10; i++) rect(sx + 5 - (i >> 1), sy + i, i + 1, 1, P.yellow);
    rect(sx, sy + 10, 11, 1, P.yellowD);
    line(sx + 6, sy + 3, sx + 4, sy + 6, P.hz2); line(sx + 4, sy + 6, sx + 6, sy + 6, P.hz2); line(sx + 6, sy + 6, sx + 5, sy + 9, P.hz2);
  }

  // police s materiálem
  function shelves(x, y, w) {
    [y + 18, y + 40].forEach(sy => { rect(x, sy, w, 2, P.woodL); rect(x, sy + 2, w, 1, P.woodD); rect(x + 3, sy + 3, 2, 3, P.steelD); rect(x + w - 5, sy + 3, 2, 3, P.steelD); });
    // horní: izolátory, krabice, pojistkové patrony
    for (let k = 0; k < 3; k++) { const ix = x + 4 + k * 7; for (let s = 0; s < 4; s++) rect(ix - (s % 2), y + 6 + s * 3, 4 + (s % 2) * 2, 2, s % 2 ? P.ins : P.insD); rect(ix + 1, y + 4, 2, 2, P.steel); }
    rect(x + 26, y + 6, 14, 12, P.box); rect(x + 26, y + 6, 14, 2, P.boxL); rect(x + 31, y + 10, 4, 3, P.paper);
    rect(x + 42, y + 10, 12, 8, P.boxD); rect(x + 42, y + 10, 12, 1, P.boxL);
    for (let k = 0; k < 4; k++) { rect(x + 57 + k * 5, y + 9, 3, 9, '#f3f3ef'); rect(x + 57 + k * 5, y + 9, 3, 1, P.steelL); rect(x + 57 + k * 5, y + 17, 3, 1, P.steelL); }
    // dolní: cívky kabelu, segregátory
    disc(x + 10, y + 32, 7, P.woodD); disc(x + 10, y + 32, 5, P.cable); disc(x + 10, y + 32, 2, P.woodL);
    disc(x + 27, y + 34, 5, P.woodD); disc(x + 27, y + 34, 3, P.cableO); px(x + 27, y + 34, P.woodL);
    [P.blue, P.red, P.green, P.yellow, P.blue].forEach((c, k) => { rect(x + 38 + k * 5, y + 26, 4, 14, c); rect(x + 39 + k * 5, y + 30, 2, 3, P.paper); });
  }

  // pracovní stůl
  function workbench(x, top, w, floor, t) {
    rect(x, top, w, 4, P.woodL); rect(x, top + 4, w, 1, P.woodD);
    rect(x + 3, top + 5, 4, floor - top - 5, P.woodD); rect(x + w - 7, top + 5, 4, floor - top - 5, P.woodD);
    rect(x + 3, floor - 8, w - 6, 2, P.woodD);
    rect(x + w - 40, top + 5, 30, 10, P.wood); rect(x + w - 40, top + 5, 30, 1, P.woodD); rect(x + w - 28, top + 9, 6, 2, P.steelL);
    // svěrák
    rect(x + 6, top - 6, 12, 6, P.steelD); rect(x + 6, top - 6, 12, 1, P.steelL); rect(x + 11, top - 9, 2, 3, P.steel); rect(x + 18, top - 4, 5, 1, P.steel);
    // rozložený výkres
    rect(x + 26, top - 1, 26, 1, P.paper); rect(x + 27, top - 2, 24, 1, P.paper);
    rect(x + 30, top - 2, 1, 1, P.print); rect(x + 34, top - 2, 8, 1, P.print); rect(x + 46, top - 1, 3, 1, P.print);
    // model trafa se třemi průchodkami
    const mx = x + 58, my = top - 14;
    rect(mx, my, 18, 14, P.trafo); rect(mx, my, 18, 1, P.trafoL); rect(mx + 17, my, 1, 14, P.trafoD);
    for (let k = 0; k < 4; k++) rect(mx + 2 + k * 4, my + 3, 2, 10, P.trafoD);
    [3, 8, 13].forEach(d => { rect(mx + d, my - 5, 2, 5, P.ins); px(mx + d, my - 6, P.steel); });
    // pájecí stanice a jiskry
    const sx = x + 84, sy = top - 8;
    rect(sx, sy, 14, 8, P.hz2); rect(sx + 1, sy + 1, 6, 3, P.orange); px(sx + 10, sy + 2, '#ff4b4b');
    line(sx + 14, sy + 2, sx + 22, sy - 4, P.steelD); line(sx + 22, sy - 4, sx + 26, sy - 1, P.steelL);
    if (!reduce) for (let k = 0; k < 6; k++) { const h = hash(k, (t / 140) | 0); if (h % 3 === 0) px(sx + 25 + (h % 7) - 3, sy - 2 - (h >> 4) % 5, h % 2 ? P.yellow : P.orange); }
    // hrnek
    rect(x + w - 16, top - 6, 6, 6, P.paper); rect(x + w - 10, top - 4, 2, 3, P.paper); rect(x + w - 15, top - 5, 4, 1, P.woodD);
  }

  // velký transformátor na paletě
  function bigTrafo(x, floor) {
    rect(x, floor - 4, 46, 4, P.woodL); rect(x + 2, floor - 1, 6, 1, P.woodD); rect(x + 20, floor - 1, 6, 1, P.woodD); rect(x + 38, floor - 1, 6, 1, P.woodD);
    const y = floor - 4 - 34;
    rect(x + 6, y, 34, 34, P.trafo); rect(x + 6, y, 34, 2, P.trafoL); rect(x + 39, y, 1, 34, P.trafoD);
    for (let k = 0; k < 8; k++) rect(x + 8 + k * 4, y + 5, 2, 26, P.trafoD);
    rect(x, y + 6, 6, 24, P.trafoD); rect(x + 40, y + 6, 6, 24, P.trafoD);
    rect(x + 4, y - 2, 38, 2, P.trafoL);
    [11, 22, 33].forEach(d => { for (let s = 0; s < 4; s++) rect(x + d - (s % 2), y - 4 - s * 3, 3 + (s % 2) * 2, 2, s % 2 ? P.ins : P.insD); rect(x + d, y - 15, 3, 2, P.steel); });
    [9, 16, 23, 30].forEach(d => { rect(x + d + 4, y - 5, 2, 3, P.insD); });
    // štítek a výstražná značka
    rect(x + 14, y + 12, 10, 6, P.steelL); rect(x + 15, y + 14, 8, 1, P.steelD);
    for (let i = 0; i < 8; i++) rect(x + 30 - (i >> 1), y + 11 + i, i + 1, 1, P.yellow);
  }

  // kabelový buben
  function drum(cx, floor) {
    const r = 15, cy = floor - r;
    disc(cx, cy, r, P.woodD); disc(cx, cy, r - 2, P.wood); disc(cx, cy, r - 5, P.cable); disc(cx, cy, 4, P.woodL); disc(cx, cy, 2, P.woodD);
    for (let a = 0; a < 6; a++) { const an = a * Math.PI / 3; px(cx + Math.cos(an) * (r - 1), cy + Math.sin(an) * (r - 1), P.woodL); }
    line(cx + r - 5, cy + 3, cx + r + 10, floor - 1, P.cable);
    rect(cx - r, floor - 2, 2 * r, 2, P.shadow);
  }

  function ladder(x, floor, top) {
    line(x, floor, x + 8, top, P.steelL); line(x + 8, floor, x + 16, top, P.steelL);
    for (let k = 1; k < 8; k++) { const u = k / 8; line(x + 8 * u, floor + (top - floor) * u, x + 8 + 8 * u, floor + (top - floor) * u, P.steel); }
  }

  function lamp(x, h, on) {
    rect(x, 8, 1, h, P.lampC);
    const y = 8 + h;
    rect(x - 5, y, 11, 2, P.lampC); rect(x - 7, y + 2, 15, 2, P.lampC);
    rect(x - 2, y + 4, 5, 2, on ? P.bulb : P.steelL);
    if (on) {
      for (let k = 0; k < 40; k++) { const w = 8 + k * 1.3; ctx.fillStyle = k < 18 ? P.glow : P.glow2; ctx.fillRect(x - w / 2, y + 6 + k * 2, w, 2); }
    }
  }

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, -OX, 0);
    const floor = H - 22;
    // zeď z prken
    rect(0, 0, W, floor, P.wall);
    for (let y = 12; y < floor; y += 10) { rect(0, y, W, 1, P.wallD); for (let x = (y % 20 ? 0 : 23); x < W; x += 46) rect(x, y + 1, 1, 9, P.wallD); }
    for (let y = 13; y < floor; y += 10) rect(0, y, W, 1, P.wallL);
    // strop s trámy
    rect(0, 0, W, 8, P.ceil);
    for (let x = 6; x < W; x += 64) { rect(x, 0, 10, 10, P.beam); rect(x, 9, 10, 1, P.beamD); }
    // podlaha s výstražným pruhem
    rect(0, floor, W, H - floor, P.floor);
    for (let x = 0; x < W; x += 24) rect(x, floor + 3, 1, H - floor, P.floorD);
    for (let y = floor + 10; y < H; y += 10) rect(0, y, W, 1, P.floorD);
    rect(0, floor, W, 1, P.floorL);
    for (let x = 0; x < W; x += 8) { rect(x, floor + 1, 4, 2, P.hz1); rect(x + 4, floor + 1, 4, 2, P.hz2); }
    // obsah dílny – výška podle místa nad podlahou
    const top = Math.max(26, floor - 128);
    windowView(18, top + 10, 46, 42, t);
    pegboard(92, top + 8, 96, 54, t);
    shelves(204, top + 2, 92);
    ladder(68, floor, floor - 62);
    drum(36, floor);
    workbench(96, floor - 30, 126, floor, t);
    bigTrafo(256, floor);
    // lampy
    const lh = Math.max(6, top - 14);
    lamp(142, lh, !DAY); lamp(262, lh, !DAY);
    // v noci ztmavit okraje
    if (!DAY) { ctx.fillStyle = 'rgba(4,6,18,0.25)'; ctx.fillRect(0, 0, 40, H); ctx.fillRect(W - 30, 0, 30, H); }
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
