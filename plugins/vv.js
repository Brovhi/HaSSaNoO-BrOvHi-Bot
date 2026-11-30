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

            // Direct image
            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
            }
            // Quoted image (including View Once)
            else if (quoted?.message) {
                let qMsg = quoted.message;
                // Unwrap View Once layer
                if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
                if (qMsg.viewOnceMessage) qMsg = qMsg.viewOnceMessage.message;
                if (qMsg.viewOnceMessageV2) qMsg = qMsg.viewOnceMessageV2.message;

                if (qMsg?.imageMessage) {
                    // 🔍 Key check: ensure media path exists
                    const img = qMsg.imageMessage;
                    if (!img.url && !img.directPath) {
                        return await reply(
                            '❌ The image in this message has expired or its media path is missing.\n' +
                            'Please try sending a new image and then use .vv'
                        );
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
                return await reply('❌ Reply to an image with *.vv*');
            }

            // Download (with timeout protection)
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
                    '❌ Unable to download this image (the media may have expired or the link is invalid).\n' +
                    'Please ask the sender to resend, then try again.'
                );
            }

            if (!buffer || !buffer.length) {
                throw new Error('Downloaded content is empty');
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
