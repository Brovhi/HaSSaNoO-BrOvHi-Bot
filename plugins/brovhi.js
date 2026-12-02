import axios from 'axios';

const VIDEOS = {
    brovhi: 'https://files.catbox.moe/m0xe43.mp4',
    killer: 'https://files.catbox.moe/2153v8.mp4'
};

const introductions = {
    brovhi: `👑 *HaSSaN BrOvHi*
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
👑 Founder & Creator`,

    killer: `🔥 *KHALIL — THE LEGEND*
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
👑 Khalil | The Legend`
};

export default {
    name: 'brovhi',
    aliases: ['killer'],
    category: 'General',
    description: 'Founder and second owner introductions',
    usage: '.brovhi or .killer boy',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const isKiller =
                args?.[0]?.toLowerCase() === 'boy';

            const type = isKiller ? 'killer' : 'brovhi';
            const videoUrl = VIDEOS[type];
            const caption = introductions[type];

            await reply(
                isKiller
                    ? '🔥 Preparing Killer Boy introduction...'
                    : '👑 Preparing HaSSaN BrOvHi introduction...'
            );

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
            console.error('Introduction plugin:', error.message);

            await reply(
                `❌ Could not send introduction video.\n` +
                `Reason: ${error.message}`
            );
        }
    }
};
