import axios from 'axios';

export default {
    name: 'ig',
    category: 'Downloader',
    description: 'Download Instagram Reels/Posts',
    aliases: ['insta', 'instagram'],
    
    async run({ m, message, msg, reply, sock, client, args, text }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;
            
            // 🛡️ Link Extraction
            let url = null;
            if (args && Array.isArray(args)) {
                url = args.find(a => String(a).includes('instagram.com'));
            }
            if (!url) {
                const raw = String(msgObj?.body || text || '');
                if (raw.includes('instagram.com')) {
                    url = raw.split(' ').find(word => word.includes('instagram.com'));
                }
            }

            if (!url) return await reply('⚠️ Please provide an Instagram link. Example: .ig <link>');

            await reply('⏳ Downloading Instagram media...');

            let finalUrl = null;
            let isVideo = false;

            // 🟢 API 1: BTCH
            try {
                const res = await axios.get(`https://btch-downloader-api-green.vercel.app/api/download/instagram?url=${encodeURIComponent(url)}`, { timeout: 15000 });
                if (res.data?.success && res.data?.normalized?.media?.[0]) {
                    finalUrl = res.data.normalized.media[0].url;
                    isVideo = res.data.normalized.media[0].type === 'video';
                }
            } catch (e) { console.log('IG API 1 failed'); }

            // 🟢 API 2: Siputzx
            if (!finalUrl) {
                try {
                    const res = await axios.get(`https://api.siputzx.my.id/api/d/igdl?url=${encodeURIComponent(url)}`, { timeout: 15000 });
                    if (res.data?.status && res.data?.data?.[0]) {
                        finalUrl = res.data.data[0].url;
                        isVideo = finalUrl.includes('.mp4');
                    }
                } catch (e) { console.log('IG API 2 failed'); }
            }

            if (!finalUrl) throw new Error('Failed to fetch media. Link might be private.');

            // 📥 Buffer download
            const mediaRes = await axios.get(finalUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(mediaRes.data);

            const caption = `📸 *Instagram Downloader*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            // 🛡️ Send as Document to avoid Media Errors (like before)
            if (isVideo) {
                await clientObj.sendMessage(chatId, { 
                    document: buffer, 
                    mimetype: 'video/mp4',
                    fileName: `IG_Video_${Date.now()}.mp4`,
                    caption: caption 
                }, { quoted: msgObj });
            } else {
                await clientObj.sendMessage(chatId, { 
                    image: buffer, 
                    caption: caption 
                }, { quoted: msgObj });
            }

        } catch (err) {
            console.error('IG Error:', err.message);
            await reply(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
