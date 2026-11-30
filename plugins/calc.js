export default {
    name: 'calc',
    category: 'Tools',
    description: 'Simple calculator',
    async run({ reply, args }) {
        if (!args || args.length === 0) return await reply('⚠️ Example: .calc 50*5+10');
        const expr = args.join(' ');
        try {
            const result = eval(expr);
            await reply(`🧮 *Result:*\n${expr} = *${result}*`);
        } catch (e) {
            await reply('❌ Invalid math expression.');
        }
    }
};
