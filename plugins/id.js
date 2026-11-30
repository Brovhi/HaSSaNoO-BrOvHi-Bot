export default {
    name: 'id',
    category: 'Tools',
    description: 'Get your WhatsApp JID',
    async run({ m, message, msg, reply }) {
        const msgObj = m || message || msg;
        if (!msgObj || !msgObj.sender) return await reply('❌ Could not find sender ID.');
        await reply(`🆔 *Your WhatsApp ID:*\n\`${msgObj.sender}\``);
    }
};
