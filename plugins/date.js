export default {
    name: 'date',
    category: 'Utility',
    description: 'Current Date',
    async run({ reply }) {
        const date = new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi' });
        await reply(`📅 *Today's Date:* ${date}`);
    }
};
