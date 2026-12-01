export default {
    name: 'anime',
    category: 'Fun',
    description: 'Get random anime pictures',
    aliases: ['animepic', 'waifu'],
    usage: '.anime',

    async run({ sock, msg, jid, reply }) {
        try {
            await reply('⏳ Fetching anime picture...');

            // Nekos.best API (SFW - Safe for work)
            const res = await fetch('https://nekos.best/api/v2/neko');
            const json = await res.json();

            if (!json.results || !json.results[0]) throw new Error('Server busy.');

            const imageUrl = json.results[0].url;
            const artist = json.results[0].artist_name || 'Unknown';

            await sock.sendMessage(jid, { 
                image: { url: imageUrl },
                caption: `🌸 *Anime Picture*\n\n🎨 *Artist:* ${artist}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('Anime error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
