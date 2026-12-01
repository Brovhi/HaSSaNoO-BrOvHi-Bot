export default {
    name: 'cat',
    category: 'Fun',
    description: 'Get a random cute cat image',
    aliases: ['meow', 'kitty'],
    usage: '.cat',

    async run({ sock, msg, jid, reply }) {
        try {
            await reply('⏳ Fetching a cute cat...');

            const res = await fetch('https://api.thecatapi.com/v1/images/search');
            const json = await res.json();

            if (!json[0]?.url) throw new Error('Failed to fetch cat image.');

            await sock.sendMessage(jid, { 
                image: { url: json[0].url }, 
                caption: `🐱 *Meow!*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('Cat error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
