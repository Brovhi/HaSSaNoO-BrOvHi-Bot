import { createRequire } from 'module';
const require = createRequire(import.meta.url);
// Naya lightweight scraper
const yt = require('@denzy-official/youtube_scraper');
import yts from 'yt-search';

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

            // 🛡️ 1. Search if it's not a direct URL
            if (!query.includes('youtube.com') && !query.includes('youtu.be')) {
                await reply(`🔍 Searching YouTube for "${query}"...`);
                const search = await yts(query);
                if (!search.videos || search.videos.length === 0) {
                    throw new Error('Video not found on YouTube.');
                }
                targetUrl = search.videos[0].url;
                title = search.videos[0].title;
            }

            await reply(`⬇️ Downloading Video: ${title}...`);

            // 🟢 2. Scraper se direct URL nikaalein
            const result = await yt.ytmp4(targetUrl);
            
            if (!result || !result.status || !result.download || !result.download.url) {
                throw new Error('Could not extract video link. YouTube might be blocking Heroku IPs.');
            }

            const videoUrl = result.download.url;
            // Agar scraper title de raha hai toh use karein
            if (result.metadata && result.metadata.title) {
                title = result.metadata.title;
            }

            // 📥 3. Video download karein
            const videoRes = await fetch(videoUrl);
            if (!videoRes.ok) throw new Error('Failed to download the video file.');
            
            const buffer = Buffer.from(await videoRes.arrayBuffer());

            if (!buffer || buffer.length === 0) throw new Error('Downloaded video is empty.');

            // ⚠️ WhatsApp Video Limit (Max 60MB)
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
