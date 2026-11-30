import sharp from 'sharp';
import { Image } from 'node-webpmux';
import crypto from 'crypto';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

async function addBio(webp, pack, author) {
    const img = new Image();
    await img.load(webp);
    const json = { "sticker-pack-name": pack, "sticker-pack-publisher": author };
    const exifAttr = Buffer.from([0x49,0x49,0x2A,0x00,0x08,0x00,0x00,0x00,0x01,0x00,0x41,0x57,0x07,0x00,0x00,0x00,0x00,0x00,0x16,0x00,0x00,0x00]);
    const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
    const exif = Buffer.concat([exifAttr, jsonBuffer]);
    exif.writeUIntLE(jsonBuffer.length, 14, 4);
    img.exif = exif;
    return await img.save(null);
}

export default {
    name: 'sticker',
    category: 'General',
    description: 'Make sticker',
    
    async run({ m, message, msg, reply, sock, client }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client;
            
            // 🛡️ Check contextInfo direct (Bypass framework errors)
            const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;
            if (!contextInfo || !contextInfo.quotedMessage) {
                return await reply('⚠️ Reply to an image with .sticker');
            }

            const quotedMsg = contextInfo.quotedMessage;
            const type = Object.keys(quotedMsg)[0];

            // Check agar image ya sticker hai
            if (type !== 'imageMessage' && type !== 'stickerMessage') {
                return await reply('⚠️ Please reply to an image (not text/video).');
            }

            await reply('⏳ Making sticker...');

            // Image download karein
            const msgToDownload = {
                key: {
                    remoteJid: msgObj.key.remoteJid,
                    id: contextInfo.stanzaId,
                    participant: contextInfo.participant
                },
                message: quotedMsg
            };

            const buffer = await downloadMediaMessage(msgToDownload, 'buffer', {}, clientObj);

            if (!buffer) throw new Error('Failed to download image');

            // WebP convert
            const webp = await sharp(buffer).resize(512, 512, { fit: 'contain' }).webp().toBuffer();
            
            // Bio add
            const finalSticker = await addBio(webp, 'HaSSaN BrOvHi MD', 'HaSSaN BrOvHi');

            await reply({ sticker: finalSticker });

        } catch (err) {
            console.error(err);
            await reply(`❌ Sticker Error: ${err.message}`);
        }
    }
};
