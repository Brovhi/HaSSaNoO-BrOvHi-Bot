import axios from 'axios';

// 👇 Aapki Jamendo Client ID
const JAMENDO_CLIENT_ID = '21eb5ee6';

export default {
    name: 'music',
    category: 'Downloader',
    description: 'Search and download music from Jamendo',
    aliases: ['jamendo', 'song'],
    
    async run({ m, message, msg, reply, sock, client, args }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

            const query = args.length > 0 ? args.join(' ') : '';
            if (!query) return await reply('⚠️ Example: .music lofi chill');

            await reply(`🔍 Searching Jamendo for "${query}"...`);

            // 🟢 Jamendo API Request
            const apiUrl = `https://api.jamendo.com/v3.0/tracks/?client_id=${JAMENDO_CLIENT_ID}&format=json&limit=1&search=${encodeURIComponent(query)}&audioformat=mp32`;
            
            const res = await axios.get(apiUrl, { timeout: 15000 });
            
            if (!res.data || !res.data.results || res.data.results.length === 0) {
                throw new Error('Song not found. Try a different keyword.');
            }

            const track = res.data.results[0];
            const title = track.name;
            const artist = track.artist_name;
            const audioUrl = track.audio; // Direct MP3 link
            const artwork = track.image; // Album art

            if (!audioUrl) throw new Error('Audio URL not found.');

            await reply(`⬇️ Downloading: ${title} by ${artist}...`);

            // 📥 Download Audio Buffer
            const audioRes = await axios.get(audioUrl, { 
                responseType: 'arraybuffer',
                timeout: 30000
            });
            const buffer = Buffer.from(audioRes.data);

            if (!buffer || buffer.length === 0) throw new Error('Downloaded audio is empty.');

            const safeTitle = title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'Audio';

            // 🎵 Send Audio
            await clientObj.sendMessage(chatId, { 
                audio: buffer, 
                mimetype: 'audio/mpeg', 
                fileName: `${safeTitle}.mp3`,
                ptt: false,
                caption: `🎵 *${title}*\n\n👤 *Artist:* ${artist}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`
            }, { quoted: msgObj });

        } catch (err) {
            console.error('Jamendo Error:', err.message);
            await reply(`❌ *Failed to fetch music!*\n\n*Reason:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
