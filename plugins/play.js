import axios from 'axios';
import yts from 'yt-search';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Download YouTube audio (Link or Name)',
    aliases: ['song', 'ytmp3', 'yta'],
    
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

            // 🛡️ 1. Check if user sent a link or a name
            if (query.includes('youtube.com') || query.includes('youtu.be')) {
                ytUrl = query.split(' ').find(w => w.includes('http'));
                title = 'YouTube Audio (From Link)';
            } else {
                // Search if it's a name
                await reply(`🔍 Searching YouTube for "${query}"...`);
                const search = await yts(query);
                if (!search.videos || search.videos.length === 0) {
                    throw new Error('Song not found on YouTube.');
                }
                ytUrl = search.videos[0].url;
                title = search.videos[0].title;
            }

            await reply(`⬇️ Downloading: ${title}...`);

            let audioUrl = null;

            // 🟢 API 1: Vreden
            try {
                const res1 = await axios.get(`https://api.vreden.my.id/api/ytmp3?url=${encodeURIComponent(ytUrl)}`, { timeout: 15000 });
                if (res1.data?.status && res1.data?.result?.download?.url) {
                    audioUrl = res1.data.result.download.url;
                }
            } catch (e) { console.log('Play API 1 Failed'); }

            // 🟢 API 2: Ryzendesu
            if (!audioUrl) {
                try {
                    const res2 = await axios.get(`https://api.ryzendesu.vip/api/downloader/ytmp3?url=${encodeURIComponent(ytUrl)}`, { timeout: 15000 });
                    if (res2.data?.result && res2.data?.result?.url) {
                        audioUrl = res2.data.result.url;
                    } else if (res2.data?.url) {
                        audioUrl = res2.data.url;
                    }
                } catch (e) { console.log('Play API 2 Failed'); }
            }

            // 🟢 API 3: Nexoracle
            if (!audioUrl) {
                try {
                    const res3 = await axios.get(`https://api.nexoracle.com/downloader/ytmp3?apikey=free&url=${encodeURIComponent(ytUrl)}`, { timeout: 15000 });
                    if (res3.data?.status && res3.data?.result?.url) {
                        audioUrl = res3.data.result.url;
                    }
                } catch (e) { console.log('Play API 3 Failed'); }
            }

            if (!audioUrl) {
                throw new Error('All download servers are currently blocked. Try another song.');
            }

            // 📥 Download Audio Buffer
            const audioRes = await axios.get(audioUrl, { 
                responseType: 'arraybuffer',
                timeout: 30000
            });
            const buffer = Buffer.from(audioRes.data);

            if (!buffer || buffer.length === 0) {
                throw new Error('Downloaded audio file is empty.');
            }

            // 🎵 Send Audio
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
