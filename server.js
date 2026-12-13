// StreamSim v1.4.1 — local fake-audience server. No npm dependencies.
// - Serves the web UI on http://localhost:8787
// - Listens for an OBS RTMP stream on rtmp://localhost:1935/live (stream key: stream)
// - Turns it into low-latency HLS for the preview + a fresh snapshot every 2s
//   that the chat bots "watch"
// - Proxies optional AI-vision requests so the browser has no CORS problems
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const VERSION = '1.4.1';
const WEB_PORT = parseInt(process.env.STREAMSIM_WEB_PORT || '8787', 10);
const RTMP_PORT = parseInt(process.env.STREAMSIM_RTMP_PORT || '1935', 10);
// RTMP binds to localhost by default; set STREAMSIM_RTMP_BIND=0.0.0.0 to accept
// streams from other machines on your network (anyone on it could then push video).
const RTMP_BIND = process.env.STREAMSIM_RTMP_BIND || '127.0.0.1';
// Set STREAMSIM_TRANSCODE=1 if OBS sends HEVC/AV1 (browsers need H.264 for HLS).
const TRANSCODE = process.env.STREAMSIM_TRANSCODE === '1';
// Web UI binds to localhost unless STREAMSIM_WEB_BIND=0.0.0.0 (mobile companion on home Wi-Fi).
const WEB_BIND = process.env.STREAMSIM_WEB_BIND || '127.0.0.1';
const crypto = require('crypto');
const os = require('os');
const CONTROL_TOKEN = crypto.randomBytes(12).toString('hex');
function lanIp() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const i of ifaces || []) if (i.family === 'IPv4' && !i.internal) return i.address;
  }
  return null;
}
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const STREAM_DIR = path.join(ROOT, 'stream');
fs.mkdirSync(STREAM_DIR, { recursive: true });

function findFfmpeg() {
  const candidates = [
    process.env.FFMPEG_PATH,
    path.join(ROOT, 'tools', 'ffmpeg', 'bin', 'ffmpeg.exe'),
    path.join(ROOT, 'tools', 'ffmpeg.exe'),
    path.join(ROOT, 'tools', 'ffmpeg', 'bin', 'ffmpeg'),
    'ffmpeg',
  ].filter(Boolean);
  for (const c of candidates) {
    if (c === 'ffmpeg' || fs.existsSync(c)) return c;
  }
  return 'ffmpeg';
}
const FFMPEG = findFfmpeg();

let overlaySeq = 0;
const overlayEvents = [];

let ingest = null;          // ffmpeg child process
let ingestState = 'waiting'; // waiting | live | error
let liveSince = null;
let lastError = '';

function cleanStreamDir() {
  try {
    for (const f of fs.readdirSync(STREAM_DIR)) {
      if (f.endsWith('.ts') || f.endsWith('.m3u8') || f === 'latest.jpg') {
        try { fs.unlinkSync(path.join(STREAM_DIR, f)); } catch {}
      }
    }
  } catch {}
}

let ingestStartedAt = 0;
function startIngest() {
  cleanStreamDir();
  ingestState = 'waiting';
  liveSince = null;
  lastError = '';
  ingestStartedAt = Date.now();
  const args = [
    '-hide_banner', '-loglevel', 'warning',
    '-listen', '1', '-timeout', '15000000',
    '-i', `rtmp://0.0.0.0:${RTMP_PORT}/live/stream`,
    // Preview: copy OBS's H.264/AAC straight into 1-second HLS segments
    '-map', '0:v:0', '-map', '0:a?',
    ...(TRANSCODE
      ? ['-c:v', 'libx264', '-preset', 'veryfast', '-vf', 'scale=-2:720', '-g', '30', '-c:a', 'aac']
      : ['-c:v', 'copy', '-c:a', 'copy']),
    '-f', 'hls', '-hls_time', '1', '-hls_list_size', '6',
    '-hls_flags', 'delete_segments+omit_endlist',
    '-hls_segment_filename', path.join(STREAM_DIR, 'seg%05d.ts'),
    path.join(STREAM_DIR, 'live.m3u8'),
    // What the bots watch: one fresh frame every 2 seconds
    '-map', '0:v:0', '-vf', 'fps=1/2,scale=640:-2', '-q:v', '6',
    '-update', '1', '-f', 'image2', path.join(STREAM_DIR, 'latest.jpg'),
  ];
  ingest = spawn(FFMPEG, args, { windowsHide: true });
  ingest.stderr.on('data', (d) => {
    const s = d.toString();
    if (/error|invalid|failed/i.test(s)) lastError = s.trim().slice(0, 300);
  });
  ingest.on('error', (e) => {
    ingestState = 'error';
    lastError = 'ffmpeg not found (' + e.message + '). Run start.bat so it can install it.';
    setTimeout(startIngest, 5000);
  });
  ingest.on('close', () => {
    ingest = null;
    if (ingestState === 'live') console.log('[streamsim] OBS stream ended — waiting for the next one.');
    ingestState = 'waiting';
    liveSince = null;
    setTimeout(startIngest, 1500); // re-arm the listener for the next stream
  });
}

// "Live" = a fresh snapshot landed in the last 6 seconds.
setInterval(() => {
  try {
    const st = fs.statSync(path.join(STREAM_DIR, 'latest.jpg'));
    const fresh = ingest && st.mtimeMs > ingestStartedAt && Date.now() - st.mtimeMs < 6000;
    if (fresh && ingestState !== 'live') {
      ingestState = 'live';
      liveSince = Date.now();
      console.log('[streamsim] OBS stream is LIVE.');
    } else if (!fresh && ingestState === 'live') {
      ingestState = 'waiting';
      liveSince = null;
    }
  } catch {
    if (ingestState === 'live') { ingestState = 'waiting'; liveSince = null; }
  }
}, 1000);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t', '.ico': 'image/x-icon',
  '.wasm': 'application/wasm', '.gz': 'application/gzip', '.gif': 'image/gif',
};

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(body);
}


/* One-click self-update: download the latest GitHub release zip and
   extract it over this folder. Only ever from DarkMonkey98/StreamSim,
   only via this local endpoint. Restart start.bat afterwards. */
async function selfUpdate() {
  const relRes = await fetch('https://api.github.com/repos/DarkMonkey98/StreamSim/releases/latest',
    { headers: { 'User-Agent': 'StreamSim' } });
  if (!relRes.ok) throw new Error('could not reach GitHub releases');
  const rel = await relRes.json();
  const asset = (rel.assets || []).find((a) => /^streamsim-v[\d.]+\.zip$/.test(a.name));
  if (!asset) throw new Error('no zip asset on latest release');
  const zipRes = await fetch(asset.browser_download_url, { headers: { 'User-Agent': 'StreamSim' } });
  if (!zipRes.ok) throw new Error('download failed');
  const buf = Buffer.from(await zipRes.arrayBuffer());
  const tmpZip = path.join(ROOT, '.update.zip');
  const tmpDir = path.join(ROOT, '.update-tmp');
  fs.writeFileSync(tmpZip, buf);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  const { execFileSync } = require('child_process');
  if (process.platform === 'win32') {
    execFileSync('powershell', ['-NoProfile', '-Command',
      `Expand-Archive -Force -Path '${tmpZip}' -DestinationPath '${tmpDir}'`], { timeout: 120000 });
  } else {
    try { execFileSync('unzip', ['-o', tmpZip, '-d', tmpDir], { timeout: 120000 }); }
    catch { execFileSync('python3', ['-m', 'zipfile', '-e', tmpZip, tmpDir], { timeout: 120000 }); }
  }
  const inner = path.join(tmpDir, 'StreamSim');
  const srcDir = fs.existsSync(inner) ? inner : tmpDir;
  fs.cpSync(srcDir, ROOT, { recursive: true, force: true });
  fs.rmSync(tmpZip, { force: true });
  fs.rmSync(tmpDir, { recursive: true, force: true });
  return { updatedTo: rel.tag_name, restart: true };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);

  if (p === '/api/status') {
    return sendJson(res, 200, {
      version: VERSION, ingest: ingestState, liveSince,
      rtmp: `rtmp://localhost:${RTMP_PORT}/live`, streamKey: 'stream', lastError,
      webBind: WEB_BIND, lanIp: lanIp(), webPort: WEB_PORT,
    });
  }

  if (p === '/api/control-token') {
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    if (!local) return sendJson(res, 403, { error: 'local only' });
    return sendJson(res, 200, { token: CONTROL_TOKEN, lanIp: lanIp(), webPort: WEB_PORT, webBind: WEB_BIND });
  }

  if (p === '/api/self-update' && req.method === 'POST') {
    try { return sendJson(res, 200, await selfUpdate()); }
    catch (e) { return sendJson(res, 500, { error: String(e.message || e) }); }
  }

  if (p === '/api/snapshot') {
    const file = path.join(STREAM_DIR, 'latest.jpg');
    try {
      const data = fs.readFileSync(file);
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' });
      return res.end(data);
    } catch { return sendJson(res, 404, { error: 'no frame yet' }); }
  }

  // Overlay relay: the main page posts chat/alert events here, the OBS
  // Browser Source (overlay.html) polls them. Needed because OBS runs its
  // own browser, so BroadcastChannel can't reach it.
  if (p === '/api/overlay/event' && req.method === 'POST') {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 20000) req.destroy(); });
    req.on('end', () => {
      try {
        const ev = JSON.parse(raw);
        if (ev.type === 'control' && ev.token !== CONTROL_TOKEN) {
          return sendJson(res, 403, { error: 'bad control token' });
        }
        delete ev.token;
        ev.id = ++overlaySeq;
        overlayEvents.push(ev);
        if (overlayEvents.length > 150) overlayEvents.shift();
        sendJson(res, 200, { ok: true, id: ev.id });
      } catch { sendJson(res, 400, { error: 'bad event' }); }
    });
    return;
  }
  if (p === '/api/overlay') {
    const since = parseInt(url.searchParams.get('since') || '0', 10) || 0;
    return sendJson(res, 200, { seq: overlaySeq, events: overlayEvents.filter((e) => e.id > since) });
  }

  if (p === '/api/kick') {
    const channel = (url.searchParams.get('channel') || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!channel) return sendJson(res, 400, { error: 'channel required' });
    try {
      const r = await fetch('https://kick.com/api/v2/channels/' + channel, {
        headers: { 'User-Agent': 'StreamSim (local simulated audience)' },
      });
      if (!r.ok) return sendJson(res, 404, { error: 'Kick channel not found' });
      const data = await r.json();
      return sendJson(res, 200, { chatroomId: data.chatroom && data.chatroom.id });
    } catch (e) { return sendJson(res, 502, { error: String(e && e.message || e) }); }
  }

  // Optional AI brain proxy (OpenAI-compatible chat completions).
  if (p === '/api/ai' && req.method === 'POST') {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 8e6) req.destroy(); });
    req.on('end', async () => {
      try {
        const { endpoint, apiKey, model, messages, maxTokens } = JSON.parse(raw);
        let target = String(endpoint || '').trim().replace(/\/+$/, '');
        if (!/^https?:\/\//.test(target)) throw new Error('endpoint must start with http:// or https://');
        if (!target.endsWith('/chat/completions')) target += '/chat/completions';
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 60000);
        const upstream = await fetch(target, {
          method: 'POST',
          signal: ctrl.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(apiKey ? { Authorization: 'Bearer ' + apiKey } : {}),
          },
          body: JSON.stringify({ model, messages, max_tokens: maxTokens || 500, temperature: 0.9 }),
        }).finally(() => clearTimeout(timer));
        const text = await upstream.text();
        res.writeHead(upstream.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(text);
      } catch (e) {
        sendJson(res, 502, { error: String(e && e.message || e) });
      }
    });
    return;
  }

  // HLS preview segments
  if (p.startsWith('/stream/')) {
    const file = path.join(STREAM_DIR, path.basename(p));
    try {
      const data = fs.readFileSync(file);
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      return res.end(data);
    } catch { res.writeHead(404); return res.end('not found'); }
  }

  // Static UI
  const rel = p === '/' ? 'index.html' : p.replace(/^\/+/, '');
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end('forbidden'); }
  try {
    const data = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch { res.writeHead(404); res.end('not found'); }
});

server.listen(WEB_PORT, WEB_BIND, () => {
  console.log(`[streamsim] v${VERSION} running`);
  console.log(`[streamsim] Open:  http://localhost:${WEB_PORT}`);
  if (WEB_BIND === '0.0.0.0' && lanIp()) console.log(`[streamsim] Mobile companion: http://${lanIp()}:${WEB_PORT}/mobile.html (token link in the app)`);
  console.log(`[streamsim] OBS:   Server rtmp://localhost:${RTMP_PORT}/live   Stream key: stream`);
  startIngest();
});

process.on('SIGINT', () => { try { ingest && ingest.kill(); } catch {} process.exit(0); });
process.on('SIGTERM', () => { try { ingest && ingest.kill(); } catch {} process.exit(0); });
