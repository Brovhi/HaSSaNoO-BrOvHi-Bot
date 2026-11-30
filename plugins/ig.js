import { getVideo } from 'reelflow';

export default {
    name: 'ig',
    category: 'Downloader',
    description: 'Download Instagram reels',
    aliases: ['instagram', 'igdl'],
    usage: '.ig <instagram_reel_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();

            if (!url || !/instagram\.com\/(reel|p)\//i.test(url)) {
                return await reply(
                    '📸 *Instagram Downloader*\n\n' +
                    '*Usage:* `.ig <instagram_reel_url>`\n' +
                    '*Example:* `.ig https://www.instagram.com/reel/ABC123/`'
                );
            }

            await reply('⏳ Fetching Instagram reel...');

            // reelflow: one call returns the direct video URL
            const info = await getVideo(url);

            if (!info?.videoUrl) {
                throw new Error('No video found. The post may be private or not a reel.');
            }

            // Download the video buffer
            const res = await fetch(info.videoUrl);
            if (!res.ok) throw new Error('Failed to download video file.');

            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(
                jid,
                {
                    video: buffer,
                    caption: '📸 Downloaded from Instagram\n\n> Powered by 👑 HaSSaN BrOvHi 👑',
                    mimetype: 'video/mp4',
                },
                { quoted: msg }
            );

        } catch (err) {
            console.error('IG error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
