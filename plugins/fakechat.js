export default {
    name: 'fakechat',
    category: 'Fun',
    description: 'Create a fake WhatsApp chat image',
    aliases: ['fc', 'fakewa'],
    usage: '.fakechat Message 1 | Message 2',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const text = args.join(' ');
            if (!text || !text.includes('|')) {
                return await reply('💬 *Fake Chat*\n\n*Usage:* `.fakechat Hello | Hi, how are you?`\n\n_Use | to separate messages._');
            }

            // Messages ko split karein
            const [msg1, msg2] = text.split('|').map(t => t.trim());

            await reply('⏳ Generating fake chat...');

            // Siputzx Fake Chat API
            // Humne yahan "Brovhi" aur "User" ke naam set kiye hain
            const apiUrl = `https://api.siputzx.my.id/api/m/fakechat?text1=${encodeURIComponent(msg1)}&text2=${encodeURIComponent(msg2)}`;
            
            const res = await fetch(apiUrl);
            if (!res.ok) throw new Error('Fake chat server is down.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, { 
                image: buffer, 
                caption: `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('FakeChat error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
