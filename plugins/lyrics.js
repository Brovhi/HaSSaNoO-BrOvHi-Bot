export default {
    name: 'lyrics',
    category: 'Tools',
    description: 'Find lyrics of any song',
    aliases: ['lyric', 'gaana'],
    usage: '.lyrics <song name>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args.join(' ');
            if (!query) return await reply('🎵 *Lyrics Finder*\n\n*Usage:* `.lyrics <song name>`\n*Example:* `.lyrics Kesariya`');

            await reply('⏳ Searching for lyrics...');

            // Search for the song to get exact artist and title
            const searchRes = await fetch(`https://api.lyrics.ovh/suggest/${encodeURIComponent(query)}`);
            const searchJson = await searchRes.json();

            if (!searchJson.data || searchJson.data.length === 0) {
                throw new Error('Song not found.');
            }

            const song = searchJson.data[0];
            const artist = song.artist.name;
            const title = song.title;

            // Fetch lyrics
            const lyricsRes = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`);
            const lyricsJson = await lyricsRes.json();

            if (!lyricsJson.lyrics) {
                throw new Error('Lyrics not available for this song.');
            }

            // Limit length for WhatsApp
            let lyrics = lyricsJson.lyrics.trim();
            if (lyrics.length > 3000) {
                lyrics = lyrics.substring(0, 3000) + '\n\n... (truncated)';
            }

            const text = 
                `🎵 *${title}* by *${artist}*\n\n` +
                `${lyrics}\n\n` +
                `> Powered by 👑 HaSSaN BrOvHi 👑`;

            await reply(text);

        } catch (err) {
            console.error('Lyrics error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
