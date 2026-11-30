// ─────────────────────────────────────────────
//  index.js — HaSSaN BrOvHi MD : connection + events
// ─────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  makeCacheableSignalKeyStore,
  Browsers,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import qrcode from 'qrcode-terminal';

import config from './config.js';
import { loadPlugins, handleMessage, handleParticipantsUpdate } from './handler.js';
import { cachedGroupMetadata, invalidateGroup } from './lib/groupCache.js';
import { refreshBlocklist } from './lib/blocklist.js';
import { flush as flushDb } from './lib/db.js';
import { restoreSession } from './lib/session.js';

const logger = pino({ level: 'silent' });
const sessionDir = path.resolve(config.sessionName);
const log = (...a) => console.log(`[${new Date().toISOString()}]`, ...a);

// ── Global safety nets: the bot must never crash ──
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));
process.on('unhandledRejection', (reason) => console.error('[unhandledRejection]', reason));
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { flushDb(); process.exit(0); });
}

let sock = null;
let starting = false;

/** Detach everything from an old socket so reconnects never leak listeners. */
function destroySocket(s) {
  if (!s) return;
  try { s.ev.removeAllListeners(); } catch {}
  try { s.end(undefined); } catch {}
}

async function start() {
  if (starting) return;
  starting = true;
  try {
    destroySocket(sock);
    if (restoreSession(sessionDir, config.sessionId)) log('🔐 Session restored from SESSION_ID');
    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

    sock = makeWASocket({
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, logger),
      },
      logger,
      browser: Browsers.ubuntu('Chrome'),
      markOnlineOnConnect: false,
      syncFullHistory: false,          // keeps RAM low
      generateHighQualityLinkPreview: false,
      cachedGroupMetadata,
      getMessage: async () => undefined, // we don't keep message history in RAM
    });
    const current = sock;

    current.ev.on('creds.update', saveCreds);

    // Optional pairing-code login
    if (config.pairingNumber && !current.authState.creds.registered) {
      setTimeout(async () => {
        try {
          const code = await current.requestPairingCode(config.pairingNumber.replace(/\D/g, ''));
          log(`🔑 Pairing code: ${code}`);
        } catch (e) {
          console.error('[pairing] failed:', e?.message);
        }
      }, 3000);
    }

    // ── Connection lifecycle ──
    current.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
      if (qr && !config.pairingNumber) {
        log('📱 Scan this QR code with WhatsApp > Linked Devices:');
        qrcode.generate(qr, { small: true });
      }

      if (connection === 'open') {
        log(`✅ ${config.botName} connected as ${current.user?.id}`);
        refreshBlocklist(current);
      }

      if (connection === 'close') {
        const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
        log(`❌ Connection closed (code ${code})`);
        destroySocket(current);

        if (code === DisconnectReason.loggedOut && config.sessionId) {
          // The Session ID itself is dead; restoring it again would loop forever.
          log('🚪 Logged out — this SESSION_ID is no longer valid. Generate a new one.');
          fs.rmSync(sessionDir, { recursive: true, force: true });
          flushDb();
          process.exit(0);
        } else if (code === DisconnectReason.loggedOut) {
          log('🚪 Logged out — deleting session and restarting…');
          fs.rmSync(sessionDir, { recursive: true, force: true });
          setTimeout(start, 1000);
        } else if (code === DisconnectReason.connectionReplaced) {
          // Another instance took over this session; reconnecting would start a fight.
          log('⚠️ Session opened elsewhere. Stopping.');
          flushDb();
          process.exit(0);
        } else {
          log('🔄 Reconnecting in 3 seconds…');
          setTimeout(start, 3000);
        }
      }
    });

    // ── Messages ──
    current.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify' && type !== 'append') return;
      for (const msg of messages) {
        try {
          await handleMessage(current, msg);
        } catch (e) {
          console.error('[messages.upsert] error:', e);
        }
      }
    });

    // ── Group events ──
    current.ev.on('group-participants.update', async (update) => {
      try {
        invalidateGroup(update.id); // roles/members changed -> drop stale cache
        await handleParticipantsUpdate(current, update);
      } catch (e) {
        console.error('[group-participants.update] error:', e);
      }
    });
    current.ev.on('groups.update', (updates) => {
      for (const u of updates) if (u.id) invalidateGroup(u.id);
    });

    current.ev.on('blocklist.update', () => refreshBlocklist(current));
  } catch (e) {
    console.error('[start] failed:', e);
    setTimeout(start, 3000);
  } finally {
    starting = false;
  }
}

log(`🚀 Starting ${config.botName}…`);
await loadPlugins();
await start();
