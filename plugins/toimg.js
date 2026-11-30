import sharp from 'sharp';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'toimg',
    category: 'Tools',
    description: 'Convert sticker to image',
    async run({ m, message, msg, client, sock, reply }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = client || sock;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;
            const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;

            if (!contextInfo || !contextInfo.quotedMessage) return await reply('⚠️ Reply to a sticker with .toimg');
            const type = Object.keys(contextInfo.quotedMessage)[0];
            if (type !== 'stickerMessage') return await reply('⚠️ Please reply to a sticker.');

            await reply('⏳ Converting to image...');

            const messageToDownload = { key: { remoteJid: chatId, id: contextInfo.stanzaId, participant: contextInfo.participant }, message: contextInfo.quotedMessage };
            const buffer = await downloadMediaMessage(messageToDownload, 'buffer', {}, clientObj);

            const pngBuffer = await sharp(buffer).png().toBuffer();

            await clientObj.sendMessage(chatId, { image: pngBuffer, caption: 'Converted by HaSSaN BrOvHi 👑' }, { quoted: msgObj });
        } catch (err) {
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
