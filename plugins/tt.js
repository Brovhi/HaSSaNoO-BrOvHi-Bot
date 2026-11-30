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
            
            if (args && args.length > 0) {
                const foundArg = args.find(a => a.includes('http'));
                if (foundArg) url = foundArg;
            }

            if (!url) {
                const rawText = m?.body || m?.text || m?.message?.conversation || m?.message?.extendedTextMessage?.text || text || '';
                const match = rawText.match(/(https?:\/\/[^\s]+)/g);
                if (match) url = match[0];
            }

            if (!url && m?.quoted) {
                const quotedText = m.quoted.text || m.quoted.body || m.quoted.message?.conversation || '';
                const qMatch = quotedText.match(/(https?:\/\/[^\s]+)/g);
                if (qMatch) url = qMatch[0];
            }

            // 🛑 Agar koi link nahi mila
            if (!url || !url.includes('tiktok.com')) {
                return await reply(`╭━━━━━•❥•━━━━━╮\n   🎵 *TIKTOK DL* 🎵\n╰━━━━━•❥•━━━━━╯\n\n*Example :*\n.tt <tiktok link>\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
            }

            // 🛡️ FIX: Safe Chat ID extraction (JidDecode error fix)
            const chatId = m?.chat || m?.from || (m?.key && m.key.remoteJid);
            if (!chatId) {
                return await reply(`❌ *Error:* Could not find Chat ID. Please send the command in a chat.`);
            }

            await reply('_⏳ Downloading TikTok video..._');

            let videoUrl = null;
            let title = 'TikTok Video';
            let author = 'Unknown';
            let music = 'Original Audio';

            // 🟢 API 1: TikWM (HD)
            try {
                const res1 = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`);
                const json1 = await res1.json();
                if (json1.code === 0 && json1.data) {
                    videoUrl = json1.data.play || json1.data.hdplay || json1.data.wmplay;
                    title = json1.data.title || title;
                    author = json1.data.author?.nickname || author;
                    music = json1.data.music_info?.title || music;
                }
            } catch (e) { console.log('TikWM failed, trying next API...'); }

            // 🟢 API 2: Siputzx (Fallback for speed)
            if (!videoUrl) {
                try {
                    const res2 = await fetch(`https://api.siputzx.my.id/api/d/tiktok?url=${encodeURIComponent(url)}`);
                    const json2 = await res2.json();
                    if (json2.status && json2.data) {
                        videoUrl = json2.data.video || json2.data.url;
                        title = json2.data.title || title;
                    }
                } catch (e) { console.log('API 2 failed'); }
            }

            if (!videoUrl) {
                throw new Error('All download servers are busy. Try again in a minute.');
            }

            const caption = `🎵 *${title}*\n\n👤 *Author:* ${author}\n🎧 *Music:* ${music}\n\n*Downloaded by 👑 HaSSaN BrOvHi 👑* 🖤`;

            // 🛡️ SEND VIDEO (Memory Safe & Fast)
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
