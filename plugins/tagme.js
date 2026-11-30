export default {
    name: 'tagme',
    category: 'Group',
    description: 'Tag yourself',
    async run({ m, reply }) {
        const msgObj = m || msg;
        if (!msgObj.sender) return await reply('❌ Sender not found.');
        const user = msgObj.sender.split('@')[0];
        await reply(`👋 Hello @${user}!`, { mentions: [msgObj.sender] });
    }
};
