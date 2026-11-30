import crypto from 'crypto';

export default {
    name: 'hash',
    category: 'Tools',
    description: 'Generate MD5 hash of text',
    async run({ reply, args }) {
        if (!args || args.length === 0) return await reply('⚠️ Example: .hash Hello World');
        const text = args.join(' ');
        const hash = crypto.createHash('md5').update(text).digest('hex');
        await reply(`🔐 *Text:* ${text}\n*MD5 Hash:* \`${hash}\``);
    }
};
