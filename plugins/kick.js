export default {
    name: 'kick',
    category: 'Admin',
    description: 'Kick a member from group',
    async run({ m, message, msg, client, sock, reply }) {
        const msgObj = m || message || msg;
        const clientObj = client || sock;
        const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;
        
        if (!chatId || !chatId.endsWith('@g.us')) return await reply('⚠️ Only works in groups.');
        
        const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;
        const target = contextInfo?.participant;

        if (!target) return await reply('⚠️ Reply to the user you want to kick.');

        try {
            await clientObj.groupParticipantsUpdate(chatId, [target], 'remove');
            await reply(`👢 Kicked @${target.split('@')[0]} from the group!`);
        } catch (e) {
            await reply(`❌ Failed to kick. Make sure I am admin.`);
        }
    }
};
