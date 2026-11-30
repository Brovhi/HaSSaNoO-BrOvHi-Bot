export default {
    name: 'test',
    category: 'General',
    description: 'Test command',
    aliases: ['hello'],
    async run({ reply }) {
        await reply('✅ Bot plugins are loading perfectly!');
    }
};
