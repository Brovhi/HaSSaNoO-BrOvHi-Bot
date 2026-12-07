export default {
    name: 'country',
    category: 'Tools',
    description: 'Get information about any country',
    aliases: ['nation'],
    usage: '.country Pakistan',
    async run({ sock, msg, jid, args, reply }) {
        try {
            const name = args.join(' ');
            if (!name) return await reply('🌍 *Usage:* `.country Pakistan`');
            
            const res = await fetch(`https://restcountries.com/v3.1/name/${encodeURIComponent(name)}`);
            if (!res.ok) throw new Error('Country not found.');
            
            const json = await res.json();
            const c = json[0];
            
            const capital = c.capital ? c.capital[0] : 'None';
            const currency = Object.values(c.currencies)[0].name;
            const languages = Object.values(c.languages).join(', ');
            
            const caption = `🌍 *Country:* ${c.name.common}\n🏙️ *Capital:* ${capital}\n👥 *Population:* ${c.population.toLocaleString()}\n💰 *Currency:* ${currency}\n🗣️ *Languages:* ${languages}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            if (c.flags && c.flags.png) {
                await sock.sendMessage(jid, { image: { url: c.flags.png }, caption }, { quoted: msg });
            } else {
                await reply(caption);
            }
        } catch (err) {
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
