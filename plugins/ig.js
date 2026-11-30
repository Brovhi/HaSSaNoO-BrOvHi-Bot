import { postfetch, download } from '@postfetch/core';

export default {
    name: 'ig',
    category: 'Downloader',
    description: 'Download Instagram reels, posts, and carousels',
    aliases: ['instagram', 'igdl'],
    usage: '.ig <instagram_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();

            if (!url || !/instagram\.com/i.test(url)) {
                return await reply(
                    '📸 *Instagram Downloader*\n\n' +
                    '*Usage:* `.ig <instagram_url>`\n' +
                    '*Example:* `.ig https://www.instagram.com/reel/ABC123/`'
                );
            }

            await reply('⏳ Fetching Instagram media...');

            // 1. Resolve the URL to media items
            const result = await postfetch(url);

            if (!result.items?.length) {
                throw new Error('No media found. The post may be private or unavailable.');
            }

            // 2. Download and send the first item (video or image)
            const [item] = result.items;
            const response = await download(item);
            const buffer = Buffer.from(await response.arrayBuffer());

            // 3. Send based on media type
            if (item.kind === 'video') {
                await sock.sendMessage(
                    jid,
                    {
                        video: buffer,
                        caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑',
                        mimetype: 'video/mp4',
                    },
                    { quoted: msg }
                );
            } else if (item.kind === 'image') {
                await sock.sendMessage(
                    jid,
                    {
                        image: buffer,
                        caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑',
                    },
                    { quoted: msg }
                );
            } else {
                throw new Error(`Unsupported media type: ${item.kind}`);
            }

            // Optional: If it's a carousel, notify about additional items
            if (result.items.length > 1) {
                await reply(`ℹ️ This post has ${result.items.length} items. Sent the first one.`);
            }

        } catch (err) {
            console.error('IG error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
