import { InstagramScraper } from '@aduptive/instagram-scraper';

const scraper = new InstagramScraper();

export default {
    name: 'ig',
    category: 'Downloader',
    description: 'Download Instagram reels, posts, and carousels',
    aliases: ['instagram', 'igdl'],
    usage: '.ig <instagram_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();

            if (!url || !/instagram\.com\/(reel|p|tv)\//i.test(url)) {
                return await reply(
                    '📸 *Instagram Downloader*\n\n' +
                    '*Usage:* `.ig <instagram_url>`\n' +
                    '*Example:* `.ig https://www.instagram.com/reel/ABC123/`'
                );
            }

            await reply('⏳ Fetching Instagram media...');

            // The scraper returns a result object, not a direct array
            const result = await scraper.getPost(url);

            if (!result.success || !result.post?.media_items?.length) {
                throw new Error(result.error || 'No media found. The post may be private or unavailable.');
            }

            const items = result.post.media_items;
            const firstItem = items[0];

            // Download the direct URL from the scraper
            const mediaRes = await fetch(firstItem.url);
            if (!mediaRes.ok) throw new Error('Failed to download media file.');

            const buffer = Buffer.from(await mediaRes.arrayBuffer());

            if (firstItem.type === 'video') {
                await sock.sendMessage(
                    jid,
                    {
                        video: buffer,
                        caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑',
                        mimetype: 'video/mp4',
                    },
                    { quoted: msg }
                );
            } else if (firstItem.type === 'image') {
                await sock.sendMessage(
                    jid,
                    {
                        image: buffer,
                        caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑',
                    },
                    { quoted: msg }
                );
            } else {
                throw new Error(`Unsupported media type: ${firstItem.type}`);
            }

            if (items.length > 1) {
                await reply(`ℹ️ This post has ${items.length} items. Sent the first one.`);
            }

        } catch (err) {
            console.error('IG error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
