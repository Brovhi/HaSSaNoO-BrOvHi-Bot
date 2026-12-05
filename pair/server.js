// ─────────────────────────────────────────────────────────────
//  Pair-code / QR website for HaSSaN BrOvHi MD
//  Host it on its own (e.g. Render, Koyeb) — NOT on the same service that runs the bot.
//    /      pair-code page      /qr   scan-QR page      /health   keep-alive check
//  The person's Session ID is sent to THEIR OWN WhatsApp chat and nothing is stored here.
// ─────────────────────────────────────────────────────────────
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import pino from 'pino';
import QRCode from 'qrcode';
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
const SITE_NAME = process.env.SITE_NAME || 'HaSSaN BrOvHi MD';
const BANNER = process.env.SITE_BANNER ?? 'https://i.ibb.co/s9RGhV4j/6a46ba9690b9.jpg';
const MAX_ACTIVE = Number(process.env.MAX_ACTIVE) || 3; // sockets at once (keeps RAM low)
const SESSION_TTL = 3 * 60e3;                          // one attempt lives 3 minutes
const IP_COOLDOWN = 20e3;                              // one request per IP every 20 s

const logger = pino({ level: 'silent' });
const sessions = new Map(); // id -> { state, mode, qr, dir, sock, timer, done }
const lastByIp = new Map();

process.on('uncaughtException', (e) => console.error('[uncaughtException]', e));
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));

async function getWaVersion() {
  for (const name of ['fetchLatestWaWebVersion', 'fetchLatestBaileysVersion']) {
    try {
      const r = await Baileys[name]?.();
      if (r?.version && r.isLatest !== false) return r.version;
    } catch (e) {
      console.error(`[site] ${name} failed:`, e?.message);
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
  try { s.sock?.end(undefined); } catch {} // never logout(): that would kill the new session
  fs.rmSync(s.dir, { recursive: true, force: true });
  setTimeout(() => sessions.delete(id), 60e3).unref(); // keep the final status readable for a minute
}

/** Opens a temporary socket. Pair mode returns the code; QR mode fills s.qr as WhatsApp rotates it. */
async function connect(id, number, wantCode) {
  const s = sessions.get(id);
  const { state, saveCreds } = await useMultiFileAuthState(s.dir);
  const version = await getWaVersion();
  const sock = makeWASocket({
    ...(version ? { version } : {}),
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
    logger,
    browser: Browsers.macOS('Chrome'),
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });
  s.sock = sock;
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (s.done) return;

    if (qr && s.mode === 'qr') {
      try { s.qr = await QRCode.toDataURL(qr, { margin: 1, width: 320 }); } catch (e) { console.error('[site] qr failed:', e?.message); }
    }

    if (connection === 'open') {
      s.state = 'linked';
      s.qr = null;
      try {
        await delay(2500); // let the credentials finish saving
        const creds = fs.readFileSync(path.join(s.dir, 'creds.json'), 'utf8');
        const me = jidNormalizedUser(sock.user.id);
        await sock.sendMessage(me, { text: encodeSession(creds) });
        await sock.sendMessage(me, {
          text:
            '✅ *Your Session ID* is above.\n\n' +
            '⚠️ Never share it — anyone with it controls your WhatsApp.\n' +
            'Put it in your bot as the SESSION_ID variable.',
        });
        s.state = 'sent';
      } catch (e) {
        console.error('[site] send failed:', e?.message);
        s.state = 'error';
      }
      await delay(2000);
      cleanup(id);
    }

    if (connection === 'close') {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      console.log(`[site] connection closed (code ${code}) mode=${s.mode} state=${s.state}`);
      if (code === DisconnectReason.restartRequired) {
        // WhatsApp forces one restart right after linking: reconnect with the saved credentials.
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

function newSession(mode) {
  const id = crypto.randomBytes(8).toString('hex');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pair-'));
  const s = { state: 'waiting', mode, qr: null, dir, sock: null, timer: null, done: false };
  s.timer = setTimeout(() => { if (s.state !== 'sent') s.state = 'expired'; cleanup(id); }, SESSION_TTL);
  sessions.set(id, s);
  return { id, s };
}

async function createPairing(number) {
  const { id, s } = newSession('pair');
  try {
    const code = await connect(id, number, true);
    return { id, code: code.match(/.{1,4}/g).join('-') };
  } catch (e) {
    s.state = 'error';
    cleanup(id);
    throw e;
  }
}

async function createQr() {
  const { id, s } = newSession('qr');
  try {
    await connect(id, null, false);
    return { id };
  } catch (e) {
    s.state = 'error';
    cleanup(id);
    throw e;
  }
}

// ── The web page (one file, no external scripts) ──────────────
const COUNTRIES = [
  ['AF','Afghanistan','93'],['AL','Albania','355'],['DZ','Algeria','213'],['AO','Angola','244'],['AR','Argentina','54'],['AM','Armenia','374'],
  ['AU','Australia','61'],['AT','Austria','43'],['AZ','Azerbaijan','994'],['BH','Bahrain','973'],['BD','Bangladesh','880'],['BY','Belarus','375'],
  ['BE','Belgium','32'],['BJ','Benin','229'],['BO','Bolivia','591'],['BA','Bosnia & Herzegovina','387'],['BW','Botswana','267'],['BR','Brazil','55'],
  ['BG','Bulgaria','359'],['BF','Burkina Faso','226'],['KH','Cambodia','855'],['CM','Cameroon','237'],['CA','Canada','1'],['TD','Chad','235'],
  ['CL','Chile','56'],['CN','China','86'],['CO','Colombia','57'],['CD','Congo (DRC)','243'],['CR','Costa Rica','506'],['CI','Côte d’Ivoire','225'],
  ['HR','Croatia','385'],['CU','Cuba','53'],['CY','Cyprus','357'],['CZ','Czechia','420'],['DK','Denmark','45'],['EC','Ecuador','593'],
  ['EG','Egypt','20'],['SV','El Salvador','503'],['EE','Estonia','372'],['ET','Ethiopia','251'],['FI','Finland','358'],['FR','France','33'],
  ['GA','Gabon','241'],['GM','Gambia','220'],['GE','Georgia','995'],['DE','Germany','49'],['GH','Ghana','233'],['GR','Greece','30'],
  ['GT','Guatemala','502'],['GN','Guinea','224'],['HT','Haiti','509'],['HN','Honduras','504'],['HK','Hong Kong','852'],['HU','Hungary','36'],
  ['IS','Iceland','354'],['IN','India','91'],['ID','Indonesia','62'],['IR','Iran','98'],['IQ','Iraq','964'],['IE','Ireland','353'],
  ['IL','Israel','972'],['IT','Italy','39'],['JP','Japan','81'],['JO','Jordan','962'],['KZ','Kazakhstan','7'],['KE','Kenya','254'],
  ['KW','Kuwait','965'],['KG','Kyrgyzstan','996'],['LA','Laos','856'],['LV','Latvia','371'],['LB','Lebanon','961'],['LY','Libya','218'],
  ['LT','Lithuania','370'],['MG','Madagascar','261'],['MW','Malawi','265'],['MY','Malaysia','60'],['MV','Maldives','960'],['ML','Mali','223'],
  ['MR','Mauritania','222'],['MU','Mauritius','230'],['MX','Mexico','52'],['MD','Moldova','373'],['MN','Mongolia','976'],['MA','Morocco','212'],
  ['MZ','Mozambique','258'],['MM','Myanmar','95'],['NA','Namibia','264'],['NP','Nepal','977'],['NL','Netherlands','31'],['NZ','New Zealand','64'],
  ['NI','Nicaragua','505'],['NE','Niger','227'],['NG','Nigeria','234'],['NO','Norway','47'],['OM','Oman','968'],['PK','Pakistan','92'],
  ['PS','Palestine','970'],['PA','Panama','507'],['PY','Paraguay','595'],['PE','Peru','51'],['PH','Philippines','63'],['PL','Poland','48'],
  ['PT','Portugal','351'],['QA','Qatar','974'],['RO','Romania','40'],['RU','Russia','7'],['RW','Rwanda','250'],['SA','Saudi Arabia','966'],
  ['SN','Senegal','221'],['RS','Serbia','381'],['SL','Sierra Leone','232'],['SG','Singapore','65'],['SK','Slovakia','421'],['SI','Slovenia','386'],
  ['SO','Somalia','252'],['ZA','South Africa','27'],['KR','South Korea','82'],['SS','South Sudan','211'],['ES','Spain','34'],['LK','Sri Lanka','94'],
  ['SD','Sudan','249'],['SE','Sweden','46'],['CH','Switzerland','41'],['SY','Syria','963'],['TW','Taiwan','886'],['TJ','Tajikistan','992'],
  ['TZ','Tanzania','255'],['TH','Thailand','66'],['TG','Togo','228'],['TN','Tunisia','216'],['TR','Türkiye','90'],['TM','Turkmenistan','993'],
  ['AE','United Arab Emirates','971'],['UG','Uganda','256'],['GB','United Kingdom','44'],['UA','Ukraine','380'],['UY','Uruguay','598'],
  ['US','United States','1'],['UZ','Uzbekistan','998'],['VE','Venezuela','58'],['VN','Vietnam','84'],['YE','Yemen','967'],['ZM','Zambia','260'],['ZW','Zimbabwe','263'],
];

const PAGE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>__NAME__ — Link WhatsApp</title>
<style>
:root{--bg:#0b0f1a;--card:#121829;--line:#232b44;--fg:#e8ecf8;--mut:#94a0c0;--acc:#7c3aed;--ok:#25d366}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:16px;display:flex;justify-content:center}
.wrap{width:100%;max-width:440px}
.banner{width:100%;border-radius:16px;display:block;margin-bottom:14px;border:1px solid var(--line)}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px}
h1{font-size:20px;margin:0 0 4px}p{color:var(--mut);font-size:14px;line-height:1.5;margin:6px 0}
.tabs{display:flex;gap:8px;margin:14px 0}
.tabs a{flex:1;text-align:center;padding:12px;border-radius:10px;border:1px solid var(--line);color:var(--mut);text-decoration:none;font-weight:700;letter-spacing:2px;font-size:13px}
.tabs a.on{background:var(--acc);color:#fff;border-color:var(--acc)}
label{display:block;font-size:12px;color:var(--mut);margin:14px 0 4px}
select,input,button{width:100%;padding:14px;border-radius:10px;font-size:16px;border:1px solid var(--line);background:#0d1322;color:var(--fg)}
button{background:var(--ok);color:#04210f;font-weight:700;border:0;cursor:pointer;margin-top:14px}
button.alt{background:#1b2440;color:var(--fg);margin-top:8px}
button:disabled{opacity:.5}
.row{display:flex;gap:8px}.row>*:first-child{flex:0 0 46%}
#preview{font-size:13px;color:var(--ok);min-height:18px;margin-top:6px}
#code{font-size:34px;letter-spacing:4px;text-align:center;font-weight:800;color:var(--ok);margin:16px 0 2px}
#qrimg{display:block;margin:14px auto 4px;width:260px;max-width:100%;border-radius:12px;background:#fff;padding:8px}
#msg{font-size:14px;margin-top:12px;min-height:20px}
ol{color:var(--mut);font-size:14px;line-height:1.6;padding-left:20px;margin:8px 0}
.hide{display:none}.small{font-size:12px}
</style></head><body><div class="wrap">
__BANNERTAG__
<div class="card">
<h1>__NAME__</h1>
<p>Link your WhatsApp and receive your <b>Session ID</b> in your own chat.</p>
<div class="tabs"><a href="/" id="tabpair">PAIR CODE</a><a href="/qr" id="tabqr">SCAN QR</a></div>

<div id="pairbox">
<label>Country</label>
<select id="country"></select>
<label>Your WhatsApp number (without the country code)</label>
<input id="num" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="e.g. 300 1234567">
<div id="preview"></div>
<button id="go">Get pairing code</button>
<div id="out" class="hide">
  <div id="code"></div>
  <button class="alt" id="copy">Copy code</button>
  <ol><li>Open WhatsApp → <b>Settings</b> → <b>Linked devices</b></li>
  <li><b>Link a device</b> → <b>Link with phone number instead</b></li>
  <li>Enter the code above</li></ol>
</div>
</div>

<div id="qrbox" class="hide">
<button id="goqr">Show QR code</button>
<div id="qrout" class="hide">
  <img id="qrimg" alt="QR code">
  <ol><li>Open WhatsApp → <b>Settings</b> → <b>Linked devices</b></li>
  <li><b>Link a device</b></li><li>Scan this QR code</li></ol>
  <p class="small">The QR refreshes by itself. Keep this page open.</p>
</div>
</div>

<div id="msg"></div>
<p class="small">Your Session ID is sent only to your own WhatsApp chat ("Message yourself") and is not stored on this site. Never share it with anyone.</p>
</div></div>
<script>
var MODE='__MODE__';
var COUNTRIES=__COUNTRIES__;
function $(id){return document.getElementById(id)}
function flag(iso){return String.fromCodePoint.apply(null,iso.split('').map(function(c){return 127397+c.charCodeAt(0)}))}
function buildNumber(dial,local){var n=String(local||'').replace(/\\D/g,'').replace(/^0+/,'');return dial?dial+n:n}
var timer=null;
$('tab'+MODE).className='on';
$('pairbox').className=MODE==='pair'?'':'hide';
$('qrbox').className=MODE==='qr'?'':'hide';

if(MODE==='pair'){
  var sel=$('country'),region=((navigator.language||'').split('-')[1]||'').toUpperCase(),guess=false;
  COUNTRIES.forEach(function(c){var o=document.createElement('option');o.value=c[2];o.textContent=flag(c[0])+'  '+c[1]+'  (+'+c[2]+')';o.setAttribute('data-iso',c[0]);if(c[0]===region&&!guess){o.selected=true;guess=true}sel.appendChild(o)});
  var other=document.createElement('option');other.value='';other.textContent='🌍  Other — I will type the full number with country code';sel.appendChild(other);
  if(!guess){for(var i=0;i<sel.options.length;i++){if(sel.options[i].getAttribute('data-iso')==='PK'){sel.selectedIndex=i}}}
  function preview(){var f=buildNumber(sel.value,$('num').value);$('preview').textContent=f?('Linking: +'+f):''}
  sel.onchange=preview;$('num').oninput=preview;
}

function status(id){
  clearInterval(timer);
  timer=setInterval(function(){
    fetch('/api/status?id='+id).then(function(r){return r.json()}).then(function(s){
      if(s.qr)$('qrimg').src=s.qr;
      if(s.state==='sent'){clearInterval(timer);$('msg').textContent='✅ Done! Your Session ID was sent to your WhatsApp. Open "Message yourself" to copy it.';$('out').className='hide';$('qrout').className='hide';$('go').disabled=false;$('goqr').disabled=false}
      else if(s.state==='error'||s.state==='expired'){clearInterval(timer);$('msg').textContent='❌ That attempt failed or expired. Please try again.';$('go').disabled=false;$('goqr').disabled=false}
      else if(s.state==='linked'){$('msg').textContent='Linked! Sending your Session ID…'}
    }).catch(function(){})
  },2500)
}
function post(url,body){return fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||'Failed');return d})})}

$('go').onclick=function(){
  var full=buildNumber($('country').value,$('num').value);
  if(full.length<8||full.length>15){$('msg').textContent='Please enter a valid number.';return}
  $('go').disabled=true;$('msg').textContent='Requesting your code…';
  post('/api/pair',{number:full}).then(function(d){
    $('code').textContent=d.code;$('out').className='';$('msg').textContent='Enter the code in WhatsApp within 3 minutes…';status(d.id)
  }).catch(function(e){$('msg').textContent='❌ '+e.message;$('go').disabled=false})
};
$('copy').onclick=function(){try{navigator.clipboard.writeText($('code').textContent.replace('-',''));$('copy').textContent='Copied ✔'}catch(e){}};
$('goqr').onclick=function(){
  $('goqr').disabled=true;$('msg').textContent='Preparing your QR code…';
  post('/api/qr',{}).then(function(d){$('qrout').className='';$('msg').textContent='Scan the QR code with WhatsApp…';status(d.id)})
  .catch(function(e){$('msg').textContent='❌ '+e.message;$('goqr').disabled=false})
};
</script></body></html>`;

function renderPage(mode) {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const banner = BANNER ? `<img class="banner" src="${esc(BANNER)}" alt="">` : '';
  return PAGE_HTML
    .split('__NAME__').join(esc(SITE_NAME))
    .split('__BANNERTAG__').join(banner)
    .split('__MODE__').join(mode)
    .split('__COUNTRIES__').join(JSON.stringify(COUNTRIES));
}

// ── Tiny HTTP layer ───────────────────────────────────────────
const json = (res, code, obj) => {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
};

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 1024) throw Object.assign(new Error('Too large'), { code: 413 }); }
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}

function guard(req, res) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (Date.now() - (lastByIp.get(ip) || 0) < IP_COOLDOWN) { json(res, 429, { error: 'Please wait a few seconds and try again.' }); return false; }
  lastByIp.set(ip, Date.now());
  if (lastByIp.size > 1000) lastByIp.clear();
  if ([...sessions.values()].filter((s) => !s.done).length >= MAX_ACTIVE) { json(res, 503, { error: 'Server busy, please try again in a minute.' }); return false; }
  return true;
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');

    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/qr')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(renderPage(url.pathname === '/qr' ? 'qr' : 'pair'));
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      return res.end('ok');
    }
    if (req.method === 'GET' && url.pathname === '/api/status') {
      const s = sessions.get(url.searchParams.get('id'));
      return json(res, 200, { state: s?.state || 'expired', qr: s && !s.done && s.state === 'waiting' ? s.qr : null });
    }
    if (req.method === 'POST' && url.pathname === '/api/pair') {
      const number = String((await readJson(req)).number || '').replace(/\D/g, '');
      if (number.length < 8 || number.length > 15) return json(res, 400, { error: 'Invalid number.' });
      if (!guard(req, res)) return;
      return json(res, 200, await createPairing(number));
    }
    if (req.method === 'POST' && url.pathname === '/api/qr') {
      if (!guard(req, res)) return;
      return json(res, 200, await createQr());
    }
    json(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error('[http]', e?.message);
    json(res, e?.code === 413 ? 413 : 500, { error: 'Something went wrong. Please try again.' });
  }
}).listen(PORT, '0.0.0.0', () => console.log(`🔑 Pair site running on port ${PORT}`));
                                                                          
