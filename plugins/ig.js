import downloader from 'primesave-dl';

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

            // The package handles the API/scraping internally
            const result = await downloader(url);

            if (!result.success) {
                throw new Error(result.error || 'Could not fetch media. The post might be private.');
            }

            // Find the best video or image option
            const mediaOptions = result.options || [];
            const bestOption = mediaOptions.find(o => o.type === 'Video') || mediaOptions.find(o => o.type === 'Image');

            if (!bestOption) {
                throw new Error('No downloadable video or image found in this post.');
            }

            // Download the direct URL
            const mediaRes = await fetch(bestOption.url);
            if (!mediaRes.ok) throw new Error('Failed to download media file.');

            const buffer = Buffer.from(await mediaRes.arrayBuffer());

            // Send based on type
            if (bestOption.type === 'Video') {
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
