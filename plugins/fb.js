import axios from 'axios';

export default {
    name: 'fb',
    category: 'Downloader',
    description: 'Download Facebook video',
    aliases: ['facebook'],
    async run({ m, message, msg, client, sock, reply, args }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = client || sock;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

            let url = args && args.length > 0 ? args.find(a => String(a).includes('facebook') || String(a).includes('fb')) : null;
            if (!url) return await reply('⚠️ Example: .fb <facebook link>');

            await reply('⏳ Downloading Facebook video...');

            let videoUrl = null;
            try {
                const res = await axios.get(`https://btch-downloader-api-green.vercel.app/api/download/facebook?url=${encodeURIComponent(url)}`, { timeout: 20000 });
                if (res.data?.success && res.data?.normalized?.media?.[0]) videoUrl = res.data.normalized.media[0].url;
            } catch(e) {}

            if (!videoUrl) throw new Error('Failed to fetch video. Link might be private.');

            const videoRes = await axios.get(videoUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(videoRes.data);

            await clientObj.sendMessage(chatId, { 
                document: buffer, 
                mimetype: 'video/mp4',
                fileName: `FB_Video_${Date.now()}.mp4`,
                caption: `📘 *Facebook Video*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msgObj });

        } catch (err) {
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
