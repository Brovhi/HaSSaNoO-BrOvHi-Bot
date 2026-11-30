export default {
    name: 'time',
    category: 'Utility',
    description: 'Current Pakistan Time',
    async run({ reply }) {
        const time = new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Karachi' });
        await reply(`🕐 *Pakistan Time:* ${time} (PKT)`);
    }
};
