import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'vv',
    category: 'Tools',
    description: 'Send image as View Once',
    aliases: ['viewonce', 'once'],
    usage: '.vv (reply to an image)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            let target = null;

            const content = msg?.message;
            const inner = content?.ephemeralMessage?.message || content;

            // 1. If they sent a normal image directly
            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
            }
            // 2. If they are replying to an image
            else if (quoted?.message) {
                let qMsg = quoted.message;
                
                // Unwrap any nested messages
                if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
                if (qMsg.viewOnceMessage) qMsg = qMsg.viewOnceMessage.message;
                if (qMsg.viewOnceMessageV2) qMsg = qMsg.viewOnceMessageV2.message;

                if (qMsg?.imageMessage) {
                    target = {
                        key: {
                            remoteJid: jid,
                            id: quoted.id,
                            participant: quoted.participant,
                        },
                        message: qMsg,
                    };
                }
            }

            if (!target) {
                return await reply('❌ Reply to an image with *.vv*');
            }

            // Try to download the image
            let buffer;
            try {
                buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });
            } catch (dlErr) {
                // 🛑 IF DOWNLOAD FAILS, IT'S A VIEW ONCE IMAGE. ROAST HIM! 🛑
                return await reply(
                    '🛑 *Nice try.*\n\n' +
                    'WhatsApp blocks View Once media from being downloaded on Web bots. ' +
                    'Tell your challenger to learn how Meta\'s servers work before talking trash. 😂👑'
                );
            }

            if (!buffer || !buffer.length) throw new Error('Empty buffer');

            // If download succeeds (it's a normal image), send it back as View Once
            await sock.sendMessage(
                jid,
                {
                    image: buffer,
                    viewOnce: true,
                    caption: '👁️ View Once',
                },
                { quoted: msg }
            );

        } catch (err) {
            console.error('VV error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
