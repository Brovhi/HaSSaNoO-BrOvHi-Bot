import './ffmpeg.js'; // must load before wa-sticker-formatter
import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { getMediaTarget, downloadMedia, job } from './media.js';

const clean = (n = '') => n.replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 25);

export default {
  name: 'take',
  aliases: ['steal'],
  category: 'Tools',
  description: 'Re-save a sticker with a new pack name',
  usage: 'Reply to a sticker: .take  or  .take pack|author',
  async run(ctx) {
    const target = getMediaTarget(ctx);
    if (!target || target.type !== 'stickerMessage') {
      return ctx.reply('🏷️ Reply to a *sticker* with *.take* (or *.take pack|author*).');
    }
    const [pack, author] = ctx.text.split('|').map((s) => s.trim());
    await job(ctx, async () => {
      const input = await downloadMedia(ctx, target);
      const sticker = new Sticker(input, {
        pack: pack || clean(ctx.pushName) || ctx.config.botName,
        author: author || ctx.config.botName,
        type: StickerTypes.FULL,
        quality: 50,
      });
      await ctx.sock.sendMessage(ctx.jid, { sticker: await sticker.toBuffer() }, { quoted: ctx.msg });
    });
  },
};
