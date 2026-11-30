export default {
    name: 'tiktok',
    category: 'Downloader',
    description: 'Download TikTok video without watermark',
    aliases: ['tt', 'tiktokdl'],
    usage: '.tt <tiktok link>',
    
    async run({ m, sock, reply, text, args }) {
        try {
            // 🛡️ BULLETPROOF URL EXTRACTION
            let url = null;
            
            // 1. Check if link is in 'args' (Jo command ke baad type kiya)
            if (args && args.length > 0) {
                const foundArg = args.find(a => a.includes('http'));
                if (foundArg) url = foundArg;
            }

            // 2. Check if link is in raw text (m.body ya text)
            if (!url) {
                const rawText = m?.body || m?.text || m?.message?.conversation || m?.message?.extendedTextMessage?.text || text || '';
                const match = rawText.match(/(https?:\/\/[^\s]+)/g);
                if (match) url = match[0];
            }

            // 3. Check agar reply kiya gaya hai
            if (!url && m?.quoted) {
                const quotedText = m.quoted.text || m.quoted.body || m.quoted.message?.conversation || '';
                const qMatch = quotedText.match(/(https?:\/\/[^\s]+)/g);
                if (qMatch) url = qMatch[0];
            }

            // 🛑 Agar koi link nahi mila
            if (!url || !url.includes('tiktok.com')) {
                return await reply(`╭━━━━━•❥•━━━━━╮\n   🎵 *TIKTOK DL* 🎵\n╰━━━━━•❥•━━━━━╯\n\n*Example :*\n.tt <tiktok link>\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
            }

            await reply('_⏳ Downloading TikTok video..._');

            // TikWM API
            const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`;
            const res = await fetch(apiUrl);
            const json = await res.json();

            if (json.code !== 0 || !json.data) {
                throw new Error('Link might be invalid or video is private.');
            }

            const videoUrl = json.data.play || json.data.hdplay || json.data.wmplay;
            const title = json.data.title || 'TikTok Video';
            const author = json.data.author?.nickname || 'Unknown';
            const music = json.data.music_info?.title || 'Original Audio';

            const caption = `🎵 *${title}*\n\n👤 *Author:* ${author}\n🎧 *Music:* ${music}\n\n*Downloaded by 👑 HaSSaN BrOvHi 👑* 🖤`;

            // Chat ID nikalne ka safe tareeqa
            const chatId = m?.chat || m?.from || m?.key?.remoteJid || m?.jid;

            // 🛡️ MEMORY SAFE: Direct URL se video send karein
            await sock.sendMessage(chatId, { 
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
