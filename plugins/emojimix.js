export default {
    name: 'emojimix',
    category: 'Fun',
    description: 'Mix two emojis into a sticker',
    aliases: ['emix', 'mixemoji'],
    usage: '.emojimix 😂 🥰',

    async run({ sock, msg, jid, args, reply }) {
        try {
            if (args.length < 2) {
                return await reply('🧩 *Emoji Mix*\n\n*Usage:* `.emojimix 😂 🥰`\n_Provide two emojis._');
            }

            const emoji1 = args[0];
            const emoji2 = args[1];

            await reply('⏳ Mixing emojis...');

            // Siputzx Emoji Mix API
            const apiUrl = `https://api.siputzx.my.id/api/emojimix?emoji1=${encodeURIComponent(emoji1)}&emoji2=${encodeURIComponent(emoji2)}`;
            const res = await fetch(apiUrl);
            
            if (!res.ok) throw new Error('This emoji combination is not supported by Google.');

            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, { 
                sticker: buffer 
            }, { quoted: msg });

        } catch (err) {
            console.error('Emojimix error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
