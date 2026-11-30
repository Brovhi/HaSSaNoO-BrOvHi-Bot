import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'vv',
    category: 'Tools',
    description: 'Send image as View Once',
    aliases: ['viewonce', 'once'],
    usage: '.vv (reply to an image)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            // 1. INSTANT ROAST: Check if they are trying to steal a View Once message
            if (quoted?.message && (quoted.message.viewOnceMessage || quoted.message.viewOnceMessageV2)) {
                return await reply(
                    '🛑 *Nice try.*\n\n' +
                    'WhatsApp blocks View Once media from being downloaded on Web bots. ' +
                    'Tell your challenger to learn how Meta\'s servers work before talking trash. 😂👑'
                );
            }

            let target = null;
            const content = msg?.message;
            const inner = content?.ephemeralMessage?.message || content;

            // 2. If they sent an image directly (with .vv as caption)
            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
            }
            // 3. If they are replying to a normal image (Exact same logic as sticker)
            else if (quoted?.message) {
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
                return await reply('❌ Reply to a *normal image* with *.vv*');
            }

            // 4. Download the normal image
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
                return await reply('❌ Could not download this image. It might have expired.');
            }

            if (!buffer || !buffer.length) {
                throw new Error('Empty buffer');
            }

            // 5. Send it back as a View Once image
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
