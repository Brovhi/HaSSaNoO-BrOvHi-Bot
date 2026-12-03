import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default {
    name: 'vv',
    category: 'Tools',
    description: 'Save view-once media',
    async run({ m, message, msg, client, sock, reply }) {
        const msgObj = m || message || msg;
        const clientObj = client || sock;
        const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;
        const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;

        if (!contextInfo || !contextInfo.quotedMessage) return await reply('⚠️ Reply to a view-once image/video with .vv');
        
        const quoted = contextInfo.quotedMessage;
        const type = Object.keys(quoted)[0];
        
        if (!type.includes('image') && !type.includes('video')) return await reply('⚠️ Only view-once images/videos can be saved.');
        
        try {
            const msgToDownload = { key: { remoteJid: chatId, id: contextInfo.stanzaId, participant: contextInfo.participant }, message: quoted };
            const buffer = await downloadMediaMessage(msgToDownload, 'buffer', {}, clientObj);
            
            if (type.includes('image')) {
                await clientObj.sendMessage(chatId, { image: buffer, caption: 'Saved by HaSSaN BrOvHi 👑' }, { quoted: msgObj });
            } else {
                await clientObj.sendMessage(chatId, { video: buffer, caption: 'Saved by HaSSaN BrOvHi 👑' }, { quoted: msgObj });
            }
        } catch (e) {
            await reply('❌ Failed to save view-once media.');
        }
    }
};
