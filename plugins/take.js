import { Image } from 'node-webpmux';
import crypto from 'crypto';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

async function addExif(webpBuffer, packName, authorName) {
    const img = new Image();
    await img.load(webpBuffer);
    const json = { "sticker-pack-id": crypto.randomBytes(32).toString('hex'), "sticker-pack-name": packName, "sticker-pack-publisher": authorName, "emojis": ["👑"] };
    const exifAttr = Buffer.from([0x49,0x49,0x2A,0x00,0x08,0x00,0x00,0x00,0x01,0x00,0x41,0x57,0x07,0x00,0x00,0x00,0x00,0x00,0x16,0x00,0x00,0x00]);
    const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
    const exif = Buffer.concat([exifAttr, jsonBuffer]);
    exif.writeUIntLE(jsonBuffer.length, 14, 4);
    img.exif = exif;
    return await img.save(null);
}

export default {
    name: 'take',
    category: 'Tools',
    description: 'Change sticker pack name/author',
    async run({ m, message, msg, client, sock, reply }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = client || sock;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;
            const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;

            if (!contextInfo || !contextInfo.quotedMessage) return await reply('⚠️ Reply to a sticker with .take');
            const type = Object.keys(contextInfo.quotedMessage)[0];
            if (type !== 'stickerMessage') return await reply('⚠️ Please reply to a sticker.');

            await reply('⏳ Updating sticker bio...');

            const messageToDownload = { key: { remoteJid: chatId, id: contextInfo.stanzaId, participant: contextInfo.participant }, message: contextInfo.quotedMessage };
            const buffer = await downloadMediaMessage(messageToDownload, 'buffer', {}, clientObj);

            const finalSticker = await addExif(buffer, 'HaSSaN BrOvHi MD', 'HaSSaN BrOvHi');
            await clientObj.sendMessage(chatId, { sticker: finalSticker }, { quoted: msgObj });

        } catch (err) {
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
