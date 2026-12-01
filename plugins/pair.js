// .pair <number> — get a pairing code in chat, link it in WhatsApp, receive your Session ID.
//   .pair 923001234567   (normal users can only pair THEIR OWN number; owner/sudo can pair any)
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
import { userOf } from '../lib/utils.js';

const logger = pino({ level: 'silent' });
const MAX_ACTIVE = 2;        // pairing sockets at once (keeps RAM low)
const TTL = 3 * 60 * 1000;   // a pairing attempt expires after 3 minutes
const COOLDOWN = 60 * 1000;  // per-user wait between attempts

const active = new Map();    // id -> { dir, sock, timer, done, state }
const lastByUser = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [k, t] of lastByUser) if (now - t > COOLDOWN * 5) lastByUser.delete(k);
}, 5 * 60 * 1000).unref();

async function getWaVersion() {
  for (const name of ['fetchLatestWaWebVersion', 'fetchLatestBaileysVersion']) {
    try {
      const r = await Baileys[name]?.();
      if (r?.version && r.isLatest !== false) return r.version;
    } catch { /* try next */ }
  }
  return undefined;
}

function cleanup(id) {
  const s = active.get(id);
  if (!s || s.done) return;
  s.done = true;
  clearTimeout(s.timer);
  try { s.sock?.ev.removeAllListeners(); } catch {}
  try { s.sock?.end(undefined); } catch {} // never logout(): that would kill the new session
  fs.rmSync(s.dir, { recursive: true, force: true });
  active.delete(id);
}

/** Opens a temporary socket. First call returns the pairing code; later reconnects finish the link. */
async function connect(id, number, wantCode, notify) {
  const s = active.get(id);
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
            '✅ *Your Session ID* is above.\n\n' +
            '⚠️ Never share it — anyone with it controls your WhatsApp.\n' +
            'Put it in your bot as the SESSION_ID variable.',
        });
        s.state = 'sent';
        await notify('✅ Linked! Your *Session ID* was sent to your own WhatsApp chat ("Message yourself").');
      } catch (e) {
        console.error('[pair] send failed:', e?.message);
        s.state = 'error';
        await notify('❌ Linked, but I could not send the Session ID. Try *.pair* again.');
      }
      await delay(2000);
      cleanup(id);
    }

    if (connection === 'close') {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      console.log(`[pair] connection closed (code ${code}) state=${s.state}`);
      if (code === DisconnectReason.restartRequired) {
        // WhatsApp forces one restart right after the code is entered: reconnect with the saved creds.
        try { sock.ev.removeAllListeners(); } catch {}
        return connect(id, number, false, notify).catch(() => { s.state = 'error'; cleanup(id); });
      }
      if (s.state !== 'sent') {
        s.state = 'error';
        await notify('❌ Pairing failed or expired. Send *.pair* again to get a new code.');
      }
      cleanup(id);
    }
  });

  if (wantCode) {
    await delay(1500);
    return sock.requestPairingCode(number);
  }
}

async function startPairing(number, notify) {
  const id = crypto.randomBytes(8).toString('hex');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pair-'));
  const s = { dir, sock: null, timer: null, done: false, state: 'waiting' };
  s.timer = setTimeout(async () => {
    if (s.state === 'waiting') await notify('⌛ That pairing code expired. Send *.pair* to get a new one.');
    cleanup(id);
  }, TTL);
  active.set(id, s);
  try {
    const code = await connect(id, number, true, notify);
    return code.match(/.{1,4}/g).join('-');
  } catch (e) {
    cleanup(id);
    throw e;
  }
}

/** The sender's real phone number, when WhatsApp tells us (v7 may hide it behind a LID). */
function senderNumber(ctx) {
  const { key, participant } = ctx.msg;
  const pn = [key.remoteJidAlt, key.participantAlt, ctx.senderParticipant?.phoneNumber, ctx.senderParticipant?.jid, ctx.jid, key.participant, participant]
    .find((j) => typeof j === 'string' && j.endsWith('@s.whatsapp.net'));
  return pn ? userOf(pn) : null;
}

export default {
  name: 'pair',
  aliases: ['getsession', 'session'],
  category: 'General',
  description: 'Get a pairing code and your Session ID',
  usage: '.pair 923001234567',

  async run(ctx) {
    const { reply, args, isOwner } = ctx;
    const mine = senderNumber(ctx);
    const number = (args[0] || '').replace(/\D/g, '') || mine || '';

    if (number.length < 8 || number.length > 15) {
      return reply('🔗 Usage: *.pair <your number with country code>*\nExample: *.pair 923001234567*');
    }
    // Safety: normal users may only link their own number (owner/sudo can link any).
    if (!isOwner) {
      if (!mine) return reply('⚠️ I could not verify your number. Please ask the owner.');
      if (number !== mine) return reply('⛔ You can only pair *your own* number.');
    }
    if ([...active.values()].filter((x) => !x.done).length >= MAX_ACTIVE) {
      return reply('⏳ Busy right now. Try again in a minute.');
    }
    const who = mine || ctx.sender;
    if (Date.now() - (lastByUser.get(who) || 0) < COOLDOWN) {
      return reply('⏳ Please wait a minute before asking for another code.');
    }
    lastByUser.set(who, Date.now());

    await reply('⏳ Generating your pairing code…');
    const notify = (text) => ctx.sock.sendMessage(ctx.jid, { text }).catch(() => {});
    let code;
    try {
      code = await startPairing(number, notify);
    } catch (e) {
      console.error('[pair] failed to start:', e?.message);
      return reply('❌ Could not get a code right now. Try again in a minute.');
    }

    await reply(
      '🔑 *Your pairing code* (valid ~3 minutes):\n\n' +
      '1️⃣ WhatsApp → Settings → *Linked devices*\n' +
      '2️⃣ *Link a device* → *Link with phone number instead*\n' +
      '3️⃣ Enter the code below',
    );
    await ctx.sock.sendMessage(ctx.jid, { text: code });
  },
};
