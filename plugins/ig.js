import axios from 'axios';

// 🔑 PASTE YOUR REAL EASYDOWN TOKEN BETWEEN THE QUOTES
const EASYDOWN_API_KEY = 'ed_live_xr3qzQxEs6iF_I5Cdp6inHohVw0f1ssuEu-57zG4Bjg';

const API = 'https://api.easydown.org/api/v1/platforms/instagram/parse';
const MAX_SIZE = 64 * 1024 * 1024;

export default {
    name: 'ig',
    category: 'Downloader',
    description: 'Instagram Reels and Posts Downloader',
    aliases: ['instagram', 'igdl'],
    usage: '.ig <instagram_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args?.[0]?.trim();

            if (!url || !/^https?:\/\/(www\.)?instagram\.com\/(reel|reels|p|tv)\//i.test(url)) {
                return reply('📸 Usage: .ig <instagram_url>');
            }

            if (
                !EASYDOWN_API_KEY ||
                EASYDOWN_API_KEY === 'PASTE_YOUR_ed_live_TOKEN_HERE'
            ) {
                return reply('❌ Please add your EasyDown API token inside plugins/ig.js.');
            }

            await reply('⏳ Fetching Instagram video...');

            const response = await axios.post(
                API,
                { url },
                {
                    headers: {
                        Authorization: `Bearer ${EASYDOWN_API_KEY}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 60000
                }
            );

            const media = response.data?.data?.media;

            if (!media) {
                throw new Error(response.data?.msg || 'No media returned.');
            }

            const videos = media.videos || [];

            if (!videos.length) {
                throw new Error('No video found in this Instagram post.');
            }

            const video =
                videos.find(v => v.hasAudio && v.url) ||
                videos.find(v => v.url);

            if (!video?.url) {
                throw new Error('Video URL is missing.');
            }

            await reply('⬇️ ᴠɪᴅᴇᴏ ғᴏᴜɴᴅ! ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ ᴡɪᴛʜ ʙʀᴏᴠʜɪ... ⚡
...');

            const download = await axios.get(video.url, {
                responseType: 'arraybuffer',
                timeout: 90000,
                maxContentLength: MAX_SIZE,
                maxBodyLength: MAX_SIZE,
                headers: {
                    'User-Agent': 'Mozilla/5.0',
                    ...(video.headers || {})
                }
            });

            const buffer = Buffer.from(download.data);

            if (!buffer.length) {
                throw new Error('Downloaded video is empty.');
            }

            if (buffer.length > MAX_SIZE) {
                throw new Error('Video exceeds the 64 MB limit.');
            }

            if (
                buffer.length < 12 ||
                buffer.toString('ascii', 4, 8) !== 'ftyp'
            ) {
                throw new Error('Downloaded file is not a valid MP4.');
            }

            const title = media.title || 'Instagram Reel';

            await sock.sendMessage(
                jid,
                {
                    video: buffer,
                    mimetype: 'video/mp4',
                    fileName: 'instagram-reel.mp4',
                    caption:
                        `╭━━〔 📸 INSTAGRAM DOWNLOADER 〕━━╮\n\n` +
                        `🎬 *Title:* ${title.slice(0, 300)}\n` +
                        `📦 *Quality:* ${video.quality || 'Original'}\n` +
                        `🔊 *Audio:* ${video.hasAudio ? 'Yes' : 'No'}\n` +
                        `✅ *Status:* Downloaded Successfully\n\n` +
                        `👑 Powered by HaSSaN BrOvHi MD\n` +
                        `╰━━━━━━━━━━━━━━━━━━━━╯`
                },
                { quoted: msg }
            );

            console.log('[IG] Video successfully sent!');

        } catch (error) {
            console.error(
                '[IG] ERROR:',
                error.response?.data || error.message
            );

            await reply(
                `❌ *Instagram Download Failed*\n\n` +
                `${error.response?.data?.message || error.message}\n\n` +
                `👑 HaSSaN BrOvHi MD`
            );
        }
    }
};
