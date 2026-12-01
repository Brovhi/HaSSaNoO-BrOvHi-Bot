// .vv — reply to a view-once photo/video/voice note to get a normal copy.
//   .vv      sends it in the same chat
//   .vv me   sends it privately to your own "Message yourself" chat
//
// How it works: the bot saves view-once media in memory THE MOMENT IT ARRIVES (WhatsApp often
// strips the media from replies later). So the bot must be online when the view-once is sent.
// Owner-only by default (it reveals other people's private media). Set OWNER_ONLY = false to open it up.
import { jidNormalizedUser } from '@whiskeysockets/baileys';
import { getContent } from '../lib/utils.js';
import { downloadMedia, job } from './media.js';

const OWNER_ONLY = true;
const TYPES = ['imageMessage', 'videoMessage', 'audioMessage'];
const MAX_ITEM = 30 * 1024 * 1024;   // skip anything bigger than 30 MB
const MAX_TOTAL = 80 * 1024 * 1024;  // total RAM used by the cache
const TTL = 6 * 60 * 60 * 1000;      // keep for 6 hours

const cache = new Map(); // message id -> { type, buf, caption, ptt, t }
let total = 0;

function drop(id) {
  const it = cache.get(id);
  if (it) { total -= it.buf.length; cache.delete(id); }
}
function put(id, item) {
  drop(id);
  cache.set(id, item);
  total += item.buf.length;
  while (total > MAX_TOTAL && cache.size) drop(cache.keys().next().value); // evict oldest
}
setInterval(() => {
  const now = Date.now();
  for (const [id, it] of cache) if (now - it.t > TTL) drop(id);
}, 10 * 60 * 1000).unref();

const toContent = (item) =>
  item.type === 'imageMessage' ? { image: item.buf, caption: item.caption }
  : item.type === 'videoMessage' ? { video: item.buf, mimetype: 'video/mp4', caption: item.caption }
  : { audio: item.buf, mimetype: 'audio/mp4', ptt: item.ptt };

export default {
  name: 'vv',
  aliases: ['viewonce', 'reveal'],
  category: 'Tools',
  description: 'Open a view-once photo/video/voice note',
  usage: 'Reply to a view-once message: .vv  or  .vv me',
  owner: OWNER_ONLY,

  // Runs on every incoming message: save view-once media right away.
  async onMessage(sock, msg, content) {
    if (msg.key.fromMe) return;
    const type = TYPES.find((t) => content[t]);
    if (!type) return;
    const raw = msg.message || {};
    const wrapped = raw.viewOnceMessage || raw.viewOnceMessageV2 || raw.viewOnceMessageV2Extension;
    if (!wrapped && !content[type].viewOnce) return; // not a view-once

    const buf = await downloadMedia({ sock }, { msg });
    if (!buf?.length || buf.length > MAX_ITEM) return;
    put(msg.key.id, {
      type, buf, t: Date.now(),
      caption: content[type].caption || undefined,
      ptt: !!content[type].ptt,
    });
  },

  async run(ctx) {
    if (!ctx.quoted) {
      return ctx.reply('👁️ Reply to a *view-once* photo, video or voice note with *.vv*  (or *.vv me* to get it privately).');
    }

    let item = cache.get(ctx.quoted.id);
    if (!item) {
      // Fallback: try the quoted copy (works only if WhatsApp kept the media in it)
      const q = ctx.quoted.message ? getContent(ctx.quoted.message) : null;
      const type = q && TYPES.find((t) => q[t]);
      if (type) {
        try {
          const buf = await downloadMedia(ctx, {
            msg: {
              key: { remoteJid: ctx.jid, id: ctx.quoted.id, participant: ctx.quoted.participant, fromMe: false },
              message: ctx.quoted.message,
            },
          });
          item = { type, buf, caption: q[type].caption || undefined, ptt: !!q[type].ptt };
        } catch { /* handled below */ }
      }
    }
    if (!item) {
      return ctx.reply('❌ I don\'t have that one. I can only open view-once messages that arrived *while the bot was online* (and within the last 6 hours).');
    }

    const toMe = ctx.args[0]?.toLowerCase() === 'me';
    const dest = toMe ? jidNormalizedUser(ctx.sock.user.id) : ctx.jid;
    await job(ctx, async () => {
      await ctx.sock.sendMessage(dest, toContent(item), toMe ? {} : { quoted: ctx.msg });
    });
  },
};
