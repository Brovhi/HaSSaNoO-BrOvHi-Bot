import { igdl } from 'ultra-igdl'; // Correct import for ultra-igdl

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

            const result = await igdl(url);

            if (!result || result.code !== 200 || !result.media?.length) {
                throw new Error(result.message || 'No media found. The post may be private or unavailable.');
            }

            // Download and send the first media item
            const [item] = result.media;
            const response = await fetch(item.url);
            const buffer = Buffer.from(await response.arrayBuffer());

            if (item.type === 'video') {
                await sock.sendMessage(
                    jid,
                    {
                        video: buffer,
                        caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑',
                        mimetype: 'video/mp4',
                    },
                    { quoted: msg }
                );
            } else if (item.type === 'image') {
                await sock.sendMessage(
                    jid,
                    {
                        image: buffer,
                        caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑',
                    },
                    { quoted: msg }
                );
            } else {
                throw new Error(`Unsupported media type: ${item.type}`);
            }

            // Notify if it's a carousel with more items
            if (result.media.length > 1) {
                await reply(`ℹ️ This post has ${result.media.length} items. Sent the first one.`);
            }

        } catch (err) {
            console.error('IG error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
