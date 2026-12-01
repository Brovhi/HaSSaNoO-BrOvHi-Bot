export default {
    name: 'attp',
    category: 'Tools',
    description: 'Create animated text stickers',
    aliases: ['textsticker', 'attp2'],
    usage: '.attp <text>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const text = args.join(' ');
            if (!text) return await reply('🎨 *Animated Text Sticker*\n\n*Usage:* `.attp Good Morning`');

            await reply('⏳ Creating animated sticker...');

            // Siputzx ATT P API
            const apiUrl = `https://api.siputzx.my.id/api/m/attp?text=${encodeURIComponent(text)}`;
            const res = await fetch(apiUrl);
            
            if (!res.ok) throw new Error('Sticker server is down.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, { 
                sticker: buffer 
            }, { quoted: msg });

        } catch (err) {
            console.error('ATTP error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
