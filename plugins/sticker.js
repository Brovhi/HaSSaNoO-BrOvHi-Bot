import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';

export default {
    name: 'sticker',
    category: 'Tools',
    description: 'Convert image to sticker',
    aliases: ['s', 'stiker', 'stick'],
    usage: '.sticker (reply to an image)',

    async run({ m, sock, reply }) {
        try {
            // Get quoted or direct image
            let target = null;

            if (m?.message?.imageMessage) {
                target = { key: m.key, message: m.message };
            } else if (m?.quoted?.message?.imageMessage) {
                target = { key: m.quoted.key, message: m.quoted.message };
            } else if (m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage) {
                const ctx = m.message.extendedTextMessage.contextInfo;
                target = {
                    key: {
                        remoteJid: m.key.remoteJid,
                        id: ctx.stanzaId,
                        participant: ctx.participant,
                    },
                    message: ctx.quotedMessage,
                };
            }

            if (!target) {
                return await reply('❌ Reply to an image with *.sticker*');
            }

            try { if (m.react) await m.react('⏳'); } catch(e) {}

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

            await sock.sendMessage(m.chat || m.from, { sticker }, { quoted: m });

            try { if (m.react) await m.react('✅'); } catch(e) {}

        } catch (err) {
            console.error('Sticker error:', err);
            try { if (m.react) await m.react('❌'); } catch(e) {}
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
