import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { igdl } = require('btch-downloader'); // CJS import, safe for ESM bots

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

            // btch-downloader resolves the URL and returns an array of media
            const data = await igdl(url);

            // Handle different response shapes from the package
            const mediaItems =
                Array.isArray(data) ? data :
                data?.result ? data.result :
                data?.data ? data.data : [];

            if (!mediaItems.length) {
                throw new Error('No downloadable media found. The post may be private.');
            }

            const first = mediaItems[0];
            const mediaUrl = first.url || first.download_url || first.video_url;
            const isVideo = (first.type || '').toLowerCase() === 'video' || /\.mp4/i.test(mediaUrl);

            if (!mediaUrl) throw new Error('Could not extract a direct media URL.');

            // Download the media
            const res = await fetch(mediaUrl);
            if (!res.ok) throw new Error('Failed to download media file.');

            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(
                jid,
                isVideo
                    ? { video: buffer, mimetype: 'video/mp4', caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑' }
                    : { image: buffer, caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑' },
                { quoted: msg }
            );

        } catch (err) {
            console.error('IG error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
