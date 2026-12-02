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

            const caption =
                `🔥 *KHALIL — THE LEGEND* 🔥\n` +
                `━━━━━━━━━━━━━━━━━━\n\n` +
                `👑 *REAL NAME:* Khalil\n` +
                `⚡ *NICKNAME:* Killer Boy\n` +
                `💎 *TITLE:* The Legend\n` +
                `🤖 *ROLE:* SECOND OWNER\n` +
                `👑 *BOT:* HaSSaNoO BrOvHi MD Bot\n\n` +
                `━━━━━━━━━━━━━━━━━━\n` +
                `🔥 A special member of the team.\n` +
                `🤝 Respect, loyalty and friendship.\n` +
                `⚡ Second Owner with legendary vibes.\n\n` +
                `━━━━━━━━━━━━━━━━━━\n` +
                `💥 *KILLER BOY — KHALIL* 👑`;

            await reply('🔥 Preparing Killer Boy introduction...');

            const response = await axios.get(videoUrl, {
                responseType: 'arraybuffer',
                timeout: 60000,
                maxContentLength: 50 * 1024 * 1024
            });

            if (
                !String(response.headers['content-type'] || '')
                    .includes('video')
            ) {
                throw new Error('Video URL did not return a video file.');
            }

            await sock.sendMessage(
                jid,
                {
                    video: Buffer.from(response.data),
                    mimetype: 'video/mp4',
                    caption
                },
                { quoted: msg }
            );

        } catch (error) {
            console.error('Killer Boy plugin:', error.message);
            await reply(`❌ Video error: ${error.message}`);
        }
    }
};
