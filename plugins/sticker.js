import sharp from 'sharp';
import { Image } from 'node-webpmux';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

async function addBio(webp, pack, author) {
    try {
        const img = new Image();
        await img.load(webp);
        const json = { "sticker-pack-name": pack, "sticker-pack-publisher": author };
        const exifAttr = Buffer.from([0x49,0x49,0x2A,0x00,0x08,0x00,0x00,0x00,0x01,0x00,0x41,0x57,0x07,0x00,0x00,0x00,0x00,0x00,0x16,0x00,0x00,0x00]);
        const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
        const exif = Buffer.concat([exifAttr, jsonBuffer]);
        exif.writeUIntLE(jsonBuffer.length, 14, 4);
        img.exif = exif;
        return await img.save(null);
    } catch (e) {
        return webp; // Agar bio fail ho jaye toh simple sticker bhej de
    }
}

export default {
    name: 'sticker',
    category: 'Tools',
    description: 'Make sticker',
    
    async run({ m, message, msg, reply, sock, client }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client;

            // 🛡️ 1. Agar framework ne seedha quoted diya hai
            if (msgObj?.quoted && msgObj.quoted.download) {
                await reply('⏳ Making sticker...');
                const buffer = await msgObj.quoted.download();
                const webp = await sharp(buffer).resize(512, 512).webp().toBuffer();
                const finalSticker = await addBio(webp, 'HaSSaN BrOvHi MD', 'HaSSaN BrOvHi');
                return await reply({ sticker: finalSticker });
            }

            // 🛡️ 2. Agar m.quoted nahi hai, toh contextInfo se raw image uthayein
            const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;
            if (!contextInfo || !contextInfo.quotedMessage) {
                return await reply('⚠️ Reply to an image!');
            }

            const type = Object.keys(contextInfo.quotedMessage)[0];
            if (type !== 'imageMessage' && type !== 'stickerMessage') {
                return await reply('⚠️ Reply to an image (not text/video)!');
            }

            await reply('⏳ Making sticker...');

            // Image download
            const messageToDownload = {
                key: {
                    remoteJid: msgObj.key.remoteJid,
                    id: contextInfo.stanzaId,
                    participant: contextInfo.participant
                },
                message: contextInfo.quotedMessage
            };

            const buffer = await downloadMediaMessage(messageToDownload, 'buffer', {}, clientObj);
            
            if (!buffer) throw new Error('Download failed');

            const webp = await sharp(buffer).resize(512, 512).webp().toBuffer();
            const finalSticker = await addBio(webp, 'HaSSaN BrOvHi MD', 'HaSSaN BrOvHi');

            await reply({ sticker: finalSticker });

        } catch (err) {
            console.error('Sticker Error:', err);
            await reply(`❌ Sticker Error: ${err.message}`);
        }
    }
};
