import axios from 'axios';
import yts from 'yt-search';

export default {
    name: 'ytv',
    category: 'Downloader',
    description: 'Download YouTube video',
    aliases: ['video', 'ytmp4'],
    async run({ m, message, msg, client, sock, reply, args }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = client || sock;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

            let query = args && args.length > 0 ? args.join(' ') : '';
            if (!query) return await reply('⚠️ Example: .ytv Saiyaara');

            await reply(`⏳ Searching video...`);

            const search = await yts(query);
            const video = search.videos[0];
            if (!video) throw new Error('Video not found.');

            await reply(`⬇️ Downloading video...`);

            // Fallback APIs for Video
            let videoUrl = null;
            try {
                const res = await axios.get(`https://btch-downloader-api-green.vercel.app/api/download/youtube?url=${encodeURIComponent(video.url)}`, { timeout: 20000 });
                if (res.data?.success && res.data?.normalized?.media?.[0]) videoUrl = res.data.normalized.media[0].url;
            } catch(e) {}

            if (!videoUrl) {
                try {
                    const res = await axios.get(`https://api.siputzx.my.id/api/d/ytmp4?url=${encodeURIComponent(video.url)}`, { timeout: 20000 });
                    if (res.data?.status && res.data?.data?.url) videoUrl = res.data.data.url;
                } catch(e) {}
            }

            if (!videoUrl) throw new Error('Video server is down. Try again.');

            const videoRes = await axios.get(videoUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(videoRes.data);

            await clientObj.sendMessage(chatId, { 
                document: buffer, 
                mimetype: 'video/mp4',
                fileName: `${video.title}.mp4`,
                caption: `🎬 *${video.title}*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msgObj });

        } catch (err) {
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
