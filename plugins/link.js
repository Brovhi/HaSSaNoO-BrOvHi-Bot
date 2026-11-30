export default {
    name: 'link',
    category: 'Group',
    description: 'Get group invite link',
    async run({ m, message, msg, client, sock, reply }) {
        const msgObj = m || message || msg;
        const clientObj = client || sock;
        const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

        if (!chatId || !chatId.endsWith('@g.us')) return await reply('⚠️ Only works in groups.');

        try {
            const code = await clientObj.groupInviteCode(chatId);
            await reply(`🔗 *Group Link:*\nhttps://chat.whatsapp.com/${code}`);
        } catch (e) {
            await reply(`❌ Failed to get link. Make sure I am admin.`);
        }
    }
};
