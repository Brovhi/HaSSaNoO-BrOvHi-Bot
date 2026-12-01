import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const yt = require('@denzy-official/youtube_scraper');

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

            // 🛡️ 1. If it's not a direct URL, search for it
            if (!query.includes('youtube.com') && !query.includes('youtu.be')) {
                await reply(`🔍 Searching YouTube for "${query}"...`);
                const searchResult = await yt.search(query);
                
                if (!searchResult || !searchResult.results || searchResult.results.length === 0) {
                    throw new Error('Video not found on YouTube.');
                }
                targetUrl = searchResult.results[0].url;
                title = searchResult.results[0].title;
            }

            await reply(`⬇️ Downloading Video: ${title}...`);

            // 🟢 2. Fetch the video link using the scraper
            const result = await yt.ytmp4(targetUrl);
            
            if (!result || !result.status || !result.download || !result.download.url) {
                throw new Error('Failed to extract video link from YouTube.');
            }

            const videoUrl = result.download.url;
            // Use the title from the result if available (more accurate)
            if (result.metadata && result.metadata.title) {
                title = result.metadata.title;
            }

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
