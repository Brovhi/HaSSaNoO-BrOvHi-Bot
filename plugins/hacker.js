export default {
    name: 'hacker',
    category: 'Fun',
    description: 'Generate a fake hacker terminal image',
    aliases: ['hack'],
    usage: '.hacker <text>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const text = args.join(' ') || 'Hacking WhatsApp...';
            await reply('💻 Hacking in progress...');

            const apiUrl = `https://api.siputzx.my.id/api/m/hacker?text=${encodeURIComponent(text)}`;
            const res = await fetch(apiUrl);
            
            if (!res.ok) throw new Error('Server is down.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, { 
                image: buffer, 
                caption: `💻 *System Hacked!*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('Hacker error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
