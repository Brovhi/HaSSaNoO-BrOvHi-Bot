import axios from 'axios';

const EASYDOWN_API_KEY = process.env.ed_live_Y8MfB-X4BABNS-pkrdDqZCMN2IKBEyvCVFnjH2_jKM0;

const API =
    'https://api.easydown.org/api/v1/platforms/instagram/parse';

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

            if (!url) {
                return reply('📸 ᴜsᴀɢᴇ: *.ig <instagram_url>*');
            }

            let parsedUrl;

            try {
                parsedUrl = new URL(url);
            } catch {
                return reply('❌ ᴘʟᴇᴀsᴇ ᴘʀᴏᴠɪᴅᴇ ᴀ ᴠᴀʟɪᴅ ɪɴsᴛᴀɢʀᴀᴍ ʟɪɴᴋ.');
            }

            if (
                !['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(
                    parsedUrl.hostname.toLowerCase()
                ) ||
                !/^\/(reel|reels|p|tv)\//i.test(parsedUrl.pathname)
            ) {
                return reply('❌ ᴛʜɪs ɪs ɴᴏᴛ ᴀ sᴜᴘᴘᴏʀᴛᴇᴅ ɪɴsᴛᴀɢʀᴀᴍ ʟɪɴᴋ.');
            }

            if (!EASYDOWN_API_KEY) {
                return reply('❌ ᴇᴀsʏᴅᴏᴡɴ ᴀᴘɪ ᴛᴏᴋᴇɴ ɪs ɴᴏᴛ ᴄᴏɴғɪɢᴜʀᴇᴅ.');
            }

            await reply('⏳ ʙʀᴏᴠʜɪ ɪs ғᴇᴛᴄʜɪɴɢ ʏᴏᴜʀ ɪɴsᴛᴀɢʀᴀᴍ ᴠɪᴅᴇᴏ...');

            let response;

            try {
                response = await axios.post(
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
            } catch (error) {
                const status = error.response?.status;

                if (status === 402) {
                    throw new Error(
                        'EasyDown requires credits or payment. Check your API account balance.'
                    );
                }

                if (status === 401 || status === 403) {
                    throw new Error(
                        'EasyDown rejected the API token. Check your token.'
                    );
                }

                if (status === 429) {
                    throw new Error(
                        'Too many requests. Please try again later.'
                    );
                }

                throw new Error(
                    error.response?.data?.message ||
                    error.response?.data?.msg ||
                    error.message ||
                    'EasyDown request failed.'
                );
            }

            const data = response.data?.data;
            const media = data?.media || data;

            if (
                response.data?.status >= 400 ||
                response.data?.success === false ||
                !media
            ) {
                throw new Error(
                    response.data?.msg ||
                    response.data?.message ||
                    'No media returned by EasyDown.'
                );
            }

            const videos = Array.isArray(media.videos)
                ? media.videos
                : [];

            if (!videos.length) {
                throw new Error('No video found in this Instagram post.');
            }

            const video =
                videos.find(v => v?.hasAudio === true && v?.url) ||
                videos.find(v => v?.url);

            if (!video?.url) {
                throw new Error('Video URL is missing.');
            }

            await reply(
                '👑 ⬇️ ᴠɪᴅᴇᴏ ғᴏᴜɴᴅ! ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ ᴡɪᴛʜ ʙʀᴏᴠʜɪ... ⚡'
            );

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

            const title = String(
                media.title || 'Instagram Reel'
            ).slice(0, 300);

            await sock.sendMessage(
                jid,
                {
                    video: buffer,
                    mimetype: 'video/mp4',
                    fileName: 'BrOvhi-Instagram.mp4',
                    caption:
                        `╭━━〔 📸 INSTAGRAM DOWNLOADER 〕━━╮\n\n` +
                        `🎬 *Title:* ${title}\n` +
                        `📦 *Quality:* ${video.quality || 'Original'}\n` +
                        `🔊 *Audio:* ${video.hasAudio ? 'Yes' : 'No'}\n` +
                        `✅ *Status:* Downloaded Successfully\n\n` +
                        `👑 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ʙʀᴏᴠʜɪ\n` +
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
                `❌ *ɪɴsᴛᴀɢʀᴀᴍ ᴅᴏᴡɴʟᴏᴀᴅ ғᴀɪʟᴇᴅ*\n\n` +
                `⚠️ ${error.message}\n\n` +
                `👑 ʙʀᴏᴠʜɪ`
            );
        }
    }
};
                
