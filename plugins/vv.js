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
            let isQuotedVV = false;

            // Check if current message is an image
            const inner = normalizeMessageContent(msg?.message);
            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
            }
            // Check if quoted message is an image
            else if (quoted?.message) {
                const qMsg = normalizeMessageContent(quoted.message);
                
                // Check if the quoted message is a View Once message
                if (quoted.message.viewOnceMessage || quoted.message.viewOnceMessageV2) {
                    isQuotedVV = true;
                }

                if (qMsg?.imageMessage) {
                    target = {
                        key: { remoteJid: jid, id: quoted.id, participant: quoted.participant },
                        message: qMsg,
                    };
                }
            }

            // If they are trying to steal a View Once image, roast them
            if (isQuotedVV) {
                return await reply(
                    '🛑 *Nice try.*\n\n' +
                    'WhatsApp blocks View Once media from being downloaded on Web bots. ' +
                    'Tell your challenger to learn how Meta\'s servers work before talking trash. 😂👑'
                );
            }

            if (!target) {
                return await reply('❌ Reply to an image with *.vv*');
            }

            // Download the normal image
            let buffer;
            try {
                buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });
            } catch (dlErr) {
                return await reply('❌ Could not download this image.');
            }

            if (!buffer || !buffer.length) throw new Error('Empty buffer');

            // Send as View Once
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
