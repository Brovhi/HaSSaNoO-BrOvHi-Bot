import axios from 'axios';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'ocr',
    category: 'Tools',
    description: 'Extract text from an image',
    async run({ m, message, msg, sock, client, reply }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;
            const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;

            if (!contextInfo || !contextInfo.quotedMessage) return await reply('⚠️ Reply to an image with .ocr');
            
            const type = Object.keys(contextInfo.quotedMessage)[0];
            if (type !== 'imageMessage') return await reply('⚠️ Please reply to an image.');

            await reply('⏳ Extracting text from image...');

            const msgToDownload = { key: { remoteJid: chatId, id: contextInfo.stanzaId, participant: contextInfo.participant }, message: contextInfo.quotedMessage };
            const buffer = await downloadMediaMessage(msgToDownload, 'buffer', {}, clientObj);

            // API Request
            const form = new FormData();
            form.append('apikey', 'helloworld');
            form.append('base64Image', `data:image/jpeg;base64,${buffer.toString('base64')}`);
            form.append('language', 'eng');

            const res = await axios.post('https://api.ocr.space/parse/image', form, { headers: form.getHeaders() });
            
            if (res.data.IsErroredOnProcessing) throw new Error(res.data.ErrorMessage[0]);
            const text = res.data.ParsedResults[0]?.ParsedText || 'No text found.';
            
            await reply(`📄 *Extracted Text:*\n\n${text}`);
        } catch (err) {
            await reply(`❌ OCR Error: ${err.message}`);
        }
    }
};
