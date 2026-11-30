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

            let buffer;
            try {
                buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });
            } catch (dlErr) {
                // 🛑 Standard, professional error message (No roasting)
                return await reply(
                    '❌ *Download Failed.*\n\n' +
                    'This media cannot be downloaded. It is either a View Once message (which is protected by WhatsApp) or the media link has expired.'
                );
            }

            if (!buffer || !buffer.length) throw new Error('Empty buffer');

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
