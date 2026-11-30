import { toWebp, addExif } from './stk.js';
import { getMediaTarget, downloadMedia, job } from './media.js';

export default {
  name: 'sticker',
  aliases: ['s', 'stiker'],
  category: 'Tools',
  description: 'Image/video to sticker (reply or caption)',
  usage: '.s  or  .s pack|author',
  async run(ctx) {
    const target = getMediaTarget(ctx);
    if (!target) return ctx.reply('🖼️ Reply to an image or short video with *.s*, or send one with *.s* as the caption.');
    const isVideo = target.type === 'videoMessage';
    if (isVideo && Number(target.seconds) > 10) return ctx.reply('🎞️ Video must be 10 seconds or shorter.');
    const [pack, author] = ctx.text.split('|').map((s) => s.trim());

    await job(ctx, async () => {
      const input = await downloadMedia(ctx, target);
      // A sticker in -> only rename it; image/video in -> convert first
      const webp = target.type === 'stickerMessage' ? input : await toWebp(input, { video: isVideo, shape: 'full' });
      const out = addExif(webp, pack || ctx.config.botName, author || ctx.config.ownerName);
      await ctx.sock.sendMessage(ctx.jid, { sticker: out }, { quoted: ctx.msg });
    });
  },
};
