import axios from 'axios';
import yts from 'yt-search';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Download YouTube audio',
    aliases: ['song', 'yta'],
    usage: '.play <song name or link>',
    
    // Yahan humne direct ctx se jid, sock, msg uthaya hai
    async run({ sock, msg, jid, args, reply }) {
        try {
            let query = args && args.length > 0 ? args.join(' ') : '';
            if (!query) return await reply('🎵 *YouTube Play*\n\n*Usage:* `.play brovhi song`\n*Example:* `.play https://youtu.be/...`');

            await reply(`⏳ Processing "${query}"...`);

            let ytUrl = null;
            let title = 'YouTube Audio';

            // 🛡️ 1. Check Link or Name
            if (query.includes('youtube.com') || query.includes('youtu.be')) {
                ytUrl = query.split(' ').find(w => w.includes('http'));
                title = 'YouTube Audio';
            } else {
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

            // 🟢 API 1: ABZTECH
            try {
                const res1 = await axios.get(`https://api-abztech.zone.id/download/ytmp3?url=${encodeURIComponent(ytUrl)}`, { timeout: 15000 });
                if (res1.data?.status && res1.data?.download?.downloadUrl) {
                    audioUrl = res1.data.download.downloadUrl;
                }
            } catch (e) { console.log('ABZTECH API Failed'); }

            // 🟢 API 2: Siputzx
            if (!audioUrl) {
                try {
                    const res2 = await axios.get(`https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(ytUrl)}`, { timeout: 15000 });
                    if (res2.data?.status && res2.data?.data?.url) {
                        audioUrl = res2.data.data.url;
                    }
                } catch (e) { console.log('Siputzx API Failed'); }
            }

            // 🟢 API 3: Nexoracle
            if (!audioUrl) {
                try {
                    const res3 = await axios.get(`https://api.nexoracle.com/downloader/ytmp3?apikey=free&url=${encodeURIComponent(ytUrl)}`, { timeout: 15000 });
                    if (res3.data?.status && (res3.data?.result?.url || res3.data?.result?.dlink)) {
                        audioUrl = res3.data.result.url || res3.data.result.dlink;
                    }
                } catch (e) { console.log('Nexoracle API Failed'); }
            }

            if (!audioUrl) {
                throw new Error('All download servers are busy. Please try another song.');
            }

            // 📥 Download Audio Buffer
            const audioRes = await axios.get(audioUrl, { 
                responseType: 'arraybuffer',
                timeout: 30000
            });
            const buffer = Buffer.from(audioRes.data);

            if (!buffer || buffer.length === 0) throw new Error('Downloaded audio is empty.');

            // 🎵 Send Audio
            const safeTitle = title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'Audio';

            // Aapke handler ke mutabiq jid use kar rahe hain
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
