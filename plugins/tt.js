const TIKWM_API = 'https://www.tikwm.com/api/';

export default {
    name: 'tt',
    category: 'Downloader',
    description: 'Download TikTok video without watermark',
    aliases: ['tiktok', 'ttdl'],
    usage: '.tt <tiktok_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();

            if (!url || !/tiktok\.com|vm\.tiktok\.com|vt\.tiktok\.com/i.test(url)) {
                return await reply(
                    '📱 *TikTok Downloader*\n\n' +
                    '*Usage:* `.tt <tiktok_url>`\n' +
                    '*Example:* `.tt https://www.tiktok.com/@user/video/1234567890`'
                );
            }

            await reply('⏳ Fetching TikTok video...');

            const apiUrl = `${TIKWM_API}?url=${encodeURIComponent(url)}&hd=1`;
            const res = await fetch(apiUrl);
            const json = await res.json();

            if (json.code !== 0 || !json.data?.play) {
                throw new Error(json.msg || 'Failed to fetch video. The link might be private or invalid.');
            }

            const video = json.data;
            const videoUrl = video.hdplay || video.play;
            const title = video.title || 'TikTok Video';
            const author = video.author?.unique_id || 'unknown';
            const duration = video.duration || 0;
            const cover = video.cover;

            const videoRes = await fetch(videoUrl);
            if (!videoRes.ok) throw new Error('Failed to download video file.');

            const buffer = Buffer.from(await videoRes.arrayBuffer());

            const caption =
                `🎵 *${title}*\n\n` +
                `👤 *Author:* @${author}\n` +
                `⏱️ *Duration:* ${duration}s\n\n` +
                `> Powered by 👑 HaSSaN BrOvHi 👑`;

            await sock.sendMessage(
                jid,
                {
                    video: buffer,
                    caption,
                    mimetype: 'video/mp4',
                },
                { quoted: msg }
            );

        } catch (err) {
            console.error('TT error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
