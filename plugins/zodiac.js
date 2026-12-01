export default {
    name: 'zodiac',
    category: 'Fun',
    description: 'Get daily horoscope for your zodiac sign',
    aliases: ['horoscope', 'rasi'],
    usage: '.zodiac <sign>',
    async run({ args, reply }) {
        try {
            const sign = args[0]?.toLowerCase();
            if (!sign) return await reply('🔮 *Usage:* `.zodiac leo`\n*Signs:* aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces');
            
            await reply('🔮 Checking your stars...');
            const res = await fetch(`https://api.siputzx.my.id/api/primbon/zodiak?zodiak=${sign}`);
            const json = await res.json();
            
            if (!json.status) throw new Error('Invalid zodiac sign.');
            
            const z = json.data;
            await reply(`🔮 *Zodiac: ${z.zodiak}*\n\n🌟 *Ramalan:*\n${z.ramalan}\n\n💼 *Karier:*\n${z.karier}\n\n❤️ *Cinta:*\n${z.cinta}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`);
        } catch (err) { await reply(`❌ *Error:* ${err.message}`); }
    }
};
