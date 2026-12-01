import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { ytmp4 } = require('@kelvdra/scraper');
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

            let ytUrl = null;
            let title = 'YouTube Video';

            // 🛡️ 1. Check if Link or Name
            if (query.includes('youtube.com') || query.includes('youtu.be')) {
                ytUrl = query.split(' ').find(w => w.includes('http'));
            } else {
                await reply(`🔍 Searching YouTube for "${query}"...`);
                const search = await yts(query);
                if (!search.videos || search.videos.length === 0) {
                    throw new Error('Video not found on YouTube.');
                }
                ytUrl = search.videos[0].url;
                title = search.videos[0].title;
            }

            await reply(`⬇️ Downloading Video: ${title}...`);

            // 🟢 2. Fetch Video Link via @kelvdra/scraper
            // Aap yahan quality set kar sakte hain: '360', '480', '720', '1080'
            const result = await ytmp4(ytUrl, '360'); 
            
            // Check if library successfully returned a link
            if (!result || !result.status || !result.result || !result.result.url) {
                throw new Error('Failed to extract video link from YouTube.');
            }

            const videoUrl = result.result.url;
            // If library provides title, use it
            if (result.result.title) {
                title = result.result.title;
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
