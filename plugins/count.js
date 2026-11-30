export default {
    name: 'count',
    category: 'Tools',
    description: 'Count words and letters',
    async run({ reply, args }) {
        if (!args || args.length === 0) return await reply('⚠️ Example: .count Hello my name is Hassan');
        const text = args.join(' ');
        const words = text.trim().split(/\s+/).length;
        const letters = text.length;
        await reply(`📝 *Text:* ${text}\n\n🔠 *Words:* ${words}\n🔡 *Letters:* ${letters}`);
    }
};
