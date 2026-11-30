import sharp from 'sharp';
import { Image } from 'node-webpmux';
import crypto from 'crypto';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

// Bio Add Function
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
    
    async run({ m, msg, reply, sock }) {
        try {
            const msgObj = m || msg;
            const clientObj = sock || msgObj?.client;

            // 🛡️ Check if it's a reply
            if (!msgObj) return await reply('⚠️ Reply to an image!');
            
            let quotedMsg = msgObj.quoted;
            
            // Agar framework m.quoted nahi de raha, toh raw message se uthayein
            const contextInfo = msgObj.message?.extendedTextMessage?.contextInfo || msgObj.msg?.contextInfo;
            if (!quotedMsg && contextInfo?.quotedMessage) {
                quotedMsg = {
                    key: { remoteJid: msgObj.chat, id: contextInfo.stanzaId, participant: contextInfo.participant },
                    message: contextInfo.quotedMessage
                };
            }

            if (!quotedMsg) {
                return await reply('⚠️ Reply to an image!');
            }

            // Check karein ke image hai ya nahi
            const type = Object.keys(quotedMsg.message || {})[0];
            if (type !== 'imageMessage' && type !== 'stickerMessage') {
                return await reply('⚠️ Reply to an image (not text/video)!');
            }

            await reply('⏳ Making sticker...');

            // Media download karein
            let buffer;
            if (quotedMsg.download && typeof quotedMsg.download === 'function') {
                buffer = await quotedMsg.download();
            } else {
                buffer = await downloadMediaMessage(quotedMsg, 'buffer', {}, clientObj);
            }

            if (!buffer) throw new Error('Download failed');

            // WebP mein convert karein
            const webp = await sharp(buffer).resize(512, 512, { fit: 'contain' }).webp().toBuffer();
            
            // Bio add karein
            const finalSticker = await addBio(webp, 'HaSSaN BrOvHi MD', 'HaSSaN BrOvHi');

            // Send sticker
            await reply({ sticker: finalSticker });

        } catch (err) {
            console.error(err);
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
