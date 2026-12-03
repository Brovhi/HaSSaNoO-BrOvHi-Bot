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

            // 🛡️ 1. Search via Official YouTube API (Agar key mojood hai)
            if (query.includes('youtube.com') || query.includes('youtu.be')) {
                ytUrl = query.split(' ').find(w => w.includes('http'));
            } else if (apiKey) {
                await reply(`🔍 Searching YouTube API for "${query}"...`);
                
                const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=1&q=${encodeURIComponent(query)}&type=video&key=${apiKey}`;
                const searchRes = await axios.get(searchUrl);
                
                if (searchRes.data.items && searchRes.data.items.length > 0) {
                    const video = searchRes.data.items[0];
                    ytUrl = `https://www.youtube.com/watch?v=${video.id.videoId}`;
                    title = video.snippet.title;
                }
            } 
            
            // Fallback (Agar API key nahi hai ya fail ho gayi)
            if (!ytUrl) {
                await reply(`🔍 Searching YouTube (Fallback) for "${query}"...`);
                const yts = (await import('yt-search')).default;
                const search = await yts(query);
                if (!search.videos || search.videos.length === 0) throw new Error('Song not found.');
                ytUrl = search.videos[0].url;
                title = search.videos[0].title;
            }

            await reply(`⬇️ Downloading: ${title}...`);

            let audioUrl = null;

            // 🟢 Download via Cobalt API (Best & Fast)
            try {
                const res = await axios.post('https://api.cobalt.tools/api/json', {
                    url: ytUrl,
                    isAudioOnly: true
                }, {
                    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
                    timeout: 20000
                });
                if (res.data && res.data.url) {
                    audioUrl = res.data.url;
                }
            } catch (e) { console.log('[Play] Cobalt API Failed'); }

            // 🟢 Fallback Download API
            if (!audioUrl) {
                try {
                    const res = await axios.get(`https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(ytUrl)}`, { timeout: 20000 });
                    if (res.data?.status && res.data?.data?.url) {
                        audioUrl = res.data.data.url;
                    }
                } catch (e) { console.log('[Play] Fallback API Failed'); }
            }

            if (!audioUrl) throw new Error('Download servers are busy. Try again in a minute.');

            // 📥 Get Audio
            const audioRes = await axios.get(audioUrl, { responseType: 'arraybuffer', timeout: 30000 });
            const buffer = Buffer.from(audioRes.data);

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
