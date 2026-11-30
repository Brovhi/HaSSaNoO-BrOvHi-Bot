export default {
    name: 'tiktok',
    category: 'Downloader', // 👈 Menu mein Downloader section mein show hoga
    description: 'Download TikTok video without watermark',
    aliases: ['tt', 'tiktokdl'],
    usage: '.tt <tiktok link>',
    
    async run({ m, sock, reply }) {
        try {
            // 🛡️ Safe Text Extraction (Har framework ke liye)
            const text = m?.body || m?.text || m?.message?.conversation || m?.message?.extendedTextMessage?.text || '';
            
            // Link nikalne ki koshish (text ya reply se)
            let urlMatch = text.match(/https?:\/\/[^\s]+/g);
            let url = urlMatch ? urlMatch[0] : null;

            if (!url && m?.quoted?.text) {
                const quotedMatch = m.quoted.text.match(/https?:\/\/[^\s]+/g);
                url = quotedMatch ? quotedMatch[0] : null;
            }

            // Check valid TikTok link
            if (!url || !url.includes('tiktok.com')) {
                return await reply(`╭━━━━━•❥•━━━━━╮\n   🎵 *TIKTOK DL* 🎵\n╰━━━━━•❥•━━━━━╯\n\n*Example :*\n.tt <tiktok link>\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
            }

            await reply('_⏳ Downloading TikTok video..._');

            // TikWM API (No watermark HD video)
            const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`;
            const res = await fetch(apiUrl);
            const json = await res.json();

            if (json.code !== 0 || !json.data) {
                throw new Error('Link might be invalid or private.');
            }

            const videoUrl = json.data.play || json.data.hdplay || json.data.wmplay;
            const title = json.data.title || 'TikTok Video';
            const author = json.data.author?.nickname || 'Unknown';
            const music = json.data.music_info?.title || 'Original Audio';

            const caption = `🎵 *${title}*\n\n👤 *Author:* ${author}\n🎧 *Music:* ${music}\n\n*Downloaded by 👑 HaSSaN BrOvHi 👑* 🖤`;

            // 🛡️ MEMORY SAFE: Direct URL se video send karein taake bot logout na ho
            await sock.sendMessage(m.chat, { 
                video: { url: videoUrl }, 
                caption: caption,
                mimetype: 'video/mp4'
            }, { quoted: m });

        } catch (err) {
            console.error('TikTok DL Error:', err);
            await reply(`❌ *Download failed!*\n\n*Reason:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
