export default {
    name: 'ig',
    category: 'Downloader',
    description: 'Download Instagram reels',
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

            // 1. Hit Instagram's public embed endpoint to get the media URL
            const embedUrl = `https://www.instagram.com/p/${extractShortcode(url)}/embed/captioned/`;
            const res = await fetch(embedUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                },
            });

            if (!res.ok) {
                throw new Error('Could not fetch the Instagram post. It may be private.');
            }

            const html = await res.text();

            // 2. Extract the direct video URL from the embed page
            const videoMatch = html.match(/"video_url":"([^"]+)"/);
            const imageMatch = html.match(/"display_url":"([^"]+)"/);

            if (!videoMatch && !imageMatch) {
                throw new Error('No downloadable media found in this post.');
            }

            const mediaUrl = (videoMatch ? videoMatch[1] : imageMatch[1]).replace(/\\u0026/g, '&');
            const isVideo = !!videoMatch;

            // 3. Download and send
            const mediaRes = await fetch(mediaUrl);
            if (!mediaRes.ok) throw new Error('Failed to download media file.');

            const buffer = Buffer.from(await mediaRes.arrayBuffer());

            await sock.sendMessage(
                jid,
                isVideo
                    ? { video: buffer, caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑', mimetype: 'video/mp4' }
                    : { image: buffer, caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑' },
                { quoted: msg }
            );

        } catch (err) {
            console.error('IG error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    },
};

// Helper to pull the shortcode from any Instagram URL
function extractShortcode(url) {
    const match = url.match(/\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/);
    return match ? match[1] : null;
}
