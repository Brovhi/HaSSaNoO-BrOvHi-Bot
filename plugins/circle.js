import { toWebp, addExif } from './stk.js';
import { getMediaTarget, downloadMedia, job } from './media.js';

// .circle / .round / .crop share this file; the command name picks the shape.
const SHAPES = ['circle', 'round', 'crop'];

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
    const shape = SHAPES.includes(ctx.command) ? ctx.command : 'circle';
    await job(ctx, async () => {
      const input = await downloadMedia(ctx, target);
      const webp = await toWebp(input, { shape });
      const out = addExif(webp, ctx.config.botName, ctx.config.ownerName);
      await ctx.sock.sendMessage(ctx.jid, { sticker: out }, { quoted: ctx.msg });
    });
  },
};
