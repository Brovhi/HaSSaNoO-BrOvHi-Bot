export default {
    name: 'demote',
    category: 'Admin',
    description: 'Demote an admin to member',
    async run({ m, message, msg, client, sock, reply }) {
        const msgObj = m || message || msg;
        const clientObj = client || sock;
        const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;
        
        if (!chatId || !chatId.endsWith('@g.us')) return await reply('⚠️ Only works in groups.');
        
        const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;
        const target = contextInfo?.participant;

        if (!target) return await reply('⚠️ Reply to the admin you want to demote.');

        try {
            await clientObj.groupParticipantsUpdate(chatId, [target], 'demote');
            await reply(`🤡 @${target.split('@')[0]} is no longer an Admin.`);
        } catch (e) {
            await reply(`❌ Failed to demote. Make sure I am admin.`);
        }
    }
};
