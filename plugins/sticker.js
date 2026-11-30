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
            // 🔍 Check for image (direct or quoted)
            const isDirect = m.type === 'imageMessage';
            const isQuoted = m.quoted && (m.quoted.type === 'imageMessage' || m.quoted.mtype === 'imageMessage');

            if (!isDirect && !isQuoted) {
                return await reply(
                    '❌ *Reply to an image* with *.sticker* to convert it.\n\n*Example:* Send image → reply `.sticker`'
                );
            }

            try { if (m.react) await m.react('⏳'); } catch(e) {}

            // 📥 Download image — try every method your bot might expose
            let buffer;

            if (isQuoted) {
                // Method 1: framework's built-in download
                if (typeof m.quoted.download === 'function') {
                    buffer = await m.quoted.download();
                }
                // Method 2: framework's m.download
                else if (typeof m.download === 'function') {
                    buffer = await m.download();
                }
                // Method 3: Baileys native — needs full quoted message wrapper
                else if (m.quoted.message) {
                    buffer = await downloadMediaMessage(
                        { key: m.quoted.key, message: m.quoted.message },
                        'buffer',
                        {},
                        { logger: console }
                    );
                }
                // Method 4: m.quoted IS the inner content
                else {
                    buffer = await downloadMediaMessage(
                        { key: m.key, message: { imageMessage: m.quoted } },
                        'buffer',
                        {},
                        { logger: console }
                    );
                }
            } else {
                // Direct image
                if (typeof m.download === 'function') {
                    buffer = await m.download();
                } else {
                    buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: console });
                }
            }

            if (!buffer || buffer.length === 0) {
                throw new Error('Failed to download image.');
            }

            // 🎨 Convert to sticker
            const sticker = await new Sticker(buffer)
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
