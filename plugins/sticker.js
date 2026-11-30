import './ffmpeg.js'; // must load before wa-sticker-formatter
import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { getMediaTarget, downloadMedia, job } from './media.js';

// .circle / .round / .crop all use this file; the command name picks the shape.
const SHAPES = {
  circle: StickerTypes.CIRCLE,
  round: StickerTypes.ROUNDED,
  crop: StickerTypes.CROPPED,
};

export default {
  name: 'circle',
  aliases: ['round', 'crop'],
  category: 'Tools',
  description: 'Image to circle / rounded / cropped sticker',
  usage: 'Reply to an image: .circle  .round  .crop',
  async run(ctx) {
    const target = getMediaTarget(ctx);
    if (!target || target.type !== 'imageMessage') {
      return ctx.reply('🖼️ Reply to an *image* with *.circle*, *.round* or *.crop*.');
    }
    await job(ctx, async () => {
      const input = await downloadMedia(ctx, target);
      const sticker = new Sticker(input, {
        pack: ctx.config.botName,
        author: ctx.config.ownerName,
        type: SHAPES[ctx.command] || StickerTypes.CIRCLE,
        quality: 50,
      });
      await ctx.sock.sendMessage(ctx.jid, { sticker: await sticker.toBuffer() }, { quoted: ctx.msg });
    });
  },
};
