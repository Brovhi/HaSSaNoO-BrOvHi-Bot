export default {
    name: 'pp',
    category: 'Tools',
    description: 'Get profile picture',
    async run({ m, message, msg, client, sock, reply }) {
        const msgObj = m || message || msg;
        const clientObj = client || sock;
        
        // Agar kisi ko reply kiya hai toh uski DP, warna apni
        const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;
        const targetJid = contextInfo?.participant || msgObj?.key?.participant || msgObj?.sender;

        if (!targetJid) return await reply('❌ Could not find user.');

        try {
            const ppUrl = await clientObj.profilePictureUrl(targetJid, 'image');
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;
            await clientObj.sendMessage(chatId, { image: { url: ppUrl }, caption: '📸 Profile Picture' }, { quoted: msgObj });
        } catch (e) {
            await reply(`❌ Profile picture not found or is private.`);
        }
    }
};
