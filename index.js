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
import * as Baileys from '@whiskeysockets/baileys';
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
let failures = 0; // consecutive failed connects (used for back-off)

/** Asks WhatsApp for the current Web version. Old/stale versions cause the 405 loop. */
async function getWaVersion() {
  for (const name of ['fetchLatestWaWebVersion', 'fetchLatestBaileysVersion']) {
    try {
      const r = await Baileys[name]?.();
      if (r?.version && r.isLatest !== false) {
        log(`🌐 WhatsApp Web version: ${r.version.join('.')} (${name})`);
        return r.version;
      }
    } catch (e) {
      console.error(`[version] ${name} failed:`, e?.message);
    }
  }
  log('⚠️ Could not fetch the latest WhatsApp version, using the built-in one.');
  return undefined;
}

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

    const version = await getWaVersion();

    sock = makeWASocket({
      ...(version ? { version } : {}),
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
        failures = 0;
        log(`✅ ${config.botName} connected as ${current.user?.id}`);
        refreshBlocklist(current);// 👇 YEH CODE LINE 113 KE NEECHE PASTE KAREIN 👇
try {
    const botNumber = current.user.id.split(':')[0];
    const botJid = `${botNumber}@s.whatsapp.net`;
    const ownerJid = `${config.ownerNumber}@s.whatsapp.net`;

    const startMessage = 
        `╭━━━〔 🤖 *${config.botName}* 〕━━━╮\n` +
        `┃ ✅ *Bot Successfully Started!*\n` +
        `┃ ⏱️ *Time:* ${new Date().toLocaleString()}\n` +
        `┃ ⚡ *Status:* Online & Ready\n` +
        `┃ 🔰 *Prefix:* ${config.prefix}\n` +
        `╰━━━━━━━━━━━━━━━━━━━━╯\n\n` +
        `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

    await current.sendMessage(botJid, { text: startMessage });
    
    if (config.ownerNumber && ownerJid !== botJid) {
        await current.sendMessage(ownerJid, { text: startMessage });
    }
} catch (error) {
    log('⚠️ Could not send startup message:', error.message);
}
// 👆 YAHAN TAK 👆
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
          // Normal drops: 3 s. Repeated failures (e.g. 405): wait longer so WhatsApp doesn't flag us.
          failures++;
          const delayMs = failures <= 2 ? 3000 : Math.min(60_000, 5000 * 2 ** (failures - 2));
          log(`🔄 Reconnecting in ${Math.round(delayMs / 1000)} seconds… (attempt ${failures})`);
          setTimeout(start, delayMs);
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
    
