import axios from 'axios';
import yts from 'yt-search';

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

            if (query.includes('youtube.com') || query.includes('youtu.be')) {
                ytUrl = query.split(' ').find(w => w.includes('http'));
            } else {
                const search = await yts(query);
                if (!search.videos || search.videos.length === 0) {
                    throw new Error('Song not found on YouTube.');
                }
                ytUrl = search.videos[0].url;
                title = search.videos[0].title;
            }

            await reply(`⬇️ Downloading: ${title}...`);

            // 🟢 Using Cobalt API (Works on Heroku)
            const res = await axios.post('https://api.cobalt.tools/api/json', {
                url: ytUrl,
                isAudioOnly: true,
                aFormat: 'mp3'
            }, {
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                }
            });

            if (!res.data || !res.data.url) {
                throw new Error('Cobalt API failed to get audio.');
            }

            const audioUrl = res.data.url;

            // 📥 Download Audio
            const audioRes = await axios.get(audioUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(audioRes.data);

            const safeTitle = title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'Audio';

            await clientObj.sendMessage(chatId, { 
                audio: buffer, 
                mimetype: 'audio/mpeg', 
                fileName: `${safeTitle}.mp3`,
                ptt: false,
                caption: `🎵 *${title}*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`
            }, { quoted: msgObj });

        } catch (err) {
            console.error('Play Error:', err.message);
            await reply(`❌ *Failed to play!*\n\n*Reason:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
