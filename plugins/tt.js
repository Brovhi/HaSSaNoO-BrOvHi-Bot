import { tiktok } from '../lib/social.js';
import { findUrl, job, sendItems } from '../lib/media.js';

const RE = /https?:\/\/(?:[a-z]+\.)?tiktok\.com\/[^\s]+/i;

export default {
  name: 'tt',
  aliases: ['tiktok'],
  category: 'Download',
  description: 'Download a TikTok video',
  usage: '.tt <link>',
  async run(ctx) {
    const url = findUrl(ctx, RE);
    if (!url) return ctx.reply('🎵 Usage: *.tt <TikTok link>*');
    await job(ctx, async () => {
      const { items, caption } = await tiktok(url);
      await sendItems(ctx, items, caption);
    });
  },
};
