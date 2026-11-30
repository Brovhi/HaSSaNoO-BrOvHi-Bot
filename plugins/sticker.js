import sharp from 'sharp';
import { Image } from 'node-webpmux';
import crypto from 'crypto';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

const PACK_NAME = 'HaSSaN BrOvHi MD';
const AUTHOR_NAME = 'HaSSaN BrOvHi';

async function addExif(webpBuffer, packName, authorName) {
    const img = new Image();
    await img.load(webpBuffer);
    const json = {
        "sticker-pack-id": crypto.randomBytes(32).toString('hex'),
        "sticker-pack-name": packName,
        "sticker-pack-publisher": authorName,
        "emojis": ["👑"]
    };
    const exifAttr = Buffer.from([0x49,0x49,0x2A,0x00,0x08,0x00,0x00,0x00,0x01,0x00,0x41,0x57,0x07,0x00,0x00,0x00,0x00,0x00,0x16,0x00,0x00,0x00]);
    const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
    const exif = Buffer.concat([exifAttr, jsonBuffer]);
    exif.writeUIntLE(jsonBuffer.length, 14, 4);
    img.exif = exif;
    return await img.save(null);
}

export default {
    name: 'sticker',
    category: 'Tools',
    description: 'Convert image to sticker',
    aliases: ['s', 'stiker'],
    usage: 'Reply to an image with .s or .sticker',
    
    async run({ m, message, msg, sock, client, conn, reply }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client || conn;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

            // 🕵️ Check if replying to something
            const isQuoted = msgObj?.quoted || msgObj?.message?.extendedTextMessage?.contextInfo?.quotedMessage;

            if (!isQuoted) {
                return await reply(`⚠️ *Reply to an image or video with .s or .sticker*`);
            }

            try { if (msgObj && msgObj.react) await msgObj.react('⏳'); } catch(e) {}

            let buffer;
            try {
                if (msgObj.quoted && typeof msgObj.quoted.download === 'function') {
                    buffer = await msgObj.quoted.download();
                } else {
                    // Raw framework fallback
                    const contextInfo = msgObj.message?.extendedTextMessage?.contextInfo;
                    buffer = await downloadMediaMessage(
                        { key: { remoteJid: chatId, id: contextInfo.stanzaId, participant: contextInfo.participant }, message: contextInfo.quotedMessage },
                        'buffer', {}, clientObj
                    );
                }
            } catch(e) {
                return await reply(`❌ Failed to download the media.`);
            }

            if (!buffer) throw new Error('No media found.');

            // Convert to WebP
            let webpBuffer = await sharp(buffer)
                .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
                .webp({ quality: 80 })
                .toBuffer();

            // Add Bio
            const finalBuffer = await addExif(webpBuffer, PACK_NAME, AUTHOR_NAME);

            // Send Sticker
            if (clientObj && chatId) {
                await clientObj.sendMessage(chatId, { sticker: finalBuffer }, { quoted: msgObj });
            } else {
                await reply({ sticker: finalBuffer });
            }

            try { if (msgObj && msgObj.react) await msgObj.react('✅'); } catch(e) {}

        } catch (err) {
            console.error('Sticker Error:', err);
            await reply(`❌ *Sticker Error:* ${err.message}`);
        }
    }
};
