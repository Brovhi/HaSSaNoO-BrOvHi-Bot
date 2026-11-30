import ytdl from '@distube/ytdl-core';

export default {
    name: 'ytv',
    category: 'Downloader',
    description: 'Download YouTube videos',
    aliases: ['ytmp4'],
    usage: '.ytv <youtube_url>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const url = args[0]?.trim();
            if (!url || !ytdl.validateURL(url)) {
                return await reply('🎬 *YouTube Video Downloader*\n\n*Usage:* `.ytv <youtube_url>`');
            }

            await reply('⏳ Downloading YouTube video...');

            const info = await ytdl.getInfo(url);
            const format = ytdl.chooseFormat(info.formats, { quality: 'highest', filter: 'audioandvideo' });
            
            if (!format) throw new Error('No suitable video format found.');

            // Download stream
            const stream = ytdl(url, { format });
            const chunks = [];
            for await (const chunk of stream) {
                chunks.push(chunk);
            }
            const buffer = Buffer.concat(chunks);

            if (buffer.length > 60 * 1024 * 1024) { // WhatsApp limit ~64MB
                 throw new Error('Video is too large for WhatsApp (over 60MB).');
            }

            await sock.sendMessage(jid, {
                video: buffer,
                mimetype: 'video/mp4',
                caption: `🎬 *${info.videoDetails.title}*\n\n> Powered by 👑 HaSSaN BrOvHi 👑`
            }, { quoted: msg });

        } catch (err) {
            console.error('YTV error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
