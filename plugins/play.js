import axios from 'axios';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Download YouTube audio',
    aliases: ['song', 'yta', 'mp3'],
    usage: '.play <song name or link>',
    
    async run({ sock, msg, jid, args, reply }) {
        try {
            let query = args && args.length > 0 ? args.join(' ') : '';
            if (!query) return await reply('🎵 *YouTube Play*\n\n*Usage:* `.play Saiyaara`\n*Example:* `.play https://youtu.be/...`');

            await reply(`⏳ Processing "${query}"...`);

            let ytUrl = null;
            let title = 'YouTube Audio';
            const apiKey = process.env.YOUTUBE_API_KEY;

            // 🛡️ 1. Search
            if (query.includes('youtube.com') || query.includes('youtu.be')) {
                ytUrl = query.split(' ').find(w => w.includes('http'));
            } else if (apiKey) {
                await reply(`🔍 Searching YouTube API for "${query}"...`);
                try {
                    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=1&q=${encodeURIComponent(query)}&type=video&key=${apiKey}`;
                    const searchRes = await axios.get(searchUrl);
                    if (searchRes.data.items && searchRes.data.items.length > 0) {
                        const video = searchRes.data.items[0];
                        ytUrl = `https://www.youtube.com/watch?v=${video.id.videoId}`;
                        title = video.snippet.title;
                    }
                } catch (e) { console.log('[Play] YouTube API failed, using fallback'); }
            } 
            
            if (!ytUrl) {
                await reply(`🔍 Searching YouTube (Fallback)...`);
                const yts = (await import('yt-search')).default;
                const search = await yts(query);
                if (!search.videos || search.videos.length === 0) throw new Error('Song not found.');
                ytUrl = search.videos[0].url;
                title = search.videos[0].title;
            }

            await reply(`⬇️ Downloading: ${title}...`);

            let audioUrl = null;

            // 🟢 API 1: Siputzx (Most stable)
            try {
                const res = await axios.get(`https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(ytUrl)}`, { timeout: 20000 });
                if (res.data?.status && res.data?.data?.url) {
                    audioUrl = res.data.data.url;
                }
            } catch (e) { console.log('[Play] Siputzx API failed'); }

            // 🟢 API 2: Nexoracle Fallback
            if (!audioUrl) {
                try {
                    const res = await axios.get(`https://api.nexoracle.com/downloader/ytmp3?apikey=free&url=${encodeURIComponent(ytUrl)}`, { timeout: 20000 });
                    if (res.data?.status && (res.data?.result?.url || res.data?.result?.dlink)) {
                        audioUrl = res.data.result.url || res.data.result.dlink;
                    }
                } catch (e) { console.log('[Play] Nexoracle API failed'); }
            }

            if (!audioUrl) throw new Error('Download servers are busy. Try again in a minute.');

            // 🧹 Clean the URL to avoid "unescaped characters" error
            audioUrl = encodeURI(audioUrl.trim());

            // 📥 2. Download using native fetch (Better URL handling than axios)
            const audioRes = await fetch(audioUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });

            if (!audioRes.ok) throw new Error('Failed to download audio file from server.');

            const buffer = Buffer.from(await audioRes.arrayBuffer());

            if (!buffer || buffer.length === 0) throw new Error('Downloaded audio is empty.');

            if (buffer.length > 16 * 1024 * 1024) {
                throw new Error('Audio file is larger than 16MB. WhatsApp cannot send it.');
            }

            // 🎵 Send Audio
            const safeTitle = title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'Audio';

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
