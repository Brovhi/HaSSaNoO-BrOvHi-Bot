import axios from 'axios';

export default {
    name: 'killer',
    aliases: [],
    category: 'General',
    description: 'Khalil The Legend introduction',
    usage: '.killer',

    async run({ sock, msg, jid, reply }) {
        try {
            const folderCode = 'hEdh1MQl';

            await reply('🔥 Preparing Killer Boy introduction...');

            // Get GoFile folder information
            const folderResponse = await axios.get(
                `https://api.gofile.io/contents/${folderCode}`,
                { timeout: 30000 }
            );

            if (folderResponse.data.status !== 'ok') {
                throw new Error('Could not access GoFile folder.');
            }

            const children = Object.values(
                folderResponse.data.data.children || {}
            );

            const file = children.find(item =>
                item.name?.toLowerCase().endsWith('.mp4')
            );

            if (!file) {
                throw new Error('No MP4 video found in this folder.');
            }

            // Get actual file information
            const fileResponse = await axios.get(
                `https://api.gofile.io/files/${file.id}`,
                { timeout: 30000 }
            );

            if (fileResponse.data.status !== 'ok') {
                throw new Error('Could not get video download link.');
            }

            const downloadUrl = fileResponse.data.data.link;

            // Download video
            const response = await axios.get(downloadUrl, {
                responseType: 'arraybuffer',
                timeout: 120000,
                maxContentLength: 50 * 1024 * 1024
            });

            const video = Buffer.from(response.data);

            if (!video.length) {
                throw new Error('Downloaded video is empty.');
            }

            const caption = `🔥 *KHALIL — THE LEGEND*
━━━━━━━━━━━━━━━━━━

👑 *SECOND OWNER*
🤖 HaSSaNoO BrOvHi MD Bot

⚡ Known as: Killer Boy
💎 Title: The Legend
🤝 Second Owner of the bot.

🔥 A special part of the team.
👑 Respect, loyalty and friendship.

━━━━━━━━━━━━━━━━━━
💥 *KILLER BOY*
👑 Khalil | The Legend`;

            await sock.sendMessage(
                jid,
                {
                    video,
                    mimetype: 'video/mp4',
                    caption
                },
                { quoted: msg }
            );

        } catch (error) {
            console.error('Killer plugin:', error.message);
            await reply(`❌ Video error: ${error.message}`);
        }
    }
};
