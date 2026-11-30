export default {
    name: 'promote',
    category: 'Admin',
    description: 'Promote a member to admin',
    async run({ m, message, msg, client, sock, reply }) {
        const msgObj = m || message || msg;
        const clientObj = client || sock;
        const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;
        
        if (!chatId || !chatId.endsWith('@g.us')) return await reply('⚠️ Only works in groups.');
        
        const contextInfo = msgObj?.message?.extendedTextMessage?.contextInfo;
        const target = contextInfo?.participant;

        if (!target) return await reply('⚠️ Reply to the user you want to promote.');

        try {
            await clientObj.groupParticipantsUpdate(chatId, [target], 'promote');
            await reply(`👑 @${target.split('@')[0]} is now an Admin!`);
        } catch (e) {
            await reply(`❌ Failed to promote. Make sure I am admin.`);
        }
    }
};
