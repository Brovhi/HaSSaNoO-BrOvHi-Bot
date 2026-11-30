import { downloadMediaMessage, normalizeMessageContent } from '@whiskeysockets/baileys';

export default {
    name: 'vv',
    category: 'Tools',
    description: 'Send image as View Once',
    aliases: ['viewonce', 'once'],
    usage: '.vv (reply to an image)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            let target = null;

            // 1. Check if the CURRENT message is a direct image
            const inner = normalizeMessageContent(msg?.message);
            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
            }
            // 2. Check if the QUOTED message is an image
            else if (quoted?.message) {
                const qMsg = normalizeMessageContent(quoted.message);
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
                buffer = await downloadMediaMessage(
                    target,
                    'buffer',
                    {},
                    { logger: console }
                );
            } catch (dlErr) {
                console.error('[vv] download failed:', dlErr.message);
                return await reply(
                    '❌ *Cannot download this View Once media.*\n\n' +
                    'WhatsApp does not send view-once content to Web sessions, ' +
                    'or the media link has expired. This is a WhatsApp limitation, not a bot bug.'
                );
            }

            if (!buffer || !buffer.length) {
                throw new Error('Empty buffer');
            }

            await sock.sendMessage(
                jid,
                { image: buffer, viewOnce: true, caption: '👁️ View Once' },
                { quoted: msg }
            );
        } catch (err) {
            console.error('VV error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
