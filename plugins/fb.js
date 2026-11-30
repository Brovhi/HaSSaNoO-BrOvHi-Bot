import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { fbdown } = require('btch-downloader');

export default {
    name: 'fb',
    category: 'Downloader',
    description: 'Download Facebook videos',
    aliases: ['facebook', 'fbdl'],
    usage: '.fb <facebook_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();
            if (!url || !/facebook\.com|fb\.watch/i.test(url)) {
                return await reply('📘 *Facebook Downloader*\n\n*Usage:* `.fb <facebook_url>`');
            }

            await reply('⏳ Fetching Facebook video...');

            const data = await fbdown(url);
            if (!data || !data.HD && !data.Normal) {
                throw new Error('No video found. The link might be private or invalid.');
            }

            const videoUrl = data.HD || data.Normal;
            
            // Download the video
            const res = await fetch(videoUrl);
            if (!res.ok) throw new Error('Failed to download video file.');
            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, {
                video: buffer,
                mimetype: 'video/mp4',
                caption: `📘 *Downloaded from Facebook*\n\n> Powered by 👑 HaSSaN BrOvHi 👑`
            }, { quoted: msg });

        } catch (err) {
            console.error('FB error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
