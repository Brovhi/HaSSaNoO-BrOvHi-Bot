import axios from 'axios';

export default {
    name: 'killer',
    aliases: [],
    category: 'General',
    description: 'Khalil The Legend introduction',
    usage: '.killer',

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

            await reply('🔥 Preparing Killer Boy introduction...');

            const response = await axios.get(videoUrl, {
                responseType: 'arraybuffer',
                timeout: 60000,
                maxContentLength: 50 * 1024 * 1024
            });

            const contentType =
                response.headers['content-type'] || '';

            if (!contentType.includes('video')) {
                throw new Error('The link did not return a video file.');
            }

            const video = Buffer.from(response.data);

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
            console.error('Killer introduction:', error.message);

            await reply(
                `❌ Could not send introduction video.\n` +
                `Reason: ${error.message}`
            );
        }
    }
};
