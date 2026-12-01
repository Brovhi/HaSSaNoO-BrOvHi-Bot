import axios from 'axios';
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

            // 🛡️ 1. Check Link or Name
            if (query.includes('youtube.com') || query.includes('youtu.be')) {
                ytUrl = query.split(' ').find(w => w.includes('http'));
                title = 'YouTube Video';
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

            let videoUrl = null;

            // 🟢 API 1: ABZTECH
            try {
                const res1 = await axios.get(`https://api-abztech.zone.id/download/ytmp4?url=${encodeURIComponent(ytUrl)}`, { timeout: 15000 });
                if (res1.data?.status && res1.data?.download?.downloadUrl) {
                    videoUrl = res1.data.download.downloadUrl;
                }
            } catch (e) { console.log('ABZTECH API Failed'); }

            // 🟢 API 2: Siputzx
            if (!videoUrl) {
                try {
                    const res2 = await axios.get(`https://api.siputzx.my.id/api/d/ytmp4?url=${encodeURIComponent(ytUrl)}`, { timeout: 15000 });
                    // Check different possible structures
                    if (res2.data?.status && (res2.data?.data?.url || res2.data?.data?.mp4)) {
                        videoUrl = res2.data.data.url || res2.data.data.mp4;
                    }
                } catch (e) { console.log('Siputzx API Failed'); }
            }

            // 🟢 API 3: Nexoracle
            if (!videoUrl) {
                try {
                    const res3 = await axios.get(`https://api.nexoracle.com/downloader/ytmp4?apikey=free&url=${encodeURIComponent(ytUrl)}`, { timeout: 15000 });
                    if (res3.data?.status && (res3.data?.result?.url || res3.data?.result?.dlink)) {
                        videoUrl = res3.data.result.url || res3.data.result.dlink;
                    }
                } catch (e) { console.log('Nexoracle API Failed'); }
            }

            if (!videoUrl) {
                throw new Error('All video servers are currently busy. Try another video.');
            }

            // 📥 Download Video Buffer
            const videoRes = await axios.get(videoUrl, { 
                responseType: 'arraybuffer',
                timeout: 60000 // 60 seconds for video
            });
            const buffer = Buffer.from(videoRes.data);

            if (!buffer || buffer.length === 0) throw new Error('Downloaded video is empty.');

            // ⚠️ WhatsApp Video Limit Check (Approx 60MB to be safe)
            if (buffer.length > 60 * 1024 * 1024) {
                throw new Error('Video is larger than 60MB. WhatsApp cannot send it.');
            }

            // 🎬 Send Video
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
