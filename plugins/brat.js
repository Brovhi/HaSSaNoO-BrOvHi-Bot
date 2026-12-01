export default {
    name: 'brat',
    category: 'Tools',
    description: 'Generate viral Brat green stickers',
    aliases: ['bratvid'],
    usage: '.brat <text>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const text = args.join(' ');
            if (!text) return await reply('💚 *Brat Sticker*\n\n*Usage:* `.brat hello world`');

            await reply('⏳ Generating Brat sticker...');

            // Siputzx Brat API
            const apiUrl = `https://api.siputzx.my.id/api/m/brat?text=${encodeURIComponent(text)}`;
            const res = await fetch(apiUrl);
            
            if (!res.ok) throw new Error('Brat API is currently down.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, { 
                sticker: buffer 
            }, { quoted: msg });

        } catch (err) {
            console.error('Brat error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
