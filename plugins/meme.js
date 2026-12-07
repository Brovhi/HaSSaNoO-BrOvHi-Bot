export default {
    name: 'meme',
    category: 'Fun',
    description: 'Create a custom meme image',
    aliases: ['memegen', 'makememe'],
    usage: '.meme <top_text> | <bottom_text>',
    async run({ sock, msg, jid, args, reply }) {
        try {
            const text = args.join(' ');
            if (!text || !text.includes('|')) {
                return await reply('🖼️ *Meme Generator*\n\n*Usage:* `.meme Top Text | Bottom Text`\n*Example:* `.meme When the code works | But you dont know why`');
            }

            const [top, bottom] = text.split('|').map(t => t.trim());
            await reply('⏳ Generating your meme...');

            // Memegen API (Free, No Key)
            const topEnc = encodeURIComponent(top || '_');
            const bottomEnc = encodeURIComponent(bottom || '_');
            const imageUrl = `https://api.memegen.link/images/buzz/${topEnc}/${bottomEnc}.png`;

            const res = await fetch(imageUrl);
            if (!res.ok) throw new Error('Meme server is down.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, { 
                image: buffer, 
                caption: `🖼️ *Custom Meme Generated*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
