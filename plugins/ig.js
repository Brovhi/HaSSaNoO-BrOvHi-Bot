import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { igdl } = require('btch-downloader');

export default {
    name: 'ig',
    category: 'Downloader',
    description: 'Download Instagram reels and posts',
    aliases: ['instagram', 'igdl'],
    usage: '.ig <instagram_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();

            // 👇 FIX: Ab yeh har qism ka Instagram link accept karega (reel, reels, p, tv, share)
            if (!url || !url.includes('instagram.com')) {
                return await reply(
                    '📸 *Instagram Downloader*\n\n' +
                    '*Usage:* `.ig <instagram_url>`\n' +
                    '*Example:* `.ig https://www.instagram.com/reel/ABC123/`'
                );
            }

            await reply('⏳ Fetching Instagram media...');

            const data = await igdl(url);
            
            // Log the raw data to the console so we can debug if it fails again
            console.log('[IG Debug] Raw API Response:', JSON.stringify(data, null, 2));

            // 🔍 Safely find the media URL regardless of how the API nests it
            let mediaUrl = null;
            const possibleSources = [
                data?.url,
                data?.result?.url,
                data?.data?.url,
                data?.result,
                data?.data,
                data
            ];

            for (const source of possibleSources) {
                if (!source) continue;
                // If it's an array, take the first item
                if (Array.isArray(source) && source.length > 0) {
                    mediaUrl = source[0]?.url || source[0]?.download_url || source[0];
                    if (typeof mediaUrl === 'object') mediaUrl = null; 
                } 
                // If it's a direct string
                else if (typeof source === 'string' && source.startsWith('http')) {
                    mediaUrl = source;
                }
                // If it's an object with a URL
                else if (source?.url) {
                    mediaUrl = source.url;
                }

                if (mediaUrl) break; // Stop once we find a valid URL
            }

            if (!mediaUrl || typeof mediaUrl !== 'string') {
                throw new Error('No downloadable media found. The post may be private or the link is invalid.');
            }

            const isVideo = mediaUrl.includes('.mp4') || !mediaUrl.includes('.jpg');
            const res = await fetch(mediaUrl);
            if (!res.ok) throw new Error('Failed to download the media file from Instagram.');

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
