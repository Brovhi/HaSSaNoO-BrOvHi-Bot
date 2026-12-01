export default {
    name: 'imdb',
    category: 'Tools',
    description: 'Search movie or series details',
    aliases: ['movie', 'film'],
    usage: '.imdb <movie name>',
    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args.join(' ');
            if (!query) return await reply('🎬 *Usage:* `.imdb Inception`');
            
            await reply('🎬 Searching...');
            const res = await fetch(`https://api.siputzx.my.id/api/s/imdb?q=${encodeURIComponent(query)}`);
            const json = await res.json();
            
            if (!json.status || !json.data || json.data.length === 0) throw new Error('Movie not found.');
            
            const m = json.data[0];
            const caption = `🎬 *${m.title}* (${m.year})\n\n⭐ *Rating:* ${m.rating}/10\n⏱️ *Runtime:* ${m.runtime}\n🎭 *Genre:* ${m.genre}\n\n📝 *Plot:*\n${m.plot}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            if (m.poster) {
                await sock.sendMessage(jid, { image: { url: m.poster }, caption }, { quoted: msg });
            } else {
                await reply(caption);
            }
        } catch (err) { await reply(`❌ *Error:* ${err.message}`); }
    }
};
