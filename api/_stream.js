import { runLink } from './_linker.js';

const lastByIp = new Map(); // per server instance; enough to stop casual spamming
const COOLDOWN = 20_000;

export async function handle(req, res, mode) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify({ error: 'Use POST' }));
  }

  const fail = (code, error) => {
    res.statusCode = code;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ error }));
  };

  let number;
  if (mode === 'pair') {
    number = String(req.body?.number || '').replace(/\D/g, '');
    if (number.length < 8 || number.length > 15) return fail(400, 'Invalid number.');
  }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  if (Date.now() - (lastByIp.get(ip) || 0) < COOLDOWN) return fail(429, 'Please wait a few seconds and try again.');
  lastByIp.set(ip, Date.now());
  if (lastByIp.size > 500) lastByIp.clear();

  // One JSON object per line, sent while the link is in progress.
  res.writeHead(200, {
    'content-type': 'application/x-ndjson; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
    'x-accel-buffering': 'no',
  });
  const emit = (event) => { try { res.write(JSON.stringify(event) + '\n'); } catch {} };

  const controller = new AbortController();
  res.on('close', () => controller.abort()); // the visitor left: stop and clean up

  await runLink({ mode, number, emit, signal: controller.signal });
  res.end();
}
