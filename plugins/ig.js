export default {
    name: 'ig',
    category: 'Downloader',
    description: 'Download Instagram reels and posts',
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

            // Direct API call — no npm packages needed
            const apiUrl = `https://api.siputzx.my.id/api/d/ig?url=${encodeURIComponent(url)}`;
            const res = await fetch(apiUrl);
            const json = await res.json();

            if (!json.status || !json.data || json.data.length === 0) {
                throw new Error('Could not fetch media. The post might be private or the API is down.');
            }

            const mediaItems = json.data;
            const firstItem = mediaItems[0];
            const mediaUrl = firstItem.url;
            
            // Check if it's a video based on the URL extension
            const isVideo = mediaUrl.includes('.mp4') || !mediaUrl.includes('.jpg');

            // Download the media directly into memory
            const mediaRes = await fetch(mediaUrl);
            if (!mediaRes.ok) throw new Error('Failed to download media file.');

            const buffer = Buffer.from(await mediaRes.arrayBuffer());

            // Send based on type
            if (isVideo) {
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
