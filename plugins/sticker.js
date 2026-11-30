import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';

// 🔎 Deep-scan m for any image message
function findImage(m) {
    if (!m) return null;

    // 1. Direct image (user sent image with .sticker as caption)
    const direct =
        m.type === 'imageMessage' ||
        m.mtype === 'imageMessage' ||
        m.message?.imageMessage ||
        m.msg?.imageMessage;
    if (direct) {
        return {
            key: m.key,
            message: m.message?.imageMessage ? m.message : (m.msg || m.message),
            source: 'direct',
        };
    }

    // 2. Quoted — try every possible shape
    const q = m.quoted || m.msg?.quoted || m.reply_message;
    if (q) {
        const qImg =
            q.type === 'imageMessage' ||
            q.mtype === 'imageMessage' ||
            q.message?.imageMessage ||
            q.imageMessage ||
            q.msg?.imageMessage;

        if (qImg) {
            // Build a proper Baileys-compatible wrapper
            const quotedMessage =
                q.message ||
                (q.imageMessage ? { imageMessage: q.imageMessage } : null) ||
                (q.msg?.imageMessage ? { imageMessage: q.msg.imageMessage } : null) ||
                (q.mtype === 'imageMessage' ? q : null);

            return {
                key: q.key || m.key,
                message: quotedMessage,
                source: 'quoted',
                quotedObj: q,
            };
        }
    }

    // 3. contextInfo fallback
    const ctx = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (ctx?.imageMessage) {
        return {
            key: {
                remoteJid: m.key.remoteJid,
                id: m.message.extendedTextMessage.contextInfo.stanzaId,
                participant: m.message.extendedTextMessage.contextInfo.participant,
            },
            message: ctx,
            source: 'context',
        };
    }

    return null;
}

// 📥 Download with all fallbacks
async function downloadImage(m, found) {
    // 1. Framework's own download
    const candidates = [found.quotedObj, m.quoted, m];
    for (const c of candidates) {
        if (c && typeof c.download === 'function') {
            try {
                const buf = await c.download();
                if (buf?.length) return buf;
            } catch (e) {
                console.log('download() failed:', e.message);
            }
        }
    }

    // 2. Baileys native
    try {
        const buf = await downloadMediaMessage(
            { key: found.key, message: found.message },
            'buffer',
            {},
            { logger: console }
        );
        if (buf?.length) return buf;
    } catch (e) {
        console.log('Baileys download failed:', e.message);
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
            const found = findImage(m);

            if (!found) {
                // 📋 DUMP the whole m object so we can see exactly what your bot provides
                console.log('=== STICKER DEBUG: no image found ===');
                console.log('m.type:', m?.type);
                console.log('m.mtype:', m?.mtype);
                console.log('m.message keys:', m?.message ? Object.keys(m.message) : 'none');
                console.log('m.quoted exists:', !!m?.quoted);
                console.log('m.quoted keys:', m?.quoted ? Object.keys(m.quoted) : 'none');
                console.log('m.msg keys:', m?.msg ? Object.keys(m.msg) : 'none');
                console.log('m.reply_message:', !!m?.reply_message);
                console.log('FULL m (trimmed):', JSON.stringify(m, (k, v) =>
                    typeof v === 'string' && v.length > 200 ? v.slice(0, 200) + '...' : v
                ).slice(0, 2000));

                return await reply(
                    '❌ *Reply to an image* with *.sticker*\n\n*Example:* Send image → reply `.sticker`'
                );
            }

            console.log('✅ Image found via:', found.source);

            try { if (m.react) await m.react('⏳'); } catch(e) {}

            const buffer = await downloadImage(m, found);

            if (!buffer || buffer.length === 0) {
                throw new Error('Image found but download failed.');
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
