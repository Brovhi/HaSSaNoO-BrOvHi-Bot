import YouTube from 'youtube-sr';
import ytdl from '@distube/ytdl-core';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Search and download YouTube audio',
    aliases: ['yta', 'song', 'music'],
    usage: '.play <song name or YouTube URL>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args.join(' ').trim();
            if (!query) {
                return await reply('🎵 *YouTube Audio Play*\n\n*Usage:* `.play <song name or URL>`');
            }

            await reply('🔍 Searching YouTube...');
            let videoUrl = query;
            let title = 'Audio';

            // If it's not a direct YouTube URL, search for it
            if (!ytdl.validateURL(query)) {
                const results = await YouTube.search(query, { limit: 1 });
                if (!results || results.length === 0) throw new Error('Song not found.');
                videoUrl = `https://www.youtube.com/watch?v=${results[0].id}`;
                title = results[0].title;
            } else {
                const info = await ytdl.getBasicInfo(videoUrl);
                title = info.videoDetails.title;
            }

            await reply(`🎧 Downloading audio for: *${title}*...`);

            const stream = ytdl(videoUrl, { filter: 'audioonly', quality: 'highestaudio' });
            const chunks = [];
            for await (const chunk of stream) {
                chunks.push(chunk);
            }
            const buffer = Buffer.concat(chunks);

            // Send as audio (ptt: false for a normal playable audio file)
            await sock.sendMessage(jid, {
                audio: buffer,
                mimetype: 'audio/mpeg',
                ptt: false,
                fileName: `${title}.mp3`
            }, { quoted: msg });

        } catch (err) {
            console.error('Play error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
