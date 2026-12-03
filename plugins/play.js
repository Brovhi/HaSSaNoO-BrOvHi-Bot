import yts from 'yt-search';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Search YouTube songs',
    aliases: ['song', 'yta', 'mp3'],
    usage: '.play <song name>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args?.join(' ').trim();

            if (!query) {
                return reply(
                    '🎵 *YouTube Play*\n\n' +
                    '*Usage:* `.play Saiyaara`\n' +
                    '*Example:* `.play Arijit Singh songs`'
                );
            }

            await reply(`🔍 Searching YouTube for "${query}"...`);

            const result = await yts(query);

            if (!result.videos?.length) {
                return reply('❌ Song not found. Try another search.');
            }

            const video = result.videos[0];

            const message =
                `🎵 *YouTube Song Found!*\n\n` +
                `📌 *Title:* ${video.title}\n` +
                `👤 *Channel:* ${video.author?.name || 'Unknown'}\n` +
                `⏱️ *Duration:* ${video.timestamp || 'Unknown'}\n\n` +
                `🔗 *Watch Here:*\n${video.url}\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            await sock.sendMessage(
                jid,
                { text: message },
                { quoted: msg }
            );

        } catch (err) {
            console.error('[PLAY ERROR]', err);

            await reply(
                `❌ *Failed to search!*\n\n` +
                `*Reason:* ${err.message}\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`
            );
        }
    }
};
