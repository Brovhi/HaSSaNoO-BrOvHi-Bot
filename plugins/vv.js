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

            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
            } else if (quoted?.message) {
                let qMsg = quoted.message;
                if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
                if (qMsg.viewOnceMessage) qMsg = qMsg.viewOnceMessage.message;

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

            const buffer = await downloadMediaMessage(
                target,
                'buffer',
                {},
                { logger: console }
            );

            if (!buffer || !buffer.length) {
                throw new Error('Download failed');
            }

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
