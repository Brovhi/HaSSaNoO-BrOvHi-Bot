import axios from 'axios';
import yts from 'yt-search';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Download YouTube audio',
    aliases: ['song', 'ytmp3'],
    
    async run({ m, message, msg, reply, sock, client, args, text }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

            let query = args && args.length > 0 ? args.join(' ') : '';
            if (!query) return await reply('⚠️ Example: .play Saiyaara');

            await reply(`⏳ Searching for "${query}"...`);

            // 🔍 Search YouTube
            const search = await yts(query);
            const video = search.videos[0];
            if (!video) throw new Error('Song not found.');

            const ytUrl = video.url;
            const title = video.title;

            await reply(`⬇️ Downloading: ${title}...`);

            let audioUrl = null;

            // 🟢 API 1: Siputzx
            try {
                const res = await axios.get(`https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(ytUrl)}`, { timeout: 20000 });
                if (res.data?.status && res.data?.data?.url) {
                    audioUrl = res.data.data.url;
                }
            } catch (e) { console.log('Play API 1 failed'); }

            // 🟢 API 2: Nexoracle
            if (!audioUrl) {
                try {
                    const res = await axios.get(`https://api.nexoracle.com/downloader/ytmp3?apikey=free&url=${encodeURIComponent(ytUrl)}`, { timeout: 20000 });
                    if (res.data?.status && (res.data?.result?.url || res.data?.result?.dlink)) {
                        audioUrl = res.data.result.url || res.data.result.dlink;
                    }
                } catch (e) { console.log('Play API 2 failed'); }
            }

            if (!audioUrl) throw new Error('All audio servers are busy. Try again.');

            // 📥 Audio Buffer download
            const audioRes = await axios.get(audioUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(audioRes.data);

            const caption = `🎵 *${title}*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            // Send Audio
            await clientObj.sendMessage(chatId, { 
                audio: buffer, 
                mimetype: 'audio/mpeg', 
                fileName: `${title.replace(/[^a-zA-Z0-9 ]/g, '')}.mp3`,
                caption: caption 
            }, { quoted: msgObj });

        } catch (err) {
            console.error('Play Error:', err.message);
            await reply(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
