export default {
    name: 'pick',
    category: 'Fun',
    description: 'Pick a random option',
    async run({ reply, args }) {
        if (!args || args.length === 0) return await reply('⚠️ Example: .pick Apple, Mango, Banana');
        
        const options = args.join(' ').split(',').map(o => o.trim()).filter(o => o);
        if (options.length < 2) return await reply('⚠️ Please provide at least 2 options separated by commas.');
        
        const picked = options[Math.floor(Math.random() * options.length)];
        await reply(`🎲 *I picked:* *${picked}*`);
    }
};
