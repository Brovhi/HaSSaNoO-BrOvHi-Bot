import axios from 'axios';
import yts from 'yt-search';

const LOGO = 'https://i.ibb.co/YFmK0nbk/ERFAN-MD.jpg';

function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Download original songs from YouTube',
    aliases: ['song', 'mp3', 'yta'],
    usage: '.play <song name>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args?.join(' ').trim();

            if (!query) {
                return reply('🎵 Usage: .play <song name>');
            }

            await reply(`🔍 Searching original song for: *${query}*...`);

            // 1. Search on YouTube
            const search = await yts(query);
            if (!search.videos || search.videos.length === 0) {
                throw new Error('Song not found on YouTube.');
            }

            const video = search.videos[0];
            const ytUrl = video.url;
            const title = video.title;
            const duration = video.timestamp || 'Unknown';
            const artist = video.author.name || 'Unknown Artist';

            await reply(`⬇️ Downloading: *${title}*\n⏳ Please wait...`);

            let audioUrl = null;

            // 2. Fetch Download Link (API 1)
            try {
                const res1 = await axios.get(`https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(ytUrl)}`, { timeout: 20000 });
                if (res1.data?.status && res1.data?.data?.url) {
                    audioUrl = res1.data.data.url;
                }
            } catch (e) { console.log('[Play] Siputzx API failed'); }

            // 3. Fetch Download Link (API 2 - Fallback)
            if (!audioUrl) {
                try {
                    const res2 = await axios.get(`https://api.nexoracle.com/downloader/ytmp3?apikey=free&url=${encodeURIComponent(ytUrl)}`, { timeout: 20000 });
                    if (res2.data?.status && (res2.data?.result?.url || res2.data?.result?.dlink)) {
                        audioUrl = res2.data.result.url || res2.data.result.dlink;
                    }
                } catch (e) { console.log('[Play] Nexoracle API failed'); }
            }

            if (!audioUrl) {
                throw new Error('Servers are busy. Try again in a minute.');
            }

            // 4. Download Audio Buffer
            const audioResponse = await fetch(audioUrl, {
                headers: { 'User-Agent': 'Mozilla/5.0' }
            });
            
            if (!audioResponse.ok) throw new Error('Failed to download audio file.');

            const audio = Buffer.from(await audioResponse.arrayBuffer());

            if (!audio.length || audio.length > 16 * 1024 * 1024) {
                throw new Error('Invalid or oversized audio file (Max 16MB).');
            }

            // 5. Branded Caption (Aapke style mein)
            const caption =
                `╭━━〔 🎧 AUDIO DOWNLOADER 〕━━╮\n\n` +
                `🎵 *Requested:* ${query}\n` +
                `◉ *Title:* ${title}\n` +
                `◉ *Duration:* ${duration}\n` +
                `◉ *Author:* ${artist}\n` +
                `◉ *Status:* Downloaded ✅\n\n` +
                `⬇️ Downloaded by HaSSaN BrOvHi\n\n` +
                `🔗 *Source:* YouTube\n\n` +
                `╰━━〔 POWERED BY HaSSaN BrOvHi 〕━━╯`;

            // Send branded image
            try {
                const logoResponse = await axios.get(LOGO, { responseType: 'arraybuffer', timeout: 15000 });
                await sock.sendMessage(jid, {
                    image: Buffer.from(logoResponse.data),
                    caption
                }, { quoted: msg });
            } catch (e) {
                await reply(caption); // Agar logo load na ho toh text bhej de
            }

            // Send Audio
            await sock.sendMessage(jid, {
                audio,
                mimetype: 'audio/mpeg',
                fileName: `${title.replace(/[\\/:*?"<>|]/g, '_')}.mp3`,
                ptt: false
            }, { quoted: msg });

        } catch (error) {
            console.error('PLAY ERROR:', error.message);
            await reply(`❌ *Failed to play!*\n\n*Reason:* ${error.message}`);
        }
    }
};
