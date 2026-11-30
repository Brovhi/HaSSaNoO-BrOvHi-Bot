export default {
    name: 'fancy',
    category: 'Tools',
    description: 'Generate fancy text',
    async run({ reply, args }) {
        if (!args || args.length === 0) return await reply('⚠️ Example: .fancy Hassan');
        
        const text = args.join(' ');
        // Simple mock fancy fonts using unicode
        const bold = text.split('').map(c => {
            const code = c.charCodeAt(0);
            if (code >= 65 && code <= 90) return String.fromCharCode(code + 119743);
            if (code >= 97 && code <= 122) return String.fromCharCode(code + 119737);
            return c;
        }).join('');

        const italic = text.split('').map(c => {
            const code = c.charCodeAt(0);
            if (code >= 65 && code <= 90) return String.fromCharCode(code + 119795);
            if (code >= 97 && code <= 122) return String.fromCharCode(code + 119789);
            return c;
        }).join('');

        await reply(`✨ *Fancy Text:*\n\n*Bold:* ${bold}\n*Italic:* ${italic}`);
    }
};
