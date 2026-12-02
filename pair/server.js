// ─────────────────────────────────────────────
//  Session ID generator (pairing-code website)
//  Run:  npm run pair   ->  open http://localhost:3000
//  The user enters their number, gets an 8-character code, links it in
//  WhatsApp, and receives the Session ID as a WhatsApp message to themselves.
// ─────────────────────────────────────────────
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import pino from 'pino';
import makeWASocket, {
  useMultiFileAuthState,
  makeCacheableSignalKeyStore,
  Browsers,
  DisconnectReason,
  jidNormalizedUser,
  delay,
} from '@whiskeysockets/baileys';
import * as Baileys from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import { encodeSession } from '../lib/session.js';

const PORT = process.env.PORT || 3000;
const MAX_ACTIVE = 3;          // concurrent pairing sessions (keeps RAM low)
const SESSION_TTL = 3 * 60e3;  // a pairing attempt expires after 3 minutes
const IP_COOLDOWN = 20e3;      // 1 request per IP every 20s

const logger = pino({ level: 'silent' });
const sessions = new Map();    // id -> { state, dir, sock, timer, done }
const lastByIp = new Map();

process.on('uncaughtException', (e) => console.error('[uncaughtException]', e));
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));

/** Current WhatsApp Web version. A stale version makes WhatsApp reject us with code 405. */
async function getWaVersion() {
  for (const name of ['fetchLatestWaWebVersion', 'fetchLatestBaileysVersion']) {
    try {
      const r = await Baileys[name]?.();
      if (r?.version && r.isLatest !== false) return r.version;
    } catch (e) {
      console.error(`[pair] ${name} failed:`, e?.message);
    }
  }
  return undefined;
}

function cleanup(id) {
  const s = sessions.get(id);
  if (!s || s.done) return;
  s.done = true;
  clearTimeout(s.timer);
  try { s.sock?.ev.removeAllListeners(); } catch {}
  try { s.sock?.end(undefined); } catch {}   // NOTE: never logout(): that would kill the session
  fs.rmSync(s.dir, { recursive: true, force: true });
  setTimeout(() => sessions.delete(id), 60e3).unref(); // keep status visible for 1 min
}

async function connect(id, number, wantCode) {
  const s = sessions.get(id);
  const { state, saveCreds } = await useMultiFileAuthState(s.dir);
  const version = await getWaVersion();
  const sock = makeWASocket({
    ...(version ? { version } : {}),
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
    logger,
    browser: Browsers.ubuntu('Chrome'),
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });
  s.sock = sock;
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (s.done) return;

    if (connection === 'open') {
      s.state = 'linked';
      try {
        await delay(2500); // let creds finish saving
        const creds = fs.readFileSync(path.join(s.dir, 'creds.json'), 'utf8');
        const me = jidNormalizedUser(sock.user.id);
        await sock.sendMessage(me, { text: encodeSession(creds) });
        await sock.sendMessage(me, {
          text:
            '✅ *Your HaSSaN BrOvHi MD Session ID* is above.\n\n' +
            '⚠️ Never share it — anyone with it controls your WhatsApp.\n' +
            'Put it in your bot as the SESSION_ID variable.',
        });
        s.state = 'sent';
      } catch (e) {
        console.error('[pair] send failed:', e?.message);
        s.state = 'error';
      }
      await delay(2000);
      cleanup(id);
    }

    if (connection === 'close') {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      console.log(`[pair] connection closed (code ${code}) state=${s.state}`);
      // After the user enters the code, WhatsApp forces one restart: reconnect with saved creds.
      if (code === DisconnectReason.restartRequired) {
        try { sock.ev.removeAllListeners(); } catch {}
        return connect(id, number, false).catch(() => { s.state = 'error'; cleanup(id); });
      }
      if (s.state !== 'sent') s.state = 'error';
      cleanup(id);
    }
  });

  if (wantCode) {
    await delay(1500);
    return sock.requestPairingCode(number);
  }
}

async function createPairing(number) {
  const id = crypto.randomBytes(8).toString('hex');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pair-'));
  const s = { state: 'waiting', dir, sock: null, timer: null, done: false };
  s.timer = setTimeout(() => { if (s.state !== 'sent') s.state = 'expired'; cleanup(id); }, SESSION_TTL);
  sessions.set(id, s);
  try {
    const code = await connect(id, number, true);
    return { id, code: code.match(/.{1,4}/g).join('-') };
  } catch (e) {
    s.state = 'error';
    cleanup(id);
    throw e;
  }
}

// ── Tiny HTTP layer (no Express needed) ──
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>HaSSaN BrOvHi MD — Session ID</title>
<style>
:root{--bg:#0d1117;--card:#161b22;--fg:#e6edf3;--mut:#8b949e;--acc:#25d366}
@media(prefers-color-scheme:light){:root{--bg:#f6f8fa;--card:#fff;--fg:#1f2328;--mut:#59636e}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);font-family:system-ui,sans-serif;padding:16px}
.card{width:100%;max-width:400px;background:var(--card);border:1px solid #30363d55;border-radius:16px;padding:24px}
h1{font-size:20px;margin:0 0 4px}p{color:var(--mut);font-size:14px;line-height:1.5}
input,button{width:100%;padding:14px;border-radius:10px;font-size:16px;border:1px solid #30363d88;margin-top:12px}
input{background:transparent;color:var(--fg)}button{background:var(--acc);color:#000;font-weight:600;border:0;cursor:pointer}
button:disabled{opacity:.5}#code{font-size:32px;letter-spacing:3px;text-align:center;font-weight:700;margin:16px 0 4px;color:var(--acc)}
#msg{font-size:14px;margin-top:12px}.hide{display:none}
</style></head><body><div class="card">
<h1>🤖 HaSSaN BrOvHi MD</h1><p>Generate your Session ID. It will be sent to your own WhatsApp chat.</p>
<input id="num" type="tel" inputmode="numeric" placeholder="Number with country code, e.g. 923001234567">
<button id="go">Get pairing code</button>
<div id="out" class="hide"><div id="code"></div>
<p>WhatsApp → Settings → Linked devices → Link a device → <b>Link with phone number instead</b> → enter this code.</p></div>
<p id="msg"></p></div>
<script>
const $=id=>document.getElementById(id);let timer;
$('go').onclick=async()=>{
  const number=$('num').value.replace(/\\D/g,'');
  if(number.length<8)return $('msg').textContent='Enter a valid number with country code.';
  $('go').disabled=true;$('msg').textContent='Requesting code…';
  try{
    const r=await fetch('/api/pair',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({number})});
    const d=await r.json();if(!r.ok)throw new Error(d.error||'Failed');
    $('code').textContent=d.code;$('out').classList.remove('hide');$('msg').textContent='Waiting for you to link…';
    timer=setInterval(async()=>{
      const s=await(await fetch('/api/status?id='+d.id)).json();
      if(s.state==='sent'){clearInterval(timer);$('msg').textContent='✅ Session ID sent to your WhatsApp! Check your own chat ("Message yourself").';$('out').classList.add('hide');$('go').disabled=false}
      else if(['error','expired'].includes(s.state)){clearInterval(timer);$('msg').textContent='❌ Failed or expired. Try again.';$('go').disabled=false}
      else if(s.state==='linked')$('msg').textContent='Linked! Sending your Session ID…';
    },3000);
  }catch(e){$('msg').textContent='❌ '+e.message;$('go').disabled=false}
};
</script></body></html>`;

const json = (res, code, obj) => {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(obj));
};

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');

    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(PAGE);
    }

    if (req.method === 'GET' && url.pathname === '/api/status') {
      return json(res, 200, { state: sessions.get(url.searchParams.get('id'))?.state || 'expired' });
    }

    if (req.method === 'POST' && url.pathname === '/api/pair') {
      const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      if (Date.now() - (lastByIp.get(ip) || 0) < IP_COOLDOWN) return json(res, 429, { error: 'Please wait a few seconds.' });
      lastByIp.set(ip, Date.now());
      if (lastByIp.size > 1000) lastByIp.clear();

      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 1024) return json(res, 413, { error: 'Too large' }); }
      const number = String(JSON.parse(raw || '{}').number || '').replace(/\D/g, '');
      if (number.length < 8 || number.length > 15) return json(res, 400, { error: 'Invalid number.' });

      const active = [...sessions.values()].filter((s) => !s.done).length;
      if (active >= MAX_ACTIVE) return json(res, 503, { error: 'Server busy, try again in a minute.' });

      return json(res, 200, await createPairing(number));
    }

    json(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error('[http]', e?.message);
    json(res, 500, { error: 'Something went wrong. Try again.' });
  }
}).listen(PORT, () => console.log(`🔑 Session generator running on port ${PORT}`));
    
