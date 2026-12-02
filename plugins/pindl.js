import axios from 'axios';

export default {
    name: 'pindl',
    category: 'Downloader',
    description: 'Download Pinterest videos and images',
    aliases: ['pinterest', 'pin'],
    usage: '.pindl <pinterest_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();
            if (!url || !url.includes('pinterest.')) {
                return await reply('📌 *Pinterest Downloader*\n\n*Usage:* `.pindl <pinterest_url>`');
            }

            await reply('⏳ Fetching Pinterest media...');

            let mediaUrl = null;
            let isVideo = false;

            // API 1: Siputzx
            try {
                const res = await axios.get(`https://api.siputzx.my.id/api/d/pinterest?url=${encodeURIComponent(url)}`, { timeout: 15000 });
                if (res.data?.status && res.data?.data?.url) {
                    mediaUrl = res.data.data.url;
                    isVideo = res.data.data.type === 'video' || mediaUrl.includes('.mp4');
                }
            } catch (e) { console.log('API 1 failed'); }

            // API 2: Nexoracle Fallback
            if (!mediaUrl) {
                try {
                    const res = await axios.get(`https://api.nexoracle.com/downloader/pinterest?apikey=free&url=${encodeURIComponent(url)}`, { timeout: 15000 });
                    if (res.data?.status && res.data?.result?.url) {
                        mediaUrl = res.data.result.url;
                        isVideo = mediaUrl.includes('.mp4');
                    }
                } catch (e) { console.log('API 2 failed'); }
            }

            if (!mediaUrl) throw new Error('Could not extract media. The link might be invalid or private.');

            // Download Media
            const mediaRes = await axios.get(mediaUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(mediaRes.data);

            if (isVideo) {
                await sock.sendMessage(jid, { video: buffer, mimetype: 'video/mp4', caption: '📌 *Downloaded from Pinterest*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑' }, { quoted: msg });
            } else {
                await sock.sendMessage(jid, { image: buffer, caption: '📌 *Downloaded from Pinterest*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑' }, { quoted: msg });
            }

        } catch (err) {
            console.error('Pinterest error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
