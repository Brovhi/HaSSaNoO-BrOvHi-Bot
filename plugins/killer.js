import axios from 'axios';

export default {
    name: 'killerboy',
    aliases: ['killer'],
    category: 'General',
    description: 'Khalil The Legend introduction',
    usage: '.killer boy',

    async run({ sock, msg, jid, reply }) {
        try {
            const videoUrl = 'https://files.catbox.moe/2153v8.mp4';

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

            await reply('🔥 Downloading Killer Boy video...');

            const response = await axios.get(videoUrl, {
                responseType: 'arraybuffer',
                timeout: 120000,
                maxContentLength: 50 * 1024 * 1024,
                headers: {
                    'User-Agent': 'Mozilla/5.0'
                }
            });

            const video = Buffer.from(response.data);

            if (!video.length) {
                throw new Error('Downloaded video is empty.');
            }

            console.log('Killer video downloaded:', video.length, 'bytes');

            await reply('✅ Video downloaded! Sending now...');

            await sock.sendMessage(jid, {
                video,
                mimetype: 'video/mp4',
                caption
            }, {
                quoted: msg
            });

            console.log('Killer introduction sent successfully.');

        } catch (error) {
            console.error('Killer plugin error:', error.response?.status, error.message);

            await reply(
                `❌ Killer introduction failed!\n` +
                `Error: ${error.message}`
            );
        }
    }
};
