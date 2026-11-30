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
            // 🔍 Detect image — direct or quoted
            const isImage = m.type === 'imageMessage';
            const isQuotedImage = m.quoted && (m.quoted.type === 'imageMessage' || m.quoted.mtype === 'imageMessage');

            if (!isImage && !isQuotedImage) {
                return await reply(
                    '❌ *Reply to an image* with *.sticker* to convert it.\n\n*Example:* Send image → reply `.sticker`'
                );
            }

            try { if (m.react) await m.react('⏳'); } catch(e) {}

            // 📥 Download the image
            const targetMsg = isQuotedImage ? m.quoted : m;
            const mediaMsg = targetMsg.message || targetMsg;

            const buffer = await downloadMediaMessage(
                { ...targetMsg, message: mediaMsg.message || mediaMsg },
                'buffer',
                {},
                { logger: console }
            );

            // Or fallback if the above structure doesn't match
            const finalBuffer = buffer || await downloadMediaMessage(targetMsg, 'buffer', {}, { logger: console });

            if (!finalBuffer || finalBuffer.length === 0) {
                throw new Error('Could not download image.');
            }

            // 🎨 Convert to sticker
            const sticker = await new Sticker(finalBuffer)
                .setPack('HaSSaN BrOvHi MD')
                .setAuthor('👑 HaSSaN BrOvHi 👑')
                .setType(StickerTypes.FULL)
                .setQuality(80)
                .toBuffer();

            // 📤 Send sticker
            await sock.sendMessage(
                m.chat || m.from,
                { sticker },
                { quoted: m }
            );

            try { if (m.react) await m.react('✅'); } catch(e) {}

        } catch (err) {
            console.error('Sticker Plugin Error:', err);
            try { if (m.react) await m.react('❌'); } catch(e) {}
            await reply(`❌ *Error:* ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        }
    }
};
