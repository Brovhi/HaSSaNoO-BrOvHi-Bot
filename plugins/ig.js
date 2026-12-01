import { instagram } from './social.js';
import { findUrl, job, sendItems } from './media.js';

const RE = /https?:\/\/(?:www\.)?instagram\.com\/[^\s]+/i;

export default {
  name: 'ig',
  aliases: ['instagram'],
  category: 'Download',
  description: 'Download Instagram reel/post',
  usage: '.ig <link>  (add "me" to get it privately)',
  async run(ctx) {
    const url = findUrl(ctx, RE);
    if (!url) return ctx.reply('📸 Usage: *.ig <Instagram link>*');
    await job(ctx, async () => {
      const { items, caption } = await instagram(url);
      await sendItems(ctx, items, caption);
    });
  },
};
