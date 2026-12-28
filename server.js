// server.js — Zero-Dependency Offline Signaling & Web Server untuk Termux
// Tidak perlu npm install! Cukup jalankan: node server.js

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 3000;
const HOST_NAME = os.hostname() || 'HP-1-Pengemudi';
const HTML_FILE = path.join(__dirname, 'index.html');
const CERT_FILE = path.join(__dirname, 'cert.pem');
const KEY_FILE = path.join(__dirname, 'key.pem');

// Daftar client yang sedang terhubung via Server-Sent Events (SSE)
// key: id, value: { id, role, name, res, lastSeen }
const clients = new Map();

function getLocalIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ iface: name, ip: net.address });
      }
    }
  }
  return ips;
}

function sendSSE(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch (_) {}
}

function broadcastPeers() {
  const list = Array.from(clients.values()).map((c) => ({
    id: c.id,
    role: c.role,
    name: c.name
  }));
  for (const c of clients.values()) {
    sendSSE(c.res, 'peers', { peers: list, hostName: HOST_NAME });
  }
}

function handleRequest(req, res) {
  const parsed = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsed.pathname;

  // CORS ringan untuk akses lokal
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // 1. Serve index.html
  if (pathname === '/' || pathname === '/index.html') {
    fs.readFile(HTML_FILE, (err, content) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('File index.html tidak ditemukan di folder yang sama dengan server.js');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(content);
    });
    return;
  }

  // 2. Info Server / Hotspot
  if (pathname === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      hostName: HOST_NAME,
      port: PORT,
      ips: getLocalIPs(),
      onlineCount: clients.size
    }));
    return;
  }

  // 3. SSE Stream (Auto-Discovery & Signaling)
  if (pathname === '/events') {
    const id = parsed.searchParams.get('id') || `peer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const role = parsed.searchParams.get('role') || 'guest';
    const name = parsed.searchParams.get('name') || (role === 'host' ? 'HP 1 • Pengemudi' : 'HP 2 • Pembonceng');

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write('\n');

    clients.set(id, { id, role, name, res, lastSeen: Date.now() });
    sendSSE(res, 'welcome', { id, role, name, hostName: HOST_NAME });
    broadcastPeers();

    const keepAlive = setInterval(() => {
      try { res.write(': ping\n\n'); } catch (_) {}
    }, 15000);

    req.on('close', () => {
      clearInterval(keepAlive);
      clients.delete(id);
      broadcastPeers();
    });
    return;
  }

  // 4. Relay WebRTC Signal (Offer / Answer / ICE / Bye)
  if (pathname === '/signal' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 5e5) req.destroy();
    });
    req.on('end', () => {
      try {
        const msg = JSON.parse(body || '{}');
        const targetId = msg.to;
        let delivered = 0;

        if (targetId && clients.has(targetId)) {
          sendSSE(clients.get(targetId).res, 'signal', msg);
          delivered = 1;
        } else {
          // Kirim ke semua selain pengirim
          for (const c of clients.values()) {
            if (c.id !== msg.from) {
              sendSSE(c.res, 'signal', msg);
              delivered++;
            }
          }
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, delivered }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'JSON tidak valid' }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
}

// Gunakan HTTPS otomatis bila cert.pem & key.pem tersedia (agar mic HP langsung diizinkan)
const useHttps = fs.existsSync(CERT_FILE) && fs.existsSync(KEY_FILE);
const server = useHttps
  ? https.createServer({ key: fs.readFileSync(KEY_FILE), cert: fs.readFileSync(CERT_FILE) }, handleRequest)
  : http.createServer(handleRequest);

server.listen(PORT, '0.0.0.0', () => {
  const proto = useHttps ? 'https' : 'http';
  const ips = getLocalIPs();
  console.log('\n==================================================');
  console.log('  TWS Wi-Fi Intercom Server (OFFLINE / NO INTERNET)');
  console.log('==================================================');
  console.log(`  HP 1 (Pengemudi) buka : ${proto}://localhost:${PORT}`);
  if (ips.length > 0) {
    ips.forEach(({ iface, ip }) => {
      console.log(`  HP 2 (Pembonceng) buka: ${proto}://${ip}:${PORT}  (${iface})`);
    });
  } else {
    console.log(`  HP 2 (Pembonceng) buka: ${proto}://192.168.43.1:${PORT} (nyalakan Hotspot dulu)`);
  }
  if (!useHttps) {
    console.log('\n  [Tips Mic Chrome HP]');
    console.log('  Jika Chrome memblokir mic di HP 2 (http://192.168.x.x):');
    console.log('  1) Jalankan perintah openssl untuk membuat cert.pem & key.pem, ATAU');
    console.log('  2) Buka chrome://flags/#unsafely-treat-insecure-origin-as-secure');
  }
  console.log('==================================================\n');
});
