import axios from 'axios';

export default {
    name: 'brovhi',
    aliases: [],
    category: 'General',
    description: 'HaSSaN BrOvHi introduction',
    usage: '.brovhi',

    async run({ sock, msg, jid, reply }) {
        try {
            const videoUrl = 'https://files.catbox.moe/m0xe43.mp4';

            const caption = `👑 *HaSSaN BrOvHi*
━━━━━━━━━━━━━━━━━━

⚡ *FOUNDER & CREATOR*
🤖 HaSSaNoO BrOvHi MD Bot

📚 Loves reading and gaining knowledge.
💻 Passionate about coding and technology.
🌍 Interested in learning new languages.
🧠 Always curious and ready to learn.
🚀 Dreams big and builds bigger.

✨ Knowledge is my power.
💎 Learning is my lifestyle.

━━━━━━━━━━━━━━━━━━
❤️ *HaSSaN BrOvHi*
👑 Founder & Creator`;

            await reply('👑 Preparing HaSSaN BrOvHi introduction...');

            const response = await axios.get(videoUrl, {
                responseType: 'arraybuffer',
                timeout: 60000,
                maxContentLength: 50 * 1024 * 1024
            });

            const contentType = response.headers['content-type'] || '';

            if (!contentType.includes('video')) {
                throw new Error('The link did not return a video file.');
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
            console.error('Brovhi introduction:', error.message);
            await reply(`❌ Could not send introduction video.\nReason: ${error.message}`);
        }
    }
};
