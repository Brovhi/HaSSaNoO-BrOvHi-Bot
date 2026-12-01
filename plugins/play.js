import { ytmp3, search } from '@kelvdra/scraper';
import axios from 'axios';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Download YouTube audio',
    aliases: ['song', 'yta'],
    
    async run({ m, message, msg, reply, sock, client, args, text }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

            let query = args && args.length > 0 ? args.join(' ') : '';
            if (!query) return await reply('⚠️ Example: .play Saiyaara');

            await reply(`⏳ Processing "${query}"...`);

            let ytUrl = null;
            let title = 'YouTube Audio';

            // Agar link diya hai toh direct use karein
            if (query.includes('youtube.com') || query.includes('youtu.be')) {
                ytUrl = query.split(' ').find(w => w.includes('http'));
                title = 'YouTube Audio';
            } else {
                // Agar naam diya hai toh search karein
                await reply(`🔍 Searching YouTube for "${query}"...`);
                const searchResult = await search(query);
                if (!searchResult || searchResult.length === 0) {
                    throw new Error('Song not found on YouTube.');
                }
                ytUrl = searchResult[0].url;
                title = searchResult[0].title;
            }

            await reply(`⬇️ Downloading: ${title}...`);

            // 🎵 Library se direct MP3 URL nikaalein
            const result = await ytmp3(ytUrl, 'mp3');
            if (!result || !result.download || !result.download.url) {
                throw new Error('Library returned no audio URL.');
            }

            const audioUrl = result.download.url;
            const finalTitle = result.metadata?.title || title;

            // 📥 Audio Buffer download
            const audioRes = await axios.get(audioUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(audioRes.data);

            if (!buffer || buffer.length === 0) throw new Error('Downloaded file is empty.');

            // 🎵 Audio send
            const safeTitle = finalTitle.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'Audio';

            await clientObj.sendMessage(chatId, { 
                audio: buffer, 
                mimetype: 'audio/mpeg', 
                fileName: `${safeTitle}.mp3`,
                ptt: false,
                caption: `🎵 *${finalTitle}*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`
            }, { quoted: msgObj });

        } catch (err) {
            console.error('Play Error:', err.message);
            await reply(`❌ *Failed to play!*\n\n*Reason:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
