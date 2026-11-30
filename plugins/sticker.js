import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';

export default {
    name: 'sticker',
    category: 'Tools',
    description: 'Convert image to sticker',
    aliases: ['s', 'stiker', 'stick'],
    usage: '.sticker (reply to an image)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            // 🔍 Find image: direct or quoted
            let target = null;

            // Direct image (sent with .sticker as caption)
            const content = msg?.message;
            const inner = content?.ephemeralMessage?.message || content;

            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
            }
            // Quoted image
            else if (quoted?.message) {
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
                return await reply('❌ Reply to an image with *.sticker*');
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

            const sticker = await new Sticker(buffer)
                .setPack('HaSSaN BrOvHi MD')
                .setAuthor('👑 HaSSaN BrOvHi 👑')
                .setType(StickerTypes.FULL)
                .setQuality(80)
                .toBuffer();

            await sock.sendMessage(jid, { sticker }, { quoted: msg });

        } catch (err) {
            console.error('Sticker error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
