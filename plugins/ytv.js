import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// Aapka pehle se installed package
const { youtube } = require('btch-downloader'); 
// Search ke liye yt-search
const yts = require('yt-search'); 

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

            // 🛡️ 1. Search karein agar link nahi hai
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

            // 🟢 2. btch-downloader use karein
            const data = await youtube(targetUrl);
            
            // Response structure ko handle karein
            let videoUrl = null;
            if (Array.isArray(data) && data.length > 0) {
                videoUrl = data[0].url || data[0].download_url;
            } else if (data && data.url) {
                videoUrl = data.url;
            } else if (data && data.result && data.result.url) {
                videoUrl = data.result.url;
            }

            if (!videoUrl) {
                throw new Error('Could not extract video link. The video might be restricted.');
            }

            // 📥 3. Video download karein
            const videoRes = await fetch(videoUrl);
            if (!videoRes.ok) throw new Error('Failed to download file.');
            
            const buffer = Buffer.from(await videoRes.arrayBuffer());

            if (!buffer || buffer.length === 0) throw new Error('Downloaded video is empty.');

            // ⚠️ WhatsApp Limit Check
            if (buffer.length > 60 * 1024 * 1024) {
                throw new Error('Video is larger than 60MB. WhatsApp cannot send it.');
            }

            // 🎬 4. Send Video
            await sock.sendMessage(jid, { 
                video: buffer, 
                mimetype: 'video/mp4', 
                caption: `🎬 *${title}*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`
            }, { quoted: msg });

        } catch (err) {
            console.error('YTV Error:', err.message);
            await reply(`❌ *Failed to download video!*\n\n*Reason:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
