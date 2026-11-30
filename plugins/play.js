import { youtube } from '@xazepysk/scrapers/Search';
import ytdl from '@distube/ytdl-core';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Search and download YouTube audio',
    aliases: ['song', 'music', 'yta'],
    usage: '.play <song name>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args.join(' ').trim();

            if (!query) {
                return await reply(
                    '🎵 *YouTube Audio Play*\n\n' +
                    '*Usage:* `.play <song name>`\n' +
                    '*Example:* `.play shape of you`'
                );
            }

            await reply(`🔍 Searching YouTube for *${query}*...`);

            // 1. Search YouTube to get the video ID and info
            const results = await youtube(query);

            if (!results || results.length === 0) {
                throw new Error('No results found.');
            }

            const video = results[0];
            const videoUrl = video.url || `https://www.youtube.com/watch?v=${video.videoId}`;

            await reply(`🎧 Downloading audio from *${video.title}*...`);

            // 2. Download audio stream using the maintained ytdl-core fork
            const audioStream = ytdl(videoUrl, {
                filter: 'audioonly',
                quality: 'highestaudio',
            });

            // Convert stream to buffer
            const chunks = [];
            for await (const chunk of audioStream) {
                chunks.push(chunk);
            }
            const buffer = Buffer.concat(chunks);

            if (!buffer || buffer.length === 0) {
                throw new Error('Downloaded audio is empty.');
            }

            // 3. Send as an audio message
            await sock.sendMessage(
                jid,
                {
                    audio: buffer,
                    mimetype: 'audio/mp4',
                    fileName: `${video.title}.mp3`,
                    caption: `🎵 *${video.title}*\n\n> Powered by 👑 HaSSaN BrOvHi 👑`,
                },
                { quoted: msg }
            );

        } catch (err) {
            console.error('Play error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
