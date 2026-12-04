import axios from 'axios';

// Aapki Jamendo API Key
const JAMENDO_API_KEY = '21eb5ee6';

export default {
    name: 'music',
    category: 'Downloader',
    description: 'Search music from Jamendo',
    aliases: ['jamendo', 'song'],
    
    async run({ m, message, msg, reply, sock, client, args, text }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

            // Query nikalne ka safe tareeqa
            let query = '';
            if (args && args.length > 0) {
                query = args.join(' ');
            } else if (text) {
                query = text.replace(/^\.?(music|jamendo|song)\s*/i, '').trim();
            }

            if (!query) return await reply('⚠️ Example: .music lofi chill');

            await reply(`🔍 Searching Jamendo for "${query}"...`);

            const apiUrl = `https://api.jamendo.com/v3.0/tracks/?client_id=${JAMENDO_API_KEY}&format=json&limit=1&search=${encodeURIComponent(query)}&audioformat=mp32`;
            
            const res = await axios.get(apiUrl, { timeout: 15000 });
            
            if (!res.data || !res.data.results || res.data.results.length === 0) {
                throw new Error('Song not found on Jamendo.');
            }

            const track = res.data.results[0];
            const title = track.name;
            const artist = track.artist_name;
            const audioUrl = track.audio;

            if (!audioUrl) throw new Error('Audio URL not found.');

            await reply(`⬇️ Downloading: ${title}...`);

            const audioRes = await axios.get(audioUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(audioRes.data);

            const safeTitle = title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'Audio';

            await clientObj.sendMessage(chatId, { 
                audio: buffer, 
                mimetype: 'audio/mpeg', 
                fileName: `${safeTitle}.mp3`,
                ptt: false,
                caption: `🎵 *${title}*\n👤 *Artist:* ${artist}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`
            }, { quoted: msgObj });

        } catch (err) {
            console.error('Jamendo Error:', err.message);
            await reply(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
