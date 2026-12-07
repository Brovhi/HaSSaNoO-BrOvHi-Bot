// Links a WhatsApp account and sends the Session ID to that account's own chat.
// Runs inside ONE serverless request: progress is streamed to the browser while it runs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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

const logger = pino({ level: 'silent' });
const TTL = 240_000; // stay under Vercel's 300 s limit

async function getWaVersion() {
  for (const name of ['fetchLatestWaWebVersion', 'fetchLatestBaileysVersion']) {
    try {
      const r = await Baileys[name]?.();
      if (r?.version && r.isLatest !== false) return r.version;
    } catch { /* try the next one */ }
  }
  return undefined;
}

/**
 * mode: 'pair' (needs `number`) or 'qr'.  emit(event) streams progress to the page.
 * Resolves when finished (sent / error / expired / the browser left).
 */
export function runLink({ mode, number, emit, signal }) {
  return new Promise((resolve) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pair-'));
    let sock = null;
    let settled = false;

    const cleanup = () => {
      try { sock?.ev.removeAllListeners(); } catch {}
      try { sock?.end(undefined); } catch {} // never logout(): that would kill the new session
      fs.rmSync(dir, { recursive: true, force: true });
    };
    const end = (state, message) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      emit({ type: 'state', state, message });
      cleanup();
      resolve();
    };
    const timer = setTimeout(() => end('expired', 'The time ran out. Please try again.'), TTL);
    signal?.addEventListener('abort', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve();
    });

    async function open(first) {
      try {
        const { state, saveCreds } = await useMultiFileAuthState(dir);
        const version = await getWaVersion();
        sock = makeWASocket({
          ...(version ? { version } : {}),
          auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
          logger,
          browser: Browsers.macOS('Chrome'),
          syncFullHistory: false,
          markOnlineOnConnect: false,
        });
        const current = sock;
        current.ev.on('creds.update', saveCreds);

        current.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
          if (settled || current !== sock) return;

          if (qr && mode === 'qr') {
            try { emit({ type: 'qr', dataUrl: await QRCode.toDataURL(qr, { margin: 1, width: 320 }) }); } catch {}
          }

          if (connection === 'open') {
            emit({ type: 'state', state: 'linked' });
            try {
              await delay(2500); // let the credentials finish saving
              const creds = fs.readFileSync(path.join(dir, 'creds.json'), 'utf8');
              const me = jidNormalizedUser(current.user.id);
              await current.sendMessage(me, { text: encodeSession(creds) });
              await current.sendMessage(me, {
                text:
                  '✅ *Your Session ID* is above.\n\n' +
                  '⚠️ Never share it — anyone with it controls your WhatsApp.\n' +
                  'Put it in your bot as the SESSION_ID variable.',
              });
              await delay(1500);
              end('sent');
            } catch (e) {
              console.error('[pair] send failed:', e?.message);
              end('error', 'Linked, but I could not send the Session ID. Please try again.');
            }
          }

          if (connection === 'close') {
            const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
            console.log(`[pair] connection closed (code ${code})`);
            if (code === DisconnectReason.restartRequired) {
              // WhatsApp forces one restart right after linking: reconnect with the saved credentials.
              try { current.ev.removeAllListeners(); } catch {}
              return open(false);
            }
            end('error', `WhatsApp closed the connection (code ${code ?? 'unknown'}). Please try again.`);
          }
        });

        if (first && mode === 'pair') {
          await delay(1500);
          const raw = await current.requestPairingCode(number);
          emit({ type: 'code', code: raw.match(/.{1,4}/g).join('-') });
        }
      } catch (e) {
        console.error('[pair] failed:', e?.message);
        end('error', 'Could not start. Please try again in a minute.');
      }
    }

    open(true);
  });
}
