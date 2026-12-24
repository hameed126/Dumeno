// قفلة بالشيش - سيرفر اللعبة: يعرض الصفحة ويدير غرف اللعب أونلاين عبر WebSocket
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const PUB = __dirname;
const FILES = new Set(['/index.html', '/online.js']);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (url === '/') url = '/index.html';
  if (!FILES.has(url)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('غير موجود'); }
  const file = path.normalize(path.join(PUB, url));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('غير موجود'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// rooms: name -> Map(clientId -> { ws, p })
const rooms = new Map();
const ROOM_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
const ID_RE = /^[a-z0-9]{8,32}$/;

function broadcast(name) {
  const r = rooms.get(name);
  if (!r) return;
  const msg = JSON.stringify({ t: 'peers', room: name, peers: [...r].map(([id, v]) => ({ id, p: v.p })) });
  for (const v of r.values()) if (v.ws.readyState === 1) v.ws.send(msg);
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
wss.on('connection', ws => {
  let id = null;
  const mine = new Set();
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  function leave(name) {
    const r = rooms.get(name);
    if (r && r.get(id) && r.get(id).ws === ws) {
      r.delete(id);
      if (!r.size) rooms.delete(name); else broadcast(name);
    }
    mine.delete(name);
  }

  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      if (typeof m.id === 'string' && ID_RE.test(m.id)) { id = m.id; ws.send(JSON.stringify({ t: 'hello', id })); }
      return;
    }
    if (!id || typeof m.room !== 'string' || !ROOM_RE.test(m.room)) return;
    if (m.t === 'join') {
      if (!mine.has(m.room) && mine.size >= 4) return;
      let r = rooms.get(m.room);
      if (!r) { r = new Map(); rooms.set(m.room, r); }
      if (!r.has(id) && r.size >= 12) return;
      const old = r.get(id);
      r.set(id, { ws, p: old ? old.p : {} });
      mine.add(m.room);
      broadcast(m.room);
    } else if (m.t === 'pres' && mine.has(m.room)) {
      const r = rooms.get(m.room), v = r && r.get(id);
      if (!v || !m.p || typeof m.p !== 'object' || Array.isArray(m.p)) return;
      const np = { ...v.p };
      for (const k of Object.keys(m.p)) { if (m.p[k] === null) delete np[k]; else np[k] = m.p[k]; }
      if (JSON.stringify(np).length > 12000) return;
      v.p = np;
      broadcast(m.room);
    } else if (m.t === 'leave') {
      leave(m.room);
    }
  });
  ws.on('close', () => { for (const n of [...mine]) leave(n); });
});

const beat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    try { ws.ping(); } catch {}
  }
}, 30000);
wss.on('close', () => clearInterval(beat));

server.listen(PORT, () => console.log(`قفلة بالشيش شغّالة على المنفذ ${PORT}`));
