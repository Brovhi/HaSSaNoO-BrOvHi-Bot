export default {
    name: 'tiktok',
    category: 'Downloader',
    description: 'Download TikTok video without watermark',
    aliases: ['tt', 'tiktokdl'],
    usage: '.tt <tiktok link>',
    
    async run({ m, message, msg, sock, client, conn, reply, text, args, jid, from, chat }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client || conn;
            let url = null;

            // Link Extraction
            if (args && args.length > 0) {
                url = args.find(a => a.includes('http'));
            }
            if (!url && msgObj) {
                const raw = msgObj.body || msgObj.text || msgObj.message?.conversation || msgObj.message?.extendedTextMessage?.text || '';
                const match = raw.match(/(https?:\/\/[^\s]+)/g);
                if (match) url = match[0];
            }
            if (!url && text) {
                const match = text.match(/(https?:\/\/[^\s]+)/g);
                if (match) url = match[0];
            }

            if (!url || !url.includes('tiktok.com')) {
                return await reply(`╭━━━━━•❥•━━━━━╮\n   🎵 *TIKTOK DL* 🎵\n╰━━━━━•❥•━━━━━╯\n\n*Example :*\n.tt <tiktok link>\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
            }

            await reply('_⏳ Downloading TikTok video..._');

            let videoUrl = null;
            let title = 'TikTok Video';
            let author = 'Unknown';
            let music = 'Original Audio';

            // 🟢 Try API 1 (Fast API)
            try {
                const res = await fetch(`https://api.siputzx.my.id/api/d/tiktok?url=${encodeURIComponent(url)}`);
                const json = await res.json();
                if (json.status && json.data) {
                    videoUrl = json.data.video || json.data.url;
                    title = json.data.title || title;
                }
            } catch (e) { console.log('API 1 failed'); }

            // 🟢 Try API 2 (TikWM Fallback)
            if (!videoUrl) {
                try {
                    const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`);
                    const json = await res.json();
                    if (json.code === 0 && json.data) {
                        videoUrl = json.data.play || json.data.hdplay;
                        title = json.data.title || title;
                        author = json.data.author?.nickname || author;
                        music = json.data.music_info?.title || music;
                    }
                } catch (e) { console.log('API 2 failed'); }
            }

            if (!videoUrl) throw new Error('Video private hai ya server down hai.');

            const caption = `🎵 *${title}*\n\n👤 *Author:* ${author}\n🎧 *Music:* ${music}\n\n*Downloaded by 👑 HaSSaN BrOvHi 👑* 🖤`;

            // 🛡️ Smart Send (Chat ID Fix)
            const chatId = jid || from || chat || msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

            if (chatId && clientObj) {
                await clientObj.sendMessage(chatId, { 
                    video: { url: videoUrl }, 
                    caption: caption,
                    mimetype: 'video/mp4'
                }, { quoted: msgObj });
            } else {
                // Agar chat ID na mile toh reply() se direct bhejein
                await reply({ video: { url: videoUrl }, caption: caption, mimetype: 'video/mp4' });
            }

        } catch (err) {
            console.error('TikTok Error:', err);
            await reply(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
