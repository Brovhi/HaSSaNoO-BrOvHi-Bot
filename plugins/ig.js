import { instagram } from '@jerrycoder/instagram-api';

export default {
    name: 'ig',
    category: 'Downloader',
    description: 'Download Instagram reels and posts',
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

            // The API returns a data object with the media URL
            const result = await instagram(url);

            if (!result || !result.status || !result.data?.url) {
                throw new Error(result.message || 'No media found. The post might be private.');
            }

            const mediaUrl = result.data.url;
            const mediaType = result.data.type; // 'video' or 'image'

            // Download the direct URL
            const mediaRes = await fetch(mediaUrl);
            if (!mediaRes.ok) throw new Error('Failed to download media file.');

            const buffer = Buffer.from(await mediaRes.arrayBuffer());

            // Send based on type
            if (mediaType === 'video') {
                await sock.sendMessage(
                    jid,
                    {
                        video: buffer,
                        caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑',
                        mimetype: 'video/mp4',
                    },
                    { quoted: msg }
                );
            } else {
                await sock.sendMessage(
                    jid,
                    {
                        image: buffer,
                        caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑',
                    },
                    { quoted: msg }
                );
            }

        } catch (err) {
            console.error('IG error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
