import '../lib/ffmpeg.js'; // must load before wa-sticker-formatter
import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { getMediaTarget, downloadMedia, job } from '../lib/media.js';

export default {
  name: 'sticker',
  aliases: ['s', 'stiker'],
  category: 'Tools',
  description: 'Image/video to sticker (reply or caption)',
  usage: '.s  or  .s pack|author',
  async run(ctx) {
    const target = getMediaTarget(ctx);
    if (!target) return ctx.reply('🖼️ Reply to an image or short video with *.s*, or send one with *.s* as the caption.');
    if (target.type === 'videoMessage' && Number(target.seconds) > 10) {
      return ctx.reply('🎞️ Video must be 10 seconds or shorter.');
    }
    const [pack, author] = ctx.text.split('|').map((s) => s.trim());

    await job(ctx, async () => {
      const input = await downloadMedia(ctx, target);
      const sticker = new Sticker(input, {
        pack: pack || ctx.config.botName,
        author: author || ctx.config.ownerName,
        type: StickerTypes.FULL,
        quality: 50,
      });
      await ctx.sock.sendMessage(ctx.jid, { sticker: await sticker.toBuffer() }, { quoted: ctx.msg });
    });
  },
};
