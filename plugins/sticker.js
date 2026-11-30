import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';

// 🔎 Find image — safest possible version
function findImage(m) {
    if (!m) return null;

    // 1) Direct image
    if (m.type === 'imageMessage' || m.mtype === 'imageMessage') {
        return { source: 'direct-m', msg: m };
    }
    if (m.message?.imageMessage) {
        return { source: 'direct-message', msg: m };
    }

    // 2) Quoted — check every shape without assuming anything
    const q = m.quoted;
    if (q) {
        if (q.type === 'imageMessage') return { source: 'quoted-type', msg: q };
        if (q.mtype === 'imageMessage') return { source: 'quoted-mtype', msg: q };
        if (q.message?.imageMessage) return { source: 'quoted-message', msg: q };
        if (q.imageMessage) return { source: 'quoted-flat', msg: q };
        if (q.msg?.imageMessage) return { source: 'quoted-msg', msg: q };
    }

    // 3) contextInfo
    const ctx = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (ctx?.imageMessage) return { source: 'context', msg: ctx, contextInfo: m.message.extendedTextMessage.contextInfo };

    return null;
}

// 📥 Download — try framework method, then Baileys
async function getBuffer(m, found) {
    // Framework download
    const candidates = [found.msg, m.quoted, m];
    for (const c of candidates) {
        if (c && typeof c.download === 'function') {
            try {
                const buf = await c.download();
                if (buf?.length) return buf;
            } catch (e) { console.log('download() failed:', e.message); }
        }
    }

    // Baileys download
    try {
        const key = found.msg?.key || m.quoted?.key || m.key;
        const message =
            found.msg?.message ||
            (found.msg?.imageMessage ? { imageMessage: found.msg.imageMessage } : null) ||
            m.quoted?.message ||
            m.message;

        const buf = await downloadMediaMessage(
            { key, message },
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
                // 🛡️ SAFE debug — no JSON.stringify, no circular refs
                console.log('=== STICKER DEBUG ===');
                console.log('m.type:', m?.type);
                console.log('m.mtype:', m?.mtype);
                console.log('has m.message:', !!m?.message);
                console.log('m.message keys:', m?.message ? Object.keys(m.message).join(',') : 'none');
                console.log('has m.quoted:', !!m?.quoted);
                console.log('m.quoted keys:', m?.quoted ? Object.keys(m.quoted).join(',') : 'none');
                console.log('m.quoted.type:', m?.quoted?.type);
                console.log('m.quoted.mtype:', m?.quoted?.mtype);
                console.log('m.msg keys:', m?.msg ? Object.keys(m.msg).join(',') : 'none');
                console.log('=== END DEBUG ===');

                return await reply(
                    '❌ *Reply to an image* with *.sticker*\n\n*Example:* Send image → reply `.sticker`'
                );
            }

            console.log('✅ Image found via:', found.source);

            try { if (m.react) await m.react('⏳'); } catch(e) {}

            const buffer = await getBuffer(m, found);

            if (!buffer || buffer.length === 0) {
                throw new Error('Found the image but could not download it.');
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
