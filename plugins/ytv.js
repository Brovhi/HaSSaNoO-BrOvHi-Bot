import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const gifted = require('gifted-dls'); // Stable downloader package

export default {
    name: 'ytv',
    category: 'Downloader',
    description: 'Download YouTube videos',
    aliases: ['ytmp4', 'video'],
    usage: '.ytv <video name or link>',
    
    async run({ sock, msg, jid, args, reply }) {
        try {
            let query = args && args.length > 0 ? args.join(' ') : '';
            if (!query) return await reply('🎬 *YouTube Video*\n\n*Usage:* `.ytv Saiyaara`\n*Example:* `.ytv https://youtu.be/...`');

            await reply(`⏳ Processing "${query}"...`);

            let targetUrl = query;
            let title = 'YouTube Video';

            // 🛡️ 1. Auto-search if it's not a direct link
            if (!query.includes('youtube.com') && !query.includes('youtu.be')) {
                await reply(`🔍 Searching YouTube for "${query}"...`);
                const searchResult = await gifted.ytSearch(query); // Using gifted search
                
                if (!searchResult || !searchResult.result || searchResult.result.length === 0) {
                    throw new Error('Video not found on YouTube.');
                }
                targetUrl = searchResult.result[0].url;
                title = searchResult.result[0].title;
            }

            await reply(`⬇️ Downloading Video: ${title}...`);

            // 🟢 2. Fetch video using gifted-dls
            const result = await gifted.ytmp4(targetUrl);
            
            if (!result || !result.status || !result.download) {
                throw new Error('Failed to extract video link from YouTube.');
            }

            // Extract the highest quality link available
            const videoUrl = result.download.url || result.download.hd || result.download.sd;
            if (!videoUrl) throw new Error('No downloadable link found.');

            // 📥 3. Download Video Buffer
            const videoRes = await fetch(videoUrl);
            if (!videoRes.ok) throw new Error('Failed to download the video file.');
            
            const buffer = Buffer.from(await videoRes.arrayBuffer());

            if (!buffer || buffer.length === 0) throw new Error('Downloaded video is empty.');

            // ⚠️ WhatsApp Video Limit Check (Max 60MB to be safe)
            if (buffer.length > 60 * 1024 * 1024) {
                throw new Error('Video is larger than 60MB. WhatsApp cannot send it.');
            }

            // 🎬 4. Send Video
            const safeTitle = title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'Video';

            await sock.sendMessage(jid, { 
                video: buffer, 
                mimetype: 'video/mp4', 
                fileName: `${safeTitle}.mp4`,
                caption: `🎬 *${title}*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`
            }, { quoted: msg });

        } catch (err) {
            console.error('YTV Error:', err.message);
            await reply(`❌ *Failed to download video!*\n\n*Reason:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
