export default {
    name: 'poll',
    category: 'Group',
    description: 'Create a native WhatsApp poll',
    aliases: ['vote', 'voting'],
    usage: '.poll Question | Option 1 | Option 2 | Option 3',
    group: true,

    async run({ sock, msg, jid, args, reply }) {
        try {
            const text = args.join(' ');
            const parts = text.split('|').map(p => p.trim());

            if (parts.length < 3) {
                return await reply('📊 *Create Poll*\n\n*Usage:* `.poll Favorite color? | Red | Blue | Green`');
            }

            const question = parts[0];
            const options = parts.slice(1);

            // Baileys Native Poll Message
            await sock.sendMessage(jid, {
                poll: {
                    name: question,
                    values: options,
                    selectableCount: 1 // 1 = Single choice poll
                }
            }, { quoted: msg });

        } catch (err) {
            console.error('Poll error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
