import axios from 'axios';
import ytSearch from 'yt-search';

// 🧠 SMART SEARCH LOGIC (Aapka diya hua)
function findBestMatch(videos, query) {
    if (!videos || videos.length === 0) return null;
    
    let bestVideo = videos[0];
    let bestScore = -999;
    const queryLower = query.toLowerCase();

    for (const vid of videos.slice(0, 10)) {
        let score = 0;
        const titleLower = vid.title.toLowerCase();

        // 1. Title mein exact query ka hona
        if (titleLower.includes(queryLower)) score += 50;

        // 2. Original gaane ke keywords
        if (titleLower.includes('official')) score += 40;
        if (titleLower.includes('audio')) score += 30;
        if (titleLower.includes('lyrics')) score += 20;
        if (titleLower.includes('song')) score += 10;

        // 3. Fake/Cover gaano ko minus karein
        if (titleLower.includes('cover')) score -= 100;
        if (titleLower.includes('remix')) score -= 50;
        if (titleLower.includes('slowed')) score -= 80;
        if (titleLower.includes('reverb')) score -= 80;
        if (titleLower.includes('8d')) score -= 80;
        if (titleLower.includes('live')) score -= 30;
        if (titleLower.includes('shorts')) score -= 100;

        // 4. Views
        let views = 0;
        if (typeof vid.views === 'string') {
            views = parseInt(vid.views.replace(/,/g, '')) || 0;
        } else if (typeof vid.views === 'number') {
            views = vid.views;
        }
        score += (views / 10000000); 

        if (score > bestScore) {
            bestScore = score;
            bestVideo = vid;
        }
    }
    return bestVideo;
}

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Search and send songs as MP3',
    aliases: ['song', 'mp3', 'yta'],
    usage: '.play <song name or YouTube link>',

    async run(ctx) {
        try {
            const query = String(ctx.text || '').trim();

            if (!query) return ctx.reply('🎵 Usage: *.play <song name>*');

            await ctx.reply(`🎧 Searching for: ${query}`);

            let video;

            // Check if link or name
            if (/youtube\.com|youtu\.be/i.test(query)) {
                video = { url: query, title: 'YouTube Audio' };
            } else {
                const results = await ytSearch(query);
                if (!results.videos || results.videos.length === 0) {
                    throw new Error('No matching song found.');
                }
                // Smart search apply karein
                video = findBestMatch(results.videos, query);
            }

            await ctx.reply(`⏳ Downloading: *${video.title}*\n_Please wait..._`);

            let audioUrl = null;

            // 🟢 API 1: Siputzx
            try {
                const res1 = await axios.get(`https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(video.url)}`, { timeout: 20000 });
                if (res1.data?.status && res1.data?.data?.url) {
                    audioUrl = res1.data.data.url;
                }
            } catch (e) { console.log('[Play] Siputzx API Failed'); }

            // 🟢 API 2: Nexoracle (Fallback)
            if (!audioUrl) {
                try {
                    const res2 = await axios.get(`https://api.nexoracle.com/downloader/ytmp3?apikey=free&url=${encodeURIComponent(video.url)}`, { timeout: 20000 });
                    if (res2.data?.status && (res2.data?.result?.url || res2.data?.result?.dlink)) {
                        audioUrl = res2.data.result.url || res2.data.result.dlink;
                    }
                } catch (e) { console.log('[Play] Nexoracle API Failed'); }
            }

            if (!audioUrl) {
                throw new Error('Download servers are currently busy. Try another song.');
            }

            // 📥 Download Audio Buffer
            const audioRes = await fetch(encodeURI(audioUrl.trim()), {
                headers: { 'User-Agent': 'Mozilla/5.0' }
            });

            if (!audioRes.ok) throw new Error('Failed to download audio file.');

            const buffer = Buffer.from(await audioRes.arrayBuffer());

            if (!buffer || buffer.length === 0) throw new Error('Downloaded audio is empty.');

            if (buffer.length > 16 * 1024 * 1024) {
                throw new Error('Audio file is larger than 16MB. WhatsApp cannot send it.');
            }

            // 🎵 Send Audio
            const cleanTitle = video.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 100);

            await ctx.sock.sendMessage(
                ctx.jid,
                {
                    audio: buffer,
                    mimetype: 'audio/mpeg',
                    fileName: `${cleanTitle}.mp3`,
                    ptt: false
                },
                { quoted: ctx.msg }
            );

        } catch (error) {
            console.error('PLAY ERROR:', error.message);
            await ctx.reply(`❌ Play failed: ${error.message}`);
        }
    }
};
