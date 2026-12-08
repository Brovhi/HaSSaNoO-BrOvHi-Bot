// .antidelete on|chat|off — when someone deletes a message for everyone, the bot shows you what it said.
//   on   -> sent privately to the owner        chat -> shown again in the same chat
// The bot can only show messages it saw BEFORE they were deleted (kept in memory for 2 hours).
// Set the config var ANTIDELETE=on to keep it on after Heroku restarts.
import { jidNormalizedUser } from '@whiskeysockets/baileys';
import db from '../lib/db.js';
import config from '../config.js';
import { extractText, userOf } from '../lib/utils.js';
import { getGroupMetadata } from '../lib/groupCache.js';
import * as media from './media.js';

const KEY = 'global:antidelete';
const PLACEHOLDER_OWNER = '923001234567';
const MAX_ENTRIES = 1500;
const MAX_MEDIA_ITEM = 8 * 1024 * 1024;   // don't keep files bigger than 8 MB
const MAX_MEDIA_TOTAL = 40 * 1024 * 1024; // total RAM used for saved media
const TTL = 2 * 60 * 60 * 1000;
const MEDIA_TYPES = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage'];

const cache = new Map(); // message id -> saved message
let mediaBytes = 0;

function mode() {
  const saved = db.getGroup(KEY).mode;
  if (['off', 'owner', 'chat'].includes(saved)) return saved;
  const env = String(process.env.ANTIDELETE || '').toLowerCase();
  if (env === 'on') return 'owner';
  return ['owner', 'chat'].includes(env) ? env : 'off';
}

function drop(id) {
  const it = cache.get(id);
  if (!it) return;
  if (it.buf) mediaBytes -= it.buf.length;
  cache.delete(id);
}
function put(id, item) {
  drop(id);
  cache.set(id, item);
  while ((cache.size > MAX_ENTRIES || mediaBytes > MAX_MEDIA_TOTAL) && cache.size) drop(cache.keys().next().value); // oldest first
}
setInterval(() => {
  const now = Date.now();
  for (const [id, it] of cache) if (now - it.t > TTL) drop(id);
}, 10 * 60 * 1000).unref();

/** Owner's chat. If OWNER_NUMBER was never set, use the bot's own chat so a stranger never gets it. */
function ownerJid(sock) {
  const n = String([config.ownerNumber].flat()[0] || '').replace(/\D/g, '');
  return !n || n === PLACEHOLDER_OWNER ? jidNormalizedUser(sock.user.id) : `${n}@s.whatsapp.net`;
}

const when = () => {
  const tz = process.env.BOT_TZ || 'UTC';
  return `${new Date().toLocaleString('en-GB', { timeZone: tz, hour12: false })} (${tz})`;
};

async function report(sock, revoke, id) {
  const item = cache.get(id);
  if (!item) return; // we never saw it, so there is nothing to show
  const dest = mode() === 'chat' ? item.jid : ownerJid(sock);

  let where = 'Private chat';
  if (item.jid.endsWith('@g.us')) {
    try { where = (await getGroupMetadata(sock, item.jid)).subject || 'Group'; } catch { where = 'Group'; }
  }
  const who = userOf(item.sender);
  const head =
    `🗑️ *Deleted message*\n` +
    `👤 From: @${who}${item.pushName ? ` (${item.pushName})` : ''}\n` +
    `💬 Chat: ${where}\n` +
    `🕒 ${when()}`;
  const mentions = [item.sender];

  if (!item.type) {
    return sock.sendMessage(dest, { text: `${head}\n\n${item.text}`, mentions });
  }
  const cap = [head, item.caption].filter(Boolean).join('\n\n');
  if (!item.buf) {
    return sock.sendMessage(dest, { text: `${head}\n\n(${item.type.replace('Message', '')} — the file could not be recovered)${item.caption ? `\n\n${item.caption}` : ''}`, mentions });
  }
  if (item.type === 'imageMessage') return sock.sendMessage(dest, { image: item.buf, caption: cap, mentions });
  if (item.type === 'videoMessage') return sock.sendMessage(dest, { video: item.buf, mimetype: item.mimetype || 'video/mp4', caption: cap, mentions });
  if (item.type === 'documentMessage') {
    await sock.sendMessage(dest, { document: item.buf, mimetype: item.mimetype || 'application/octet-stream', fileName: item.fileName || 'file', caption: cap, mentions });
    return;
  }
  // stickers and voice notes cannot carry a caption: send the file, then the details
  await sock.sendMessage(dest, item.type === 'stickerMessage'
    ? { sticker: item.buf }
    : { audio: item.buf, mimetype: item.mimetype || 'audio/ogg; codecs=opus', ptt: !!item.ptt });
  return sock.sendMessage(dest, { text: head, mentions });
}

export default {
  name: 'antidelete',
  aliases: ['antidel'],
  category: 'Owner',
  description: 'Show messages people delete',
  usage: '.antidelete on | chat | off',
  owner: true,

  async run(ctx) {
    const a = (ctx.args[0] || '').toLowerCase();
    const label = { off: '🔴 OFF', owner: '🟢 ON — sent privately to you', chat: '🟢 ON — shown in the same chat' };
    if (['on', 'owner'].includes(a)) { db.setGroup(KEY, { mode: 'owner' }); return ctx.reply(`🗑️ Anti-delete: ${label.owner}`); }
    if (a === 'chat') { db.setGroup(KEY, { mode: 'chat' }); return ctx.reply(`🗑️ Anti-delete: ${label.chat}`); }
    if (a === 'off') { db.setGroup(KEY, { mode: 'off' }); return ctx.reply(`🗑️ Anti-delete: ${label.off}`); }
    return ctx.reply(`🗑️ *Anti-delete:* ${label[mode()]}\n\n.antidelete on — send deleted messages to you\n.antidelete chat — show them in the same chat\n.antidelete off`);
  },

  // Runs for every incoming message (needs the latest handler.js)
  async onMessage(sock, msg, content) {
    if (mode() === 'off') return;
    const key = msg.key;
    const jid = key?.remoteJid;
    if (!jid || jid === 'status@broadcast' || jid.endsWith('@broadcast') || jid.endsWith('@newsletter')) return;

    // 1) somebody deleted a message for everyone
    const pm = content.protocolMessage;
    if (pm) {
      const isRevoke = pm.type === 0 || pm.type === 'REVOKE';
      if (isRevoke && pm.key?.id && !key.fromMe) await report(sock, msg, pm.key.id);
      return;
    }
    if (key.fromMe) return;

    // 2) remember ordinary messages so we can show them later
    const type = MEDIA_TYPES.find((t) => content[t]);
    const text = extractText(content);
    if (!type && !text) return;
    const item = { jid, sender: key.participant || jid, pushName: msg.pushName || '', type, text, t: Date.now() };
    if (type) {
      const m = content[type];
      Object.assign(item, { caption: m.caption, mimetype: m.mimetype, ptt: m.ptt, fileName: m.fileName });
    }
    put(key.id, item);

    if (type) {
      const size = Number(content[type].fileLength) || 0;
      if (size && size <= MAX_MEDIA_ITEM) {
        try {
          const buf = await media.downloadMedia({ sock }, { msg });
          if (buf?.length && cache.get(key.id) === item) { item.buf = buf; mediaBytes += buf.length; put(key.id, item); }
        } catch { /* media could not be saved: we will still report the details */ }
      }
    }
  },
};
                                      
