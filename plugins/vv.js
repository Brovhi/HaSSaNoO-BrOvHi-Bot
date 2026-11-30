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
            let isViewOnceStub = false;

            const content = msg?.message;
            const inner = content?.ephemeralMessage?.message || content;

            // 1. If they sent a normal image directly
            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
            }
            // 2. If they are replying to an image
            else if (quoted?.message) {
                let qMsg = quoted.message;
                if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
                if (qMsg.viewOnceMessage) qMsg = qMsg.viewOnceMessage.message;
                if (qMsg.viewOnceMessageV2) qMsg = qMsg.viewOnceMessageV2.message;

                if (qMsg?.imageMessage) {
                    // 🚨 DETECT VIEW ONCE STUB: If URL is missing, it's a View Once image
                    if (!qMsg.imageMessage.url && !qMsg.imageMessage.directPath) {
                        isViewOnceStub = true;
                    }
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
                return await reply('❌ Reply to a *normal image* with *.vv*');
            }

            // 🛑 ROAST HIM 🛑
            if (isViewOnceStub) {
                return await reply(
                    '🛑 *Nice try.*\n\n' +
                    'WhatsApp blocks View Once media from being downloaded on Web bots. ' +
                    'Tell your challenger to learn how Meta\'s servers work before talking trash. 😂👑'
                );
            }

            // Download normal image
            let buffer;
            try {
                buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });
            } catch (dlErr) {
                // If it still fails, roast him again just in case
                if (dlErr.message.includes('URL') || dlErr.message.includes('directPath') || dlErr.message.includes('media key')) {
                     return await reply('🛑 *Nice try.*\n\nWhatsApp blocks View Once media from Web bots. 😂👑');
                }
                return await reply('❌ Could not download this image. The network might be slow.');
            }

            if (!buffer || !buffer.length) throw new Error('Empty buffer');

            // Send it back as View Once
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
