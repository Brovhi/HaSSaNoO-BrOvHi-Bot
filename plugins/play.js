import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const yt = require('chama-yt-scraper');

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Download YouTube audio',
    aliases: ['song', 'yta', 'mp3'],
    usage: '.play <song name or link>',
    
    async run({ sock, msg, jid, args, reply }) {
        try {
            let query = args && args.length > 0 ? args.join(' ') : '';
            if (!query) return await reply('🎵 *YouTube Play*\n\n*Usage:* `.play Saiyaara`\n*Example:* `.play https://youtu.be/...`');

            await reply(`⏳ Processing "${query}"...`);

            // 🟢 Direct scrape from YouTube (No third-party API)
            const result = await yt.download(query);

            if (!result || !result.status || !result.data || !result.data.downloads) {
                throw new Error('Could not extract audio link. The video might be restricted.');
            }

            // Find the audio format
            const audioFormat = result.data.downloads.find(d => d.format === 'mp3' || d.format === 'm4a');
            
            if (!audioFormat || !audioFormat.url) {
                throw new Error('No audio stream found for this video.');
            }

            const title = result.data.title || 'YouTube Audio';
            await reply(`⬇️ Downloading: ${title}...`);

            // 📥 Download audio buffer
            const audioRes = await fetch(audioFormat.url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });

            if (!audioRes.ok) throw new Error('Failed to download audio file.');

            const buffer = Buffer.from(await audioRes.arrayBuffer());

            if (!buffer || buffer.length === 0) throw new Error('Downloaded audio is empty.');

            if (buffer.length > 16 * 1024 * 1024) {
                throw new Error('Audio file is larger than 16MB. WhatsApp cannot send it.');
            }

            // 🎵 Send Audio
            const safeTitle = title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'Audio';

            await sock.sendMessage(jid, { 
                audio: buffer, 
                mimetype: 'audio/mpeg', 
                fileName: `${safeTitle}.mp3`,
                ptt: false
            }, { quoted: msg });

        } catch (err) {
            console.error('Play Error:', err.message);
            await reply(`❌ *Failed to play!*\n\n*Reason:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
