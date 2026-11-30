export default {
    name: 'rate',
    category: 'Fun',
    description: 'Rate yourself or someone',
    async run({ m, reply, args }) {
        const name = args && args.length > 0 ? args.join(' ') : 'You';
        const rating = Math.floor(Math.random() * 10) + 1;
        await reply(`⭐ *Rating for ${name}:* ${rating}/10`);
    }
};
