#!/usr/bin/env node
// TV Stream – streamování obrazu a zvuku z PC do televize přes domácí síť (WebRTC).
// Bez závislostí: stačí Node.js 18+.  Spuštění:  node server.js   [--port 8080] [--no-open]
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { exec } = require('child_process');

const args = process.argv.slice(2);
const argPort = args.indexOf('--port');
const PORT = Number(argPort >= 0 ? args[argPort + 1] : process.env.PORT) || 8080;
const NO_OPEN = args.includes('--no-open');
const PUBLIC = path.join(__dirname, 'public');

let sender = null;            // { id, res }
const tvs = new Map();        // id -> { id, res, name, ip, localIp }

// ---------- pomocné funkce ----------
const cleanIp = (ip) => String(ip || '').replace(/^::ffff:/, '');
const isLoopback = (req) => {
  const ip = cleanIp(req.socket.remoteAddress);
  return ip === '127.0.0.1' || ip === '::1';
};

function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) {
        out.push({ name, address: a.address });
      }
    }
  }
  // Wi-Fi / Ethernet napřed, virtuální adaptéry (VirtualBox, WSL, VPN…) na konec
  const virt = /virtual|vbox|vmware|wsl|hyper-v|vethernet|docker|br-|tun|tap|zerotier|tailscale/i;
  return out.sort((a, b) => virt.test(a.name) - virt.test(b.name));
}

function sse(res, msg) {
  if (res && !res.writableEnded) res.write(`data: ${JSON.stringify(msg)}\n\n`);
}

// Chrome skrývá místní IP adresy za náhodná jména "xxxx.local" (mDNS).
// Televize je často neumí přeložit, proto je server nahradí skutečnou adresou.
const MDNS = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.local/gi;
function rewriteMdns(data, ip) {
  if (!ip || !data) return data;
  const copy = JSON.parse(JSON.stringify(data));
  if (copy.candidate && typeof copy.candidate.candidate === 'string') {
    copy.candidate.candidate = copy.candidate.candidate.replace(MDNS, ip);
  }
  if (copy.sdp && typeof copy.sdp.sdp === 'string') {
    copy.sdp.sdp = copy.sdp.sdp.replace(MDNS, ip);
  }
  return copy;
}

function readBuffer(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function readBody(req, limit = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendFile(res, file, type) {
  fs.readFile(path.join(PUBLIC, file), (err, buf) => {
    if (err) { res.writeHead(404); res.end('Nenalezeno'); return; }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(buf);
  });
}

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function tvInfo(tv) {
  return { id: tv.id, name: tv.name, ip: tv.ip, caps: tv.caps, legacy: tv.legacy, rtc: tv.rtc };
}

// ---------- SSE (server -> prohlížeč) ----------
function openEvents(req, res, url) {
  const role = url.searchParams.get('role');
  if (role === 'sender' && !isLoopback(req)) {
    res.writeHead(403); res.end('Vysílat lze jen z tohoto počítače (http://localhost).'); return;
  }
  if (role !== 'sender' && role !== 'tv') { res.writeHead(400); res.end(); return; }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 2000\n\n');
  req.socket.setKeepAlive(true);
  req.socket.setNoDelay(true);

  const id = crypto.randomUUID();
  const ping = setInterval(() => res.write(': ping\n\n'), 15000);

  if (role === 'sender') {
    if (sender) { sse(sender.res, { type: 'replaced' }); sender.res.end(); }
    sender = { id, res };
    sse(res, { type: 'hello', id, tvs: [...tvs.values()].map(tvInfo), lan: lanAddresses(), port: PORT });
    for (const tv of tvs.values()) sse(tv.res, { type: 'sender-online' });
    log('Vysílač (počítač) připojen');
  } else {
    const name = String(url.searchParams.get('name') || 'Televize').slice(0, 60);
    // caps = formáty, které televize umí přehrát vestavěným přehrávačem (kompatibilní režim)
    const caps = String(url.searchParams.get('caps') || '').split(',').filter(Boolean).map(Number)
      .filter((n) => Number.isInteger(n) && n >= 0 && n < 16);
    const legacy = url.searchParams.get('legacy') === '1';
    const rtc = url.searchParams.get('rtc') !== '0';
    const tv = { id, res, name, ip: cleanIp(req.socket.remoteAddress), localIp: cleanIp(req.socket.localAddress),
      caps, legacy, rtc, media: null, waiters: [] };
    tvs.set(id, tv);
    sse(res, { type: 'hello', id, senderOnline: !!sender });
    if (sender) sse(sender.res, { type: 'tv-joined', tv: tvInfo(tv) });
    log(`Televize připojena: ${tv.name} (${tv.ip})`);
  }

  req.on('close', () => {
    clearInterval(ping);
    if (role === 'sender') {
      if (sender && sender.id === id) {
        sender = null;
        for (const tv of tvs.values()) sse(tv.res, { type: 'sender-offline' });
        log('Vysílač odpojen');
      }
    } else if (tvs.has(id)) {
      const tv = tvs.get(id);
      tvs.delete(id);
      tv.media = null;
      tv.waiters.forEach((w) => w.cancel());
      if (sender) sse(sender.res, { type: 'tv-left', id });
      log(`Televize odpojena: ${tv.name} (${tv.ip})`);
    }
  });
}

// ---------- signalizace (prohlížeč -> server -> druhá strana) ----------
async function handleSignal(req, res) {
  let msg;
  try { msg = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: 'bad json' }); }
  const { from, to, data } = msg || {};

  if (sender && from === sender.id) {
    const tv = tvs.get(to);
    if (!tv) return json(res, 404, { error: 'tv gone' });
    // kandidáti počítače: .local -> adresa, přes kterou se k serveru připojila televize
    sse(tv.res, { type: 'signal', data: rewriteMdns(data, tv.localIp) });
    return json(res, 200, { ok: true });
  }
  const tv = tvs.get(from);
  if (tv) {
    if (!sender) return json(res, 409, { error: 'no sender' });
    sse(sender.res, { type: 'signal', from: tv.id, data: rewriteMdns(data, tv.ip) });
    return json(res, 200, { ok: true });
  }
  return json(res, 403, { error: 'unknown peer' });
}

// ---------- kompatibilní režim: video po kouscích přes HTTP ----------
// Počítač nahrává obrazovku do běžného formátu videa (MP4/WebM) a posílá kousky sem,
// televize si je stahuje a přehrává vestavěným (hardwarovým) přehrávačem.
const MAX_CHUNKS = 400;   // ~100 s při kouscích po 250 ms; víc znamená, že televize nestíhá

async function handleMediaPost(req, res, url) {
  if (!isLoopback(req)) { res.writeHead(403); return res.end(); }
  let buf;
  try { buf = await readBuffer(req, 32 * 1024 * 1024); } catch { res.writeHead(413); return res.end(); }
  const from = url.searchParams.get('from');
  const session = Number(url.searchParams.get('session'));
  const seq = Number(url.searchParams.get('seq'));
  if (!sender || from !== sender.id) return json(res, 403, { error: 'not sender' });
  const tv = tvs.get(url.searchParams.get('to'));
  if (!tv) return json(res, 404, { error: 'tv gone' });
  if (!Number.isInteger(seq) || seq < 0) return json(res, 400, { error: 'bad seq' });

  if (!tv.media || tv.media.session !== session) {
    if (tv.media && session < tv.media.session) return json(res, 409, { error: 'old session' });
    tv.media = { session, chunks: new Map() };
  }
  const m = tv.media;
  m.chunks.set(seq, buf);
  if (m.chunks.size > MAX_CHUNKS) m.chunks.delete(Math.min(...m.chunks.keys()));
  tv.waiters = tv.waiters.filter((w) => !w.check());
  json(res, 200, { ok: true });
}

function handleMediaGet(req, res, url) {
  const tv = tvs.get(url.searchParams.get('id'));
  if (!tv) { res.writeHead(404); return res.end(); }
  const session = Number(url.searchParams.get('session'));
  const seq = Number(url.searchParams.get('seq'));

  const check = () => {
    const m = tv.media;
    if (m && m.session === session) {
      const buf = m.chunks.get(seq);
      if (buf) {
        for (const k of m.chunks.keys()) if (k < seq) m.chunks.delete(k);   // stažené kousky už nejsou potřeba
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': buf.length, 'Cache-Control': 'no-store' });
        res.end(buf);
        return true;
      }
      if (m.chunks.size && seq < Math.min(...m.chunks.keys())) { res.writeHead(410); res.end(); return true; }  // televize zaostala
    } else if (m && m.session > session) { res.writeHead(410); res.end(); return true; }                        // nové vysílání
    return false;
  };
  if (check()) return;

  const w = {
    check: () => { if (!check()) return false; clearTimeout(w.timer); return true; },
    cancel: () => { clearTimeout(w.timer); if (!res.writableEnded) { res.writeHead(204); res.end(); } },
  };
  w.timer = setTimeout(() => { tv.waiters = tv.waiters.filter((x) => x !== w); w.cancel(); }, 15000);
  tv.waiters.push(w);
  req.on('close', () => { clearTimeout(w.timer); tv.waiters = tv.waiters.filter((x) => x !== w); });
}

// ---------- HTTP ----------
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  if (req.method === 'GET' && p === '/') {
    // Na tomto počítači se otevře vysílač, na televizi (jiné zařízení) přijímač.
    return sendFile(res, isLoopback(req) ? 'sender.html' : 'tv.html', 'text/html; charset=utf-8');
  }
  if (req.method === 'GET' && (p === '/tv' || p === '/tv.html')) return sendFile(res, 'tv.html', 'text/html; charset=utf-8');
  if (req.method === 'GET' && (p === '/send' || p === '/sender.html')) {
    if (!isLoopback(req)) { res.writeHead(302, { Location: '/tv' }); return res.end(); }
    return sendFile(res, 'sender.html', 'text/html; charset=utf-8');
  }
  if (req.method === 'GET' && p === '/events') return openEvents(req, res, url);
  if (req.method === 'POST' && p === '/signal') return handleSignal(req, res);
  if (req.method === 'POST' && p === '/media') return handleMediaPost(req, res, url);
  if (req.method === 'GET' && p === '/media') return handleMediaGet(req, res, url);
  if (req.method === 'GET' && p === '/favicon.ico') { res.writeHead(204); return res.end(); }

  res.writeHead(404); res.end('Nenalezeno');
});

function log(text) {
  const t = new Date().toLocaleTimeString('cs-CZ');
  console.log(`[${t}] ${text}`);
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\nPort ${PORT} je obsazený. Možná už TV Stream běží, nebo spusť:  node server.js --port 8090\n`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  const lan = lanAddresses();
  console.log('\n  ==============================================');
  console.log('   TV Stream běží');
  console.log('  ==============================================');
  console.log(`   Na tomto PC otevři:   http://localhost:${PORT}`);
  if (lan.length) {
    console.log('   Na televizi otevři:   ' + lan.map((a) => `http://${a.address}:${PORT}`).join('\n                         '));
  } else {
    console.log('   (Počítač není připojen k síti – televize se nepřipojí.)');
  }
  console.log('\n   Ukončení: Ctrl+C\n');

  if (!NO_OPEN) {
    const u = `http://localhost:${PORT}`;
    const cmd = process.platform === 'win32' ? `start "" "${u}"` : process.platform === 'darwin' ? `open "${u}"` : `xdg-open "${u}"`;
    exec(cmd, () => {});
  }
});
