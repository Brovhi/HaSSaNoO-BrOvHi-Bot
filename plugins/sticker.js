import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';

// 🔍 Safely extract image message from ANY structure
function extractImage(m) {
    if (!m) return null;

    // Direct image
    if (m.type === 'imageMessage' || m.mtype === 'imageMessage') {
        return { source: 'direct', msg: m };
    }

    // Quoted image — try every possible shape
    const q = m.quoted;
    if (q) {
        if (q.type === 'imageMessage' || q.mtype === 'imageMessage') {
            return { source: 'quoted', msg: q };
        }
        if (q.message?.imageMessage) {
            return { source: 'quoted-wrapped', msg: q };
        }
        if (q.imageMessage) {
            return { source: 'quoted-flat', msg: q };
        }
    }

    // Fallback — contextInfo quoted
    const ctx = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (ctx?.imageMessage) {
        return { source: 'context', msg: ctx };
    }

    return null;
}

// 📥 Download with fallbacks
async function getBuffer(m, found) {
    const target = found.msg;

    // Try framework's download first
    if (typeof target.download === 'function') {
        try { return await target.download(); } catch (e) {}
    }
    if (typeof m.download === 'function') {
        try { return await m.download(); } catch (e) {}
    }

    // Try Baileys downloadMediaMessage
    try {
        const wrapper = {
            key: target.key || m.key,
            message: target.message || { imageMessage: target },
        };
        return await downloadMediaMessage(wrapper, 'buffer', {}, { logger: console });
    } catch (e) {
        console.error('Baileys download failed:', e.message);
    }

    return null;
}

export default {
    name: 'sticker',
    category: 'Tools',
    description: 'Convert image to sticker',
    aliases: ['s', 'stiker', 'stick'],
    usage: '.sticker (reply to an image)',

    async run({ m, sock, reply }) {
        try {
            const found = extractImage(m);

            if (!found) {
                return await reply(
                    '❌ *Reply to an image* with *.sticker*\n\n*Example:* Send image → reply `.sticker`'
                );
            }

            try { if (m.react) await m.react('⏳'); } catch(e) {}

            const buffer = await getBuffer(m, found);

            if (!buffer || buffer.length === 0) {
                throw new Error('Failed to download image.');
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
            console.error('Sticker Error:', err);
            try { if (m.react) await m.react('❌'); } catch(e) {}
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
