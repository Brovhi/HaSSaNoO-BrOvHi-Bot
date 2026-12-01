// .vv — reply to a view-once photo/video/voice note to get a normal copy.
//   .vv      sends it in the same chat
//   .vv me   sends it privately to your own "Message yourself" chat
// Owner-only by default (it reveals other people's private media). Set OWNER_ONLY = false to open it up.
import { jidNormalizedUser } from '@whiskeysockets/baileys';
import { getContent } from '../lib/utils.js';
import { downloadMedia, job } from './media.js';

const OWNER_ONLY = true;

export default {
  name: 'vv',
  aliases: ['viewonce', 'reveal'],
  category: 'Tools',
  description: 'Open a view-once photo/video/voice note',
  usage: 'Reply to a view-once message: .vv  or  .vv me',
  owner: OWNER_ONLY,

  async run(ctx) {
    const q = ctx.quoted?.message ? getContent(ctx.quoted.message) : null;
    const type = q && ['imageMessage', 'videoMessage', 'audioMessage'].find((t) => q[t]);
    if (!type) return ctx.reply('👁️ Reply to a *view-once* photo, video or voice note with *.vv*  (or *.vv me* to get it privately).');

    const media = q[type];
    const target = {
      msg: {
        key: { remoteJid: ctx.jid, id: ctx.quoted.id, participant: ctx.quoted.participant, fromMe: false },
        message: ctx.quoted.message,
      },
    };
    const toMe = ctx.args[0]?.toLowerCase() === 'me';
    const dest = toMe ? jidNormalizedUser(ctx.sock.user.id) : ctx.jid;

    await job(ctx, async () => {
      let buf;
      try {
        buf = await downloadMedia(ctx, target);
      } catch {
        throw new Error('Could not open it. The media may have expired or already been viewed.');
      }
      const caption = media.caption || undefined;
      const content =
        type === 'imageMessage' ? { image: buf, caption }
        : type === 'videoMessage' ? { video: buf, mimetype: 'video/mp4', caption }
        : { audio: buf, mimetype: 'audio/mp4', ptt: !!media.ptt };
      await ctx.sock.sendMessage(dest, content, toMe ? {} : { quoted: ctx.msg });
    });
  },
};
