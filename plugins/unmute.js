export default {
    name: 'unmute',
    category: 'Group',
    description: 'Open group (Admin only)',
    async run({ m, message, msg, client, sock, reply }) {
        const msgObj = m || message || msg;
        const clientObj = client || sock;
        const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

        if (!chatId || !chatId.endsWith('@g.us')) return await reply('⚠️ Only works in groups.');

        try {
            await clientObj.groupSettingUpdate(chatId, 'not_announcement');
            await reply('🔓 *Group has been opened!*\nAll members can send messages now.');
        } catch (e) {
            await reply(`❌ Failed to open group. Make sure I am admin.`);
        }
    }
};
